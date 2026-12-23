// Deterministic twenty-biome world: climate fields -> macro relief -> hydraulic
// erosion -> lakes -> fine relief -> materials. Runs once, inside workers.
import { BF, BIOME, BLUT, CLW, NB } from "./biomes";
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
  /** CL*CL*CLW: biome weights, temperature, humidity. */
  climate: Uint8Array;
  /** A spawn point in the heart of every biome: x, z. */
  spawn: Float32Array;
  /** 1024*1024 RGBA chart for the tactical map. */
  topo: Uint8ClampedArray;
  /** Settlement centres x, z pairs. */
  towns: Float32Array;
  hMax: number;
  /** Two 256 x 256 x 4 float maps of water optics: scatter RGB + absorption, then calm, living light, spare, spare. */
  water: Float32Array;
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

function baseElev(c: number): number {
  if (c < 0.2) return -260 + (c / 0.2) * 130;
  if (c < 0.34) return -130 + ((c - 0.2) / 0.14) * 96;
  if (c < 0.42) return -34 + ((c - 0.34) / 0.08) * 42;
  if (c < 0.55) return 8 + ((c - 0.42) / 0.13) * 66;
  return 74 + Math.min(1, (c - 0.55) / 0.45) * 170;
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

export interface Setup { seed: number; nz: TileNoise; ax: Float64Array; az: Float64Array; cf: Float32Array; act: Uint8Array; na: Uint8Array }
/** Channels per climate cell: biome weights, T, M, C, a low-frequency noise and deg C at sea level. */
const cT = NB, cM = NB + 1, cC = NB + 2, cN = NB + 3, cD = NB + 4, K = NB + 5;
const RC = N / CL, RM = M / CL;

/** Anchors and climate fields. Cheap enough to recompute in every worker. */
export function setup(seed: number): Setup {
  const nz = new TileNoise(seed), rnd = mulberry(seed ^ 0x5bd1e995);
  // regions sit on a jittered 5 x 4 torus whose neighbours are plausible neighbours; the noise below makes their borders organic
  const flipX = rnd() < 0.5, flipZ = rnd() < 0.5, ax = new Float64Array(NB), az = new Float64Array(NB);
  for (let k = 0; k < NB; k++) { const [i, j] = BIOME[k].at, c = flipX ? 4 - i : i, r = flipZ ? 3 - j : j; ax[k] = (c + 0.5 + (rnd() - 0.5) * 0.24) / 5; az[k] = (r + 0.5 + (rnd() - 0.5) * 0.24) / 4; }
  const cf = new Float32Array(CL * CL * K), act = new Uint8Array(CL * CL * NB), na = new Uint8Array(CL * CL), D = new Float64Array(NB), F = new Float64Array(5);
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const u = i / CL, v = j / CL, o = (j * CL + i) * K;
    const wu = u + 0.05 * nz.fbm(u, v, 5, 4, 31) + 0.012 * nz.fbm(u, v, 26, 3, 33), wv = v + 0.05 * nz.fbm(u, v, 5, 4, 36) + 0.012 * nz.fbm(u, v, 26, 3, 38);
    // five climate fields: temperature, moisture, continentalness, geology, regional latitude
    F.fill(0); let s = 0;
    for (let k = 0; k < NB; k++) {
      let dx = wu - ax[k], dz = wv - az[k]; dx -= Math.round(dx); dz -= Math.round(dz);
      const d2 = (D[k] = dx * dx * 25 + dz * dz * 16), e = Math.exp(-d2 * 3.6) + 1e-7, t = BIOME[k]; s += e; F[0] += e * t.T; F[1] += e * t.M; F[2] += e * t.C; F[3] += e * t.G; F[4] += e * t.L;
    }
    const T = F[0] / s + 0.05 * nz.fbm(u, v, 9, 4, 41), H = F[1] / s + 0.07 * nz.fbm(u, v, 10, 4, 46), C = F[2] / s + 0.13 * nz.fbm(u, v, 10, 5, 51), G = F[3] / s + 0.1 * nz.fbm(u, v, 8, 3, 56), L = F[4] / s + 0.05 * nz.fbm(u, v, 7, 3, 58);
    let ws = 0;
    for (let k = 0; k < NB; k++) {
      const t = BIOME[k], a = (T - t.T) / 0.2, b = (H - t.M) / 0.26, c = (C - t.C) / 0.26, d = (G - t.G) / 0.4, e = (L - t.L) / 0.34;
      const w = Math.exp(-(D[k] * 7.4 + (a * a + b * b + c * c + d * d + e * e) * 0.32)); cf[o + k] = w; ws += w;
    }
    for (let k = 0; k < NB; k++) cf[o + k] /= ws;
    cf[o + cT] = T; cf[o + cM] = H; cf[o + cC] = C; cf[o + cN] = nz.n(u * 24, v * 24, 24, 202); cf[o + cD] = seaTemp(T);
  }
  // biomes that matter between a cell and its neighbours, so the inner loops skip the rest
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) { const q = j * CL + i; let n = 0; for (let k = 0; k < NB; k++) { let m = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m = Math.max(m, cf[(((j + b) & 255) * CL + ((i + a) & 255)) * K + k]); if (m > 0.01) act[q * NB + n++] = k; } na[q] = n; }
  return { seed, nz, ax, az, cf, act, na };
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

