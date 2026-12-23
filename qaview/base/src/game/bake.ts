// Heavy precomputation shared by the CPU and WebGL renderers. Everything here
// runs in the background worker, never on the main thread.
import { H_OFF, H_SCALE, N, TEXEL, WORLD } from "./config";
import { clamp, mulberry, smooth } from "./math";
import { TileNoise } from "./worldgen";

// ── mip chains ───────────────────────────────────────────────────────────────
export const LEVELS = 7;

export function mipsU16(src: Uint16Array, n = N, levels = LEVELS): Uint16Array[] {
  const out = [src];
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> (l - 1), h = w >> 1, d = new Uint16Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b = a + w, o = j * h; i < h; i++, a += 2, b += 2) d[o + i] = (s[a] + s[a + 1] + s[b] + s[b + 1] + 2) >> 2;
    out.push(d);
  }
  return out;
}
export function mipsU8(src: Uint8Array, n = N, levels = LEVELS): Uint8Array[] {
  const out = [src];
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> (l - 1), h = w >> 1, d = new Uint8Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b = a + w, o = j * h; i < h; i++, a += 2, b += 2) d[o + i] = (s[a] + s[a + 1] + s[b] + s[b + 1] + 2) >> 2;
    out.push(d);
  }
  return out;
}
export function mips4x8(src: Int32Array, n = N, levels = LEVELS): Int32Array[] {
  const out = [src], M = 0xff00ff;
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> (l - 1), h = w >> 1, d = new Int32Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b = a + w, o = j * h; i < h; i++, a += 2, b += 2) {
      const p = s[a], q = s[a + 1], r = s[b], t = s[b + 1];
      const rb = ((p & M) + (q & M) + (r & M) + (t & M)) >>> 2, ga = (((p >>> 8) & M) + ((q >>> 8) & M) + ((r >>> 8) & M) + ((t >>> 8) & M)) >>> 2;
      d[o + i] = (rb & M) | ((ga & M) << 8);
    }
    out.push(d);
  }
  return out;
}

// ── cache-friendly tiled layouts (one tile = one 64-byte line) ───────────────
// Rays cross the maps in every direction; tiling cuts cache misses severalfold.
export function tileU16(s: Uint16Array): Uint16Array {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint16Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = ((y & -4) << sh) | ((y & 3) << 3), r = y * n; x < n; x++) o[Y | ((x & -8) << 2) | (x & 7)] = s[r + x];
  return o;
}
export function tileI32(s: Int32Array): Int32Array {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Int32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = ((y & -4) << sh) | ((y & 3) << 2), r = y * n; x < n; x++) o[Y | ((x & -4) << 2) | (x & 3)] = s[r + x];
  return o;
}
export function tileU8(s: Uint8Array): Uint8Array {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = ((y & -8) << sh) | ((y & 7) << 3), r = y * n; x < n; x++) o[Y | ((x & -8) << 3) | (x & 7)] = s[r + x];
  return o;
}

/** For every 4 x 4 block of height-map quads, shared borders included: its highest value, and how far it strays from the plane patch through its corners. 512 x 512 pairs. Behind them the highest value of every 16 x 16 block, 128 x 128. */
export function rangeGrid(h: Uint16Array): Uint16Array {
  const G = N >> 2, m = N - 1, o = new Uint16Array(G * G * 2 + (G * G) / 16), top = G * G * 2;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x0 = i * 4, x1 = (x0 + 4) & m, r0 = j * 4 * N, r1 = ((j * 4 + 4) & m) * N, a = h[r0 + x0], b = h[r0 + x1], c = h[r1 + x0], d = h[r1 + x1]; let hi = H_OFF / H_SCALE, dev = 0; // nothing lies lower than the sea's surface
    for (let y = 0; y <= 4; y++) for (let x = 0, r = ((j * 4 + y) & m) * N; x <= 4; x++) {
      const v = h[r + ((x0 + x) & m)], p = ((a * (4 - x) + b * x) * (4 - y) + (c * (4 - x) + d * x) * y) / 16, e = Math.abs(v - p); if (v > hi) hi = v; if (e > dev) dev = e;
    }
    const k = (j * G + i) * 2, q = top + (j >> 2) * (G >> 2) + (i >> 2); o[k] = hi; o[k + 1] = Math.ceil(dev); if (hi > o[q]) o[q] = hi;
  }
  return o;
}

