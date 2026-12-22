// Aircraft, missiles and wreckage: mesh upload, articulation and work sharing.
// The heavy lifting is in the jet* functions of native/patrol.c.
import { SA, SE, skySample } from "./atmosphere";
import { curve, type Strip } from "./cpuCore";
import { P } from "./env";
import { HINGE, PART, PARTS, type Mesh } from "./jetMesh";
import { mulberry } from "./math";
import { Bump, F, JS, native, STACK, type Native } from "./native";

/** Floats per draw job. */
export const JOB = 36;
/** Job field offsets. kind: 0 jet, 1 distant jet, 2 missile, 3 wreck part of the jet mesh. */
export const J = { KIND: 0, POS: 1, Q: 4, SURF: 8, NOZ: 13, AB: 14, HIDE: 15, ACC: 16, DMG: 19, SUN: 20, FT: 21, FA: 24, PIV: 27, GLOW: 30, TAG: 33 } as const;
/** Output rectangle: tag, atlas x, y, w, h, screen x, y, depth. */
export const RECT = 8;
const ENV = 32, VX = 72, VY = 28, VZ = 100, SAMPLES = 1_000_000, ATLAS = 1152 * 768;

interface Up { nv: number; slot: number[]; range: number }

/** Hull density on a 0.2 m grid, softened: stands in for the airframe when it shades itself. */
function voxels(m: Mesh): Uint8Array {
  const g = new Float32Array(VX * VY * VZ), id = (x: number, y: number, z: number) => { const i = Math.floor(x * 5 + VX / 2), j = Math.floor(y * 5 + 8.5), k = Math.floor(z * 5 + 50.5); return i < 0 || j < 0 || k < 0 || i >= VX || j >= VY || k >= VZ ? -1 : (k * VY + j) * VX + i; };
  for (let t = 0; t < m.idx.length; t += 3) {
    const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3, P0 = m.pos, e = Math.max(Math.hypot(P0[b] - P0[a], P0[b + 1] - P0[a + 1], P0[b + 2] - P0[a + 2]), Math.hypot(P0[c] - P0[a], P0[c + 1] - P0[a + 1], P0[c + 2] - P0[a + 2])), n = Math.max(1, Math.ceil(e / 0.12));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { const u = i / n, v = j / n, w = 1 - u - v, q = id(P0[a] * w + P0[b] * u + P0[c] * v, P0[a + 1] * w + P0[b + 1] * u + P0[c + 1] * v, P0[a + 2] * w + P0[b + 2] * u + P0[c + 2] * v); if (q >= 0) g[q] = 1; }
  }
  const o = new Uint8Array(g.length);
  for (let k = 1; k < VZ - 1; k++) for (let j = 1; j < VY - 1; j++) for (let i = 1; i < VX - 1; i++) { const q = (k * VY + j) * VX + i; o[q] = Math.min(255, (g[q] * 2 + g[q - 1] + g[q + 1] + g[q - VX] + g[q + VX] + g[q - VX * VY] + g[q + VX * VY]) * 44); }
  return o;
}
/** Share of the sky each vertex can see past the rest of the airframe. */
function occlusion(m: Mesh, vox: Uint8Array): Float32Array {
  const r = mulberry(3), D: number[] = [], out = new Float32Array(m.nv); for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, a = i * 2.399963 + r() * 0.2, s = Math.sqrt(1 - y * y); D.push(Math.cos(a) * s, y, Math.sin(a) * s); }
  for (let i = 0; i < m.nv; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], nx = m.nrm[i * 3], ny = m.nrm[i * 3 + 1], nz = m.nrm[i * 3 + 2]; let open = 0, w = 0;
    for (let d = 0; d < D.length; d += 3) {
      const c = D[d] * nx + D[d + 1] * ny + D[d + 2] * nz; if (c < 0.08) continue; let t = 1;
      for (let k = 0; k < 10; k++) { const s = 0.35 + k * 0.32, X = Math.floor((x + nx * 0.4 + D[d] * s) * 5 + VX / 2), Y = Math.floor((y + ny * 0.4 + D[d + 1] * s) * 5 + 8.5), Z = Math.floor((z + nz * 0.4 + D[d + 2] * s) * 5 + 50.5); if (X < 0 || Y < 0 || Z < 0 || X >= VX || Y >= VY || Z >= VZ) break; t *= 1 - (vox[(Z * VY + Y) * VX + X] / 255) * 0.5; }
      open += t * c; w += c;
    }
    out[i] = 0.22 + 0.78 * (w > 0 ? open / w : 1);
  }
  return out;
}