/** Relief of one biome above the base elevation, metres; also its valley width and rock hardness in `o`. */
function relief(k: number, nz: TileNoise, U: number, V: number, o: Float64Array): number {
  switch (k) {
    case 0: { const a = nz.fbm(U, V, 12, 5, 60) * 0.6 + 0.5, b = nz.ridged(U, V, 9, 5, 66); o[0] = 0.17; o[1] = 0.9; return a * a * 230 + b * b * 620 - 20; }
    case 1: { const m = smooth(-0.32, 0.25, nz.fbm(U, V, 6, 3, 75)), r = nz.ridged(U, V, 9, 6, 70); o[0] = 0.2; o[1] = 1; return m * Math.pow(r, 1.45) * 2900 + (1 - m) * (30 + nz.fbm(U, V, 16, 3, 78) * 40) + 10; }
    case 2: { const q = smooth(0.27, 0.42, nz.fbm(U, V, 16, 4, 84)); o[0] = 0.04; o[1] = 0.35; return 30 + nz.fbm(U, V, 7, 3, 80) * 60 + q * (150 + 300 * nz.ridged(U, V, 30, 3, 88)); }
    case 3: { const x = (nz.fbm(U, V, 11, 5, 90) * 0.82 + 0.5) * 4.6, f = Math.floor(x), r = x - f; o[0] = 0.05; o[1] = 0.6; return ((f + smooth(0.66, 0.82, r) + r * 0.08) / 4.6) * 940 - 130; }
    case 4: { const n = nz.fbm(U, V, 12, 5, 100) + 0.02; o[0] = 0.06; o[1] = 1; return n > 0 ? Math.pow(n, 1.12) * 1250 : n * 190; }
    case 5: o[0] = 0.2; o[1] = 0.6; return 20 + nz.fbm(U, V, 8, 4, 110) * 60 + smooth(0.06, 0.105, nz.fbm(U, V, 7, 4, 114)) * (210 + nz.fbm(U, V, 20, 2, 116) * 24) + smooth(0.33, 0.42, nz.fbm(U, V, 26, 3, 118)) * 95;
    case 6: o[0] = 0.06; o[1] = 0.6; return nz.billow(U, V, 12, 6, 120) * 900 - 110 + nz.ridged(U, V, 14, 4, 124) * 230;
    case 7: o[0] = 0.14; o[1] = 1; return Math.pow(nz.ridged(U, V, 9, 6, 130), 1.2) * 2450 - 400;
    case 8: { const a = nz.fbm(U, V, 13, 5, 230) * 0.6 + 0.5, b = nz.ridged(U, V, 10, 5, 234); o[0] = 0.2; o[1] = 0.8; return a * 230 + Math.pow(b, 1.7) * 980 - 60; }
    case 9: { const n = nz.fbm(U, V, 13, 5, 240) + 0.06, q = smooth(0, 0.035, n); o[0] = 0.05; o[1] = 0.5; return q * (95 + n * 520 + nz.ridged(U, V, 24, 3, 244) * 90) - (1 - q) * 60; }
    case 10: { const r = nz.ridged(U, V, 9, 6, 250), m = smooth(-0.35, 0.2, nz.fbm(U, V, 6, 3, 254)); o[0] = 0.13; o[1] = 1; return 260 + (0.35 + 0.65 * m) * Math.pow(r, 1.35) * 3700; }
    case 11: { const n = nz.fbm(U, V, 14, 4, 260) - 0.07; o[0] = 0.04; o[1] = 0.8; return n > 0 ? Math.pow(n, 1.1) * 620 : n * 95; }
    case 12: o[0] = 0.22; o[1] = 0.7; return 30 + (nz.fbm(U, V, 12, 4, 270) + 0.4) * 150 + smooth(0.6, 0.85, nz.ridged(U, V, 8, 4, 274)) * 260;
    case 13: { const r = nz.ridged(U, V, 10, 6, 280); o[0] = 0.24; o[1] = 0.9; return Math.pow(r, 3) * 3700 + nz.fbm(U, V, 14, 4, 284) * 130 - 40; }
    case 14: o[0] = 0.16; o[1] = 0.5; return 40 + (nz.fbm(U, V, 12, 4, 290) + 0.45) * 150 + Math.pow(nz.ridged(U, V, 9, 4, 294), 2) * 330;
    case 15: o[0] = 0.02; o[1] = 0.2; return -60 + smooth(0.62, 0.95, nz.ridged(U, V, 12, 5, 300)) * 900;
    case 16: { const q = nz.billow(U, V, 13, 5, 310); o[0] = 0.26; o[1] = 0.45; return q * 1150 - 170 + nz.ridged(U, V, 10, 4, 314) * 300; }
    case 17: { const a = nz.fbm(U, V, 12, 5, 320) * 0.6 + 0.5, b = nz.ridged(U, V, 9, 5, 324); o[0] = 0.22; o[1] = 0.9; return a * 190 + b * b * 900 - 50; }
    case 18: o[0] = 0.1; o[1] = 0.8; return -40 + (nz.fbm(U, V, 16, 4, 330) + 0.3) * 46;
    default: o[0] = 0.02; o[1] = 0.8; return -40 + smooth(0.3, 0.36, nz.fbm(U, V, 7, 4, 340)) * 200 + nz.fbm(U, V, 12, 3, 344) * 40;
  }
}

/** Macro relief for rows [j0, j1) of the 48 m grid. */
export function macroRows(S: Setup, j0: number, j1: number): Macro {
  const { nz, cf, act, na } = S, rows = j1 - j0, h = new Float32Array(rows * M), hard = new Float32Array(rows * M), river = new Float32Array(rows * M), c = new Float64Array(K), dc = new Float64Array(K), o = new Float64Array(2);
  for (let j = j0; j < j1; j++) {
    const v = j / M, yc = j / RM, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K, q = (iy & 255) * CL + ci, n = na[q];
      for (let k = 0; k < K; k++) { const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy; c[k] = l; dc[k] = (r - l) / RM; }
      for (let i = ci * RM, ie = i + RM; i < ie; i++) {
        const u = i / M, id = (j - j0) * M + i, U = u + nz.n(u * 8, v * 8, 8, 3) * 0.012 + nz.n(u * 32, v * 32, 32, 4) * 0.0028, V = v + nz.n(u * 8, v * 8, 8, 5) * 0.012 + nz.n(u * 32, v * 32, 32, 6) * 0.0028, rv = Math.abs(nz.fbm(U, V, 7, 3, 40)) * 1.5;
        let rel = 0, vw = 0, hd = 0, rf = 0;
        for (let t = 0; t < n; t++) { const k = act[q * NB + t], w = c[k]; if (w < 0.006) continue; rel += w * relief(k, nz, U, V, o); vw += w * o[0]; hd += w * o[1]; rf += w * BIOME[k].river; }
        let y = baseElev(c[cC]) + rel;
        // the salt pan is dead level, with a few rocky islands
        const salt = smooth(0.4, 0.62, c[15]); if (salt > 0) y += (9 + 95 * smooth(0.5, 0.75, nz.fbm(U, V, 40, 3, 350)) - y) * salt;
        if (y > 0) {
          const rw = 0.75 + 0.5 * (nz.n(u * 12, v * 12, 12, 150) + 0.5), t = smooth(0.012, vw + 0.03, rv), fl = 5 + 16 * t;
          if (y > fl && salt < 1) y = fl + (y - fl) * (t + (1 - t) * Math.max(salt, 1 - rf));
          y -= (1 - smooth(0.011 * rw, 0.022 * rw, rv)) * rf * (1 - salt) * (y + 7);
          river[id] = (1 - smooth(0.02, 0.09, rv)) * rf;
        }
        h[id] = y; hard[id] = hd * (1 - salt);
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { h, hard, river };
}

/** Still water above sea level: x, z, radius, surface height, biome, phase of the shoreline. */
const LF = 6;
/** Lakes per biome: how many, smallest and largest radius in metres. */
const LAKES: Record<number, [number, number, number]> = { 10: [16, 300, 760], 2: [12, 170, 360], 6: [10, 110, 240], 13: [9, 420, 1000], 17: [18, 240, 820], 16: [8, 200, 480], 8: [8, 180, 380], 1: [8, 260, 700], 0: [6, 200, 480], 5: [6, 200, 420] };
export interface Carved { flow: Float32Array; lava: Float32Array; lakes: Float32Array; lk: Uint8Array }

/** Landmark features, hydraulic erosion and lakes on the assembled 48 m grid. */
export function carve(S: Setup, h: Float32Array, hard: Float32Array): Carved {
  const { nz, ax, az, cf } = S, rnd = mulberry(S.seed ^ 0x3c6ef372), lava: number[] = [], m1 = M - 1;
  const splat = (x: number, z: number, R: number, H: number, rc: number, dep: number, kind: number) => {
    const n = Math.ceil(R / CELL), cx = Math.round(x * M), cz = Math.round(z * M), s = rnd() * 9;
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const X = (cx + a) & m1, Z = (cz + b) & m1, id = Z * M + X, an = Math.atan2(b, a), wob = kind === 3 ? 0 : 0.1 * Math.sin(an * 3 + s) + 0.06 * Math.sin(an * 7 + s * 2.3) + 0.1 * nz.n((X / M) * 48, (Z / M) * 48, 48, 160), r = (Math.hypot(a, b) * CELL) / (R * (1 + wob));
      if (r >= 1) continue;
      const m = smooth(1, 0.72, r);
      if (kind === 2) {
        const ring = 1 - Math.abs(r - 0.62) / 0.13, y = ring > 0 ? ring * 13 - 2.5 + 3 * nz.n((X / M) * 60, (Z / M) * 60, 60, 161) : r < 0.62 ? -7 : -14 - (r - 0.7) * 260;
        h[id] = h[id] * (1 - m) + y * m;
      } else if (kind === 3) { if (h[id] > -120 && h[id] < 25) h[id] = Math.max(h[id], H * Math.pow(smooth(1, 0.3, r), 1.5) - 9); }
      else {
        const e = (Math.exp(-2.7 * r) - 0.0672) / 0.9328, q = r * R; let y = H * e;
        if (q < rc) { const rim = H * ((Math.exp((-2.7 * rc) / R) - 0.0672) / 0.9328); y = rim - dep * smooth(1, 0.35, q / rc); }
        h[id] = Math.max(h[id] * (1 - m * 0.6), Math.min(h[id], 60) * (1 - m) + Math.max(h[id] * 0.25, -18) * m + y); hard[id] *= 0.7;
      }
    }
  };
  splat(ax[4], az[4], 3900, 1350, 620, 380, 0); splat(ax[4] + 0.06, az[4] - 0.045, 2500, 760, 330, 170, 0); splat(ax[4] - 0.055, az[4] + 0.05, 2100, 560, 260, 120, 0);
  for (const k of [4, 11]) for (let q = 0; q < 6; q++) { const a = q * 1.05 + rnd(), d = 0.05 + rnd() * 0.035; splat(ax[k] + Math.cos(a) * d * 1.1, az[k] + Math.sin(a) * d * 1.25, 1000 + rnd() * 900, 0, 0, 0, 2); }
  splat(ax[11], az[11], 2100, 0, 0, 0, 2);
  splat(ax[6], az[6], 4600, 1900, 560, 300, 0); lava.push(ax[6], az[6], 560);
  splat(ax[6] - 0.055, az[6] + 0.05, 2300, 700, 310, 160, 0); lava.push(ax[6] - 0.055, az[6] + 0.05, 310);
  for (let k = 0; k < 9; k++) { const x = ax[6] + (rnd() - 0.5) * 0.17, z = az[6] + (rnd() - 0.5) * 0.2, R = 520 + rnd() * 380; splat(x, z, R, R * 0.26, R * 0.26, R * 0.1, 1); if (rnd() < 0.6) lava.push(x, z, R * 0.2); }
  for (const k of [7, 9]) for (let q = 0; q < 56; q++) splat(ax[k] + (rnd() - 0.5) * 0.2, az[k] + (rnd() - 0.5) * 0.24, 140 + rnd() * 110, 70 + rnd() * 120, 0, 0, 3);

  const flow = new Float32Array(M * M);
  for (let i = 0; i < M * M; i++) h[i] /= CELL;
  erode(h, flow, hard, 200000, rnd);
  for (let i = 0; i < M * M; i++) h[i] *= CELL;

  // lakes run downhill to the nearest hollow and level it
  const lakes: number[] = [], lk = new Uint8Array(M * M);
  for (const key of Object.keys(LAKES)) {
    const k = +key, [n, r0, r1] = LAKES[k];
    for (let q = 0, tries = 0; q < n && tries < n * 9 && lakes.length < 250 * LF; tries++) {
      let x = Math.round((ax[k] + (rnd() - 0.5) * 0.17 + 1) * M) & m1, z = Math.round((az[k] + (rnd() - 0.5) * 0.21 + 1) * M) & m1;
      if (cf[(((z / RM) | 0) * CL + ((x / RM) | 0)) * K + k] < 0.55) continue;
      for (let t = 0; t < 26; t++) { let bx = x, bz = z, bh = h[z * M + x]; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = (x + a) & m1, Z = (z + b) & m1; if (h[Z * M + X] < bh) { bh = h[Z * M + X]; bx = X; bz = Z; } } if (bx === x && bz === z) break; x = bx; z = bz; }
      const lv = h[z * M + x] + 5, R = r0 + (r1 - r0) * rnd() ** 1.5; if (lv < 9 || lk[z * M + x]) continue; q++;
      const w = Math.ceil((R * 1.7) / CELL), id = lakes.length / LF + 1, ph = rnd() * 9; lakes.push(x * CELL, z * CELL, R, lv, k, ph);
      for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) {
        const X = (x + a) & m1, Z = (z + b) & m1, i = Z * M + X, an = Math.atan2(b, a), r = (Math.hypot(a, b) * CELL) / (R * (1 + 0.16 * Math.sin(an * 2 + ph) + 0.1 * Math.sin(an * 5 + ph * 2))); if (r > 1.45) continue;
        if (r < 1.12) { h[i] = lv; lk[i] = id; } else h[i] += (Math.max(h[i], lv + (r - 1.12) * 90) - h[i]) * smooth(1.5, 1.15, r);
      }
    }
  }
  return { flow, lava: new Float32Array(lava), lakes: new Float32Array(lakes), lk };
}

