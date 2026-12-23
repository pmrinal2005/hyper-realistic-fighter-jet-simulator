// Physically based atmosphere: Rayleigh + Mie + ozone single scattering with a
// precomputed isotropic multiple-scattering term. Produces a small sky-view
// lookup table (relative azimuth x elevation) used by every renderer.
import { clamp, smooth } from "./math";

const RE = 6360e3, TOP = 64e3;
const BR = [5.802e-6, 13.558e-6, 33.1e-6];
const BO = [0.65e-6, 1.881e-6, 0.085e-6];
const BMS = 3.996e-6, BME = 4.44e-6;
const HR = 8000, HM = 1200;
const TH = 32, TM = 160, MH = 10, MS = 36;

export const SA = 33; // azimuth samples 0..pi, dense around the sun
export const SE = 72; // elevation samples, dense near the horizon

/** LUT row coordinate for an elevation angle in radians. */
export function skyRow(el: number): number {
  const e = clamp(el / (Math.PI / 2), -1, 1);
  const s = e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
  return (s * 0.5 + 0.5) * (SE - 1);
}
function rowElev(i: number): number {
  const s = (i / (SE - 1)) * 2 - 1;
  return Math.sign(s) * s * s * (Math.PI / 2);
}

export class Atmosphere {
  private od = new Float32Array(TH * TM * 3);
  private ms = new Float32Array(MH * MS * 3);
  private t3 = new Float64Array(3);

  constructor() {
    for (let a = 0; a < TH; a++) {
      const h = TOP * (a / (TH - 1)) ** 2, r0 = RE + h;
      for (let b = 0; b < TM; b++) {
        const mu = -0.25 + (1.25 * b) / (TM - 1), B = r0 * mu, C = r0 * r0 - (RE + TOP) ** 2;
        const len = -B + Math.sqrt(Math.max(0, B * B - C));
        let r = 0, m = 0, o = 0;
        for (let i = 0; i < 40; i++) {
          const q = (i + 0.5) / 40, t = len * q * q, dt = (len * 2 * q) / 40;
          const y = Math.max(0, Math.sqrt(r0 * r0 + t * t + 2 * r0 * mu * t) - RE);
          r += Math.exp(-y / HR) * dt; m += Math.exp(-y / HM) * dt; o += Math.max(0, 1 - Math.abs(y - 25e3) / 15e3) * dt;
        }
        const k = (a * TM + b) * 3;
        this.od[k] = r; this.od[k + 1] = m; this.od[k + 2] = o;
      }
    }
    // Isotropic multiple scattering (Hillaire 2020, coarse).
    const o = new Float64Array(6), nd = 26;
    for (let a = 0; a < MH; a++) for (let b = 0; b < MS; b++) {
      const h = 20 + 22e3 * (a / (MH - 1)) ** 2, mu = -0.3 + (1.3 * b) / (MS - 1);
      const L = [0, 0, 0], F = [0, 0, 0];
      for (let k = 0; k < nd; k++) {
        const y = 1 - (2 * (k + 0.5)) / nd, r = Math.sqrt(1 - y * y), ph = k * 2.399963;
        this.iso(h, r * Math.cos(ph), y, mu, o);
        for (let q = 0; q < 3; q++) { L[q] += o[q] / nd; F[q] += o[q + 3] / nd; }
      }
      for (let q = 0; q < 3; q++) this.ms[(a * MS + b) * 3 + q] = L[q] / (1 - Math.min(0.92, F[q]));
    }
  }

