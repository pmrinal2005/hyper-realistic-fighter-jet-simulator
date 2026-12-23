import re
p='native/patrol.c'; s=open(p).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)>=1, a[:80]
    s=s.replace(a,b,n)
rep('#define F_JLOD 183\n','#define F_JLOD 183\n#define F_JX 184\n')
rep('#define ENVN 32\n','#define ENVN 64\n')
rep('typedef struct { const float *sx, *sy, *iz, *uv, *lin, *g; const f4 *WN, *VD, *VS, *E; const u16* idx; const u8 *mats, *tx; int tn, lod; float ab, dmg; f4 L, sun, acc, tz, can, burn; float ro, f0; } JS_;',
'''typedef struct { const float *sx, *sy, *iz, *uv, *lin, *g; const f4 *WN, *VD, *VS, *E; const u16* idx; const u8 *mats, *tx; int tn, lod; float ab, dmg; f4 L, sun, acc, tz, can, burn; float ro, f0; const f4 *P, *R; f4 eye, sb; float seat, clear, shift, mirror; } JS_;''')
# paint: alpha is trim below 122, gloss above 128; the radome is painted like the rest
rep('''if (T->mat == 0) { const int* q = (const int*)J->tx + iv * tn + iu; const f4 e = blend4(q[0], q[1], q[tn], q[tn + 1], (int)((U - iu) * 256), (int)((V - iv) * 256)); A = (f4){ J->lin[(int)e[0]], J->lin[(int)e[1]], J->lin[(int)e[2]], 0 }; const float ac = 1 - e[3] * (1 / 255.f); if (ac > 0.004f) A += (J->acc - A) * sp(ac); *wear = (e[1] - 96) * 0.0011f; }''',
'''{ const int* q = (const int*)J->tx + iv * tn + iu; const f4 e = blend4(q[0], q[1], q[tn], q[tn + 1], (int)((U - iu) * 256), (int)((V - iv) * 256)); A = (f4){ J->lin[(int)e[0]], J->lin[(int)e[1]], J->lin[(int)e[2]], 0 }; const float ac = 1 - e[3] * (1 / 122.f); if (ac > 0.004f) { A += (J->acc - A) * sp(ac); *wear = 0; } else *wear = (191.f - e[3]) * 0.0042f; }''')
# cockpit interior
rep('/** Splits the light reaching a point into what the paint tints and what it mirrors. */','''/** Crew and cockpit as ellipsoids around the pilot's eyes: centre, inverse radii, colour, sheen. */
static const float CREW[7][10] = {
  { 0, 0.02f, 0.03f, 6.4f, 5.6f, 5.6f, 0.5f, 0.52f, 0.5f, 0.05f }, { 0, -0.015f, -0.045f, 7.4f, 8.6f, 7.2f, 0.012f, 0.014f, 0.02f, 0.5f }, { 0, -0.46f, 0.08f, 3.6f, 3.2f, 5.2f, 0.09f, 0.105f, 0.06f, 0 },
  { 0, -0.28f, 0.34f, 4.3f, 1.8f, 9, 0.022f, 0.022f, 0.025f, 0.02f }, { 0, 0.1f, 0.33f, 5.6f, 6.2f, 9.5f, 0.05f, 0.048f, 0.04f, 0.02f }, { 0, -0.5f, -0.95f, 2.6f, 4.4f, 2.6f, 0.016f, 0.017f, 0.019f, 0.03f }, { 0, -0.12f, -0.82f, 9, 4.6f, 40, 0.05f, 0.11f, 0.07f, 0.35f } };
/** What the glass lets through: a ray in the body frame against the crew. */
static __attribute__((noinline)) f4 inside(const JS_* J, const Tri* T, f4 w, f4 v, f4 amb) {
  const int a = J->idx[T->t], b = J->idx[T->t + 1], d = J->idx[T->t + 2]; const f4 q = J->P[a] * sp(w[0]) + J->P[b] * sp(w[1]) + J->P[d] * sp(w[2]) - J->eye, k = { dt3(J->R[0], v), dt3(J->R[1], v), dt3(J->R[2], v), 0 };
  float best = 1e9f; f4 C = amb * (f4){ 0.03f, 0.031f, 0.034f, 0 };
  for (int s = 0; s < (J->seat > 0.1f ? 2 : 1); s++) for (int i = 0; i < 7; i++) {
    const float* e = CREW[i]; const f4 iv = { e[3], e[4], e[5], 0 }, o = (q - (f4){ e[0], e[1], e[2] + s * J->seat, 0 }) * iv, h = k * iv; const float A = dt3(h, h), B = dt3(o, h), Q = B * B - A * (dt3(o, o) - 1); if (Q <= 0) continue;
    const float t = (-B - sqrf(Q)) / A; if (t < 0 || t > best) continue; best = t; f4 n = (o + h * sp(t)) * iv; n *= sp(1 / sqrf(dt3(n, n) + 1e-9f));
    const float l = maxf(0, dt3(n, J->sb)), g = 1 + dt3(n, k), g2 = g * g; C = (f4){ e[6], e[7], e[8], 0 } * (J->sun * sp(l * 0.8f) + amb * sp(0.45f + 0.4f * n[1])) + amb * sp(e[9] * (0.25f + g2 * g2)) + J->sun * sp(e[9] * (l > 0.93f ? (l - 0.93f) * 9 : 0));
  }
  return C;
}
/** Splits the light reaching a point into what the paint tints and what it mirrors. */''')
rep('''  if (mat == 2) { const float f1 = 1 - vn, f2 = f1 * f1; C = envat(J->E, ENVN, v + N * sp(2 * vn)) * J->can * sp(0.5f + 0.41f * f2 * f2 * f1); } // the canopy is a tinted mirror
  else C = T->s0 * w0 + T->s1 * w1 + T->s2 * w2;''',
'''  const float g1 = 1 - vn, g2 = g1 * g1, g5 = g2 * g2 * g1; f4 tint = J->can;
  if (mat == 2) { // the canopy is a tinted mirror with a cockpit behind it
    if (J->shift > 0) tint = max4(tint + (f4){ 0.95f, -0.62f, 0.5f, 0 } * sp(J->shift * g1), sp(0.04f));
    C = envat(J->E, ENVN, v + N * sp(2 * vn)) * tint * sp(J->mirror * (0.36f + 0.62f * g5)); if (J->clear > 0.04f) C += inside(J, T, w, v, D) * (tint * sp(0.55f) + sp(0.45f)) * sp(J->clear * (1 - g5));
  } else {
    C = T->s0 * w0 + T->s1 * w1 + T->s2 * w2;
    if (mat == 0) { const float ro = J->ro + wear, g = clampf(1.2f - ro * 2.1f, 0, 0.9f); if (g > 0.03f) C = C * sp(1 - g) + envat(J->E, ENVN, v + N * sp(2 * vn)) * sp(g * (J->f0 + (maxf(1 - ro, J->f0) - J->f0) * g5) * 0.9f); }
  }''')