export interface Fine { height: Uint16Array; albedo: Int32Array; ao: Uint8Array; emis: Uint8Array; hMax: number }

const enc = (x: number) => (x <= 0 ? 0 : x >= 1 ? 255 : (Math.sqrt(x) * 255 + 0.5) | 0);
const DIRS = [1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1];
const hash2 = (x: number, y: number, s: number): number => { let h = Math.imul(x * 374761393 + y * 668265263 + s * 144665, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1911520717); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Tallest column standing over a point: jittered cells of a periodic grid, radius r0..r1 in cells, edge softness, wobble of the outline. */
function columns(nz: TileNoise, u: number, v: number, f: number, r0: number, r1: number, soft: number, seed: number): number {
  const x = u * f, y = v * f, cx = Math.floor(x), cy = Math.floor(y), wob = 1 + 0.3 * nz.n(u * f * 2.6 % (f * 2), v * f * 2.6 % (f * 2), 256, seed); let best = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const X = (cx + a + f) % f, Y = (cy + b + f) % f, p = hash2(X, Y, seed), q = hash2(X, Y, seed + 1), dx = cx + a + 0.2 + 0.6 * p - x, dy = cy + b + 0.2 + 0.6 * q - y, r = r0 + (r1 - r0) * hash2(X, Y, seed + 2), d = (Math.sqrt(dx * dx + dy * dy) * wob) / r;
    if (d < 1) { const t = smooth(1, 1 - soft, d) * (0.42 + 0.58 * hash2(X, Y, seed + 3)); if (t > best) best = t; }
  }
  return best;
}
/** Smooth lookup in a ring of colours. */
const ring = (P: number[][], t: number, o: number[]): void => { const n = P.length, x = (t - Math.floor(t)) * n, i = x | 0, f = smooth(0.32, 0.68, x - i), a = P[i], b = P[(i + 1) % n]; o[0] = a[0] + (b[0] - a[0]) * f; o[1] = a[1] + (b[1] - a[1]) * f; o[2] = a[2] + (b[2] - a[2]) * f; };
const STRATA = [[0.6, 0.15, 0.05], [0.72, 0.52, 0.34], [0.5, 0.13, 0.05], [0.64, 0.31, 0.1], [0.42, 0.1, 0.045], [0.68, 0.24, 0.09], [0.76, 0.6, 0.43]];
const RHYOLITE = [[0.74, 0.5, 0.09], [0.5, 0.12, 0.05], [0.64, 0.36, 0.12], [0.3, 0.56, 0.5], [0.66, 0.4, 0.31], [0.72, 0.6, 0.22], [0.4, 0.17, 0.12]];
const LAKE: Record<number, number[]> = { 10: [0.1, 0.52, 0.45], 2: [0.03, 0.22, 0.17], 6: [0.07, 0.44, 0.42], 13: [0.24, 0.6, 0.62], 17: [0.008, 0.03, 0.06], 16: [0.2, 0.55, 0.6], 8: [0.05, 0.27, 0.18], 1: [0.12, 0.42, 0.62], 0: [0.012, 0.055, 0.085], 5: [0.04, 0.13, 0.12] };