  private iso(h0: number, vx: number, vy: number, mu: number, out: Float64Array): void {
    out.fill(0);
    const r0 = RE + h0, B = r0 * vy, disc = B * B - (r0 * r0 - RE * RE);
    const hit = vy < 0 && disc > 0;
    const len = hit ? -B - Math.sqrt(disc) : -B + Math.sqrt(B * B - (r0 * r0 - (RE + TOP) ** 2));
    const sx = Math.sqrt(Math.max(0, 1 - mu * mu));
    const T = [1, 1, 1], t3 = this.t3;
    for (let i = 0; i < 12; i++) {
      const q = (i + 0.5) / 12, t = len * q * q, dt = (len * 2 * q) / 12;
      const x = vx * t, y = r0 + vy * t, r = Math.sqrt(x * x + y * y), h = Math.max(0, r - RE);
      const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM);
      this.sunT(h, (x * sx + y * mu) / r, 1, t3);
      for (let k = 0; k < 3; k++) {
        const s = BR[k] * eR + BMS * eM, a = Math.exp(-(BR[k] * eR + BME * eM) * dt), d = (T[k] * s * (1 - a)) / (BR[k] * eR + BME * eM + 1e-12);
        out[k] += (d * t3[k]) / (4 * Math.PI); out[k + 3] += d; T[k] *= a;
      }
    }
    if (hit) {
      this.sunT(0, mu, 1, t3);
      for (let k = 0; k < 3; k++) out[k] += (T[k] * 0.14 * Math.max(0, mu) * t3[k]) / Math.PI;
    }
  }

  /** Transmittance from altitude h towards a source with cosine zenith mu. */
  sunT(h: number, mu: number, mie: number, out: Float64Array | number[]): void {
    const a = Math.sqrt(clamp(h / TOP, 0, 1)) * (TH - 1), b = clamp((mu + 0.25) / 1.25, 0, 1) * (TM - 1);
    const ia = Math.min(TH - 2, a | 0), ib = Math.min(TM - 2, b | 0), fa = a - ia, fb = b - ib, od = this.od;
    const i = (ia * TM + ib) * 3, j = i + TM * 3;
    const w0 = (1 - fa) * (1 - fb), w1 = (1 - fa) * fb, w2 = fa * (1 - fb), w3 = fa * fb;
    const r = od[i] * w0 + od[i + 3] * w1 + od[j] * w2 + od[j + 3] * w3;
    const m = (od[i + 1] * w0 + od[i + 4] * w1 + od[j + 1] * w2 + od[j + 4] * w3) * BME * mie;
    const o = od[i + 2] * w0 + od[i + 5] * w1 + od[j + 2] * w2 + od[j + 5] * w3;
    const hz = -Math.sqrt(Math.max(0, 1 - (RE / (RE + h)) ** 2));
    const vis = smooth(-0.016, 0.006, mu - hz);
    out[0] = Math.exp(-(BR[0] * r + m + BO[0] * o)) * vis;
    out[1] = Math.exp(-(BR[1] * r + m + BO[1] * o)) * vis;
    out[2] = Math.exp(-(BR[2] * r + m + BO[2] * o)) * vis;
  }

  /**
   * Adds the sky radiance of one source into lut[SE][SA][3]. Radiance is scaled
   * so a sunlit white diffuser facing an unattenuated source equals 1.
   */
  addSky(lut: Float32Array, el: number, alt: number, mie: number, gain: number, flip: boolean, tint?: number[]): void {
    const h0 = clamp(alt, 30, 40000), r0 = RE + h0, sx = Math.cos(el), sy = Math.sin(el);
    const t3 = this.t3, ms = this.ms, S = 15, g = 0.78, g2 = g * g;
    const tr = tint ? tint[0] : 1, tg = tint ? tint[1] : 1, tb = tint ? tint[2] : 1;
    for (let e = 0; e < SE; e++) {
      const ph = rowElev(e), cy = Math.sin(ph), cx = Math.cos(ph);
      const B = r0 * cy, disc = B * B - (r0 * r0 - RE * RE), hit = cy < 0 && disc > 0;
      const len = hit ? -B - Math.sqrt(disc) : -B + Math.sqrt(B * B - (r0 * r0 - (RE + TOP) ** 2));
      for (let a = 0; a < SA; a++) {
        const az0 = (a / (SA - 1)) ** 2 * Math.PI, az = flip ? Math.PI - az0 : az0, vx = cx * Math.cos(az);
        const c = vx * sx + cy * sy;
        const pR = (3 / (16 * Math.PI)) * (1 + c * c);
        const pM = (3 / (8 * Math.PI)) * (((1 - g2) * (1 + c * c)) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * c, 1.5)));
        let T0 = 1, T1 = 1, T2 = 1, L0 = 0, L1 = 0, L2 = 0;
        for (let i = 0; i < S; i++) {
          const q = (i + 0.5) / S, t = len * q * q, dt = (len * 2 * q) / S;
          const x = vx * t, y = r0 + cy * t, z2 = (cx * cx - vx * vx) * t * t, r = Math.sqrt(x * x + y * y + z2), h = r > RE ? r - RE : 0;
          const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM) * mie, oz = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3);
          const mu = (x * sx + y * sy) / r;
          this.sunT(h, mu, mie, t3);
          const fa = Math.min(MH - 1.001, Math.sqrt(Math.max(0, h - 20) / 22e3) * (MH - 1)), fb = clamp(((mu + 0.3) / 1.3) * (MS - 1), 0, MS - 1.001);
          const ia = fa | 0, ib = fb | 0, u = fa - ia, v = fb - ib, k = (ia * MS + ib) * 3, k2 = k + MS * 3;
          const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * (1 - v), w3 = u * v;
          const sm = BMS * eM, em = BME * eM;
          for (let ch = 0; ch < 3; ch++) {
            const m = ms[k + ch] * w0 + ms[k + 3 + ch] * w1 + ms[k2 + ch] * w2 + ms[k2 + 3 + ch] * w3;
            const sr = BR[ch] * eR, ex = sr + em + BO[ch] * oz, A = Math.exp(-ex * dt);
            const src = ((sr * pR + sm * pM) * t3[ch] + (sr + sm) * m) * ((1 - A) / (ex + 1e-12));
            if (ch === 0) { L0 += T0 * src; T0 *= A; } else if (ch === 1) { L1 += T1 * src; T1 *= A; } else { L2 += T2 * src; T2 *= A; }
          }
        }
        if (hit) {
          // Far ground / sea seen through haze.
          this.sunT(0, Math.max(sy, 0.0), mie, t3);
          const k = (0.05 * Math.max(0, sy) + 0.02 * smooth(-0.1, 0.2, sy)) / Math.PI;
          L0 += T0 * k * t3[0]; L1 += T1 * k * t3[1] * 1.25; L2 += T2 * k * t3[2] * 1.5;
        }
        const o = (e * SA + a) * 3, G = gain * Math.PI;
        lut[o] += L0 * G * tr; lut[o + 1] += L1 * G * tg; lut[o + 2] += L2 * G * tb;
      }
    }
  }
}

