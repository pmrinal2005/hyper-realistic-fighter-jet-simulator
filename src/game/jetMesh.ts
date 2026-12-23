// Six procedural airframes. Body frame: forward -z, right +x, up +y, metres.
// Every jet is lofted from station tables and trapezoidal surfaces; the same
// tables drive the hinges, the paint and the damage model.
import { JETS } from "./hangar";
import { clamp, smooth } from "./math";

/** Articulated / detachable parts. */
export const PART = { BODY: 0, STAB_L: 1, STAB_R: 2, FLAP_L: 3, FLAP_R: 4, RUD_L: 5, RUD_R: 6, NOZZLE: 7, WING_L: 8, WING_R: 9, FIN_L: 10, FIN_R: 11, CANOPY: 12, MSL: 13 } as const;
export const PARTS = 21; // 13..20 are rail missiles
/** Materials. */
export const MAT = { SKIN: 0, RADOME: 1, GLASS: 2, METAL: 3, INTAKE: 4, GLOW: 5, WHITE: 6 } as const;

export interface Mesh {
  pos: Float32Array;
  nrm: Float32Array;
  uv: Float32Array;
  /** x = material, y = part, z = nozzle weight */
  tag: Float32Array;
  idx: Uint16Array;
  /** Which smooth surface each vertex belongs to: pixels only share lighting inside one of them. */
  pid: Uint16Array;
  nv: number;
  /** Index range [start, count] of every part. */
  range: Int32Array;
}

/** A lifting surface: root and tip as [x, leading z, trailing z, y], relative thickness, hinge chord, span of the moving part. */
export interface Foil { r: number[]; t: number[]; k: number; c: number; f: [number, number] | null }
/** An upright fin; z is where its strip of the paint atlas starts. */
export interface Fin { x: number; y: number; cant: number; h: number; r: [number, number]; t: [number, number]; k: number; c: number; f: [number, number]; z: number; single?: boolean }
export interface Geo {
  /** Fuselage stations: z, half width, top, bottom, chine height, x exponent, y exponent. */
  body: number[][]; wing: Foil; stab: Foil; fin: Fin | null; canard?: boolean; glove?: Foil;
  /** Canopy: start, length, half width, height. */
  glass: [number, number, number, number]; radome: number;
}

