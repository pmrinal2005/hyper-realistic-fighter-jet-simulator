// Software renderer core. No WebGL required.
//
// The world is marched once per azimuth column (front to back, so occlusion is
// free), shaded in linear HDR, then warped to the screen with bilinear
// filtering. Cost is O(columns x steps + pixels) instead of O(pixels x steps),
// and any pitch or roll works because the column buffer is world-aligned.
import { SA, SE, skyRow } from "./atmosphere";
import { CF, CGAIN, CH, cloudProfile, CN, CTILE, DN, halfVolume, LEVELS, LN, maxGrid, mips4x8, mipsU16, mipsU8, SUNK, tileI32, tileU16, tileU8 } from "./bake";
import { H_OFF, H_SCALE, LOGN, N, TEXEL } from "./config";
import { P } from "./env";
import { mulberry, wrapPi } from "./math";

const B = 8; // warp grid cell in pixels
const BIAS = 8 * N;
const CURV = 1 / (2 * 6371000);
const FB = 14, BIN = 300;
const M = 0xff00ff;
const KM = 1400;
/** Floats per cloud cell. */
const CW = 9;
/** Elevation samples of the mirrored cloud environment. */
const RN = 14;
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

/** Linear radiance behind an 8-bit display value: the inverse of TONE. */
const INV = (() => { const t = new Float32Array(256); for (let v = 0, i = 0; v < 256; v++) { while (i < 4096 && TONE[i] < v) i++; t[v] = (i / 1024) ** 2; } return t; })();

// ── night sky ────────────────────────────────────────────────────────────────
const NS = 1500, GT = 1.05, MA = 128, ME = 36, LAT = (38 * Math.PI) / 180;
/** Equatorial unit vector, brightness, warmth. A third of the stars crowd the galactic plane. */
const STARS = (() => {
  const r = mulberry(4021), s = new Float32Array(NS * 5), c = Math.cos(GT), n = Math.sin(GT);
  for (let i = 0; i < NS; i++) {
    const g = i % 3 === 0, a = r() * 6.2832;
    let z = g ? (r() + r() + r() - 1.5) * 0.3 : r() * 2 - 1;
    const q = Math.sqrt(1 - z * z), x = q * Math.cos(a); let y = q * Math.sin(a);
    if (g) { const t = y * c - z * n; z = y * n + z * c; y = t; }
    s[i * 5] = x; s[i * 5 + 1] = y; s[i * 5 + 2] = z; s[i * 5 + 3] = 0.13 + 0.87 * r() ** 6; s[i * 5 + 4] = r();
  }
  return s;
})();
/** Lunar maria: x, y, radius, depth on the unit disc. */
const MARIA = [-0.35, 0.35, 0.42, 0.3, 0.25, 0.42, 0.3, 0.26, -0.55, -0.1, 0.36, 0.24, 0.45, 0.02, 0.26, 0.22, -0.1, -0.35, 0.3, 0.14];