export class JetRaster {
  readonly rects = new Float32Array(64 * RECT);
  private n: Native; private c: number; private m: Up[]; private env: number; private envB: number; private cm: number; private rm: number; private out: number; private samples: number;

  constructor(strip: Strip | null, jet: Mesh, jetLo: Mesh, msl: Mesh, livery: Uint8ClampedArray) {
    let b: Bump;
    if (strip) { this.n = strip.n; b = strip.room; } else { b = new Bump(65536, 28 << 20); const s = b.take(STACK); this.n = native(null, s + STACK, false, (28 << 20) >> 16); }
    const { f32, i32, u8, u16 } = this.n, top = Math.max(jet.nv, jetLo.nv, msl.nv), g = (k: number) => b.take(k * 16), f = (k: number) => b.take(k * 4), set = (k: number, v: number) => { i32[(this.c >> 2) + k] = v; };
    this.c = b.take(2048);
    const vox = voxels(jet), vp = b.take(vox.length); u8.set(vox, vp); set(JS.VOX, vp);
    this.m = [jet, jetLo, msl].map((q) => {
      const pos = g(q.nv), nrm = g(q.nv), uv = f(q.nv * 2), mat = b.take(q.nv), prt = b.take(q.nv), idx = b.take(q.idx.length * 2), key = b.take(q.idx.length / 3), range = f(PARTS * 2), ao = q === msl ? null : occlusion(q, vox);
      for (let i = 0; i < q.nv; i++) { for (let k = 0; k < 3; k++) { f32[(pos >> 2) + i * 4 + k] = q.pos[i * 3 + k]; f32[(nrm >> 2) + i * 4 + k] = q.nrm[i * 3 + k]; } f32[(pos >> 2) + i * 4 + 3] = q.tag[i * 3 + 2]; f32[(nrm >> 2) + i * 4 + 3] = ao ? ao[i] : 0.9; u8[mat + i] = q.tag[i * 3]; u8[prt + i] = q.tag[i * 3 + 1]; }
      f32.set(q.uv, uv >> 2); u16.set(q.idx, idx >> 1); i32.set(q.range, range >> 2); for (let t = 0; t < q.idx.length / 3; t++) { const v = q.idx[t * 3] * 3; u8[key + t] = q.tag[v + 1] * 8 + q.tag[v]; }
      return { nv: q.nv, slot: [pos, nrm, uv, mat, prt, idx, range, key], range };
    });
    this.env = g(ENV * ENV * 2); this.envB = g(128); this.cm = g(PARTS * 4); this.rm = g(PARTS * 3); this.out = f(ATLAS);
    set(JS.CP, g(top)); set(JS.WN, g(top)); set(JS.SX, f(top)); set(JS.SY, f(top)); set(JS.IZ, f(top)); set(JS.VD, g(top)); set(JS.VS, g(top)); set(JS.ENV, this.env); set(JS.ENVB, this.envB); set(JS.CM, this.cm); set(JS.RM, this.rm); set(JS.OUT, this.out);
    this.samples = Math.min(SAMPLES, 1_000_000); set(JS.IB, f(this.samples + 16));
    const tone = b.take(4096), lin = f(256); set(JS.TONE, tone); set(JS.LIN, lin);
    for (let i = 0; i < 4096; i++) u8[tone + i] = curve(2 ** ((i >> 8) - 12) * (1 + ((i & 255) + 0.5) / 256));
    for (let i = 0; i < 256; i++) { const c = i / 255; f32[(lin >> 2) + i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    let s: Uint8Array = new Uint8Array(livery), w = 1024;
    for (let l = 0; l < 6; l++) {
      const at = b.take(w * w * 4); u8.set(s, at); set(JS.TEX + l, at); if (l === 5) break;
      const h = w >> 1, d = new Uint8Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) { const a = (y * 2 * w + x * 2) * 4 + c; d[(y * h + x) * 4 + c] = (s[a] + s[a + 4] + s[a + w * 4] + s[a + w * 4 + 4] + 2) >> 2; }
      s = d; w = h;
    }
  }

  /** Dual-paraboloid environment: sky and broken cloud above, sunlit ground or sea below. */
  setEnv(lut: Float32Array, p: Float64Array, ground: ArrayLike<number>): void {
    const e = this.n.f32, o0 = this.env >> 2, c = [0, 0, 0], h = [0, 0, 0], ex = p[P.EX], cv = Math.min(0.85, p[P.CV] * 0.7);
    if (lut.length !== SE * SA * 3) return;
    for (let s = 0; s < 2; s++) for (let j = 0; j < ENV; j++) for (let i = 0; i < ENV; i++) {
      const u = ((i + 0.5) / ENV) * 2 - 1, v = ((j + 0.5) / ENV) * 2 - 1, q = Math.min(1, u * u + v * v), y = (1 - q) / (1 + q), k = 2 / (1 + q), x = u * k, z = v * k, az = Math.atan2(x, -z) - p[P.SZ], o = o0 + (s * ENV * ENV + j * ENV + i) * 4;
      skySample(lut, az, 0.015, h);
      if (s === 0) { skySample(lut, az, Math.asin(y), c); const w = cv * Math.min(1, y * 5) * (0.5 + 0.5 * Math.sin(x * 9 + 1.3 * Math.sin(z * 7)) * Math.sin(z * 8 + x * 3)); for (let n = 0; n < 3; n++) e[o + n] = c[n] * ex * (1 - w) + (p[P.CC + n] * 0.42 + p[P.AM + n] * 0.45) * w; }
      else { const w = Math.min(1, y * 3.2), t = 0.82 + 0.3 * Math.sin(x * 11 + 2 * Math.sin(z * 5)) * Math.sin(z * 13); for (let n = 0; n < 3; n++) e[o + n] = h[n] * ex * p[P.FG + n] * (1 - w) + ground[n] * t * w; }
    }
    for (let s = 0; s < 2; s++) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) { let t = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) t += e[o0 + (s * ENV * ENV + (j * 4 + y) * ENV + i * 4 + x) * 4 + n]; e[(this.envB >> 2) + (s * 64 + j * 8 + i) * 4 + n] = t / 16; }
  }

  /** Part matrices as columns: hinge rotation, body to world and to camera. */
  private matrices(p: Float64Array, g: Float32Array, o: number): void {
    const x = g[o + J.Q], y = g[o + J.Q + 1], z = g[o + J.Q + 2], w = g[o + J.Q + 3], f = this.n.f32, cm = this.cm >> 2, rm = this.rm >> 2;
    const b = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], ang = [0, g[o + 8], g[o + 9], g[o + 10], g[o + 11], g[o + 12], g[o + 12]];
    for (let k = 0; k < PARTS; k++) {
      let m = b, tx = -g[o + J.PIV], ty = -g[o + J.PIV + 1], tz = -g[o + J.PIV + 2]; const h = k >= 1 && k <= 6 ? HINGE[k] : null;
      if (h && Math.abs(ang[k]) > 0.002) {
        const c = Math.cos(ang[k]), s = Math.sin(ang[k]), t = 1 - c, l = 1 / Math.hypot(h[3], h[4], h[5]), a = h[3] * l, d = h[4] * l, e = h[5] * l, r = [t * a * a + c, t * a * d - s * e, t * a * e + s * d, t * a * d + s * e, t * d * d + c, t * d * e - s * a, t * a * e - s * d, t * d * e + s * a, t * e * e + c];
        tx += h[0] - (r[0] * h[0] + r[1] * h[1] + r[2] * h[2]); ty += h[1] - (r[3] * h[0] + r[4] * h[1] + r[5] * h[2]); tz += h[2] - (r[6] * h[0] + r[7] * h[1] + r[8] * h[2]);
        m = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = b[i * 3] * r[j] + b[i * 3 + 1] * r[3 + j] + b[i * 3 + 2] * r[6 + j];
      }
      const X = b[0] * tx + b[1] * ty + b[2] * tz + g[o + 1], Y = b[3] * tx + b[4] * ty + b[5] * tz + g[o + 2], Z = b[6] * tx + b[7] * ty + b[8] * tz + g[o + 3];
      for (let i = 0; i < 3; i++) {
        const a = p[3 + i * 3], d = p[4 + i * 3], e = p[5 + i * 3];
        for (let j = 0; j < 3; j++) { f[cm + (k * 4 + j) * 4 + i] = a * m[j] + d * m[3 + j] + e * m[6 + j]; f[rm + (k * 3 + j) * 4 + i] = m[i * 3 + j]; }
        f[cm + (k * 4 + 3) * 4 + i] = a * X + d * Y + e * Z;
      }
    }
    // the sun in body axes, for self-shadowing
    const s = (this.c >> 2) + 128 + F.JSUN, X = p[P.LD], Y = p[P.LD + 1], Z = p[P.LD + 2]; f[s] = b[0] * X + b[3] * Y + b[6] * Z; f[s + 1] = b[1] * X + b[4] * Y + b[7] * Z; f[s + 2] = b[2] * X + b[5] * Y + b[8] * Z;
  }

  /**
   * Draws this worker's share of the jobs for a VW x VH viewport into a packed
   * atlas and returns how many rectangles it wrote. Large aircraft are cut into
   * vertical slices [a0, a1) of their width, small ones go to one worker each.
   */
  draw(p: Float64Array, VW: number, VH: number, foc: number, jobs: Float32Array, n: number, atlas: Int32Array, AW: number, AH: number, me: number, of: number, a0 = me / of, a1 = (me + 1) / of): number {
    const { f32, i32, ex } = this.n, c = this.c, w4 = c >> 2, fo = w4 + 128; let ax = 0, ay = 0, shelf = 0, cnt = 0;
    for (let i = 0; i < P.LI; i++) f32[fo + i] = p[i];
    f32[fo + F.JFOC] = foc; f32[fo + F.JCX] = VW * 0.5; f32[fo + F.JCY] = VH * 0.5;
    for (let q = 0; q < n && cnt < 64; q++) {
      const o = q * JOB, kind = jobs[o], m = this.m[kind === 2 ? 2 : kind === 1 ? 1 : 0], z = jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11], big = z < (kind === 2 ? 6 : 12) || (20 * foc) / Math.max(1, z) > 70;
      if (!big && q % of !== me) continue;
      this.matrices(p, jobs, o); for (let k = 0; k < JOB; k++) f32[fo + F.JB + k] = jobs[o + k];
      const S0 = [JS.POS, JS.NRM, JS.UV, JS.MAT, JS.PRT, JS.IDX, JS.RANGE, JS.KEY]; for (let k = 0; k < 8; k++) i32[w4 + S0[k]] = m.slot[k];
      const hide = jobs[o + J.HIDE], B = fo + F.JBOX; ex.jetxf(c, m.nv, hide, kind === 0 && z < 160 ? 1 : 0);
      let x0 = f32[B], x1 = f32[B + 2]; if (x1 < x0) continue;
      x0 = Math.max(0, x0); x1 = Math.min(VW, x1); const lo = big ? x0 + (x1 - x0) * a0 : x0, hi = big ? x0 + (x1 - x0) * a1 : x1;
      const X0 = big && me > 0 ? Math.floor(lo) : Math.max(0, Math.floor(lo) - 1), X1 = big && me < of - 1 ? Math.floor(hi) : Math.min(VW, Math.ceil(hi) + 2), Y0 = Math.max(0, Math.floor(f32[B + 1]) - 1), Y1 = Math.min(VH, Math.ceil(f32[B + 3]) + 2), w = X1 - X0, h = Y1 - Y0;
      if (w <= 0 || h <= 0) continue;
      if (ax + w > AW) { ax = 0; ay += shelf; shelf = 0; }
      if (w > AW || ay + h > AH) continue;
      const S = w * h * 4 > this.samples ? 1 : 2; if (w * h * S * S > this.samples) continue;
      ex.jetfill(c, hide, X0, Y0, w, h, S); ex.jetlight(c, m.nv, X0 - 130, X1 + 130); ex.jetshade(c, VW, VH, X0, Y0, w, h, S, AW, ax, ay);
      for (let y = 0, a = this.out >> 2; y < h; y++) { const r = (ay + y) * AW + ax; atlas.set(i32.subarray(a + r, a + r + w), r); }
      const t = cnt++ * RECT, R = this.rects; R[t] = jobs[o + J.TAG]; R[t + 1] = ax; R[t + 2] = ay; R[t + 3] = w; R[t + 4] = h; R[t + 5] = X0; R[t + 6] = Y0; R[t + 7] = f32[B + 4];
      ax += w; if (h > shelf) shelf = h;
    }
    return cnt;
  }
}
export { PART };