export const GEO: Geo[] = [
  { // F-22X: chined nose, trapezoidal wing, canted tails
    body: [[-9.4, 0.015, -0.06, -0.09, -0.075, 1.2, 1.1], [-8.8, 0.27, 0.1, -0.25, -0.08, 1.18, 1.1], [-7.6, 0.64, 0.38, -0.47, -0.07, 1.12, 1.05], [-6.2, 0.95, 0.63, -0.63, -0.04, 1.02, 0.95], [-4.8, 1.14, 0.82, -0.73, 0, 0.92, 0.85], [-3.4, 1.62, 0.93, -0.78, 0.04, 0.74, 0.7], [-1.8, 2.05, 0.98, -0.82, 0.06, 0.62, 0.62], [0.6, 2.2, 0.95, -0.82, 0.06, 0.57, 0.58], [3, 2.15, 0.85, -0.76, 0.06, 0.57, 0.6], [5.4, 1.95, 0.7, -0.64, 0.05, 0.57, 0.62], [7, 1.75, 0.54, -0.48, 0.04, 0.58, 0.66], [7.6, 1.62, 0.45, -0.4, 0.03, 0.6, 0.7]],
    wing: { r: [1.7, -1.95, 5.4, 0.07], t: [6.75, 2.62, 3.86, -0.03], k: 0.03, c: 0.79, f: [0.08, 0.93] }, stab: { r: [1.45, 5.35, 8.5, 0.06], t: [4.5, 7.75, 9.1, 0], k: 0.022, c: 1, f: null },
    fin: { x: 1.66, y: 0.48, cant: 0.49, h: 2.65, r: [3.1, 7], t: [5, 6.95], k: 0.036, c: 0.72, f: [0.04, 0.88], z: 2.8 }, glass: [-7, 3.9, 0.56, 0.62], radome: -7.75,
  },
  { // SU-57X: wide blended lifting body, LEVCONs, separated nacelles, stinger
    body: [[-9.9, 0.015, -0.1, -0.13, -0.115, 0.95, 1.05], [-9.2, 0.23, 0.07, -0.3, -0.11, 0.95, 1.08], [-7.9, 0.54, 0.38, -0.5, -0.1, 0.93, 1.05], [-6.3, 0.82, 0.66, -0.64, -0.07, 0.9, 1], [-4.7, 1.04, 0.84, -0.66, -0.02, 0.9, 0.98], [-3, 1.72, 0.86, -0.48, 0.06, 1.05, 1], [-1.2, 2.5, 0.8, -0.4, 0.1, 1, 0.95], [1.2, 2.75, 0.72, -0.34, 0.1, 0.92, 0.9], [3.6, 2.7, 0.62, -0.3, 0.1, 0.85, 0.9], [5.8, 2.45, 0.5, -0.24, 0.09, 0.8, 0.9], [7.2, 1.9, 0.36, -0.14, 0.08, 0.85, 0.9], [8.1, 0.5, 0.2, -0.02, 0.07, 0.95, 0.95], [9.1, 0.08, 0.12, 0.04, 0.08, 1, 1]],
    wing: { r: [2.3, -2, 5.35, 0.1], t: [6.9, 3.2, 4.6, 0], k: 0.03, c: 0.79, f: [0.1, 0.92] }, stab: { r: [2.15, 5.7, 8.5, 0.08], t: [4.9, 7.85, 9.1, 0.02], k: 0.022, c: 1, f: null },
    fin: { x: 2.2, y: 0.34, cant: 0.45, h: 2.4, r: [4.1, 7.2], t: [5.9, 7.35], k: 0.04, c: 0.7, f: [0.05, 0.9], z: 3.2 }, glass: [-7.35, 4.1, 0.54, 0.64], radome: -8.3,
  },
  { // F-14X: slim two-seat pod, deck between box nacelles, swing wings
    body: [[-9.7, 0.015, -0.08, -0.11, -0.095, 1, 1.05], [-8.9, 0.3, 0.14, -0.34, -0.1, 1, 1.03], [-7.6, 0.6, 0.44, -0.58, -0.1, 0.98, 1], [-6, 0.78, 0.68, -0.7, -0.08, 0.95, 1], [-4.2, 0.86, 0.84, -0.72, -0.04, 0.9, 0.98], [-2.2, 0.92, 0.86, -0.6, 0, 0.85, 0.95], [0, 1.02, 0.74, -0.38, 0.04, 0.85, 0.95], [2.4, 1.1, 0.58, -0.22, 0.06, 0.8, 0.95], [5, 1.1, 0.42, -0.14, 0.06, 0.8, 0.95], [7.2, 0.95, 0.28, -0.05, 0.07, 0.8, 0.95], [8.6, 0.6, 0.14, 0.02, 0.07, 0.9, 1]],
    wing: { r: [2.35, -0.75, 2.6, 0.08], t: [8.9, 1.75, 2.9, 0.04], k: 0.034, c: 0.78, f: [0.14, 0.94] }, stab: { r: [2.1, 6, 8.8, 0.04], t: [4.9, 8.1, 9.15, 0], k: 0.024, c: 1, f: null }, glove: { r: [0.8, -5, 5.2, 0.12], t: [2.95, -1.3, 3.3, 0.09], k: 0.04, c: 1, f: null },
    fin: { x: 1.95, y: 0.2, cant: 0.09, h: 2.75, r: [4.3, 7.5], t: [6.3, 7.6], k: 0.036, c: 0.72, f: [0.06, 0.9], z: 3.6 }, glass: [-7.6, 4.9, 0.5, 0.6], radome: -8.45,
  },
  { // YF-23X: long chined nose, diamond wing, V-tail, dorsal troughs
    body: [[-10, 0.015, -0.02, -0.05, -0.035, 1.4, 1.2], [-9.2, 0.33, 0.13, -0.2, -0.03, 1.38, 1.18], [-7.8, 0.74, 0.42, -0.42, -0.02, 1.3, 1.1], [-6, 1.02, 0.76, -0.58, 0, 1.15, 1.02], [-4.2, 1.22, 0.88, -0.62, 0.02, 1.08, 1], [-2.2, 1.62, 0.82, -0.6, 0.04, 1.1, 1], [0, 2.1, 0.74, -0.6, 0.05, 1, 0.92], [2.4, 2.3, 0.66, -0.56, 0.06, 0.95, 0.88], [4.8, 2.3, 0.54, -0.46, 0.06, 0.9, 0.86], [6.8, 2.2, 0.36, -0.28, 0.05, 0.86, 0.86], [8.3, 1.75, 0.12, -0.08, 0.03, 0.86, 0.9]],
    wing: { r: [1.9, -2.3, 6.5, 0.06], t: [6.6, 1.75, 2.65, 0], k: 0.028, c: 0.82, f: [0.1, 0.9] }, stab: { r: [1.95, 5.1, 8.35, 0.2], t: [4.35, 7.3, 8.25, 2.1], k: 0.034, c: 1, f: null },
    fin: null, glass: [-7.75, 4, 0.56, 0.6], radome: -8.1,
  },
  { // EF-20X: close-coupled canards, cropped delta, one tall fin
    body: [[-8.6, 0.015, 0, -0.03, -0.015, 1, 1.05], [-7.9, 0.25, 0.17, -0.24, -0.02, 1, 1.04], [-6.6, 0.52, 0.44, -0.46, -0.02, 0.98, 1.02], [-5.2, 0.7, 0.68, -0.6, 0, 0.95, 1], [-3.8, 0.8, 0.84, -0.7, 0, 0.9, 0.96], [-2, 0.92, 0.9, -0.84, 0, 0.82, 0.9], [0, 1.04, 0.9, -0.88, 0, 0.74, 0.85], [2.4, 1.1, 0.82, -0.82, 0, 0.7, 0.82], [4.8, 1.06, 0.7, -0.7, 0, 0.68, 0.8], [6.6, 0.94, 0.56, -0.56, 0, 0.68, 0.8], [7.2, 0.86, 0.48, -0.48, 0, 0.7, 0.82]],
    wing: { r: [0.9, -2.9, 5.85, 0], t: [5.75, 3.7, 5.3, 0], k: 0.026, c: 0.84, f: [0.06, 0.94] }, stab: { r: [0.6, -6.3, -4.95, 0.3], t: [2.3, -5.1, -4.6, 0.22], k: 0.03, c: 1, f: null }, canard: true,
    fin: { x: 0, y: 0.7, cant: 0, h: 2.95, r: [1.9, 6.4], t: [5, 6.75], k: 0.034, c: 0.72, f: [0.08, 0.86], z: 1.85, single: true }, glass: [-6.55, 3.7, 0.48, 0.62], radome: -7.3,
  },
  { // FA-35X: deep twin-intake body, thick wing, pylons, cannon fairing
    body: [[-8.9, 0.02, -0.04, -0.1, -0.07, 1.1, 1.05], [-8.2, 0.37, 0.17, -0.33, -0.08, 1.1, 1.06], [-7, 0.76, 0.48, -0.62, -0.08, 1.05, 1.02], [-5.6, 1.04, 0.82, -0.86, -0.06, 0.95, 0.94], [-4.2, 1.32, 1.02, -1, -0.02, 0.8, 0.84], [-2.6, 1.88, 1.08, -1.08, 0.02, 0.64, 0.7], [-0.6, 2.2, 1.06, -1.12, 0.04, 0.56, 0.62], [1.8, 2.25, 1, -1.08, 0.04, 0.54, 0.6], [4, 2.1, 0.88, -0.96, 0.04, 0.56, 0.62], [6, 1.8, 0.7, -0.74, 0.03, 0.58, 0.66], [7.2, 1.5, 0.54, -0.52, 0.02, 0.62, 0.7]],
    wing: { r: [1.8, -1.75, 4.35, 0.06], t: [6.2, 1.65, 3.4, 0], k: 0.044, c: 0.78, f: [0.08, 0.93] }, stab: { r: [1.4, 4.9, 8, 0.04], t: [4.1, 6.9, 8.45, 0], k: 0.03, c: 1, f: null },
    fin: { x: 1.6, y: 0.55, cant: 0.42, h: 2.4, r: [2.9, 6.3], t: [4.9, 6.5], k: 0.042, c: 0.72, f: [0.05, 0.88], z: 2.6 }, glass: [-6.55, 3.7, 0.58, 0.66], radome: -7.1,
  },
];

