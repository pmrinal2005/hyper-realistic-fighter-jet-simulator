// Procedural paint. Writes one square RGBA atlas per aircraft on a worker, with
// no canvas: albedo in RGB, and in alpha either gloss (128..255) or squadron
// trim (0 = solid trim colour). Layout: planform from above in the upper left,
// from below in the upper right, then four strips of fin along the bottom.
import { JETS, LIVERIES, type Kit } from "./hangar";
import { atlasX, GEO, onFoil, type Foil } from "./jetMesh";
import { clamp, mulberry, smooth } from "./math";

const S = 36.571; // texels per metre at 1024
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ── noise shared by every paint job: 256 x 256, tiling, three octaves, 0..1
let field: Float32Array | null = null;
function noise(): Float32Array {
  if (field) return field; const f = new Float32Array(65536), r = mulberry(77);
  for (const [n, a] of [[8, 0.5], [16, 0.3], [32, 0.2]]) { const g = Float32Array.from({ length: n * n }, r), k = n / 256; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = x * k, v = y * k, i = u | 0, j = v | 0, e = u - i, h = v - j, p = e * e * (3 - 2 * e), q = h * h * (3 - 2 * h), A = g[j * n + i], B = g[j * n + ((i + 1) % n)], C = g[((j + 1) % n) * n + i], D = g[((j + 1) % n) * n + ((i + 1) % n)]; f[y * 256 + x] += a * (A + (B - A) * p + (C + (D - C) * p - A - (B - A) * p) * q); } }
  return (field = f);
}
/** Bilinear, periodic every 256 units. */
const at = (f: Float32Array, x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = i & 255, v = (i + 1) & 255, p = (j & 255) << 8, q = ((j + 1) & 255) << 8, s = f[p | u] + (f[p | v] - f[p | u]) * a; return s + (f[q | u] + (f[q | v] - f[q | u]) * a - s) * b; };
const hash = (a: number, b: number): number => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1911520717); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Seven-by-four stroke digits. */
const DIGIT: number[][][] = [
  [[1, 0, 3, 0, 4, 1, 4, 6, 3, 7, 1, 7, 0, 6, 0, 1, 1, 0]], [[0.9, 1.1, 2, 0, 2, 7], [0.8, 7, 3.2, 7]], [[0, 1, 1, 0, 3, 0, 4, 1, 4, 2.6, 0, 7, 4, 7]], [[0, 1, 1, 0, 3, 0, 4, 1, 4, 2.7, 3.2, 3.5, 1.6, 3.5], [3.2, 3.5, 4, 4.3, 4, 6, 3, 7, 1, 7, 0, 6]], [[3, 7, 3, 0, 0, 4.8, 4, 4.8]],
  [[4, 0, 0, 0, 0, 3, 3, 3, 4, 4, 4, 6, 3, 7, 1, 7, 0, 6]], [[3.6, 0.4, 3, 0, 1, 0, 0, 1, 0, 6, 1, 7, 3, 7, 4, 6, 4, 4, 3, 3, 0, 3]], [[0, 0, 4, 0, 1.6, 7]], [[1, 0, 3, 0, 4, 1, 4, 2.6, 3, 3.4, 1, 3.4, 0, 2.6, 0, 1, 1, 0], [1, 3.4, 0, 4.2, 0, 6, 1, 7, 3, 7, 4, 6, 4, 4.2, 3, 3.4]], [[4, 4, 1, 4, 0, 3, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6, 3, 7, 1, 7, 0.4, 6.6]],
];

/** What a texture depends on; trim, glass and burner are applied while shading. */
export const paintKey = (k: Kit): string => `${k.jet}.${k.livery}.${k.tail}`;

