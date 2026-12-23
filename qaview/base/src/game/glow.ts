// Bloom and crepuscular shafts, worked out once per world pass on a small grid
// fixed to world directions. The next pass adds the result in linear light, so
// glare costs nothing per displayed frame and stays put while the camera turns.
import { BINX, BINY, type Bloom } from "./cpuCore";
import { P } from "./env";
import { wrapPi } from "./math";

function blur(a: Float32Array, w: number, h: number, ch: number, s: number, t: Float32Array): void {
  for (let i = 0; i < w; i++) { const l = Math.max(0, i - s) * h * ch, r = Math.min(w - 1, i + s) * h * ch, o = i * h * ch; for (let k = 0; k < h * ch; k++) t[o + k] = a[o + k] * 0.5 + (a[l + k] + a[r + k]) * 0.25; }
  for (let i = 0; i < w; i++) { const o = i * h * ch; for (let j = 0; j < h; j++) { const u = o + Math.max(0, j - s) * ch, d = o + Math.min(h - 1, j + s) * ch, m = o + j * ch; for (let k = 0; k < ch; k++) a[m + k] = t[m + k] * 0.5 + (t[u + k] + t[d + k]) * 0.25; } }
}

/** Sums what several workers gathered. Runs on the page, so it does no more than that. */
export function gather(bins: Bloom[]): Bloom { const a = bins[0]; for (let i = 1; i < bins.length; i++) { const b = bins[i].d; for (let k = 0; k < a.d.length; k++) a.d[k] += b[k]; } return a; }

/** Gathered highlights -> the glow the next pass should add. Runs on the shading workers. */
export function bloomOf(bins: Bloom, p: Float64Array, strength = 1): Bloom {
  const { x, y, w, h, d: b } = bins, S = w * h, a = new Float32Array(S * 4), t = new Float32Array(S * 4), out = new Float32Array(S * 4), vis = new Float32Array(S);
  for (let i = 0; i < S; i++) { const k = i * 5, n = b[k + 4]; if (n > 0) for (let c = 0; c < 4; c++) a[i * 4 + c] = b[k + c] / n; vis[i] = a[i * 4 + 3]; }
  // a tight core, then a wide veil
  blur(a, w, h, 4, 1, t); for (let i = 0; i < S * 4; i++) out[i] = a[i] * 0.1 * strength;
  blur(a, w, h, 4, 2, t); blur(a, w, h, 4, 4, t); for (let i = 0; i < S * 4; i++) out[i] += a[i] * 0.085 * strength;
  // shafts: smear the visible sky away from the sun, so ridges and cloud cut dark lanes
  const m = Math.max(p[P.DC], p[P.DC + 1], p[P.DC + 2]), moon = p[P.MN] > 0, k0 = strength * (moon ? 0.02 : 0.16) * Math.min(1, m) * (1 - 0.75 * p[P.OC]);
  if (m > 0.02 && k0 > 0.002) {
    const lh = Math.hypot(p[P.DV], p[P.DV + 2]) + 1e-6, s = p[P.DV + 1] / lh, v = s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s, da = 6.283185307 / BINX, dv = 4 / BINY, sy = (v + 2) / dv - y, sx = wrapPi(Math.atan2(p[P.DV], -p[P.DV + 2]) - (x + w / 2) * da) / da + w / 2, N = 11, sh = new Float32Array(S);
    if (sx > -w * 0.8 && sx < w * 1.8 && sy > -40 && sy < h + 60) {
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const dx = sx - i, dy = sy - j, d = Math.sqrt((dx * da) ** 2 + (dy * dv) ** 2), e = 1 - d / 1.2; if (e <= 0) continue; let q = 0;
        for (let n = 0; n < N; n++) { const f = (n + 0.5) / N, u = (i + dx * f) | 0, r = (j + dy * f) | 0, z = (d * (1 - f)) / 0.22; q += vis[(u < 0 ? 0 : u >= w ? w - 1 : u) * h + (r < 0 ? 0 : r >= h ? h - 1 : r)] / (1 + z * z); }
        sh[i * h + j] = (q / N) * e * e;
      }
      blur(sh, w, h, 1, 1, t); for (let i = 0; i < S; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] += (sh[i] * k0 * p[P.DC + c]) / m;
    }
  }
  for (let i = 3; i < S * 4; i += 4) out[i] = 0;
  return { x, y, w, h, d: out };
}