const PX = 36.571 / 1024; // atlas units per metre
/** Distance from the centre line in the atlas: the long swing wing is folded in so it fits. */
export const atlasX = (type: number, x: number): number => (type === 2 && x > 2.5 ? 2.5 + (x - 2.5) * 0.7 : x);
/** Swing-wing pivot. */
export const PIVOT_X = 2.75, PIVOT_Z = 0.95;

export const onFoil = (w: Foil, s: number, c: number): [number, number, number] => { const le = w.r[1] + (w.t[1] - w.r[1]) * s, te = w.r[2] + (w.t[2] - w.r[2]) * s; return [w.r[0] + (w.t[0] - w.r[0]) * s, w.r[3] + (w.t[3] - w.r[3]) * s, le + (te - le) * c]; };
const onFin = (f: Fin, s: number, c: number): [number, number, number] => { const le = f.r[0] + (f.t[0] - f.r[0]) * s, te = f.r[1] + (f.t[1] - f.r[1]) * s; return [f.x + f.h * s * Math.sin(f.cant), f.y + f.h * s * Math.cos(f.cant), le + (te - le) * c]; };

/** Hinge pivot and axis of each moving part, by airframe: px,py,pz, ax,ay,az. */
export const HINGE: Record<number, number[]>[] = GEO.map((g, type) => {
  const h: Record<number, number[]> = {}, w = g.wing, f = w.f!, a = onFoil(w, f[0], w.c), b = onFoil(w, f[1], w.c), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s = onFoil(g.stab, 0, 0.5), t = onFoil(g.stab, 1, 0.5);
  h[PART.FLAP_R] = [...a, ...d]; h[PART.FLAP_L] = [-a[0], a[1], a[2], d[0], -d[1], -d[2]];
  h[PART.STAB_R] = [...s, t[0] - s[0], t[1] - s[1], 0]; h[PART.STAB_L] = [-s[0], s[1], s[2], t[0] - s[0], s[1] - t[1], 0];
  if (g.fin) { const p = onFin(g.fin, g.fin.f[0], g.fin.c), q = onFin(g.fin, g.fin.f[1], g.fin.c), e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; h[PART.RUD_R] = [...p, ...e]; h[PART.RUD_L] = [-p[0], p[1], p[2], -e[0], e[1], e[2]]; }
  if (type === 2) { h[PART.WING_R] = [PIVOT_X, 0, PIVOT_Z, 0, 1, 0]; h[PART.WING_L] = [-PIVOT_X, 0, PIVOT_Z, 0, 1, 0]; }
  if (type < 2) h[PART.NOZZLE] = [0, JETS[type].noz[1], 7, 1, 0, 0]; // thrust vectoring
  return h;
});
/** Middle of a part, for wreckage that tumbles about itself. */
export function pivotOf(type: number, part: number): number[] {
  const g = GEO[type], m = (p: number[], s: number) => [p[0] * s, p[1], p[2]];
  switch (part) {
    case PART.WING_L: case PART.WING_R: return m(onFoil(g.wing, 0.4, 0.5), part === PART.WING_L ? -1 : 1);
    case PART.FLAP_L: case PART.FLAP_R: return m(onFoil(g.wing, 0.45, 0.9), part === PART.FLAP_L ? -1 : 1);
    case PART.STAB_L: case PART.STAB_R: return m(onFoil(g.stab, 0.4, 0.5), part === PART.STAB_L ? -1 : 1);
    case PART.FIN_L: case PART.FIN_R: return g.fin ? m(onFin(g.fin, 0.45, 0.5), part === PART.FIN_L ? -1 : 1) : [0, 1, 6];
    case PART.CANOPY: return [0, 1, g.glass[0] + g.glass[1] / 2];
    default: return [0, 0, 7.4];
  }
}

type V3 = [number, number, number];
type Uv = 9 | ((q: V3, m: number) => [number, number]);
const UP = (): V3 => [0, 1, 0], DN = (): V3 => [0, -1, 0], AFT = (): V3 => [0, 0, 1], FWD = (): V3 => [0, 0, -1];

class Builder {
  p: number[] = []; n: number[] = []; u: number[] = []; t: number[] = []; s: number[] = []; tris: number[][] = []; private pid = 0;
  constructor() { for (let i = 0; i < PARTS; i++) this.tris.push([]); }

