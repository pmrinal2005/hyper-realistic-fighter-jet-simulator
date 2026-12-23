// Pooled visual effects. Everything lives in fixed typed arrays; spawning
// overwrites the oldest slot, so the hot loop never allocates.
import { smooth } from "./math";

export const PS = 18;
/** Particle field offsets. */
export const F = { X: 0, Y: 1, Z: 2, VX: 3, VY: 4, VZ: 5, LIFE: 6, MAX: 7, S0: 8, S1: 9, R: 10, G: 11, B: 12, A: 13, TYPE: 14, SEED: 15, DRAG: 16, BUOY: 17 } as const;
export const PT = { SMOKE: 0, GLOW: 1, SPARK: 2, FIRE: 3, SPRAY: 4, VAPOR: 5, STAR: 6 } as const;
export const MAXP = 2400;

export const RS = 12; // ring: x y z nx ny nz r vr life max type alpha
export const MAXR = 28;
export const SS = 10; // scar: x y z dx dz len wid born type glow
export const MAXS = 40;
export const LS = 9; // light: x y z r g b radius life max
export const MAXL = 10;
/** Wingtip ribbons: two per aircraft, TL points of x y z strength. */
export const TL = 44;

const rnd = Math.random;

export class Fx {
  p = new Float32Array(MAXP * PS);
  rings = new Float32Array(MAXR * RS);
  scars = new Float32Array(MAXS * SS);
  lights = new Float32Array(MAXL * LS);
  trails: Float32Array;
  trailHead: Uint8Array;
  /** Particle budget 0.3..1, driven by the frame-time governor. */
  budget = 1;
  time = 0;
  private head = 0;
  private rh = 0;
  private sh = 0;
  private carry = 0;

  constructor(readonly jets: number) {
    this.trails = new Float32Array(jets * 2 * TL * 4);
    this.trailHead = new Uint8Array(jets * 2);
  }

  clear(): void {
    this.p.fill(0); this.rings.fill(0); this.scars.fill(0); this.lights.fill(0); this.trails.fill(0);
  }

  /** Scales a particle count by the budget, dithering the remainder over calls. */
  n(c: number): number {
    const v = c * this.budget + this.carry, i = Math.floor(v);
    this.carry = v - i;
    return i;
  }

  add(type: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a: number, drag = 0, buoy = 0): void {
    const p = this.p, o = this.head * PS;
    this.head = (this.head + 1) % MAXP;
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = life; p[o + 7] = life; p[o + 8] = s0; p[o + 9] = s1;
    p[o + 10] = r; p[o + 11] = g; p[o + 12] = b; p[o + 13] = a; p[o + 14] = type; p[o + 15] = rnd(); p[o + 16] = drag; p[o + 17] = buoy;
  }

  ring(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, vr: number, life: number, type: number, a: number): void {
    const o = this.rh * RS, q = this.rings;
    this.rh = (this.rh + 1) % MAXR;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = nx; q[o + 4] = ny; q[o + 5] = nz; q[o + 6] = r; q[o + 7] = vr; q[o + 8] = life; q[o + 9] = life; q[o + 10] = type; q[o + 11] = a;
  }

  /** type 0 crater, 1 trench */
  scar(x: number, y: number, z: number, dx: number, dz: number, len: number, wid: number, type: number): void {
    const o = this.sh * SS, q = this.scars;
    this.sh = (this.sh + 1) % MAXS;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = dx; q[o + 4] = dz; q[o + 5] = len; q[o + 6] = wid; q[o + 7] = this.time; q[o + 8] = type; q[o + 9] = 1;
  }

  light(x: number, y: number, z: number, r: number, g: number, b: number, radius: number, life: number): void {
    const q = this.lights;
    let k = 0, best = 1e9;
    for (let i = 0; i < MAXL; i++) { const v = q[i * LS + 7]; if (v < best) { best = v; k = i; } }
    const o = k * LS;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = r; q[o + 4] = g; q[o + 5] = b; q[o + 6] = radius; q[o + 7] = life; q[o + 8] = life;
  }

