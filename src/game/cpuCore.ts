// Software renderer core. No WebGL required.
//
// The world is marched once per azimuth column (front to back, so occlusion is
// free), shaded in linear HDR, then warped to the screen with bilinear
// filtering. Cost is O(columns x steps + pixels) instead of O(pixels x steps),
// and any pitch or roll works because the column buffer is world-aligned.
import { SA, SE, skyRow } from "./atmosphere";
import { CGAIN, CH, cloudProfile, CN, CTILE, DN, halfVolume, LEVELS, LN, maxGrid, mips4x8, mipsU16, mipsU8, SUNK, tileI32, tileU16, tileU8 } from "./bake";
import { H_OFF, H_SCALE, LOGN, N, TEXEL } from "./config";
import { P } from "./env";
import { wrapPi } from "./math";

const B = 8; // warp grid cell in pixels
const BIAS = 8 * N;
const CURV = 1 / (2 * 6371000);
const FB = 14, BIN = 300;
const M = 0xff00ff;
const KM = 1400;
const SKX = new Float32Array([0.146, -0.146, 0, 0]), SKZ = new Float32Array([0, 0, 0.146, -0.146]);

/** sRGB(ACES(x)) indexed by sqrt(x) * 1024. */
export const TONE = (() => {
  const t = new Uint8Array(4097);
  for (let i = 0; i <= 4096; i++) {
    const x = (i / 1024) ** 2 * 0.92;
    let y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    y = y < 0 ? 0 : y > 1 ? 1 : y;
    t[i] = Math.round((y <= 0.0031308 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055) * 255);
  }
  return t;
})();
const SQ = (() => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) t[i] = (i / 255) ** 2; return t; })();
/** exp(-i / 512) for i in 0..4096. */
const EXF = (() => { const t = new Float32Array(4097); for (let i = 0; i <= 4096; i++) t[i] = Math.exp(-i / 512); return t; })();
const EXPN = (() => { const t = new Float32Array(257); for (let i = 0; i < 257; i++) t[i] = i === 256 ? 0 : Math.exp(-i / 32); return t; })();

export interface CoreWorld {
  height: Uint16Array;
  albedo: Int32Array;
  emis: Uint8Array;
  waves: Int32Array;
  cloud: Uint8Array;
  cirrus: Uint8Array;
  wisps: Int8Array;
}

export class CpuCore {
  private hm: Uint16Array[] = [];
  private al: Int32Array[] = [];
  private em: Uint8Array[] = [];
  private sn: Uint8Array[] = [];
  private maxC: Float32Array = new Float32Array(0);
  private hMax = 3000;
  private waves: Int32Array = new Int32Array(0);
  private V: Uint8Array[] = [];
  private cir: Uint8Array = new Uint8Array(0);
  private wisp: Int8Array = new Int8Array(65536);
  private det: Uint8Array[] = [0, 1, 2].map(() => new Uint8Array(DN * DN).fill(128));
  private L: Uint8Array[] = [];
  private occ: Uint8Array = new Uint8Array(LN * LN).fill(1);
  private lut: Float32Array = new Float32Array(SE * SA * 3);

  // per-frame tables
  private dist = new Float32Array(KM);
  private invD = new Float32Array(KM);
  private dTex = new Float32Array(KM);
  private camK = new Float32Array(KM);
  private lev = new Uint8Array(KM);
  private skip = new Uint16Array(KM);
  private kInv = new Int32Array(1024);
  private K = 0;
  private grow = 0;
  private fog = new Float32Array(FB * 3);
  private flag = new Uint8Array(9000);
  private wI = new Int32Array(9000);
  private wH = new Float32Array(9000);
  private nE = 0;
  private slope = new Float32Array(9000);
  private cosr = new Float32Array(9000);
  private skyE = new Float32Array(2400);
  private wT = new Float32Array(65 * 3);
  private thr = new Float32Array(CH + 1);
  private amb = new Float32Array(CH + 1);

  // column scratch
  private cr = new Float32Array(9000);
  private cg = new Float32Array(9000);
  private cb = new Float32Array(9000);
  private dep = new Float32Array(9000);
  private wF = new Float32Array(9000);
  private wS = new Float32Array(9000);
  private skyLo = new Float32Array(2400 * 3);
  private cLo = new Float32Array(2400 * 5);
  private refl = new Float32Array(32 * 3);
  private eRow = new Int32Array(128);
  private eFr = new Float32Array(128);
  private rowLo = new Int32Array(8300);
  private rowHi = new Int32Array(8300);
  private gu = new Float32Array(30000);
  private gv = new Float32Array(30000);
  private pol: Int32Array = new Int32Array(0);
  private dpol: Float32Array = new Float32Array(0);
  private cld: Float32Array = new Float32Array(0);
  private cl1 = new Float32Array(5);
  private mark = [new Uint8Array(2400), new Uint8Array(2400)];

  /** Milliseconds spent in clouds, columns and warp during the last render. */
  stat = new Float64Array(3);

  constructor() {
    for (let i = 0; i <= 64; i++) {
      const d = (i / 3.2) ** 2;
      this.wT[i * 3] = Math.exp(-0.3 * d); this.wT[i * 3 + 1] = Math.exp(-0.052 * d); this.wT[i * 3 + 2] = Math.exp(-0.034 * d);
    }
  }

  setWorld(w: CoreWorld): void {
    this.hm = mipsU16(w.height).map(tileU16); this.al = mips4x8(w.albedo).map(tileI32); this.em = mipsU8(w.emis).map(tileU8);
    this.maxC = maxGrid(w.height); this.waves = w.waves; this.cir = w.cirrus; this.wisp = w.wisps;
    const v1 = halfVolume(w.cloud, CN); this.V = [w.cloud, v1, halfVolume(v1, CN / 2)];
    this.hMax = 0;
    for (let i = 0; i < this.maxC.length; i++) this.hMax = Math.max(this.hMax, this.maxC[i]);
  }
  /** Takes a finished, tiled mip chain so swapping light costs nothing here. */
  setSun(mips: Uint8Array[]): void { this.sn = mips; }
  setDetail(d: Uint8Array[]): void { this.det = d; }
  setClouds(L: Uint8Array, occ: Uint8Array): void { const a = halfVolume(L, LN); this.L = [L, a, halfVolume(a, LN / 2)]; this.occ = occ; }
  setSky(l: Float32Array): void { this.lut = l; }
  get ready(): boolean { return this.sn.length > 0 && this.hm.length > 0 && this.L.length > 0; }

