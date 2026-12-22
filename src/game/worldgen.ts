// Deterministic multi-biome world: climate fields -> macro relief -> hydraulic
// erosion -> fine relief -> materials. Runs once, inside a worker.
import { CL, H_OFF, H_SCALE, N, TEXEL, WORLD } from "./config";
import { clamp, mulberry, smooth } from "./math";

const M = 1024;
const CELL = WORLD / M;

export interface WorldData {
  seed: number;
  height: Uint16Array;
  /** RGBA8, RGB sqrt-encoded linear albedo, A = material (0 smooth, .5 rock, 1 canopy; on water: ice). */
  albedo: Int32Array;
  ao: Uint8Array;
  emis: Uint8Array;
  /** CL*CL*10: eight biome weights, temperature, humidity. */
  climate: Uint8Array;
  /** Eight spawn anchors: x, z. */
  spawn: Float32Array;
  /** 1024*1024 RGBA chart for the tactical map. */
  topo: Uint8ClampedArray;
  /** Settlement centres x, z pairs. */
  towns: Float32Array;
  hMax: number;
}

export class TileNoise {
  private p = new Uint8Array(1024);
  private gx = new Float32Array(256);
  private gy = new Float32Array(256);
  constructor(seed: number) {
    const r = mulberry(seed), p = this.p;
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = (r() * (i + 1)) | 0, t = p[i];
      p[i] = p[j]; p[j] = t;
    }
    for (let i = 256; i < 1024; i++) p[i] = p[i & 255];
    for (let i = 0; i < 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      this.gx[i] = Math.cos(a) * 1.45; this.gy[i] = Math.sin(a) * 1.45;
    }
  }
  /** Gradient noise, periodic with integer period `per` in lattice units. */
  n(x: number, y: number, per: number, o: number): number {
    const p = this.p, gx = this.gx, gy = this.gy;
    let x0 = Math.floor(x) | 0, y0 = Math.floor(y) | 0;
    const fx = x - x0, fy = y - y0;
    while (x0 < 0) x0 += per;
    while (x0 >= per) x0 -= per;
    while (y0 < 0) y0 += per;
    while (y0 >= per) y0 -= per;
    const x1 = (x0 + 1 === per ? 0 : x0 + 1) & 255, y1 = (y0 + 1 === per ? 0 : y0 + 1) & 255;
    x0 &= 255; y0 &= 255;
    const q = p[o & 255];
    const a = p[p[y0] + q], b = p[p[y1] + q];
    const A = p[x0 + a], B = p[x1 + a], C = p[x0 + b], D = p[x1 + b];
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const n00 = gx[A] * fx + gy[A] * fy, n10 = gx[B] * (fx - 1) + gy[B] * fy;
    const n01 = gx[C] * fx + gy[C] * (fy - 1), n11 = gx[D] * (fx - 1) + gy[D] * (fy - 1);
    const t = n00 + u * (n10 - n00);
    return t + v * (n01 + u * (n11 - n01) - t);
  }
  fbm(u: number, v: number, f: number, oct: number, o: number): number {
    let a = 0.55, s = 0;
    for (let i = 0; i < oct; i++) { s += a * this.n(u * f, v * f, f, o + i * 13); a *= 0.5; f *= 2; }
    return s;
  }
  ridged(u: number, v: number, f: number, oct: number, o: number): number {
    let a = 0.5, s = 0, w = 1, nm = 0;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(this.n(u * f, v * f, f, o + i * 17)) * 1.15;
      if (n < 0) n = 0;
      n *= n * w;
      w = n * 2; if (w > 1) w = 1;
      s += n * a; nm += a; a *= 0.5; f *= 2;
    }
    return s / nm;
  }
  billow(u: number, v: number, f: number, oct: number, o: number): number {
    let a = 0.5, s = 0;
    for (let i = 0; i < oct; i++) { s += a * Math.abs(this.n(u * f, v * f, f, o + i * 19)); a *= 0.5; f *= 2; }
    return s;
  }
}

// Climate targets: temperature, humidity, continentalness, erosion.
const TG = [
  [0.5, 0.62, 0.68, 0.55], // 0 temperate
  [0.07, 0.45, 0.78, 0.25], // 1 arctic
  [0.92, 0.06, 0.72, 0.8], // 2 desert
  [0.74, 0.18, 0.84, 0.36], // 3 badlands
  [0.86, 0.92, 0.37, 0.45], // 4 tropical
  [0.74, 0.44, 0.72, 0.8], // 5 savanna
  [0.42, 0.3, 0.5, 0.1], // 6 ashlands
  [0.28, 0.68, 0.27, 0.28], // 7 fjords
  [0.6, 0.72, 0.03, 0.55], // 8 open ocean
];
const LAYOUT = [1, 7, 0, 3, 2, 5, 6, 8, 4];

function baseElev(c: number): number {
  if (c < 0.2) return -400 + (c / 0.2) * 190;
  if (c < 0.34) return -210 + ((c - 0.2) / 0.14) * 170;
  if (c < 0.42) return -40 + ((c - 0.34) / 0.08) * 48;
  if (c < 0.55) return 8 + ((c - 0.42) / 0.13) * 72;
  return 80 + Math.min(1, (c - 0.55) / 0.45) * 170;
}

/** Sea-level temperature in deg C for a climate T value. */
export function seaTemp(t: number): number {
  return -20 + 60 * Math.pow(clamp(t, 0, 1), 0.8);
}