/** 24 m relief, occlusion and materials for rows [j0, j1); j0, j1 multiples of 4. */
export function fineRows(S: Setup, h: Float32Array, C: Carved, river: Float32Array, j0: number, j1: number): Fine {
  const { nz, cf, act, na } = S, { flow, lava, lakes, lk } = C, m1 = M - 1, mk = N - 1, MG = 56, rows = j1 - j0, FR = rows + MG * 2, F = new Float32Array(FR * N), c = new Float64Array(K), dc = new Float64Array(K);
  // ── refine to 24 m with cubic interpolation and fine relief
  const ra = new Float32Array(N), rb = new Float32Array(N), rz = new Float32Array(N), rd = new Float32Array(N);
  const row = (j: number, o: Float32Array) => { const r = (j & m1) * M; for (let i = 0; i < M; i++) { o[i * 2] = h[r + i]; o[i * 2 + 1] = (h[r + i] + h[r + ((i + 1) & m1)]) * 0.5625 - (h[r + ((i - 1) & m1)] + h[r + ((i + 2) & m1)]) * 0.0625; } };
  for (let jl = 0; jl < FR; jl++) {
    const j = (j0 - MG + jl) & mk, jj = j >> 1, v = j / N, yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K; row(jj, ra); row(jj + 1, rb); row(jj - 1, rz); row(jj + 2, rd);
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K;
      for (let k = 0; k < K; k++) { const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy; c[k] = l; dc[k] = (r - l) / RC; }
      const ro0 = c[1] + (c[7] + c[6] + c[10] + c[13]) * 0.9 + (c[3] + c[4] + c[8] + c[14] + c[17]) * 0.6 + (c[0] + c[9]) * 0.42 + c[16] * 0.35 + (c[5] + c[12]) * 0.24 + (c[2] + c[18]) * 0.1;
      const wd = c[2] > 0.02, wp = c[14] > 0.05, wi = c[19] > 0.05, wt = c[18] > 0.05, wr = c[8] > 0.05;
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        const u = i / N; let y = j & 1 ? (ra[i] + rb[i]) * 0.5625 - (rz[i] + rd[i]) * 0.0625 : ra[i];
        const lake = lk[jj * M + (i >> 1)];
        if (lake) y = lakes[(lake - 1) * LF + 3];
        else if (y > -30) {
          const sx = ra[(i + 2) & mk] - ra[(i - 2) & mk], sz = rb[i] - rz[i], sl = Math.min(1.4, Math.sqrt(sx * sx + sz * sz) / 96), land = smooth(1, 14, y);
          if (land > 0) {
            const q = 1 - Math.abs(nz.n(u * 256, v * 256, 256, 170)) * 1.4, q2 = 1 - Math.abs(nz.n(u * 600, v * 600, 600, 171)) * 1.4;
            y += ro0 * (1 - smooth(0.4, 0.62, c[15])) * smooth(3, 60, y) * ((q - 0.55) * (4 + sl * 56) + (q2 - 0.55) * (2.4 + sl * 30));
            if (wd) {
              const wa = nz.n(u * 14, v * 14, 14, 180) * 1.7 + nz.n(u * 40, v * 40, 40, 181) * 0.5, am = 0.3 + 0.95 * smooth(-0.5, 0.5, nz.n(u * 9, v * 9, 9, 182) + 0.3 * nz.n(u * 60, v * 60, 60, 183));
              let p = u * 34 + v * 41 + wa; p -= Math.floor(p); const d1 = p < 0.76 ? smooth(0, 1, p / 0.76) * 0.45 + (p / 0.76) * 0.55 : 1 - (p - 0.76) / 0.24;
              let g = u * 97 + v * 71 + wa * 3.1; g -= Math.floor(g); const d2 = g < 0.7 ? g / 0.7 : 1 - (g - 0.7) / 0.3;
              y += smooth(0.02, 0.5, c[2]) * land * (1 - smooth(0.25, 0.6, sl)) * am * (d1 * 150 + d2 * 20);
            }
            if (c[3] > 0.02) y += c[3] * Math.min(1, sl * 1.4) * 10 * Math.sin(y * 0.135);
            // rice terraces hold the lower slopes
            if (wr && y > 14 && y < 520) { const t = y / 22, f = Math.floor(t); y += ((f + smooth(0.5, 0.95, t - f)) * 22 - y) * 0.85 * smooth(0.1, 0.45, c[8]) * smooth(520, 380, y) * (1 - smooth(0.55, 0.9, sl)); }
            // quartz pillars, with open corridors to fly through
            if (wp) y += smooth(0.12, 0.5, c[14]) * columns(nz, u, v, 172, 0.24, 0.42, 0.3, 401) * 660 * smooth(-0.3, 0.02, nz.fbm(u, v, 14, 3, 404)) * smooth(4, 26, y);
            if (wt) { const t = smooth(0.115, 0.135, nz.fbm(u + nz.n(u * 70, v * 70, 70, 411) * 0.0025, v + nz.n(u * 70, v * 70, 70, 412) * 0.0025, 15, 4, 410)); y += smooth(0.15, 0.5, c[18]) * t * (760 + 130 * nz.n(u * 24, v * 24, 24, 413) + 26 * nz.n(u * 210, v * 210, 210, 414)); }
          }
          if (y > 0 && y < 12) { const s = smooth(0.4, 0.62, c[15]); y *= (0.3 + 0.0583 * y) * (1 - s) + s; }
        }
        if (wi) {
          // tabular bergs and their smaller debris
          const w = smooth(0.1, 0.45, c[19]) * smooth(30, 4, y), t = columns(nz, u, v, 62, 0.16, 0.44, 0.09, 421), q = columns(nz, u, v, 210, 0.12, 0.38, 0.25, 431); if (w > 0) { if (t > 0) y += (t * 74 + 5 * nz.n(u * 300, v * 300, 300, 425) - y) * w * smooth(0, 0.3, t); else if (q > 0) y += (q * 25 - y) * w * smooth(0, 0.3, q); }
        }
        F[jl * N + i] = y;
        for (let k = 0; k < NB; k++) c[k] += dc[k];
      }
    }
  }

  // ── horizon ambient occlusion at 96 m
  const A = N / 4, aR = (rows >> 2) + 1, ao5 = new Float32Array(A * aR), ds = [1, 2, 4, 7, 12];
  for (let j = 0; j < aR; j++) for (let i = 0; i < A; i++) {
    const jl = MG + j * 4, y = F[jl * N + i * 4]; let oc = 0;
    for (let k = 0; k < 16; k += 2) {
      let mx = 0; const X = DIRS[k], Z = DIRS[k + 1], iv = 1 / (4 * TEXEL * (X && Z ? 1.414 : 1));
      for (let q = 0; q < 5; q++) { const d = ds[q] * 4, s = ((F[(jl + Z * d) * N + ((i * 4 + X * d) & mk)] - y) * iv) / ds[q]; if (s > mx) mx = s; }
      oc += mx / Math.sqrt(1 + mx * mx);
    }
    ao5[j * A + i] = 1 - (oc / 8) * 0.95;
  }

  // ── materials
  const S2 = rows * N, albedo = new Int32Array(S2), ao = new Uint8Array(S2), emis = new Uint8Array(S2), height = new Uint16Array(S2), t3 = [0, 0, 0]; let hMax = 0;
  for (let j = j0; j < j1; j++) {
    const v = j / N, jl = j - j0 + MG, r0 = jl * N, rU = r0 - N, rD = r0 + N, mj = (j >> 1) * M, ro = (j - j0) * N, yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = ((iy + 1) & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b = y0 + ((ci + 1) & 255) * K, d = y1 + ci * K, e = y1 + ((ci + 1) & 255) * K, cell = (iy & 255) * CL + ci, nk = na[cell];
      for (let k = 0; k < K; k++) { const l = cf[a + k] + (cf[d + k] - cf[a + k]) * fy, r = cf[b + k] + (cf[e + k] - cf[b + k]) * fy; c[k] = l; dc[k] = (r - l) / RC; }
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        const u = i / N, id = ro + i, y = F[r0 + i], iL = (i - 1) & mk, iR = (i + 1) & mk, gx = (F[r0 + iR] - F[r0 + iL]) / 48, gz = (F[rD + i] - F[rU + i]) / 48, sl = Math.sqrt(gx * gx + gz * gz), cur = (F[r0 + iR] + F[r0 + iL] + F[rD + i] + F[rU + i]) * 0.25 - y;
        const n1 = nz.n(u * 384, v * 384, 384, 200), n2 = nz.n(u * 88, v * 88, 88, 201), n3 = c[cN], rn = hash2(i, j, 7) - 0.5, mi = mj + (i >> 1), fw = Math.min(1, Math.log(1 + flow[mi]) * 0.22), rvv = river[mi], T = c[cT], lake = lk[mi];
        let r = 0, g = 0, b2 = 0, mt = 0, still = false;
        if (lake) {
          // the surface itself: its colour is what the water scatters, the mirror is added while shading
          const L = LAKE[lakes[(lake - 1) * LF + 4]] ?? LAKE[0], w = 0.9 + n2 * 0.25; r = L[0] * w; g = L[1] * w; b2 = L[2] * w; mt = 1; still = true;
        } else if (y > 0) {
          for (let q = 0; q < nk; q++) {
            const k = act[cell * NB + q], w = c[k]; if (w < 0.004) continue;
            let R = 0, G = 0, B = 0, mm = 0;
            /** Blends the working colour towards another material. */
            const mix = (x: number, yy: number, z: number, m: number, t: number) => { R += (x - R) * t; G += (yy - G) * t; B += (z - B) * t; mm += (m - mm) * t; };
            switch (k) {
              case 0: {
                const fo = smooth(-0.25, 0.08, n2 + n3 * 0.5 + fw * 0.25 + sl * 0.5 - rvv * 0.35 + n1 * 0.25), au = smooth(0.12, 0.42, n1 * 0.6 + n3 + n2 * 0.4 + rn * 0.5), fx = u * 150 + n2 * 0.5, fz = v * 150 + n3 * 0.5, fv = hash2(Math.floor(fx), Math.floor(fz), 3), flat = 1 - smooth(0.06, 0.16, sl);
                R = 0.09 + flat * (fv > 0.62 ? 0.3 : fv * 0.05); G = 0.2 + flat * (fv > 0.62 ? 0.1 : fv * 0.05); B = 0.035; mm = 0.05;
                mix(0.016, 0.082, 0.024, 0.75, fo * (1 - au)); mix(0.46 + n1 * 0.1, 0.2, 0.018, 0.75, fo * au); mix(0.36, 0.35, 0.32, 0.45, smooth(0.6, 0.92, sl + n1 * 0.12)); break;
              }
              case 1: { const rk = smooth(0.62, 1, sl + n1 * 0.2); R = 0.24 - 0.09 * rk; G = 0.25 - 0.08 * rk; B = 0.22 + 0.01 * rk; mm = 0.2 + 0.25 * rk; break; }
              case 2: {
                const cr = clamp(0.5 - cur * 0.08, 0, 1); R = 0.6 + cr * 0.12; G = 0.325 + cr * 0.12; B = 0.095 + cr * 0.075; mm = 0.02; mix(0.5, 0.2, 0.085, 0.45, smooth(0.5, 0.8, sl + n1 * 0.1)); break;
              }
              case 3: {
                ring(STRATA, y * 0.0072 + n2 * 0.12 + n3 * 0.15, t3); const f = y * 0.05 + n1 * 0.2, l = f - Math.floor(f), band = 0.86 + 0.28 * (smooth(0.1, 0.3, l) - smooth(0.55, 0.8, l)); R = t3[0] * band; G = t3[1] * band; B = t3[2] * band; mm = 0.45;
                const fl = 1 - smooth(0.12, 0.35, sl); mix(0.6, 0.25, 0.1, 0.12, fl * 0.6); mix(0.13, 0.17, 0.05, 0.6, fl * smooth(-0.05, 0.4, n1 + n2 + rvv * 0.8) * 0.65); break;
              }
              case 4: { const va = clamp(0.5 + n1 * 0.7 + n2 * 0.5 + rn * 0.5, 0, 1); R = 0.014 + va * 0.05; G = 0.075 + va * 0.075; B = 0.014 + va * 0.018; mm = 0.78; mix(0.11, 0.09, 0.065, 0.45, smooth(0.85, 1.25, sl + n1 * 0.15)); break; }
              case 5: {
                const va = clamp(0.5 + n2 * 0.7 + n1 * 0.35, 0, 1); R = 0.52 + va * 0.16; G = 0.33 + va * 0.1; B = 0.07 + va * 0.04; mm = 0.06;
                mix(0.055, 0.115, 0.024, 0.72, smooth(0.12, 0.34, n1 * 0.7 + rn * 1.1 + rvv * 0.6 + n3 * 0.3 - 0.12) * 0.88); mix(0.54, 0.2, 0.075, 0.45, smooth(0.4, 0.72, sl + n1 * 0.1)); break;
              }
              case 6: {
                const va = clamp(0.5 + n2 + n1 * 0.4, 0, 1); R = 0.014 + va * 0.03; G = 0.014 + va * 0.029; B = 0.019 + va * 0.033; mm = 0.42;
                mix(0.16, 0.2, 0.03, 0.2, smooth(0.15, 0.42, n3 + n1 * 0.4) * (1 - smooth(120, 420, y)) * (1 - smooth(0.3, 0.7, sl)) * 0.7); mix(0.62, 0.46, 0.05, 0.1, smooth(0.34, 0.5, n2 - n3 * 0.5) * (1 - smooth(0.4, 0.8, sl)) * 0.75); mix(0.3, 0.07, 0.035, 0.4, smooth(0.25, 0.5, -n2 + n1 * 0.4) * 0.45); break;
              }
              case 7: {
                const gr = 1 - smooth(0.55, 1, sl + n1 * 0.18); R = 0.12 + n2 * 0.02; G = 0.128 + n2 * 0.02; B = 0.145; mm = 0.45; mix(0.05 + n1 * 0.02, 0.15 + n1 * 0.05, 0.024, 0.14, gr); mix(0.014, 0.07, 0.024, 0.75, gr * smooth(0, 0.3, n2 + n1 * 0.4 + 0.1) * (1 - smooth(260, 480, y)) * 0.85); break;
              }
              case 8: {
                const st = y / 22, wt = st - Math.floor(st), paddy = smooth(0.7, 0.45, wt) * (1 - smooth(0.3, 0.6, sl)) * smooth(480, 300, y), bl = smooth(-0.12, 0.16, n1 * 0.55 + n2 * 0.7 + n3 * 0.4 + rn * 0.35);
                R = 0.07 + paddy * 0.07; G = 0.21 + paddy * 0.14 + n1 * 0.04; B = 0.06 + paddy * 0.03; mm = 0.1; mix(0.02, 0.085, 0.035, 0.75, smooth(0.05, 0.3, -n2 + n1 * 0.4) * 0.8); mix(0.86, 0.37 + n1 * 0.12, 0.47 + n1 * 0.12, 0.75, bl * smooth(900, 620, y) * (1 - smooth(0.75, 1.05, sl)) * 0.92); mix(0.2, 0.21, 0.2, 0.45, smooth(0.8, 1.15, sl + n1 * 0.15)); break;
              }
              case 9: {
                const q2 = clamp(0.5 + n2 * 0.8, 0, 1); R = 0.52; G = 0.45; B = 0.2; mm = 0.05; mix(0.12, 0.185, 0.05, 0.6, smooth(-0.12, 0.18, n1 * 0.6 + n2 + rn * 0.6) * 0.85); mix(0.33, 0.34, 0.1, 0.4, smooth(0.2, 0.4, n3 + rn) * 0.5); mix(0.82 - q2 * 0.06, 0.71 - q2 * 0.13, 0.52 - q2 * 0.2, 0.42, smooth(0.36, 0.62, sl + n1 * 0.1)); break;
              }
              case 10: { const rk = smooth(0.5, 0.9, sl + n1 * 0.2); R = 0.25 - rk * 0.05; G = 0.2 - rk * 0.03; B = 0.12 + rk * 0.04; mm = 0.15 + rk * 0.3; mix(0.12, 0.2, 0.05, 0.1, (1 - rk) * smooth(900, 500, y) * 0.8); break; }
              case 11: { const va = clamp(0.5 + n1 + rn * 0.6, 0, 1); R = 0.86; G = 0.72; B = 0.66; mm = 0.03; mix(0.018 + va * 0.04, 0.1 + va * 0.08, 0.05 + va * 0.03, 0.75, smooth(-0.1, 0.12, n2 + n1 * 0.4 + y * 0.006)); mix(0.62, 0.12, 0.3, 0.6, smooth(0.22, 0.36, n1 + rn * 0.4) * 0.5); break; }
              case 12: {
                // lavender in rows, wheat, vines; cypress on the ridges
                const f = 128, fx = u * f + n3 * 0.4 + n2 * 0.12, fz = v * f + n2 * 0.3, cx = Math.floor(fx), cz = Math.floor(fz), hv = hash2(cx, cz, 11), dir = hash2(cx, cz, 12) < 0.5, stripe = 0.5 + 0.5 * Math.sin((dir ? i + j * 0.35 : j - i * 0.35) * 1.9), ed = Math.min(fx - cx, 1 - fx + cx, fz - cz, 1 - fz + cz), flat = 1 - smooth(0.26, 0.46, sl);
                if (hv < 0.56) { R = 0.17 + stripe * 0.2; G = 0.07 + stripe * 0.08; B = 0.4 + stripe * 0.3; } else if (hv < 0.8) { R = 0.78; G = 0.52 + stripe * 0.05; B = 0.14; } else { R = 0.1 + stripe * 0.16; G = 0.2 + stripe * 0.05; B = 0.045; }
                mm = 0.08; mix(0.2, 0.23, 0.07, 0.5, ed < 0.055 ? 0.85 : 0); mix(0.3, 0.29, 0.1, 0.1, 1 - flat); mix(0.018, 0.062, 0.02, 0.75, smooth(0.2, 0.4, n2 + n1 * 0.5 + sl * 0.6 + smooth(160, 360, y) * 0.3 - 0.16)); mix(0.7, 0.56, 0.36, 0.42, smooth(0.62, 0.9, sl)); break;
              }
              case 13: {
                const rk = smooth(0.62, 1.02, sl + n1 * 0.16 + smooth(700, 1100, y) * 0.3), be = smooth(-0.12, 0.14, n2 * 0.8 + n1 * 0.5 + rn * 0.35) * smooth(20, 70, y) * smooth(760, 520, y); R = 0.42; G = 0.34; B = 0.13; mm = 0.05; const am = clamp(0.5 + n1 * 1.2 + rn * 0.6, 0, 1); mix(0.6, 0.09 + am * 0.17, 0.018, 0.75, be * 0.95);
                const st = 0.5 + 0.5 * Math.sin(u * 5200 + n1 * 5); mix(0.44 + st * 0.07, 0.4 + st * 0.05, 0.38 + st * 0.04, 0.45, rk); break;
              }
              case 14: {
                const st = 0.5 + 0.5 * Math.sin((i + j) * 1.3 + n1 * 7), rk = smooth(0.85, 1.5, sl + n1 * 0.2); R = 0.018 + clamp(n1 + 0.4, 0, 1) * 0.045; G = 0.105 + n1 * 0.05; B = 0.02; mm = 0.75; mix(0.5 + st * 0.1, 0.36 + st * 0.07, 0.24 + st * 0.05, 0.45, rk * 0.94); mix(0.05, 0.14, 0.03, 0.7, rk * smooth(0.12, 0.4, n1 + rn * 0.8) * 0.75); break;
              }
              case 15: {
                const pan = 1 - smooth(11, 16, y), film = smooth(-0.3, 0.12, n3 * 0.9 + n2 * 0.35 + 0.1), hx = nz.n(u * 1024, v * 1024, 1024, 441), crust = smooth(0.04, 0, Math.abs(hx)) * (1 - film), pink = smooth(0.24, 0.34, nz.fbm(u, v, 34, 3, 443)), amber = smooth(0.32, 0.42, nz.fbm(u, v, 38, 3, 446));
                R = 0.42; G = 0.25; B = 0.17; mm = 0.42; mix(0.9 - crust * 0.12, 0.92 - crust * 0.12, 0.95 - crust * 0.08, 0.845 + 0.155 * film, pan); mix(0.86, 0.23, 0.36, 1, pan * pink); mix(0.82, 0.4, 0.09, 1, pan * amber * (1 - pink)); break;
              }
              case 16: {
                ring(RHYOLITE, n2 * 0.7 + n3 * 0.5 + y * 0.0021 + n1 * 0.1, t3); const er = 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(y * 0.11 + n1 * 9 + n2 * 5)); R = t3[0] * er; G = t3[1] * er; B = t3[2] * er; mm = 0.12; mix(0.34, 0.27, 0.2, 0.2, 0.24 + 0.3 * smooth(0, 0.35, n1 + rn * 0.5)); mix(0.26 + n1 * 0.08, 0.46 + n1 * 0.08, 0.016, 0.15, smooth(0.05, 0.3, -n2 + n1 * 0.5 + rvv * 0.35) * smooth(520, 260, y) * (1 - smooth(0.5, 0.8, sl)) * 0.95);
                mix(0.026, 0.026, 0.032, 0.03, smooth(46, 14, y) * (1 - smooth(0.12, 0.3, sl))); mix(0.09, 0.085, 0.09, 0.45, smooth(0.8, 1.15, sl + n1 * 0.2)); break;
              }
              case 17: {
                const t = clamp(0.5 + n1 * 0.9 + n2 * 0.6 + rn * 0.5, 0, 1); if (t < 0.4) { R = 0.55; G = 0.035 + t * 0.12; B = 0.016; } else if (t < 0.7) { R = 0.7; G = 0.16 + t * 0.12; B = 0.016; } else { R = 0.78; G = 0.45; B = 0.035; } mm = 0.75;
                mix(0.012, 0.062, 0.03, 0.75, smooth(0.02, 0.28, n3 * 0.9 - n2 * 0.5 + n1 * 0.45 + rn * 0.4)); mix(0.42, 0.33, 0.12, 0.05, smooth(0.1, 0.35, rvv + n1 * 0.2) * 0.4); mix(0.27, 0.27, 0.29, 0.45, smooth(0.75, 1.1, sl + n1 * 0.15)); break;
              }
              case 18: {
                const va = clamp(0.5 + n1 * 0.9 + rn * 0.8, 0, 1), rk = smooth(1, 1.7, sl + n1 * 0.2), st = 0.5 + 0.5 * Math.sin((i - j) * 1.1 + n1 * 6); R = 0.01 + va * 0.05; G = 0.085 + va * 0.1; B = 0.016 + va * 0.014; mm = 0.78; mix(0.13, 0.17, 0.06, 0.4, smooth(480, 640, y) * 0.8);
                mix(0.56 + st * 0.12, 0.3 + st * 0.12, 0.19 + st * 0.09, 0.45, rk * 0.95); mix(0.88, 0.92, 0.95, 0.05, rk * smooth(0.36, 0.44, n2 + rn * 0.05) * 0.95); break;
              }
              default: { const wall = smooth(0.32, 0.9, sl), dp = smooth(60, 4, y); R = 0.88 - wall * (0.52 + dp * 0.24); G = 0.93 - wall * (0.26 + dp * 0.16); B = 0.98 - wall * 0.04; mm = 0.08 + wall * 0.12; }
            }
            r += R * w; g += G * w; b2 += B * w; mt += mm * w;
          }
          // gullies: darker, scree-streaked
          const salt = c[15] * (1 - smooth(11, 16, y)), jit = 1 + (1 - salt) * (rn * (0.2 + 0.18 * Math.min(1, sl)) + n1 * 0.14), gl = (1 - fw * smooth(0.25, 0.8, sl) * 0.3) * jit * clamp(1 - cur * 0.028, 0.66, 1.28) * (1 + 0.09 * smooth(0.4, 0.9, sl) * Math.sin(y * 0.062 + n2 * 4)); r *= gl; g *= gl; b2 *= gl;
          // beaches and wet shoreline
          const bc = (1 - smooth(3.5, 9 + n1 * 3, y)) * (1 - smooth(0.2, 0.5, sl)) * (1 - c[1] - c[19] - salt);
          if (bc > 0) { const tp = c[4] + c[11], as = c[6] + c[16], de = c[2] + c[9] + c[12] * 0.6; r += (clamp(0.42 + tp * 0.44 - as * 0.38 + de * 0.3, 0.03, 0.92) - r) * bc; g += (clamp(0.36 + tp * 0.42 - as * 0.33 + de * 0.2, 0.03, 0.88) - g) * bc; b2 += (clamp(0.25 + tp * 0.42 - as * 0.2 + de * 0.08, 0.035, 0.8) - b2) * bc; mt *= 1 - bc; }
          const wt = 1 - 0.45 * (1 - smooth(0.2, 1.6, y)) * (1 - salt); r *= wt; g *= wt; b2 *= wt;
          // snow line from the real lapse rate
          const tc = c[cD] - 0.0065 * y + n2 * 4 + n1 * 1.6, sn = smooth(0.5, -4, tc) * (1 - smooth(0.86, 1.4, sl + n1 * 0.22 - cur * 0.03)) * (1 - c[19] * smooth(0.3, 0.8, sl)) * (1 - salt);
          if (sn > 0) { const ic = clamp((c[1] + c[10] * 0.6) * smooth(0.12, 0.42, -n2 + n1 * 0.4) * (1 - smooth(0.12, 0.6, sl)) + smooth(3, 9, cur) * 0.5, 0, 1) * 0.75; r += (0.86 - ic * 0.62 - r) * sn; g += (0.9 - ic * 0.3 - g) * sn; b2 += (0.96 - ic * 0.06 - b2) * sn; mt += (0.1 - mt) * sn; }
          still = salt > 0.3 && mt > 0.84;
        } else {
          // sea bed: what shows through clear water
          const ice = smooth(0.2, 0.09, T + n3 * 0.05) * smooth(-90, -20, y) * (1 - c[19] * 0.75), d = smooth(-26, -1, y), tp = c[4] + c[11], co = tp * smooth(c[11] > c[4] ? 0.12 : -0.02, 0.3, n1 + n2 * 0.5), br = (0.42 + 0.58 * smooth(0.05, 0.4, tp + c[9] + c[15])) * (1 - (c[6] + c[16]) * 0.7);
          r = (0.26 + 0.44 * d) * br * (1 - co * (c[11] > c[4] ? -0.2 : 0.6)); g = (0.26 + 0.4 * d) * br * (1 - co * (c[11] > c[4] ? 0.62 : 0.3)); b2 = (0.19 + 0.31 * d) * br * (1 - co * (c[11] > c[4] ? 0.2 : 0.1));
          const cr = smooth(0.02, 0.06, Math.abs(n2 + n1 * 0.3)) * 0.5 + 0.5; r += (0.48 * cr + 0.1 - r) * ice; g += (0.68 * cr + 0.12 - g) * ice; b2 += (0.82 * cr + 0.12 - b2) * ice; mt = ice * 0.8;
          // brash ice drifting between the bergs
          if (c[19] > 0.2) { const q = smooth(0.3, 0.42, n1 + n2 * 0.4) * smooth(0.2, 0.5, c[19]) * 0.9; r += (0.7 - r) * q; g += (0.84 - g) * q; b2 += (0.92 - b2) * q; mt = Math.max(mt, q * 0.75); }
        }
        // lava lakes, rivers of it and vents
        if (c[6] > 0.25 && !lake) {
          let e = 0;
          for (let k = 0; k < lava.length; k += 3) {
            let dx = u - lava[k], dz = v - lava[k + 1]; dx -= Math.round(dx); dz -= Math.round(dz); const q = (Math.sqrt(dx * dx + dz * dz) * WORLD) / lava[k + 2];
            if (q < 0.62) e = Math.max(e, smooth(0.62, 0.3, q + n1 * 0.2)); else if (q < 10 && lava[k + 2] > 300) e = Math.max(e, smooth(0.042, 0, Math.abs(n2 + n1 * 0.22)) * smooth(10, 1.5, q) * 0.9);
          }
          if (e > 0.02 && y > 3) { emis[id] = Math.min(255, e * 235 * (0.55 + 0.45 * n1 + 0.4)); r *= 1 - e * 0.6; g *= 1 - e * 0.6; b2 *= 1 - e * 0.6; mt = Math.min(0.6, Math.max(mt, 0.42)); }
        }
        let oc = 1;
        if (y > 0 && !still) {
          // horizon x cavity x hemispheric sky, stored in the albedo so shading needs one fetch
          const px = i / 4, pz = (j - j0) / 4, qx = px | 0, qz = pz | 0, fx = px - qx, fz = pz - qz, q0 = qz * A, q1 = q0 + A, x1 = (qx + 1) & (A - 1), e0 = ao5[q0 + qx] * (1 - fx) + ao5[q0 + x1] * fx, e1 = ao5[q1 + qx] * (1 - fx) + ao5[q1 + x1] * fx, ny = 1 / Math.sqrt(1 + sl * sl);
          oc = clamp((e0 + (e1 - e0) * fz) * clamp(1 - cur * 0.075, 0.5, 1.22) * (0.42 + 0.58 * ny) * (1 - (gx * 0.62 + gz * 0.5) * ny * 0.24), 0.08, 1.2); r *= oc; g *= oc; b2 *= oc;
        }
        ao[id] = oc * 212;
        // real ground is never as pure as a paint pot: the more saturated a colour, the more it is pulled towards its own brightness
        { const hi = Math.max(r, g, b2), ch = hi > 1e-4 ? (hi - Math.min(r, g, b2)) / hi : 0, l = r * 0.3 + g * 0.58 + b2 * 0.12, k = y > 0 ? 0.94 - 0.3 * ch * ch : 0.96; r = l + (r - l) * k; g = l + (g - l) * k; b2 = l + (b2 - l) * k; }
        // 216 and up is reserved for mirrors: nothing else may drift into it
        albedo[id] = enc(r) | (enc(g) << 8) | (enc(b2) << 16) | (clamp(still ? Math.max(217, mt * 255) : Math.min(212, mt * 255), 0, 255) << 24);
        height[id] = clamp(Math.round((y + H_OFF) / H_SCALE), 0, 65535); if (y > hMax) hMax = y;
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { height, albedo, ao, emis, hMax };
}

