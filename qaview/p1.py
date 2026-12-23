import re
f="/home/user/sandbox/native/patrol.c"; s=open(f).read()
def rep(a,b,n=1):
    global s
    assert s.count(a)>=1, ("missing", a[:90]); assert n==0 or s.count(a)==n, ("count", s.count(a), a[:90]); s=s.replace(a,b)
# ── engines without bulk memory need a memset of their own
rep('''IN float absf(float a) { return __builtin_fabsf(a); }''','''#ifndef __wasm_bulk_memory__
void* memset(void* d, int v, unsigned long n) { u8* p = (u8*)d; for (unsigned long i = 0; i < n; i++) p[i] = (u8)v; return d; }
#endif
IN float absf(float a) { return __builtin_fabsf(a); }''')
# ── cloud surface texture whose phase does not depend on measured depth
rep('''#define NBY 160
/** Sky, eroded cloud''','''/**
 * Billow texture of a cloud. It is read on spheres of fixed size around the eye, a power of two apart, and faded from
 * one to the next with distance. Reading it at the cloud's own measured depth instead would wind the pattern up into
 * ripples wherever that depth changes. `side` turns the reading plane towards the viewer, so it never shears either.
 */
IN float billow(const i8* T, float sA, float cA, float sl, float X, float Y, float Z, float side, float D) {
  union { float f; int i; } u; u.f = D; const int e = u.i >> 23; float f = (u.i & 0x7fffff) * (1 / 8388608.f), sum = 0; f = clampf(f * 1.4f - 0.2f, 0, 1);
  for (int k = 0; k < 2; k++) {
    const float w = k ? f : 1 - f; if (w <= 0) continue;
    const float R = fbits2((e + k) << 23), q = 256 / R, y = (Y + sl * R) * q + 2048, a = (Z - cA * R) * q, b = (X + sA * R) * q + 77; float n = 0;
    if (side > 0) n += side * (wisp2(T, a, y) + 0.42f * wisp2(T, a * 2.7f, y * 2.7f)); if (side < 1) n += (1 - side) * (wisp2(T, b, y) + 0.42f * wisp2(T, b * 2.7f, y * 2.7f));
    sum += w * n;
  }
  return sum;
}
#define NBY 160
/** Sky, eroded cloud''')
rep('''  float er = 0, lastI = 0; int lastq = -9;''','''  float er = 0; int lastq = -9; const float side = clampf((absf(sA) - absf(cA)) * 2.5f + 0.5f, 0, 1);''')
i0=s.index("            // full-resolution erosion anchored to the cloud surface"); i1=s.index("            lastq = q; const float k = er * k0;")
s=s[:i0]+'''            // full-resolution erosion of the cloud surface; every weight is continuous
            if ((q & 1) || q != lastq + 1) { const float D = 1 / iD; er = D > 420 && D < 30000 ? billow(WT, sA, cA, slope[q], cX, CY, cZ, side, D) * 0.0072f * (D / (D + 900)) * minf(minf(1, (D - 420) * 1.1e-3f), (30000 - D) * 1e-4f) : 0; }
'''+s[i1:]
# ── overlay of premultiplied runs, now four pixels at a time
rep('''/** Lays runs of premultiplied pixels over a picture: n runs of [offset, length], pixels back to back. */
X(lay)(int* out, const int* runs, int n, const int* px) {
  for (int i = 0; i < n; i++) { int* o = out + runs[i * 2]; for (int k = 0, e = runs[i * 2 + 1]; k < e; k++, px++) { const int s = *px, t = 256 - ((u32)s >> 24); o[k] = t <= 1 ? s : (s + ((((o[k] & M) * t) >> 8) & M) + ((((o[k] & 0xff00) * t) >> 8) & 0xff00)) | 0xff000000; } }
}
''','''/** n premultiplied pixels over n others, tinted: channel multipliers 0..256. */
IN void over(int* o, const int* s, int n, int mr, int mg, int mb, int ma) {
  int i = 0;
#ifdef __wasm_simd128__
  const v128_t mul = wasm_i16x8_make(mr, mg, mb, ma, mr, mg, mb, ma), k256 = wasm_i16x8_splat(256), ff = wasm_i32x4_splat(0xff000000);
  for (; i + 4 <= n; i += 4) {
    const v128_t S = wasm_v128_load(s + i); if (!wasm_v128_any_true(S)) continue; const v128_t D = wasm_v128_load(o + i);
#define OVER(E) ({ const v128_t t = wasm_u16x8_shr(wasm_i16x8_mul(E(S), mul), 8), A = wasm_i16x8_shuffle(t, t, 3, 3, 3, 3, 7, 7, 7, 7); wasm_i16x8_add(t, wasm_u16x8_shr(wasm_i16x8_mul(E(D), wasm_i16x8_sub(k256, wasm_i16x8_add(A, wasm_u16x8_shr(A, 7)))), 8)); })
    wasm_v128_store(o + i, wasm_v128_or(wasm_u8x16_narrow_i16x8(OVER(wasm_u16x8_extend_low_u8x16), OVER(wasm_u16x8_extend_high_u8x16)), ff));
  }
#endif
  for (; i < n; i++) { const int v = s[i]; if (!v) continue; const int A = ((u32)v >> 24) * ma >> 8, k = 256 - A - (A >> 7), D = o[i]; o[i] = 0xff000000 | ((((v & 255) * mr) >> 8) + (((D & 255) * k) >> 8)) | ((((((v >> 8) & 255) * mg) >> 8) + ((((D >> 8) & 255) * k) >> 8)) << 8) | ((((((v >> 16) & 255) * mb) >> 8) + ((((D >> 16) & 255) * k) >> 8)) << 16); }
}
/** Lays runs of premultiplied pixels over a picture: n runs of [offset, length], pixels back to back. */
X(lay)(int* out, const int* runs, int n, const int* px) { for (int i = 0; i < n; i++) { const int e = runs[i * 2 + 1]; over(out + runs[i * 2], px, e, 256, 256, 256, 256); px += e; } }
''')
# ── instruments
rep('''// ── aircraft, missiles and wreckage ──────────────────────────────────────────
''','''// ── instruments: symbols, lettering and veils, laid over the finished picture ─
// A canvas would draw these in software after our own work is done, and copy the whole picture once more to do it.
#define TOI(a) __builtin_convertvector(a, i4)
/** Moves four pixels towards one colour, each by its own share k, or adds that much of it. */
IN i4 wash4(i4 p, const float* c, f4 k, int add) {
  const f4 r = tof(p & 255), g = tof((p >> 8) & 255), b = tof((p >> 16) & 255), h = sp(0.5f), top = sp(255); f4 R, G, B;
  if (add) { R = r + sp(c[0]) * k; G = g + sp(c[1]) * k; B = b + sp(c[2]) * k; R = SEL(R > top, top, R); G = SEL(G > top, top, G); B = SEL(B > top, top, B); }
  else { R = r + (sp(c[0]) - r) * k + h; G = g + (sp(c[1]) - g) * k + h; B = b + (sp(c[2]) - b) * k + h; }
  return TOI(R) | TOI(G) << 8 | TOI(B) << 16 | (int)0xff000000;
}
#define RGBF(n, c) const float n[3] = { (float)((c) & 255), (float)(((c) >> 8) & 255), (float)(((c) >> 16) & 255) }
/** Keeps the smaller of four stored distances and four new ones, sixteenths of a pixel. */
IN void near4(u8* d, f4 q) {
#ifdef __wasm_simd128__
  const v128_t a = wasm_i32x4_trunc_sat_f32x4((v128_t)q), b = wasm_i16x8_narrow_i32x4(a, a); wasm_v128_store32_lane(d, wasm_u8x16_min(wasm_u8x16_narrow_i16x8(b, b), wasm_v128_load32_zero(d)), 0);
#else
  for (int i = 0; i < 4; i++) { const int v = q[i] > 255 ? 255 : (int)q[i]; if (v < d[i]) d[i] = v; }
#endif
}
/**
 * Strokes n segments [x0 y0 x1 y1] as one shape with round ends: a line of radius r over a soft edge of radius hr.
 * D is a field of distances, all 255 between calls; E holds the touched stretch of every row.
 */
X(strokes)(int* out, int W, int H, const float* S, int n, u8* D, int* E, float r, int col, float al, float hr, int hcol, float hal, int add) {
  const float R = minf(maxf(r, hal > 0 ? hr : 0) + 0.5f, 15.4f); const int P = (W + 3) & ~3; int top = H, bot = -1; const f4 ramp = { 0, 1, 2, 3 }, zero = sp(0), one = sp(1);
  for (int i = 0; i < n; i++, S += 4) {
    const float ax = S[0] - 0.5f, ay = S[1] - 0.5f, bx = S[2] - 0.5f, by = S[3] - 0.5f, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, yl = minf(ay, by) - R, yh = maxf(ay, by) + R, xl = minf(ax, bx) - R, xh = maxf(ax, bx) + R;
    if (l2 > 1e9f || yh < 0 || xh < 0 || yl > H - 1 || xl > W - 1) continue;
    const int y0 = (int)maxf(0, yl + 0.999f), y1 = (int)minf(H - 1, yh), st = absf(dy) > 1e-3f; const float k = st ? dx / dy : 0, half = st ? R * sqrf(l2) / absf(dy) : 0; const f4 X4 = sp(dx), Y4 = sp(dy), I4 = sp(l2 > 1e-6f ? 1 / l2 : 0); if (y0 < top) top = y0; if (y1 > bot) bot = y1;
    for (int y = y0; y <= y1; y++) {
      const float vy = y - ay; float lo = xl, hi = xh; if (st) { const float c = ax + k * vy; lo = maxf(lo, c - half); hi = minf(hi, c + half); } if (hi < 0) continue;
      const int x0 = (int)maxf(0, lo) & ~3, x1 = (int)minf(W - 1, hi); if (x0 > x1) continue; if (x0 < E[y * 2]) E[y * 2] = x0; if (x1 > E[y * 2 + 1]) E[y * 2 + 1] = x1;
      u8* d = D + y * P; const f4 V = sp(vy), c0 = sp(vy * dy); f4 px = sp(x0 - ax) + ramp;
      for (int x = x0; x <= x1; x += 4, px += sp(4)) { const f4 t = lim4((px * X4 + c0) * I4, zero, one), ex = px - t * X4, ey = V - t * Y4; near4(d + x, root4(ex * ex + ey * ey) * sp(16)); }
    }
  }
  RGBF(cc, col); RGBF(ch, hcol); const f4 rc = sp(r + 0.5f), rh = sp(hr + 0.5f), a1 = sp(al), a0 = sp(hal);
  for (int y = top; y <= bot; y++) {
    const int x0 = E[y * 2], x1 = E[y * 2 + 1]; if (x0 > x1) continue; E[y * 2] = 1 << 29; E[y * 2 + 1] = -1; u8* d = D + y * P; int* o = out + y * W;
    for (int x = x0; x <= x1; x += 4) {
      u32* w = (u32*)(d + x); const u32 v = *w; if (v == 0xffffffffu) continue; *w = 0xffffffffu; const f4 q = tof((i4){ v & 255, (v >> 8) & 255, (v >> 16) & 255, v >> 24 }) * sp(1 / 16.f); f4 k1 = lim4(rc - q, zero, one) * a1, k0 = lim4(rh - q, zero, one) * a0;
      if (x + 4 > W) for (int j = W - x; j < 4; j++) k1[j] = k0[j] = 0; i4 p = *(const i4_u*)(o + x); if (hal > 0) p = wash4(p, ch, k0, 0); *(i4_u*)(o + x) = wash4(p, cc, k1, add);
    }
  }
}
/** Fills the closed outline given by n edges, anti-aliased by exact coverage. A: one row of scratch. */
X(fills)(int* out, int W, int H, const float* S, int n, float* A, int col, float al, int add) {
  float x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f; for (int i = 0; i < n * 4; i += 2) { x0 = minf(x0, S[i]); x1 = maxf(x1, S[i]); y0 = minf(y0, S[i + 1]); y1 = maxf(y1, S[i + 1]); }
  const int X0 = (int)clampf(x0, 0, W), X1 = (int)clampf(x1 + 1, 0, W), Y0 = (int)clampf(y0, 0, H), Y1 = (int)clampf(y1 + 1, 0, H), w = X1 - X0; if (w <= 0) return; RGBF(c, col);
  for (int y = Y0; y < Y1; y++) {
    for (int i = 0; i < w + 2; i++) A[i] = 0;
    for (int i = 0; i < n; i++) {
      const float* q = S + i * 4; const int up = q[1] > q[3]; const float xa = q[up * 2] - X0, ya = q[up * 2 + 1] - y, xb = q[2 - up * 2] - X0, yb = q[3 - up * 2] - y; if (yb <= 0 || ya >= 1 || yb - ya < 1e-6f) continue;
      const float k = (xb - xa) / (yb - ya), t0 = maxf(ya, 0), t1 = minf(yb, 1), u = clampf(xa + (t0 - ya) * k, 0, w), v = clampf(xa + (t1 - ya) * k, 0, w), a = minf(u, v), b = maxf(u, v), d = (up ? -1 : 1) * (t1 - t0); const int i0 = (int)a, i1 = (int)b;
      if (i0 == i1) { const float m = (a + b) * 0.5f - i0; A[i0] += d * (1 - m); A[i0 + 1] += d * m; }
      else { const float s = 0.5f / (b - a); float was = 0; for (int j = i0; j <= i1; j++) { const float g = maxf(a, j) - a, h = minf(b, j + 1) - a, m = (h * h - g * g) * s + (j + 1 - a - h); A[j] += d * (m - was); was = m; } A[i1 + 1] += d * (1 - was); }
    }
    float sum = 0; int* o = out + y * W + X0;
    for (int x = 0; x < w; x += 4) { f4 k = sp(0); for (int j = 0; j < 4 && x + j < w; j++) { sum += A[x + j]; k[j] = minf(absf(sum), 1) * al; } *(i4_u*)(o + x) = wash4(*(const i4_u*)(o + x), c, k, add); }
  }
}
/** A premultiplied picture, pixel for pixel: letters, mostly. */
X(stamp)(int* out, int W, int H, const int* tex, int pitch, int tw, int th, int x, int y, int mr, int mg, int mb, int ma) {
  const int x0 = maxi(0, -x), x1 = mini(tw, W - x), y0 = maxi(0, -y), y1 = mini(th, H - y); if (x1 <= x0) return;
  for (int r = y0; r < y1; r++) over(out + (y + r) * W + x + x0, tex + r * pitch + x0, x1 - x0, mr, mg, mb, ma);
}
/** Straight to premultiplied alpha. */
X(premul)(int* p, int n) { for (int i = 0; i < n; i++) { const u32 v = p[i], a = v >> 24, k = a + (a >> 7); if (a != 255) p[i] = a ? (a << 24) | (((v & M) * k >> 8) & M) | (((v & 0xff00) * k >> 8) & 0xff00) : 0; } }
/** Edge tint for greyout, redout and canopy mist: nothing in the middle, `a` in the corners; or everywhere alike. T: scratch for two rows of the coarse grid. */
X(veil)(int* out, int W, int H, int col, float a, int even, float* T) {
  const int gw = ((W + 7) >> 3) + 1; float *A = T, *B = T + gw; RGBF(c, col); const f4 ramp = { 0, 0.125f, 0.25f, 0.375f };
  for (int j = 0; j * 8 < H + 8; j++) {
    float* t = A; A = B; B = t;
    for (int i = 0; i < gw; i++) { const float x = i * 16.f / W - 1, y = j * 16.f / H - 1, k = clampf((sqrf(x * x + y * y) - 0.34f) * 1.2195f, 0, 1); B[i] = even ? a : a * k * k * (3 - 2 * k); }
    if (j) for (int y = j * 8 - 8, e = mini(H, j * 8); y < e; y++) {
      const float f = (y & 7) * 0.125f; int* o = out + y * W;
      for (int i = 0; i + 1 < gw; i++) { const float p = A[i] + (B[i] - A[i]) * f, q = A[i + 1] + (B[i + 1] - A[i + 1]) * f; if (p + q < 0.006f) continue; const f4 k = sp(p) + sp(q - p) * ramp; const int x = i * 8; for (int h = 0; h < 8; h += 4) { f4 g = k + sp((q - p) * h * 0.125f); if (x + h >= W) break; if (x + h + 4 > W) for (int z = W - x - h; z < 4; z++) g[z] = 0; *(i4_u*)(o + x + h) = wash4(*(const i4_u*)(o + x + h), c, g, 0); } }
    }
  }
}

// ── aircraft, missiles and wreckage ──────────────────────────────────────────
''')
open(f,"w").write(s)