function erode(h: Float32Array, flow: Float32Array, hard: Float32Array, drops: number, rnd: () => number): void {
  const m = M - 1;
  const bo: number[] = [], bw: number[] = [];
  let sum = 0;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    const w = 2.4 - Math.hypot(x, y);
    if (w > 0) { bo.push(x, y); bw.push(w); sum += w; }
  }
  for (let i = 0; i < bw.length; i++) bw[i] /= sum;
  const nb = bw.length;
  for (let n = 0; n < drops; n++) {
    let x = rnd() * M, y = rnd() * M, dx = 0, dy = 0, sp = 1, wa = 1, sed = 0;
    if (h[((y | 0) & m) * M + ((x | 0) & m)] < 0.05) continue;
    for (let s = 0; s < 34; s++) {
      const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy;
      const x0 = ix & m, x1 = (ix + 1) & m, y0 = (iy & m) * M, y1 = ((iy + 1) & m) * M;
      const a = h[y0 + x0], b = h[y0 + x1], c = h[y1 + x0], d = h[y1 + x1];
      const gx = (b - a) * (1 - fy) + (d - c) * fy, gy = (c - a) * (1 - fx) + (d - b) * fx;
      const old = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92;
      const l = Math.sqrt(dx * dx + dy * dy);
      if (l < 1e-6) break;
      dx /= l; dy /= l;
      x += dx; y += dy;
      if (x < 0) x += M; else if (x >= M) x -= M;
      if (y < 0) y += M; else if (y >= M) y -= M;
      const jx = x | 0, jy = y | 0, ex = x - jx, ey = y - jy;
      const u0 = jx & m, u1 = (jx + 1) & m, v0 = (jy & m) * M, v1 = ((jy + 1) & m) * M;
      const nw = (h[v0 + u0] * (1 - ex) + h[v0 + u1] * ex) * (1 - ey) + (h[v1 + u0] * (1 - ex) + h[v1 + u1] * ex) * ey;
      const dh = nw - old;
      flow[y0 + x0] += wa;
      const cap = Math.max(-dh * sp * wa * 5, 0.008);
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.28;
        sed -= dep;
        h[y0 + x0] += dep * (1 - fx) * (1 - fy); h[y0 + x1] += dep * fx * (1 - fy);
        h[y1 + x0] += dep * (1 - fx) * fy; h[y1 + x1] += dep * fx * fy;
      } else {
        const er = Math.min((cap - sed) * 0.32, -dh) * hard[y0 + x0];
        for (let k = 0; k < nb; k++) h[((iy + bo[k * 2 + 1]) & m) * M + ((ix + bo[k * 2]) & m)] -= er * bw[k];
        sed += er;
      }
      sp = Math.sqrt(Math.max(0.01, sp * sp - dh * 4));
      wa *= 0.982;
      if (nw < -0.1) break;
    }
  }
}

export interface Setup { seed: number; nz: TileNoise; ax: Float64Array; az: Float64Array; cf: Float32Array }
/** Channels per climate cell: 9 biome weights, T, H, C, a low-frequency noise and deg C at sea level. */
const K = 14;
const RC = N / CL, RM = M / CL;

/** Anchors and climate fields. Cheap enough to recompute in every worker. */
export function setup(seed: number): Setup {
  const nz = new TileNoise(seed), rnd = mulberry(seed ^ 0x5bd1e995);
  // a jittered 3x3 torus layout so neighbouring climates are plausible
  const flipX = rnd() < 0.5, flipZ = rnd() < 0.5, swap = rnd() < 0.5;
  const ax = new Float64Array(9), az = new Float64Array(9);
  for (let k = 0; k < 9; k++) {
    let c = k % 3, r = (k / 3) | 0;
    if (flipX) c = 2 - c;
    if (flipZ) r = 2 - r;
    if (swap) { const t = c; c = r; r = t; }
    ax[LAYOUT[k]] = (c + 0.5 + (rnd() - 0.5) * 0.26) / 3;
    az[LAYOUT[k]] = (r + 0.5 + (rnd() - 0.5) * 0.26) / 3;
  }
  const cf = new Float32Array(CL * CL * K);
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const u = i / CL, v = j / CL;
    const wu = u + 0.075 * nz.fbm(u, v, 4, 4, 31), wv = v + 0.075 * nz.fbm(u, v, 4, 4, 36);
    let s = 0, T = 0, H = 0, C = 0, E = 0;
    for (let k = 0; k < 9; k++) {
      let dx = wu - ax[k], dz = wv - az[k];
      dx -= Math.round(dx); dz -= Math.round(dz);
      const e = Math.exp(-(dx * dx + dz * dz) * 9 * 3.4) + 1e-6, t = TG[k];
      s += e; T += e * t[0]; H += e * t[1]; C += e * t[2]; E += e * t[3];
    }
    T = T / s + 0.09 * nz.fbm(u, v, 6, 4, 41);
    H = H / s + 0.11 * nz.fbm(u, v, 7, 4, 46);
    C = C / s + 0.17 * nz.fbm(u, v, 8, 5, 51);
    E = E / s + 0.12 * nz.fbm(u, v, 6, 3, 56);
    const o = (j * CL + i) * K;
    let ws = 0;
    for (let k = 0; k < 9; k++) {
      const t = TG[k];
      const a = (T - t[0]) / 0.13, b = (H - t[1]) / 0.17, c = (C - t[2]) / 0.16, d = (E - t[3]) / 0.32;
      const w = Math.exp(-(a * a + b * b + c * c + d * d)) + 1e-7;
      cf[o + k] = w; ws += w;
    }
    for (let k = 0; k < 9; k++) cf[o + k] /= ws;
    cf[o + 9] = T; cf[o + 10] = H; cf[o + 11] = C; cf[o + 12] = nz.n(u * 24, v * 24, 24, 202); cf[o + 13] = seaTemp(T);
  }
  return { seed, nz, ax, az, cf };
}