  step(dt: number, wx: number, wz: number): void {
    this.time += dt;
    const p = this.p;
    for (let i = 0, o = 0; i < MAXP; i++, o += PS) {
      if (p[o + 6] <= 0) continue;
      p[o + 6] -= dt;
      const d = p[o + 16];
      if (d > 0) {
        const k = 1 / (1 + d * dt), t = p[o + 14] === PT.SPARK ? 0 : 1 - k;
        p[o + 3] = p[o + 3] * k + wx * t; p[o + 4] *= k; p[o + 5] = p[o + 5] * k + wz * t;
      }
      p[o + 4] += p[o + 17] * dt;
      p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt;
    }
    for (let i = 0, o = 0; i < MAXR; i++, o += RS) if (this.rings[o + 8] > 0) { this.rings[o + 8] -= dt; this.rings[o + 6] += this.rings[o + 7] * dt; this.rings[o + 7] *= 1 - 0.9 * dt; }
    for (let i = 0, o = 0; i < MAXL; i++, o += LS) if (this.lights[o + 7] > 0) this.lights[o + 7] -= dt;
  }

  trail(id: number, x: number, y: number, z: number, s: number): void {
    const h = (this.trailHead[id] = (this.trailHead[id] + 1) % TL), o = (id * TL + h) * 4;
    this.trails[o] = x; this.trails[o + 1] = y; this.trails[o + 2] = z; this.trails[o + 3] = s;
  }

  // ── composed effects ───────────────────────────────────────────────────────
  sparks(x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number, spread: number): void {
    for (let i = this.n(n); i > 0; i--) this.add(PT.SPARK, x, y, z, vx + (rnd() - 0.5) * spread, vy + rnd() * spread * 0.6, vz + (rnd() - 0.5) * spread, 0.25 + rnd() * 0.7, 0.16, 0.05, 1, 0.72, 0.3, 1, 0.9, -9.8);
  }