/** Read-only world data, tiled and mip-mapped once and shared by every worker. */
export interface CoreShared { hm: Uint16Array[]; al: Int32Array[]; em: Uint8Array[]; maxC: Float32Array; V: Uint8Array[]; waves: Int32Array; cir: Uint8Array; wisp: Int8Array }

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
  private hzE = new Float32Array(2400);
  private mwE = new Float32Array(2400);
  private mw = new Float32Array(MA * ME);
  private mwA = 99;
  private rowT = new Int32Array(8300);
  private rcl = new Float32Array(0);
  private rcm = new Uint8Array(0);
  private rc4 = new Float32Array(RN * 4);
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
  private cldP: Float32Array = new Float32Array(0);
  private age: Uint8Array = new Uint8Array(0);
  private ageP: Uint8Array = new Uint8Array(0);
  private meta = new Float64Array(9);
  private tickN = 0;
  /** Frames a distant cloud cell may be reused. */
  hold = 2;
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
    const v1 = halfVolume(w.cloud, CF); this.V = [w.cloud, v1, halfVolume(v1, CN)];
    this.peak();
  }
  setShared(s: CoreShared): void {
    this.hm = s.hm; this.al = s.al; this.em = s.em; this.maxC = s.maxC; this.V = s.V; this.waves = s.waves; this.cir = s.cir; this.wisp = s.wisp;
    this.peak();
  }
  private peak(): void {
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
    const oc = p[P.OC];
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / RS) + 2); i < n; i++) { const s = this.slope[Math.min(RT, i * RS)]; this.hzE[i] = oc * Math.exp(-Math.abs(s) * 8); this.mwE[i] = s <= 0 ? -1 : (Math.atan(s) / 1.5708) * (ME - 1.001); }
    if (p[P.NI] > 0.03 && Math.abs(p[P.SA] - this.mwA) > 0.008) this.milkyWay(p[P.SA]);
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

  /** Galactic band in local azimuth / elevation, refreshed as the sky turns. */
  private milkyWay(sa: number): void {
    this.mwA = sa;
    const c = Math.cos(sa), s = -Math.sin(sa), sl = Math.sin(LAT), cl = Math.cos(LAT), gc = Math.cos(GT), gs = Math.sin(GT), w = this.wisp;
    for (let e = 0; e < ME; e++) for (let a = 0; a < MA; a++) {
      const az = (a / MA) * 6.28319, el = (e / (ME - 1)) * 1.5708, q = Math.cos(el), X = Math.sin(az) * q, Y = Math.sin(el), Z = -Math.cos(az) * q;
      const e2 = -Y * cl - Z * sl, z = Y * sl - Z * cl, x = X * c + e2 * s, y = -X * s + e2 * c;
      const gy = y * gc + z * gs, b = -y * gs + z * gc, l = Math.atan2(gy, x) * 40.74, i = (((b * 190 + 400) & 255) << 8) | ((l + 512) & 255), j = (((b * 420 + 900) & 255) << 8) | ((l * 2 + 640) & 255);
      const m = Math.exp(-((b / 0.2) ** 2)) * (0.62 + w[i] * 0.0036) - Math.exp(-((b / 0.055) ** 2)) * Math.max(0, w[j] + 30) * 0.0042;
      this.mw[e * MA + a] = Math.max(0, m) * Math.min(1, el * 5);
    }
  }

  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p: Float64Array, out: Float32Array): void {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x = Math.floor(p[0] / TEXEL / 16) & m, y = Math.floor(p[2] / TEXEL / 16) & m;
    const v = this.al[l][((y & -4) << sh) | ((y & 3) << 2) | ((x & -4) << 2) | (x & 3)], wet = this.hm[l][((y & -4) << sh) | ((y & 3) << 3) | ((x & -8) << 2) | (x & 7)] * H_SCALE < H_OFF, up = Math.max(0.05, p[P.LD + 1]);
    for (let k = 0; k < 3; k++) { const li = p[P.LC + k] * up + p[P.AM + k]; out[k] = wet ? (p[P.DP + k] * 1.6 + 0.012) * li + p[P.AM + k] * 0.09 : SQ[(v >>> (k * 8)) & 255] * li; }
  }

  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  private disc(p: Float64Array, sA: number, cA: number, r0: number, r1: number, rT: number, cB: number, vS: number, iRS: number, rl0: number): void {
    const lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 0.0095 : 0.0068, reach = moon ? 0.045 : 0.085, slope = this.slope, cosr = this.cosr, cLo = this.cLo, pol = this.pol;
    const sl = ly / Math.sqrt(lx * lx + lz * lz + 1e-9), v = sl > 1 ? 2 - 1 / sl : sl, m = ((v + 2) * vS) | 0, w = Math.ceil(reach * vS), hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9);
    for (let q = Math.max(rT, r0, m - w), e = Math.min(r1, m + w); q <= e; q++) {
      const c = cosr[q], dx = sA * c, dy = slope[q] * c, dz = -cA * c, a = Math.sqrt(Math.max(0, 2 - 2 * (dx * lx + dy * ly + dz * lz)));
      if (a > reach) continue;
      const i = (q * iRS) | 0, o = (i - rl0) * 5, T = cLo[o + 3] + (cLo[o + 8] - cLo[o + 3]) * (q * iRS - i);
      if (T < 0.01) continue;
      let k = (rad - a) * vS + 0.5; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const fo = 1 - a / reach;
      let g: number;
      if (moon) {
        const X = (dz * lx - dx * lz) * hl / -rad, Y = (dy - ly) / rad;
        let t = 1;
        if (k > 0) for (let n = 0; n < 20; n += 4) { const ex = X - MARIA[n], ey = Y - MARIA[n + 1]; t -= MARIA[n + 3] * Math.exp(-(ex * ex + ey * ey) / (MARIA[n + 2] * MARIA[n + 2])); }
        g = k * t * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (a / rad) ** 2))) * 0.5 + 0.022 * fo * fo * fo + 0.05 * Math.exp(-Math.max(0, a - rad) * 260);
      } else g = k + 0.05 * Math.exp(-Math.max(0, a - rad) * 210) + 0.0042 * fo * fo * fo;
      g *= T;
      const x = pol[cB + q], R = Math.sqrt(INV[x & 255] + p[P.DC] * g) * 1024, G = Math.sqrt(INV[(x >>> 8) & 255] + p[P.DC + 1] * g) * 1024, B2 = Math.sqrt(INV[(x >>> 16) & 255] + p[P.DC + 2] * g) * 1024;
      pol[cB + q] = TONE[R > 4095 ? 4095 : R | 0] | (TONE[G > 4095 ? 4095 : G | 0] << 8) | (TONE[B2 > 4095 ? 4095 : B2 | 0] << 16);
    }
  }

  /** Star field splatted with sub-pixel weights into the sky part of the column buffer. */
  private stars(p: Float64Array, nC: number, c0: number, uS: number, vS: number, CS: number, rl0: number, nR: number, rB: number, stride: number, nL: number, pole: number, uRef: number): void {
    const c = Math.cos(p[P.SA]), s = -Math.sin(p[P.SA]), sl = Math.sin(LAT), cl = Math.cos(LAT), NI = p[P.NI], tm = p[P.TM], pol = this.pol, cld = this.cld;
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c - STARS[o + 1] * s, b = STARS[o] * s + STARS[o + 1] * c, z = STARS[o + 2], Y = -b * cl + z * sl;
      if (Y < 0.012) continue;
      const Z = -b * sl - z * cl, h = Math.sqrt(a * a + Z * Z) + 1e-6, sp = Y / h, az = Math.atan2(a, -Z);
      let u = (pole ? az : uRef + wrapPi(az - uRef)) * uS - c0;
      if (pole) u = ((u % nC) + nC) % nC;
      const v = ((sp > 1 ? 2 - 1 / sp : sp) + 2) * vS, iu = u | 0, iv = v | 0;
      if (u < 0 || iu >= nC - 1 || iv < this.rowLo[iu] || iv >= this.rowHi[iu] || iv <= this.rowT[iu] || iv <= this.rowT[iu + 1]) continue;
      const T = cld[(Math.min(nL - 1, Math.round(iu / CS)) * nR + Math.max(0, Math.min(nR - 1, Math.round(iv / CS) - rl0))) * CW + 3];
      const m = STARS[o + 3], A = m * T * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + (i % 7)) + i)) * 300;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y = 1 - n; y <= n; y++) for (let x = 1 - n; x <= n; x++) {
        const cu = iu + x, rv = iv + y;
        if (cu < 0 || cu >= nC || rv < this.rowLo[cu] || rv > this.rowHi[cu]) continue;
        const ex = u - cu, ey = v - rv, q = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), k = cu * stride + rv - rB, d = pol[k];
        const R = (d & 255) + q * kR, G = ((d >>> 8) & 255) + q * 0.95, B2 = ((d >>> 16) & 255) + q * kB;
        pol[k] = (R > 255 ? 255 : R | 0) | ((G > 255 ? 255 : G | 0) << 8) | ((B2 > 255 ? 255 : B2 | 0) << 16);
      }
    }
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
      const gr = p[P.CS] > 5 ? 0.044 : 0.034, ox = p[P.LD] * 95, oy = p[P.LD + 1] * 95 * iY, oz = p[P.LD + 2] * 95;
      let t = t0 + 4, lv = -1, V = this.V[0], L = this.L[0], nV = CF, nL = LN, iC = 1, iL = 1, fine = false, miss = 0;
      for (let n = 0; n < 150 && t < t1; n++) {
        const l = t < 5500 ? 0 : t < 19000 ? 1 : 2;
        if (l !== lv) { lv = l; const q = l > 1 ? 1 : 0; V = this.V[l]; L = this.L[q]; nV = CF >> l; nL = LN >> q; iC = nV / CTILE; iL = nL / CTILE; }
        let dt = t * gr; if (dt < 46) dt = 46; if (dt > lim) dt = lim; if (fine) dt *= 0.45;
        const wx = X0 + dx * t, wz = Z0 + dz * t;
        if (!occ[(((wz * iO) | 0) & 127) * LN + (((wx * iO) | 0) & 127)]) { t += dt < 150 ? 150 : dt; fine = false; continue; }
        const y = (CY + dy * t - CB) * iY - 0.5, iy = y < 0 ? 0 : y | 0;
        if (iy >= CH - 1) { t += dt; continue; }
        const x = wx * iC - 0.5, z = wz * iC - 0.5, ix = x | 0, iz = z | 0, mk = nV - 1;
        const fx = x - ix, fz = z - iz, fy = y < 0 ? 0 : y - iy, r0 = (iz & mk) * nV, r1 = ((iz + 1) & mk) * nV, c0 = ix & mk, c1 = (ix + 1) & mk;
        const a = (r0 + c0) * CH + iy, b = (r0 + c1) * CH + iy, c = (r1 + c0) * CH + iy, d = (r1 + c1) * CH + iy;
        const w3 = fx * fz, w1 = fx - w3, w2 = fz - w3, w0 = 1 - fx - w2;
        const v0 = V[a] * w0 + V[b] * w1 + V[c] * w2 + V[d] * w3, v1 = V[a + 1] * w0 + V[b + 1] * w1 + V[c + 1] * w2 + V[d + 1] * w3;
        let de = ((v0 + (v1 - v0) * fy) * 0.00392157 - (thr[iy] + (thr[iy + 1] - thr[iy]) * fy)) * CGAIN;
        if (de > 0) {
          // first contact: back up and resolve the surface with short steps
          if (!fine) { fine = true; miss = 0; t -= dt * 0.55; if (t < t0) t = t0; continue; }
          miss = 0;
          // deep cloud passes less skylight, which carves cells into an overcast ceiling
          const thick = de > 1 ? 1.18 / (1 + (de - 1) * 0.4) : 1.18;
          if (de > 1) de = 1;
          if (t > 25000) de *= (38000 - t) / 13000;
          const lx = wx * iL - 0.5, lz = wz * iL - 0.5, jx = lx | 0, jz = lz | 0, gx = lx - jx, gz = lz - jz, ml = nL - 1;
          const q0 = (jz & ml) * nL, q1 = ((jz + 1) & ml) * nL, e0 = jx & ml, e1 = (jx + 1) & ml;
          const o0 = (q0 + e0) * CH + iy, o1 = (q0 + e1) * CH + iy, o2 = (q1 + e0) * CH + iy, o3 = (q1 + e1) * CH + iy;
          const u3 = gx * gz, u1 = gx - u3, u2 = gz - u3, u0 = 1 - gx - u2;
          const l0 = L[o0] * u0 + L[o1] * u1 + L[o2] * u2 + L[o3] * u3, l1 = L[o0 + 1] * u0 + L[o1 + 1] * u1 + L[o2 + 1] * u2 + L[o3 + 1] * u3;
          const q = de * sg * dt, e = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q), w = T * (1 - e);
          let sun = l0 + (l1 - l0) * fy;
          if (l < 2) {
            // density a little way towards the light gives every billow a lit and a shaded side
            const yy = y + oy, jy = yy < 0 ? 0 : yy | 0;
            if (jy < CH - 1) {
              const xx = x + ox * iC, zz = z + oz * iC, kx = xx | 0, kz = zz | 0, sx = xx - kx, sz = zz - kz, sy = yy < 0 ? 0 : yy - jy, a0 = (kz & mk) * nV, a1 = ((kz + 1) & mk) * nV, b0 = kx & mk, b1 = (kx + 1) & mk;
              const m0 = (a0 + b0) * CH + jy, m1 = (a0 + b1) * CH + jy, m2 = (a1 + b0) * CH + jy, m3 = (a1 + b1) * CH + jy, z3 = sx * sz, z1 = sx - z3, z2 = sz - z3, z0 = 1 - sx - z2;
              const p0 = V[m0] * z0 + V[m1] * z1 + V[m2] * z2 + V[m3] * z3, p1 = V[m0 + 1] * z0 + V[m1 + 1] * z1 + V[m2 + 1] * z2 + V[m3 + 1] * z3;
              let d2 = ((p0 + (p1 - p0) * sy) * 0.00392157 - (thr[jy] + (thr[jy + 1] - thr[jy]) * sy)) * CGAIN;
              if (d2 > 0) { if (d2 > 1) d2 = 1; d2 *= sg * 120; sun *= 1.2 / (1 + d2 + 0.3 * d2 * d2); } else sun *= 1.2;
            }
          }
          As += w * sun; Aa += w * (amb[iy] + (amb[iy + 1] - amb[iy]) * fy) * (0.7 + 0.0018 * l0) * thick;
          Ds += w * t; Dw += w; T *= e;
          if (T < 0.025) { T = 0; break; }
        } else if (fine && ++miss > 3) fine = false;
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
    // densities snap to a 2% ladder so cloud cells keep their world directions between frames
    const snap = (x: number) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x) * 32) / 32))), nA = snap((uS * Math.PI * 2) / CS), vS = snap((f * q) / CS) * CS;
    uS = (nA * CS) / (Math.PI * 2);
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
    if (pole) { nC = nA * CS; c0 = 0; }
    else { c0 = Math.floor(((uRef + u0) * uS) / CS) * CS - CS; nC = Math.min(8200, Math.ceil((uRef + u1) * uS) - c0 + CS + 2); }

    // ── heat shimmer: the horizon band wavers over hot ground
    const shim = p[P.HH];
    if (shim > 0.02) for (let j = 0, o = 0; j < gh; j++) for (let i = 0; i < gw; i++, o++) { const e = gv[o] + 0.03; if (e > -0.14 && e < 0.09) gv[o] += (shim / vS) * Math.exp(-e * e * 420) * Math.sin(p[P.TM] * 11 + (x0 + i * B) * 0.17 + j * 2.1); }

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
    const t0 = performance.now();
    this.clouds(p, nL, c0, uS, vS, CS, rl0, nR, nC, pole, nA);
    const t1 = performance.now();
    this.columns(p, nC, c0, uS, vS, CS, rl0, nR, rMin, stride, nL, pole);
    if (p[P.NI] > 0.03) this.stars(p, nC, c0, uS, vS, CS, rl0, nR, rMin, stride, nL, pole, uRef);
    const t2 = performance.now();
    this.warp(p, x0, out, gw, gh, sw, uRef, uS, vS, c0, nC, rMin, stride, pole, pxs, pys);
    if (p[P.SH] > 0) this.sharpen(out, sw, H, p[P.SH]);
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
      const c = (Math.min(nL - 1, Math.round(iu / CS)) * nR + Math.min(nR - 1, Math.round(iv / CS) - rl0)) * CW;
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

  private rowA = new Int32Array(4096);
  private rowB = new Int32Array(4096);
  /** Limited unsharp mask on luminance, so the upscaled picture keeps its bite without halos. */
  private sharpen(out: Int32Array, w: number, H: number, k: number): void {
    let a = this.rowA, b = this.rowB;
    const q = (k * 256) | 0;
    for (let x = 0; x < w; x++) a[x] = out[x];
    for (let y = 0; y < H; y++) {
      const o = y * w, n = y < H - 1 ? o + w : o;
      for (let x = 0; x < w; x++) b[x] = out[o + x];
      for (let x = 0; x < w; x++) {
        const p = b[x], g = (p >>> 8) & 255;
        let d = (((g << 2) - ((a[x] >>> 8) & 255) - ((out[n + x] >>> 8) & 255) - ((b[x > 0 ? x - 1 : 0] >>> 8) & 255) - ((b[x < w - 1 ? x + 1 : x] >>> 8) & 255)) * q) >> 8;
        if (d === 0) continue;
        if (d > 20) d = 20; else if (d < -20) d = -20;
        let R = (p & 255) + d, G = g + d, B2 = ((p >>> 16) & 255) + d;
        if (R < 0) R = 0; else if (R > 255) R = 255; if (G < 0) G = 0; else if (G > 255) G = 255; if (B2 < 0) B2 = 0; else if (B2 > 255) B2 = 255;
        out[o + x] = -16777216 | (B2 << 16) | (G << 8) | R;
      }
      const t = a; a = b; b = t;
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

  /**
   * Low-resolution grid of cloud and sky, cell = colour rgb, transmittance, distance, sky rgb, raw distance.
   * Cells sit at fixed world directions, so far cloud is recomputed only every few frames and near cloud always.
   */
  private clouds(p: Float64Array, nL: number, c0: number, uS: number, vS: number, CS: number, rl0: number, nR: number, nC: number, pole: number, nA: number): void {
    const old = this.cldP, oldAge = this.ageP, m = this.meta, need = nL * nR;
    // swap buffers: last frame becomes the cache
    this.cldP = this.cld; this.ageP = this.age; this.cld = old; this.age = oldAge;
    if (this.cld.length < need * CW) { this.cld = new Float32Array(Math.ceil(need * CW * 1.25)); this.age = new Uint8Array(Math.ceil(need * 1.25)); }
    const cld = this.cld, age = this.age, pc = this.cldP, pa = this.ageP, g0 = (c0 / CS) | 0;
    age.fill(255, 0, need);
    const hot = m[0] === nA && m[1] === vS && m[2] === CS && p[P.FL] < 0.02 && Math.abs(m[7] - p[P.CV]) < 0.004 && Math.abs(m[8] / p[P.EX] - 1) < 0.06, pj = m[3], pr = m[4], pR = m[5], pL = m[6], tick = ++this.tickN, hold = this.hold;
    m[0] = nA; m[1] = vS; m[2] = CS; m[3] = g0; m[4] = rl0; m[5] = nR; m[6] = nL; m[7] = p[P.CV]; m[8] = p[P.EX];
    const o4 = this.cl1, slope = this.slope, cosr = this.cosr, cir = this.cir, skyE = this.skyE, hzE = this.hzE, mwE = this.mwE, mw = this.mw;
    const lx = p[15], ly = p[16], lz = p[17], CY = p[1], ci = p[P.CI], fl = p[P.FL], rowLo = this.rowLo, rowHi = this.rowHi;
    const agr = p[P.AG] * 0.5, agg = p[P.AG + 1] * 0.5, agb = p[P.AG + 2] * 0.5, ex = p[P.EX], lut = this.lut, f0 = p[P.FG], f1 = p[P.FG + 1], f2 = p[P.FG + 2], oc = p[P.OC];
    const mH = p[P.FM], hzR = Math.min(SE - 2, skyRow(0.02) | 0), mwK = p[P.NI] > 0.03 ? p[P.NI] * ex * 0.0036 : 0;
    for (let j = 0; j < nL; j++) {
      let lo = 1 << 29, hi = -1;
      for (let n = -CS; n <= CS; n++) {
        let c = j * CS + n;
        if (pole) c = ((c % nC) + nC) % nC; else if (c < 0 || c >= nC) continue;
        if (rowLo[c] < lo) lo = rowLo[c];
        if (rowHi[c] > hi) hi = rowHi[c];
      }
      const jo = j * nR * CW;
      if (hi < 0) { for (let r = 0; r < nR; r++) { cld[jo + r * CW + 3] = 1; cld[jo + r * CW + 4] = 90000; } continue; }
      const az = (j * CS + c0) / uS, sA = Math.sin(az), cA = Math.cos(az);
      let da = Math.sqrt(Math.abs(wrapPi(az - p[P.SZ])) / Math.PI) * (SA - 1);
      const ia = Math.min(SA - 2, da | 0); da -= ia;
      const ho = (hzR * SA + ia) * 3, v1 = da * ex, v0 = ex - v1;
      const hr = (lut[ho] + (lut[ho + 3] - lut[ho]) * da) * ex * f0, hg = (lut[ho + 1] + (lut[ho + 4] - lut[ho + 1]) * da) * ex * f1, hb = (lut[ho + 2] + (lut[ho + 5] - lut[ho + 2]) * da) * ex * f2;
      const ma = ((((az / 6.28319) % 1) + 1) % 1) * MA, m0 = ma | 0, m1 = (m0 + 1) % MA, mf = ma - m0;
      const r0 = Math.max(rl0, Math.floor(lo / CS)), r1 = Math.min(rl0 + nR - 1, Math.ceil(hi / CS) + 1);
      let q = -1;
      if (hot) { q = (((g0 + j - pj) % nA) + nA) % nA; if (q >= pL) q = -1; }
      for (let r = r0; r <= r1; r++) {
        const o = jo + (r - rl0) * CW;
        if (q >= 0) {
          const k = r - pr;
          if (k >= 0 && k < pR) {
            const n = q * pR + k, a = pa[n], u = n * CW;
            // farther cells may be older; a staggered phase spreads the refreshes over frames
            if (a < 200 && a < hold && pc[u + 8] > 1300 * (a + 1) && ((g0 + j) * 3 + r + tick) % (hold + 1) !== 0) {
              for (let c = 0; c < CW; c++) cld[o + c] = pc[u + c];
              cld[o + 4] = pc[u + 8]; age[j * nR + r - rl0] = a + 1; continue;
            }
          }
        }
        age[j * nR + r - rl0] = 0;
        const s = slope[r * CS], c = cosr[r * CS], dx = sA * c, dy = s * c, dz = -cA * c;
        this.cloudRay(p, dx, dy, dz, o4);
        const T = o4[2], D = o4[3], mu = dx * lx + dy * ly + dz * lz;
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
        // sky behind it: scattering table, overcast haze, Milky Way, cirrus
        const e = skyE[r], ie = e >= SE - 1 ? SE - 2 : e | 0, fe = e - ie, k = (ie * SA + ia) * 3, n = k + SA * 3, w2 = v0 * fe, w3 = v1 * fe, w0 = v0 - w2, w1 = v1 - w3;
        let S0 = (lut[k] * w0 + lut[k + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3) * f0, S1 = (lut[k + 1] * w0 + lut[k + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3) * f1, S2 = (lut[k + 2] * w0 + lut[k + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3) * f2;
        if (oc > 0.01) { const w = hzE[r]; S0 += (hr - S0) * w; S1 += (hg - S1) * w; S2 += (hb - S2) * w; }
        if (mwK > 0 && mwE[r] >= 0) { const E = mwE[r], b = (E | 0) * MA, h = E - (E | 0), u = mw[b + m0] + (mw[b + m1] - mw[b + m0]) * mf, v = mw[b + MA + m0] + (mw[b + MA + m1] - mw[b + MA + m0]) * mf, l = (u + (v - u) * h) * mwK; S0 += l * 0.9; S1 += l * 0.95; S2 += l * 1.12; }
        if (ci > 0.02 && dy > 0.015 && CY < 9300 && T > 0.02) {
          const t = (9600 - CY) / dy;
          if (t < 160000) {
            const x = (p[0] + dx * t + p[P.WX] * 2) / 150 + 65536, z = (p[2] + dz * t) / 150 + 65536, ix = x | 0, iz = z | 0, fx = x - ix, fz = z - iz;
            const a = cir[(iz & 255) * 256 + (ix & 255)], b = cir[(iz & 255) * 256 + ((ix + 1) & 255)], d = cir[((iz + 1) & 255) * 256 + (ix & 255)], g = cir[((iz + 1) & 255) * 256 + ((ix + 1) & 255)];
            const al = ((a + (b - a) * fx) * (1 - fz) + (d + (g - d) * fx) * fz) * 0.0034 * ci * Math.min(1, (160000 - t) / 80000) * Math.min(1, dy * 9), li = al * (0.5 + 0.05 * hgF), am = al * 0.3;
            S0 = S0 * (1 - al) + p[P.CC] * li + p[P.AM] * am; S1 = S1 * (1 - al) + p[P.CC + 1] * li + p[P.AM + 1] * am; S2 = S2 * (1 - al) + p[P.CC + 2] * li + p[P.AM + 2] * am;
          }
        }
        cld[o] = R; cld[o + 1] = G; cld[o + 2] = Bl; cld[o + 3] = T; cld[o + 4] = D; cld[o + 5] = S0; cld[o + 6] = S1; cld[o + 7] = S2; cld[o + 8] = D;
      }
      // Clear cells inherit the depth of the cloud right beside them (one cell only) so edges stay coherent.
      const mark = this.mark, prev = jo - nR * CW;
      for (let r = r0; r <= r1; r++) { const k = r - rl0; mark[j & 1][k] = cld[jo + k * CW + 8] < 80000 ? 1 : 0; }
      const mc = mark[j & 1], mp = mark[(j + 1) & 1];
      for (let r = r0; r <= r1; r++) {
        const k = r - rl0, o = jo + k * CW + 4;
        if (!mc[k]) {
          if (r > r0 && mc[k - 1]) cld[o] = cld[o - CW]; else if (r < r1 && mc[k + 1]) cld[o] = cld[o + CW]; else if (j > 0 && mp[k]) cld[o] = cld[prev + k * CW + 4];
        } else if (j > 0 && !mp[k] && cld[prev + k * CW + 4] > 80000) cld[prev + k * CW + 4] = cld[o];
      }
    }
  }

  private columns(p: Float64Array, nC: number, c0: number, uS: number, vS: number, CS: number, rl0: number, nR: number, rB: number, stride: number, nL: number, pole: number): void {
    const skyLo = this.skyLo, cLo = this.cLo, cld = this.cld, lut = this.lut, rowLo = this.rowLo, rowHi = this.rowHi, dep = this.dep, dpol = this.dpol;
    this.rcm.fill(0);
    const ex = p[P.EX], iRS = 1 / CS, wet = p[P.WE], ds = (stride >> 2) + 2, sunR = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, p[P.DV + 1] ** 2))), sun = p[P.DC] > 0.01, dAz = Math.atan2(p[P.DV], -p[P.DV + 2]);
    const hzRow = skyRow(0.012), hzI = Math.min(SE - 2, hzRow | 0), hzF = hzRow - hzI, hzT = 0.4 * Math.min(1, p[P.MI] * 2500), g0 = p[P.FG], g1 = p[P.FG + 1], g2 = p[P.FG + 2];
    for (let c = 0; c < nC; c++) {
      const r0 = rowLo[c], r1 = rowHi[c];
      if (r1 < r0) continue;
      const az = (c + c0) / uS, sA = Math.sin(az), cA = Math.cos(az), cB = c * stride - rB;

      // ── haze colour for this azimuth
      let da = Math.sqrt(Math.abs(wrapPi(az - p[P.SZ])) / Math.PI) * (SA - 1);
      const ia = Math.min(SA - 2, da | 0); da -= ia;
      const q0 = Math.max(rl0, (r0 * iRS) | 0), q1 = Math.min(rl0 + nR - 1, ((r1 * iRS) | 0) + 1), v1 = da * ex, v0 = ex - v1;
      let fR = 0, fG = 0, fB = 0;
      {
        const o = (hzI * SA + ia) * 3, n = o + SA * 3, w2 = v0 * hzF, w3 = v1 * hzF, w0 = v0 - w2, w1 = v1 - w3;
        fR = (lut[o] * w0 + lut[o + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3) * g0; fG = (lut[o + 1] * w0 + lut[o + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3) * g1; fB = (lut[o + 2] * w0 + lut[o + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3) * g2;
        const l = (fR + fG + fB) / 3;
        fR += (l - fR) * hzT; fG += (l * 1.01 - fG) * hzT; fB += (l * 1.03 - fB) * hzT;
      }
      // ── sky and cloud, interpolated between the two neighbouring grid columns
      {
        const j = c * iRS, j0 = Math.min(nL - 1, j | 0), j1 = pole ? (j0 + 1) % nL : Math.min(nL - 1, j0 + 1), t = j - j0, e = q1 - rl0;
        for (let q = q0 - rl0, u = (j0 * nR + q) * CW, v = (j1 * nR + q) * CW, w = q * 5, k = q * 3; q <= e; q++, u += CW, v += CW, w += 5, k += 3) {
          let a = cld[u]; cLo[w] = a + (cld[v] - a) * t; a = cld[u + 1]; cLo[w + 1] = a + (cld[v + 1] - a) * t; a = cld[u + 2]; cLo[w + 2] = a + (cld[v + 2] - a) * t;
          a = cld[u + 3]; cLo[w + 3] = a + (cld[v + 3] - a) * t; a = cld[u + 4]; cLo[w + 4] = a + (cld[v + 4] - a) * t;
          a = cld[u + 5]; skyLo[k] = a + (cld[v + 5] - a) * t; a = cld[u + 6]; skyLo[k + 1] = a + (cld[v + 6] - a) * t; a = cld[u + 7]; skyLo[k + 2] = a + (cld[v + 7] - a) * t;
        }
      }
      const rT = this.march(p, sA, cA, r0, r1, vS);
      const nW = this.land(p, sA, cA, r0, rT, fR, fG, fB, iRS, rl0);
      if (nW > 0) this.water(p, sA, cA, nW, fR, fG, fB, iRS, rl0);
      if (nW > 0 || wet > 0.05) this.reflect(p, r0, rT, vS, iRS, rl0, az, uS, ia, da);
      this.compose(p, sA, cA, r0, r1, rT, cB, CS, rl0);
      this.rowT[c] = rT;
      if (sun && Math.abs(wrapPi(az - dAz)) < sunR) this.disc(p, sA, cA, r0, r1, rT, cB, vS, iRS, rl0);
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
          // a falling sight line must still clear the ground at the far end of the jump
          if (CY + sC * (sC < 0 ? D + 390 : D) > maxC[(((CZ - cA * D) / 384 + 1024) & 127) * 128 + (((CX + sA * D) / 384 + 1024) & 127)]) { k += n; first = true; }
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
    const dep = this.dep, flag = this.flag, slope = this.slope, cosr = this.cosr, hm = this.hm, al = this.al, sn = this.sn, em = this.em, fog = this.fog, skyLo = this.skyLo;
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
      const D = d / cosr[r];
      if (D < 24000) {
        // up to two octaves of relief: near + mid close in, mid + far further out
        const kx = SKX[fg >> 4] * y, kz = SKZ[fg >> 4] * y;
        if (D < 9000) {
          const pl = mt < 58 ? dS : dR, g1 = tu * 5 + kx, g2 = tv * 5 + kz, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a;
          dl += (c2 + (c1 + (pl[w | h] - c1) * a - c2) * b - 128) * (1 - D * 1.1111e-4) * 0.0098;
        }
        if (D < 2000) {
          const pl = mt < 58 ? dS : mt < 165 ? dR : dC, g1 = tu * 20 + kx * 4, g2 = tv * 20 + kz * 4, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a;
          dl += (c2 + (c1 + (pl[w | h] - c1) * a - c2) * b - 128) * (1 - D * 0.0005) * 0.0098;
        } else if (D > 3500) {
          const pl = mt < 58 ? dS : dR, g1 = tu * 1.25 + kx * 0.25, g2 = tv * 1.25 + kz * 0.25, m = g1 | 0, n = g2 | 0, a = g1 - m, b = g2 - n, o = (n & 511) << 9, w = ((n + 1) & 511) << 9, g = m & 511, h = (m + 1) & 511;
          const c0 = pl[o | g], c1 = pl[w | g], c2 = c0 + (pl[o | h] - c0) * a, f = D < 7000 ? (D - 3500) * 2.857e-4 : (24000 - D) * 5.88e-5;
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

  /** Cloud seen from the surface along one azimuth: colour and transmittance at RN elevations. */
  private mirrorCloud(p: Float64Array, j: number, az: number): void {
    const s = Math.sin(az), c = Math.cos(az), o4 = this.cl1, R = this.rcl, cy = p[1], lx = p[15], ly = p[16], lz = p[17];
    p[1] = Math.min(cy, 40);
    for (let i = 0; i < RN; i++) {
      const t = i / (RN - 1), v = 2 * t * t, sl = v > 1 ? 1 / Math.max(0.02, 2 - v) : Math.max(0.008, v), k = 1 / Math.sqrt(1 + sl * sl), dx = s * k, dy = sl * k, dz = -c * k, o = (j * RN + i) * 4;
      this.cloudRay(p, dx, dy, dz, o4);
      const mu = dx * lx + dy * ly + dz * lz, g1 = 1.5376 - 1.48 * mu, ph = o4[0] * (0.8 + (0.055 * 0.4524) / (g1 * Math.sqrt(g1))), A = o4[1] * 0.92, op = 1 - o4[2], f = Math.exp(-o4[3] * 3.2e-5) * (op > 0.002 ? 1 : 0);
      for (let q = 0; q < 3; q++) R[o + q] = (p[P.CC + q] * ph + p[P.AM + q] * A + p[P.AG + q] * 0.5 * op) * f;
      R[o + 3] = 1 - op * f;
    }
    p[1] = cy;
  }

  /** Mirror lookups in the finished column, falling back to sky and cloud. */
  private reflect(p: Float64Array, r0: number, rT: number, vS: number, iRS: number, rl0: number, az: number, uS: number, ia: number, da: number): void {
    const skyE = this.skyE, lut = this.lut, refl = this.refl, wF = this.wF, wS = this.wS, dep = this.dep, cr = this.cr, cg = this.cg, cb = this.cb, ex = p[P.EX] * p[P.FG], CY = p[1];
    // two neighbouring azimuth samples on a world-anchored grid, so strips always agree
    const step = 28 / uS, n0 = Math.ceil(6.28319 / step), a0 = ((((az / 6.28319) % 1) + 1) % 1) * n0, j0 = a0 | 0, j1 = (j0 + 1) % n0, fj = a0 - j0, rc = this.rc4;
    if (this.rcm.length < n0) { this.rcm = new Uint8Array(n0 + 64); this.rcl = new Float32Array((n0 + 64) * RN * 4); }
    if (!this.rcm[j0]) { this.rcm[j0] = 1; this.mirrorCloud(p, j0, (j0 / n0) * 6.28319); }
    if (!this.rcm[j1]) { this.rcm[j1] = 1; this.mirrorCloud(p, j1, (j1 / n0) * 6.28319); }
    for (let i = 0, a = j0 * RN * 4, b = j1 * RN * 4; i < RN * 4; i++) rc[i] = this.rcl[a + i] + (this.rcl[b + i] - this.rcl[a + i]) * fj;
    for (let i = 0; i < 32; i++) {
      const t = i / 31, v = 2 * t * t, rr = (v + 2) * vS, e = skyE[Math.min(2398, Math.round(rr * iRS))], ie = e >= SE - 1 ? SE - 2 : e | 0, fe = e - ie, o = (ie * SA + ia) * 3, n = o + SA * 3;
      const w0 = (1 - da) * (1 - fe) * ex, w1 = da * (1 - fe) * ex, w2 = (1 - da) * fe * ex, w3 = da * fe * ex;
      let a = lut[o] * w0 + lut[o + 3] * w1 + lut[n] * w2 + lut[n + 3] * w3, b = lut[o + 1] * w0 + lut[o + 4] * w1 + lut[n + 1] * w2 + lut[n + 4] * w3, g = lut[o + 2] * w0 + lut[o + 5] * w1 + lut[n + 2] * w2 + lut[n + 5] * w3;
      const u = t * (RN - 1), k = u >= RN - 1 ? RN - 2 : u | 0, f = u - k, z = k * 4, T = rc[z + 3] + (rc[z + 7] - rc[z + 3]) * f;
      a = a * T + rc[z] + (rc[z + 4] - rc[z]) * f; b = b * T + rc[z + 1] + (rc[z + 5] - rc[z + 1]) * f; g = g * T + rc[z + 2] + (rc[z + 6] - rc[z + 2]) * f;
      refl[i * 3] = a; refl[i * 3 + 1] = b; refl[i * 3 + 2] = g;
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
      const C0 = cLo[o], C1 = cLo[o + 1], C2 = cLo[o + 2], h0 = cLo[o + 5] - C0, h1 = cLo[o + 6] - C1, h2 = cLo[o + 7] - C2, wispy = dD < 2400 && dD > -2400 && D0 < 26000, near = D0 < 7000, farW = D0 > 2600, calm = 0.0078 / (1 + (dD / 420) * (dD / 420));
      for (; q <= qe; q++, f += iRS) {
        let R: number, G: number, Bl: number, w = 1;
        const D = D0 + dD * f;
        if (q >= rT) { R = K0 + e0 * f; G = K1 + e1 * f; Bl = K2 + e2 * f; } else { R = cr[q]; G = cg[q]; Bl = cb[q]; w = (dep[q] - D) / (D * 0.12) + 0.5; w = w < 0 ? 0 : w > 1 ? 1 : w; }
        if (w > 0) {
          let T = T0 + dTT * f, br = w;
          if (wispy && T > 0.01) {
            // full-resolution erosion anchored to the cloud surface in world space
            const dh = D * cosr[q], hy = (CY + slope[q] * dh) * 0.115, X = (cX + sA * dh) * 0.094 + hy, Y = (cZ - cA * dh) * 0.094 + hy * 0.7;
            let k = 0; const lod = D <= 2600 ? 0 : D >= 7000 ? 1 : (D - 2600) * 2.2727e-4;
            if (near) {
              const m = X | 0, n = Y | 0, a = X - m, b = Y - n, u0 = (n & 255) << 8, u1 = ((n + 1) & 255) << 8, x0 = m & 255, x1 = (m + 1) & 255;
              const n0 = wisp[u0 | x0], n1 = wisp[u1 | x0], ns = n0 + (wisp[u0 | x1] - n0) * a, nt = n1 + (wisp[u1 | x1] - n1) * a;
              k = (ns + (nt - ns) * b) * (1 - lod) * (D / (D + 1100));
            }
            if (farW) {
              const x = X * 0.27 + 31, y = Y * 0.27 + 17, m = x | 0, n = y | 0, a = x - m, b = y - n, u0 = (n & 255) << 8, u1 = ((n + 1) & 255) << 8, x0 = m & 255, x1 = (m + 1) & 255;
              const n0 = wisp[u0 | x0], n1 = wisp[u1 | x0], ns = n0 + (wisp[u0 | x1] - n0) * a, nt = n1 + (wisp[u1 | x1] - n1) * a;
              k += (ns + (nt - ns) * b) * lod * (1 - D / 30000);
            }
            k *= calm; const op = 1 - T;
            let T2 = T - k * 3 * op * T; if (T2 < 0) T2 = 0; else if (T2 > 1) T2 = 1;
            if (op > 0.004) br = ((w * (1 - T2)) / op) * (1 + k * 0.24);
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