  /** Adds a parametric patch with smooth normals. hint = outward direction; mirror = part of the reflected copy, or -1 for none. */
  patch(nu: number, nv: number, f: (u: number, v: number) => V3, hint: (p: V3) => V3, mat: number, part: number, uv: Uv, mirror = -1, wt?: (u: number) => number): void {
    const P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const N = P.map(() => [0, 0, 0] as V3), T: number[] = []; let s = 0;
    const face = (a: number, b: number, c: number) => {
      const A = P[a], B = P[b], C = P[c], x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = C[0] - A[0], y2 = C[1] - A[1], z2 = C[2] - A[2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      if (nx * nx + ny * ny + nz * nz < 1e-14) return;
      const h = hint(A); s += nx * h[0] + ny * h[1] + nz * h[2];
      for (const k of [a, b, c]) { N[k][0] += nx; N[k][1] += ny; N[k][2] += nz; }
      T.push(a, b, c);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; face(a, b, c); face(b, d, c); }
    const sg = s < 0 ? -1 : 1;
    for (const m of mirror >= 0 ? [1, -1] : [1]) {
      const o = this.p.length / 3, pt = m < 0 ? mirror : part, id = this.pid++;
      for (let k = 0; k < P.length; k++) {
        const q = P[k], n = N[k], l = sg / (Math.hypot(n[0], n[1], n[2]) || 1);
        this.p.push(q[0] * m, q[1], q[2]); this.n.push(n[0] * l * m, n[1] * l, n[2] * l);
        const [U, V] = uv === 9 ? [0.9, 0.86] : uv(q, m); this.u.push(U, V); this.t.push(mat, pt, wt ? wt((k % (nu + 1)) / nu) : 0); this.s.push(id);
      }
      const L = this.tris[pt];
      for (let k = 0; k < T.length; k += 3) if (sg * m > 0) L.push(o + T[k], o + T[k + 1], o + T[k + 2]); else L.push(o + T[k], o + T[k + 2], o + T[k + 1]);
    }
  }
  done(): Mesh {
    const range = new Int32Array(PARTS * 2), idx: number[] = [];
    for (let i = 0; i < PARTS; i++) { range[i * 2] = idx.length; range[i * 2 + 1] = this.tris[i].length; for (const k of this.tris[i]) idx.push(k); }
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), uv: new Float32Array(this.u), tag: new Float32Array(this.t), idx: new Uint16Array(idx), pid: new Uint16Array(this.s), nv: this.p.length / 3, range };
  }
}

