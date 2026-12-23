// Procedural sprite textures, painted once at start-up. Everything is a smooth
// analytic falloff, so sprites stay clean at any size. No image assets.
import { BURNERS, JETS } from "./hangar";
import { clamp, mulberry, smooth } from "./math";

export type Cv = HTMLCanvasElement;
export function canvas(w: number, h = w): Cv { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
export function ctx2d(c: Cv): CanvasRenderingContext2D { return c.getContext("2d")!; }

function paint(w: number, h: number, f: (u: number, v: number, o: number[]) => void): Cv {
  const c = canvas(w, h), g = ctx2d(c), im = g.createImageData(w, h), d = im.data, o = [1, 1, 1, 0];
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    o[0] = o[1] = o[2] = 1; o[3] = 0;
    f((x + 0.5) / w, (y + 0.5) / h, o);
    for (let i = 0; i < 4; i++) d[k + i] = clamp(o[i], 0, 1) * 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
const ga = (x: number, w: number) => Math.exp(-(x / w) * (x / w));

/** Three octaves of smooth value noise, about -0.7 .. 0.7. */
function turbulence(seed: number): (x: number, y: number) => number {
  const r = mulberry(seed), g = new Float32Array(4096).map(() => r() * 2 - 1), q = (m: number, n: number) => g[((n & 63) << 6) | (m & 63)];
  const at = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, fx = a * a * (3 - 2 * a), fy = b * b * (3 - 2 * b), p = q(i, j) + (q(i + 1, j) - q(i, j)) * fx, s = q(i, j + 1) + (q(i + 1, j + 1) - q(i, j + 1)) * fx; return p + (s - p) * fy; };
  return (x, y) => at(x * 4, y * 4) * 0.55 + at(x * 9 + 17, y * 9 + 5) * 0.3 + at(x * 21 + 3, y * 21 + 29) * 0.15;
}

/** Cell edge of the smoke and fire sheets (4 x 2 variants). */
export const PUFF = 128;
/** Billows built from overlapping spheres, lit from above. hot = flame interior instead. */
function puffs(seed: number, blobs: number, hot: boolean): Cv {
  const r = mulberry(seed), sets: number[][] = [];
  for (let k = 0; k < 8; k++) {
    const b: number[] = [];
    for (let i = 0; i < blobs; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 0.6; b.push(Math.cos(a) * q, Math.sin(a) * q, (hot ? 0.12 : 0.17) + r() * 0.25); }
    sets.push(b);
  }
  const curl = turbulence(seed + 1); // curls the outline and roughens the inside
  return paint(PUFF * 4, PUFF * 2, (u, v, o) => {
    const cx = Math.min(3, (u * 4) | 0), cy = Math.min(1, (v * 2) | 0), x0 = (u * 4 - cx) * 2 - 1, y0 = (v * 2 - cy) * 2 - 1, k0 = cy * 4 + cx, b = sets[k0], nx = curl(x0 + k0 * 7, y0), ny = curl(x0 + k0 * 7 + 40, y0 + 11), x = x0 + nx * 0.13, y = y0 + ny * 0.13;
    let den = 0, sh = 0, w = 0;
    for (let i = 0; i < b.length; i += 3) {
      const dx = (x - b[i]) / b[i + 2], dy = (y - b[i + 1]) / b[i + 2], d = dx * dx + dy * dy;
      if (d >= 1) continue;
      const z = Math.sqrt(1 - d), k = z * z;
      den += k * 0.7; w += k; sh += k * (0.5 + 0.5 * (z * 0.45 - dy * 0.72 - dx * 0.34));
    }
    const l = w > 0 ? sh / w : 0.5, e = smooth(1, 0.5, Math.hypot(x0, y0)), q = 1 + (nx + ny) * 0.32, s = hot ? (0.42 + 0.62 * Math.min(1, den * 0.55)) * q : (0.4 + 0.62 * clamp(l * 1.18, 0, 1)) * (0.94 + (nx - ny) * 0.2);
    o[0] = o[1] = o[2] = s; o[3] = (1 - Math.exp(-den * (hot ? 1.3 : 1.7) * Math.max(0.25, 1 + nx * 1.1))) * e;
  });
}

/** Planform silhouette, softened. Covers +-12 m around the body origin. */
function planform(half: [number, number][], blur: number): Cv {
  const c = canvas(128), g = ctx2d(c), k = 128 / 24;
  g.shadowColor = "#000"; g.shadowBlur = blur; g.shadowOffsetX = 500;
  g.translate(64 - 500, 64); g.scale(k, k); g.beginPath();
  half.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
  for (let i = half.length - 1; i >= 0; i--) g.lineTo(-half[i][0], half[i][1]);
  g.closePath(); g.fill();
  return c;
}

export class Art {
  readonly smoke = puffs(11, 17, false);
  readonly fire = puffs(29, 24, true);
  readonly glow = paint(128, 128, (u, v, o) => { const r = Math.hypot(u * 2 - 1, v * 2 - 1); o[3] = (0.42 * ga(r, 0.36) + 0.58 * ga(r, 0.13)) * smooth(1, 0.62, r); });
  /** A length of vapour trail: soft across, open at the ends. */
  readonly ribbon = paint(32, 32, (u, v, o) => { const y = Math.abs(v * 2 - 1); o[3] = ga(y, 0.42) * smooth(1, 0.7, y) * smooth(0, 0.14, u) * smooth(1, 0.86, u); });
  /** Four-point diffraction star. */
  readonly glint = paint(128, 128, (u, v, o) => { const x = Math.abs(u * 2 - 1), y = Math.abs(v * 2 - 1), e = smooth(1, 0.3, Math.max(x, y)); o[3] = (ga(x, 0.018) * Math.exp(-y * 5) + ga(y, 0.018) * Math.exp(-x * 5) + ga(Math.hypot(x, y), 0.09)) * e; });
  /** Burner plume in one of the exhaust styles: nozzle at u = 0, a hot core, Mach diamonds that fade downstream, a coloured rim. */
  flame(style: number): Cv {
    return (this.plumes[style] ??= paint(256, 64, (u, v, o) => {
      const b = BURNERS[style], y = Math.abs(v * 2 - 1), R = 0.74 * Math.pow(1 - u, 0.5) + 0.015, e = Math.exp(-((y / R) ** 2) * 2.4), f = Math.pow(1 - u, 1.35), k = Math.exp(-((y / (R * 0.45)) ** 2) * 2) * f, edge = smooth(0.35, 0.95, y / R) * smooth(0.75, 0.05, u);
      let d = 0; for (let i = 0; i < 7; i++) { const c = 0.06 + i * 0.112, w = 0.3 * Math.pow(1 - u, 0.7) + 0.02, l = Math.abs(u - c) / 0.05 + y / w; d += (ga(u - c, 0.022 + i * 0.002) * ga(y, w) * 0.75 + Math.max(0, 1 - l) * 0.6) * (1 - i * 0.115); }
      const hot = Math.min(1, k * 1.15 + d); for (let i = 0; i < 3; i++) { const body = b.body[i] + (b.rim[i] - b.body[i]) * edge; o[i] = body + (b.core[i] - body) * hot; }
      o[3] = Math.min(1, e * f * 0.5 + k * 0.55 + d * 0.95) * smooth(1, 0.86, y);
    }));
  }
  private plumes: Cv[] = [];
  readonly shell = paint(192, 192, (u, v, o) => { const r = Math.hypot(u * 2 - 1, v * 2 - 1); o[3] = r > 1 ? 0 : ga(r - 0.9, 0.035) * 0.9 + 0.16 * smooth(0.35, 0.9, r) * smooth(1, 0.9, r); });
  readonly foam = paint(192, 192, (u, v, o) => {
    const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x), n = 0.5 + 0.25 * Math.sin(a * 13 + 4 * Math.sin(a * 5)) + 0.25 * Math.sin(a * 29 + r * 21);
    o[3] = r > 1 ? 0 : (ga(r - 0.86, 0.05 + 0.04 * n) * (0.55 + 0.45 * n) + 0.42 * ga(r - 0.6, 0.06) * n + 0.2 * ga(r - 0.34, 0.12) * n) * smooth(1, 0.94, r);
  });
  /** Soft annulus: dust rings and the transonic cone. */
  readonly disc = paint(128, 128, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x); o[3] = smooth(0.12, 0.72, r) * smooth(1, 0.76, r) * (0.8 + 0.12 * Math.sin(a * 5) + 0.08 * Math.sin(a * 11 + 1)); });
  /** Scorched, broken ground, thrown outwards from the middle. */
  readonly crater = (() => { const n = turbulence(71); return paint(128, 128, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1, a = Math.atan2(y, x), q = Math.hypot(x, y), r = q * (1.1 + 0.34 * n(x * 1.3, y * 1.3)) + 0.16 * n(Math.cos(a) * 3, Math.sin(a) * 3), k = 0.75 + 0.5 * n(x * 5, y * 5); o[0] = 0.075 * k; o[1] = 0.064 * k; o[2] = 0.054 * k; o[3] = 0.92 * smooth(1, 0.22, r) * smooth(1, 0.8, q); }); })();
  /** Glowing scraps and small fires scattered through the crater. */
  readonly ember = (() => { const n = turbulence(83); return paint(128, 128, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), s = n(x * 6, y * 6) + 0.6 * n(x * 15 + 9, y * 15), k = smooth(0.24, 0.72, s) * smooth(0.85, 0.2, r); o[0] = 1; o[1] = 0.3 + 0.42 * k; o[2] = 0.05 + 0.2 * k * k; o[3] = Math.min(1, k * 0.95 + 0.2 * ga(r, 0.24)); }); })();
  readonly trench = paint(32, 128, (u, v, o) => { const x = Math.abs(u * 2 - 1) * (1.05 + 0.12 * Math.sin(v * 41)); o[0] = 0.08; o[1] = 0.065; o[2] = 0.05; o[3] = 0.85 * smooth(1, 0.35, x) * smooth(0, 0.14, v) * smooth(1, 0.86, v); });
  shadow(jet: number, far: boolean): Cv { const k = jet * 2 + (far ? 1 : 0); return (this.shades[k] ??= planform(JETS[jet].plan, far ? 13 : 4)); }
  private shades: Cv[] = [];
  /** Condensation sheet, streaked along the flow. */
  readonly sheet = paint(64, 96, (u, v, o) => { const x = Math.abs(u * 2 - 1); o[3] = smooth(1, 0.2, x) * smooth(0, 0.2, v) * smooth(1, 0.35, v) * (0.66 + 0.2 * Math.sin(u * 31) + 0.14 * Math.sin(u * 67 + v * 5)); });
  /** Kelvin wake, apex at the top edge. */
  readonly wake = paint(128, 128, (u, v, o) => { const x = Math.abs(u * 2 - 1), n = 0.7 + 0.3 * Math.sin(v * 46 - x * 9); o[3] = (ga(x - v * 0.86, 0.03 + v * 0.07) * 0.85 * n + ga(x, 0.05 + v * 0.13) * 0.55) * Math.pow(1 - v, 0.9) * smooth(0, 0.05, v) * smooth(1, 0.9, x); });
  /** Rim light and highlight of a bead on the canopy. */
  readonly bead = paint(48, 48, (u, v, o) => {
    const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), hi = ga(Math.hypot(x + 0.34, y + 0.4), 0.2), lo = smooth(0.62, 0.92, r) * smooth(1, 0.93, r);
    const dark = lo * smooth(0.25, -0.5, y);
    o[0] = o[1] = o[2] = hi + lo * smooth(-0.2, 0.8, y) > dark ? 1 : 0.05; o[3] = r > 1 ? 0 : Math.max(hi * 0.95, lo * (0.25 + 0.4 * Math.abs(y)));
  });
  /** Edge darkening, stretched over the whole view for greyout, redout and mist. */
  readonly edge = paint(64, 40, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1; o[3] = smooth(0.34, 1.16, Math.sqrt(x * x + y * y)); });
}

/** Multiplied colour variants of a sheet, keyed by a 12-bit colour. */
export class Tint {
  private m = new Map<number, Cv>();
  constructor(readonly base: Cv) {}
  get(r: number, g: number, b: number): Cv {
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4), hit = this.m.get(k);
    if (hit) return hit;
    if (this.m.size > 90) this.m.clear();
    const e = canvas(this.base.width, this.base.height), x = ctx2d(e), q = (v: number) => Math.min(255, ((v >> 4) << 4) + 8);
    x.drawImage(this.base, 0, 0);
    x.globalCompositeOperation = "multiply"; x.fillStyle = `rgb(${q(r)},${q(g)},${q(b)})`; x.fillRect(0, 0, e.width, e.height);
    x.globalCompositeOperation = "destination-in"; x.drawImage(this.base, 0, 0);
    this.m.set(k, e);
    return e;
  }
}