export function paintLivery(kit: Kit, A = 1024): Uint8ClampedArray<ArrayBuffer> {
  const L = LIVERIES[kit.livery], G = GEO[kit.jet], J = JETS[kit.jet], type = kit.jet, d = new Uint8ClampedArray(A * A * 4), k = A / 1024, sc = S * k, H = A / 2, rows = Math.floor(706 * k), nf = noise(), C = L.c.map(rgb), belly = rgb(L.belly), nose = rgb(L.nose), rnd = mulberry(100 + kit.livery * 7 + type), W = G.wing, st = G.stab;
  const wide = atlasX(type, W.t[0]);
  // ── primitives, in atlas texels
  /** Convex polygon with one-texel edges. a: alpha to write, or -1 to keep it. */
  const poly = (p: number[], c: number[] | null, a: number, q = 1, x0 = 0, x1 = A, y0 = 0, y1 = A): void => {
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9, ar = 0; const n = p.length; for (let i = 0; i < n; i += 2) { l = Math.min(l, p[i]); r = Math.max(r, p[i]); t = Math.min(t, p[i + 1]); b = Math.max(b, p[i + 1]); const j = (i + 2) % n; ar += p[i] * p[j + 1] - p[j] * p[i + 1]; }
    const E: number[] = [], sg = ar < 0 ? -1 : 1; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], m = sg / (Math.hypot(dx, dy) || 1); E.push(-dy * m, dx * m, (dy * p[i] - dx * p[i + 1]) * m); }
    for (let y = Math.max(y0, Math.floor(t)); y <= Math.min(y1 - 1, Math.ceil(b)); y++) {
      let xl = Math.max(x0, Math.floor(l)), xr = Math.min(x1 - 1, Math.ceil(r)); for (let i = 0; i < E.length; i += 3) { const e = E[i], w = -(E[i + 1] * (y + 0.5) + E[i + 2] + 0.5); if (e > 1e-6) xl = Math.max(xl, Math.floor(w / e - 0.5)); else if (e < -1e-6) xr = Math.min(xr, Math.ceil(w / e - 0.5)); else if (w > 0) xr = -1; }
      for (let x = xl; x <= xr; x++) {
      let m = 1; for (let i = 0; i < E.length; i += 3) { const v = E[i] * (x + 0.5) + E[i + 1] * (y + 0.5) + E[i + 2] + 0.5; if (v < m) { m = v; if (m <= 0) break; } } if (m <= 0) continue; m *= q; const o = (y * A + x) * 4;
      if (c) for (let i = 0; i < 3; i++) d[o + i] += (c[i] - d[o + i]) * m; if (a >= 0) d[o + 3] += (a - d[o + 3]) * m;
    } }
  };
  /** Stroke: scales colour by (1 - q) at its core, optionally sets gloss. */
  const line = (ax: number, ay: number, bx: number, by: number, w: number, q: number, gl = -1, lift = 0): void => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, h = w / 2 + 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - h)); y <= Math.min(A - 1, Math.ceil(Math.max(ay, by) + h)); y++) {
      // only the stretch of this row that lies near the stroke
      let l = Math.min(ax, bx) - h, r = Math.max(ax, bx) + h; if (Math.abs(dy) > 1e-6) { const s = dx / dy, e = h * Math.sqrt(1 + s * s) + Math.abs(s), c = ax + (y + 0.5 - ay) * s; l = Math.max(l, c - e); r = Math.min(r, c + e); }
      for (let x = Math.max(0, Math.floor(l)); x <= Math.min(A - 1, Math.ceil(r)); x++) { const px = x + 0.5 - ax, py = y + 0.5 - ay, t = clamp((px * dx + py * dy) / l2, 0, 1), m = clamp(w / 2 + 0.5 - Math.hypot(px - dx * t, py - dy * t), 0, 1); if (m <= 0) continue; const o = (y * A + x) * 4, v = 1 - q * m; for (let i = 0; i < 3; i++) d[o + i] = d[o + i] * v + lift * m; if (gl >= 0) d[o + 3] += (gl - d[o + 3]) * m; }
    }
  };
  const X = (x: number, half = 0): number => half * H + (Math.sign(x) * atlasX(type, Math.abs(x)) + 7) * sc, Z = (z: number): number => (z + 10) * sc;

  // ── base coat, camouflage, belly and grime
  const pw = J.noz[0], fr = L.panel, soft = L.mode === "soft", ga = 128 + L.gloss * 127;
  const inFoil = (w: Foil, xw: number, ax: number, z: number): number => { const s = (ax - atlasX(type, w.r[0])) / (xw - atlasX(type, w.r[0])); if (s < 0 || s > 1.02) return -1; const le = w.r[1] + (w.t[1] - w.r[1]) * s, te = w.r[2] + (w.t[2] - w.r[2]) * s, c = (z - le) / (te - le); return c < -0.03 || c > 1.03 ? -1 : s * 0.98 + (Math.floor(clamp(c, 0, 0.999) * 100) + 1) * 2; };
  // widest part of the aircraft on every row; nothing outside is ever looked up
  const span = new Float32Array(rows); { const q = J.plan; for (let y = 0; y < rows; y++) { const z = (y + 0.5) / sc - 10; let m = 0; for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], l = Math.min(a[1], b[1]), h = Math.max(a[1], b[1]); if (z < l - 0.35 || z > h + 0.35) continue; const t = clamp((z - a[1]) / (b[1] - a[1] || 1), 0, 1); m = Math.max(m, a[0] + (b[0] - a[0]) * t); } span[y] = Math.min(7, atlasX(type, m) + 0.95); } }
  let n = 0, m = 0, n2 = 0, n3 = 0;
  for (let y = 0; y < rows; y++) for (let x = 0, o = y * A * 4; x < A; x++, o += 4) {
    const under = x >= H, px = ((under ? x - H : x) + 0.5) / sc - 7, ax = Math.abs(px); if (ax > span[y]) continue; const z = (y + 0.5) / sc - 10, wf = inFoil(W, wide, ax, z); let r: number, g: number, b: number, gl = ga, tone = 1;
    if (!(x & 1) || ax > span[y] - 0.06) { n = at(nf, px * 9 + 40, z * 9 + 90); m = at(nf, px * 11 + 160, z * 7 + 20); n2 = at(nf, px * 46 + 11, z * 3.1 + 130); n3 = at(nf, px * 31 + 70, z * 31 + 15); }
    if (under) { r = belly[0]; g = belly[1]; b = belly[2]; } else {
      let c = C[0]; r = c[0]; g = c[1]; b = c[2];
      if (soft) { const t = smooth(0.47, 0.5, n), e = smooth(0.6, 0.625, m); c = C[1]; r += (c[0] - r) * t; g += (c[1] - g) * t; b += (c[2] - b) * t; c = e > 0.5 ? C[2] : C[3]; const u = Math.max(e, smooth(0.36, 0.335, m)); r += (c[0] - r) * u; g += (c[1] - g) * u; b += (c[2] - b) * u; }
      else if (L.mode === "flanker") { const t = smooth(0.5, 0.535, at(nf, px * 5.2 + 30, z * 5.2 + 60)), e = smooth(0.585, 0.62, m); c = C[1]; r += (c[0] - r) * t; g += (c[1] - g) * t; b += (c[2] - b) * t; c = C[2]; r += (c[0] - r) * e; g += (c[1] - g) * e; b += (c[2] - b) * e; }
      else if (L.mode === "weave") { const u = Math.floor(px / 0.12), v = Math.floor(z / 0.12), up = ((u + v) & 3) < 2; tone *= up ? 1.2 : 0.84; gl += up ? 14 : -26; }
    }
    // panels differ a little in tone and sheen; wing panels follow the planform
    const cell = wf >= 0 ? hash(Math.floor(((wf % 2) / 0.98) * 6) + 31, Math.floor((Math.floor(wf / 2) - 1) / 21) + (px < 0 ? 50 : 0)) : hash(Math.floor(z * 0.85 + 40), Math.floor(ax * 1.25) + (px < 0 ? 70 : 0) + (under ? 9 : 0));
    tone *= 1 + (cell - 0.5) * 0.11 * fr; gl += (cell - 0.5) * 46;
    if (L.mode === "weave" && cell > 0.8 && !under) { const c = cell > 0.92 ? C[3] : C[1]; r = c[0]; g = c[1]; b = c[2]; tone = 0.96 + 0.09 * hash(x, 5); gl = 236; }
    // the leading edge carries a strip of other material; streaks run with the airflow
    if (wf >= 0) { const c = (Math.floor(wf / 2) - 1) / 100; if (c < 0.05) { tone *= 0.8; gl -= 30; } }
    const gr = hash(x, y) - 0.5; tone *= 1 + (n2 - 0.5) * 0.2 * fr + (n3 - 0.5) * 0.1 + gr * 0.045; gl += (n2 - 0.5) * 60 + gr * 14;
    if (z > J.noz[2] - 3.1) { const soot = smooth(J.noz[2] - 3.1, J.noz[2] - 0.2, z) * Math.exp(-(((ax - pw) / 0.75) ** 2)) * (0.62 + n3 * 0.4); tone *= 1 - soot * 0.62; gl -= soot * 70; }
    if (z < G.radome) { r = nose[0]; g = nose[1]; b = nose[2]; tone = 1 + (n3 - 0.5) * 0.08; gl = 128 + 40; }
    d[o] = r * tone; d[o + 1] = g * tone; d[o + 2] = b * tone; d[o + 3] = clamp(gl, 134, 255);
  }
  if (L.mode === "splinter") for (let i = 0; i < 46; i++) { // hard-edged facets over the whole planform
    const x = rnd() * 14 - 7, z = rnd() * 19 - 9.6, a = rnd() * 6.283, w = 0.7 + rnd() * 1.7, l = 1.4 + rnd() * 3, c = Math.cos(a), s = Math.sin(a), p: number[] = []; for (const [u, v] of [[-w, -l * 0.6], [w * (0.2 + rnd() * 0.8), -l * (0.5 + rnd() * 0.5)], [w, l * rnd() * 0.6], [-w * rnd(), l]]) p.push((x + u * c - v * s + 7) * sc, (z + u * s + v * c + 10) * sc); if (Math.abs(x) - l > span[clamp(Math.floor((z + 10) * sc), 0, rows - 1)] + 1.2) continue; poly(p, C[1 + (i % 3)], -1, 0.94, 0, H, Math.ceil((G.radome + 10) * sc), rows);
  }
  if (L.mode === "ace") for (const m of [-1, 1]) { // crimson outer wings, spine and nose band
    const w = (s: number, c: number) => { const p = onFoil(W, s, c); return [X(p[0] * m), Z(p[2])]; }, c = C[1], e = C[3];
    poly([...w(0.4, -0.05), ...w(1.06, -0.1), ...w(1.06, 1.1), ...w(0.58, 1.05)], c, -1, 0.95); poly([...w(0.3, -0.05), ...w(0.345, -0.05), ...w(0.525, 1.05), ...w(0.48, 1.05)], e, -1, 0.95);
    poly([X(0), Z(-3.2), X(0.3 * m), Z(-3.2), X(0.52 * m), Z(1), X(0.3 * m), Z(7.6), X(0), Z(7.6)], c, -1, 0.95); poly([X(0), Z(G.radome + 0.1), X(1.4 * m), Z(G.radome + 0.1), X(1.6 * m), Z(G.radome + 0.55), X(0), Z(G.radome + 0.55)], c, -1, 0.95);
    const t = (s: number, q: number) => { const p = onFoil(st, s, q); return [X(p[0] * m), Z(p[2])]; }; poly([...t(0.5, -0.05), ...t(1.05, -0.05), ...t(1.05, 1.05), ...t(0.5, 1.05)], c, -1, 0.95);
  }

  // ── squadron trim: wingtips, bars, intake chevrons, nose flash
  for (const hf of [0, 1]) for (const m of [-1, 1]) {
    const w = (f: Foil, s: number, c: number) => { const p = onFoil(f, s, c); return [X(p[0] * m, hf), Z(p[2])]; }, clip = [hf * H, hf * H + H] as const;
    poly([...w(W, 0.945, -0.2), ...w(W, 1.08, -0.3), ...w(W, 1.08, 1.3), ...w(W, 0.945, 1.2)], null, 0, 1, clip[0], clip[1]);
    if (!hf) { poly([...w(W, 0.86, -0.02), ...w(W, 0.9, -0.02), ...w(W, 0.9, W.c - 0.03), ...w(W, 0.86, W.c - 0.03)], null, 0, 1, clip[0], clip[1]); const zi = -4.05; poly([X(1.02 * m), Z(zi), X(1.5 * m), Z(zi + 0.62), X(1.5 * m), Z(zi + 0.9), X(1.02 * m), Z(zi + 0.28)], null, 0); poly([X(1.02 * m), Z(zi + 0.55), X(1.5 * m), Z(zi + 1.17), X(1.5 * m), Z(zi + 1.3), X(1.02 * m), Z(zi + 0.68)], null, 0); }
    if (type === 3) poly([...w(st, 0.8, -0.1), ...w(st, 1.1, -0.2), ...w(st, 1.1, 1.2), ...w(st, 0.8, 1.1)], null, 0, 1, clip[0], clip[1]);
  }

  // ── joints, hatches, walkways
  const joint = 0.5 * fr, big = k > 0.9, seam = (ax: number, ay: number, bx: number, by: number, q = 1, w = 1.25): void => { line(ax + 1, ay + 1, bx + 1, by + 1, w * k + 0.2, 0, -1, 9 * q); line(ax, ay, bx, by, w * k + 0.35, joint * q, 128); };
  for (const hf of [0, 1]) {
    for (let z = G.radome; z < 6.8; z += 1.18 + 0.25 * hash(Math.round(z * 10), type)) { const w = z < -5 ? 0.95 : 1.9, v = z < G.radome + 0.1 ? 0 : 0.16; line(X(-w, hf), Z(z), X(-0.4, hf), Z(z + v), 1.5 * k, joint, 128); line(X(-0.4, hf), Z(z + v), X(0.4, hf), Z(z + v), 1.5 * k, joint, 128); line(X(0.4, hf), Z(z + v), X(w, hf), Z(z), 1.5 * k, joint, 128); }
    for (const m of [-1, 1]) {
      const p = (f: Foil, s: number, c: number) => { const q = onFoil(f, s, c); return [X(q[0] * m, hf), Z(q[2])]; }, sg = (f: Foil, s0: number, c0: number, s1: number, c1: number, q = 1) => { const a = p(f, s0, c0), b = p(f, s1, c1); seam(a[0], a[1], b[0], b[1], q); };
      for (const c of [0.05, 0.19, 0.36, 0.56, W.c]) sg(W, 0.02, c, 0.98, c, c === W.c ? 1.5 : 0.8); for (const s of [0.16, 0.32, 0.49, 0.66, 0.84]) sg(W, s, 0.05, s, W.c, 0.75); for (const s of W.f!) sg(W, s, W.c, s, 1, 1.5);
      for (const c of [0.12, 0.62]) sg(st, 0.05, c, 0.97, c, 0.7); for (const s of [0.36, 0.7]) sg(st, s, 0.05, s, 0.95, 0.6);
      seam(X(0.62 * m, hf), Z(-4.6), X(0.66 * m, hf), Z(6.4), 0.8); seam(X(1.24 * m, hf), Z(-3), X(1.3 * m, hf), Z(6.2), 0.7);
      for (let i = 0; i < 15; i++) { const x = 0.35 + rnd() * 4.4, z = rnd() * 9 - 3, w = 0.1 + rnd() * 0.26, h = 0.08 + rnd() * 0.2; if (z < (x - 1.6) * 0.95 - 1.2 || z > 4.8) continue; const a = X((x - w) * m, hf), b = X((x + w) * m, hf), c = Z(z), e = Z(z + h * 2); for (const [u, v, s, t] of [[a, c, b, c], [b, c, b, e], [b, e, a, e], [a, e, a, c]]) line(u, v, s, t, 0.9 * k + 0.2, joint * 0.7, 132); }
      if (hf) { // saw-toothed weapon bay doors
        const x0 = X(0.06 * m, 1), x1 = X(0.96 * m, 1); for (const z of [-2.2, 2.4]) { const n = 4; for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, mid = (a + b) / 2, u = Z(z), v = Z(z + 0.22); line(a, u, mid, v, 1.5 * k, joint * 1.3, 128); line(mid, v, b, u, 1.5 * k, joint * 1.3, 128); } } line(x0, Z(-2.2), x0, Z(2.4), 1.5 * k, joint * 1.3, 128); line(x1, Z(-2.2), x1, Z(2.4), 1.5 * k, joint * 1.3, 128);
      } else { // walkway and low-visibility star
        const a = p(W, 0.05, 0.3), b = p(W, 0.05, 0.62), c = p(W, 0.2, 0.36), e = p(W, 0.2, 0.6); for (const [u, v] of [[a, b], [b, e], [e, c], [c, a]]) line(u[0], u[1], v[0], v[1], 1.3 * k, 0.4, 130); const q = p(W, 0.56, 0.42), R = 13 * k; for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 - 1.571; line(q[0], q[1], q[0] + Math.cos(t) * R, q[1] + Math.sin(t) * R, 4.4 * k, 0.42, 132); } for (const s of [-1, 1]) poly([q[0] + s * 13 * k, q[1] - 4 * k, q[0] + s * 26 * k, q[1] - 4 * k, q[0] + s * 26 * k, q[1] + 4 * k, q[0] + s * 13 * k, q[1] + 4 * k], [40, 44, 48], -1, 0.42);
      }
      if (big) for (const c of [0.36, W.c]) for (let s = 0.04; s < 0.96; s += 0.021) { const q = p(W, s, c + 0.012); line(q[0], q[1], q[0] + 0.01, q[1], 1.1, 0.24); } // fasteners
    }
  }

  // ── fins: right outer, right inner, left outer, left inner
  const F = G.fin, fc = L.mode === "ace" ? C[1] : C[0], f2 = L.mode === "ace" ? C[0] : C[1], y0 = Math.floor(720 * k), num = [Math.floor(kit.tail / 10), kit.tail % 10], base = 0.995 * A;
  for (let f = 0; f < 4; f++) {
    const x0 = Math.floor(A * (0.004 + f * 0.185) - 2 * k), x1 = Math.ceil(A * (0.004 + f * 0.185) + 5 * sc + 3 * k), u0 = A * (0.004 + f * 0.185), mirror = f === 0 || f === 3, fx = (z: number) => u0 + (z - (F?.z ?? 3)) * sc, fy = (h: number) => base - h * sc * 2.4;
    if (!F || (F.single && (f & 1))) continue; let st2 = 0, v = 0; const top = Math.max(y0, Math.floor(base - F.h * 1.06 * sc * 2.4));
    for (let y = top; y < A; y++) for (let x = x0; x < x1; x++) {
      const o = (y * A + x) * 4, u = (x - u0) / sc, h = (base - y) / sc / 2.4; if (!(x & 1) || x === x0) { v = smooth(0.49, 0.52, L.mode === "splinter" || L.mode === "ace" ? (u * 0.55 - h * 0.6 + 0.35) * 0.5 : at(nf, u * 11 + f * 60, h * 11)); st2 = at(nf, u * 3 + 9, h * 44); } const gr = hash(x, y) - 0.5, tn = 1 + (st2 - 0.5) * 0.16 * fr + gr * 0.05 - smooth(0.5, 0, h) * 0.12;
      let q = v; if (L.mode === "plain" || L.mode === "weave") q = 0; const w = L.mode === "weave" ? (((Math.floor(u / 0.12) + Math.floor(h / 0.12)) & 3) < 2 ? 1.2 : 0.84) : 1; for (let i = 0; i < 3; i++) d[o + i] = (fc[i] + (f2[i] - fc[i]) * q) * tn * w; d[o + 3] = clamp(ga + (st2 - 0.5) * 60 + (w - 1) * 90, 134, 255);
    }
    const e = (s: number, c: number) => { const le = F.r[0] + (F.t[0] - F.r[0]) * s, te = F.r[1] + (F.t[1] - F.r[1]) * s; return [fx(le + (te - le) * c), fy(F.h * s)]; }, clip = [x0, x1, y0, A] as const;
    poly([...e(0.8, -0.2), ...e(1.1, -0.2), ...e(1.1, 1.3), ...e(0.8, 1.3)], null, 0, 1, ...clip); poly([...e(0.735, -0.1), ...e(0.765, -0.1), ...e(0.765, 1.1), ...e(0.735, 1.1)], null, 0, 1, ...clip);
    const sm = (s0: number, c0: number, s1: number, c1: number, q: number) => { const a = e(s0, c0), b = e(s1, c1); line(a[0], a[1], b[0], b[1], 1.6 * k, joint * q, 128); }; sm(0.02, F.c, 0.9, F.c, 1.6); sm(0.02, 0.1, 0.97, 0.1, 1); for (const s of [0.24, 0.5]) sm(s, 0.04, s, 0.98, 0.8);
    // tail number, readable from both sides
    const lum = fc[0] * 0.3 + fc[1] * 0.6 + fc[2] * 0.1, ink = lum < 92 ? [186, 192, 198] : [30, 33, 37], cx = e(0.4, 0.46), gw = 0.34 * sc, gh = gw * 2.4 * 1.05;
    num.forEach((n, i) => { for (const s of DIGIT[n]) for (let q = 0; q + 3 < s.length; q += 2) { const lx = (v: number) => cx[0] + (mirror ? -1 : 1) * ((i - 0.5) * gw * 1.55 + (v / 4 - 0.5) * gw), ly = (v: number) => cx[1] + (v / 7 - 0.5) * gh, a = lx(s[q]), b = ly(s[q + 1]), c = lx(s[q + 2]), g = ly(s[q + 3]), w = 5.4 * k, dx = c - a, dy = g - b, m = Math.hypot(dx, dy) || 1, nx = (-dy / m) * w * 0.5, ny = (dx / m) * w * 0.5, ex = (dx / m) * w * 0.4, ey = (dy / m) * w * 0.4; poly([a + nx - ex, b + ny - ey, c + nx + ex, g + ny + ey, c - nx + ex, g - ny + ey, a - nx - ex, b - ny - ey], ink, 150, 0.9, ...clip); } });
  }
  return d;
}
