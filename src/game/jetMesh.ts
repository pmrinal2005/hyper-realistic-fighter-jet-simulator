// Procedural twin-engine, twin-tail fighter. Body frame: forward -z, right +x,
// up +y, metres. Shared by the WebGL renderer and the software rasteriser.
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
  nv: number;
  /** Index range [start, count] of every part. */
  range: Int32Array;
}

/** Hinge axis and pivot of each moving surface: px,py,pz, ax,ay,az. */
const CANT = 0.47, SC = Math.sin(CANT), CC = Math.cos(CANT);
const BASE_HINGE: Record<number, number[]> = {
  [PART.STAB_L]: [-1.5, 0.08, 7.0, 1, 0, 0],
  [PART.STAB_R]: [1.5, 0.08, 7.0, 1, 0, 0],
  [PART.FLAP_L]: [-4, 0.02, 3.72, 0.975, 0, 0.22],
  [PART.FLAP_R]: [4, 0.02, 3.72, 0.975, 0, -0.22],
  [PART.RUD_L]: [-1.62, 0.6, 5.75, -SC, CC, 0.2],
  [PART.RUD_R]: [1.62, 0.6, 5.75, SC, CC, 0.2],
};
/** Hinges by airframe. */
export const HINGE: Record<number, number[]>[] = [BASE_HINGE];
/** Rail positions for the four missiles. */
export const RAILS = [[-3.1, -0.42, 1.7], [3.1, -0.42, 1.7], [-4.5, -0.34, 2.5], [4.5, -0.34, 2.5]];
export const NOZZLE_X = 0.8, NOZZLE_Y = 0.02, NOZZLE_Z = 8.15;

const PX = 36.571 / 1024; // atlas units per metre

type V3 = [number, number, number];

class Builder {
  p: number[] = []; n: number[] = []; u: number[] = []; t: number[] = []; tris: number[][] = [];
  constructor() { for (let i = 0; i < PARTS; i++) this.tris.push([]); }

  /** Adds a parametric patch with smooth normals. hint = outward direction. */
  patch(nu: number, nv: number, f: (u: number, v: number) => V3, hint: (p: V3) => V3, mat: number, part: number, uv: number, mirror = 0, wt?: (u: number, v: number) => number): void {
    const base = this.p.length / 3, P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const N = P.map(() => [0, 0, 0] as V3), T: number[] = [];
    let s = 0;
    const face = (a: number, b: number, c: number) => {
      const A = P[a], B = P[b], C = P[c];
      const x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = C[0] - A[0], y2 = C[1] - A[1], z2 = C[2] - A[2];
      const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      if (nx * nx + ny * ny + nz * nz < 1e-14) return;
      const h = hint(A);
      s += nx * h[0] + ny * h[1] + nz * h[2];
      for (const k of [a, b, c]) { N[k][0] += nx; N[k][1] += ny; N[k][2] += nz; }
      T.push(a, b, c);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      face(a, b, c); face(b, d, c);
    }
    const sg = s < 0 ? -1 : 1;
    for (const m of mirror ? [1, -1] : [1]) {
      const o = this.p.length / 3, pt = m < 0 ? mirror : part;
      for (let k = 0; k < P.length; k++) {
        const q = P[k], n = N[k], l = sg / (Math.hypot(n[0], n[1], n[2]) || 1);
        const nx = n[0] * l * m, ny = n[1] * l, nz = n[2] * l, x = q[0] * m;
        this.p.push(x, q[1], q[2]); this.n.push(nx, ny, nz);
        let U = 0.9, V = 0.86;
        if (uv === 0) { U = (x + 7) * PX; V = (q[2] + 10) * PX; }
        else if (uv === 1) { U = 0.5 + (x + 7) * PX; V = (q[2] + 10) * PX; }
        else if (uv >= 2) { const h = (Math.abs(x) - 1.55) * SC + (q[1] - 0.55) * CC; U = 0.004 + (m < 0 ? 0.37 : 0) + (uv - 2) * 0.185 + clamp(q[2] - 3, 0, 5) * PX; V = 0.995 - clamp(h, 0, 3) * PX * 2.4; }
        this.u.push(U, V);
        this.t.push(mat, pt, wt ? wt((k % (nu + 1)) / nu, ((k / (nu + 1)) | 0) / nv) : 0);
      }
      const L = this.tris[Math.floor(pt + 0.001)]; // mirrored parts carry a tiny offset so part 0 stays truthy
      for (let k = 0; k < T.length; k += 3) { if (sg * m > 0) L.push(o + T[k], o + T[k + 1], o + T[k + 2]); else L.push(o + T[k], o + T[k + 2], o + T[k + 1]); }
    }
    void base;
  }

