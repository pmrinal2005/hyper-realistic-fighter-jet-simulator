import { WORLD } from "./config";

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function clamp(x: number, a: number, b: number): number {
  return x < a ? a : x > b ? b : x;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
/** Smoothstep that also accepts a > b (falling edge). */
export function smooth(a: number, b: number, x: number): number {
  let t = (x - a) / (b - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}
export function wrapPi(a: number): number {
  a = a % TAU;
  return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
}
/** Shortest signed delta on the tiling world. */
export function wrapD(d: number): number {
  return d - WORLD * Math.round(d / WORLD);
}
export function wrapW(x: number): number {
  x = x % WORLD;
  return x < 0 ? x + WORLD : x;
}
/** Frame-rate independent exponential approach factor. */
export function ease(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1-D value noise in [-1, 1], used for gusts and camera shake. */
export function noise1(x: number, s: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    let t = Math.imul((n | 0) + s * 7919, 0x27d4eb2d);
    t = Math.imul(t ^ (t >>> 15), 0x85ebca6b);
    return (((t ^ (t >>> 13)) >>> 0) / 4294967296) * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) + (h(i + 1) - h(i)) * u;
}

/** out = q * v, quaternion stored as xyzw at q[qi]. */
export function qrot(q: ArrayLike<number>, qi: number, x: number, y: number, z: number, out: Float64Array | Float32Array | number[], oi = 0): void {
  const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[oi] = x + qw * tx + qy * tz - qz * ty;
  out[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  out[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
/** out = conj(q) * v (world to body). */
export function qinv(q: ArrayLike<number>, qi: number, x: number, y: number, z: number, out: Float64Array | Float32Array | number[], oi = 0): void {
  const qx = -q[qi], qy = -q[qi + 1], qz = -q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[oi] = x + qw * tx + qy * tz - qz * ty;
  out[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  out[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
/** Integrate body-frame angular rate (rad/s) into q. */
export function qstep(q: Float64Array | Float32Array, i: number, wx: number, wy: number, wz: number, dt: number): void {
  const h = dt * 0.5;
  const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3];
  let nx = x + h * (w * wx + y * wz - z * wy);
  let ny = y + h * (w * wy + z * wx - x * wz);
  let nz = z + h * (w * wz + x * wy - y * wx);
  let nw = w + h * (-x * wx - y * wy - z * wz);
  const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  nx *= l; ny *= l; nz *= l; nw *= l;
  q[i] = nx; q[i + 1] = ny; q[i + 2] = nz; q[i + 3] = nw;
}
/** Quaternion from heading (0 = north/-z, clockwise), pitch (up +), bank (right +). */
export function qeuler(q: Float64Array | Float32Array | number[], i: number, hdg: number, pitch: number, bank: number): void {
  const a = -hdg * 0.5, b = pitch * 0.5, c = -bank * 0.5;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c);
  q[i] = ca * sb * cc + sa * cb * sc;
  q[i + 1] = sa * cb * cc - ca * sb * sc;
  q[i + 2] = ca * cb * sc - sa * sb * cc;
  q[i + 3] = ca * cb * cc + sa * sb * sc;
}
/** Normalised lerp towards b by t (shortest arc), good enough at frame deltas. */
export function qnlerp(a: ArrayLike<number>, ai: number, b: ArrayLike<number>, bi: number, t: number, out: Float64Array | Float32Array | number[], oi: number): void {
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3];
  const s = d < 0 ? -1 : 1;
  const x = a[ai] + (b[bi] * s - a[ai]) * t;
  const y = a[ai + 1] + (b[bi + 1] * s - a[ai + 1]) * t;
  const z = a[ai + 2] + (b[bi + 2] * s - a[ai + 2]) * t;
  const w = a[ai + 3] + (b[bi + 3] * s - a[ai + 3]) * t;
  const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  out[oi] = x * l; out[oi + 1] = y * l; out[oi + 2] = z * l; out[oi + 3] = w * l;
}
export function finite(x: number, d = 0): number {
  return Number.isFinite(x) ? x : d;
}