rep('(mat == 2 ? J->can * sp(0.8f) + sp(0.2f) : sp(1))','(mat == 2 ? tint * sp(0.8f) + sp(0.2f) : sp(1))')
rep('V3(F_JB + JBURN), g[JRO], g[JF0] };','V3(F_JB + JBURN), g[JRO], g[JF0], PTR(f4, J_POS), PTR(f4, J_RM) + 36, V3(F_JX), V3(F_JSUN), p[F_JX + 3], p[F_JX + 4], p[F_JX + 5], p[F_JX + 6] };')
rep('V3(LD), V3(LC) * sp(g[JSUN]), V3(F_JB + JACC), PTR(f4, J_RM)[2]','V3(LD), V3(LC) * sp(g[JSUN]), V3(F_JB + JACC), PTR(f4, J_RM)[2]')
# display helpers
rep('/** Lays runs of premultiplied pixels over a picture','''/** Foreground wins: every coarse depth cell takes the nearest depth around it, so a ridge line moves in one piece when the picture is corrected for parallax. */
X(spread)(const float* D, float* O, int cols, int n, float* T) {
  for (int m = 0; m < cols; m++) {
    const float* a = D + m * n; float* t = T + m * n; int r = 1; t[0] = maxf(a[0], a[1]);
    for (; r + 4 < n; r += 4) *(f4_u*)(t + r) = max4(max4(*(const f4_u*)(a + r - 1), *(const f4_u*)(a + r)), *(const f4_u*)(a + r + 1));
    for (; r < n - 1; r++) t[r] = maxf(maxf(a[r - 1], a[r]), a[r + 1]); t[n - 1] = maxf(a[n - 2], a[n - 1]);
  }
  for (int m = 0; m < cols; m++) { const float *a = T + maxi(0, m - 1) * n, *b = T + m * n, *d = T + mini(cols - 1, m + 1) * n; float* o = O + m * n; int r = 0; for (; r + 4 <= n; r += 4) *(f4_u*)(o + r) = max4(max4(*(const f4_u*)(a + r), *(const f4_u*)(b + r)), *(const f4_u*)(d + r)); for (; r < n; r++) o[r] = maxf(maxf(a[r], b[r]), d[r]); }
}
/** Frosted glass: a rectangle of the picture becomes a soft blur of itself, with rounded corners. T holds the coarse grid. */
X(frost)(int* out, int W, int x0, int y0, int x1, int y1, f4* T, int rad) {
  const int gw = ((x1 - x0 + 15) >> 4) + 1, gh = ((y1 - y0 + 15) >> 4) + 1; if (x1 <= x0 || y1 <= y0) return;
  for (int j = 0; j < gh; j++) for (int i = 0; i < gw; i++) {
    int r = 0, g = 0, b = 0; for (int v = -9; v <= 9; v += 6) for (int u = -9; u <= 9; u += 6) { const int c = out[mini(y1 - 1, maxi(y0, y0 + j * 16 + v)) * W + mini(x1 - 1, maxi(x0, x0 + i * 16 + u))]; r += c & 255; g += (c >> 8) & 255; b += (c >> 16) & 255; }
    T[j * gw + i] = (f4){ r * 4.f, g * 4.f, b * 4.f, 0 };
  }
  for (int pass = 0; pass < 3; pass++) {
    for (int j = 0; j < gh; j++) { f4 *t = T + j * gw, l = t[0]; for (int i = 0; i < gw; i++) { const f4 m = t[i]; t[i] = (l + t[mini(gw - 1, i + 1)]) * sp(0.25f) + m * sp(0.5f); l = m; } }
    for (int i = 0; i < gw; i++) { f4 l = T[i]; for (int j = 0; j < gh; j++) { const f4 m = T[j * gw + i]; T[j * gw + i] = (l + T[mini(gh - 1, j + 1) * gw + i]) * sp(0.25f) + m * sp(0.5f); l = m; } }
  }
  for (int j = 0; j + 1 < gh; j++) for (int y = 0, e = mini(16, y1 - y0 - j * 16); y < e; y++) {
    const int Y = y0 + j * 16 + y, dy = mini(Y - y0, y1 - 1 - Y), in = dy < rad ? rad - (int)sqrf((float)(rad * rad - (rad - dy) * (rad - dy))) : 0, xa = x0 + in, xb = x1 - in; int* o = out + Y * W; const f4 fy = sp(y * (1 / 16.f)); const f4* t = T + j * gw;
    for (int i = 0; i + 1 < gw; i++) {
      const f4 a = t[i] + (t[i + gw] - t[i]) * fy, b = t[i + 1] + (t[i + 1 + gw] - t[i + 1]) * fy; int x = x0 + i * 16; const int xe = mini(x + 16, xb);
#ifdef __wasm_simd128__
      if (x >= xa && x + 16 <= xb) {
        const v128_t A = wasm_i32x4_trunc_sat_f32x4((v128_t)a), S = wasm_i32x4_trunc_sat_f32x4((v128_t)((b - a) * sp(1 / 16.f))), ff = wasm_i32x4_splat(0xff000000), k = wasm_i16x8_splat(32); v128_t p = wasm_i16x8_add(wasm_i16x8_narrow_i32x4(A, wasm_i32x4_add(A, S)), k); const v128_t s2 = wasm_i16x8_shl(wasm_i16x8_narrow_i32x4(S, S), 1);
        for (int q = 0; q < 4; q++) { const v128_t p1 = wasm_i16x8_add(p, s2); wasm_v128_store(o + x + q * 4, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_i16x8_shr(p, 6), wasm_i16x8_shr(p1, 6)), ff)); p = wasm_i16x8_add(p1, s2); }
        continue;
      }
#endif
      for (; x < xe; x++) if (x >= xa) { const f4 c = a + (b - a) * sp((x - x0 - i * 16) * (1 / 16.f)); o[x] = 0xff000000 | (int)(c[0] * (1 / 64.f)) | ((int)(c[1] * (1 / 64.f)) << 8) | ((int)(c[2] * (1 / 64.f)) << 16); }
    }
  }
}
/** Lays runs of premultiplied pixels over a picture''')
rep('typedef int i4 __attribute__((vector_size(16)));','typedef float f4_u __attribute__((vector_size(16), aligned(4)));\ntypedef int i4 __attribute__((vector_size(16)));')
open(p,'w').write(s)