  done(): Mesh {
    const range = new Int32Array(PARTS * 2), idx: number[] = [];
    for (let i = 0; i < PARTS; i++) { range[i * 2] = idx.length; range[i * 2 + 1] = this.tris[i].length; for (const k of this.tris[i]) idx.push(k); }
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), uv: new Float32Array(this.u), tag: new Float32Array(this.t), idx: new Uint16Array(idx), nv: this.p.length / 3, range };
  }
}

/** Smooth interpolation through station rows [z, ...values]. */
function station(T: number[][], z: number, out: number[]): void {
  let i = 0;
  while (i < T.length - 2 && z > T[i + 1][0]) i++;
  const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], t = clamp((z - b[0]) / (c[0] - b[0]), 0, 1);
  for (let k = 1; k < b.length; k++) {
    const h = c[0] - b[0], m0 = ((c[k] - a[k]) / Math.max(0.1, c[0] - a[0])) * h, m1 = ((d[k] - b[k]) / Math.max(0.1, d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t;
    out[k - 1] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1;
  }
}

// z, half width, top, bottom, chine height, x exponent, y exponent
const FUS = [
  [-9.7, 0.015, -0.09, -0.12, -0.105, 0.95, 1.05],
  [-9.0, 0.24, 0.1, -0.29, -0.1, 0.95, 1.1],
  [-7.8, 0.56, 0.34, -0.47, -0.09, 0.92, 1.12],
  [-6.2, 0.86, 0.55, -0.6, -0.07, 0.88, 1.08],
  [-4.7, 1.08, 0.74, -0.68, -0.03, 0.8, 0.98],
  [-3.2, 1.38, 0.9, -0.76, 0.0, 0.7, 0.86],
  [-1.6, 1.78, 0.98, -0.84, 0.02, 0.62, 0.78],
  [0.6, 1.95, 0.96, -0.86, 0.02, 0.6, 0.76],
  [3.0, 1.93, 0.86, -0.8, 0.02, 0.6, 0.78],
  [5.2, 1.8, 0.72, -0.68, 0.02, 0.62, 0.8],
  [6.8, 1.62, 0.58, -0.56, 0.02, 0.64, 0.82],
  [7.5, 1.5, 0.44, -0.42, 0.02, 0.66, 0.84],
];

export function buildJet(type: number, lod: number): Mesh {
  void type;
  const B = new Builder(), q = lod ? 0.5 : 1, S = (n: number) => Math.max(2, Math.round(n * q)), o = [0, 0, 0, 0, 0, 0];
  const up = (): V3 => [0, 1, 0], dn = (): V3 => [0, -1, 0];

  // ── fuselage, upper and lower shells
  const fz = (u: number) => -9.7 + 17.2 * (u * 0.8 + 0.2 * u * u);
  const shell = (side: number) => (u: number, v: number): V3 => {
    const z = fz(u), a = v * Math.PI;
    station(FUS, z, o);
    const c = Math.cos(a), s = Math.sin(a), x = o[0] * Math.sign(c) * Math.pow(Math.abs(c), o[4]);
    const r = Math.pow(Math.max(0, s), o[5]);
    let y = side > 0 ? o[3] + (o[1] - o[3]) * r : o[3] + (o[2] - o[3]) * r;
    const nac = smooth(-0.5, 3.5, z) * Math.exp(-(((Math.abs(x) - NOZZLE_X) / 0.55) ** 2)) * r;
    const spine = smooth(-4.2, -2.6, z) * (1 - smooth(2, 6.5, z)) * Math.exp(-((x / 0.42) ** 2)) * r;
    y += side > 0 ? nac * 0.1 + spine * 0.16 : -nac * 0.09;
    return [x, y, z];
  };
  const nose = 0.13;
  for (const sd of [1, -1]) {
    const f = shell(sd);
    B.patch(S(6), S(14), (a, b) => f(a * nose, b), sd > 0 ? up : dn, MAT.RADOME, PART.BODY, sd > 0 ? 0 : 1);
    B.patch(S(34), S(18), (a, b) => f(nose + a * (1 - nose), b), sd > 0 ? up : dn, MAT.SKIN, PART.BODY, sd > 0 ? 0 : 1);
  }
  // tail bulkhead between the nozzles
  B.patch(S(10), 2, (a, b) => { const t = shell(1)(1, a), w = shell(-1)(1, a); return [t[0], t[1] + (w[1] - t[1]) * b, 7.5]; }, () => [0, 0, 1], MAT.INTAKE, PART.BODY, 9);

  // ── canopy
  B.patch(S(18), S(14), (u, v) => {
    const z = -7.15 + u * 4.0, a = v * Math.PI, k = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.62);
    station(FUS, z, o);
    return [0.56 * k * Math.cos(a), o[1] - 0.1 + (0.1 + 0.66 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.74))), 0.8)) * Math.sin(a), z];
  }, up, MAT.GLASS, PART.CANOPY, 9);

  // ── intakes: canted boxes under the leading-edge extensions
  const ring = (z: number, g: number, v: number): V3 => {
    const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = 0.5 * g, h = 0.52 * g;
    const x = 1.36 + w * Math.sign(c) * Math.pow(Math.abs(c), 0.38), y = -0.32 + h * Math.sign(s) * Math.pow(Math.abs(s), 0.38);
    return [x + (y + 0.32) * -0.2, y, z + (x - 1.36) * 0.75 + (y + 0.32) * -0.55];
  };
  const boxHint = (p: V3): V3 => [p[0] - 1.36, p[1] + 0.32, 0];
  B.patch(S(8), S(20), (u, v) => ring(-3.6 + u * 3.4, 1 - u * 0.12, v), boxHint, MAT.SKIN, PART.BODY, 1, PART.BODY + 0.0001);
  B.patch(1, S(20), (u, v) => ring(-3.6 + u * 0.02, 1 - u * 0.1, v), () => [0, 0, -1], MAT.METAL, PART.BODY, 9, PART.BODY + 0.0001);
  B.patch(3, S(20), (u, v) => ring(-3.58 + 0.9 * u, 0.9 * (1 - u * 0.999), v), () => [0, 0, -1], MAT.INTAKE, PART.BODY, 9, PART.BODY + 0.0001);

  // ── lifting surfaces: [x, le z, te z, y] at root and tip
  const foil = (r: number[], t: number[], thk: number, c0: number, c1: number, s0: number, s1: number, sd: number) => (u: number, v: number): V3 => {
    const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u;
    const x = r[0] + (t[0] - r[0]) * s, le = r[1] + (t[1] - r[1]) * s, te = r[2] + (t[2] - r[2]) * s, y = r[3] + (t[3] - r[3]) * s, ch = te - le;
    const h = 2 * thk * ch * (c < 0.38 ? Math.sqrt(c / 0.38) * (1 - 0.35 * (1 - c / 0.38)) : 1 - Math.pow((c - 0.38) / 0.62, 1.5)) * (1 - 0.35 * s) * Math.min(1, (1.002 - s) * 14);
    return [x, y + sd * h * 0.5, le + c * ch];
  };
  const wr = [1.55, -1.75, 5.05, 0.06], wt = [6.75, 3.05, 4.55, -0.04];
  for (const sd of [1, -1]) {
    const h = sd > 0 ? up : dn, uv = sd > 0 ? 0 : 1;
    B.patch(S(10), S(8), foil(wr, wt, 0.024, 0, 0.8, 0, 1, sd), h, MAT.SKIN, PART.WING_R, uv, PART.WING_L);
    B.patch(S(3), 1, foil(wr, wt, 0.024, 0.8, 1, 0, 0.05, sd), h, MAT.SKIN, PART.WING_R, uv, PART.WING_L);
    B.patch(S(3), 1, foil(wr, wt, 0.024, 0.8, 1, 0.93, 1, sd), h, MAT.SKIN, PART.WING_R, uv, PART.WING_L);
    B.patch(S(3), S(5), foil(wr, wt, 0.024, 0.805, 1, 0.06, 0.92, sd), h, MAT.SKIN, PART.FLAP_R, uv, PART.FLAP_L);
    // leading-edge extension
    B.patch(S(10), S(4), (u, v) => {
      const z = -5.6 + u * 5.6, a = smooth(0, 1, u); station(FUS, z, o);
      const x0 = o[0] * 0.8, x1 = Math.max(o[0] + 0.02, 0.98 + a * 1.18 * (0.35 + 0.65 * u)), x = x0 + (x1 - x0) * v;
      return [x, 0.05 + sd * (0.16 * (1 - v) + 0.008), z];
    }, h, MAT.SKIN, PART.BODY, uv, PART.BODY + 0.0001);
    // stabilators
    B.patch(S(9), S(6), foil([1.45, 5.75, 8.35, 0.08], [4.35, 7.55, 8.95, 0.02], 0.02, 0, 1, 0, 1, sd), h, MAT.SKIN, PART.STAB_R, uv, PART.STAB_L);
  }
  // ── canted fins with rudders. s runs up the fin.
  const fin = (c0: number, c1: number, s0: number, s1: number, sd: number) => (u: number, v: number): V3 => {
    const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u, le = 3.5 + 1.95 * s, te = 6.75 + 0.55 * s, ch = te - le, h = s * 2.75;
    const w = 0.042 * ch * (c < 0.35 ? Math.sqrt(c / 0.35) : 1 - Math.pow((c - 0.35) / 0.65, 1.5)) * (1 - 0.3 * s) * Math.min(1, (1.002 - s) * 12);
    return [1.52 + h * SC + sd * w * CC, 0.52 + h * CC - sd * w * SC, le + c * ch];
  };
  for (const sd of [1, -1]) {
    const h = (): V3 => [sd * CC, -sd * SC, 0], uv = sd > 0 ? 2 : 3;
    B.patch(S(8), S(6), fin(0, 0.7, 0, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, PART.FIN_L);
    B.patch(S(3), 1, fin(0.7, 1, 0.9, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, PART.FIN_L);
    B.patch(S(3), S(5), fin(0.71, 1, 0.03, 0.89, sd), h, MAT.SKIN, PART.RUD_R, uv, PART.RUD_L);
  }
  // ── nozzles: convergent petals, inner liner, flame-holder disc
  const noz = (z0: number, z1: number, r0: number, r1: number) => (u: number, v: number): V3 => {
    const a = v * Math.PI * 2, r = (r0 + (r1 - r0) * u) * (1 + 0.012 * Math.cos(a * 14) * u);
    return [NOZZLE_X + r * Math.cos(a), NOZZLE_Y + r * Math.sin(a), z0 + (z1 - z0) * u];
  };
  const out = (p: V3): V3 => [p[0] - NOZZLE_X, p[1] - NOZZLE_Y, 0], inn = (p: V3): V3 => [NOZZLE_X - p[0], NOZZLE_Y - p[1], 0.2];
  B.patch(S(4), S(28), noz(6.7, 7.45, 0.66, 0.66), out, MAT.METAL, PART.NOZZLE, 9, PART.NOZZLE + 0.0001);
  B.patch(S(5), S(28), noz(7.45, NOZZLE_Z, 0.66, 0.5), out, MAT.METAL, PART.NOZZLE, 9, PART.NOZZLE + 0.0001, (u) => u);
  B.patch(S(5), S(28), noz(7.2, NOZZLE_Z, 0.5, 0.49), inn, MAT.INTAKE, PART.NOZZLE, 9, PART.NOZZLE + 0.0001, (u) => u);
  B.patch(3, S(28), noz(7.2, 7.21, 0.5, 0.001), () => [0, 0, 1], MAT.GLOW, PART.NOZZLE, 9, PART.NOZZLE + 0.0001);
  // ── rail missiles
  if (!lod) RAILS.forEach((r, i) => missile(B, r as V3, PART.MSL + i, 0.8));
  const m = B.done();
  for (let i = 0; i < m.nv; i++) m.tag[i * 3 + 1] = Math.floor(m.tag[i * 3 + 1] + 0.001);
  return m;
}

function missile(B: Builder, c: V3, part: number, k: number): void {
  const L = 3.1 * k, R = 0.085 * k, rad = (p: V3): V3 => [p[0] - c[0], p[1] - c[1], 0];
  B.patch(8, 10, (u, v) => {
    const a = v * Math.PI * 2, r = u < 0.18 ? R * Math.sqrt(Math.max(0, 1 - (1 - u / 0.18) ** 2)) : R;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] - L / 2 + u * L];
  }, rad, MAT.WHITE, part, 9);
  for (const z of [-0.62, 1.2]) for (let f = 0; f < 4; f++) {
    const a = Math.PI / 4 + (f * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a), s = z > 0 ? 0.3 : 0.2;
    for (const sd of [1, -1]) B.patch(1, 1, (u, v) => { const r = R + v * s * k; return [c[0] + x * r - y * sd * 0.008, c[1] + y * r + x * sd * 0.008, c[2] + (z + (v * 0.22 + u * (0.34 - v * 0.2))) * k]; }, () => [-y * sd, x * sd, 0], MAT.METAL, part, 9);
  }
}

