// Software rasteriser for aircraft, missiles and wreckage on machines without
// WebGL. Visibility buffer at 2x2 supersampling, then one PBR evaluation per
// covered pixel: smooth normals, livery texture, GGX sun glint, sky reflection.
import { SA, SE, skySample } from "./atmosphere";
import { TONE } from "./cpuCore";
import { P } from "./env";
import { HINGE, MAT, NOZZLE_X, NOZZLE_Y, PART, PARTS, type Mesh } from "./jetMesh";

/** Floats per draw job. */
export const JOB = 36;
/** Job field offsets. kind: 0 jet, 1 distant jet, 2 missile, 3 wreck part of the jet mesh. */
export const J = { KIND: 0, POS: 1, Q: 4, SURF: 8, NOZ: 13, AB: 14, HIDE: 15, ACC: 16, DMG: 19, SUN: 20, FT: 21, FA: 24, PIV: 27, GLOW: 30, TAG: 33 } as const;
/** Output rectangle: tag, atlas x, y, w, h, screen x, y, depth. */
export const RECT = 8;

const ENV = 32;
/** Roughness, normal reflectance and base colour by material index (skin, radome, glass, metal, intake, glow, white). */
const RO = [0.44, 0.36, 0.09, 0.36, 0.7, 1, 0.4], F0 = [0.055, 0.055, 0.5, 0.42, 0.03, 0, 0.055];
const AL = [0.34, 0.34, 0.35, 0.06, 0.063, 0.068, 0.02, 0.014, 0.006, 0.09, 0.085, 0.08, 0.012, 0.012, 0.013, 0, 0, 0, 0.62, 0.63, 0.63];

export class JetRaster {
  private cp = new Float32Array(0);
  private wn = new Float32Array(0);
  private sx = new Float32Array(0);
  private sy = new Float32Array(0);
  private iz = new Float32Array(0);
  private va = new Float32Array(0);
  private zb = new Float32Array(0);
  private ib = new Int32Array(0);
  private env = new Float32Array(ENV * ENV * 6);
  private envB = new Float32Array(8 * 8 * 6);
  private tex: Uint8Array[] = [];
  private lin = new Float32Array(256);
  private C = new Float32Array(PARTS * 12);
  private R = new Float32Array(PARTS * 9);
  private o = new Float64Array(3);
  /** Part and material of every triangle, per mesh. */
  private keys = new Map<Mesh, Uint8Array>();
  readonly rects = new Float32Array(64 * RECT);
  private ids = new Int32Array(4);
  private wt = new Int32Array(4);