/** Conservative 128² max-height grid (each cell includes its neighbours). */
export function maxGrid(h: Uint16Array): Float32Array {
  const G = 128, st = N / G, a = new Float32Array(G * G), o = new Float32Array(G * G);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = ((j / st) | 0) * G + ((i / st) | 0), v = h[j * N + i];
    if (v > a[k]) a[k] = v;
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    let m = 0;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) m = Math.max(m, a[((j + y) & 127) * G + ((i + x) & 127)]);
    o[j * G + i] = Math.max(0, m * H_SCALE - H_OFF) + 1;
  }
  return o;
}

/** Sun map scale: byte value of an unoccluded surface facing the light. */
export const SUNK = 150;
// ── direct light: N·L × terrain shadow ÷ folded occlusion, 8-bit ─────────────
export function bakeSun(height: Uint16Array, h1: Uint16Array, ao: Uint8Array, lx: number, ly: number, lz: number): Uint8Array {
  const M = N / 2, cell = TEXEL * 2, m = M - 1;
  const S = new Float32Array(M * M);
  ly = Math.max(0.035, ly);
  const ax = Math.abs(lx), az = Math.abs(lz), k = H_SCALE;
  let prev = new Float32Array(M), cur = new Float32Array(M);
  const alongX = ax >= az, maj = Math.max(1e-4, alongX ? ax : az), sg = (alongX ? lx : lz) > 0 ? 1 : -1;
  const mn = (alongX ? lz : lx) / maj, drop = (ly / maj) * cell;
  const f = mn - Math.floor(mn), sh = Math.floor(mn), total = Math.round(M * 1.35);
  for (let n = 0; n < total; n++) {
    const q = (((-sg * n) % M) + M) & m;
    for (let j = 0; j < M; j++) {
      const id = alongX ? j * M + q : q * M + j, h = h1[id] * k;
      let s = h;
      if (n) {
        const a = (j + sh) & m, r = prev[a] + (prev[(a + 1) & m] - prev[a]) * f - drop;
        if (r > h) s = r;
      }
      cur[j] = s; S[id] = s - h;
    }
    const t = prev; prev = cur; cur = t;
  }
  const out = new Uint8Array(N * N), mk = N - 1, g = H_SCALE / (2 * TEXEL), soft = 1 / (6 + 26 * ly);
  for (let j = 0; j < N; j++) {
    const up = ((j - 1) & mk) * N, dn = ((j + 1) & mk) * N, r = j * N, jj = j >> 1, fj = (j & 1) * 0.5, s0 = jj * M, s1 = ((jj + 1) & m) * M;
    for (let i = 0; i < N; i++) {
      const id = r + i, gx = (height[r + ((i + 1) & mk)] - height[r + ((i - 1) & mk)]) * g, gz = (height[dn + i] - height[up + i]) * g;
      const nl = (ly - gx * lx - gz * lz) / Math.sqrt(1 + gx * gx + gz * gz);
      let v = 0;
      if (nl > 0) {
        const ii = i >> 1, fi = (i & 1) * 0.5, i1 = (ii + 1) & m;
        const a = S[s0 + ii] + (S[s0 + i1] - S[s0 + ii]) * fi, b = S[s1 + ii] + (S[s1 + i1] - S[s1 + ii]) * fi;
        let t = 1 - (a + (b - a) * fj) * soft;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        v = nl * t * t * (3 - 2 * t);
      }
      v = (v * SUNK * 212) / ao[id];
      out[id] = v > 255 ? 255 : v;
    }
  }
  return out;
}