/** Cosine-weighted mean radiance of the upper hemisphere (ambient colour). */
export function skyAmbient(lut: Float32Array, out: number[]): void {
  let r = 0, g = 0, b = 0, w = 0;
  for (let e = SE >> 1; e < SE; e++) {
    const p0 = rowElev(e), p1 = rowElev(Math.min(SE - 1, e + 1)), k = Math.sin(p0) * Math.cos(p0) * (p1 - p0);
    for (let a = 0; a < SA; a++) {
      const o = (e * SA + a) * 3, q = k * (a + 0.25); // samples are quadratic in azimuth
      r += lut[o] * q; g += lut[o + 1] * q; b += lut[o + 2] * q; w += q;
    }
  }
  out[0] = r / w; out[1] = g / w; out[2] = b / w;
}

/** Bilinear sky lookup. daz = azimuth relative to the sun, el = elevation. */
export function skySample(lut: Float32Array, daz: number, el: number, out: number[] | Float32Array): void {
  let a = Math.abs(daz) % (Math.PI * 2);
  if (a > Math.PI) a = Math.PI * 2 - a;
  a = Math.sqrt(a / Math.PI) * (SA - 1);
  const e = skyRow(el), ia = Math.min(SA - 2, a | 0), ie = Math.min(SE - 2, e | 0), fa = a - ia, fe = e - ie;
  const i = (ie * SA + ia) * 3, j = i + SA * 3;
  for (let k = 0; k < 3; k++) {
    const t = lut[i + k] + (lut[i + 3 + k] - lut[i + k]) * fa, u = lut[j + k] + (lut[j + 3 + k] - lut[j + k]) * fa;
    out[k] = t + (u - t) * fe;
  }
}
