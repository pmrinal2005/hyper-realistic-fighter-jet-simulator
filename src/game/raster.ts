// Aircraft, missiles and wreckage: mesh upload, articulation and drawing into
// one image each. The heavy lifting is in the jet* functions of native/patrol.c.
import { SA, SE, skySample } from "./atmosphere";
import { film } from "./cpuCore";
import { P } from "./env";
import { buildJet, buildMissile, HINGE, PART, PARTS, type Mesh } from "./jetMesh";
import { mulberry } from "./math";
import { Bump, CTX, F, FO, JS, native, STACK, toneTable, type Native } from "./native";

/** Floats per draw job. */
export const JOB = 48;
/** Job field offsets. kind: 0 jet, 1 distant jet, 2 missile, 3 wreck part of the jet mesh. */
export const J = { KIND: 0, POS: 1, Q: 4, SURF: 8, NOZ: 13, AB: 14, HIDE: 15, ACC: 16, DMG: 19, SUN: 20, FT: 21, FA: 24, PIV: 27, GLOW: 30, TAG: 33, TYPE: 34, TEX: 35, CAN: 36, RO: 39, BURN: 40, F0: 43, SWEEP: 44, CANARD: 45, NX: 46, NY: 47 } as const;
/** Output rectangle: tag, width, height, screen x, y, depth. */
export const RECT = 6;
/** Paint slots: the first BIG are full size (own aircraft and hangar), the rest half size. */
export const BIG = 2, SLOTS = 14;
const ENV = 32, VX = 72, VY = 28, VZ = 100, SAMPLES = 2_400_000, AREA = 1_000_000, MEM = 72 << 20,
  /** Pixels drawn past the screen edge, so a cropped aircraft can still move a little. */
  MG = 72;