/** Smooth interpolation through station rows [z, ...values]. */
export function station(T: number[][], z: number, out: number[]): void {
  let i = 0; while (i < T.length - 2 && z > T[i + 1][0]) i++;
  const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], h = c[0] - b[0], t = clamp((z - b[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < b.length; k++) { const m0 = ((c[k] - a[k]) / Math.max(0.1, c[0] - a[0])) * h, m1 = ((d[k] - b[k]) / Math.max(0.1, d[0] - b[0])) * h; out[k - 1] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; }
}

export function buildJet(type: number, lod: number): Mesh {
  const B = new Builder(), g = GEO[type], jet = JETS[type], q = lod ? 0.5 : 1, S = (n: number) => Math.max(2, Math.round(n * q)), o = [0, 0, 0, 0, 0, 0], T = g.body, Z0 = T[0][0], Z1 = T[T.length - 1][0];
  /** Paint coordinates from above or below; steep sides are unrolled a little so the paint does not smear. */
  const plan = (half: number, roll = 0, ref?: (z: number) => number): Uv => (p, m) => { const x = p[0] * m, e = atlasX(type, Math.abs(x)) + (roll ? roll * Math.abs((ref ? ref(p[2]) : 0) - p[1]) : 0); return [half * 0.5 + (Math.sign(x) * Math.min(e, 6.95) + 7) * PX, (p[2] + 10) * PX]; };
  const both = [1, -1] as const, half = (sd: number) => (sd > 0 ? 0 : 1), out = (sd: number) => (sd > 0 ? UP : DN);

  // ── building blocks
  const shell = (side: number, bump?: (x: number, z: number, r: number, up: boolean) => number) => (u: number, v: number): V3 => {
    const z = Z0 + (Z1 - Z0) * (u * 0.78 + 0.22 * u * u), a = v * Math.PI, c = Math.cos(a), s = Math.sin(a); station(T, z, o);
    const x = o[0] * Math.sign(c) * Math.pow(Math.abs(c), o[4]), r = Math.pow(Math.max(0, s), o[5]);
    return [x, o[3] + ((side > 0 ? o[1] : o[2]) - o[3]) * r + (bump ? bump(x, z, r, side > 0) : 0), z];
  };
  const fuselage = (bump?: (x: number, z: number, r: number, up: boolean) => number): void => {
    for (const sd of both) { const f = shell(sd, bump), ref = (z: number) => { station(T, z, o); return sd > 0 ? o[1] : o[2]; }; B.patch(S(48), S(26), f, out(sd), MAT.SKIN, PART.BODY, plan(half(sd), 0.55, ref)); }
    B.patch(S(10), 2, (a, b) => { const t = shell(1, bump)(1, a), w = shell(-1, bump)(1, a); return [t[0], t[1] + (w[1] - t[1]) * b, Z1]; }, AFT, MAT.INTAKE, PART.BODY, 9);
  };
  const foil = (w: Foil, c0: number, c1: number, s0: number, s1: number, sd: number) => (u: number, v: number): V3 => {
    const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u, p = onFoil(w, s, c), ch = w.r[2] + (w.t[2] - w.r[2]) * s - (w.r[1] + (w.t[1] - w.r[1]) * s);
    const h = 2 * w.k * ch * (c < 0.38 ? Math.sqrt(c / 0.38) * (1 - 0.35 * (1 - c / 0.38)) : 1 - Math.pow((c - 0.38) / 0.62, 1.5)) * (1 - 0.35 * s) * Math.min(1, (1.002 - s) * 14), dx = w.t[0] - w.r[0], dy = w.t[3] - w.r[3], l = Math.hypot(dx, dy) || 1;
    return [p[0] - (sd * h * 0.5 * dy) / l, p[1] + (sd * h * 0.5 * dx) / l, p[2]]; // thickness square to a canted surface
  };
  const surface = (w: Foil, R: number, L: number, nu: number, nv: number, fR = 0, fL = 0): void => {
    const dx = w.t[0] - w.r[0], dy = w.t[3] - w.r[3];
    for (const sd of both) {
      const h = (): V3 => [-sd * dy, sd * dx, 0], uv = plan(half(sd));
      if (!w.f) { B.patch(S(nu), S(nv), foil(w, 0, 1, 0, 1, sd), h, MAT.SKIN, R, uv, L); continue; }
      const [a, b] = w.f; B.patch(S(nu), S(nv), foil(w, 0, w.c, 0, 1, sd), h, MAT.SKIN, R, uv, L); B.patch(S(3), 1, foil(w, w.c, 1, 0, a - 0.01, sd), h, MAT.SKIN, R, uv, L); B.patch(S(3), 1, foil(w, w.c, 1, b + 0.01, 1, sd), h, MAT.SKIN, R, uv, L); B.patch(S(3), S(6), foil(w, w.c + 0.006, 1, a, b, sd), h, MAT.SKIN, fR, uv, fL);
    }
  };
  const fins = (f: Fin): void => {
    const sn = Math.sin(f.cant), cs = Math.cos(f.cant), sf = (c0: number, c1: number, s0: number, s1: number, sd: number) => (u: number, v: number): V3 => {
      const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u, p = onFin(f, s, c), ch = f.r[1] + (f.t[1] - f.r[1]) * s - (f.r[0] + (f.t[0] - f.r[0]) * s), w = f.k * ch * (c < 0.35 ? Math.sqrt(c / 0.35) : 1 - Math.pow((c - 0.35) / 0.65, 1.5)) * (1 - 0.3 * s) * Math.min(1, (1.002 - s) * 12);
      return [p[0] + sd * w * cs, p[1] - sd * w * sn, p[2]];
    };
    for (const sd of both) {
      // four strips of the atlas: right outer, right inner, left outer, left inner
      const h = (): V3 => [sd * cs, -sd * sn, 0], uv: Uv = (p, m) => [0.004 + (f.single ? (sd > 0 ? 0 : 2) : (sd > 0 ? 0 : 1) + (m < 0 ? 2 : 0)) * 0.185 + clamp(p[2] - f.z, 0, 5) * PX, 0.995 - clamp((p[1] - f.y) / cs, 0, 3) * PX * 2.4], mL = f.single ? -1 : PART.FIN_L, mR = f.single ? -1 : PART.RUD_L, [a, b] = f.f;
      B.patch(S(9), S(7), sf(0, f.c, 0, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, mL); B.patch(S(3), 1, sf(f.c, 1, b + 0.01, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, mL); B.patch(S(3), S(5), sf(f.c + 0.008, 1, a, b, sd), h, MAT.SKIN, PART.RUD_R, uv, mR);
    }
  };
  /** Closed or open tube through rows [z, x, y, half width, half height, roundness]. */
  const tube = (R: number[][], sx = 0, sy = 0) => { const e = [0, 0, 0, 0, 0], a0 = R[0][0], a1 = R[R.length - 1][0]; return (z: number, k: number, v: number): V3 => { station(R, z, e); const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), X = e[2] * k * Math.sign(c) * Math.pow(Math.abs(c), e[4]), Y = e[3] * k * Math.sign(s) * Math.pow(Math.abs(s), e[4]), w = 1 - clamp((z - a0) / (a1 - a0), 0, 1); return [e[0] + X, e[1] + Y, z + (X * sx + Y * sy) * w * w]; }; };
  const middle = (R: number[][]) => { const e = [0, 0, 0, 0, 0]; return (p: V3): V3 => { station(R, p[2], e); return [p[0] - e[0], p[1] - e[1], 0]; }; };
  const pod = (R: number[][], nu: number, nv: number, mat: number = MAT.SKIN, mirror: number = PART.BODY, part: number = PART.BODY, sx = 0, sy = 0): void => { const f = tube(R, sx, sy), a = R[0][0], b = R[R.length - 1][0]; B.patch(S(nu), S(nv), (u, v) => f(a + (b - a) * u, 1, v), middle(R), mat, part, mat === MAT.SKIN ? plan(1, 0.5) : 9, mirror); };
  const intake = (R: number[][], sx: number, sy: number, mirror: number = PART.BODY): void => {
    const f = tube(R, sx, sy), a = R[0][0], b = R[R.length - 1][0]; B.patch(S(12), S(24), (u, v) => f(a + (b - a) * u, 1, v), middle(R), MAT.SKIN, PART.BODY, plan(1, 0.5), mirror);
    B.patch(1, S(24), (u, v) => f(a, 1 - u * 0.09, v), FWD, MAT.METAL, PART.BODY, 9, mirror);
    B.patch(S(5), S(24), (u, v) => { const p = f(a, 0.91 - u * 0.12, v); p[2] += 1.5 * u; return p; }, (p) => { const m = middle(R)(p); return [-m[0], -m[1], -0.2]; }, MAT.INTAKE, PART.BODY, 9, mirror);
    B.patch(2, S(24), (u, v) => { const p = f(a, 0.79 * (1 - u * 0.999), v); p[2] += 1.5; return p; }, FWD, MAT.INTAKE, PART.BODY, 9, mirror);
  };
  const [nx, ny, nz] = jet.noz;
  /** Round convergent nozzle with petals, liner and flame holder. */
  const round = (z0: number, z1: number, r0: number, r1: number, saw = 0): void => {
    const f = (a0: number, a1: number, q0: number, q1: number, tooth = 0) => (u: number, v: number): V3 => { const a = v * Math.PI * 2, r = (q0 + (q1 - q0) * u) * (1 + 0.014 * Math.cos(a * 15) * u); return [nx + r * Math.cos(a), ny + r * Math.sin(a), a0 + (a1 - a0) * u + tooth * u * Math.abs(((v * 15) % 1) * 2 - 1)]; };
    const ot = (p: V3): V3 => [p[0] - nx, p[1] - ny, 0], inn = (p: V3): V3 => [nx - p[0], ny - p[1], 0.2], w = (u: number) => u, N = PART.NOZZLE;
    B.patch(S(4), S(30), f(z0, z1, r0 * 1.02, r0), ot, MAT.METAL, N, 9, N); B.patch(S(5), S(30), f(z1, nz, r0 * 0.985, r1, saw), ot, MAT.METAL, N, 9, N, w);
    B.patch(S(5), S(30), f(z1 - 0.3, nz, r0 * 0.78, r1 * 0.97, saw), inn, MAT.INTAKE, N, 9, N, w); B.patch(3, S(30), f(z1 - 0.3, z1 - 0.29, r0 * 0.78, 0.001), AFT, MAT.GLOW, N, 9, N);
  };
  /** Flat two-dimensional nozzle: two wedge flaps with a cut-back lip. */
  const flat = (z0: number, hw: number, h0: number, h1: number): void => {
    const f = (a0: number, a1: number, w0: number, w1: number, q0: number, q1: number) => (u: number, v: number): V3 => { const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), X = (w0 + (w1 - w0) * u) * Math.sign(c) * Math.pow(Math.abs(c), 0.16), Y = (q0 + (q1 - q0) * u) * Math.sign(s) * Math.pow(Math.abs(s), 0.16); return [nx + X, ny + Y, a0 + (a1 - a0) * u - (Math.abs(X) / hw) * 0.3 * u]; };
    const ot = (p: V3): V3 => [(p[0] - nx) * 0.6, p[1] - ny, 0], inn = (p: V3): V3 => [nx - p[0], ny - p[1], 0.2], N = PART.NOZZLE;
    B.patch(S(7), S(28), f(z0, nz + 0.3, hw, hw * 0.94, h0, h1), ot, MAT.METAL, N, 9, N); B.patch(S(6), S(28), f(z0 + 0.5, nz + 0.29, hw * 0.88, hw * 0.88, h0 * 0.72, h1 * 0.86), inn, MAT.INTAKE, N, 9, N); B.patch(3, S(28), (u, v) => { const p = f(z0 + 0.5, z0 + 0.5, hw * 0.88, hw * 0.88, h0 * 0.72, h0 * 0.72)(0, v); return [nx + (p[0] - nx) * (1 - u * 0.999), ny + (p[1] - ny) * (1 - u * 0.999), z0 + 0.52]; }, AFT, MAT.GLOW, N, 9, N);
  };
  /** Strake that blends the fuselage into the wing. */
  const strake = (z0: number, z1: number, xe: (u: number) => number, y = 0.05, th = 0.16): void => { for (const sd of both) B.patch(S(12), S(4), (u, v) => { const z = z0 + u * (z1 - z0); station(T, z, o); const a = o[0] * 0.8, b = Math.max(o[0] + 0.02, xe(u)); return [a + (b - a) * v, y + sd * (th * (1 - v) + 0.008), z]; }, out(sd), MAT.SKIN, PART.BODY, plan(half(sd)), PART.BODY); };
  /** Small upright blade: antenna, pylon or ventral fin. */
  const blade = (x: number, y: number, z: number, h: number, l: number, w: number, sweep = 0.4, mirror = -1, mat: number = MAT.SKIN): void => { for (const sd of both) B.patch(2, 2, (u, v) => [x + sd * w * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) * (1 - v * 0.3), y + h * v, z + l * u * (1 - v * 0.35) + v * sweep], () => [sd, 0, 0], mat, PART.BODY, mat === MAT.SKIN ? plan(h < 0 ? 1 : 0) : 9, mirror); };
  const canopy = (bows: number[]): void => {
    const [z0, len, hw, ht] = g.glass, f = (u: number, v: number, k: number): V3 => { const a = v * Math.PI, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.62); station(T, z0 + u * len, o); return [hw * w * k * Math.cos(a), o[1] - 0.1 + (0.1 + ht * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.74))), 0.8)) * k * Math.sin(a), z0 + u * len]; };
    B.patch(S(24), S(18), (u, v) => f(u, v, 1), UP, MAT.GLASS, PART.CANOPY, 9);
    for (const b of bows) B.patch(1, S(18), (u, v) => f(b - 0.011 + u * 0.022, v, 1.025), UP, MAT.INTAKE, PART.CANOPY, 9);
    for (const e of [0, 1]) B.patch(S(24), 1, (u, v) => f(0.03 + u * 0.94, e ? 1 - v * 0.075 : v * 0.075, 1.03), (p) => [p[0], 0.4, 0], MAT.INTAKE, PART.CANOPY, 9);
  };
  const bell = (x: number, c: number, w: number) => Math.exp(-(((Math.abs(x) - c) / w) ** 2));
  const spine = (x: number, z: number, r: number, h: number, a: number, b: number) => (smooth(a, a + 1.6, z) - smooth(b - 3, b, z)) * bell(x, 0, 0.4) * r * h;

  // ── the airframes
  switch (type) {
    case 0:
      fuselage((x, z, r, up) => (up ? smooth(-0.5, 3.5, z) * bell(x, nx, 0.6) * r * 0.09 + spine(x, z, r, 0.13, -3.6, 6.5) : -smooth(-0.5, 3.5, z) * bell(x, nx, 0.6) * r * 0.07));
      strake(-5.6, -1.85, (u) => 1 + 0.98 * smooth(0, 1, u) * (0.35 + 0.65 * u)); intake([[-4.7, 1.5, -0.2, 0.5, 0.5, 0.22], [-3, 1.52, -0.22, 0.5, 0.5, 0.26], [-0.8, 1.45, -0.2, 0.46, 0.46, 0.32]], 0.8, -0.6);
      pod([[4.6, 1.66, 0.04, 0.2, 0.3, 0.5], [6.6, 1.6, 0.05, 0.2, 0.26, 0.5], [8.7, 1.52, 0.06, 0.05, 0.05, 0.7]], 8, 12); flat(6.5, 0.56, 0.46, 0.17); canopy([]); blade(0, 0.98, -1.6, 0.16, 0.34, 0.02); blade(0, -0.84, 0.6, -0.16, 0.34, 0.02);
      break;
    case 1:
      fuselage((x, z, r, up) => (up ? smooth(-1.4, 2.4, z) * (1 - smooth(5.6, 7.6, z)) * bell(x, nx, 0.72) * r * 0.2 + spine(x, z, r, 0.12, -3.4, 7) : 0));
      strake(-5.5, -1.9, (u) => 0.98 + 1.36 * Math.pow(u, 1.35), 0.09, 0.12); intake([[-3.1, 1.5, -0.42, 0.56, 0.46, 0.22], [-1, 1.5, -0.44, 0.6, 0.52, 0.36], [2, 1.5, -0.36, 0.64, 0.6, 0.7], [5, 1.52, -0.22, 0.64, 0.62, 0.95], [7.15, 1.52, -0.14, 0.61, 0.61, 1]], 0.4, -0.75);
      round(7.05, 7.75, 0.6, 0.46); canopy([0.62]); pod([[4.6, 2.32, 0.1, 0.12, 0.2, 0.6], [6.9, 2.22, 0.1, 0.15, 0.18, 0.6], [8.5, 2.15, 0.1, 0.04, 0.05, 0.8]], 6, 10); pod([[-7.9, 0, 0.42, 0.02, 0.02, 1], [-7.7, 0, 0.44, 0.1, 0.12, 1], [-7.35, 0, 0.45, 0.1, 0.1, 1]], 4, 10, MAT.GLASS, -1);
      break;
    case 2:
      fuselage((x, z, r, up) => (up ? spine(x, z, r, 0.1, -2.9, 7) : 0));
      pod([[-3.4, 0, 0.02, 1.2, 0.1, 0.3], [-2, 0, 0.03, 2.1, 0.24, 0.3], [0.6, 0, 0.05, 2.72, 0.32, 0.3], [4, 0, 0.05, 2.66, 0.3, 0.3], [7, 0, 0.05, 2.3, 0.16, 0.34], [8.3, 0, 0.06, 1.3, 0.07, 0.5]], 16, 26, MAT.SKIN, -1); surface(g.glove!, PART.BODY, PART.BODY, 12, 4);
      intake([[-3.6, 1.95, -0.42, 0.5, 0.64, 0.16], [-1.5, 1.95, -0.44, 0.56, 0.66, 0.24], [2, 1.95, -0.4, 0.66, 0.66, 0.6], [5, 1.95, -0.32, 0.7, 0.68, 0.95], [7.2, 1.95, -0.3, 0.64, 0.64, 1]], 0, -0.62); round(7.05, 7.6, 0.64, 0.5);
      canopy([0.2, 0.58, 0.63]); blade(1.95, -0.92, 5.2, -0.42, 1.7, 0.03, 0.5, PART.BODY); pod([[-8.9, 0, -0.42, 0.03, 0.03, 1], [-8.6, 0, -0.5, 0.13, 0.13, 1], [-7.6, 0, -0.66, 0.14, 0.13, 1], [-7.1, 0, -0.66, 0.03, 0.03, 1]], 7, 12, MAT.METAL, -1); pod([[1.4, 2.72, 0.09, 0.06, 0.1, 0.8], [2.8, 2.74, 0.09, 0.12, 0.16, 0.8], [5, 2.6, 0.08, 0.05, 0.08, 0.8]], 6, 10);
      break;
    case 3: {
      fuselage((x, z, r, up) => (up ? smooth(-2.6, 0.2, z) * (1 - smooth(5.25, 5.75, z)) * bell(x, nx, 0.66) * r * 0.44 : -smooth(-2, 1, z) * (1 - smooth(4, 7.5, z)) * bell(x, 1, 0.8) * r * 0.08));
      strake(-6.2, -2.2, (u) => 1.06 + 0.92 * Math.pow(u, 1.7), 0.045, 0.1); intake([[-3.1, 1.5, -0.5, 0.52, 0.3, 0.2], [-1.4, 1.46, -0.46, 0.54, 0.34, 0.28], [1.2, 1.4, -0.34, 0.5, 0.3, 0.4]], 0.6, -0.5);
      // heat-tiled troughs behind buried engines
      const N = PART.NOZZLE, w = 0.46; B.patch(S(8), S(6), (u, v) => [nx + (v * 2 - 1) * (w - 0.05 * u), 0.6 - 0.42 * smooth(0, 1, u) - 0.05 * Math.sin(v * Math.PI), 5.5 + u * 2.7], UP, MAT.METAL, N, 9, N);
      for (const sd of both) B.patch(S(8), 2, (u, v) => [nx + sd * (w - 0.05 * u), 0.6 - 0.42 * smooth(0, 1, u) + v * (0.42 * (1 - smooth(0.1, 0.95, u)) + 0.02), 5.5 + u * 2.7], () => [-sd, 0.1, 0], MAT.INTAKE, N, 9, N);
      B.patch(3, 2, (u, v) => [nx + (u * 2 - 1) * w, 0.58 + v * 0.36, 5.6], AFT, MAT.GLOW, N, 9, N); B.patch(3, 1, (u, v) => [nx + (u * 2 - 1) * (w + 0.06), 0.92 + v * 0.1, 5.62 + 0.24 * Math.abs(u * 2 - 1)], AFT, MAT.METAL, N, 9, N); canopy([]);
      break;
    }
    case 4:
      fuselage((x, z, r, up) => (up ? spine(x, z, r, 0.3, -3.2, 7.2) + smooth(1, 4, z) * bell(x, nx, 0.36) * r * 0.06 : 0));
      intake([[-4.7, 0, -0.92, 0.84, 0.33, 0.3], [-2.6, 0, -0.93, 0.87, 0.4, 0.34], [0, 0, -0.74, 0.84, 0.42, 0.5], [2.2, 0, -0.56, 0.7, 0.34, 0.6]], 0, -0.55, -1); blade(0, -1.2, -4.55, 0.55, 1.6, 0.05, 0, -1);
      round(6.85, 7.35, 0.45, 0.36); canopy([0.3]); pod([[2.7, 5.76, 0.01, 0.02, 0.02, 1], [3.3, 5.76, 0.01, 0.11, 0.11, 1], [5.2, 5.76, 0.01, 0.12, 0.12, 1], [6, 5.76, 0.01, 0.03, 0.03, 1]], 7, 10, MAT.SKIN, PART.WING_L, PART.WING_R); blade(0.62, 0.66, -4.1, 0.1, 0.7, 0.03, 0.2, PART.BODY); pod([[-7.2, -0.3, 0.33, 0.02, 0.02, 1], [-7, -0.3, 0.38, 0.1, 0.1, 1], [-6.6, -0.32, 0.42, 0.11, 0.1, 1]], 4, 10, MAT.GLASS, -1);
      break;
    default:
      fuselage((x, z, r, up) => (up ? spine(x, z, r, 0.1, -3.4, 6) + smooth(1, 4, z) * bell(x, nx, 0.5) * r * 0.06 : -smooth(-2, 0, z) * (1 - smooth(3.5, 6, z)) * bell(x, 0.9, 0.6) * r * 0.06));
      strake(-5.4, -1.7, (u) => 1.1 + 1.06 * smooth(0, 1, u) * (0.4 + 0.6 * u), 0.05, 0.2); intake([[-4.7, 1.62, -0.1, 0.48, 0.68, 0.26], [-3, 1.62, -0.12, 0.54, 0.7, 0.3], [-0.6, 1.58, -0.1, 0.54, 0.66, 0.38]], 0.35, -0.3);
      round(6.85, 7.35, 0.6, 0.48, 0.12); canopy([0.34]); pod([[4.2, 1.72, 0.02, 0.2, 0.32, 0.5], [6.4, 1.6, 0.03, 0.2, 0.28, 0.5], [8.3, 1.5, 0.04, 0.05, 0.05, 0.7]], 8, 12);
      // cannon fairing with its barrel, sensor chin and wing pylons
      pod([[-7.2, 0.5, -0.5, 0.05, 0.05, 1], [-6.5, 0.52, -0.6, 0.17, 0.16, 1], [-4.6, 0.54, -0.78, 0.2, 0.18, 1], [-3.2, 0.54, -0.92, 0.05, 0.05, 1]], 9, 14, MAT.SKIN, -1); pod([[-7.75, 0.5, -0.5, 0.045, 0.045, 1], [-7, 0.5, -0.52, 0.05, 0.05, 1]], 2, 8, MAT.METAL, -1);
      pod([[-7.5, 0, -0.5, 0.05, 0.03, 0.5], [-7.1, 0, -0.62, 0.22, 0.14, 0.45], [-6.4, 0, -0.78, 0.24, 0.12, 0.45], [-6, 0, -0.84, 0.05, 0.03, 0.5]], 7, 12, MAT.GLASS, -1); for (const x of [3.1, 4.4]) blade(x, -0.04, x * 0.62 - 1.1, x < 4 ? -0.56 : -0.5, 1.9, 0.05, 0.12, PART.BODY);
  }
  surface(g.wing, PART.WING_R, PART.WING_L, 12, 9, PART.FLAP_R, PART.FLAP_L); surface(g.stab, PART.STAB_R, PART.STAB_L, 9, 7); if (g.fin) fins(g.fin);
  if (!lod) { pod([[Z0 - 0.42, 0, (T[0][2] + T[0][3]) / 2, 0.008, 0.008, 1], [Z0 + 0.25, 0, (T[0][2] + T[0][3]) / 2, 0.02, 0.02, 1]], 1, 6, MAT.METAL, -1); jet.rails.forEach((r, i) => missile(B, r as V3, PART.MSL + i, 0.8)); }
  return B.done();
}

function missile(B: Builder, c: V3, part: number, k: number): void {
  const L = 3.1 * k, R = 0.085 * k, rad = (p: V3): V3 => [p[0] - c[0], p[1] - c[1], 0];
  B.patch(8, 10, (u, v) => { const a = v * Math.PI * 2, r = u < 0.18 ? R * Math.sqrt(Math.max(0, 1 - (1 - u / 0.18) ** 2)) : R; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] - L / 2 + u * L]; }, rad, MAT.WHITE, part, 9);
  for (const z of [-0.62, 1.2]) for (let f = 0; f < 4; f++) {
    const a = Math.PI / 4 + (f * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a), s = z > 0 ? 0.3 : 0.2;
    for (const sd of [1, -1]) B.patch(1, 1, (u, v) => { const r = R + v * s * k; return [c[0] + x * r - y * sd * 0.008, c[1] + y * r + x * sd * 0.008, c[2] + (z + (v * 0.22 + u * (0.34 - v * 0.2))) * k]; }, () => [-y * sd, x * sd, 0], MAT.METAL, part, 9);
  }
}

export function buildMissile(): Mesh { const B = new Builder(); missile(B, [0, 0, 0], 0, 1); return B.done(); }