  private tables(p: Float64Array, vS: number, RS: number): number {
    const g = p[P.GR], CY = p[1], dist = this.dist;
    if (g !== this.grow) {
      this.grow = g;
      let d = 2.5, k = 0;
      while (d < 47000 && k < KM - 1) { dist[k] = d; this.invD[k] = 1 / d; this.dTex[k] = d / TEXEL; k++; d += Math.max(2.4, d * g * (1 + d * 5e-5)); }
      this.K = k;
      let j = 0;
      for (let i = 0; i < 1024; i++) { const t = (i / 4.6) ** 2; while (j < k - 1 && dist[j + 1] < t) j++; this.kInv[i] = Math.max(0, j - 1); }
      for (let i = 0, q = 0; i < k; i++) { while (q < k - 1 && dist[q + 1] < dist[i] + 370) q++; this.skip[i] = Math.max(0, q - i - 1); }
    }
    const K = this.K, foc = p[P.FOC], agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < K; k++) {
      const d = dist[k];
      this.camK[k] = CY + d * d * CURV;
      const st = d * g, foot = Math.max(d / foc, Math.min((d * d) / (agl * foc), d * 0.05) * 0.4, st * 0.42);
      const l = Math.log2(foot / TEXEL) + 0.35;
      this.lev[k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
    }
    // aerial perspective: mean extinction between the camera and a target altitude
    const mh = p[P.MH], eR = Math.exp(-CY / 8000), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b = 0; b < FB; b++) {
      const h = b * BIN, d = CY - h, z = Math.abs(d) < 2;
      const r = z ? eR : (8000 * (Math.exp(-h / 8000) - eR)) / d, m = (z ? eM : (1500 * (Math.exp(-h / 1500) - eM)) / d) * p[P.FM] + (z ? eF : (mh * (Math.exp(-h / mh) - eF)) / d) * p[P.MI];
      for (let c = 0; c < 3; c++) this.fog[b * 3 + c] = (p[P.FR + c] * r + m) * 512;
    }
    const RT = Math.min(8990, Math.ceil(4 * vS));
    for (let r = 0; r <= RT + 1; r++) {
      let v = r / vS - 2;
      if (v > 1.9995) v = 1.9995; else if (v < -1.9995) v = -1.9995;
      const s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v;
      this.slope[r] = s; this.cosr[r] = 1 / Math.sqrt(1 + s * s);
    }
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / RS) + 2); i < n; i++) this.skyE[i] = skyRow(Math.atan(this.slope[Math.min(RT, i * RS)]));
    cloudProfile(p[P.CV], p[P.ST], this.thr, this.amb);
    this.thr[CH] = 2; this.amb[CH] = 1;
    return RT;
  }

  groundAt(x: number, z: number): number {
    const u = x / TEXEL + BIAS, v = z / TEXEL + BIAS, i = u | 0, j = v | 0, fx = u - i, fy = v - j, m = N - 1, h = this.hm[0];
    const x0 = i & m, x1 = (i + 1) & m, y0 = j & m, y1 = (j + 1) & m;
    const X0 = ((x0 & -8) << 2) | (x0 & 7), X1 = ((x1 & -8) << 2) | (x1 & 7), Y0 = ((y0 & -4) << LOGN) | ((y0 & 3) << 3), Y1 = ((y1 & -4) << LOGN) | ((y1 & 3) << 3);
    const a = h[Y0 | X0], b = h[Y0 | X1], c = h[Y1 | X0], d = h[Y1 | X1];
    const y = (a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy) * H_SCALE - H_OFF;
    return y < 0 ? 0 : y;
  }

  /** Volumetric march along one ray: writes sun, ambient, transmittance, depth. */
  private cloudRay(p: Float64Array, dx: number, dy: number, dz: number, out: Float32Array): void {
    const CY = p[1], CB = p[P.CB], CT = p[P.CT], occ = this.occ, thr = this.thr, amb = this.amb, sg = p[P.CD];
    let T = 1, As = 0, Aa = 0, Ds = 0, Dw = 0;
    let t0 = 0, t1 = 0;
    if (Math.abs(dy) > 1e-5) {
      const a = (CB - CY) / dy, b = (CT - CY) / dy;
      t0 = Math.max(0, Math.min(a, b)); t1 = Math.min(38000, Math.max(a, b));
    } else if (CY > CB && CY < CT) t1 = 38000;
    if (t1 > t0) {
      const iY = CH / (CT - CB), ady = Math.abs(dy) * iY, lim = ady > 1e-4 ? 0.9 / ady : 1e9;
      const X0 = p[0] + p[P.WX] + CTILE * 4, Z0 = p[2] + p[P.WZ] + CTILE * 4, iO = LN / CTILE;
      const gr = p[P.CS] > 5 ? 0.042 : 0.03;
      let t = t0 + 4, lv = -1, V = this.V[0], L = this.L[0], nV = CN, nL = LN, iC = 1, iL = 1;
      for (let n = 0; n < 130 && t < t1; n++) {
        const l = t < 5500 ? 0 : t < 13000 ? 1 : 2;
        if (l !== lv) { lv = l; V = this.V[l]; L = this.L[l]; nV = CN >> l; nL = LN >> l; iC = nV / CTILE; iL = nL / CTILE; }
        let dt = t * gr; if (dt < 46) dt = 46; if (dt > lim) dt = lim;
        const wx = X0 + dx * t, wz = Z0 + dz * t;
        if (!occ[(((wz * iO) | 0) & 127) * LN + (((wx * iO) | 0) & 127)]) { t += dt < 150 ? 150 : dt; continue; }
        const y = (CY + dy * t - CB) * iY - 0.5, iy = y < 0 ? 0 : y | 0;
        if (iy >= CH - 1) { t += dt; continue; }
        const x = wx * iC - 0.5, z = wz * iC - 0.5, ix = x | 0, iz = z | 0, mk = nV - 1;
        const fx = x - ix, fz = z - iz, fy = y < 0 ? 0 : y - iy, r0 = (iz & mk) * nV, r1 = ((iz + 1) & mk) * nV, c0 = ix & mk, c1 = (ix + 1) & mk;
        const a = (r0 + c0) * CH + iy, b = (r0 + c1) * CH + iy, c = (r1 + c0) * CH + iy, d = (r1 + c1) * CH + iy;
        const w3 = fx * fz, w1 = fx - w3, w2 = fz - w3, w0 = 1 - fx - w2;
        const v0 = V[a] * w0 + V[b] * w1 + V[c] * w2 + V[d] * w3, v1 = V[a + 1] * w0 + V[b + 1] * w1 + V[c + 1] * w2 + V[d + 1] * w3;
        let de = ((v0 + (v1 - v0) * fy) * 0.00392157 - (thr[iy] + (thr[iy + 1] - thr[iy]) * fy)) * CGAIN;
        if (de > 0) {
          if (de > 1) de = 1;
          if (t > 25000) de *= (38000 - t) / 13000;
          const lx = wx * iL - 0.5, lz = wz * iL - 0.5, jx = lx | 0, jz = lz | 0, gx = lx - jx, gz = lz - jz, ml = nL - 1;
          const q0 = (jz & ml) * nL, q1 = ((jz + 1) & ml) * nL, e0 = jx & ml, e1 = (jx + 1) & ml;
          const o0 = (q0 + e0) * CH + iy, o1 = (q0 + e1) * CH + iy, o2 = (q1 + e0) * CH + iy, o3 = (q1 + e1) * CH + iy;
          const u3 = gx * gz, u1 = gx - u3, u2 = gz - u3, u0 = 1 - gx - u2;
          const l0 = L[o0] * u0 + L[o1] * u1 + L[o2] * u2 + L[o3] * u3, l1 = L[o0 + 1] * u0 + L[o1 + 1] * u1 + L[o2 + 1] * u2 + L[o3 + 1] * u3;
          const q = de * sg * dt, e = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q), w = T * (1 - e);
          As += w * (l0 + (l1 - l0) * fy); Aa += w * (amb[iy] + (amb[iy + 1] - amb[iy]) * fy);
          Ds += w * t; Dw += w; T *= e;
          if (T < 0.025) { T = 0; break; }
        }
        t += dt;
      }
    }
    out[0] = As * 0.00392157; out[1] = Aa; out[2] = T; out[3] = Dw > 0.002 ? Ds / Dw : 90000;
  }

  /**
   * Renders pixel columns [x0, x1) of a WxH frame into `out` (row-major strip).
   * `aux` receives [terrain distance, cloud transmittance, cloud distance] on an
   * 8 px grid so sprites can be occluded.
   */
  render(p: Float64Array, x0: number, x1: number, out: Int32Array, aux: Float32Array): void {
    const W = p[P.W], H = p[P.H], f = p[P.FOC], q = p[P.Q], CS = p[P.CS] | 0;
    const rx = p[3], ry = p[4], rz = p[5], ux = p[6], uy = p[7], uz = p[8], fx = p[9], fy = p[10], fz = p[11];
    const hw = W / 2, hh = H / 2;

    // ── column / row scales
    let cm = 0;
    for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) {
      const X = (i / 6 - 0.5) * W, Y = (0.5 - j / 6) * H;
      const dx = fx * f + rx * X + ux * Y, dy = fy * f + ry * X + uy * Y, dz = fz * f + rz * X + uz * Y, h = dx * dx + dz * dz;
      const c = h / (h + dy * dy);
      if (c > cm) cm = c;
    }
    cm = Math.sqrt(cm); if (cm > 0.97) cm = 1;
    let uS = f * q * Math.max(0.2, cm);
    const vS = f * q;
    const RT = this.tables(p, vS, CS);

    // ── is the nadir or zenith inside this strip?
    let pole = 0, pxs = 0, pys = 0;
    for (let s = -1; s <= 1; s += 2) {
      const d = fy * s;
      if (d > 0.02) {
        const sx = hw + (f * ry * s) / d, sy = hh - (f * uy * s) / d;
        if (sx > x0 - 14 && sx < x1 + 14 && sy > -14 && sy < H + 14) { pole = s; pxs = sx; pys = sy; }
      }
    }
    const sw = x1 - x0, gw = Math.ceil(sw / B) + 1, gh = Math.ceil(H / B) + 1, gu = this.gu, gv = this.gv;
    const mx = (x0 + x1) / 2 - hw, uRef = pole ? 0 : Math.atan2(fx * f + rx * mx, -(fz * f + rz * mx));
    let u0 = 1e9, u1 = -1e9;
    for (let j = 0, o = 0; j < gh; j++) {
      const Y = hh - (j * B + 0.5);
      for (let i = 0; i < gw; i++, o++) {
        const X = x0 + i * B + 0.5 - hw;
        const dx = fx * f + rx * X + ux * Y, dy = fy * f + ry * X + uy * Y, dz = fz * f + rz * X + uz * Y;
        const h = Math.sqrt(dx * dx + dz * dz) + 1e-6, s = dy / h;
        const u = wrapPi(Math.atan2(dx, -dz) - uRef);
        gu[o] = u; gv[o] = s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
      }
    }
    let nC: number, c0: number;
    if (pole) { nC = Math.min(8000, Math.ceil((uS * Math.PI * 2) / CS) * CS); uS = nC / (Math.PI * 2); c0 = 0; }
    else { c0 = Math.floor(((uRef + u0) * uS) / CS) * CS - CS; nC = Math.min(8200, Math.ceil((uRef + u1) * uS) - c0 + CS + 2); }

    // ── visible row span of every column
    const rowLo = this.rowLo, rowHi = this.rowHi;
    rowLo.fill(1 << 29, 0, nC); rowHi.fill(-1, 0, nC);
    let rMin = RT, rMax = 0;
    for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
      const o = j * gw + i, a = gu[o];
      let b = gu[o + 1], c = gu[o + gw], d = gu[o + gw + 1];
      if (pole) { b = a + wrapPi(b - a); c = a + wrapPi(c - a); d = a + wrapPi(d - a); }
      let lo = Math.floor((Math.min(a, b, c, d) + uRef) * uS) - c0, hi = Math.floor((Math.max(a, b, c, d) + uRef) * uS) - c0 + 1;
      const e = gv[o], g = gv[o + 1], h = gv[o + gw], k = gv[o + gw + 1];
      let r0 = Math.floor((Math.min(e, g, h, k) + 2) * vS), r1 = Math.floor((Math.max(e, g, h, k) + 2) * vS) + 1;
      if (pole) {
        const X = x0 + i * B, Y = j * B;
        if (pxs > X - 10 && pxs < X + B + 10 && pys > Y - 10 && pys < Y + B + 10) { lo = 0; hi = nC - 1; if (pole < 0) r0 = 0; else r1 = RT; }
      }
      if (r0 < 0) r0 = 0;
      if (r1 > RT) r1 = RT;
      if (r0 < rMin) rMin = r0;
      if (r1 > rMax) rMax = r1;
      for (let n = lo; n <= hi; n++) {
        const m = pole ? ((n % nC) + nC) % nC : n;
        if (m < 0 || m >= nC) continue;
        if (r0 < rowLo[m]) rowLo[m] = r0;
        if (r1 > rowHi[m]) rowHi[m] = r1;
      }
    }
    const stride = rMax - rMin + 2;
    if (this.pol.length < nC * stride) this.pol = new Int32Array(Math.ceil(nC * stride * 1.25));
    const ds = (stride >> 2) + 2;
    if (this.dpol.length < ((nC >> 2) + 2) * ds) this.dpol = new Float32Array(Math.ceil(((nC >> 2) + 2) * ds * 1.25));

    // ── low-resolution cloud grid, aligned to global azimuth so strips agree
    const nL = pole ? nC / CS : Math.ceil(nC / CS) + 1, rl0 = Math.floor(rMin / CS), nR = Math.ceil(rMax / CS) + 2 - rl0;
    if (this.cld.length < nL * nR * 7) this.cld = new Float32Array(Math.ceil(nL * nR * 7 * 1.25));
    const t0 = performance.now();
    this.clouds(p, nL, c0, uS, CS, rl0, nR, nC, pole);
    const t1 = performance.now();
    this.columns(p, nC, c0, uS, vS, CS, rl0, nR, rMin, stride, nL, pole);
    const t2 = performance.now();
    this.warp(p, x0, out, gw, gh, sw, uRef, uS, vS, c0, nC, rMin, stride, pole, pxs, pys);
    const st = this.stat; st[0] = t1 - t0; st[1] = t2 - t1; st[2] = performance.now() - t2;

    // ── occlusion grid for sprites
    const cld = this.cld, dpol = this.dpol;
    for (let j = 0, k = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++, k += 3) {
      const o = j * gw + i;
      let u = (gu[o] + (pole ? wrapPi(gu[o + gw + 1] - gu[o]) : gu[o + gw + 1] - gu[o]) * 0.5 + uRef) * uS - c0;
      if (pole) u = ((u % nC) + nC) % nC;
      const v = ((gv[o] + gv[o + gw + 1]) * 0.5 + 2) * vS;
      const iu = Math.max(0, Math.min(nC - 1, u | 0)), iv = Math.max(rMin, Math.min(rMax, v | 0));
      aux[k] = dpol[(iu >> 2) * ds + ((iv - rMin) >> 2)];
      const c = (Math.min(nL - 1, Math.round(iu / CS)) * nR + Math.min(nR - 1, Math.round(iv / CS) - rl0)) * 7;
      aux[k + 1] = cld[c + 3]; aux[k + 2] = cld[c + 4];
    }
  }

  /** Bilinear resample of the column buffer to the screen, 16.16 fixed point. */
  private warp(p: Float64Array, x0: number, out: Int32Array, gw: number, gh: number, sw: number, uRef: number, uS: number, vS: number, c0: number, nC: number, rMin: number, stride: number, pole: number, pxs: number, pys: number): void {
    const H = p[P.H], pol = this.pol, gu = this.gu, gv = this.gv, k0 = (uRef * uS - c0) + (pole ? nC * 2 : 0);
    for (let j = 0; j < gh - 1; j++) {
      const yb = j * B, ye = Math.min(H, yb + B);
      for (let i = 0; i < gw - 1; i++) {
        const o = j * gw + i, xb = i * B, xe = Math.min(sw, xb + B), a = gu[o];
        let b = gu[o + 1], c = gu[o + gw], d = gu[o + gw + 1];
        if (pole) {
          b = a + wrapPi(b - a); c = a + wrapPi(c - a); d = a + wrapPi(d - a);
          if (pxs > x0 + xb - 28 && pxs < x0 + xe + 28 && pys > yb - 28 && pys < ye + 28) { this.warpPole(p, x0, out, sw, xb, xe, yb, ye, uS, vS, nC, rMin, stride); continue; }
        }
        const ua = (a * uS + k0) * 65536, ub = (b * uS + k0) * 65536, uc = (c * uS + k0) * 65536, ud = (d * uS + k0) * 65536;
        const va = ((gv[o] + 2) * vS - rMin) * 65536, vb = ((gv[o + 1] + 2) * vS - rMin) * 65536, vc = ((gv[o + gw] + 2) * vS - rMin) * 65536, vd = ((gv[o + gw + 1] + 2) * vS - rMin) * 65536;
        for (let y = yb; y < ye; y++) {
          const t = (y - yb) * 0.125, us = ua + (uc - ua) * t, vs = va + (vc - va) * t;
          const du = ((ub + (ud - ub) * t - us) * 0.125) | 0, dv = ((vb + (vd - vb) * t - vs) * 0.125) | 0;
          let u = us | 0, v = vs | 0, ot = y * sw + xb;
          for (let x = xb; x < xe; x++) {
            let iu = u >> 16;
            const fu = (u >> 12) & 15, fv = (v >> 12) & 15;
            let C = iu + 1;
            if (pole) { iu %= nC; C = iu + 1 === nC ? 0 : iu + 1; }
            const A = Math.imul(iu, stride) + (v >> 16);
            C = Math.imul(C, stride) + (v >> 16);
            const w3 = Math.imul(fu, fv), w2 = (fu << 4) - w3, w1 = (fv << 4) - w3, w0 = 256 - w1 - w2 - w3;
            const e = pol[A], g = pol[A + 1], h = pol[C], k = pol[C + 1];
            const rb = (Math.imul(e & M, w0) + Math.imul(g & M, w1) + Math.imul(h & M, w2) + Math.imul(k & M, w3)) >>> 8;
            const gg = Math.imul(e & 0xff00, w0) + Math.imul(g & 0xff00, w1) + Math.imul(h & 0xff00, w2) + Math.imul(k & 0xff00, w3);
            out[ot++] = -16777216 | (rb & M) | ((gg >>> 8) & 0xff00);
            u = (u + du) | 0; v = (v + dv) | 0;
          }
        }
      }
    }
  }

  /** Exact per-pixel resample for the few blocks touching the nadir or zenith. */
  private warpPole(p: Float64Array, x0: number, out: Int32Array, sw: number, xb: number, xe: number, yb: number, ye: number, uS: number, vS: number, nC: number, rMin: number, stride: number): void {
    const f = p[P.FOC], hw = p[P.W] / 2, hh = p[P.H] / 2, pol = this.pol;
    for (let y = yb; y < ye; y++) for (let x = xb; x < xe; x++) {
      const X = x0 + x + 0.5 - hw, Y = hh - y - 0.5;
      const dx = p[9] * f + p[3] * X + p[6] * Y, dy = p[10] * f + p[4] * X + p[7] * Y, dz = p[11] * f + p[5] * X + p[8] * Y;
      const s = dy / (Math.sqrt(dx * dx + dz * dz) + 1e-6), v = s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s;
      let u = Math.atan2(dx, -dz) * uS; u = ((u % nC) + nC) % nC;
      const r = (v + 2) * vS - rMin, iu = u | 0, iv = r | 0, fu = ((u - iu) * 16) | 0, fv = ((r - iv) * 16) | 0;
      const A = iu * stride + iv, C = (iu + 1 === nC ? 0 : iu + 1) * stride + iv;
      const w3 = fu * fv, w2 = fu * 16 - w3, w1 = fv * 16 - w3, w0 = 256 - w1 - w2 - w3, e = pol[A], g = pol[A + 1], h = pol[C], k = pol[C + 1];
      const rb = (Math.imul(e & M, w0) + Math.imul(g & M, w1) + Math.imul(h & M, w2) + Math.imul(k & M, w3)) >>> 8;
      const gg = Math.imul(e & 0xff00, w0) + Math.imul(g & 0xff00, w1) + Math.imul(h & 0xff00, w2) + Math.imul(k & 0xff00, w3);
      out[y * sw + x] = -16777216 | (rb & M) | ((gg >>> 8) & 0xff00);
    }
  }

  private clouds(p: Float64Array, nL: number, c0: number, uS: number, CS: number, rl0: number, nR: number, nC: number, pole: number): void {
    const cld = this.cld, o4 = this.cl1, slope = this.slope, cosr = this.cosr, cir = this.cir;
    const lx = p[15], ly = p[16], lz = p[17], CY = p[1], ci = p[P.CI], fl = p[P.FL], rowLo = this.rowLo, rowHi = this.rowHi;
    const agr = p[P.AG] * 0.5, agg = p[P.AG + 1] * 0.5, agb = p[P.AG + 2] * 0.5, ex = p[P.EX], lut = this.lut;
    const mH = p[P.FM], hzR = Math.min(SE - 2, skyRow(0.02) | 0);
    for (let j = 0; j < nL; j++) {
      let lo = 1 << 29, hi = -1;
      for (let n = -CS; n <= CS; n++) {
        let c = j * CS + n;
        if (pole) c = ((c % nC) + nC) % nC; else if (c < 0 || c >= nC) continue;
        if (rowLo[c] < lo) lo = rowLo[c];
        if (rowHi[c] > hi) hi = rowHi[c];
      }
      const jo = j * nR * 7;
      if (hi < 0) { for (let r = 0; r < nR; r++) { cld[jo + r * 7 + 3] = 1; cld[jo + r * 7 + 4] = 90000; } continue; }
      const az = (j * CS + c0) / uS, sA = Math.sin(az), cA = Math.cos(az);
      let da = Math.sqrt(Math.abs(wrapPi(az - p[P.SZ])) / Math.PI) * (SA - 1);
      const ia = Math.min(SA - 2, da | 0); da -= ia;
      const ho = (hzR * SA + ia) * 3;
      const hr = (lut[ho] + (lut[ho + 3] - lut[ho]) * da) * ex * p[P.FG], hg = (lut[ho + 1] + (lut[ho + 4] - lut[ho + 1]) * da) * ex * p[P.FG + 1], hb = (lut[ho + 2] + (lut[ho + 5] - lut[ho + 2]) * da) * ex * p[P.FG + 2];
      const r0 = Math.max(rl0, Math.floor(lo / CS)), r1 = Math.min(rl0 + nR - 1, Math.ceil(hi / CS) + 1);
      for (let r = r0; r <= r1; r++) {
        const s = slope[r * CS], c = cosr[r * CS], dx = sA * c, dy = s * c, dz = -cA * c;
        this.cloudRay(p, dx, dy, dz, o4);
        const T = o4[2], D = o4[3], o = jo + (r - rl0) * 7;
        let cA2 = 0, cB2 = 0;
        const mu = dx * lx + dy * ly + dz * lz;
        const g1 = 1.5376 - 1.48 * mu, hgF = 0.4524 / (g1 * Math.sqrt(g1)), g2 = 1.09 + 0.6 * mu, hgB = 0.91 / (g2 * Math.sqrt(g2));
        const ph = o4[0] * (0.62 + 0.055 * hgF + 0.18 * hgB), Aa = o4[1], op = 1 - T;
        let R = p[P.CC] * ph + p[P.AM] * Aa * 0.92 + agr * op, G = p[P.CC + 1] * ph + p[P.AM + 1] * Aa * 0.92 + agg * op, Bl = p[P.CC + 2] * ph + p[P.AM + 2] * Aa * 0.92 + agb * op;
        if (fl > 0.01 && op > 0.01) {
          const X = p[0] + dx * D - p[P.FP], Y = CY + dy * D - p[P.FP + 1], Z = p[2] + dz * D - p[P.FP + 2];
          const e = (fl * 7 * op) / (1 + (X * X + Y * Y + Z * Z) / (1900 * 1900));
          R += e * 0.75; G += e * 0.82; Bl += e;
        }
        if (op > 0.002) {
          // distant cloud sinks into the haze
          const tm = Math.exp(-D * mH * 0.32 * Math.exp(-CY / 6000)), tr = Math.exp(-D * p[P.FR] * 0.72) * tm, tg = Math.exp(-D * p[P.FR + 1] * 0.72) * tm, tb = Math.exp(-D * p[P.FR + 2] * 0.72) * tm;
          R = R * tr + hr * (1 - tr) * op; G = G * tg + hg * (1 - tg) * op; Bl = Bl * tb + hb * (1 - tb) * op;
        }
        if (ci > 0.02 && dy > 0.015 && CY < 9300 && T > 0.02) {
          const t = (9600 - CY) / dy;
          if (t < 160000) {
            const x = (p[0] + dx * t + p[P.WX] * 2) / 150 + 65536, z = (p[2] + dz * t) / 150 + 65536, ix = x | 0, iz = z | 0, fx = x - ix, fz = z - iz;
            const a = cir[(iz & 255) * 256 + (ix & 255)], b = cir[(iz & 255) * 256 + ((ix + 1) & 255)], e = cir[((iz + 1) & 255) * 256 + (ix & 255)], g = cir[((iz + 1) & 255) * 256 + ((ix + 1) & 255)];
            const al = ((a + (b - a) * fx) * (1 - fz) + (e + (g - e) * fx) * fz) * 0.0034 * ci * Math.min(1, (160000 - t) / 80000) * Math.min(1, dy * 9);
            cA2 = al; cB2 = al * (0.5 + 0.05 * hgF);
          }
        }
        cld[o] = R; cld[o + 1] = G; cld[o + 2] = Bl; cld[o + 3] = T; cld[o + 4] = D; cld[o + 5] = cA2; cld[o + 6] = cB2;
      }
      // Clear cells inherit the depth of the cloud right beside them (one cell only) so edges stay coherent.
      const mark = this.mark, prev = jo - nR * 7;
      for (let r = r0; r <= r1; r++) { const k = r - rl0; mark[j & 1][k] = cld[jo + k * 7 + 4] < 80000 ? 1 : 0; }
      const mc = mark[j & 1], mp = mark[(j + 1) & 1];
      for (let r = r0; r <= r1; r++) {
        const k = r - rl0, o = jo + k * 7 + 4;
        if (!mc[k]) {
          if (r > r0 && mc[k - 1]) cld[o] = cld[o - 7]; else if (r < r1 && mc[k + 1]) cld[o] = cld[o + 7]; else if (j > 0 && mp[k]) cld[o] = cld[prev + k * 7 + 4];
        } else if (j > 0 && !mp[k] && cld[prev + k * 7 + 4] > 80000) cld[prev + k * 7 + 4] = cld[o];
      }
    }
  }

  private columns(p: Float64Array, nC: number, c0: number, uS: number, vS: number, CS: number, rl0: number, nR: number, rB: number, stride: number, nL: number, pole: number): void {
    const skyE = this.skyE, skyLo = this.skyLo, cLo = this.cLo, cld = this.cld, lut = this.lut, rowLo = this.rowLo, rowHi = this.rowHi, dep = this.dep, dpol = this.dpol;
    const ex = p[P.EX], iRS = 1 / CS, wet = p[P.WE], ds = (stride >> 2) + 2;
    const hzRow = skyRow(0.012), hzI = Math.min(SE - 2, hzRow | 0), hzF = hzRow - hzI, hzT = 0.4 * Math.min(1, p[P.MI] * 2500), g0 = p[P.FG], g1 = p[P.FG + 1], g2 = p[P.FG + 2];
    for (let c = 0; c < nC; c++) {
      const r0 = rowLo[c], r1 = rowHi[c];
      if (r1 < r0) continue;
      const az = (c + c0) / uS, sA = Math.sin(az), cA = Math.cos(az), cB = c * stride - rB;

      // ── sky radiance for this azimuth on the low-res rows
      let da = Math.sqrt(Math.abs(wrapPi(az - p[P.SZ])) / Math.PI) * (SA - 1);
      const ia = Math.min(SA - 2, da | 0); da -= ia;
      const q0 = Math.max(rl0, (r0 * iRS) | 0), q1 = Math.min(rl0 + nR - 1, ((r1 * iRS) | 0) + 1);
      const v1 = da * ex, v0 = ex - v1;
      for (let q = q0; q <= q1; q++) {
        const e = skyE[q], ie = e >= SE - 1 ? SE - 2 : e | 0, fe = e - ie, o = (ie * SA + ia) * 3, n = o + SA * 3, k = (q - rl0) * 3;
        const w2 = v0 * fe, w3 = v1 * fe, w0 = v0 - w2, w1 = v1 - w3;
        skyLo[k] = lut[o] * w0 + lut[o + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3;
        skyLo[k + 1] = lut[o + 1] * w0 + lut[o + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3;
        skyLo[k + 2] = lut[o + 2] * w0 + lut[o + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3;
      }
      let fR = 0, fG = 0, fB = 0;
      {
        const o = (hzI * SA + ia) * 3, n = o + SA * 3, w2 = v0 * hzF, w3 = v1 * hzF, w0 = v0 - w2, w1 = v1 - w3;
        fR = (lut[o] * w0 + lut[o + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3) * g0; fG = (lut[o + 1] * w0 + lut[o + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3) * g1; fB = (lut[o + 2] * w0 + lut[o + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3) * g2;
        const l = (fR + fG + fB) / 3;
        fR += (l - fR) * hzT; fG += (l * 1.01 - fG) * hzT; fB += (l * 1.03 - fB) * hzT;
      }
      // ── clouds for this azimuth
      {
        const j = c * iRS, j0 = Math.min(nL - 1, j | 0), j1 = pole ? (j0 + 1) % nL : Math.min(nL - 1, j0 + 1), fj = j - j0, a = j0 * nR * 7, b = j1 * nR * 7;
        for (let q = q0 - rl0, e = q1 - rl0; q <= e; q++) {
          const u = a + q * 7, v = b + q * 7, w = q * 5;
          cLo[w] = cld[u] + (cld[v] - cld[u]) * fj; cLo[w + 1] = cld[u + 1] + (cld[v + 1] - cld[u + 1]) * fj; cLo[w + 2] = cld[u + 2] + (cld[v + 2] - cld[u + 2]) * fj;
          cLo[w + 3] = cld[u + 3] + (cld[v + 3] - cld[u + 3]) * fj; cLo[w + 4] = cld[u + 4] + (cld[v + 4] - cld[u + 4]) * fj;
          const A = cld[u + 5] + (cld[v + 5] - cld[u + 5]) * fj;
          if (A > 0.002) {
            const Bq = cld[u + 6] + (cld[v + 6] - cld[u + 6]) * fj, k = q * 3, e = 1 - A, am = A * 0.3;
            skyLo[k] = skyLo[k] * e + p[P.CC] * Bq + p[P.AM] * am; skyLo[k + 1] = skyLo[k + 1] * e + p[P.CC + 1] * Bq + p[P.AM + 1] * am; skyLo[k + 2] = skyLo[k + 2] * e + p[P.CC + 2] * Bq + p[P.AM + 2] * am;
          }
        }
      }
      const rT = this.march(p, sA, cA, r0, r1, vS);
      const nW = this.land(p, sA, cA, r0, rT, fR, fG, fB, iRS, rl0);
      if (nW > 0) this.water(p, sA, cA, nW, fR, fG, fB, iRS, rl0);
      if (nW > 0 || wet > 0.05) this.reflect(p, r0, rT, vS, iRS, rl0, q0 - rl0, q1 - rl0, ia, da);
      this.compose(p, sA, cA, r0, r1, rT, cB, CS, rl0);
      if ((c & 3) === 0) { const dB = (c >> 2) * ds; for (let q = rB + ((r0 - rB + 3) & ~3); q <= r1; q += 4) dpol[dB + ((q - rB) >> 2)] = q < rT ? dep[q] : 1e9; }
    }
  }

  /** Front-to-back height march: distance, mip level and water flag per row. Returns the first sky row. */
  private march(p: Float64Array, sA: number, cA: number, r0: number, r1: number, vS: number): number {
    const hm = this.hm, lev = this.lev, maxC = this.maxC, dist = this.dist, invD = this.invD, dTex = this.dTex, camK = this.camK, skip = this.skip, slope = this.slope, dep = this.dep, flag = this.flag, eRow = this.eRow, eFr = this.eFr;
    const K = this.K, hMax = this.hMax, CX = p[0], CY = p[1], CZ = p[2], cu = CX / TEXEL + BIAS, cv = CZ / TEXEL + BIAS, far = p[P.FAR];
    let r = r0, sC = slope[r0], d0 = 2.5;
    for (let g = 0; g < 130; g++) {
      if (CY + sC * d0 <= maxC[(((CZ - cA * d0) / 384 + 1024) & 127) * 128 + (((CX + sA * d0) / 384 + 1024) & 127)]) break;
      d0 += 384;
      if (d0 > far) break;
    }
    d0 -= 384;
    let k = d0 < 2.5 ? 0 : this.kInv[Math.min(1023, (Math.sqrt(d0) * 4.6) | 0)];
    let lvl = -1, hL = hm[0], sh = 11, mk = 2047, isc = 1, off = 0, sP = 0, iP = 0, wP = false, first = true, vis = false, nE = 0;
    for (; k < K; k++) {
      if (lev[k] !== lvl) { lvl = lev[k]; hL = hm[lvl]; sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1 / (1 << lvl); off = ((1 << lvl) - 1) * 0.5; }
      const dt = dTex[k], su = (cu + sA * dt - off) * isc, sv = (cv - cA * dt - off) * isc, ix = su | 0, iy = sv | 0, fx = su - ix, fy = sv - iy;
      const x0 = ix & mk, x1 = (ix + 1) & mk, y0 = iy & mk, y1 = (iy + 1) & mk;
      const ra = ((y0 & -4) << sh) | ((y0 & 3) << 3), rb = ((y1 & -4) << sh) | ((y1 & 3) << 3), ca = ((x0 & -8) << 2) | (x0 & 7), cc = ((x1 & -8) << 2) | (x1 & 7);
      const h0 = hL[ra | ca], h1 = hL[rb | ca], h2 = hL[ra | cc], t0 = h0 + (h2 - h0) * fx, t1 = h1 + (hL[rb | cc] - h1) * fx;
      let y = (t0 + (t1 - t0) * fy) * H_SCALE - H_OFF;
      const wat = y < 0;
      if (wat) y = 0;
      const iD = invD[k], s = (y - camK[k]) * iD;
      if (s < sC) {
        if (vis) {
          // silhouette: remember its sub-pixel height for coverage blending
          vis = false;
          if (nE < 128) { const v = sP > 1 ? 2 - 1 / sP : sP < -1 ? -2 - 1 / sP : sP; eRow[nE] = r - 1; eFr[nE++] = (v + 2) * vS - (r - 1); }
        }
        sP = s; iP = iD; wP = wat; first = false;
        if (sC > 0 && (hMax - camK[k]) * iD < sC) break;
        // hidden valley: jump ahead while the sight line clears the max grid
        const n = skip[k];
        if (n > 2 && (k & 3) === 0) {
          const D = dist[k];
          if (CY + sC * D > maxC[(((CZ - cA * D) / 384 + 1024) & 127) * 128 + (((CX + sA * D) / 384 + 1024) & 127)]) { k += n; first = true; }
        }
        continue;
      }
      const gx = h2 - h0, gz = t1 - t0, dr = (gx < 0 ? -gx : gx) > (gz < 0 ? -gz : gz) ? (gx > 0 ? 0 : 1) : gz > 0 ? 2 : 3;
      const fg = (dr << 4) | (lvl << 1) | (wat || wP ? 1 : 0);
      if (first) { const d = dist[k]; do { dep[r] = d; flag[r] = fg; r++; } while (r <= r1 && slope[r] <= s); } else {
        const m = (iD - iP) / (s - sP), b = iP - sP * m;
        do { dep[r] = 1 / (b + slope[r] * m); flag[r] = fg; r++; } while (r <= r1 && slope[r] <= s);
      }
      if (r > r1) { this.nE = nE; return r; }
      sC = slope[r]; vis = true; sP = s; iP = iD; wP = wat; first = false;
    }
    if (vis && nE < 128) { const v = sP > 1 ? 2 - 1 / sP : sP < -1 ? -2 - 1 / sP : sP; eRow[nE] = r - 1; eFr[nE++] = (v + 2) * vS - (r - 1); }
    this.nE = nE;
    return r;
  }

  /** Direct light reaching a point: cloud transmittance towards the source. */
  private shadow(p: Float64Array, x: number, y: number, z: number): number {
    const CB = p[P.CB], ly = Math.max(0.11, p[P.LD + 1]), hc = y < CB ? (CB - y) / ly : 0, L = this.L[0], i = LN / CTILE;
    let l = (((y - CB) * CH) / (p[P.CT] - CB)) | 0; if (l < 0) l = 0; else if (l > CH - 1) l = CH - 1;
    const lx = (x + p[P.WX] + CTILE * 4 + p[P.LD] * hc) * i - 0.5, lz = (z + p[P.WZ] + CTILE * 4 + p[P.LD + 2] * hc) * i - 0.5, jx = lx | 0, jz = lz | 0, ux = lx - jx, uz = lz - jz;
    const e0 = (jz & 127) * LN, e1 = ((jz + 1) & 127) * LN, e2 = jx & 127, e3 = (jx + 1) & 127;
    const a = L[(e0 + e2) * CH + l], b = L[(e1 + e2) * CH + l], t = a + (L[(e0 + e3) * CH + l] - a) * ux, u = b + (L[(e1 + e3) * CH + l] - b) * ux;
    return 1 - Math.min(1, 0.48 + p[P.CV] * 0.52) * (1 - (t + (u - t) * uz) * 0.00392157);
  }

  /** Shades land rows; returns how many rows turned out to be water. */
  private land(p: Float64Array, sA: number, cA: number, r0: number, rT: number, fR: number, fG: number, fB: number, iRS: number, rl0: number): number {
    const dep = this.dep, flag = this.flag, slope = this.slope, hm = this.hm, al = this.al, sn = this.sn, em = this.em, fog = this.fog, skyLo = this.skyLo;
    const cr = this.cr, cg = this.cg, cb = this.cb, wF = this.wF, wS = this.wS, wI = this.wI, wH = this.wH, dR = this.det[0], dC = this.det[1], dS = this.det[2];
    const CX = p[0], CY = p[1], CZ = p[2], cu = CX / TEXEL + BIAS, cv = CZ / TEXEL + BIAS, iT = 1 / TEXEL, wet = p[P.WE], wetK = 1 - 0.3 * wet;
    const sR = p[18] * wetK / (65536 * SUNK), sG = p[19] * wetK / (65536 * SUNK), sB = p[20] * wetK / (65536 * SUNK), aR = p[21] * wetK, aG = p[22] * wetK, aB = p[23] * wetK;
    const night = p[P.NI], emK = night > 0.03 ? night * 2.8 : 0, lavaK = (0.5 + night) * 3.2, emOn = p[P.EM] > 0, nLi = p[P.NL] | 0, f0 = p[P.FAR] * 0.72, f1 = 1 / (p[P.FAR] * 0.27);
    let lvl = -1, hL = hm[0], aL = al[0], sL = sn[0], eL = em[0], sh = 11, mk = 2047, isc = 1, off = 0, nW = 0;
    let nextD = 0, lastY = -1e9, bR = 0, bG = 0, bB = 0, lR = 0, lG = 0, lB = 0, kR = aR, kG = aG, kB = aB;
    for (let r = r0; r < rT; r++) {
      const d = dep[r], fg = flag[r];
      if (((fg >> 1) & 7) !== lvl) { lvl = (fg >> 1) & 7; hL = hm[lvl]; aL = al[lvl]; sL = sn[lvl]; eL = em[lvl]; sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1 / (1 << lvl); off = ((1 << lvl) - 1) * 0.5; }
      const dT = d * iT, tu = cu + sA * dT, tv = cv - cA * dT, au = (tu - off) * isc, av = (tv - off) * isc, jx = au | 0, jy = av | 0;
      const f8 = ((au - jx) * 256) | 0, g8 = ((av - jy) * 256) | 0, e8 = 256 - f8, h8 = 256 - g8;
      const x0 = jx & mk, x1 = (jx + 1) & mk, y0 = jy & mk, y1 = (jy + 1) & mk;
      if (fg & 1) {
        const X0 = ((x0 & -8) << 2) | (x0 & 7), X1 = ((x1 & -8) << 2) | (x1 & 7), Y0 = ((y0 & -4) << sh) | ((y0 & 3) << 3), Y1 = ((y1 & -4) << sh) | ((y1 & 3) << 3);
        const hw = ((hL[Y0 | X0] * e8 + hL[Y0 | X1] * f8) * h8 + (hL[Y1 | X0] * e8 + hL[Y1 | X1] * f8) * g8) * (H_SCALE / 65536) - H_OFF;
        if (hw < 0) { wI[nW] = r; wH[nW++] = -hw; continue; }
      }
      const y = CY + slope[r] * d + d * d * CURV;
      if (d > nextD) {
        nextD = d * 1.04 + 12;
        const cs = this.shadow(p, CX + sA * d, y, CZ - cA * d);
        lR = sR * cs; lG = sG * cs; lB = sB * cs;
        if (nLi > 0) {
          kR = aR; kG = aG; kB = aB; if (nextD > d + 50) nextD = d + 50;
          for (let n = 0; n < nLi; n++) {
            const o = P.LI + n * 7, dx = CX + sA * d - p[o], dy = y - p[o + 1], dz = CZ - cA * d - p[o + 2], e = 1 / (1 + (dx * dx + dy * dy + dz * dz) * p[o + 6]), g = e * e;
            kR += p[o + 3] * g; kG += p[o + 4] * g; kB += p[o + 5] * g;
          }
        }
      }
      if (y - lastY > 35 || lastY - y > 35) {
        lastY = y;
        let bh = y / BIN; if (bh > FB - 1.01) bh = FB - 1.01; else if (bh < 0) bh = 0;
        const bi = bh | 0, bf = bh - bi, o = bi * 3;
        bR = fog[o] + (fog[o + 3] - fog[o]) * bf; bG = fog[o + 1] + (fog[o + 4] - fog[o + 1]) * bf; bB = fog[o + 2] + (fog[o + 5] - fog[o + 2]) * bf;
      }
      const A = ((y0 & -4) << sh) | ((y0 & 3) << 2), C = ((y1 & -4) << sh) | ((y1 & 3) << 2), E = ((x0 & -4) << 2) | (x0 & 3), G = ((x1 & -4) << 2) | (x1 & 3);
      const p00 = aL[A | E], p10 = aL[A | G], p01 = aL[C | E], p11 = aL[C | G];
      const q0 = ((Math.imul(p00 & M, e8) + Math.imul(p10 & M, f8)) >>> 8) & M, q1 = ((Math.imul(p01 & M, e8) + Math.imul(p11 & M, f8)) >>> 8) & M;
      const z0 = ((Math.imul((p00 >>> 8) & M, e8) + Math.imul((p10 >>> 8) & M, f8)) >>> 8) & M, z1 = ((Math.imul((p01 >>> 8) & M, e8) + Math.imul((p11 >>> 8) & M, f8)) >>> 8) & M;
      const RB = ((Math.imul(q0, h8) + Math.imul(q1, g8)) >>> 8) & M, GA = ((Math.imul(z0, h8) + Math.imul(z1, g8)) >>> 8) & M, mt = GA >>> 16;
      const X0 = ((x0 & -8) << 3) | (x0 & 7), X1 = ((x1 & -8) << 3) | (x1 & 7), Y0 = ((y0 & -8) << sh) | ((y0 & 7) << 3), Y1 = ((y1 & -8) << sh) | ((y1 & 7) << 3);
      const sv = Math.imul(Math.imul(sL[Y0 | X0], e8) + Math.imul(sL[Y0 | X1], f8), h8) + Math.imul(Math.imul(sL[Y1 | X0], e8) + Math.imul(sL[Y1 | X1], f8), g8);
      let dl = 1;
      if (d < 24000) {
        // up to two octaves of relief: near + mid close in, mid + far further out
        const kx = SKX[fg >> 4] * y, kz = SKZ[fg >> 4] * y;
        if (d < 9000) {
          const pl = mt < 58 ? dS : dR, g1 = tu * 5 + kx, g2 = tv * 5 + kz, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a;
          dl += (c2 + (c1 + (pl[w | h] - c1) * a - c2) * b - 128) * (1 - d * 1.1111e-4) * 0.0098;
        }
        if (d < 2000) {
          const pl = mt < 58 ? dS : mt < 165 ? dR : dC, g1 = tu * 20 + kx * 4, g2 = tv * 20 + kz * 4, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a;
          dl += (c2 + (c1 + (pl[w | h] - c1) * a - c2) * b - 128) * (1 - d * 0.0005) * 0.0098;
        } else if (d > 3500) {
          const pl = mt < 58 ? dS : dR, g1 = tu * 1.25 + kx * 0.25, g2 = tv * 1.25 + kz * 0.25, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a, f = d < 7000 ? (d - 3500) * 2.857e-4 : (24000 - d) * 5.88e-5;
          dl += (c2 + (c1 + (pl[w | h] - c1) * a - c2) * b - 128) * f * 0.0085;
        }
        if (dl < 0.1) dl = 0.1;
      }
      const sf = sv * dl, af = 0.42 + 0.58 * dl;
      let R = SQ[RB & 255] * (lR * sf + kR * af), Gc = SQ[GA & 255] * (lG * sf + kG * af), Bc = SQ[RB >>> 16] * (lB * sf + kB * af);
      if (emOn) {
        const e0 = eL[Y0 | X0] * e8 + eL[Y0 | X1] * f8, e1 = eL[Y1 | X0] * e8 + eL[Y1 | X1] * f8;
        if (e0 + e1 > 0) {
          const e = (e0 * h8 + e1 * g8) * 5.98e-8;
          if (mt > 80) { R += e * lavaK; Gc += e * e * lavaK * 0.42; Bc += e * e * e * lavaK * 0.1; } else { R += e * emK; Gc += e * emK * 0.62; Bc += e * emK * 0.27; }
        }
      }
      let i0 = (d * bR) | 0, i1 = (d * bG) | 0, i2 = (d * bB) | 0;
      if (i0 > 4095) i0 = 4095; if (i1 > 4095) i1 = 4095; if (i2 > 4095) i2 = 4095;
      const tR = EXF[i0], tG = EXF[i1], tB = EXF[i2];
      R = R * tR + fR * (1 - tR); Gc = Gc * tG + fG * (1 - tG); Bc = Bc * tB + fB * (1 - tB);
      if (d > f0) {
        let t = (d - f0) * f1; if (t > 1) t = 1; t = t * t * (3 - 2 * t);
        const q = (((r * iRS) | 0) - rl0) * 3;
        R += (skyLo[q] - R) * t; Gc += (skyLo[q + 1] - Gc) * t; Bc += (skyLo[q + 2] - Bc) * t;
      }
      cr[r] = R; cg[r] = Gc; cb[r] = Bc;
      if (wet > 0.05) { const s = slope[r], x = 1 + s / Math.sqrt(1 + s * s), x2 = x * x; wF[r] = wet * 0.36 * (0.05 + x2 * x2 * x) * tG; wS[r] = -s < 0.01 ? 0.01 : -s; } else wF[r] = 0;
    }
    return nW;
  }

  /** Beer-Lambert water with two wave layers, Fresnel, foam and sun glitter. */
  private water(p: Float64Array, sA: number, cA: number, nW: number, fR: number, fG: number, fB: number, iRS: number, rl0: number): void {
    const dep = this.dep, flag = this.flag, slope = this.slope, cosr = this.cosr, al = this.al, fog = this.fog, skyLo = this.skyLo, waves = this.waves, wT = this.wT, cr = this.cr, cg = this.cg, cb = this.cb, wF = this.wF, wS = this.wS, wI = this.wI, wH = this.wH;
    const CX = p[0], CY = p[1], CZ = p[2], cu = CX / TEXEL + BIAS, cv = CZ / TEXEL + BIAS, iT = 1 / TEXEL, Lx = p[15], Ly = p[16], Lz = p[17], up = Math.max(0.05, Ly);
    const wind = p[P.WI], tm = p[P.TM], dpR = p[P.DP], dpG = p[P.DP + 1], dpB = p[P.DP + 2], aR = p[21], aG = p[22], aB = p[23], nLi = p[P.NL] | 0, f0 = p[P.FAR] * 0.72, f1 = 1 / (p[P.FAR] * 0.27);
    const bR = fog[0], bG = fog[1], bB = fog[2];
    let nextD = 0, lR = 0, lG = 0, lB = 0, kR = aR, kG = aG, kB = aB;
    for (let i = 0; i < nW; i++) {
      const r = wI[i], d = dep[r], dp = wH[i], lvl = (flag[r] >> 1) & 7, sh = LOGN - lvl, mk = (1 << sh) - 1, isc = 1 / (1 << lvl), off = ((1 << lvl) - 1) * 0.5, aL = al[lvl];
      const wx = CX + sA * d, wz = CZ - cA * d;
      if (d > nextD) {
        nextD = d * 1.04 + 12;
        const cs = this.shadow(p, wx, 0, wz);
        lR = p[18] * cs; lG = p[19] * cs; lB = p[20] * cs;
        if (nLi > 0) {
          kR = aR; kG = aG; kB = aB; if (nextD > d + 50) nextD = d + 50;
          for (let n = 0; n < nLi; n++) {
            const o = P.LI + n * 7, dx = wx - p[o], dy = -p[o + 1], dz = wz - p[o + 2], e = 1 / (1 + (dx * dx + dy * dy + dz * dz) * p[o + 6]), g = e * e;
            kR += p[o + 3] * g; kG += p[o + 4] * g; kB += p[o + 5] * g;
          }
        }
      }
      let R: number, Gc: number, Bc: number, mt: number;
      {
        const dT = d * iT, au = (cu + sA * dT - off) * isc, av = (cv - cA * dT - off) * isc, jx = au | 0, jy = av | 0, f8 = ((au - jx) * 256) | 0, g8 = ((av - jy) * 256) | 0, e8 = 256 - f8, h8 = 256 - g8;
        const x0 = jx & mk, x1 = (jx + 1) & mk, y0 = jy & mk, y1 = (jy + 1) & mk;
        const A = ((y0 & -4) << sh) | ((y0 & 3) << 2), C = ((y1 & -4) << sh) | ((y1 & 3) << 2), E = ((x0 & -4) << 2) | (x0 & 3), G = ((x1 & -4) << 2) | (x1 & 3);
        const p00 = aL[A | E], p10 = aL[A | G], p01 = aL[C | E], p11 = aL[C | G];
        const RB = ((Math.imul(((Math.imul(p00 & M, e8) + Math.imul(p10 & M, f8)) >>> 8) & M, h8) + Math.imul(((Math.imul(p01 & M, e8) + Math.imul(p11 & M, f8)) >>> 8) & M, g8)) >>> 8) & M;
        const GA = ((Math.imul(((Math.imul((p00 >>> 8) & M, e8) + Math.imul((p10 >>> 8) & M, f8)) >>> 8) & M, h8) + Math.imul(((Math.imul((p01 >>> 8) & M, e8) + Math.imul((p11 >>> 8) & M, f8)) >>> 8) & M, g8)) >>> 8) & M;
        R = SQ[RB & 255]; Gc = SQ[GA & 255]; Bc = SQ[RB >>> 16]; mt = GA >>> 16;
      }
      const c1 = cosr[r], vx = sA * c1, vy = slope[r] * c1, vz = -cA * c1, a1 = 1 / (1 + d * d * 4e-6), a2 = 1 / (1 + d * d * 2.8e-8);
      const X1 = wx * 0.62 + tm * 2.3 + 65536, Y1 = wz * 0.62 + tm * 1.2 + 65536, X2 = wx * 0.083 - tm * 0.62 + 65536, Y2 = wz * 0.083 + tm * 0.5 + 65536;
      let m = X1 | 0, n = Y1 | 0, a = ((X1 - m) * 256) | 0, b = ((Y1 - n) * 256) | 0, o = (n & 255) << 8, w = ((n + 1) & 255) << 8, g = m & 255, h = (m + 1) & 255;
      const n1 = (Math.imul((Math.imul(waves[o | g], 256 - a) + Math.imul(waves[o | h], a)) >>> 8 & M, 256 - b) + Math.imul((Math.imul(waves[w | g], 256 - a) + Math.imul(waves[w | h], a)) >>> 8 & M, b)) >>> 8;
      m = X2 | 0; n = Y2 | 0; a = ((X2 - m) * 256) | 0; b = ((Y2 - n) * 256) | 0; o = (n & 255) << 8; w = ((n + 1) & 255) << 8; g = m & 255; h = (m + 1) & 255;
      const n2 = (Math.imul((Math.imul(waves[o | g], 256 - a) + Math.imul(waves[o | h], a)) >>> 8 & M, 256 - b) + Math.imul((Math.imul(waves[w | g], 256 - a) + Math.imul(waves[w | h], a)) >>> 8 & M, b)) >>> 8;
      const ice = mt > 90 ? Math.min(1, (mt - 90) / 90) : 0, wa = (1 - ice * 0.96) * (0.4 + wind * 0.75) * 0.0014;
      const nx = (((n1 >>> 16) & 255) - 128) * wa * a1 + (((n2 >>> 16) & 255) - 128) * wa * 0.8 * a2, nz = ((n1 & 255) - 128) * wa * a1 + ((n2 & 255) - 128) * wa * 0.8 * a2;
      let ci = -(vy + vx * nx + vz * nz); if (ci < 0.012) ci = 0.012;
      const x = 1 - ci, x2 = x * x, F = (0.02 + 0.86 * x2 * x2 * x) * (1 - ice * 0.55);
      const di = Math.min(64, (Math.sqrt(dp) * 3.2) | 0) * 3, T0 = wT[di], T1 = wT[di + 1], T2 = wT[di + 2];
      R = (R * T0 + dpR * (1 - T0)) * (1 - ice) + R * ice; Gc = (Gc * T1 + dpG * (1 - T1)) * (1 - ice) + Gc * ice; Bc = (Bc * T2 + dpB * (1 - T2)) * (1 - ice) + Bc * ice;
      let foam = 0;
      if (dp < 3.2 && ice < 0.5) { const e = 1 - dp / 3.2; foam = e * e * (0.55 + 0.45 * Math.sin(dp * 5.2 - tm * 1.3 + (nx + nz) * 40)); }
      const cap = (nx + nz) / wa * 0.0078 - (1.32 - wind * 0.62);
      if (cap > 0 && ice < 0.5) foam += cap * 1.6 * wind;
      if (foam > 0) { if (foam > 0.85) foam = 0.85; R += (0.78 - R) * foam; Gc += (0.8 - Gc) * foam; Bc += (0.8 - Bc) * foam; }
      const e = 1 - F;
      R = R * (lR * up + kR) * e; Gc = Gc * (lG * up + kG) * e; Bc = Bc * (lB * up + kB) * e;
      // Cox-Munk style sun / moon glitter
      const hx = Lx - vx, hy = Ly - vy, hz2 = Lz - vz, ih = 1 / hy, ex1 = hx * ih - nx, ez1 = hz2 * ih - nz, s2 = 0.0042 + 0.02 * wind * (1.25 - a2 * 0.5 - a1 * 0.5) + ice * 0.004, qe = ((ex1 * ex1 + ez1 * ez1) / s2) * 32;
      if (qe < 256 && hy > 0) {
        const hq = hx * hx + hy * hy + hz2 * hz2, hn = (hy * hy) / hq, hv = 1 - (Lx * hx + Ly * hy + Lz * hz2) / Math.sqrt(hq), hv2 = hv * hv;
        let gl = ((0.022 + 0.98 * hv2 * hv2 * hv) * EXPN[qe | 0]) / (s2 * 4 * Math.max(0.09, -vy) * hn * hn);
        if (gl > 26) gl = 26;
        R += lR * gl; Gc += lG * gl; Bc += lB * gl;
      }
      let i0 = (d * bR) | 0, i1 = (d * bG) | 0, i2 = (d * bB) | 0;
      if (i0 > 4095) i0 = 4095; if (i1 > 4095) i1 = 4095; if (i2 > 4095) i2 = 4095;
      const tR = EXF[i0], tG = EXF[i1], tB = EXF[i2];
      let ff = 0;
      R = R * tR + fR * (1 - tR); Gc = Gc * tG + fG * (1 - tG); Bc = Bc * tB + fB * (1 - tB);
      if (d > f0) {
        ff = (d - f0) * f1; if (ff > 1) ff = 1; ff = ff * ff * (3 - 2 * ff);
        const q = (((r * iRS) | 0) - rl0) * 3;
        R += (skyLo[q] - R) * ff; Gc += (skyLo[q + 1] - Gc) * ff; Bc += (skyLo[q + 2] - Bc) * ff;
      }
      cr[r] = R; cg[r] = Gc; cb[r] = Bc;
      wF[r] = F * tG * (1 - ff);
      const ry = vy + 2 * ci, rh = c1 + 2 * ci * (nx * sA - nz * cA);
      wS[r] = ry / (rh < 0.05 ? 0.05 : rh);
    }
  }

  /** Mirror lookups in the finished column, falling back to sky and cloud. */
  private reflect(p: Float64Array, r0: number, rT: number, vS: number, iRS: number, rl0: number, q0: number, q1: number, ia: number, da: number): void {
    const skyE = this.skyE, skyLo = this.skyLo, lut = this.lut, cLo = this.cLo, refl = this.refl, wF = this.wF, wS = this.wS, dep = this.dep, cr = this.cr, cg = this.cg, cb = this.cb, ex = p[P.EX], CY = p[1];
    const cov = Math.min(0.92, p[P.CV] * 0.62 + Math.max(0, p[P.CV] - 0.6) * 1.4), kR = p[21] * 0.8 + p[18] * 0.14, kG = p[22] * 0.8 + p[19] * 0.14, kB = p[23] * 0.8 + p[20] * 0.14;
    for (let i = 0; i < 32; i++) {
      const t = i / 31, v = 2 * t * t, rr = (v + 2) * vS, e = skyE[Math.min(2398, Math.round(rr * iRS))], ie = e >= SE - 1 ? SE - 2 : e | 0, fe = e - ie, o = (ie * SA + ia) * 3, n = o + SA * 3;
      const w0 = (1 - da) * (1 - fe) * ex, w1 = da * (1 - fe) * ex, w2 = (1 - da) * fe * ex, w3 = da * fe * ex;
      let a = lut[o] * w0 + lut[o + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3, b = lut[o + 1] * w0 + lut[o + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3, g = lut[o + 2] * w0 + lut[o + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3;
      // on-screen clouds reflect exactly, off-screen ones fade to the deck average
      const q = Math.round(rr * iRS) - rl0, k = cov * Math.min(1, v * 5);
      let f = q < q0 ? 0 : (q1 - q) / 9; f = f < 0 ? 0 : f > 1 ? 1 : f;
      const a2 = a * (1 - k) + kR * k, b2 = b * (1 - k) + kG * k, g2 = g * (1 - k) + kB * k;
      if (f > 0) { const z = q * 5, T = cLo[z + 3], y = q * 3; a = skyLo[y] * T + cLo[z]; b = skyLo[y + 1] * T + cLo[z + 1]; g = skyLo[y + 2] * T + cLo[z + 2]; }
      refl[i * 3] = a2 + (a - a2) * f; refl[i * 3 + 1] = b2 + (b - b2) * f; refl[i * 3 + 2] = g2 + (g - g2) * f;
    }
    for (let q = r0; q < rT; q++) {
      const F = wF[q];
      if (F < 0.004) continue;
      let s = wS[q]; if (s < 0.0008) s = 0.0008;
      const v = s > 1 ? 2 - 1 / s : s, m = ((v + 2) * vS) | 0;
      if (m < rT) {
        const s2 = s - (2 * CY) / dep[m], m2 = s2 > -0.9 ? ((s2 + 2) * vS) | 0 : -1;
        if (m2 > q && m2 < rT) { const o = dep[m2] > dep[q] ? m2 : m; cr[q] += cr[o] * F; cg[q] += cg[o] * F; cb[q] += cb[o] * F; continue; }
      }
      let t = Math.sqrt(v * 0.5) * 31; const i = t >= 31 ? 30 : t | 0; t -= i;
      const o = i * 3;
      cr[q] += (refl[o] + (refl[o + 3] - refl[o]) * t) * F; cg[q] += (refl[o + 1] + (refl[o + 4] - refl[o + 1]) * t) * F; cb[q] += (refl[o + 2] + (refl[o + 5] - refl[o + 2]) * t) * F;
    }
  }

  /** Sky, cloud composite, tone map and silhouette anti-aliasing for one column. */
  private compose(p: Float64Array, sA: number, cA: number, r0: number, r1: number, rT: number, cB: number, CS: number, rl0: number): void {
    const skyLo = this.skyLo, cLo = this.cLo, cr = this.cr, cg = this.cg, cb = this.cb, dep = this.dep, slope = this.slope, cosr = this.cosr, wisp = this.wisp, pol = this.pol, iRS = 1 / CS;
    const cX = p[0] + p[P.WX] + CTILE * 4, cZ = p[2] + p[P.WZ] + CTILE * 4, CY = p[1];
    for (let q = r0; q <= r1;) {
      const i = (q * iRS) | 0, qe = Math.min(r1, i * CS + CS - 1), o = (i - rl0) * 5, z = (i - rl0) * 3;
      let f = (q - i * CS) * iRS;
      const T0 = cLo[o + 3], dTT = cLo[o + 8] - T0, D0 = cLo[o + 4], dD = cLo[o + 9] - D0;
      const K0 = skyLo[z], K1 = skyLo[z + 1], K2 = skyLo[z + 2], e0 = skyLo[z + 3] - K0, e1 = skyLo[z + 4] - K1, e2 = skyLo[z + 5] - K2;
      if (T0 > 0.997 && cLo[o + 8] > 0.997) {
        for (; q <= qe; q++, f += iRS) {
          let R: number, G: number, Bl: number;
          if (q >= rT) { R = K0 + e0 * f; G = K1 + e1 * f; Bl = K2 + e2 * f; } else { R = cr[q]; G = cg[q]; Bl = cb[q]; }
          const a = Math.sqrt(R) * 1024, b = Math.sqrt(G) * 1024, g = Math.sqrt(Bl) * 1024;
          pol[cB + q] = TONE[a > 4095 ? 4095 : a | 0] | (TONE[b > 4095 ? 4095 : b | 0] << 8) | (TONE[g > 4095 ? 4095 : g | 0] << 16);
        }
        continue;
      }
      const C0 = cLo[o], C1 = cLo[o + 1], C2 = cLo[o + 2], h0 = cLo[o + 5] - C0, h1 = cLo[o + 6] - C1, h2 = cLo[o + 7] - C2, wispy = dD < 5000 && dD > -5000 && D0 < 26000;
      for (; q <= qe; q++, f += iRS) {
        let R: number, G: number, Bl: number, w = 1;
        const D = D0 + dD * f;
        if (q >= rT) { R = K0 + e0 * f; G = K1 + e1 * f; Bl = K2 + e2 * f; } else { R = cr[q]; G = cg[q]; Bl = cb[q]; w = (dep[q] - D) / (D * 0.12) + 0.5; w = w < 0 ? 0 : w > 1 ? 1 : w; }
        if (w > 0) {
          let T = T0 + dTT * f, br = w;
          if (wispy && T > 0.01) {
            // full-resolution erosion anchored to the cloud surface in world space
            const dh = D * cosr[q], hy = (CY + slope[q] * dh) * 0.115, x = (cX + sA * dh) * 0.094 + hy, y = (cZ - cA * dh) * 0.094 + hy * 0.7, m = x | 0, n = y | 0, a = x - m, b = y - n;
            const u0 = (n & 255) << 8, u1 = ((n + 1) & 255) << 8, x0 = m & 255, x1 = (m + 1) & 255;
            const n0 = wisp[u0 | x0], n1 = wisp[u1 | x0], ns = n0 + (wisp[u0 | x1] - n0) * a, nt = n1 + (wisp[u1 | x1] - n1) * a;
            const k = (ns + (nt - ns) * b) * (1 - D / 26000) * (D / (D + 1800)) * 0.0078, op = 1 - T;
            let T2 = T - k * 3 * op * T; if (T2 < 0) T2 = 0; else if (T2 > 1) T2 = 1;
            if (op > 0.004) br = ((w * (1 - T2)) / op) * (1 + k * 0.16);
            T = T2;
          }
          const e = 1 - (1 - T) * w;
          R = R * e + (C0 + h0 * f) * br; G = G * e + (C1 + h1 * f) * br; Bl = Bl * e + (C2 + h2 * f) * br;
        }
        const a = Math.sqrt(R) * 1024, b = Math.sqrt(G) * 1024, g = Math.sqrt(Bl) * 1024;
        pol[cB + q] = TONE[a > 4095 ? 4095 : a | 0] | (TONE[b > 4095 ? 4095 : b | 0] << 8) | (TONE[g > 4095 ? 4095 : g | 0] << 16);
      }
    }
    // coverage-blended ridgelines
    const nE = this.nE, eRow = this.eRow, eFr = this.eFr;
    for (let n = 0; n < nE; n++) {
      const q = eRow[n];
      if (q < r0 || q + 1 > r1) continue;
      if (q + 1 < rT && dep[q + 1] < dep[q] * 1.06) continue;
      const f = eFr[n], a = pol[cB + q], b = pol[cB + q + 1], lo = f < 0.5;
      let w = ((lo ? f + 0.5 : f - 0.5) * 256) | 0; w = w < 0 ? 0 : w > 256 ? 256 : w;
      const v = 256 - w, rb = (Math.imul(a & M, w) + Math.imul(b & M, v)) >>> 8, gg = (Math.imul(a & 0xff00, w) + Math.imul(b & 0xff00, v)) >>> 8;
      pol[cB + (lo ? q : q + 1)] = (rb & M) | (gg & 0xff00);
    }
  }
}