/** Bilinear climate at u, v in [0, 1). */
function climateAt(cf: Float32Array, u: number, v: number, c: Float32Array | Float64Array): void {
  const x = u * CL, y = v * CL, ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy;
  const x0 = ix & 255, x1 = (ix + 1) & 255, y0 = (iy & 255) * CL, y1 = ((iy + 1) & 255) * CL;
  const a = (y0 + x0) * K, b = (y0 + x1) * K, d = (y1 + x0) * K, e = (y1 + x1) * K;
  const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wd = (1 - fx) * fy, we = fx * fy;
  for (let k = 0; k < K; k++) c[k] = cf[a + k] * wa + cf[b + k] * wb + cf[d + k] * wd + cf[e + k] * we;
}

export interface Macro { h: Float32Array; hard: Float32Array; river: Float32Array }

/** Macro relief for rows [j0, j1) of the 48 m grid. */
export function macroRows(S: Setup, j0: number, j1: number): Macro {
  const { nz, cf } = S, rows = j1 - j0;
  const h = new Float32Array(rows * M), hard = new Float32Array(rows * M), river = new Float32Array(rows * M);
  const c = new Float64Array(K), dc = new Float64Array(K), eps = 0.006;
  for (let j = j0; j < j1; j++) {
    const v = j / M, y = j / RM, iy = y | 0, fy = y - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K;
      for (let k = 0; k < K; k++) { const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy; c[k] = l; dc[k] = (r - l) / RM; }
      for (let i = ci * RM, ie = i + RM; i < ie; i++) {
        const u = i / M, id = (j - j0) * M + i;
        const U = u + nz.n(u * 8, v * 8, 8, 3) * 0.012 + nz.n(u * 32, v * 32, 32, 4) * 0.0028;
        const V = v + nz.n(u * 8, v * 8, 8, 5) * 0.012 + nz.n(u * 32, v * 32, 32, 6) * 0.0028;
        const rv = Math.abs(nz.fbm(U, V, 5, 3, 40)) * 1.5;
        let rel = 0, vw = 0, hd = 0;
        const w0 = c[0], w1 = c[1], w2 = c[2], w3 = c[3], w4 = c[4], w5 = c[5], w6 = c[6], w7 = c[7], w8 = c[8];
        if (w0 > eps) {
          const a = nz.fbm(U, V, 12, 5, 60) * 0.6 + 0.5, b = nz.ridged(U, V, 9, 5, 66);
          rel += w0 * (a * a * 230 + b * b * 520 - 20); vw += w0 * 0.17; hd += w0 * 0.9;
        }
        if (w1 > eps) {
          const m = smooth(-0.32, 0.25, nz.fbm(U, V, 4, 3, 75)), r = nz.ridged(U, V, 8, 6, 70);
          rel += w1 * (m * Math.pow(r, 1.45) * 2950 + (1 - m) * (30 + nz.fbm(U, V, 16, 3, 78) * 40) + 10); vw += w1 * 0.2; hd += w1;
        }
        if (w2 > eps) {
          const o = smooth(0.24, 0.42, nz.fbm(U, V, 14, 4, 84));
          rel += w2 * (30 + nz.fbm(U, V, 5, 3, 80) * 60 + o * (170 + 260 * nz.ridged(U, V, 30, 3, 88))); vw += w2 * 0.04; hd += w2 * 0.35;
        }
        if (w3 > eps) {
          const x = (nz.fbm(U, V, 9, 5, 90) * 0.75 + 0.52) * 4.3, f = Math.floor(x), r = x - f;
          rel += w3 * (((f + smooth(0.62, 0.84, r) + r * 0.1) / 4.3) * 780 - 90); vw += w3 * 0.05; hd += w3 * 0.75;
        }
        if (w4 > eps) {
          const n = nz.fbm(U, V, 10, 5, 100) + 0.02;
          rel += w4 * (n > 0 ? Math.pow(n, 1.15) * 1150 : n * 230); vw += w4 * 0.06; hd += w4;
        }
        if (w5 > eps) {
          rel += w5 * (20 + nz.fbm(U, V, 6, 4, 110) * 60 + smooth(0.07, 0.12, nz.fbm(U, V, 5, 4, 114)) * (190 + nz.fbm(U, V, 20, 2, 116) * 20)
            + smooth(0.34, 0.45, nz.fbm(U, V, 26, 3, 118)) * 85);
          vw += w5 * 0.2; hd += w5 * 0.6;
        }
        if (w6 > eps) { rel += w6 * (nz.billow(U, V, 10, 6, 120) * 900 - 110 + nz.ridged(U, V, 14, 4, 124) * 190); vw += w6 * 0.06; hd += w6 * 0.6; }
        if (w7 > eps) { rel += w7 * (Math.pow(nz.ridged(U, V, 7, 6, 130), 1.2) * 2500 - 330); vw += w7 * 0.14; hd += w7; }
        if (w8 > eps) { rel += w8 * (nz.fbm(U, V, 8, 3, 140) * 110 - 50); hd += w8 * 0.4; }
        let y = baseElev(c[11]) + rel;
        if (y > 0) {
          const rw = 0.75 + 0.5 * (nz.n(u * 12, v * 12, 12, 150) + 0.5);
          const t = smooth(0.012, vw + 0.03, rv), fl = 5 + 16 * t;
          if (y > fl) y = fl + (y - fl) * t;
          const ch = (1 - smooth(0.011 * rw, 0.022 * rw, rv)) * clamp(1 - w2 * 1.3 - w8, 0, 1);
          y -= ch * (y + 7);
          river[id] = 1 - smooth(0.02, 0.09, rv);
        }
  h[id] = y; hard[id] = hd;
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { h, hard, river };
}

/** Landmark features and hydraulic erosion on the assembled 48 m grid. */
export function carve(S: Setup, h: Float32Array, hard: Float32Array): { flow: Float32Array; lava: Float32Array } {
  const { nz, ax, az } = S, rnd = mulberry(S.seed ^ 0x3c6ef372);
  const lava: number[] = [];
  const splat = (x: number, z: number, R: number, H: number, rc: number, dep: number, kind: number) => {
    const n = Math.ceil(R / CELL), cx = Math.round(x * M), cz = Math.round(z * M), s = rnd() * 9;
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const X = (cx + a) & (M - 1), Z = (cz + b) & (M - 1), id = Z * M + X;
      const an = Math.atan2(b, a);
      const wob = kind === 3 ? 0 : 0.1 * Math.sin(an * 3 + s) + 0.06 * Math.sin(an * 7 + s * 2.3) + 0.1 * nz.n((X / M) * 48, (Z / M) * 48, 48, 160);
      const r = (Math.hypot(a, b) * CELL) / (R * (1 + wob));
      if (r >= 1) continue;
      const m = smooth(1, 0.72, r);
      if (kind === 2) {
        const ring = 1 - Math.abs(r - 0.62) / 0.13;
        const y = ring > 0 ? ring * 13 - 2.5 + 3 * nz.n((X / M) * 60, (Z / M) * 60, 60, 161) : r < 0.62 ? -7 : -14 - (r - 0.7) * 260;
        h[id] = h[id] * (1 - m) + y * m;
      } else if (kind === 3) {
        if (h[id] > -120 && h[id] < 25) h[id] = Math.max(h[id], H * Math.pow(smooth(1, 0.3, r), 1.5) - 9);
      } else {
        const e = (Math.exp(-2.7 * r) - 0.0672) / 0.9328, q = r * R;
        let y = H * e;
        if (q < rc) { const rim = H * ((Math.exp((-2.7 * rc) / R) - 0.0672) / 0.9328); y = rim - dep * smooth(1, 0.35, q / rc); }
        const under = Math.min(h[id], 60) * (1 - m) + Math.max(h[id] * 0.25, -18) * m;
        h[id] = Math.max(h[id] * (1 - m * 0.6), under + y);
        hard[id] *= 0.7;
      }
    }
  };
  splat(ax[4], az[4], 5200, 1500, 760, 420, 0);
  splat(ax[4] + 0.085, az[4] - 0.05, 3300, 820, 380, 180, 0);
  splat(ax[4] - 0.08, az[4] + 0.065, 2700, 610, 300, 130, 0);
  splat(ax[4] + 0.06, az[4] + 0.1, 1900, 0, 0, 0, 2);
  splat(ax[4] - 0.03, az[4] - 0.115, 1500, 0, 0, 0, 2);
  splat(ax[4] - 0.12, az[4] - 0.045, 1700, 0, 0, 0, 2);
  splat(ax[6], az[6], 6800, 2050, 620, 330, 0); lava.push(ax[6], az[6], 620);
  splat(ax[6] - 0.075, az[6] + 0.05, 2900, 720, 330, 170, 0); lava.push(ax[6] - 0.075, az[6] + 0.05, 330);
  for (let k = 0; k < 9; k++) {
    const x = ax[6] + (rnd() - 0.5) * 0.24, z = az[6] + (rnd() - 0.5) * 0.24, R = 560 + rnd() * 420;
    splat(x, z, R, R * 0.24, R * 0.26, R * 0.1, 1);
    if (rnd() < 0.5) lava.push(x, z, R * 0.2);
  }
  for (let k = 0; k < 90; k++) splat(ax[7] + (rnd() - 0.5) * 0.36, az[7] + (rnd() - 0.5) * 0.36, 150 + rnd() * 110, 70 + rnd() * 110, 0, 0, 3);

  const flow = new Float32Array(M * M);
  for (let i = 0; i < M * M; i++) h[i] /= CELL;
  erode(h, flow, hard, 210000, rnd);
  for (let i = 0; i < M * M; i++) h[i] *= CELL;
  return { flow, lava: new Float32Array(lava) };
}

export interface Fine { height: Uint16Array; albedo: Int32Array; ao: Uint8Array; emis: Uint8Array; hMax: number }

const enc = (x: number) => (x <= 0 ? 0 : x >= 1 ? 255 : (Math.sqrt(x) * 255 + 0.5) | 0);
const DIRS = [1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1];

/** 24 m relief, occlusion and materials for rows [j0, j1); j0, j1 multiples of 4. */
export function fineRows(S: Setup, h: Float32Array, flow: Float32Array, river: Float32Array, lava: Float32Array, j0: number, j1: number): Fine {
  const { nz, cf } = S, m1 = M - 1, mk = N - 1, MG = 56, rows = j1 - j0, FR = rows + MG * 2;
  const F = new Float32Array(FR * N), c = new Float64Array(K), dc = new Float64Array(K), act = new Int32Array(9);
  // ── refine to 24 m with cubic interpolation and fine relief
  const ra = new Float32Array(N), rb = new Float32Array(N), rz = new Float32Array(N), rd = new Float32Array(N);
  const row = (j: number, o: Float32Array) => {
    const r = (j & m1) * M;
    for (let i = 0; i < M; i++) {
      o[i * 2] = h[r + i];
      o[i * 2 + 1] = (h[r + i] + h[r + ((i + 1) & m1)]) * 0.5625 - (h[r + ((i - 1) & m1)] + h[r + ((i + 2) & m1)]) * 0.0625;
    }
  };
  for (let jl = 0; jl < FR; jl++) {
    const j = (j0 - MG + jl) & mk, jj = j >> 1, v = j / N;
    row(jj, ra); row(jj + 1, rb); row(jj - 1, rz); row(jj + 2, rd);
    const yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K;
      for (let k = 0; k < K; k++) { const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy; c[k] = l; dc[k] = (r - l) / RC; }
      const ro0 = c[1] + (c[7] + c[6]) * 0.9 + c[3] * 0.6 + c[4] * 0.6 + c[0] * 0.42 + c[5] * 0.28 + c[2] * 0.1;
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        let y = j & 1 ? (ra[i] + rb[i]) * 0.5625 - (rz[i] + rd[i]) * 0.0625 : ra[i];
        if (y > -30) {
          const u = i / N, sx = ra[(i + 2) & mk] - ra[(i - 2) & mk], sz = rb[i] - rz[i];
          const sl = Math.min(1.4, Math.sqrt(sx * sx + sz * sz) / 96), land = smooth(1, 14, y);
          if (land > 0) {
            const q = 1 - Math.abs(nz.n(u * 256, v * 256, 256, 170)) * 1.4, q2 = 1 - Math.abs(nz.n(u * 600, v * 600, 600, 171)) * 1.4;
            y += ro0 * smooth(3, 60, y) * ((q - 0.55) * (4 + sl * 56) + (q2 - 0.55) * (2.4 + sl * 30));
            const w2 = c[2];
            if (w2 > 0.02) {
              const wa = nz.n(u * 14, v * 14, 14, 180) * 1.7 + nz.n(u * 40, v * 40, 40, 181) * 0.5;
              const am = 0.3 + 0.95 * smooth(-0.5, 0.5, nz.n(u * 9, v * 9, 9, 182) + 0.3 * nz.n(u * 60, v * 60, 60, 183));
              let p = u * 34 + v * 41 + wa; p -= Math.floor(p);
              const d1 = p < 0.74 ? smooth(0, 1, p / 0.74) * 0.4 + (p / 0.74) * 0.6 : 1 - (p - 0.74) / 0.26;
              let g = u * 97 + v * 71 + wa * 3.1; g -= Math.floor(g);
              const d2 = g < 0.7 ? g / 0.7 : 1 - (g - 0.7) / 0.3;
              y += smooth(0.02, 0.5, w2) * land * (1 - smooth(0.25, 0.6, sl)) * am * (d1 * 88 + d2 * 15);
            }
            if (c[3] > 0.02) y += c[3] * Math.min(1, sl * 1.4) * 8 * Math.sin(y * 0.135);
          }
          if (y > 0 && y < 12) y *= 0.3 + 0.0583 * y;
        }
        F[jl * N + i] = y;
        for (let k = 0; k < 8; k++) c[k] += dc[k];
      }
    }
  }

  // ── horizon ambient occlusion at 96 m
  const A = N / 4, a0 = j0 >> 2, aR = (rows >> 2) + 1, ao5 = new Float32Array(A * aR), ds = [1, 2, 4, 7, 12];
  for (let j = 0; j < aR; j++) for (let i = 0; i < A; i++) {
    const jl = MG + j * 4, y = F[jl * N + i * 4];
    let oc = 0;
    for (let k = 0; k < 16; k += 2) {
      let mx = 0;
      const X = DIRS[k], Z = DIRS[k + 1], iv = 1 / (4 * TEXEL * (X && Z ? 1.414 : 1));
      for (let q = 0; q < 5; q++) {
        const d = ds[q] * 4, s = ((F[(jl + Z * d) * N + ((i * 4 + X * d) & mk)] - y) * iv) / ds[q];
        if (s > mx) mx = s;
      }
      oc += mx / Math.sqrt(1 + mx * mx);
    }
    ao5[j * A + i] = 1 - (oc / 8) * 0.95;
  }
  void a0;

  // ── materials
  const S2 = rows * N, albedo = new Int32Array(S2), ao = new Uint8Array(S2), emis = new Uint8Array(S2), height = new Uint16Array(S2);
  let hMax = 0;
  for (let j = j0; j < j1; j++) {
    const v = j / N, jl = j - j0 + MG, r0 = jl * N, rU = r0 - N, rD = r0 + N, mj = (j >> 1) * M, ro = (j - j0) * N;
    const yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K;
      let na = 0;
      for (let k = 0; k < K; k++) {
        const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy;
        c[k] = l; dc[k] = (r - l) / RC;
        if (k < 9 && (l > 0.012 || r > 0.012)) act[na++] = k;
      }
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        const u = i / N, id = ro + i, y = F[r0 + i];
        const iL = (i - 1) & mk, iR = (i + 1) & mk;
        const gx = (F[r0 + iR] - F[r0 + iL]) / 48, gz = (F[rD + i] - F[rU + i]) / 48;
        const sl = Math.sqrt(gx * gx + gz * gz);
        const cur = (F[r0 + iR] + F[r0 + iL] + F[rD + i] + F[rU + i]) * 0.25 - y;
        const n1 = nz.n(u * 384, v * 384, 384, 200), n2 = nz.n(u * 88, v * 88, 88, 201), n3 = c[12];
        let hs = Math.imul(i * 374761393 + j * 668265263, 1274126177); hs = (hs ^ (hs >>> 13)) >>> 0;
        const rn = (hs & 1023) / 1023 - 0.5;
        const mi = mj + (i >> 1), fw = Math.min(1, Math.log(1 + flow[mi]) * 0.22), rvv = river[mi];
        const jit = 1 + rn * (0.22 + 0.2 * Math.min(1, sl)) + n1 * 0.16;
        let r = 0, g = 0, b = 0, mt = 0;
        const T = c[9];
        if (y > 0) {
          for (let q = 0; q < na; q++) {
            const k = act[q], w = c[k];
            if (w < 0.004) continue;
            let R: number, G: number, B: number, mm: number;
            if (k === 0) {
              const fo = smooth(-0.22, 0.12, n2 + n3 * 0.5 + fw * 0.25 + sl * 0.5 - rvv * 0.35 + n1 * 0.25), au = smooth(0.22, 0.6, n1 * 0.7 + n3 + rn * 0.8);
              R = 0.032 + au * 0.05; G = 0.047 + au * 0.018; B = 0.019 + au * 0.003;
              // meadow and patchwork fields on the flats
              const fx = u * 150 + n2 * 0.5, fz = v * 150 + n3 * 0.5, cx = Math.floor(fx), cz = Math.floor(fz);
              let hh = Math.imul(cx * 73856093 ^ cz * 19349663, 83492791); hh = (hh ^ (hh >>> 15)) >>> 0;
              const fv = (hh & 255) / 255, flat = 1 - smooth(0.06, 0.16, sl);
              const ed = Math.min(fx - cx, 1 - fx + cx, fz - cz, 1 - fz + cz) < 0.05 ? 0.72 : 1;
              const mr = 0.105 + flat * (fv > 0.62 ? 0.16 : fv * 0.05), mg = 0.135 + flat * (fv > 0.62 ? 0.075 : fv * 0.04 - 0.02), mb = 0.046 + flat * (fv > 0.62 ? 0.035 : 0);
              R = mr * ed * (1 - fo) + R * fo; G = mg * ed * (1 - fo) + G * fo; B = mb * ed * (1 - fo) + B * fo;
              mm = fo;
              const rk = smooth(0.62, 0.95, sl + n1 * 0.12);
              R += (0.2 - R) * rk; G += (0.187 - G) * rk; B += (0.165 - B) * rk; mm += (0.5 - mm) * rk;
            } else if (k === 1) {
              const rk = smooth(0.62, 1.0, sl + n1 * 0.2);
              R = 0.2 - 0.05 * rk; G = 0.185 - 0.03 * rk; B = 0.15 + 0.005 * rk; mm = 0.2 + 0.3 * rk;
            } else if (k === 2) {
              const rk = smooth(0.5, 0.8, sl + n1 * 0.1), cr = clamp(0.5 - cur * 0.08, 0, 1);
              R = 0.6 + cr * 0.12; G = 0.405 + cr * 0.1; B = 0.215 + cr * 0.08; mm = 0.02;
              R += (0.33 - R) * rk; G += (0.205 - G) * rk; B += (0.125 - B) * rk; mm += (0.5 - mm) * rk;
              const oa = smooth(0.35, 0.8, rvv + n1 * 0.2) * (1 - smooth(20, 60, y)) * 0.85;
              R += (0.06 - R) * oa; G += (0.09 - G) * oa; B += (0.025 - B) * oa; mm += (0.9 - mm) * oa;
            } else if (k === 3) {
              const s = y * 0.028 + n2 * 0.55 + n1 * 0.12, f = s - Math.floor(s), q = y * 0.0093 + n3 * 0.4, f2 = q - Math.floor(q);
              const band = smooth(0.1, 0.3, f) - smooth(0.55, 0.75, f);
              R = 0.4 + band * 0.18 - f2 * 0.08; G = 0.155 + band * 0.135 - f2 * 0.035; B = 0.078 + band * 0.09 - f2 * 0.015; mm = 0.5;
              const fl = 1 - smooth(0.12, 0.35, sl), sc = fl * smooth(-0.1, 0.35, n1 + n2);
              R += (0.44 - R) * fl * 0.55; G += (0.235 - G) * fl * 0.55; B += (0.13 - B) * fl * 0.55; mm -= fl * 0.36;
              R += (0.15 - R) * sc * 0.7; G += (0.14 - G) * sc * 0.7; B += (0.065 - B) * sc * 0.7;
            } else if (k === 4) {
              const va = clamp(0.5 + n1 * 0.7 + n2 * 0.5 + rn * 0.5, 0, 1);
              R = 0.026 + va * 0.036; G = 0.046 + va * 0.044; B = 0.015 + va * 0.015; mm = 1;
              const rk = smooth(0.85, 1.25, sl + n1 * 0.15);
              R += (0.075 - R) * rk; G += (0.068 - G) * rk; B += (0.055 - B) * rk; mm += (0.5 - mm) * rk;
            } else if (k === 5) {
              const va = clamp(0.5 + n2 * 0.7 + n1 * 0.35, 0, 1);
              R = 0.3 + va * 0.15; G = 0.235 + va * 0.095; B = 0.095 + va * 0.045; mm = 0.08;
              const tr = smooth(0.12, 0.34, n1 * 0.7 + rn * 1.1 + rvv * 0.5 + n3 * 0.3 - 0.12) * 0.85;
              R += (0.07 - R) * tr; G += (0.085 - G) * tr; B += (0.03 - B) * tr; mm += (0.9 - mm) * tr;
              const rk = smooth(0.42, 0.75, sl + n1 * 0.1);
              R += (0.34 - R) * rk; G += (0.215 - G) * rk; B += (0.135 - B) * rk; mm += (0.5 - mm) * rk;
            } else if (k === 6) {
              const va = clamp(0.5 + n2 + n1 * 0.4, 0, 1);
              R = 0.034 + va * 0.066; G = 0.032 + va * 0.06; B = 0.032 + va * 0.055; mm = 0.42;
              const mo = smooth(0.1, 0.4, n3 + n1 * 0.4) * (1 - smooth(120, 420, y)) * (1 - smooth(0.3, 0.7, sl)) * 0.75;
              R += (0.1 - R) * mo; G += (0.125 - G) * mo; B += (0.035 - B) * mo;
            } else {
              const gr = 1 - smooth(0.5, 0.9, sl + n1 * 0.18);
              R = 0.17 + gr * -0.095 + n2 * 0.015; G = 0.165 - gr * 0.062; B = 0.158 - gr * 0.115; mm = 0.5 - gr * 0.25;
              const fo = gr * smooth(0.0, 0.3, n2 + n1 * 0.4 + 0.1) * (1 - smooth(260, 480, y)) * 0.85;
              R += (0.032 - R) * fo; G += (0.05 - G) * fo; B += (0.022 - B) * fo; mm += (1 - mm) * fo;
            }
            r += R * w; g += G * w; b += B * w; mt += mm * w;
          }
          // gullies: darker, scree-streaked
          const gl = (1 - fw * smooth(0.25, 0.8, sl) * 0.3) * jit * clamp(1 - cur * 0.028, 0.66, 1.28) * (1 + 0.09 * smooth(0.4, 0.9, sl) * Math.sin(y * 0.062 + n2 * 4));
          r *= gl; g *= gl; b *= gl;
          // beaches and wet shoreline
          const bc = (1 - smooth(3.5, 9 + n1 * 3, y)) * (1 - smooth(0.2, 0.5, sl)) * (1 - c[1]);
          if (bc > 0) {
            const tp = c[4], as = c[6], de = c[2], rs = 0.36 + tp * 0.42 - as * 0.3 + de * 0.2, gs = 0.315 + tp * 0.38 - as * 0.255 + de * 0.08, bs = 0.235 + tp * 0.32 - as * 0.175;
            r += (rs - r) * bc; g += (gs - g) * bc; b += (bs - b) * bc; mt *= 1 - bc;
          }
          const wt = 1 - 0.45 * (1 - smooth(0.2, 1.6, y));
          r *= wt; g *= wt; b *= wt;
          // snow line from real lapse rate
          const tc = c[13] - 0.0065 * y + n2 * 4 + n1 * 1.6;
          const sn = smooth(0.5, -4, tc) * (1 - smooth(0.82, 1.35, sl + n1 * 0.22 - cur * 0.03));
          if (sn > 0) {
            const ic = c[1] * smooth(0.15, 0.45, -n2 + n1 * 0.4) * (1 - smooth(0.1, 0.4, sl)) * 0.6;
            const sr = 0.83 - ic * 0.4, sg = 0.87 - ic * 0.21, sb = 0.93 - ic * 0.1;
            r += (sr - r) * sn; g += (sg - g) * sn; b += (sb - b) * sn; mt += (0.1 - mt) * sn;
          }
        } else {
          const ice = smooth(0.24, 0.12, T + n3 * 0.05) * smooth(-90, -20, y), d = smooth(-26, -1, y);
          const co = c[4] * smooth(0, 0.3, n1 + n2 * 0.5);
          const tq = (0.3 + 0.7 * smooth(0.05, 0.4, c[4])) * (1 - c[6] * 0.6);
          r = (0.2 + 0.32 * d) * (1 - co * 0.55) * tq; g = (0.2 + 0.27 * d) * (1 - co * 0.3) * tq; b = (0.15 + 0.2 * d) * (1 - co * 0.1) * tq;
          const cr = smooth(0.02, 0.06, Math.abs(n2 + n1 * 0.3)) * 0.5 + 0.5;
          r += (0.5 * cr + 0.12 - r) * ice; g += (0.64 * cr + 0.12 - g) * ice; b += (0.74 * cr + 0.12 - b) * ice;
          mt = ice;
        }
        // lava and vents
        if (c[6] > 0.25) {
          let e = 0;
          for (let k = 0; k < lava.length; k += 3) {
            let dx = u - lava[k], dz = v - lava[k + 1];
            dx -= Math.round(dx); dz -= Math.round(dz);
            const q = (Math.sqrt(dx * dx + dz * dz) * WORLD) / lava[k + 2];
            if (q < 0.62) e = Math.max(e, smooth(0.62, 0.3, q + n1 * 0.2));
            else if (q < 9 && lava[k + 2] > 300) e = Math.max(e, smooth(0.035, 0.0, Math.abs(n2 + n1 * 0.22)) * smooth(9, 1.5, q) * 0.8);
          }
          if (e > 0.02 && y > 3) { emis[id] = Math.min(255, e * 235 * (0.55 + 0.45 * n1 + 0.4)); r *= 1 - e * 0.6; g *= 1 - e * 0.6; b *= 1 - e * 0.6; }
        }
        const px = i / 4, pz = (j - j0) / 4, qx = px | 0, qz = pz | 0, fx = px - qx, fz = pz - qz, q0 = qz * A, q1 = q0 + A, x1 = (qx + 1) & (A - 1);
        const e0 = ao5[q0 + qx] * (1 - fx) + ao5[q0 + x1] * fx, e1 = ao5[q1 + qx] * (1 - fx) + ao5[q1 + x1] * fx;
        let oc = 1;
        if (y > 0) {
          // horizon x cavity x hemispheric sky, stored in the albedo so shading needs one fetch
          const ny = 1 / Math.sqrt(1 + sl * sl);
          oc = clamp((e0 + (e1 - e0) * fz) * clamp(1 - cur * 0.075, 0.5, 1.22) * (0.42 + 0.58 * ny) * (1 - (gx * 0.62 + gz * 0.5) * ny * 0.24), 0.08, 1.2);
          r *= oc; g *= oc; b *= oc;
        }
        ao[id] = oc * 212;
        albedo[id] = enc(r) | (enc(g) << 8) | (enc(b) << 16) | (clamp((mt * 255) | 0, 0, 255) << 24);
        // occlusion: horizon + local cavity
        height[id] = clamp(Math.round((y + H_OFF) / H_SCALE), 0, 65535);
        if (y > hMax) hMax = y;
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { height, albedo, ao, emis, hMax };
}