interface Up { nv: number; slot: number[]; vox: number }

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
  images: ImageData[] = [];
  private n: Native; private b: Bump; private c: number; private m = new Map<number, Up>(); private env: number; private envB: number; private cm: number; private rm: number; private out: number; private tex: number[][] = []; private lod0: number[] = [];

  constructor(plain = false) {
    const b = (this.b = new Bump(65536, MEM)), s = b.take(STACK); this.n = native(null, s + STACK, plain, MEM >> 16);
    const { f32 } = this.n, top = 9000, g = (k: number) => b.take(k * 16), f = (k: number) => b.take(k * 4); this.c = b.take(CTX);
    this.env = g(ENV * ENV * 2); this.envB = g(128); this.cm = g(PARTS * 4); this.rm = g(PARTS * 3); this.out = f(AREA);
    for (const [k, v] of [[JS.CP, g(top)], [JS.WN, g(top)], [JS.SX, f(top)], [JS.SY, f(top)], [JS.IZ, f(top)], [JS.VD, g(top)], [JS.VS, g(top)], [JS.ENV, this.env], [JS.ENVB, this.envB], [JS.CM, this.cm], [JS.RM, this.rm], [JS.OUT, this.out], [JS.IB, f(SAMPLES + 16)]]) this.set(k, v);
    const tone = b.take(8192), lin = f(256); this.set(JS.TONE, tone); this.set(JS.LIN, lin); toneTable(this.n, tone, film);
    for (let i = 0; i < 256; i++) { const c = i / 255; f32[(lin >> 2) + i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    // paint slots with their mips; everybody starts out in plain grey
    for (let q = 0; q < SLOTS; q++) { const at: number[] = []; for (let l = q < BIG ? 0 : 1; l < 6; l++) at.push(b.take((1024 >> l) ** 2 * 4)); this.lod0.push(q < BIG ? 0 : 1); this.tex.push(at); this.n.u8.fill(110, at[0], at[at.length - 1] + 32 * 32 * 4); for (let k = at[0] + 3; k < at[at.length - 1] + 4096; k += 4) this.n.u8[k] = 255; }
  }
  private set(k: number, v: number): void { this.n.i32[(this.c >> 2) + k] = v; }

  /** Uploads a 1024 x 1024 paint job into a slot and builds its mips. */
  texture(slot: number, px: Uint8ClampedArray): void {
    let s: Uint8Array = new Uint8Array(px.buffer as ArrayBuffer, px.byteOffset, px.byteLength), w = 1024; const at = this.tex[slot], l0 = this.lod0[slot];
    for (let l = 0; l < 6; l++) {
      if (l >= l0) this.n.u8.set(s, at[l - l0]); if (l === 5) break;
      const h = w >> 1, d = new Uint8Array(h * h * 4); for (let y = 0, o = 0; y < h; y++) for (let x = 0, a = y * 2 * w * 4; x < h; x++, a += 8) for (let c = 0; c < 4; c++, o++) d[o] = (s[a + c] + s[a + 4 + c] + s[a + w * 4 + c] + s[a + w * 4 + 4 + c] + 2) >> 2;
      s = d; w = h;
    }
  }
  /** Builds and uploads an airframe the first time it is seen. kind 2 is the missile. */
  private model(kind: number, type: number): Up {
    const id = kind === 2 ? 99 : type * 2 + (kind === 1 ? 1 : 0), had = this.m.get(id); if (had) return had;
    const { f32, i32, u8, u16 } = this.n, b = this.b, q = kind === 2 ? buildMissile() : buildJet(type, kind === 1 ? 1 : 0), vox = kind === 2 ? null : voxels(q), g = (k: number) => b.take(k * 16), f = (k: number) => b.take(k * 4);
    const pos = g(q.nv), nrm = g(q.nv), uv = f(q.nv * 2), mat = b.take(q.nv), prt = b.take(q.nv), idx = b.take(q.idx.length * 2), key = b.take(q.idx.length / 3), range = f(PARTS * 2), ao = vox ? occlusion(q, vox) : null, vp = vox ? b.take(vox.length) : 0; if (vox) u8.set(vox, vp);
    for (let i = 0; i < q.nv; i++) { for (let k = 0; k < 3; k++) { f32[(pos >> 2) + i * 4 + k] = q.pos[i * 3 + k]; f32[(nrm >> 2) + i * 4 + k] = q.nrm[i * 3 + k]; } f32[(pos >> 2) + i * 4 + 3] = q.tag[i * 3 + 2]; f32[(nrm >> 2) + i * 4 + 3] = ao ? ao[i] : 0.9; u8[mat + i] = q.tag[i * 3]; u8[prt + i] = q.tag[i * 3 + 1]; }
    f32.set(q.uv, uv >> 2); u16.set(q.idx, idx >> 1); i32.set(q.range, range >> 2); for (let t = 0; t < q.idx.length / 3; t++) { const v = q.idx[t * 3] * 3; u8[key + t] = q.tag[v + 1] * 8 + q.tag[v]; }
    const up = { nv: q.nv, slot: [pos, nrm, uv, mat, prt, idx, range, key], vox: vp }; this.m.set(id, up); return up;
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

  /** Part matrices as columns: hinge rotation, wing sweep, body to world and to camera. */
  private matrices(p: Float64Array, g: Float32Array, o: number): void {
    const x = g[o + J.Q], y = g[o + J.Q + 1], z = g[o + J.Q + 2], w = g[o + J.Q + 3], f = this.n.f32, cm = this.cm >> 2, rm = this.rm >> 2, hinge = HINGE[g[o + J.TYPE]] ?? HINGE[0], sweep = g[o + J.SWEEP], S = J.SURF;
    const b = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], ang = [0, g[o + S], g[o + S + 1], g[o + S + 2], g[o + S + 3], g[o + S + 4], g[o + S + 4]];
    if (g[o + J.CANARD] !== 0) ang[1] = ang[2] = g[o + J.CANARD];
    /** Appends a rotation by `a` about the axis h: r becomes r * R, with the matching offset. */
    const turn = (m: number[], t: number[], h: number[], a: number): [number[], number[]] => {
      const c = Math.cos(a), s = Math.sin(a), k = 1 - c, l = 1 / Math.hypot(h[3], h[4], h[5]), u = h[3] * l, v = h[4] * l, e = h[5] * l, r = [k * u * u + c, k * u * v - s * e, k * u * e + s * v, k * u * v + s * e, k * v * v + c, k * v * e - s * u, k * u * e - s * v, k * v * e + s * u, k * e * e + c];
      const q = [h[0] - (r[0] * h[0] + r[1] * h[1] + r[2] * h[2]), h[1] - (r[3] * h[0] + r[4] * h[1] + r[5] * h[2]), h[2] - (r[6] * h[0] + r[7] * h[1] + r[8] * h[2])], n = new Array<number>(9);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j];
      return [n, [t[0] + m[0] * q[0] + m[1] * q[1] + m[2] * q[2], t[1] + m[3] * q[0] + m[4] * q[1] + m[5] * q[2], t[2] + m[6] * q[0] + m[7] * q[1] + m[8] * q[2]]];
    };
    const v0 = [-g[o + J.PIV], -g[o + J.PIV + 1], -g[o + J.PIV + 2]], t0 = [b[0] * v0[0] + b[1] * v0[1] + b[2] * v0[2] + g[o + 1], b[3] * v0[0] + b[4] * v0[1] + b[5] * v0[2] + g[o + 2], b[6] * v0[0] + b[7] * v0[1] + b[8] * v0[2] + g[o + 3]];
    for (let k = 0; k < PARTS; k++) {
      let m = b, t = t0; const side = k === PART.WING_L || k === PART.FLAP_L ? 1 : k === PART.WING_R || k === PART.FLAP_R ? -1 : 0, h = k >= 1 && k <= 6 ? hinge[k] : null;
      if (side && sweep !== 0 && hinge[PART.WING_L]) [m, t] = turn(m, t, hinge[side > 0 ? PART.WING_L : PART.WING_R], sweep * side);
      if (h && Math.abs(ang[k]) > 0.002) [m, t] = turn(m, t, h, ang[k]);
      for (let i = 0; i < 3; i++) {
        const a = p[3 + i * 3], d = p[4 + i * 3], e = p[5 + i * 3];
        for (let j = 0; j < 3; j++) { f[cm + (k * 4 + j) * 4 + i] = a * m[j] + d * m[3 + j] + e * m[6 + j]; f[rm + (k * 3 + j) * 4 + i] = m[i * 3 + j]; }
        f[cm + (k * 4 + 3) * 4 + i] = a * t[0] + d * t[1] + e * t[2];
      }
    }
    // the sun in body axes, for self-shadowing
    const s = (this.c >> 2) + FO + F.JSUN, X = p[P.LD], Y = p[P.LD + 1], Z = p[P.LD + 2]; f[s] = b[0] * X + b[3] * Y + b[6] * Z; f[s + 1] = b[1] * X + b[4] * Y + b[7] * Z; f[s + 2] = b[2] * X + b[5] * Y + b[8] * Z;
  }

  /** Draws the jobs as seen in a VW x VH viewport, one image each, and returns how many are visible. */
  draw(p: Float64Array, VW: number, VH: number, foc: number, jobs: Float32Array, n: number): number {
    const { f32, i32, ex } = this.n, c = this.c, w4 = c >> 2, fo = w4 + FO; let cnt = 0; this.images = [];
    for (let i = 0; i < P.LI; i++) f32[fo + i] = p[i];
    f32[fo + F.JFOC] = foc; f32[fo + F.JCX] = VW * 0.5; f32[fo + F.JCY] = VH * 0.5;
    for (let q = 0; q < n && cnt < 64; q++) {
      const o = q * JOB, kind = jobs[o], m = this.model(kind === 3 ? 0 : kind, jobs[o + J.TYPE]), z = jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11], slot = clampSlot(jobs[o + J.TEX]), at = this.tex[slot], l0 = this.lod0[slot];
      this.matrices(p, jobs, o); for (let k = 0; k < JOB; k++) f32[fo + F.JB + k] = jobs[o + k];
      const S0 = [JS.POS, JS.NRM, JS.UV, JS.MAT, JS.PRT, JS.IDX, JS.RANGE, JS.KEY]; for (let k = 0; k < 8; k++) i32[w4 + S0[k]] = m.slot[k]; i32[w4 + JS.VOX] = m.vox;
      for (let l = 0; l < 6; l++) i32[w4 + JS.TEX + l] = at[Math.max(0, l - l0)]; f32[fo + F.JLOD] = l0;
      const hide = jobs[o + J.HIDE], B = fo + F.JBOX; ex.jetxf(c, m.nv, hide, kind === 0 && z < 160 ? 1 : 0);
      let x0 = f32[B], x1 = f32[B + 2]; if (x1 < x0) continue; x0 = Math.max(-MG, x0); x1 = Math.min(VW + MG, x1);
      const X0 = Math.max(-MG, Math.floor(x0) - 1), X1 = Math.min(VW + MG, Math.ceil(x1) + 2), Y0 = Math.max(-MG, Math.floor(f32[B + 1]) - 1), Y1 = Math.min(VH + MG, Math.ceil(f32[B + 3]) + 2), w = X1 - X0, h = Y1 - Y0; if (w <= 0 || h <= 0 || w * h > AREA) continue;
      const S = w * h * 4 > SAMPLES ? 1 : 2;
      ex.jetfill(c, hide, X0, Y0, w, h, S); ex.jetlight(c, m.nv, X0 - 130, X1 + 130); ex.jetshade(c, VW, VH, X0, Y0, w, h, S, w, 0, 0);
      const im = new ImageData(w, h); im.data.set(this.n.u8.subarray(this.out, this.out + w * h * 4)); this.images.push(im);
      const t = cnt++ * RECT, R = this.rects; R[t] = jobs[o + J.TAG]; R[t + 1] = w; R[t + 2] = h; R[t + 3] = X0; R[t + 4] = Y0; R[t + 5] = f32[B + 4];
    }
    return cnt;
  }
}
const clampSlot = (s: number): number => (s >= 0 && s < SLOTS ? s | 0 : 0);