p='src/game/raster.ts'; s=open(p).read()
rep('import { buildJet, buildMissile, HINGE, PART, PARTS, type Mesh } from "./jetMesh";','import { JETS, type Kit } from "./hangar";\nimport { buildJet, buildMissile, HINGE, PART, PARTS, type Mesh } from "./jetMesh";\nimport { paintLivery } from "./livery";')
rep('''/** Floats per draw job. */
export const JOB = 48;''','''/** Floats per draw job; the first JC of them are handed to the compiled core as they are. */
export const JOB = 56, JC = 48;''')
rep('SWEEP: 44, CANARD: 45, NX: 46, NY: 47 } as const;','SWEEP: 44, CANARD: 45, NX: 46, NY: 47, VEC: 48, CLEAR: 49, SHIFT: 50, MIRROR: 51, REV: 52 } as const;')
rep('export const BIG = 2, SLOTS = 14;','export const BIG = 1, SLOTS = 22;')
rep('const ENV = 32,','const ENV = 64,')
rep('MEM = 72 << 20,','MEM = 84 << 20,')
rep('private tex: number[][] = []; private lod0: number[] = [];','private tex: (number[] | null)[] = new Array(SLOTS).fill(null); private lod0 = Array.from({ length: SLOTS }, (_, q) => (q < BIG ? 0 : 1)); private blank: number[];')
rep('top = 9000,','top = 14000,')
a=s.index('    // paint slots with their mips'); b=s.index('  private set(k: number')
s=s[:a]+'''    // until its paint has arrived an aircraft is plain grey
    const grey = b.take(4096 * 4); this.n.u8.fill(110, grey, grey + 4096 * 4); for (let k = grey + 3; k < grey + 4096 * 4; k += 4) this.n.u8[k] = 190; this.blank = [grey];
  }
'''+s[b:]
a=s.index('  /** Uploads a 1024 x 1024 paint job'); b=s.index('  /** Builds and uploads an airframe')
s=s[:a]+'''  /** Paints a kit into a slot and builds its mips. */
  texture(slot: number, kit: Kit): void {
    const l0 = this.lod0[slot], at = (this.tex[slot] ??= Array.from({ length: 6 - l0 }, (_, l) => this.b.take((1024 >> (l + l0)) ** 2 * 4))); let w = 1024 >> l0, s: Uint8Array | Uint8ClampedArray = paintLivery(kit, w);
    for (let l = 0; l < at.length; l++) {
      this.n.u8.set(s, at[l]); if (l === at.length - 1) break;
      const h = w >> 1, d = new Uint8Array(h * h * 4); for (let y = 0, o = 0; y < h; y++) for (let x = 0, a = y * 2 * w * 4; x < h; x++, a += 8) for (let c = 0; c < 4; c++, o++) d[o] = (s[a + c] + s[a + 4 + c] + s[a + w * 4 + c] + s[a + w * 4 + 4 + c] + 2) >> 2;
      s = d; w = h;
    }
  }
'''+s[b:]
# environment: soft broken cloud instead of a sine pattern
rep("const w = cv * Math.min(1, y * 5) * (0.5 + 0.5 * Math.sin(x * 9 + 1.3 * Math.sin(z * 7)) * Math.sin(z * 8 + x * 3)); for (let n = 0; n < 3; n++)","const k0 = 1 / (y + 0.32), t = puff(x * k0 * 2.6 + 9, z * k0 * 2.6 + 5), w = cv * Math.min(1, y * 5) * smooth(0.4, 0.66, t) * (0.7 + 0.6 * t); for (let n = 0; n < 3; n++)")
rep("t = 0.82 + 0.3 * Math.sin(x * 11 + 2 * Math.sin(z * 5)) * Math.sin(z * 13);","t = 0.62 + 0.76 * puff(x * 5 / (y + 0.2) + 3, z * 5 / (y + 0.2) + 7);")
rep("for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) t += e[o0 + (s * ENV * ENV + (j * 4 + y) * ENV + i * 4 + x) * 4 + n]; e[(this.envB >> 2) + (s * 64 + j * 8 + i) * 4 + n] = t / 16; }","for (let y = 0; y < EB; y++) for (let x = 0; x < EB; x++) t += e[o0 + (s * ENV * ENV + (j * EB + y) * ENV + i * EB + x) * 4 + n]; e[(this.envB >> 2) + (s * 64 + j * 8 + i) * 4 + n] = t / (EB * EB); }")
rep('interface Up {','''const EB = ENV / 8;
/** Tiling value noise, 0..1, for the clouds and fields an aircraft mirrors. */
const LAT = (() => { const r = mulberry(19); return Float32Array.from({ length: 256 }, r); })();
const cellular = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (p: number, q: number) => LAT[((q & 15) << 4) | (p & 15)], s = g(i, j) + (g(i + 1, j) - g(i, j)) * u; return s + (g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * u - s) * v; };
const puff = (x: number, y: number): number => cellular(x, y) * 0.55 + cellular(x * 2.1 + 5, y * 2.1 + 3) * 0.3 + cellular(x * 4.3 + 1, y * 4.3 + 8) * 0.15;
interface Up {''')
rep('import { mulberry } from "./math";','import { mulberry, smooth } from "./math";')
rep('g[o + S + 4], g[o + S + 4]];','g[o + S + 4], g[o + S + 4], g[o + J.VEC]];')
rep('h = k >= 1 && k <= 6 ? hinge[k] : null;','h = k >= 1 && k <= 7 ? hinge[k] : null;')
rep('const o = q * JOB, kind = jobs[o], m = this.model(kind === 3 ? 0 : kind, jobs[o + J.TYPE]), z = jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11], slot = clampSlot(jobs[o + J.TEX]), at = this.tex[slot], l0 = this.lod0[slot];','const o = q * JOB, kind = jobs[o], type = jobs[o + J.TYPE], m = this.model(kind === 3 ? 0 : kind, type), z = jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11], slot = clampSlot(jobs[o + J.TEX]), have = this.tex[slot], at = have ?? this.blank, l0 = have ? this.lod0[slot] : 4;')
rep('for (let k = 0; k < JOB; k++) f32[fo + F.JB + k] = jobs[o + k];','for (let k = 0; k < JC; k++) f32[fo + F.JB + k] = jobs[o + k];\n      const eye = JETS[type].eye; f32.set([0, eye[0], eye[1], eye[2], z < 70 ? jobs[o + J.CLEAR] : 0, jobs[o + J.SHIFT], jobs[o + J.MIRROR]], fo + F.JX);')
rep('i32[w4 + JS.TEX + l] = at[Math.max(0, l - l0)];','i32[w4 + JS.TEX + l] = at[Math.min(at.length - 1, Math.max(0, l - l0))];')
open(p,'w').write(s)