/** Settlements, tactical chart and packing. */
export function finish(S: Setup, w: Fine): WorldData {
  const { seed, ax, az, cf } = S, { height, albedo, ao, emis, hMax } = w, mk = N - 1, rnd = mulberry(seed ^ 0x1b873593), c = new Float32Array(K);
  const F = (id: number) => height[id] * H_SCALE - H_OFF;
  const towns: number[] = [];
  for (let t = 0; t < 9000 && towns.length < 104; t++) {
    const i = (rnd() * N) | 0, j = (rnd() * N) | 0, y = F(j * N + i);
    if (y < 2.5 || y > 90) continue;
    climateAt(cf, i / N, j / N, c);
    if (c[1] + c[2] * 0.6 + c[6] + c[8] > 0.45) continue;
    if (Math.abs(F(j * N + ((i + 6) & mk)) - F(j * N + ((i - 6) & mk))) + Math.abs(F(((j + 6) & mk) * N + i) - F(((j - 6) & mk) * N + i)) > 42) continue;
    let near = false, ok = true;
    for (let k = 0; k < 8; k++) if (F(((j + DIRS[k * 2 + 1] * 22) & mk) * N + ((i + DIRS[k * 2] * 22) & mk)) < 0) near = true;
    if (!near && rnd() < 0.8) continue;
    for (let k = 0; k < towns.length; k += 2) {
      let dx = i * TEXEL - towns[k], dz = j * TEXEL - towns[k + 1];
      dx -= WORLD * Math.round(dx / WORLD); dz -= WORLD * Math.round(dz / WORLD);
      if (dx * dx + dz * dz < 2300 * 2300) { ok = false; break; }
    }
    if (!ok) continue;
    towns.push(i * TEXEL, j * TEXEL);
    const an = rnd() * 3.1416, ca = Math.cos(an), sa = Math.sin(an), cnt = 40 + rnd() * 120, sz = 4 + rnd() * 9;
    for (let k = 0; k < cnt; k++) {
      const gx = Math.round((rnd() + rnd() + rnd() - 1.5) * sz) * 2, gz = Math.round((rnd() + rnd() + rnd() - 1.5) * sz);
      const X = (i + Math.round(gx * ca - gz * sa)) & mk, Z = (j + Math.round(gx * sa + gz * ca)) & mk, id = Z * N + X;
      if (F(id) < 1.5) continue;
      emis[id] = Math.max(emis[id], 70 + rnd() * 185);
      const q = rnd(), rr = q < 0.4 ? 150 : 178, gg = q < 0.4 ? 104 : 172, bb = q < 0.4 ? 82 : 162;
      albedo[id] = rr | (gg << 8) | (bb << 16) | (60 << 24);
    }
  }

  // ── tactical chart with analytically anti-aliased coast and contour lines
  const topo = new Uint8ClampedArray(1024 * 1024 * 4);
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
    const id = j * 2 * N + i * 2, y = F(id), o = (j * 1024 + i) * 4;
    const gx = (F(j * 2 * N + ((i * 2 + 2) & mk)) - F(j * 2 * N + ((i * 2 - 2) & mk))) / 96, gz = (F(((j * 2 + 2) & mk) * N + i * 2) - F(((j * 2 - 2) & mk) * N + i * 2)) / 96;
    const gr = Math.sqrt(gx * gx + gz * gz) + 0.004, coast = 1 - smooth(0.4, 1.5, Math.abs(y) / (gr * 48));
    let r: number, g: number, b: number;
    if (y > 0) {
      const a = albedo[id], a2 = albedo[id + 1], sh = clamp(0.84 + (gx + gz) * -0.42, 0.45, 1.3);
      const k = y / 100, line = (1 - smooth(0.25, 1.15, (Math.abs(k - Math.round(k)) * 100) / (gr * 48))) * (Math.round(k) % 5 === 0 ? 0.4 : 0.17) * smooth(0.02, 0.08, gr), el = Math.min(1, y / 2200);
      r = (((a & 255) + (a2 & 255)) * 0.36 + 14 + el * 30) * sh * (1 - line); g = ((((a >> 8) & 255) + ((a2 >> 8) & 255)) * 0.38 + 20 + el * 28) * sh * (1 - line); b = ((((a >> 16) & 255) + ((a2 >> 16) & 255)) * 0.36 + 22 + el * 30) * sh * (1 - line);
    } else {
      const d = Math.min(1, Math.sqrt(-y / 380)), ic = ((albedo[id] >>> 24) & 255) / 255;
      r = 40 - d * 32 + ic * 120; g = 96 - d * 70 + ic * 90; b = 118 - d * 74 + ic * 80;
    }
    topo[o] = r + (196 - r) * coast * 0.75; topo[o + 1] = g + (216 - g) * coast * 0.75; topo[o + 2] = b + (208 - b) * coast * 0.75; topo[o + 3] = 255;
  }
  const cl = new Uint8Array(CL * CL * 10);
  for (let i = 0; i < CL * CL; i++) {
    for (let k = 0; k < 7; k++) cl[i * 10 + k] = cf[i * K + k] * 255;
    cl[i * 10 + 7] = Math.min(255, (cf[i * K + 7] + cf[i * K + 8]) * 255);
    cl[i * 10 + 8] = clamp(cf[i * K + 9], 0, 1) * 255;
    cl[i * 10 + 9] = clamp(cf[i * K + 10], 0, 1) * 255;
  }
  const spawn = new Float32Array(16);
  for (let k = 0; k < 8; k++) { spawn[k * 2] = (((ax[k] % 1) + 1) % 1) * WORLD; spawn[k * 2 + 1] = (((az[k] % 1) + 1) % 1) * WORLD; }
  return { seed, height, albedo, ao, emis, climate: cl, spawn, topo, towns: new Float32Array(towns), hMax };
}

/** Single-threaded convenience wrapper used by tests. */
export function generateWorld(seed: number, progress: (p: number, msg: string) => void): WorldData {
  const S = setup(seed);
  progress(0.1, "relief");
  const m = macroRows(S, 0, M);
  progress(0.4, "erosion");
  const { flow, lava } = carve(S, m.h, m.hard);
  progress(0.6, "materials");
  return finish(S, fineRows(S, m.h, flow, m.river, lava, 0, N));
}
export const MACRO = M;