  /** Fuel-air fireball. s = 1 for an aircraft, 0.45 for a warhead. */
  explosion(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number): void {
    this.add(PT.GLOW, x, y, z, vx * 0.3, vy * 0.3, vz * 0.3, 0.2, 46 * s, 95 * s, 1, 0.93, 0.8, 1);
    this.add(PT.GLOW, x, y, z, vx * 0.3, vy * 0.3 + 4, vz * 0.3, 0.9, 60 * s, 40 * s, 1, 0.45, 0.14, 0.7);
    for (let i = this.n(17 * (0.5 + s * 0.5)); i > 0; i--) {
      const a = rnd() * 6.283, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), v = (9 + rnd() * 26) * s;
      this.add(PT.FIRE, x, y, z, vx * 0.35 + Math.cos(a) * q * v, vy * 0.35 + u * v + 4, vz * 0.35 + Math.sin(a) * q * v, 0.65 + rnd() * 0.75, (5 + rnd() * 4) * s, (13 + rnd() * 10) * s, 1, 1, 1, 1, 1.6, 5);
    }
    for (let i = this.n(13 * (0.4 + s * 0.6)); i > 0; i--) {
      const a = rnd() * 6.283, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), v = (6 + rnd() * 17) * s, c = 0.035 + rnd() * 0.035;
      this.add(PT.SMOKE, x, y, z, vx * 0.25 + Math.cos(a) * q * v, vy * 0.25 + u * v + 5, vz * 0.25 + Math.sin(a) * q * v, 3.5 + rnd() * 3.5, 9 * s, (26 + rnd() * 20) * s, c, c * 0.95, c * 0.9, 0.82, 1.1, 2.4);
    }
    this.sparks(x, y, z, vx * 0.5, vy * 0.5, vz * 0.5, 24 * s, 190 * s);
    this.ring(x, y, z, 0, 0, 0, 6 * s, 340 * s, 0.42, 0, 0.55);
    this.light(x, y, z, 26 * s, 12 * s, 4 * s, 170 * s, 0.9);
  }

  groundBlast(x: number, y: number, z: number, c: ArrayLike<number>, s: number): void {
    for (let i = this.n(22 * s); i > 0; i--) {
      const a = rnd() * 6.283, v = 14 + rnd() * 40, k = 0.75 + rnd() * 0.35;
      this.add(PT.SMOKE, x + Math.cos(a) * 5, y + 2, z + Math.sin(a) * 5, Math.cos(a) * v, 7 + rnd() * 26, Math.sin(a) * v, 2.6 + rnd() * 2.6, 7, 24 + rnd() * 20, c[0] * k, c[1] * k, c[2] * k, 0.72, 1.5, -3);
    }
    this.ring(x, y + 1.5, z, 0, 1, 0, 8, 130, 0.75, 2, 0.5);
    this.scar(x, y, z, 1, 0, 26 * s, 26 * s, 0);
  }

  /** Aerated water column with expanding foam rings. */
  waterColumn(x: number, z: number, s: number, dx = 0, dz = 0): void {
    for (let i = this.n(46 * s); i > 0; i--) {
      const a = rnd() * 6.283, h = rnd(), v = (16 + 44 * h) * Math.sqrt(s), w = (1 - h * 0.75) * 11;
      this.add(PT.SPRAY, x + Math.cos(a) * 2.5, 1, z + Math.sin(a) * 2.5, Math.cos(a) * w + dx, v, Math.sin(a) * w + dz, 2.6 + h * 2.4, 3.2 * s, (9 + 11 * rnd()) * s, 0.9, 0.94, 0.98, 0.85, 0.32, -9.8);
    }
    for (let i = this.n(18 * s); i > 0; i--) {
      const a = (i / 18) * 6.283 + rnd() * 0.3, v = 24 + rnd() * 26;
      this.add(PT.SPRAY, x, 1, z, Math.cos(a) * v + dx, 5 + rnd() * 12, Math.sin(a) * v + dz, 1.4 + rnd() * 1.6, 3.5 * s, 13 * s, 0.88, 0.93, 0.98, 0.7, 1.2, -9.8);
    }
    this.ring(x, 0.4, z, 0, 1, 0, 5 * s, 34, 5.5, 1, 0.9);
    this.ring(x, 0.4, z, 0, 1, 0, 2 * s, 20, 7, 1, 0.75);
  }

  /** Small strafing geyser or dust puff. */
  impact(x: number, y: number, z: number, water: boolean, c: ArrayLike<number>): void {
    if (water) for (let i = this.n(4); i > 0; i--) this.add(PT.SPRAY, x, 0.5, z, (rnd() - 0.5) * 4, 9 + rnd() * 13, (rnd() - 0.5) * 4, 0.9 + rnd() * 0.6, 0.6, 2.6, 0.92, 0.96, 1, 0.85, 0.4, -9.8);
    else {
      for (let i = this.n(3); i > 0; i--) this.add(PT.SMOKE, x, y + 0.5, z, (rnd() - 0.5) * 8, 4 + rnd() * 9, (rnd() - 0.5) * 8, 0.9 + rnd() * 0.9, 0.9, 5, c[0], c[1], c[2], 0.65, 1.6, -2);
      this.sparks(x, y + 0.4, z, 0, 10, 0, 1.5, 26);
    }
  }

  dust(x: number, y: number, z: number, vx: number, vz: number, c: ArrayLike<number>, k: number, water: boolean): void {
    const a = rnd() * 6.283, v = 5 + rnd() * 9;
    if (water) this.add(PT.SPRAY, x, 0.6, z, vx * 0.12 + Math.cos(a) * v, 5 + rnd() * 9 * k, vz * 0.12 + Math.sin(a) * v, 0.9 + rnd() * 0.8, 1.6, 8 + 6 * k, 0.9, 0.95, 1, 0.5 * k, 1.1, -9.8);
    else this.add(PT.SMOKE, x, y + 1, z, vx * 0.1 + Math.cos(a) * v, 3 + rnd() * 6 * k, vz * 0.1 + Math.sin(a) * v, 1.6 + rnd() * 1.8, 2.6, 13 + 9 * k, c[0], c[1], c[2], 0.42 * k, 1.4, -0.6);
  }

  /** Damage smoke from a burning airframe. fire 0..1 */
  burn(x: number, y: number, z: number, vx: number, vy: number, vz: number, fire: number, s = 1): void {
    const c = 0.03 + rnd() * 0.03, j = () => (rnd() - 0.5) * 6;
    if (this.n(1)) this.add(PT.SMOKE, x, y, z, vx * 0.12 + j(), vy * 0.12 + j(), vz * 0.12 + j(), 2.4 + rnd() * 2, 1.7 * s, (8 + rnd() * 6) * s, c, c, c, 0.62, 1.8, 1.6);
    if (fire > rnd()) this.add(PT.FIRE, x, y, z, vx * 0.55 + j(), vy * 0.55 + j(), vz * 0.55 + j(), 0.3 + rnd() * 0.28, 1.7 * s, 3.7 * s, 1, 1, 1, 0.95, 1.4, 2);
  }
}

/** Black-body ramp for fire age t in 0..1: writes linear HDR rgb and alpha. */
export function fireRamp(t: number, out: Float32Array | number[]): void {
  const h = 1 - t;
  out[0] = 0.12 + 7.5 * h * h * h + 1.7 * smooth(1, 0.35, t);
  out[1] = 0.03 + 5.6 * h * h * h * h + 0.62 * smooth(0.85, 0.2, t);
  out[2] = 0.008 + 3.4 * Math.pow(h, 7) + 0.1 * smooth(0.6, 0.1, t);
  out[3] = smooth(1, 0.55, t);
}