/** Settlements, tactical chart, water optics and packing. */
export function finish(S: Setup, w: Fine): WorldData {
  const { seed, ax, az, cf } = S, { height, albedo, ao, emis, hMax } = w, mk = N - 1, rnd = mulberry(seed ^ 0x1b873593), c = new Float32Array(K), F = (id: number) => height[id] * H_SCALE - H_OFF, towns: number[] = [];
  for (let t = 0; t < 16000 && towns.length < 150; t++) {
    const i = (rnd() * N) | 0, j = (rnd() * N) | 0, y = F(j * N + i); if (y < 2.5 || y > 220 || albedo[j * N + i] >>> 24 > 214) continue;
    climateAt(cf, i / N, j / N, c); let ok = 0, wr = 0, wg = 0, wb = 0; for (let k = 0; k < NB; k++) { const b = BIOME[k]; ok += c[k] * b.town; wr += c[k] * b.wall[0]; wg += c[k] * b.wall[1]; wb += c[k] * b.wall[2]; } if (rnd() > ok) continue;
    if (Math.abs(F(j * N + ((i + 6) & mk)) - F(j * N + ((i - 6) & mk))) + Math.abs(F(((j + 6) & mk) * N + i) - F(((j - 6) & mk) * N + i)) > 46) continue;
    let near = false, clear = true; for (let k = 0; k < 8; k++) if (F(((j + DIRS[k * 2 + 1] * 22) & mk) * N + ((i + DIRS[k * 2] * 22) & mk)) < 0) near = true;
    if (!near && rnd() < 0.6 - c[12] * 0.5) continue;
    for (let k = 0; k < towns.length; k += 2) { let dx = i * TEXEL - towns[k], dz = j * TEXEL - towns[k + 1]; dx -= WORLD * Math.round(dx / WORLD); dz -= WORLD * Math.round(dz / WORLD); if (dx * dx + dz * dz < 1900 * 1900) { clear = false; break; } }
    if (!clear) continue;
    towns.push(i * TEXEL, j * TEXEL); const an = rnd() * 3.1416, ca = Math.cos(an), sa = Math.sin(an), cnt = 40 + rnd() * 120, sz = 4 + rnd() * 9, roof = c[9] + c[12] * 0.6;
    for (let k = 0; k < cnt; k++) {
      const gx = Math.round((rnd() + rnd() + rnd() - 1.5) * sz) * 2, gz = Math.round((rnd() + rnd() + rnd() - 1.5) * sz), X = (i + Math.round(gx * ca - gz * sa)) & mk, Z = (j + Math.round(gx * sa + gz * ca)) & mk, id = Z * N + X; if (F(id) < 1.5 || albedo[id] >>> 24 > 214) continue;
      emis[id] = Math.max(emis[id], 70 + rnd() * 185); const q = rnd() < 0.4 + roof * 0.25, v = 0.92 + rnd() * 0.14; // terracotta roofs, then walls
      albedo[id] = Math.min(255, (q ? 186 : wr) * v) | (Math.min(255, (q ? 104 : wg) * v) << 8) | (Math.min(255, (q ? 74 : wb) * v) << 16) | (60 << 24);
    }
  }

  // ── tactical chart with analytically anti-aliased coast and contour lines
  const topo = new Uint8ClampedArray(1024 * 1024 * 4);
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
    const id = j * 2 * N + i * 2, y = F(id), o = (j * 1024 + i) * 4, gx = (F(j * 2 * N + ((i * 2 + 2) & mk)) - F(j * 2 * N + ((i * 2 - 2) & mk))) / 96, gz = (F(((j * 2 + 2) & mk) * N + i * 2) - F(((j * 2 - 2) & mk) * N + i * 2)) / 96, gr = Math.sqrt(gx * gx + gz * gz) + 0.004, coast = 1 - smooth(0.4, 1.5, Math.abs(y) / (gr * 48));
    let r: number, g: number, b: number;
    if (y > 0) {
      const a = albedo[id], a2 = albedo[id + 1], sh = clamp(0.84 + (gx + gz) * -0.42, 0.45, 1.3), k = y / 100, line = (1 - smooth(0.25, 1.15, (Math.abs(k - Math.round(k)) * 100) / (gr * 48))) * (Math.round(k) % 5 === 0 ? 0.4 : 0.17) * smooth(0.02, 0.08, gr), el = Math.min(1, y / 2600);
      r = (((a & 255) + (a2 & 255)) * 0.42 + 12 + el * 26) * sh * (1 - line); g = ((((a >> 8) & 255) + ((a2 >> 8) & 255)) * 0.42 + 14 + el * 26) * sh * (1 - line); b = ((((a >> 16) & 255) + ((a2 >> 16) & 255)) * 0.42 + 16 + el * 28) * sh * (1 - line);
    } else { const d = Math.min(1, Math.sqrt(-y / 260)), ic = ((albedo[id] >>> 24) & 255) / 255; r = 34 - d * 26 + ic * 120; g = 122 - d * 88 + ic * 80; b = 146 - d * 76 + ic * 70; }
    topo[o] = r + (196 - r) * coast * 0.75; topo[o + 1] = g + (216 - g) * coast * 0.75; topo[o + 2] = b + (208 - b) * coast * 0.75; topo[o + 3] = 255;
  }
  const cl = new Uint8Array(CL * CL * CLW), water = new Float32Array(CL * CL * 8), spawn = new Float32Array(NB * 2), best = new Float64Array(NB).fill(-9);
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const q = j * CL + i, o = q * K; for (let k = 0; k < NB; k++) cl[q * CLW + k] = cf[o + k] * 255; cl[q * CLW + NB] = clamp(cf[o + cT], 0, 1) * 255; cl[q * CLW + NB + 1] = clamp(cf[o + cM], 0, 1) * 255;
    for (let k = 0; k < NB; k++) {
      const wk = cf[o + k]; if (wk < 0.004) continue; const t = k * BF.SIZE, a = q * 4, e = 262144 + q * 4;
      for (let n = 0; n < 4; n++) water[a + n] += wk * BLUT[t + n]; water[e] += wk * BLUT[t + BF.CALM]; water[e + 1] += wk * BLUT[t + BF.BIO];
      // the heart of the region is where its weight peaks close to its anchor
      let dx = i / CL - ax[k], dz = j / CL - az[k]; dx -= Math.round(dx); dz -= Math.round(dz); const sc = wk - (dx * dx * 25 + dz * dz * 16) * 0.8; if (sc > best[k]) { best[k] = sc; spawn[k * 2] = (i / CL) * WORLD; spawn[k * 2 + 1] = (j / CL) * WORLD; }
    }
  }
  return { seed, height, albedo, ao, emis, climate: cl, spawn, topo, towns: new Float32Array(towns), hMax, water };
}

/** Single-threaded convenience wrapper used by tests. */
export function generateWorld(seed: number): WorldData { const S = setup(seed), m = macroRows(S, 0, M), c = carve(S, m.h, m.hard); return finish(S, fineRows(S, m.h, c, m.river, 0, N)); }
export const MACRO = M;