// ── tiling surface detail: R rock, G canopy crowns, B smooth ground ──────────
export const DN = 512;
export function makeDetail(): Float32Array[] {
  const nz = new TileNoise(77), rnd = mulberry(9), S = DN * DN;
  const rock = new Float32Array(S), can = new Float32Array(S), sm = new Float32Array(S);
  const G = 74, px = new Float32Array(G * G), py = new Float32Array(G * G), pr = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) { px[i] = rnd(); py[i] = rnd(); pr[i] = 0.62 + rnd() * 0.5; }
  for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
    const u = i / DN, v = j / DN, o = j * DN + i;
    const wu = u + nz.n(u * 12, v * 12, 12, 9) * 0.012, wv = v + nz.n(u * 12, v * 12, 12, 10) * 0.012;
    rock[o] = nz.ridged(wu, wv, 9, 5, 1) * 3.2 + nz.fbm(u, v, 30, 3, 2) * 1.5 + nz.n(u * 150, v * 150, 150, 6) * 0.22;
    sm[o] = nz.fbm(wu, wv, 10, 5, 3) * 1.5 + nz.n(u * 96, v * 96, 96, 4) * 0.12;
    const gx = u * G, gy = v * G, cx = gx | 0, cy = gy | 0;
    let best = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const X = (cx + a + G) % G, Y = (cy + b + G) % G, q = Y * G + X;
      const dx = cx + a + px[q] - gx, dy = cy + b + py[q] - gy, d = Math.sqrt(dx * dx + dy * dy) / pr[q];
      if (d < 1) { const h = Math.sqrt(1 - d * d) * (0.55 + pr[q] * 0.5); if (h > best) best = h; }
    }
    can[o] = best * 4.4 + nz.n(u * 128, v * 128, 128, 5) * 0.5;
  }
  return [rock, can, sm];
}
/** Relights the detail tile for the current light direction, 128 = neutral. */
export function lightDetail(d: Float32Array[], lx: number, ly: number, lz: number): Uint8Array[] {
  const m = DN - 1, y = Math.max(0.42, ly), l = Math.hypot(lx, y, lz), X = lx / l, Y = y / l, Z = lz / l;
  const k = [0.72, 0.56, 0.36];
  return d.map((h, c) => {
    const s = k[c], out = new Uint8Array(DN * DN);
    for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
      const o = j * DN + i;
      const gx = (h[j * DN + ((i + 1) & m)] - h[j * DN + ((i - 1) & m)]) * s, gz = (h[((j + 1) & m) * DN + i] - h[((j - 1) & m) * DN + i]) * s;
      let v = (Y - gx * X - gz * Z) / (Math.sqrt(1 + gx * gx + gz * gz) * Y);
      if (c === 1) v *= 0.5 + 0.16 * h[o];
      v = 1 + (v - 1) * 0.85;
      out[o] = clamp((v * 128) | 0, 10, 252);
    }
    return out;
  });
}

// ── waves: two slope channels packed as 0x00XX00ZZ around 128 ────────────────
export const WN = 256;
export function makeWaves(): Int32Array {
  const rnd = mulberry(4242), sx = new Float32Array(WN * WN), sz = new Float32Array(WN * WN);
  const T = (Math.PI * 2) / WN;
  for (let k = 0; k < 64; k++) {
    const l = 1.5 + 34 * rnd() ** 1.7, a = (rnd() - 0.5) * 2.5 + 0.5, kx = Math.round(Math.cos(a) * l), kz = Math.round(Math.sin(a) * l), kk = Math.hypot(kx, kz);
    if (kk < 1) continue;
    const am = 1 / Math.pow(kk, 0.62), ph = rnd() * 6.283, ax = (am * kx) / kk, az = (am * kz) / kk;
    for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
      const p = (kx * i + kz * j) * T + ph, c = Math.cos(p), v = c + 0.35 * Math.cos(2 * p);
      sx[j * WN + i] += ax * v; sz[j * WN + i] += az * v;
    }
  }
  let mx = 0;
  for (let i = 0; i < WN * WN; i++) mx = Math.max(mx, Math.abs(sx[i]), Math.abs(sz[i]));
  const o = new Int32Array(WN * WN);
  for (let i = 0; i < WN * WN; i++) o[i] = (clamp(128 + (sx[i] / mx) * 127, 0, 255) << 16) | clamp(128 + (sz[i] / mx) * 127, 0, 255);
  return o;
}

// ── clouds ───────────────────────────────────────────────────────────────────
export const CF = 512; // horizontal cells per tile of the rendered cloud field
export const CN = 256; // and of the half-resolution copy used for lighting
export const CH = 24; // vertical layers
export const CTILE = WORLD / 2;
export const LN = 128; // light volume resolution
export const CGAIN = 7.5;