export function buildMissile(): Mesh {
  const B = new Builder();
  missile(B, [0, 0, 0], 0, 1);
  return B.done();
}

/** Paints the livery atlas: RGB albedo, A = accent mask. */
export function paintLivery(): ImageData {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const S = 36.571;
  g.fillStyle = "#666c72"; g.fillRect(0, 0, 1024, 1024);
  const greys = ["#4c5258", "#70777d", "#3f454b", "#5c6369"];
  let sd = 7;
  const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  // splinter camouflage, continuous over the planform
  for (let half = 0; half < 2; half++) {
    g.save(); g.beginPath(); g.rect(half * 512, 0, 512, 706); g.clip(); g.translate(half * 512, 0);
    const polys = half
      ? [[[0, 0], [512, 0], [512, 706], [0, 706]]]
      : [[[256, 40], [330, 210], [262, 300], [180, 236]], [[60, 420], [214, 330], [250, 470], [120, 560]], [[300, 300], [470, 470], [390, 560], [286, 420]], [[200, 520], [330, 480], [360, 690], [230, 706]], [[0, 470], [90, 440], [130, 600], [40, 640]], [[420, 380], [512, 520], [512, 640], [440, 600]], [[226, 210], [290, 250], [250, 350], [196, 300]], [[330, 560], [440, 610], [400, 706], [320, 700]], [[90, 610], [200, 560], [210, 706], [110, 700]]];
    polys.forEach((p, i) => { g.fillStyle = half ? "#6b7278" : greys[i % 4]; g.beginPath(); p.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); });
    // lighter edge treatment along leading edges
    const X = (x: number) => (x + 7) * S, Z = (z: number) => (z + 10) * S;
    g.strokeStyle = "rgba(128,134,139,.7)"; g.lineWidth = 9;
    for (const m of [-1, 1]) {
      g.beginPath(); g.moveTo(X(1.55 * m), Z(-1.65)); g.lineTo(X(6.7 * m), Z(3.12)); g.stroke();
      g.beginPath(); g.moveTo(X(1.5 * m), Z(5.85)); g.lineTo(X(4.3 * m), Z(7.65)); g.stroke();
      g.beginPath(); g.moveTo(X(0.98 * m), Z(-5.4)); g.lineTo(X(1.7 * m), Z(-1.7)); g.stroke();
    }
    // panel lines
    g.strokeStyle = "rgba(30,34,38,.5)"; g.lineWidth = 1.15;
    const ln = (a: number, b: number, d: number, e: number) => { for (const m of [-1, 1]) { g.beginPath(); g.moveTo(X(a * m), Z(b)); g.lineTo(X(d * m), Z(e)); g.stroke(); } };
    for (const z of [-7.35, -6.1, -4.4, -3, -1.4, 0.4, 2, 3.4, 4.9, 6.2]) { const w = z < -5 ? 1 : 2; g.beginPath(); g.moveTo(X(-w), Z(z)); g.lineTo(X(-0.35), Z(z + 0.16)); g.lineTo(X(0.35), Z(z + 0.16)); g.lineTo(X(w), Z(z)); g.stroke(); }
    ln(0.62, -4.4, 0.62, 6.6); ln(1.2, -3, 1.24, 6.4); ln(2.5, -0.7, 2.6, 4.6); ln(3.7, 0.5, 3.8, 4.5); ln(5, 1.7, 5.1, 4.4); ln(1.6, 1.1, 5.6, 3.1); ln(1.6, 3.66, 6.7, 4.22); ln(2.4, 6.4, 2.5, 8.4); ln(3.3, 7, 3.4, 8.7);
    g.strokeStyle = "rgba(30,34,38,.32)"; g.lineWidth = 0.8;
    ln(1.6, 0.1, 3.6, 1.5); ln(1.7, 2.4, 5.2, 3.5); ln(0.2, -2, 0.2, 2.6); ln(0.9, 2, 0.95, 5.8);
    // access hatches
    for (let i = 0; i < 34; i++) { const x = R() * 5 + 0.3, z = R() * 8 - 2, w = 0.12 + R() * 0.3, h = 0.1 + R() * 0.24; if (z < (x - 1.5) * 0.95 - 1.4 || z > 5) continue; for (const m of [-1, 1]) g.strokeRect(X(x * m) - (w * S) / 2, Z(z), w * S, h * S); }
    // walkway stencils and low-visibility marks
    g.fillStyle = "rgba(30,34,38,.85)";
    if (!half) {
      for (const m of [-1, 1]) {
        g.save(); g.translate(X(4.35 * m), Z(2.95)); g.beginPath();
        for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, r = k & 1 ? 6 : 15; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill(); g.fillRect(-27, -4, 11, 8); g.fillRect(16, -4, 11, 8); g.restore();
      }
      g.font = "700 9px sans-serif"; g.textAlign = "center"; g.fillText("NO STEP", X(2.4), Z(4.35)); g.fillText("NO STEP", X(-2.4), Z(4.35));
    }
    // accent wingtip stripes
    g.restore();
  }
  // soot ahead of the nozzles and general weathering
  for (const h of [0, 512]) {
    const k = g.createLinearGradient(0, 560, 0, 690); k.addColorStop(0, "rgba(40,38,36,0)"); k.addColorStop(1, "rgba(40,38,36,.55)");
    g.fillStyle = k; g.fillRect(h + 256 - 66, 560, 132, 130);
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? "rgba(255,255,255,.022)" : "rgba(0,0,0,.035)"; const x = R() * 1024, y = R() * 706; g.fillRect(x, y, 2 + R() * 26, 1 + R() * 5); }
  for (let i = 0; i < 260; i++) { g.fillStyle = "rgba(30,30,32,.05)"; g.fillRect(R() * 1024, 100 + R() * 560, 1.6, 10 + R() * 40); }
  // fins: four strips (outer/inner, right/left)
  for (let f = 0; f < 4; f++) {
    const x0 = 1024 * (0.004 + f * 0.185), w = 5 * S;
    g.save(); g.beginPath(); g.rect(x0 - 3, 720, w + 6, 304); g.clip();
    g.fillStyle = "#5b6268"; g.fillRect(x0 - 3, 720, w + 6, 304);
    g.fillStyle = "#454b51"; g.beginPath(); g.moveTo(x0, 1024); g.lineTo(x0 + 70, 860); g.lineTo(x0 + 150, 900); g.lineTo(x0 + 110, 1024); g.fill();
    g.strokeStyle = "rgba(30,34,38,.5)"; g.lineWidth = 1.2;
    for (const h of [0.55, 1.1, 1.7]) { const y = 1019 - h * S * 2.4; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); }
    g.fillStyle = "rgba(36,40,45,.9)"; g.font = "700 34px sans-serif"; g.textAlign = "center";
    g.save(); g.translate(x0 + w * 0.56, 915); g.scale(f & 1 ? -0.7 : 0.7, 1); if (f === 1 || f === 2) g.scale(1, 1); g.fillText("PT 07", 0, 0); g.restore();
    g.restore();
  }
  // metal reference patch
  const mg = g.createLinearGradient(0, 720, 0, 1024); mg.addColorStop(0, "#6a6660"); mg.addColorStop(1, "#4a4744"); g.fillStyle = mg; g.fillRect(790, 720, 234, 304);
  const img = g.getImageData(0, 0, 1024, 1024), d = img.data;
  // accent mask lives in alpha: 255 = none, 0 = full accent
  const accent = (x: number, y: number, w: number, h: number) => { for (let j = y | 0; j < y + h; j++) for (let i = x | 0; i < x + w; i++) if (i >= 0 && i < 1024 && j < 1024) d[(j * 1024 + i) * 4 + 3] = 0; };
  for (let i = 0; i < 1024 * 1024; i++) d[i * 4 + 3] = 255;
  for (const h of [0, 512]) for (const m of [-1, 1]) accent(h + (7 + m * 6.32) * S - (m < 0 ? 13 : 0), (12.4 + 0.3) * S, 13, 2.2 * S);
  for (let f = 0; f < 4; f++) accent(1024 * (0.004 + f * 0.185), 1019 - 2.75 * S * 2.4, 5 * S, 0.62 * S * 2.4);
  return img;
}