  constructor(private jet: Mesh, private jetLo: Mesh, private msl: Mesh, livery: Uint8ClampedArray) {
    const n = Math.max(jet.nv, jetLo.nv, msl.nv);
    for (const m of [jet, jetLo, msl]) { const k = new Uint8Array(m.idx.length / 3); for (let t = 0; t < k.length; t++) { const v = m.idx[t * 3] * 3; k[t] = m.tag[v + 1] * 8 + m.tag[v]; } this.keys.set(m, k); }
    this.cp = new Float32Array(n * 3); this.wn = new Float32Array(n * 3); this.sx = new Float32Array(n); this.sy = new Float32Array(n); this.iz = new Float32Array(n); this.va = new Float32Array(n * 6);
    for (let i = 0; i < 256; i++) { const c = i / 255; this.lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    let s: Uint8Array = new Uint8Array(livery), w = 1024;
    this.tex.push(s);
    for (let l = 0; l < 5; l++) {
      const h = w >> 1, d = new Uint8Array(h * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) { const a = (y * 2 * w + x * 2) * 4 + c; d[(y * h + x) * 4 + c] = (s[a] + s[a + 4] + s[a + w * 4] + s[a + w * 4 + 4] + 2) >> 2; }
      this.tex.push(d); s = d; w = h;
    }
  }

  /** Dual-paraboloid environment: sky above, sunlit ground or sea below. */
  setEnv(lut: Float32Array, p: Float64Array, ground: ArrayLike<number>): void {
    const e = this.env, c = [0, 0, 0], h = [0, 0, 0], ex = p[P.EX], cv = Math.min(0.85, p[P.CV] * 0.7);
    if (lut.length !== SE * SA * 3) return;
    for (let s = 0; s < 2; s++) for (let j = 0; j < ENV; j++) for (let i = 0; i < ENV; i++) {
      const u = ((i + 0.5) / ENV) * 2 - 1, v = ((j + 0.5) / ENV) * 2 - 1, q = Math.min(1, u * u + v * v), y = (1 - q) / (1 + q), k = 2 / (1 + q), x = u * k, z = v * k;
      const az = Math.atan2(x, -z) - p[P.SZ], o = (s * ENV * ENV + j * ENV + i) * 3;
      skySample(lut, az, 0.015, h);
      if (s === 0) {
        skySample(lut, az, Math.asin(y), c);
        // broken cloud adds structure to the reflections
        const w = cv * Math.min(1, y * 5) * (0.5 + 0.5 * Math.sin(x * 9 + 1.3 * Math.sin(z * 7)) * Math.sin(z * 8 + x * 3));
        for (let n = 0; n < 3; n++) e[o + n] = c[n] * ex * (1 - w) + (p[P.CC + n] * 0.42 + p[P.AM + n] * 0.45) * w;
      } else {
        const w = Math.min(1, y * 3.2), t = 0.82 + 0.3 * Math.sin(x * 11 + 2 * Math.sin(z * 5)) * Math.sin(z * 13);
        for (let n = 0; n < 3; n++) e[o + n] = h[n] * ex * p[P.FG + n] * (1 - w) + ground[n] * t * w;
      }
    }
    const b = this.envB; b.fill(0);
    for (let s = 0; s < 2; s++) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) {
      let t = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) t += e[(s * ENV * ENV + (j * 4 + y) * ENV + i * 4 + x) * 3 + n];
      b[(s * 64 + j * 8 + i) * 3 + n] = t / 16;
    }
  }

  private envAt(x: number, y: number, z: number, blur: boolean, out: Float64Array): void {
    const n = blur ? 8 : ENV, e = blur ? this.envB : this.env, s = y >= 0 ? 0 : n * n, k = (0.5 * n) / (1 + Math.abs(y));
    let u = x * k + n * 0.5 - 0.5, v = z * k + n * 0.5 - 0.5;
    if (u < 0) u = 0; else if (u > n - 1.001) u = n - 1.001;
    if (v < 0) v = 0; else if (v > n - 1.001) v = n - 1.001;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, o = (s + j * n + i) * 3, q = o + n * 3;
    const w3 = a * b, w1 = a - w3, w2 = b - w3, w0 = 1 - a - w2;
    out[0] = e[o] * w0 + e[o + 3] * w1 + e[q] * w2 + e[q + 3] * w3;
    out[1] = e[o + 1] * w0 + e[o + 4] * w1 + e[q + 1] * w2 + e[q + 4] * w3;
    out[2] = e[o + 2] * w0 + e[o + 5] * w1 + e[q + 2] * w2 + e[q + 5] * w3;
  }

  /** Part matrices: hinge rotation, body to world (R) and to camera (C). */
  private matrices(p: Float64Array, g: Float32Array, o: number): void {
    const x = g[o + J.Q], y = g[o + J.Q + 1], z = g[o + J.Q + 2], w = g[o + J.Q + 3], C = this.C, R = this.R;
    const b = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
    const ang = [0, g[o + 8], g[o + 9], g[o + 10], g[o + 11], g[o + 12], g[o + 12]];
    for (let k = 0; k < PARTS; k++) {
      let m = b, tx = -g[o + J.PIV], ty = -g[o + J.PIV + 1], tz = -g[o + J.PIV + 2];
      const h = k >= 1 && k <= 6 ? HINGE[k] : null;
      if (h && Math.abs(ang[k]) > 0.002) {
        const c = Math.cos(ang[k]), s = Math.sin(ang[k]), t = 1 - c, l = 1 / Math.hypot(h[3], h[4], h[5]), a = h[3] * l, d = h[4] * l, e = h[5] * l;
        const r = [t * a * a + c, t * a * d - s * e, t * a * e + s * d, t * a * d + s * e, t * d * d + c, t * d * e - s * a, t * a * e - s * d, t * d * e + s * a, t * e * e + c];
        tx += h[0] - (r[0] * h[0] + r[1] * h[1] + r[2] * h[2]); ty += h[1] - (r[3] * h[0] + r[4] * h[1] + r[5] * h[2]); tz += h[2] - (r[6] * h[0] + r[7] * h[1] + r[8] * h[2]);
        m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = b[i * 3] * r[j] + b[i * 3 + 1] * r[3 + j] + b[i * 3 + 2] * r[6 + j];
      }
      const X = b[0] * tx + b[1] * ty + b[2] * tz + g[o + 1], Y = b[3] * tx + b[4] * ty + b[5] * tz + g[o + 2], Z = b[6] * tx + b[7] * ty + b[8] * tz + g[o + 3];
      for (let i = 0; i < 9; i++) R[k * 9 + i] = m[i];
      for (let i = 0; i < 3; i++) {
        const a = p[3 + i * 3], d = p[4 + i * 3], e = p[5 + i * 3], q = k * 12 + i * 4;
        C[q] = a * m[0] + d * m[3] + e * m[6]; C[q + 1] = a * m[1] + d * m[4] + e * m[7]; C[q + 2] = a * m[2] + d * m[5] + e * m[8]; C[q + 3] = a * X + d * Y + e * Z;
      }
    }
  }

  /**
   * Draws jobs for a VW x VH viewport into a packed atlas. Returns the number of
   * rectangles written to `rects`. Camera basis, light and exposure come from p.
   * cx0..cx1 limits the work to one screen strip so several workers can share it.
   */
  draw(p: Float64Array, VW: number, VH: number, foc: number, jobs: Float32Array, n: number, atlas: Int32Array, AW: number, AH: number, cx0 = 0, cx1 = VW): number {
    let ax = 0, ay = 0, shelf = 0, cnt = 0;
    const { cp, wn, sx, sy, iz, C, R } = this;
    for (let q = 0; q < n && cnt < 64; q++) {
      const o = q * JOB, kind = jobs[o], mesh = kind === 2 ? this.msl : kind === 1 ? this.jetLo : this.jet;
      this.matrices(p, jobs, o);
      const hide = jobs[o + J.HIDE], noz = jobs[o + J.NOZ], pos = mesh.pos, nrm = mesh.nrm, tag = mesh.tag;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zn = 1e9;
      for (let i = 0, a = 0; i < mesh.nv; i++, a += 3) {
        const pt = tag[a + 1], c = pt * 12, r = pt * 9;
        let X = pos[a], Y = pos[a + 1]; const Z = pos[a + 2];
        if (tag[a + 2] > 0) { const k = 1 + tag[a + 2] * noz, cx = X < 0 ? -NOZZLE_X : NOZZLE_X; X = cx + (X - cx) * k; Y = NOZZLE_Y + (Y - NOZZLE_Y) * k; }
        const u = C[c] * X + C[c + 1] * Y + C[c + 2] * Z + C[c + 3], v = C[c + 4] * X + C[c + 5] * Y + C[c + 6] * Z + C[c + 7], w = C[c + 8] * X + C[c + 9] * Y + C[c + 10] * Z + C[c + 11];
        cp[a] = u; cp[a + 1] = v; cp[a + 2] = w;
        const nx = nrm[a], ny = nrm[a + 1], nz = nrm[a + 2];
        wn[a] = R[r] * nx + R[r + 1] * ny + R[r + 2] * nz; wn[a + 1] = R[r + 3] * nx + R[r + 4] * ny + R[r + 5] * nz; wn[a + 2] = R[r + 6] * nx + R[r + 7] * ny + R[r + 8] * nz;
        if (w > 0.4 && !((hide >> pt) & 1)) {
          const k = foc / w, px = VW * 0.5 + u * k, py = VH * 0.5 - v * k;
          sx[i] = px; sy[i] = py; iz[i] = 1 / w;
          if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; if (w < zn) zn = w;
        } else iz[i] = 0;
      }
      const X0 = Math.max(cx0, Math.floor(x0) - 1), Y0 = Math.max(0, Math.floor(y0) - 1), X1 = Math.min(cx1, Math.ceil(x1) + 2), Y1 = Math.min(VH, Math.ceil(y1) + 2), w = X1 - X0, h = Y1 - Y0;
      if (w <= 0 || h <= 0) continue;
      if (ax + w > AW) { ax = 0; ay += shelf; shelf = 0; }
      if (w > AW || ay + h > AH) continue;
      const S = w * h > 420000 ? 1 : 2;
      this.fillIds(mesh, hide, X0, Y0, w, h, S);
      this.light(p, mesh, jobs, o, X0, w);
      this.shade(p, mesh, jobs, o, VW, VH, foc, X0, Y0, w, h, S, atlas, AW, ax, ay, zn);
      const t = cnt++ * RECT;
      this.rects[t] = jobs[o + J.TAG]; this.rects[t + 1] = ax; this.rects[t + 2] = ay; this.rects[t + 3] = w; this.rects[t + 4] = h; this.rects[t + 5] = X0; this.rects[t + 6] = Y0; this.rects[t + 7] = zn;
      ax += w; if (h > shelf) shelf = h;
    }
    return cnt;
  }

  private fillIds(mesh: Mesh, hide: number, X0: number, Y0: number, w: number, h: number, S: number): void {
    const W = w * S, H = h * S, sz = W * H, { sx, sy, iz } = this, idx = mesh.idx;
    if (this.zb.length < sz) { this.zb = new Float32Array(Math.ceil(sz * 1.2)); this.ib = new Int32Array(this.zb.length); }
    const zb = this.zb, ib = this.ib;
    zb.fill(0, 0, sz); ib.fill(-1, 0, sz);
    for (let pt = 0; pt < PARTS; pt++) {
      if ((hide >> pt) & 1) continue;
      const s = mesh.range[pt * 2], e = s + mesh.range[pt * 2 + 1];
      for (let t = s; t < e; t += 3) {
        const a = idx[t], b = idx[t + 1], c = idx[t + 2], za = iz[a], zc = iz[b], zd = iz[c];
        if (za === 0 || zc === 0 || zd === 0) continue;
        const xa = sx[a], xb = sx[b], xc = sx[c];
        if ((xa < X0 && xb < X0 && xc < X0) || (xa > X0 + w && xb > X0 + w && xc > X0 + w)) continue;
        const ax = (sx[a] - X0) * S - 0.5, ay = (sy[a] - Y0) * S - 0.5, bx = (sx[b] - X0) * S - 0.5, by = (sy[b] - Y0) * S - 0.5, cx = (sx[c] - X0) * S - 0.5, cy = (sy[c] - Y0) * S - 0.5;
        const ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (ar >= -1e-6) continue; // screen y is down, so front faces are negative
        const ia = 1 / ar;
        let y0 = Math.ceil(Math.min(ay, by, cy)), y1 = Math.floor(Math.max(ay, by, cy));
        if (y0 < 0) y0 = 0; if (y1 > H - 1) y1 = H - 1;
        const dzx = ((zc - za) * (cy - ay) - (zd - za) * (by - ay)) * ia, dzy = ((zd - za) * (bx - ax) - (zc - za) * (cx - ax)) * ia;
        for (let y = y0; y <= y1; y++) {
          let l = 1e9, r = -1e9;
          if ((ay <= y) !== (by <= y)) { const x = ax + ((bx - ax) * (y - ay)) / (by - ay); if (x < l) l = x; if (x > r) r = x; }
          if ((by <= y) !== (cy <= y)) { const x = bx + ((cx - bx) * (y - by)) / (cy - by); if (x < l) l = x; if (x > r) r = x; }
          if ((cy <= y) !== (ay <= y)) { const x = cx + ((ax - cx) * (y - cy)) / (ay - cy); if (x < l) l = x; if (x > r) r = x; }
          let i = Math.ceil(l), j = Math.floor(r);
          if (i < 0) i = 0; if (j > W - 1) j = W - 1;
          let z = za + (i - ax) * dzx + (y - ay) * dzy, k = y * W + i;
          for (; i <= j; i++, k++, z += dzx) if (z > zb[k]) { zb[k] = z; ib[k] = t; }
        }
      }
    }
  }

  /** Sky light and broad reflection at every vertex near the strip; both vary slowly enough to interpolate. */
  private light(p: Float64Array, mesh: Mesh, g: Float32Array, jo: number, X0: number, w: number): void {
    const { sx, iz, cp, wn, va, o: E } = this, tag = mesh.tag, gR = g[jo + 30], gG = g[jo + 31], gB = g[jo + 32], a0 = X0 - 130, a1 = X0 + w + 130;
    for (let i = 0, a = 0, q = 0; i < mesh.nv; i++, a += 3, q += 6) {
      if (iz[i] === 0 || sx[i] < a0 || sx[i] > a1) continue;
      const u = cp[a], v = cp[a + 1], d = cp[a + 2], l = 1 / Math.sqrt(u * u + v * v + d * d), nx = wn[a], ny = wn[a + 1], nz = wn[a + 2];
      const vx = (p[3] * u + p[6] * v + p[9] * d) * l, vy = (p[4] * u + p[7] * v + p[10] * d) * l, vz = (p[5] * u + p[8] * v + p[11] * d) * l;
      let nv = -(nx * vx + ny * vy + nz * vz); if (nv < 0.03) nv = 0.03;
      const mat = tag[a], ro = RO[mat], f0 = F0[mat], oc = 0.62 + 0.38 * (ny * 0.5 + 0.5), f1 = 1 - nv, f2 = f1 * f1, fr = f0 + (Math.max(1 - ro, f0) - f0) * f2 * f2 * f1;
      this.envAt(nx, ny, nz, true, E);
      va[q] = E[0] * oc + gR; va[q + 1] = E[1] * oc + gG; va[q + 2] = E[2] * oc + gB;
      this.envAt(vx + 2 * nv * nx, vy + 2 * nv * ny, vz + 2 * nv * nz, true, E);
      va[q + 3] = E[0] * fr; va[q + 4] = E[1] * fr; va[q + 5] = E[2] * fr;
    }
  }

  private shade(p: Float64Array, mesh: Mesh, g: Float32Array, jo: number, VW: number, VH: number, foc: number, X0: number, Y0: number, w: number, h: number, S: number, atlas: Int32Array, AW: number, ax: number, ay: number, zn: number): void {
    const { sx, sy, iz, wn, ib, tex, lin, va, o: E } = this, idx = mesh.idx, uv = mesh.uv, tag = mesh.tag, W = w * S;
    const lod = Math.max(0, Math.min(5, Math.log2((36.571 * zn) / foc) + 0.3)) | 0, tx = tex[lod], tn = 1024 >> lod;
    const Lx = p[15], Ly = p[16], Lz = p[17], sf = g[jo + J.SUN], lR = p[18] * sf, lG = p[19] * sf, lB = p[20] * sf;
    const dmg = g[jo + J.DMG], ab = g[jo + J.AB], aR = g[jo + 16], aG = g[jo + 17], aB = g[jo + 18], tR = g[jo + 21], tG = g[jo + 22], tB = g[jo + 23], fR = g[jo + 24], fG = g[jo + 25], fB = g[jo + 26];
    const ids = this.ids, wt = this.wt, key = this.keys.get(mesh)!;
    // cached setup of the last triangle: runs of pixels share it
    let lt = -1, x0 = 0, y0 = 0, ux = 0, uy = 0, kx = 0, ky = 0, za = 0, zb1 = 0, zc = 0, a3 = 0, b3 = 0, c3 = 0, a6 = 0, b6 = 0, c6 = 0, ua = 0, ub = 0, uc = 0, wa = 0, wb = 0, wc = 0, mat = 0;
    for (let y = 0; y < h; y++) {
      const Y = (VH * 0.5 - (Y0 + y + 0.5)) / foc, qy = Y0 + y + 0.5, bx = p[9] + p[6] * Y, by = p[10] + p[7] * Y, bz = p[11] + p[8] * Y;
      for (let x = 0; x < w; x++) {
        const at = (ay + y) * AW + ax + x;
        let n = 0;
        if (S === 2) {
          const k = y * 2 * W + x * 2, a = ib[k], b = ib[k + 1], c = ib[k + W], d = ib[k + W + 1];
          if (a < 0 && b < 0 && c < 0 && d < 0) { atlas[at] = 0; continue; }
          // samples on the same surface share one shading evaluation
          if (a >= 0) { ids[0] = a; wt[0] = 1; n = 1; }
          if (b >= 0) { if (n && (b === a || key[(b / 3) | 0] === key[(ids[0] / 3) | 0])) wt[0]++; else { ids[n] = b; wt[n++] = 1; } }
          if (c >= 0) { const e = key[(c / 3) | 0]; if (n && e === key[(ids[0] / 3) | 0]) wt[0]++; else if (n > 1 && e === key[(ids[1] / 3) | 0]) wt[1]++; else { ids[n] = c; wt[n++] = 1; } }
          if (d >= 0) { const e = key[(d / 3) | 0]; if (n && e === key[(ids[0] / 3) | 0]) wt[0]++; else if (n > 1 && e === key[(ids[1] / 3) | 0]) wt[1]++; else if (n > 2 && e === key[(ids[2] / 3) | 0]) wt[2]++; else { ids[n] = d; wt[n++] = 1; } }
        } else { const a = ib[y * W + x]; if (a < 0) { atlas[at] = 0; continue; } ids[0] = a; wt[0] = 1; n = 1; }
        const qx = X0 + x + 0.5, X = (qx - VW * 0.5) / foc, il = 1 / Math.sqrt(1 + X * X + Y * Y), vx = (bx + p[3] * X) * il, vy = (by + p[4] * X) * il, vz = (bz + p[5] * X) * il;
        let R = 0, G = 0, B = 0, tot = 0;
        for (let s = 0; s < n; s++) {
          const t = ids[s], sw = wt[s]; tot += sw;
          if (t !== lt) {
            lt = t;
            const a = idx[t], b = idx[t + 1], c = idx[t + 2]; x0 = sx[a]; y0 = sy[a];
            const x1 = sx[b] - x0, y1 = sy[b] - y0, x2 = sx[c] - x0, y2 = sy[c] - y0, id = 1 / (x1 * y2 - x2 * y1);
            ux = y2 * id; uy = -x2 * id; kx = -y1 * id; ky = x1 * id; za = iz[a]; zb1 = iz[b]; zc = iz[c]; a3 = a * 3; b3 = b * 3; c3 = c * 3; a6 = a * 6; b6 = b * 6; c6 = c * 6; mat = tag[a3] | 0;
            ua = uv[a * 2] * tn; ub = uv[b * 2] * tn; uc = uv[c * 2] * tn; wa = uv[a * 2 + 1] * tn; wb = uv[b * 2 + 1] * tn; wc = uv[c * 2 + 1] * tn;
          }
          if (mat === MAT.GLOW) { const e = (0.03 + ab * 5) * sw; R += e * 1.5; G += e * 0.72; B += e * 0.38; continue; }
          const dx = qx - x0, dy = qy - y0;
          let u = dx * ux + dy * uy, v = dx * kx + dy * ky;
          u = u < 0 ? 0 : u > 1 ? 1 : u; v = v < 0 ? 0 : v > 1 - u ? 1 - u : v;
          let w0 = (1 - u - v) * za, w1 = u * zb1, w2 = v * zc; const iw = 1 / (w0 + w1 + w2); w0 *= iw; w1 *= iw; w2 *= iw;
          let nx = wn[a3] * w0 + wn[b3] * w1 + wn[c3] * w2, ny = wn[a3 + 1] * w0 + wn[b3 + 1] * w1 + wn[c3 + 1] * w2, nz = wn[a3 + 2] * w0 + wn[b3 + 2] * w1 + wn[c3 + 2] * w2;
          const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-9); nx *= nl; ny *= nl; nz *= nl;
          let r = AL[mat * 3], gr = AL[mat * 3 + 1], bl = AL[mat * 3 + 2], zv = 0;
          if (mat <= MAT.RADOME) {
            const U = ua * w0 + ub * w1 + uc * w2 - 0.5, V = wa * w0 + wb * w1 + wc * w2 - 0.5;
            const iu = U < 0 ? 0 : U > tn - 2 ? tn - 2 : U | 0, iv = V < 0 ? 0 : V > tn - 2 ? tn - 2 : V | 0, fu = U - iu, fv = V - iv, o = (iv * tn + iu) * 4, q = o + tn * 4, k3 = fu * fv, k1 = fu - k3, k2 = fv - k3, k0 = 1 - fu - k2;
            zv = V / tn;
            if (mat === MAT.SKIN) {
              r = lin[(tx[o] * k0 + tx[o + 4] * k1 + tx[q] * k2 + tx[q + 4] * k3) | 0]; gr = lin[(tx[o + 1] * k0 + tx[o + 5] * k1 + tx[q + 1] * k2 + tx[q + 5] * k3) | 0]; bl = lin[(tx[o + 2] * k0 + tx[o + 6] * k1 + tx[q + 2] * k2 + tx[q + 6] * k3) | 0];
              const ac = 1 - (tx[o + 3] * k0 + tx[o + 7] * k1 + tx[q + 3] * k2 + tx[q + 7] * k3) * 0.00392157;
              if (ac > 0.004) { r += (aR - r) * ac; gr += (aG - gr) * ac; bl += (aB - bl) * ac; }
            }
            if (dmg > 0.02) { const m = Math.sin(U * 0.09 * (1 << lod)) * Math.sin(V * 0.07 * (1 << lod) + 1.7) + Math.sin((U + V) * 0.043 * (1 << lod)), k = 1 - dmg * 0.85 * (m > -0.4 ? Math.min(1, (m + 0.4) * 1.3) : 0); r *= k; gr *= k; bl *= k; }
          }
          let cR = r * (va[a6] * w0 + va[b6] * w1 + va[c6] * w2), cG = gr * (va[a6 + 1] * w0 + va[b6 + 1] * w1 + va[c6 + 1] * w2), cB = bl * (va[a6 + 2] * w0 + va[b6 + 2] * w1 + va[c6 + 2] * w2);
          let nv = -(nx * vx + ny * vy + nz * vz); if (nv < 0.03) nv = 0.03;
          const gl = mat === MAT.GLASS;
          if (gl) {
            // the canopy is a mirror: sharp environment lookup per pixel, gold tinted
            const f1 = 1 - nv, f2 = f1 * f1, fr = 0.5 + 0.41 * f2 * f2 * f1; this.envAt(vx + 2 * nv * nx, vy + 2 * nv * ny, vz + 2 * nv * nz, false, E);
            cR += E[0] * fr * 1.25; cG += E[1] * fr * 0.92; cB += E[2] * fr * 0.42;
          } else { cR += va[a6 + 3] * w0 + va[b6 + 3] * w1 + va[c6 + 3] * w2; cG += va[a6 + 4] * w0 + va[b6 + 4] * w1 + va[c6 + 4] * w2; cB += va[a6 + 5] * w0 + va[b6 + 5] * w1 + va[c6 + 5] * w2; }
          const ndl = nx * Lx + ny * Ly + nz * Lz;
          if (ndl > 0) {
            // GGX sun glint, evaluated only inside its lobe
            const hx = Lx - vx, hy = Ly - vy, hz = Lz - vz, hl = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz), nh = (nx * hx + ny * hy + nz * hz) * hl;
            let sq = 0;
            if (nh > 0.55) { const ro = RO[mat], f0 = F0[mat], vh = 1 + (vx * hx + vy * hy + vz * hz) * hl, v2 = vh * vh, a2 = ro * ro * ro * ro, dd = nh * nh * (a2 - 1) + 1, k = (ro + 1) * (ro + 1) * 0.125; sq = ((a2 / (dd * dd)) * (f0 + (1 - f0) * v2 * v2 * vh) * 0.25 * ndl) / ((ndl * (1 - k) + k) * (nv * (1 - k) + k)); if (sq > 14) sq = 14; }
            cR += lR * (r * ndl + sq * (gl ? 1.2 : 1)); cG += lG * (gr * ndl + sq * (gl ? 0.95 : 1)); cB += lB * (bl * ndl + sq * (gl ? 0.55 : 1));
          }
          // burner light on the tail
          if (ab > 0.02) { if (zv > 0.5) { const k = ab * Math.min(1, (zv - 0.5) * 8) * 0.14 * (1.2 - Math.abs(ny)); cR += k * 1.6; cG += k * 0.7; cB += k * 0.3; } if (mat === MAT.METAL) { cR += ab * 0.5; cG += ab * 0.14; cB += ab * 0.03; } }
          R += cR * sw; G += cG * sw; B += cB * sw;
        }
        const k = 1 / tot, a = Math.sqrt(R * k * tR + fR) * 1024, b = Math.sqrt(G * k * tG + fG) * 1024, c = Math.sqrt(B * k * tB + fB) * 1024;
        atlas[at] = TONE[a > 4095 ? 4095 : a | 0] | (TONE[b > 4095 ? 4095 : b | 0] << 8) | (TONE[c > 4095 ? 4095 : c | 0] << 16) | (((S === 2 ? tot * 63.75 : 255) | 0) << 24);
      }
    }
  }
}

export { PART };