/** Billowing density field for rows [j0, j1), so several workers can share the job. */
export function makeCloudField(seed: number, j0 = 0, j1 = CF): Uint8Array {
  const nz = new TileNoise(seed ^ 0x2545f491), rnd = mulberry(seed ^ 0x77);
  const P = new Uint8Array(512), V = new Uint8Array(CF * (j1 - j0) * CH);
  for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[256 + i] = P[i];
  const gr = (h: number, x: number, y: number, z: number) => {
    const g = h & 15, a = g < 8 ? x : y, b = g < 4 ? y : g === 12 || g === 14 ? x : z;
    return (g & 1 ? -a : a) + (g & 2 ? -b : b);
  };
  const n3 = (x: number, y: number, z: number, per: number, o: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const x0 = X % per, x1 = (X + 1) % per, z0 = Z % per, z1 = (Z + 1) % per, y0 = (Y + o) & 255, y1 = (Y + o + 1) & 255;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const A = P[P[x0] + y0], B = P[P[x1] + y0], C = P[P[x0] + y1], D = P[P[x1] + y1];
    const a = gr(P[A + z0], fx, fy, fz), b = gr(P[B + z0], fx - 1, fy, fz), c = gr(P[C + z0], fx, fy - 1, fz), d = gr(P[D + z0], fx - 1, fy - 1, fz);
    const e = gr(P[A + z1], fx, fy, fz - 1), f = gr(P[B + z1], fx - 1, fy, fz - 1), g = gr(P[C + z1], fx, fy - 1, fz - 1), h = gr(P[D + z1], fx - 1, fy - 1, fz - 1);
    const p = a + u * (b - a), q = c + u * (d - c), r = e + u * (f - e), s = g + u * (h - g);
    const t = p + v * (q - p);
    return t + w * (r + v * (s - r) - t);
  };
  for (let z = j0; z < j1; z++) for (let x = 0; x < CF; x++) {
    const u = x / CF, v = z / CF;
    const wu = u + nz.n(u * 7, v * 7, 7, 5) * 0.02, wv = v + nz.n(u * 7, v * 7, 7, 6) * 0.02;
    const c2 = 0.5 + 0.62 * nz.fbm(wu, wv, 6, 4, 1) + 0.22 * nz.n(u * 3, v * 3, 3, 2);
    for (let y = 0; y < CH; y++) {
      const h = y * 0.105;
      const b = Math.abs(n3(u * 16, h * 1.3, v * 16, 16, 0)) * 0.5 + Math.abs(n3(u * 34, h * 2.7, v * 34, 34, 60)) * 0.32 + Math.abs(n3(u * 70, h * 5.2, v * 70, 70, 120)) * 0.2 + Math.abs(n3(u * 142, h * 6.4, v * 142, 142, 180)) * 0.12;
      V[((z - j0) * CF + x) * CH + y] = clamp((c2 - (b - 0.225) * 0.62) * 255, 0, 255);
    }
  }
  return V;
}

/** Per-layer density threshold and ambient weight for the current weather. */
export function cloudProfile(cover: number, storm: number, thr: Float32Array, amb: Float32Array): void {
  for (let l = 0; l < CH; l++) {
    const h = (l + 0.5) / CH;
    let s = smooth(-0.01, 0.075, h) * (1 - 0.6 * Math.pow(h, 1.1)) * smooth(1.0, 0.84, h);
    if (storm > 0) s = Math.max(s, storm * 0.86 * smooth(0.66, 0.8, h) * smooth(1, 0.93, h), s * (1 + storm * 0.12));
    thr[l] = 1 - cover * s;
    amb[l] = (0.34 + 0.66 * Math.pow(h, 0.7)) * (1 - storm * 0.35 * (1 - h));
  }
}

/** Marches the cloud volume towards the light; returns 8-bit transmittance. */
export function bakeCloudLight(V: Uint8Array, thr: Float32Array, lx: number, ly: number, lz: number, base: number, top: number, sigma: number): { L: Uint8Array; occ: Uint8Array } {
  const L = new Uint8Array(LN * LN * CH), o1 = new Uint8Array(LN * LN); let occ = new Uint8Array(LN * LN);
  const cell = CTILE / CN, dy = (top - base) / CH, st = CN / LN;
  ly = Math.max(0.06, ly);
  const steps = [45, 70, 110, 170, 260, 400, 620, 950], D = new Float32Array(CN * CN * CH);
  for (let c = 0; c < CN * CN; c++) for (let y = 0, i = c * CH; y < CH; y++, i++) {
    const d = (V[i] / 255 - thr[y]) * CGAIN;
    D[i] = d <= 0 ? 0 : d > 1 ? 1 : d;
    if (d > -0.35) { const k = (((c / CN) | 0) >> 1) * LN + ((c % CN) >> 1); if (y + 1 > o1[k]) o1[k] = y + 1; }
  }
  // 1..24: highest cloudy layer + 1, here or next door. 128 + k: k more rings of cells around this one are empty.
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) { const v = o1[j * LN + i]; if (v) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const k = ((j + y) & 127) * LN + ((i + x) & 127); if (v > occ[k]) occ[k] = v; } }
  for (let k = 0; k < 20; k++) {
    const n = occ.slice(); let left = false;
    for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) if (occ[j * LN + i] === 0) { left = true; let hit = false; for (let y = -1; y <= 1 && !hit; y++) for (let x = -1; x <= 1; x++) if (occ[((j + y) & 127) * LN + ((i + x) & 127)]) { hit = true; break; } if (hit) n[j * LN + i] = 128 + k; }
    occ = n; if (!left) break;
  }
  for (let i = 0; i < LN * LN; i++) if (occ[i] === 0) occ[i] = 148;
  const mk = CN - 1, off: number[] = [];
  let t = 0;
  for (const s of steps) { t += s * 0.5; off.push((lx * t) / cell, (ly * t) / dy, (lz * t) / cell, s); t += s * 0.5; }
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
    const o = (j * LN + i) * CH, X = i * st + 0.5, Z = j * st + 0.5;
    for (let y = 0; y < CH; y++) {
      let tau = 0;
      for (let k = 0; k < off.length; k += 4) {
        const Y = y + off[k + 1];
        if (Y >= CH) break;
        tau += D[(((Z + off[k + 2]) & mk) * CN + ((X + off[k]) & mk)) * CH + (Y | 0)] * off[k + 3];
      }
      tau *= sigma;
      L[o + y] = (0.7 * Math.exp(-tau) + 0.3 * Math.exp(-tau * 0.2)) * 255;
    }
  }
  return { L, occ };
}

/** Fibrous high-altitude ice cloud, tiling 256². */
export function makeCirrus(): Uint8Array {
  const nz = new TileNoise(31337), o = new Uint8Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const u = i / 256, v = j / 256, w = nz.fbm(u, v, 4, 3, 7) * 0.09;
    const a = nz.fbm(u + w, v * 1 + w * 0.5, 3, 3, 1), b = 1 - Math.abs(nz.n((u + w) * 5 + v * 2, (v + w) * 26, 26, 3)) * 1.6, c = nz.n((u + w) * 9, (v + w * 0.7) * 58, 58, 4);
    o[j * 256 + i] = clamp(smooth(-0.12, 0.55, a) * (0.35 + 0.6 * Math.max(0, b) + 0.35 * c) * 255, 0, 255);
  }
  return o;
}

/** Averages a cloud volume horizontally: used for distant, wide march steps. */
export function halfVolume(V: Uint8Array, n: number): Uint8Array {
  const h = n >> 1, o = new Uint8Array(h * h * CH);
  for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) {
    const a = (j * 2 * n + i * 2) * CH, b = a + CH, c = a + n * CH, d = c + CH, q = (j * h + i) * CH;
    for (let y = 0; y < CH; y++) o[q + y] = (V[a + y] + V[b + y] + V[c + y] + V[d + y] + 2) >> 2;
  }
  return o;
}

/** Tiling billow texture that erodes cloud edges at full resolution (signed, 0 = neutral). */
export function makeWisps(): Int8Array {
  const nz = new TileNoise(909), o = new Int8Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const u = i / 256, v = j / 256, a = nz.billow(u + nz.n(u * 5, v * 5, 5, 2) * 0.02, v + nz.n(u * 5, v * 5, 5, 3) * 0.02, 7, 5, 11);
    o[j * 256 + i] = clamp((0.27 - a) * 300 + nz.fbm(u, v, 9, 4, 40) * 95, -127, 127);
  }
  return o;
}
