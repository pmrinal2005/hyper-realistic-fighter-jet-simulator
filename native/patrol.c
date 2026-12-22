// Patrol software renderer core. Plain C, no libc, compiled twice to WebAssembly
// (SIMD128 and scalar MVP) by native/build.mjs and embedded in src/game/native.gen.ts.
//
// The world is marched once per azimuth column into a world-aligned polar
// buffer, front to back, shaded in linear HDR and tone mapped. Every display
// frame then resamples the newest finished buffer for the current camera, with
// a depth-corrected warp, so motion stays smooth while shading runs behind.
typedef unsigned char u8; typedef signed char i8; typedef unsigned short u16; typedef unsigned int u32;
typedef float f4 __attribute__((vector_size(16)));
typedef int i4 __attribute__((vector_size(16)));
typedef short s8 __attribute__((vector_size(16)));
typedef unsigned short us8 __attribute__((vector_size(16)));
typedef unsigned char b16 __attribute__((vector_size(16)));
#define X(n) __attribute__((export_name(#n))) void n
#define IN static inline __attribute__((always_inline))

// ── slots shared with TypeScript: build.mjs mirrors every I_ and F_ define ──
#define I_HM 0
#define I_AL 7
#define I_EM 14
#define I_MT 21
#define I_DET 28
#define I_WAVES 34
#define I_WISP 35
#define I_MAXC 36
#define I_LGT 37
#define I_TONE 40
#define I_WTAB 41
#define I_MW 42
#define I_MW1 43
#define I_LUT 44
#define I_RCL 45
#define I_DIST 46
#define I_INVD 47
#define I_DTEX 48
#define I_CAMK 49
#define I_LEV 50
#define I_SKIP 51
#define I_KINV 52
#define I_SLOPE 53
#define I_COSR 54
#define I_SECR 55
#define I_FOG 56
#define I_COLA 57
#define I_ROWLO 58
#define I_ROWHI 59
#define I_ROWT 60
#define I_DEP 61
#define I_FLAG 62
#define I_WI 63
#define I_WH 64
#define I_WW 65
#define I_COL 66
#define I_WF 67
#define I_WS 68
#define I_CT 69
#define I_CZ 70
#define I_SK 71
#define I_EROW 72
#define I_EFR 73
#define I_RE 74
#define I_CLD 75
#define I_CLZ 76
#define I_SKY 77
#define I_POL 78
#define I_IDP 79
#define I_TDP 80
#define I_K 81
#define I_CS 82
#define I_RL0 83
#define I_NR 84
#define I_RB 85
#define I_STRIDE 86
#define I_NL 87
#define I_POLE 88
#define I_DS 89
#define I_NC 90
#define I_CELA 91
#define I_CLO 92
#define I_CHI 93
#define I_SKYE 94
#define I_HZE 95
#define I_GU 96
#define I_GV 97
#define I_GLR 98
#define I_OUT 99
#define I_VOL 100
#define I_OCC 103
#define I_THR 104
#define I_AMB 105
#define I_CIR 106
#define I_GC 107
#define I_GZ 108
#define I_GM 109
#define I_GS 110
#define I_GJ0 111
#define I_GNJ 112
#define I_GR0 113
#define I_GNR 114
#define I_GNA 115
#define I_GAZ 116
#define I_GSL 117
#define I_MWAY 118
#define I_GEN 119
#define I_TMPC 120
#define I_RAYS 121
#define F_VS 112
#define F_US 113
#define F_HMAX 114
#define F_AZ0 115
#define F_C0 116
#define F_HZI 117
#define F_HZF 118
#define F_HZT 119
#define F_DX 120
#define F_DY 121
#define F_DZ 122
#define F_VB 123
#define F_VF 132
#define F_VW 133
#define F_VH 134
#define F_GDX 135
#define F_GDY 136
#define F_GDZ 137
#define F_GUS 138
#define F_GVS 139
#define F_PXS 140
#define F_PYS 141
#define F_MWK 142
#define F_GEX 143

// frame parameter block (src/game/env.ts)
enum { LD = 15, LC = 18, AM = 21, AG = 24, CC = 27, FR = 30, FM = 33, FG = 36, EX = 39, TM = 40, NI = 41, WE = 42, WI = 43, CB = 44, CTP = 45, CV = 46, CD = 47, WX = 48, WZ = 49, CI = 50, FL = 52, FP = 53, DP = 57, FARD = 63, NL = 64, LI = 65, EM = 94, OC = 104 };
typedef struct { int I[128]; float F[160]; double D[8]; } Ctx;
#define PTR(T, i) ((T*)c->I[i])
#define V3(o) ((f4){ p[o], p[(o) + 1], p[(o) + 2], 0 })

#define LOGN 11
#define TEXEL 24.f
#define HS 0.0625f
#define HO 420.f
#define CURV 7.84806e-8f
#define SA 33
#define SE 72
#define CTILE 24576.f
#define CH 24
#define LN 128
#define CGAIN 7.5f
#define RN 14
#define SUNK 150.f
#define M 0xff00ff

IN float minf(float a, float b) { return a < b ? a : b; }
IN float maxf(float a, float b) { return a > b ? a : b; }
IN float absf(float a) { return __builtin_fabsf(a); }
IN float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
IN int mini(int a, int b) { return a < b ? a : b; }
IN int maxi(int a, int b) { return a > b ? a : b; }
IN float sqrf(float x) { return __builtin_sqrtf(x); }
IN f4 sp(float x) { return (f4){ x, x, x, x }; }
IN f4 tof(i4 a) { return __builtin_convertvector(a, f4); }
#define SHUF __builtin_shufflevector

#ifdef __wasm_simd128__
#include <wasm_simd128.h>
IN f4 floor4(f4 a) { return (f4)wasm_f32x4_floor((v128_t)a); }
IN f4 sqrt4(f4 a) { return (f4)wasm_f32x4_sqrt((v128_t)a); }
IN f4 min4(f4 a, f4 b) { return (f4)wasm_f32x4_pmin((v128_t)a, (v128_t)b); }
IN f4 max4(f4 a, f4 b) { return (f4)wasm_f32x4_pmax((v128_t)a, (v128_t)b); }
IN i4 toi(f4 a) { return (i4)wasm_i32x4_trunc_sat_f32x4((v128_t)a); }
#else
IN f4 floor4(f4 a) { for (int i = 0; i < 3; i++) a[i] = __builtin_floorf(a[i]); return a; }
IN f4 sqrt4(f4 a) { for (int i = 0; i < 3; i++) a[i] = sqrf(a[i]); return a; }
IN f4 min4(f4 a, f4 b) { for (int i = 0; i < 3; i++) a[i] = minf(a[i], b[i]); return a; }
IN f4 max4(f4 a, f4 b) { for (int i = 0; i < 3; i++) a[i] = maxf(a[i], b[i]); return a; }
IN i4 toi(f4 a) { i4 r = { 0, 0, 0, 0 }; for (int i = 0; i < 3; i++) r[i] = (int)a[i]; return r; }
#endif

/** exp(-x) for three lanes, x >= 0. */
IN f4 expn(f4 x) {
  f4 t = max4(x * sp(-1.442695f), sp(-80.f)), i = floor4(t), f = t - i;
  f4 q = sp(1) + f * (sp(0.6951786f) + f * (sp(0.2261697f) + f * sp(0.0786517f)));
  return (f4)((toi(i) + 127) << 23) * q;
}
IN float exp1(float x) {
  float t = maxf(x * -1.442695f, -80.f); int i = (int)t; if (t < i) i--; float f = t - i;
  union { int i; float f; } u; u.i = (i + 127) << 23;
  return u.f * (1 + f * (0.6951786f + f * (0.2261697f + f * 0.0786517f)));
}
IN float fbits2(int i) { union { int i; float f; } u; u.i = i; return u.f; }
IN int log2i(float x) { union { int i; float f; } u; u.f = x; return ((u.i >> 23) & 255) - 127; }
/** atan2 to 1e-5 rad. */
IN float atan22(float y, float x) {
  float ax = absf(x), ay = absf(y), a = minf(ax, ay) / (maxf(ax, ay) + 1e-20f), s = a * a;
  float r = a * (0.99997726f + s * (-0.33262347f + s * (0.19354346f + s * (-0.11643287f + s * (0.05265332f + s * -0.0117212f)))));
  if (ay > ax) r = 1.57079633f - r;
  if (x < 0) r = 3.14159265f - r;
  return y < 0 ? -r : r;
}
IN float wrapPi(float a) { return a > 3.14159265f ? a - 6.28318531f : a < -3.14159265f ? a + 6.28318531f : a; }

#define TI4(x, y, sh) ((((y) & -4) << (sh)) | (((y) & 3) << 2) | (((x) & -4) << 2) | ((x) & 3))
#define TU16(x, y, sh) ((((y) & -4) << (sh)) | (((y) & 3) << 3) | (((x) & -8) << 2) | ((x) & 7))
#define TU8(x, y, sh) ((((y) & -8) << (sh)) | (((y) & 7) << 3) | (((x) & -8) << 3) | ((x) & 7))

/** Bilinear blend of four RGBA8 texels with 8-bit weights, channels 0..255 in float lanes. */
IN f4 blend4(int p00, int p10, int p01, int p11, int f8, int g8) {
#ifdef __wasm_simd128__
  i4 t = { p00, p10, p01, p11 };
  b16 b = SHUF((b16)t, (b16)t, 0, 4, 1, 5, 2, 6, 3, 7, 8, 12, 9, 13, 10, 14, 11, 15);
  const v128_t w = wasm_i32x4_splat((256 - f8) | (f8 << 16)), u = wasm_i32x4_dot_i16x8(wasm_u16x8_extend_low_u8x16((v128_t)b), w), v = wasm_i32x4_dot_i16x8(wasm_u16x8_extend_high_u8x16((v128_t)b), w);
  return tof((i4)wasm_i32x4_add(wasm_i32x4_mul(u, wasm_i32x4_splat(256 - g8)), wasm_i32x4_mul(v, wasm_i32x4_splat(g8)))) * sp(1 / 65536.f);
#else
  int e8 = 256 - f8, h8 = 256 - g8;
  int q0 = (((p00 & M) * e8 + (p10 & M) * f8) >> 8) & M, q1 = (((p01 & M) * e8 + (p11 & M) * f8) >> 8) & M;
  int z0 = (((p00 >> 8) & M) * e8 + ((p10 >> 8) & M) * f8), z1 = (((p01 >> 8) & M) * e8 + ((p11 >> 8) & M) * f8);
  z0 = ((u32)z0 >> 8) & M; z1 = ((u32)z1 >> 8) & M;
  u32 rb = (u32)(q0 * h8 + q1 * g8) >> 8, ga = (u32)(z0 * h8 + z1 * g8) >> 8;
  return (f4){ (float)(rb & 255), (float)(ga & 255), (float)((rb >> 16) & 255), (float)((ga >> 16) & 255) };
#endif
}
/** Texel coordinate to 13.19 fixed point; wrapping is harmless because every map tiles. */
IN u32 fix(double v) { union { double d; long long l; } u; u.d = v * 524288.0 + 6755399441055744.0; return (u32)u.l; }
IN u32 atLevel(u32 u, int l) { return (u - ((((1u << l) - 1)) << 18)) >> l; }
IN f4 texA(const int* T, int sh, int mk, u32 u, u32 v) {
  const int jx = u >> 19, jy = v >> 19, x0 = jx & mk, x1 = (jx + 1) & mk, y0 = jy & mk, y1 = (jy + 1) & mk, A = ((y0 & -4) << sh) | ((y0 & 3) << 2), C = ((y1 & -4) << sh) | ((y1 & 3) << 2), E = ((x0 & -4) << 2) | (x0 & 3), G = ((x1 & -4) << 2) | (x1 & 3);
  return blend4(T[A | E], T[A | G], T[C | E], T[C | G], (u >> 11) & 255, (v >> 11) & 255);
}
/** One octave of relief around zero. Bilinear while magnified, one mip-mapped texel once it is about pixel sized. */
IN float relief(const u8* T, u32 u, u32 v, int l) {
  if (l >= 0) { if (l > 5) l = 5; const int n = 9 - l, m = (1 << n) - 1; return T[((1 << 20) - (1 << (20 - 2 * l))) / 3 + (((v >> (19 + l)) & m) << n) + ((u >> (19 + l)) & m)] - 128.f; }
  const int x = (u >> 19) & 511, y = ((v >> 19) & 511) << 9, x1 = (x + 1) & 511, y1 = (y + 512) & 0x3fe00, a = (u >> 11) & 255, b = (v >> 11) & 255;
  const int p = T[y | x] * (256 - a) + T[y | x1] * a, q = T[y1 | x] * (256 - a) + T[y1 | x1] * a;
  return (p * (256 - b) + q * b) * (1 / 65536.f) - 128.f;
}

IN int tone(const u8* T, f4 v) {
  i4 b = ((i4)min4(max4(v, sp(0.000244141f)), sp(15.99f)) >> 15) - (115 << 8);
  return T[b[0]] | (T[b[1]] << 8) | (T[b[2]] << 16);
}
IN float wisp2(const i8* T, float x, float y) {
  int m = (int)x, n = (int)y; float a = x - m, b = y - n; int u0 = (n & 255) << 8, u1 = ((n + 1) & 255) << 8, x0 = m & 255, x1 = (m + 1) & 255;
  float s = T[u0 | x0] + (T[u0 | x1] - T[u0 | x0]) * a, t = T[u1 | x0] + (T[u1 | x1] - T[u1 | x0]) * a;
  return s + (t - s) * b;
}

/** Direct light reaching a point: cloud transmittance towards the source. */
IN float shadow(Ctx* c, float x, float y, float z) {
  const float* p = c->F; const u8* L = PTR(u8, I_LGT);
  float cb = p[CB], ly = maxf(0.11f, p[LD + 1]), hc = y < cb ? (cb - y) / ly : 0; const float i = LN / CTILE;
  int l = clampf(((y - cb) * CH) / (p[CTP] - cb), 0, CH - 1);
  float lx = (x + p[WX] + CTILE * 4 + p[LD] * hc) * i - 0.5f, lz = (z + p[WZ] + CTILE * 4 + p[LD + 2] * hc) * i - 0.5f; int jx = (int)lx, jz = (int)lz; float ux = lx - jx, uz = lz - jz;
  int e0 = (jz & 127) * LN, e1 = ((jz + 1) & 127) * LN, e2 = jx & 127, e3 = (jx + 1) & 127;
  float a = L[(e0 + e2) * CH + l], b = L[(e1 + e2) * CH + l], t = a + (L[(e0 + e3) * CH + l] - a) * ux, u = b + (L[(e1 + e3) * CH + l] - b) * ux;
  return 1 - minf(1, 0.48f + p[CV] * 0.52f) * (1 - (t + (u - t) * uz) * 0.00392157f);
}
IN f4 glow(const float* p, float x, float y, float z, f4 k) {
  for (int n = 0, e = (int)p[NL]; n < e; n++) {
    const float* o = p + LI + n * 7; float dx = x - o[0], dy = y - o[1], dz = z - o[2], q = 1 / (1 + (dx * dx + dy * dy + dz * dz) * o[6]);
    k += (f4){ o[3], o[4], o[5], 0 } * sp(q * q);
  }
  return k;
}

// ── height march: distance, mip level and water flag per row; returns first sky row ──
static int march(Ctx* c, float sA, float cA, int r0, int r1) {
  const float *dist = PTR(float, I_DIST), *invD = PTR(float, I_INVD), *dTex = PTR(float, I_DTEX), *camK = PTR(float, I_CAMK), *slope = PTR(float, I_SLOPE), *maxC = PTR(float, I_MAXC);
  const u8* lev = PTR(u8, I_LEV); const u16* skip = PTR(u16, I_SKIP); const int* kInv = PTR(int, I_KINV);
  float *dep = PTR(float, I_DEP), *eFr = PTR(float, I_EFR); u8* flag = PTR(u8, I_FLAG); int* eRow = PTR(int, I_EROW);
  const int K = c->I[I_K]; const float hMax = c->F[F_HMAX], CX = c->F[0], CY = c->F[1], CZ = c->F[2], far = c->F[FARD], vS = c->F[F_VS]; const double cu = c->D[0], cv = c->D[1];
  int r = r0; float sC = slope[r0], d0 = 2.5f;
#define MAXAT(d) maxC[((int)((CZ - cA * (d)) * (1 / 384.f) + 1024.f) & 127) * 128 + ((int)((CX + sA * (d)) * (1 / 384.f) + 1024.f) & 127)]
  for (int g = 0; g < 130; g++) { if (CY + sC * d0 <= MAXAT(d0)) break; d0 += 384.f; if (d0 > far) break; }
  d0 -= 384.f;
  int k = d0 < 2.5f ? 0 : kInv[mini(1023, (int)(sqrf(d0) * 4.6f))], lvl = -1, sh = 11, mk = 2047, first = 1, vis = 0, nE = 0, wP = 0;
  const u16* hL = 0; float isc = 1, off = 0, sP = 0, iP = 0;
#define EDGE() { vis = 0; if (nE < 128) { float v = sP > 1 ? 2 - 1 / sP : sP < -1 ? -2 - 1 / sP : sP; eRow[nE] = r - 1; eFr[nE++] = (v + 2) * vS - (r - 1); } }
  for (; k < K; k++) {
    if (lev[k] != lvl) { lvl = lev[k]; hL = PTR(u16, I_HM + lvl); sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1.f / (1 << lvl); off = ((1 << lvl) - 1) * 0.5f; }
    const float dt = dTex[k]; const double su = (cu + sA * dt - off) * isc, sv = (cv - cA * dt - off) * isc; const int ix = (int)su, iy = (int)sv; const float fx = (float)(su - ix), fy = (float)(sv - iy);
    const int x0 = ix & mk, x1 = (ix + 1) & mk, y0 = iy & mk, y1 = (iy + 1) & mk, ra = ((y0 & -4) << sh) | ((y0 & 3) << 3), rb = ((y1 & -4) << sh) | ((y1 & 3) << 3), ca = ((x0 & -8) << 2) | (x0 & 7), cc = ((x1 & -8) << 2) | (x1 & 7);
    const float h0 = hL[ra | ca], h1 = hL[rb | ca], h2 = hL[ra | cc], t0 = h0 + (h2 - h0) * fx, t1 = h1 + (hL[rb | cc] - h1) * fx;
    float y = (t0 + (t1 - t0) * fy) * HS - HO; const int wat = y < 0; if (wat) y = 0;
    const float iD = invD[k], s = (y - camK[k]) * iD;
    if (s < sC) {
      if (vis) EDGE();
      sP = s; iP = iD; wP = wat; first = 0;
      if (sC > 0 && (hMax - camK[k]) * iD < sC) break;
      const int n = skip[k];
      if (n > 2 && (k & 3) == 0) { const float D = dist[k]; if (CY + sC * (sC < 0 ? D + 390 : D) > MAXAT(D)) { k += n; first = 1; } }
      continue;
    }
    const float gx = h2 - h0, gz = t1 - t0; const int dr = absf(gx) > absf(gz) ? (gx > 0 ? 0 : 1) : gz > 0 ? 2 : 3; const u8 fg = (dr << 4) | (lvl << 1) | (wat || wP);
    if (first) { const float d = dist[k]; do { dep[r] = d; flag[r] = fg; r++; } while (r <= r1 && slope[r] <= s); }
    else { const float q = (iD - iP) / (s - sP), b = iP - sP * q; do { dep[r] = 1 / (b + slope[r] * q); flag[r] = fg; r++; } while (r <= r1 && slope[r] <= s); }
    if (r > r1) { c->I[I_ROWT] = nE; return r; }
    sC = slope[r]; vis = 1; sP = s; iP = iD; wP = wat; first = 0;
  }
  if (vis) EDGE();
  c->I[I_ROWT] = nE;
  return r;
}

// ── land shading; returns how many rows are at least partly water ──
static int land(Ctx* c, float sA, float cA, int r0, int rT, f4 haze) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *secr = PTR(float, I_SECR); const u8* flag = PTR(u8, I_FLAG);
  f4 *col = PTR(f4, I_COL), *SK = PTR(f4, I_SK), *fog = PTR(f4, I_FOG); const u8 *dR = PTR(u8, I_DET), *dC = PTR(u8, I_DET + 1), *dS = PTR(u8, I_DET + 2);
  float *wF = PTR(float, I_WF), *wS = PTR(float, I_WS), *wH = PTR(float, I_WH), *wW = PTR(float, I_WW); int* wI = PTR(int, I_WI);
  const float CX = p[0], CY = p[1], CZ = p[2], iT = 1 / TEXEL, wet = p[WE], wk = 1 - 0.3f * wet, night = p[NI], iUS = 1 / p[F_US], iCS = 1.f / c->I[I_CS]; const double cu = c->D[0], cv = c->D[1];
  const f4 sun = V3(LC) * sp(wk), amb = V3(AM) * sp(wk);
  const float emK = night > 0.03f ? night * 2.8f : 0, lavaK = (0.5f + night) * 3.2f, f0 = p[FARD] * 0.72f, f1 = 1 / (p[FARD] * 0.27f); const int emOn = p[EM] > 0, rl0 = c->I[I_RL0], lit = p[NL] > 0;
  int lvl = -1, sh = 11, mk = 2047, nW = 0; const u16* hL = 0; const int* aL = 0; const u8 *eL = 0, *mL = 0; float isc = 1, nextD = 0, lastY = -1e9f, jit = 0; f4 fg4 = sp(0), L4 = sp(0), K4 = amb;
  for (int r = r0; r < rT; r++) {
    const float d = dep[r]; const int fg = flag[r], lv = (fg >> 1) & 7;
    if (lv != lvl) { lvl = lv; hL = PTR(u16, I_HM + lvl); aL = PTR(int, I_AL + lvl); eL = PTR(u8, I_EM + lvl); mL = PTR(u8, I_MT + lvl); sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1.f / (1 << lvl); }
    const float dT = d * iT; const u32 tu = fix(cu + sA * dT), tv = fix(cv - cA * dT), au = atLevel(tu, lvl), av = atLevel(tv, lvl);
    const float dd = r + 1 < rT ? absf(dep[r + 1] - d) : d * 0.02f;
    wF[r] = 0;
    if (fg & 1) {
      const int jx = au >> 19, jy = av >> 19, x0 = jx & mk, x1 = (jx + 1) & mk, y0 = jy & mk, y1 = (jy + 1) & mk; const float fx = (au & 524287) * (1 / 524288.f), fy = (av & 524287) * (1 / 524288.f), a = hL[TU16(x0, y0, sh)], b = hL[TU16(x1, y0, sh)], e = hL[TU16(x0, y1, sh)], g = hL[TU16(x1, y1, sh)];
      const float gx = (b - a) * (1 - fy) + (g - e) * fy, gz = (e - a) * (1 - fx) + (g - b) * fx, hw = ((a + (b - a) * fx) * (1 - fy) + (e + (g - e) * fx) * fy) * HS - HO;
      // how much of this texel's footprint lies below sea level: a smooth, anti-aliased shoreline
      const float k = HS * iT * isc, wide = (absf(gx * sA - gz * cA) * minf(dd, d * 0.06f) + absf(gx * cA + gz * sA) * d * iUS) * k + 0.03f, cov = 0.5f - hw / wide;
      if (cov > 0.004f) { wI[nW] = r; wH[nW] = hw < 0 ? -hw : 0.01f; wW[nW++] = minf(cov, 1); if (cov >= 0.996f) continue; }
    }
    const float y = CY + slope[r] * d + d * d * CURV, wx = CX + sA * d, wz = CZ - cA * d;
    if (d > nextD) { nextD = d * 1.04f + 12; L4 = sun * sp(shadow(c, wx, y, wz)); if (lit) { K4 = glow(p, wx, y, wz, amb); if (nextD > d + 50) nextD = d + 50; } }
    if (absf(y - lastY) > 35) { lastY = y; const float bh = clampf(y * (1 / 300.f), 0, 12.99f); const int bi = (int)bh; fg4 = fog[bi] + (fog[bi + 1] - fog[bi]) * sp(bh - bi); }
    // material is read a little off to the side, by the last relief value, so forest edges come out ragged instead of square
    const f4 a = texA(aL, sh, mk, au, av); const int off = (int)(jit * 2600.f), mi = TU8(((au + off) >> 19) & mk, ((av - off) >> 19) & mk, sh), mt = mL[mi]; const float D = d * secr[r];
    float dl = 1;
    if (D < 24000) {
      // relief octaves at 19, 4.8, 1.2 and 0.3 m
      const int q = (int)(y * 76546.f), dr = fg >> 4, foot = log2i(maxf(d * iUS, minf(dd, d * 0.05f) * 0.5f) * iT * 7.2f); const u32 ru = tu * 5 + (dr == 0 ? q : dr == 1 ? -q : 0), rv = tv * 5 + (dr == 2 ? q : dr == 3 ? -q : 0); const u8 *P1 = mt < 58 ? dS : dR, *P2 = mt < 58 ? dS : mt < 165 ? dR : dC;
      if (D < 9000) { jit = relief(P1, ru, rv, foot); dl += jit * (1 - D * 1.1111e-4f) * 0.0098f; } else jit = 0;
      if (D < 3600) dl += relief(P2, ru << 2, rv << 2, foot + 2) * (1 - D * 0.000277f) * 0.0104f;
      else if (D > 5000) dl += relief(P1, ru >> 2, rv >> 2, foot - 2) * (D < 9000 ? (D - 5000) * 2.5e-4f : (24000 - D) * 6.66e-5f) * 0.0085f;
      if (D < 700) dl += relief(P2, ru * 15, rv * 15, foot + 4) * (1 - D * 0.001428f) * 0.008f;
      if (dl < 0.1f) dl = 0.1f;
    }
    f4 C = a * a * sp(1 / 65025.f) * (L4 * sp(a[3] * (1 / SUNK) * dl) + K4 * sp(0.42f + 0.58f * dl));
    if (emOn) {
      const float e = eL[mi] * 0.00392157f;
      if (e > 0) C += mt > 80 ? (f4){ e, e * e * 0.42f, e * e * e * 0.1f, 0 } * sp(lavaK) : (f4){ e, e * 0.62f, e * 0.27f, 0 } * sp(emK);
    }
    const f4 T = expn(fg4 * sp(d));
    C = C * T + haze * (sp(1) - T);
    if (d > f0) { float t = minf(1, (d - f0) * f1); t = t * t * (3 - 2 * t); const float o = r * iCS; const int i = (int)o; const f4 s = SK[i - rl0] + (SK[i - rl0 + 1] - SK[i - rl0]) * sp(o - i); C += (s - C) * sp(t); }
    col[r] = C;
    if (wet > 0.05f) { const float s = slope[r], x = 1 + s / secr[r], x2 = x * x; wF[r] = wet * 0.36f * (0.05f + x2 * x2 * x) * T[1]; wS[r] = maxf(0.01f, -s); }
  }
  return nW;
}

IN int wave(const int* W, float x, float y) {
  const int m = (int)x, n = (int)y, a = (int)((x - m) * 256), b = (int)((y - n) * 256), o = (n & 255) << 8, w = ((n + 1) & 255) << 8, g = m & 255, h = (m + 1) & 255;
  return (((W[o | g] * (256 - a) + W[o | h] * a) >> 8 & M) * (256 - b) + ((W[w | g] * (256 - a) + W[w | h] * a) >> 8 & M) * b) >> 8;
}
/** Beer-Lambert water with wave slopes, Fresnel, foam and sun glitter, blended over the shore by coverage. */
static void water(Ctx* c, float sA, float cA, int nW, f4 haze) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *cosr = PTR(float, I_COSR); const u8* flag = PTR(u8, I_FLAG); const int *W = PTR(int, I_WAVES), *wI = PTR(int, I_WI);
  f4 *col = PTR(f4, I_COL), *SK = PTR(f4, I_SK); const float *wH = PTR(float, I_WH), *wW = PTR(float, I_WW); float *wF = PTR(float, I_WF), *wS = PTR(float, I_WS);
  const float CX = p[0], CY = p[1], CZ = p[2], iT = 1 / TEXEL, Lx = p[LD], Ly = p[LD + 1], Lz = p[LD + 2], up = maxf(0.05f, Ly), wind = p[WI], tm = p[TM], f0 = p[FARD] * 0.72f, f1 = 1 / (p[FARD] * 0.27f), iCS = 1.f / c->I[I_CS]; const double cu = c->D[0], cv = c->D[1];
  const f4 sun = V3(LC), amb = V3(AM), deep = V3(DP), fog = PTR(f4, I_FOG)[0]; const int rl0 = c->I[I_RL0], lit = p[NL] > 0; f4 L4 = sp(0), K4 = amb; float nextD = 0; (void)CY;
  for (int i = 0; i < nW; i++) {
    const int r = wI[i], lvl = (flag[r] >> 1) & 7, sh = LOGN - lvl, mk = (1 << sh) - 1; const float d = dep[r], dp = wH[i], wx = CX + sA * d, wz = CZ - cA * d;
    if (d > nextD) { nextD = d * 1.04f + 12; L4 = sun * sp(shadow(c, wx, 0, wz)); if (lit) { K4 = glow(p, wx, 0, wz, amb); if (nextD > d + 50) nextD = d + 50; } }
    const float dT = d * iT; const u32 au = atLevel(fix(cu + sA * dT), lvl), av = atLevel(fix(cv - cA * dT), lvl);
    const f4 a = texA(PTR(int, I_AL + lvl), sh, mk, au, av); const int mt = PTR(u8, I_MT + lvl)[TU8((au >> 19) & mk, (av >> 19) & mk, sh)];
    f4 C = a * a * sp(1 / 65025.f);
    const float c1 = cosr[r], vx = sA * c1, vy = slope[r] * c1, vz = -cA * c1, a1 = 1 / (1 + d * d * 4e-6f), a2 = 1 / (1 + d * d * 2.8e-8f);
    const int n1 = wave(W, wx * 0.62f + tm * 2.3f + 65536, wz * 0.62f + tm * 1.2f + 65536), n2 = wave(W, wx * 0.083f - tm * 0.62f + 65536, wz * 0.083f + tm * 0.5f + 65536);
    const float ice = mt > 90 ? minf(1, (mt - 90) * (1 / 90.f)) : 0, wa = (1 - ice * 0.96f) * (0.4f + wind * 0.75f) * 0.0014f;
    float nx = (((n1 >> 16) & 255) - 128) * wa * a1 + (((n2 >> 16) & 255) - 128) * wa * 0.8f * a2, nz = ((n1 & 255) - 128) * wa * a1 + ((n2 & 255) - 128) * wa * 0.8f * a2;
    if (d < 900) { const int n3 = wave(W, wx * 2.7f - tm * 3 + 262144, wz * 2.7f + tm * 4 + 262144); const float k = wa * 0.55f * (1 - d * (1 / 900.f)); nx += (((n3 >> 16) & 255) - 128) * k; nz += ((n3 & 255) - 128) * k; }
    const float ci = maxf(0.012f, -(vy + vx * nx + vz * nz)), x = 1 - ci, x2 = x * x, F = (0.02f + 0.86f * x2 * x2 * x) * (1 - ice * 0.55f);
    const f4 A = expn((f4){ 0.3f, 0.052f, 0.034f, 0 } * sp(dp));
    C = (C * A + deep * (sp(1) - A)) * sp(1 - ice) + C * sp(ice);
    float foam = 0;
    if (dp < 3.2f && ice < 0.5f) { const float e = 1 - dp / 3.2f, ph = dp * 0.8276f - tm * 0.2069f + (nx + nz) * 6.4f, w = ph - (int)(ph < 0 ? ph - 1 : ph), t = w < 0.5f ? w * 4 - 1 : 3 - w * 4; foam = e * e * (0.55f + 0.45f * t * (1.5f - 0.5f * t * t)); }
    const float cap = ((nx + nz) / wa) * 0.0078f - (1.32f - wind * 0.62f);
    if (cap > 0 && ice < 0.5f) foam += cap * 1.6f * wind;
    if (foam > 0) C += ((f4){ 0.78f, 0.8f, 0.8f, 0 } - C) * sp(minf(foam, 0.85f));
    C = C * (L4 * sp(up) + K4) * sp(1 - F);
    // Cox-Munk style sun and moon glitter
    const float hx = Lx - vx, hy = Ly - vy, hz = Lz - vz, ih = 1 / hy, ex = hx * ih - nx, ez = hz * ih - nz, s2 = 0.0042f + 0.02f * wind * (1.25f - a2 * 0.5f - a1 * 0.5f) + ice * 0.004f, qe = (ex * ex + ez * ez) / s2;
    if (qe < 8 && hy > 0) { const float hq = hx * hx + hy * hy + hz * hz, hn = (hy * hy) / hq, hv = 1 - (Lx * hx + Ly * hy + Lz * hz) / sqrf(hq), h2 = hv * hv; C += L4 * sp(minf(26, ((0.022f + 0.98f * h2 * h2 * hv) * exp1(qe)) / (s2 * 4 * maxf(0.09f, -vy) * hn * hn))); }
    const f4 T = expn(fog * sp(d)); float ff = 0;
    C = C * T + haze * (sp(1) - T);
    if (d > f0) { ff = minf(1, (d - f0) * f1); ff = ff * ff * (3 - 2 * ff); const float o = r * iCS; const int q = (int)o; const f4 s = SK[q - rl0] + (SK[q - rl0 + 1] - SK[q - rl0]) * sp(o - q); C += (s - C) * sp(ff); }
    const float w = wW[i];
    col[r] = w < 0.996f ? col[r] + (C - col[r]) * sp(w) : C;
    wF[r] = F * T[1] * (1 - ff) * w;
    const float ry = vy + 2 * ci, rh = c1 + 2 * ci * (nx * sA - nz * cA);
    wS[r] = ry / maxf(0.05f, rh);
  }
}

/** Mirror lookups in the finished column, falling back to sky and to clouds seen from the surface. */
static void reflect(Ctx* c, int r0, int rT, float turn, int ai, float da) {
  const float *p = c->F, *wF = PTR(float, I_WF), *wS = PTR(float, I_WS), *dep = PTR(float, I_DEP), *RE = PTR(float, I_RE); f4* col = PTR(f4, I_COL); const f4 *LUT = PTR(f4, I_LUT), *RCL = PTR(f4, I_RCL);
  const float vS = p[F_VS], CY = p[1], a0 = turn * 128; const int j0 = (int)a0; const f4 ex = sp(p[EX] * p[FG]), fj = sp(a0 - j0), d4 = sp(da), *A = RCL + (j0 & 127) * RN, *B = RCL + ((j0 + 1) & 127) * RN; f4 refl[33];
  for (int i = 0; i < 32; i++) {
    const float e = RE[i]; const int ie = mini(SE - 2, (int)e); const f4 fe = sp(e - ie), *L = LUT + ie * SA + ai, s = L[0] + (L[1] - L[0]) * d4, t = L[SA] + (L[SA + 1] - L[SA]) * d4;
    const float u = i * (1 / 31.f) * (RN - 1); const int k = mini(RN - 2, (int)u); const f4 f = sp(u - k), a = A[k] + (A[k + 1] - A[k]) * f, b = B[k] + (B[k + 1] - B[k]) * f, q = a + (b - a) * fj;
    refl[i] = (s + (t - s) * fe) * ex * sp(q[3]) + q;
  }
  refl[32] = refl[31];
  for (int q = r0; q < rT; q++) {
    const float F = wF[q]; if (F < 0.004f) continue;
    const float s = maxf(0.0008f, wS[q]), v = s > 1 ? 2 - 1 / s : s; const int m = (int)((v + 2) * vS);
    if (m < rT) {
      const float s2 = s - (2 * CY) / dep[m]; const int m2 = s2 > -0.9f ? (int)((s2 + 2) * vS) : -1;
      if (m2 > q && m2 < rT) { col[q] += col[dep[m2] > dep[q] ? m2 : m] * sp(F); continue; }
    }
    const float t = sqrf(v * 0.5f) * 31; const int i = mini(31, (int)t);
    col[q] += (refl[i] + (refl[i + 1] - refl[i]) * sp(t - i)) * sp(F);
  }
}

/** Sky, eroded cloud, tone map and ridge anti-aliasing for one column. */
static void compose(Ctx* c, float sA, float cA, int r0, int r1, int rT, int* pol) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *CZ = PTR(float, I_CZ); const f4 *col = PTR(f4, I_COL), *CT = PTR(f4, I_CT), *SK = PTR(f4, I_SK); const u8* T8 = PTR(u8, I_TONE); const i8* WT = PTR(i8, I_WISP);
  const int CS = c->I[I_CS], rl0 = c->I[I_RL0]; const float iCS = 1.f / CS, cX = p[0] + p[WX] + CTILE * 4, cZ = p[2] + p[WZ] + CTILE * 4, CY = p[1];
  for (int q = r0; q <= r1;) {
    const int i = q / CS, qe = mini(r1, i * CS + CS - 1), o = i - rl0; const float f = (q - i * CS) * iCS;
    const f4 ds = (SK[o + 1] - SK[o]) * sp(iCS), dc = (CT[o + 1] - CT[o]) * sp(iCS); f4 S = SK[o] + (SK[o + 1] - SK[o]) * sp(f), C = CT[o] + (CT[o + 1] - CT[o]) * sp(f);
    if (CT[o][3] > 0.997f && CT[o + 1][3] > 0.997f) { for (; q <= qe; q++, S += ds) pol[q] = tone(T8, q >= rT ? S : col[q]); continue; }
    float z = CZ[o * 2] + (CZ[o * 2 + 2] - CZ[o * 2]) * f, k0 = CZ[o * 2 + 1] + (CZ[o * 2 + 3] - CZ[o * 2 + 1]) * f; const float dz = (CZ[o * 2 + 2] - CZ[o * 2]) * iCS, dk = (CZ[o * 2 + 3] - CZ[o * 2 + 1]) * iCS;
    for (; q <= qe; q++, S += ds, C += dc, z += dz, k0 += dk) {
      f4 B = q >= rT ? S : col[q]; const float T = C[3], op = 1 - T;
      if (op > 0.003f && z > 1e-9f) {
        const float iD = z / op; float w = 1;
        if (q < rT) w = clampf((dep[q] * iD - 1) * 8.333f + 0.5f, 0, 1);
        if (w > 0) {
          float T2 = T, br = w; const float D = 1 / iD;
          if (D < 29000 && k0 > 0.02f) {
            // full-resolution erosion anchored to the cloud surface in world space; every weight is continuous
            const float hy = (CY + slope[q] * D) * 0.115f, wx = (cX + sA * D) * 0.094f + hy, wy = (cZ - cA * D) * 0.094f + hy * 0.7f, lod = clampf((D - 2600) * 2.2727e-4f, 0, 1); float k = 0;
            if (lod < 1) k = wisp2(WT, wx, wy) * (1 - lod) * (D / (D + 1100));
            if (lod > 0) k += wisp2(WT, wx * 0.27f + 31, wy * 0.27f + 17) * lod * (1 - D * (1 / 30000.f));
            else if (D < 1500) k += wisp2(WT, wx * 3.1f + 7, wy * 3.1f + 3) * 0.35f * (1 - D * (1 / 1500.f)) * (D / (D + 300));
            k *= 0.0078f * k0;
            T2 = clampf(T - k * 3 * op * T, 0, 1); br = ((w * (1 - T2)) / op) * (1 + k * 0.24f);
          }
          B = B * sp(1 - (1 - T2) * w) + C * sp(br);
        }
      }
      pol[q] = tone(T8, B);
    }
  }
  const int nE = c->I[I_ROWT], *eRow = PTR(int, I_EROW); const float* eFr = PTR(float, I_EFR);
  for (int n = 0; n < nE; n++) {
    const int q = eRow[n]; if (q < r0 || q + 1 > r1 || (q + 1 < rT && dep[q + 1] < dep[q] * 1.06f)) continue;
    const float f = eFr[n]; const int a = pol[q], b = pol[q + 1], lo = f < 0.5f, w = (int)clampf((lo ? f + 0.5f : f - 0.5f) * 256, 0, 256), v = 256 - w;
    pol[lo ? q : q + 1] = ((((a & M) * w + (b & M) * v) >> 8) & M) | ((((a & 0xff00) * w + (b & 0xff00) * v) >> 8) & 0xff00);
  }
}

/** Renders polar columns [a, b). */
X(columns)(Ctx* c, int a, int b) {
  const float *p = c->F, *COLA = PTR(float, I_COLA); const int *lo = PTR(int, I_ROWLO), *hi = PTR(int, I_ROWHI); const f4 *LUT = PTR(f4, I_LUT), *CLD = PTR(f4, I_CLD), *SKY = PTR(f4, I_SKY); const float* CLZ = PTR(float, I_CLZ);
  f4 *CT = PTR(f4, I_CT), *SK = PTR(f4, I_SK); float *CZ = PTR(float, I_CZ), *IDP = PTR(float, I_IDP), *TDP = PTR(float, I_TDP), *dep = PTR(float, I_DEP);
  const int CS = c->I[I_CS], rl0 = c->I[I_RL0], NR = c->I[I_NR], NLc = c->I[I_NL], rB = c->I[I_RB], stride = c->I[I_STRIDE], DS = c->I[I_DS], pole = c->I[I_POLE], hI = (int)p[F_HZI]; const float iCS = 1.f / CS, hF = p[F_HZF], hT = p[F_HZT];
  const f4 gain = V3(FG) * sp(p[EX]);
  for (int n = a; n < b; n++) {
    const int r0 = lo[n], r1 = hi[n]; if (r1 < r0) continue;
    const float sA = COLA[n * 4], cA = COLA[n * 4 + 1], ia = COLA[n * 4 + 2]; const int ai = mini(SA - 2, (int)ia); const float da = ia - ai;
    const f4 *L = LUT + hI * SA + ai, h0 = L[0] + (L[1] - L[0]) * sp(da), h1 = L[SA] + (L[SA + 1] - L[SA]) * sp(da); f4 h = (h0 + (h1 - h0) * sp(hF)) * gain; const float l = (h[0] + h[1] + h[2]) * (1 / 3.f);
    h += ((f4){ l, l * 1.01f, l * 1.03f, 0 } - h) * sp(hT);
    const float jf = n * iCS; const int j0 = mini(NLc - 1, (int)jf), j1 = pole ? (j0 + 1 == NLc ? 0 : j0 + 1) : mini(NLc - 1, j0 + 1); const float t = jf - j0; const f4 t4 = sp(t);
    for (int q = maxi(0, r0 / CS - rl0), e = mini(NR - 1, r1 / CS + 1 - rl0), u = j0 * NR, v = j1 * NR; q <= e; q++) {
      CT[q] = CLD[u + q] + (CLD[v + q] - CLD[u + q]) * t4; SK[q] = SKY[u + q] + (SKY[v + q] - SKY[u + q]) * t4;
      CZ[q * 2] = CLZ[(u + q) * 2] + (CLZ[(v + q) * 2] - CLZ[(u + q) * 2]) * t; CZ[q * 2 + 1] = CLZ[(u + q) * 2 + 1] + (CLZ[(v + q) * 2 + 1] - CLZ[(u + q) * 2 + 1]) * t;
    }
    const int rT = march(c, sA, cA, r0, r1), nW = land(c, sA, cA, r0, rT, h);
    if (nW) water(c, sA, cA, nW, h);
    if (nW || p[WE] > 0.05f) reflect(c, r0, rT, COLA[n * 4 + 3], ai, da);
    compose(c, sA, cA, r0, r1, rT, PTR(int, I_POL) + n * stride - rB);
    PTR(int, I_TMPC)[n] = rT;
    if (!(n & 3)) {
      float *D = IDP + (n >> 2) * DS, *E = TDP + (n >> 2) * DS;
      for (int q = rB + ((r0 - rB + 3) & ~3); q <= r1; q += 4) {
        const float o = q * iCS; const int i = (int)o, k = i - rl0; const float f = o - i, op = 1 - (CT[k][3] + (CT[k + 1][3] - CT[k][3]) * f), z = CZ[k * 2] + (CZ[k * 2 + 2] - CZ[k * 2]) * f, g = q < rT ? 1 / dep[q] : 0;
        D[(q - rB) >> 2] = z > g * op ? z + g * (1 - op) : g; E[(q - rB) >> 2] = q < rT ? dep[q] : 1e9f;
      }
      // hold the last depth past the covered span so edge lookups stay sane
      const int e0 = (((r0 - rB + 3) & ~3)) >> 2, e1 = (r1 - rB) >> 2; if (e1 >= e0) { if (e0 > 0) D[e0 - 1] = D[e0]; D[e1 + 1] = D[e1]; }
    }
  }
}

/** Sky colour and parallax-corrected cloud for the pass's own coarse cells, cell columns [a, b). */
X(cells)(Ctx* c, int a, int b) {
  const float *p = c->F, *CELA = PTR(float, I_CELA), *slope = PTR(float, I_SLOPE), *SKYE = PTR(float, I_SKYE), *HZE = PTR(float, I_HZE), *GZ = PTR(float, I_GZ); const f4 *LUT = PTR(f4, I_LUT), *G = PTR(f4, I_GC);
  f4 *CLD = PTR(f4, I_CLD), *SKY = PTR(f4, I_SKY); float* CLZ = PTR(float, I_CLZ); const int *lo = PTR(int, I_CLO), *hi = PTR(int, I_CHI), CS = c->I[I_CS], NR = c->I[I_NR], rl0 = c->I[I_RL0], GNR = c->I[I_GNR], GNJ = c->I[I_GNJ], GNA = c->I[I_GNA], full = GNJ >= GNA;
  const f4 gain = V3(FG) * sp(p[EX]), gex = { p[F_GEX], p[F_GEX], p[F_GEX], 1 }; const float gx = p[F_GDX], gy = p[F_GDY], gz = p[F_GDZ], uG = p[F_GUS], vG = p[F_GVS], g0 = c->I[I_GR0], gj = c->I[I_GJ0]; const int hI = SE - 2 < (int)p[F_HZI] ? SE - 2 : (int)p[F_HZI];
  for (int j = a; j < b; j++) {
    const float sA = CELA[j * 4], cA = CELA[j * 4 + 1], ia = CELA[j * 4 + 2], az = CELA[j * 4 + 3]; const int ai = mini(SA - 2, (int)ia); const f4 da = sp(ia - ai), *H = LUT + hI * SA + ai, hz = (H[0] + (H[1] - H[0]) * da) * gain;
    const float df = gx * sA - gz * cA, dl = gx * cA + gz * sA;
    for (int r = lo[j]; r <= hi[j]; r++) {
      const int o = j * NR + r - rl0; const float s = slope[r * CS], e = SKYE[r]; const int ie = mini(SE - 2, (int)e); const f4 *L = LUT + ie * SA + ai, u = L[0] + (L[1] - L[0]) * da, v = L[SA] + (L[SA + 1] - L[SA]) * da, S = (u + (v - u) * sp(e - ie)) * gain;
      SKY[o] = S + (hz - S) * sp(HZE[r]);
      if (!G) { CLD[o] = (f4){ 0, 0, 0, 1 }; CLZ[o * 2] = CLZ[o * 2 + 1] = 0; continue; }
      // where was this piece of cloud when the sky was rendered? two fixed-point steps through its depth
      float da2 = 0, s1 = s, q = 0, hh = 1; int i0 = 0, i1 = 0, k0 = 0; float fu = 0, fv = 0;
      for (int it = 0; it < 3; it++) {
        const float vm = s1 > 1 ? 2 - 1 / s1 : s1 < -1 ? -2 - 1 / s1 : s1; float gu = (az + da2) * uG - gj, gv = clampf((vm + 2) * vG - g0, 0, GNR - 1.01f);
        if (gu < 0) gu += GNA; else if (gu >= GNA) gu -= GNA;
        if (!full) gu = gu > GNJ - 1.01f ? (gu > (GNA + GNJ) * 0.5f ? 0 : GNJ - 1.01f) : gu;
        const int iu = (int)gu; k0 = (int)gv; fu = gu - iu; fv = gv - k0; i0 = iu * GNR; i1 = (full && iu + 1 >= GNA ? 0 : iu + 1) * GNR;
        if (it == 2) break;
        q = (GZ[i0 + k0] * (1 - fv) + GZ[i0 + k0 + 1] * fv) * (1 - fu) + (GZ[i1 + k0] * (1 - fv) + GZ[i1 + k0 + 1] * fv) * fu;
        const float f = maxf(0.05f, 1 + df * q), l = dl * q, t = l / f; da2 = absf(t) < 0.5f ? t * (1 - t * t * 0.3333f) : atan22(l, f); hh = sqrf(f * f + l * l); s1 = (s + gy * q) / hh;
      }
      const f4 t0 = G[i0 + k0] + (G[i0 + k0 + 1] - G[i0 + k0]) * sp(fv), t1 = G[i1 + k0] + (G[i1 + k0 + 1] - G[i1 + k0]) * sp(fv), C = t0 + (t1 - t0) * sp(fu);
      const float za = GZ[i0 + k0], zb = GZ[i0 + k0 + 1], zc = GZ[i1 + k0], zd = GZ[i1 + k0 + 1], hiZ = maxf(maxf(za, zb), maxf(zc, zd)), loZ = minf(minf(za, zb), minf(zc, zd)), rel = (hiZ - loZ) / (hiZ + 1e-9f) * 5;
      CLD[o] = C * gex; CLZ[o * 2] = (1 - C[3]) * q * hh; CLZ[o * 2 + 1] = 1 / (1 + rel * rel);
    }
  }
}

/** Limited unsharp mask on the polar buffer, so an upscaled view keeps its bite without halos. */
X(sharp)(Ctx* c, int a, int b, int k) {
  const int stride = c->I[I_STRIDE], rB = c->I[I_RB], nC = c->I[I_NC], *lo = PTR(int, I_ROWLO), *hi = PTR(int, I_ROWHI); int *pol = PTR(int, I_POL), *prev = PTR(int, I_WI), *cur = PTR(int, I_WH);
  for (int n = maxi(1, a); n < mini(b, nC - 1); n++) {
    const int r0 = lo[n] - rB, r1 = hi[n] - rB; int* P = pol + n * stride;
    if (n == a || n == 1) for (int r = 0; r < stride; r++) prev[r] = P[r - stride];
    if (r1 < r0) { for (int r = 0; r < stride; r++) prev[r] = P[r]; continue; }
    for (int r = r0; r <= r1; r++) cur[r] = P[r];
    int r = r0 + 1;
#ifdef __wasm_simd128__
    const v128_t kk = wasm_i16x8_splat(k), top = wasm_i16x8_splat(18), bot = wasm_i16x8_splat(-18);
    for (; r + 4 <= r1; r += 4) {
      const v128_t m = wasm_v128_load(cur + r), u = wasm_v128_load(cur + r - 1), d = wasm_v128_load(cur + r + 1), l = wasm_v128_load(prev + r), t = wasm_v128_load(P + r + stride);
#define HALF(E) ({ v128_t g = wasm_i16x8_sub(wasm_i16x8_shl(E(m), 2), wasm_i16x8_add(wasm_i16x8_add(E(u), E(d)), wasm_i16x8_add(E(l), E(t)))); wasm_i16x8_add(E(m), wasm_i16x8_max(bot, wasm_i16x8_min(top, wasm_i16x8_shr(wasm_i16x8_mul(g, kk), 6)))); })
      wasm_v128_store(P + r, wasm_u8x16_narrow_i16x8(HALF(wasm_u16x8_extend_low_u8x16), HALF(wasm_u16x8_extend_high_u8x16)));
    }
#endif
    for (; r < r1; r++) {
      const int m = cur[r], g = (m >> 8) & 255; int d = (((g << 2) - ((cur[r - 1] >> 8) & 255) - ((cur[r + 1] >> 8) & 255) - ((prev[r] >> 8) & 255) - ((P[r + stride] >> 8) & 255)) * k) >> 6; d = maxi(-18, mini(18, d));
      P[r] = mini(255, maxi(0, (m & 255) + d)) | (mini(255, maxi(0, g + d)) << 8) | (mini(255, maxi(0, ((m >> 16) & 255) + d)) << 16);
    }
    int* t = prev; prev = cur; cur = t;
  }
}

// ── display warp ─────────────────────────────────────────────────────────────
/** Polar coordinates, in the pass's own frame, of the world point seen along a view ray. */
IN void vertex(Ctx* c, float vx, float vy, int moved, float* ou, float* ov) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF]; const float dx = B[6] * f + B[0] * vx + B[3] * vy, dy = B[7] * f + B[1] * vx + B[4] * vy, dz = B[8] * f + B[2] * vx + B[5] * vy;
  const float h = sqrf(dx * dx + dz * dz) + 1e-6f, ih = 1 / h, s = dy * ih, nx = dx * ih, nz = dz * ih, a0 = p[F_AZ0]; float az = wrapPi(atan22(dx, -dz) - a0), s1 = s;
  if (moved) {
    const float *D = PTR(float, I_IDP), uS = p[F_US], vS = p[F_VS], c0 = p[F_C0], rB = c->I[I_RB], df = p[F_DX] * nx + p[F_DZ] * nz, dl = p[F_DZ] * nx - p[F_DX] * nz, dY = p[F_DY]; const int DS = c->I[I_DS], nC = c->I[I_NC], pole = c->I[I_POLE], nQ = (nC >> 2) - 1; float da = 0;
    for (int it = 0; it < 2; it++) {
      float u = (az + da + a0) * uS - c0; if (pole) { if (u < 0) u += nC; else if (u >= nC) u -= nC; }
      const float gu = clampf(u * 0.25f, 0, nQ - 0.01f), gv = clampf(((s1 > 1 ? 2 - 1 / s1 : s1 < -1 ? -2 - 1 / s1 : s1) + 2) * vS * 0.25f - rB * 0.25f, 0, DS - 2.01f); const int i = (int)gu, j = (int)gv; const float fu = gu - i, fv = gv - j, *A = D + i * DS + j, *C = A + DS;
      const float q = (A[0] * (1 - fv) + A[1] * fv) * (1 - fu) + (C[0] * (1 - fv) + C[1] * fv) * fu, e = maxf(0.05f, 1 + df * q), l = dl * q, t = l / e;
      da = absf(t) < 0.5f ? t * (1 - t * t * 0.3333f) : atan22(l, e); s1 = (s + dY * q) / sqrf(e * e + l * l);
    }
    az = wrapPi(az + da);
  }
  *ou = az; *ov = s1 > 1 ? 2 - 1 / s1 : s1 < -1 ? -2 - 1 / s1 : s1;
}
/** Warp mesh for the strip starting at x0: one vertex every 8 display pixels. */
X(grid)(Ctx* c, int x0, int gw, int gh, int moved) {
  float *U = PTR(float, I_GU), *V = PTR(float, I_GV); const float hw = c->F[F_VW] * 0.5f, hh = c->F[F_VH] * 0.5f, shim = c->F[105], vS = c->F[F_VS], tm = c->F[TM];
  for (int j = 0, o = 0; j < gh; j++) for (int i = 0; i < gw; i++, o++) {
    vertex(c, x0 + i * 8 + 0.5f - hw, hh - (j * 8 + 0.5f), moved, U + o, V + o);
    if (shim > 0.02f) { const float e = V[o] + 0.03f; if (e > -0.14f && e < 0.09f) { const float ph = tm * 1.75f + (x0 + i * 8) * 0.027f + j * 0.334f, w = ph - (int)ph, t = w < 0.5f ? w * 4 - 1 : 3 - w * 4; V[o] += (shim / vS) * exp1(e * e * 420) * t * (1.5f - 0.5f * t * t); } }
  }
}
IN int bil(const int* A, const int* C, int fu, int fv) {
  const int w3 = fu * fv, w2 = (fu << 4) - w3, w1 = (fv << 4) - w3, w0 = 256 - w1 - w2 - w3, e = A[0], g = A[1], h = C[0], k = C[1];
  return 0xff000000 | (((u32)((e & M) * w0 + (g & M) * w1 + (h & M) * w2 + (k & M) * w3) >> 8) & M) | ((((e & 0xff00) >> 8) * w0 + ((g & 0xff00) >> 8) * w1 + ((h & 0xff00) >> 8) * w2 + ((k & 0xff00) >> 8) * w3) & 0xff00);
}
/** Bilinear resample of the polar buffer to the screen strip, 16.16 fixed point, plus the interpolated glare mesh. */
X(warp)(Ctx* c, int x0, int gw, int gh, int sw, int H, int g0, int gs, int moved) {
  const float *U = PTR(float, I_GU), *V = PTR(float, I_GV), *p = c->F; const int *pol = PTR(int, I_POL), stride = c->I[I_STRIDE], nC = c->I[I_NC], pole = c->I[I_POLE]; int* out = PTR(int, I_OUT); const float uS = p[F_US], vS = p[F_VS], rB = c->I[I_RB], k0 = p[F_AZ0] * uS - p[F_C0] + (pole ? nC * 2 : 0), pxs = p[F_PXS], pys = p[F_PYS], mU = nC - 1.02f, mV = stride - 2.02f; const float* GL = PTR(float, I_GLR);
  for (int j = 0; j < gh - 1; j++) for (int i = 0; i < gw - 1; i++) {
    const int o = j * gw + i, xb = i * 8, xe = mini(sw, xb + 8), yb = j * 8, ye = mini(H, yb + 8); const float a = U[o]; float b = U[o + 1], e = U[o + gw], d = U[o + gw + 1];
    const f4 *g = GL ? (const f4*)GL + g0 + j * gs + i : 0; int lit = 0; if (g) { const f4 m = max4(max4(g[0], g[1]), max4(g[gs], g[gs + 1])); lit = m[0] + m[1] + m[2] > 0.7f; }
    if (pole) {
      b = a + wrapPi(b - a); e = a + wrapPi(e - a); d = a + wrapPi(d - a);
      if (pxs > x0 + xb - 30 && pxs < x0 + xe + 30 && pys > yb - 30 && pys < ye + 30) {
        for (int y = yb; y < ye; y++) for (int x = xb; x < xe; x++) { float u, v; vertex(c, x0 + x + 0.5f - p[F_VW] * 0.5f, p[F_VH] * 0.5f - y - 0.5f, moved, &u, &v); u = (u + p[F_AZ0]) * uS; while (u < 0) u += nC; while (u >= nC) u -= nC; v = clampf((v + 2) * vS - rB, 0, mV); const int iu = (int)u, iv = (int)v; out[y * sw + x] = bil(pol + iu * stride + iv, pol + (iu + 1 >= nC ? 0 : iu + 1) * stride + iv, (int)((u - iu) * 16), (int)((v - iv) * 16)); }
        continue;
      }
    }
#define FU(x) (int)((pole ? (x) * uS + k0 : clampf((x) * uS + k0, 0, mU)) * 65536.f)
#define FV(x) (int)(clampf(((x) + 2) * vS - rB, 0, mV) * 65536.f)
    const int ua = FU(a), ub = FU(b), uc = FU(e), ud = FU(d), va = FV(V[o]), vb = FV(V[o + 1]), vc = FV(V[o + gw]), vd = FV(V[o + gw + 1]);
    for (int y = yb; y < ye; y++) {
      const int t = y - yb, us = ua + ((uc - ua) >> 3) * t, vs = va + ((vc - va) >> 3) * t, ue = ub + ((ud - ub) >> 3) * t, vf = vb + ((vd - vb) >> 3) * t, du = (ue - us) >> 3, dv = (vf - vs) >> 3; int u = us, v = vs, *q = out + y * sw + xb;
#ifdef __wasm_simd128__
      const s8* WT = PTR(s8, I_WTAB);
      v128_t acc = wasm_i16x8_splat(0), stp = acc;
      if (lit) { const f4 l = (g[0] + (g[gs] - g[0]) * sp(t * 0.125f)) * sp(64), r = (g[1] + (g[gs + 1] - g[1]) * sp(t * 0.125f)) * sp(64); const v128_t A = wasm_i32x4_trunc_sat_f32x4((v128_t)l), D = wasm_i32x4_trunc_sat_f32x4((v128_t)((r - l) * sp(0.125f))); acc = wasm_i16x8_narrow_i32x4(A, A); stp = wasm_i16x8_narrow_i32x4(D, D); }
#define FETCH(m) { int iu = u >> 16, C = stride; if (pole) { iu %= nC; if (iu + 1 == nC) C = -iu * stride; } const int* P = pol + iu * stride + (v >> 16); const v128_t s = wasm_v128_load64_lane(P + C, wasm_v128_load64_zero(P), 1), *w = (const v128_t*)(WT + (((v >> 7) & 480) | ((u >> 11) & 30))); m = wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_extend_low_u8x16(s), w[0]), wasm_i16x8_mul(wasm_u16x8_extend_high_u8x16(s), w[1])); u += du; v += dv; }
#define JOIN(a, b) wasm_u16x8_shr(wasm_i16x8_add(wasm_i64x2_shuffle(a, b, 0, 2), wasm_i64x2_shuffle(a, b, 1, 3)), 8)
      int x = xb; const v128_t full = wasm_i32x4_splat(0xff000000);
      if (lit) { stp = wasm_i16x8_shl(stp, 1); acc = wasm_i64x2_shuffle(acc, wasm_i16x8_add(acc, wasm_i16x8_shr(stp, 1)), 0, 2); }
      for (; x + 4 <= xe; x += 4, q += 4) {
        v128_t a, b, e4, d4; FETCH(a); FETCH(b); FETCH(e4); FETCH(d4); v128_t lo = JOIN(a, b), hi = JOIN(e4, d4);
        if (lit) { lo = wasm_i16x8_add(lo, wasm_i16x8_shr(acc, 6)); acc = wasm_i16x8_add(acc, stp); hi = wasm_i16x8_add(hi, wasm_i16x8_shr(acc, 6)); acc = wasm_i16x8_add(acc, stp); }
        wasm_v128_store(q, wasm_v128_or(wasm_u8x16_narrow_i16x8(lo, hi), full));
      }
      for (; x < xe; x++) { v128_t a; FETCH(a); a = JOIN(a, a); if (lit) a = wasm_i16x8_add(a, wasm_i16x8_shr(acc, 6)); *q++ = wasm_i32x4_extract_lane(wasm_u8x16_narrow_i16x8(a, a), 0) | 0xff000000; }
#else
      for (int x = xb; x < xe; x++, u += du, v += dv) {
        int iu = u >> 16, C = iu + 1; if (pole) { iu %= nC; C = iu + 1 == nC ? 0 : iu + 1; }
        int k = bil(pol + iu * stride + (v >> 16), pol + C * stride + (v >> 16), (u >> 12) & 15, (v >> 12) & 15);
        if (lit) { const f4 l = g[0] + (g[gs] - g[0]) * sp(t * 0.125f), r = g[1] + (g[gs + 1] - g[1]) * sp(t * 0.125f), m = l + (r - l) * sp((x - xb) * 0.125f); k = 0xff000000 | mini(255, (k & 255) + (int)m[0]) | (mini(255, ((k >> 8) & 255) + (int)m[1]) << 8) | (mini(255, ((k >> 16) & 255) + (int)m[2]) << 16); }
        *q++ = k;
      }
#endif
    }
  }
}

// ── sky thread: volumetric cloud ─────────────────────────────────────────────
/** March along one ray: sun, ambient, transmittance, slant depth, and how close it came to cloud. */
static void cloudray(Ctx* c, float CY, float dx, float dy, float dz, float gr, float* out) {
  const float *p = c->F, *thr = PTR(float, I_THR), *amb = PTR(float, I_AMB); const u8 *occ = PTR(u8, I_OCC), *V = PTR(u8, I_VOL), *L = PTR(u8, I_LGT); const i8* WT = PTR(i8, I_WISP);
  const float cb = p[CB], ct = p[CTP], sg = p[CD]; float T = 1, As = 0, Aa = 0, Ds = 0, Dw = 0, t0 = 0, t1 = 0, best = -9;
  if (absf(dy) > 1e-5f) { const float a = (cb - CY) / dy, b = (ct - CY) / dy; t0 = maxf(0, minf(a, b)); t1 = minf(38000, maxf(a, b)); } else if (CY > cb && CY < ct) t1 = 38000;
  if (t1 > t0) {
    const float iY = CH / (ct - cb), ady = absf(dy) * iY, lim = ady > 1e-4f ? 0.9f / ady : 1e9f, X0 = p[0] + p[WX] + CTILE * 4, Z0 = p[2] + p[WZ] + CTILE * 4, iO = LN / CTILE, ox = p[LD] * 95, oy = p[LD + 1] * 95 * iY, oz = p[LD + 2] * 95;
    float t = t0 + 4, iC = 1, iL = 1; int lv = -1, nV = 512, nL = LN, fine = 0, miss = 0;
    for (int n = 0; n < 210 && t < t1; n++) {
      const int l = t < 5500 ? 0 : t < 19000 ? 1 : 2;
      if (l != lv) { lv = l; const int q = l > 1; V = PTR(u8, I_VOL + l); L = PTR(u8, I_LGT + q); nV = 512 >> l; nL = LN >> q; iC = nV / CTILE; iL = nL / CTILE; }
      float dt = minf(maxf(t * gr, 46), lim); if (fine) dt *= 0.45f + 0.75f * (1 - T);
      const float wx = X0 + dx * t, wz = Z0 + dz * t;
      const int oc = occ[((int)(wz * iO) & 127) * LN + ((int)(wx * iO) & 127)]; if (oc >= 128) { t += maxf(dt, (oc - 128) * 192.f + 60); fine = 0; continue; }
      const float wy = CY + dy * t, y = (wy - cb) * iY - 0.5f; const int iy = y < 0 ? 0 : (int)y; if (iy >= CH - 1 || iy > oc) { t += maxf(dt, minf(lim, 130)); fine = 0; continue; }
      const float x = wx * iC - 0.5f, z = wz * iC - 0.5f; const int ix = (int)x, iz = (int)z, mk = nV - 1; const float fx = x - ix, fz = z - iz, fy = y < 0 ? 0 : y - iy, w3 = fx * fz, w1 = fx - w3, w2 = fz - w3, w0 = 1 - fx - w2;
      const u8 *a = V + ((iz & mk) * nV + (ix & mk)) * CH + iy, *b = V + ((iz & mk) * nV + ((ix + 1) & mk)) * CH + iy, *e = V + (((iz + 1) & mk) * nV + (ix & mk)) * CH + iy, *d = V + (((iz + 1) & mk) * nV + ((ix + 1) & mk)) * CH + iy;
      const float v0 = a[0] * w0 + b[0] * w1 + e[0] * w2 + d[0] * w3, v1 = a[1] * w0 + b[1] * w1 + e[1] * w2 + d[1] * w3; float v = (v0 + (v1 - v0) * fy) * 0.00392157f; const float th = thr[iy] + (thr[iy + 1] - thr[iy]) * fy; float de = (v - th) * CGAIN;
      if (t < 15000 && de > -0.45f && de < 1.1f) { v += wisp2(WT, wx * 0.0947f + wy * 0.0852f, wz * 0.0947f + wy * 0.0568f) * 0.00021f; if (t < 6000) v += wisp2(WT, wx * 0.2816f - wy * 0.1408f + 4096, wz * 0.2816f - wy * 0.2253f + 4096) * 0.00012f; de = (v - th) * CGAIN; }
      if (de > best) best = de;
      if (de > 0) {
        if (!fine) { fine = 1; miss = 0; t -= dt * 0.55f; if (t < t0) t = t0; continue; } // resolve the surface with short steps
        miss = 0;
        const float thick = de > 1 ? 1.18f / (1 + (de - 1) * 0.4f) : 1.18f; if (de > 1) de = 1; if (t > 25000) de *= (38000 - t) * (1 / 13000.f);
        const float lx = wx * iL - 0.5f, lz = wz * iL - 0.5f; const int jx = (int)lx, jz = (int)lz, ml = nL - 1; const float hx = lx - jx, hz = lz - jz, u3 = hx * hz, u1 = hx - u3, u2 = hz - u3, u0 = 1 - hx - u2;
        const u8 *A = L + ((jz & ml) * nL + (jx & ml)) * CH + iy, *B = L + ((jz & ml) * nL + ((jx + 1) & ml)) * CH + iy, *E = L + (((jz + 1) & ml) * nL + (jx & ml)) * CH + iy, *G = L + (((jz + 1) & ml) * nL + ((jx + 1) & ml)) * CH + iy;
        const float l0 = A[0] * u0 + B[0] * u1 + E[0] * u2 + G[0] * u3, l1 = A[1] * u0 + B[1] * u1 + E[1] * u2 + G[1] * u3, q = de * sg * dt, tr = 1 / (1 + q + 0.48f * q * q + 0.235f * q * q * q), w = T * (1 - tr); float sun = l0 + (l1 - l0) * fy;
        if (l < 2 && T > 0.12f) {
          // density a little way towards the light gives every billow a lit and a shaded side
          const float yy = y + oy; const int jy = yy < 0 ? 0 : (int)yy;
          if (jy < CH - 1) {
            const float xx = x + ox * iC, zz = z + oz * iC; const int kx = (int)xx, kz = (int)zz; const float sx = xx - kx, sz = zz - kz, sy = yy < 0 ? 0 : yy - jy, z3 = sx * sz, z1 = sx - z3, z2 = sz - z3, z0 = 1 - sx - z2;
            const u8 *m0 = V + ((kz & mk) * nV + (kx & mk)) * CH + jy, *m1 = V + ((kz & mk) * nV + ((kx + 1) & mk)) * CH + jy, *m2 = V + (((kz + 1) & mk) * nV + (kx & mk)) * CH + jy, *m3 = V + (((kz + 1) & mk) * nV + ((kx + 1) & mk)) * CH + jy;
            const float p0 = m0[0] * z0 + m1[0] * z1 + m2[0] * z2 + m3[0] * z3, p1 = m0[1] * z0 + m1[1] * z1 + m2[1] * z2 + m3[1] * z3; float d2 = ((p0 + (p1 - p0) * sy) * 0.00392157f - (thr[jy] + (thr[jy + 1] - thr[jy]) * sy)) * CGAIN;
            if (d2 > 0) { d2 = minf(d2, 1) * sg * 120; sun *= 1.2f / (1 + d2 + 0.3f * d2 * d2); } else sun *= 1.2f;
          }
        }
        As += w * sun; Aa += w * (amb[iy] + (amb[iy + 1] - amb[iy]) * fy) * (0.7f + 0.0018f * l0) * thick; Ds += w * t; Dw += w; T *= tr;
        if (T < 0.035f) { T = 0; break; }
      } else if (fine && ++miss > 3) fine = 0;
      t += dt;
    }
  }
  out[0] = As * 0.00392157f; out[1] = Aa; out[2] = T; out[3] = Dw > 0.002f ? Ds / Dw : 0; out[4] = best;
}

/** One cell of the sky: cumulus over cirrus over the Milky Way, premultiplied, with inverse horizontal depth. */
static void trace(Ctx* c, int j, int r) {
  const int NR = c->I[I_GNR], o = j * NR + r; int* GS = PTR(int, I_GS); if (GS[o] == c->I[I_GEN]) return; GS[o] = c->I[I_GEN]; c->I[I_RAYS]++;
  const float *p = c->F, *AZ = PTR(float, I_GAZ) + j * 4, *SL = PTR(float, I_GSL) + r * 4, s = SL[0], co = SL[1], dx = AZ[0] * co, dy = s * co, dz = -AZ[1] * co, CY = p[1]; float q[5]; cloudray(c, CY, dx, dy, dz, 0.032f, q);
  const float T = q[2], D = q[3], mu = dx * p[LD] + dy * p[LD + 1] + dz * p[LD + 2], g1 = 1.5376f - 1.48f * mu, hf = 0.4524f / (g1 * sqrf(g1)), g2 = 1.09f + 0.6f * mu, hb = 0.91f / (g2 * sqrf(g2)), op = 1 - T;
  f4 C = V3(CC) * sp(q[0] * (0.62f + 0.055f * hf + 0.18f * hb)) + V3(AM) * sp(q[1] * 0.92f) + V3(AG) * sp(0.5f * op); const f4* LUT = PTR(f4, I_LUT); const int ai = mini(SA - 2, (int)AZ[2]), hI = (int)p[F_HZI]; const f4 da = sp(AZ[2] - ai);
  if (op > 0.002f) {
    if (p[FL] > 0.01f) { const float x = p[0] + dx * D - p[FP], y = CY + dy * D - p[FP + 1], z = p[2] + dz * D - p[FP + 2]; C += (f4){ 0.75f, 0.82f, 1, 0 } * sp((p[FL] * 7 * op) / (1 + (x * x + y * y + z * z) * 2.77e-7f)); }
    const float tm = D * p[FM] * 0.32f * SL[2]; const f4 t = expn(V3(FR) * sp(D * 0.72f) + sp(tm)), *H = LUT + hI * SA + ai; C = C * t + (H[0] + (H[1] - H[0]) * da) * V3(FG) * sp(p[EX] * op) * (sp(1) - t);
  }
  float T2 = T, z = op > 0.004f && D > 0 ? 1 / (D * co) : 0; if (z < 1e-5f) z = 1e-5f; // clear air and cirrus sit at the far end
  if (T > 0.02f) {
    f4 B = sp(0); float al = 0;
    if (p[F_MWK] > 0 && SL[3] >= 0) { const float* W = PTR(float, I_MWAY); const float E = SL[3], ma = AZ[3] * 128; const int e = (int)E, m0 = (int)ma & 127, m1 = (m0 + 1) & 127; const float h = E - e, mf = ma - (int)ma, u = W[e * 128 + m0] + (W[e * 128 + m1] - W[e * 128 + m0]) * mf, v = W[e * 128 + 128 + m0] + (W[e * 128 + 128 + m1] - W[e * 128 + 128 + m0]) * mf, l = (u + (v - u) * h) * p[F_MWK]; B = (f4){ 0.9f, 0.95f, 1.12f, 0 } * sp(l); }
    if (p[CI] > 0.02f && dy > 0.015f && CY < 9300) {
      const float t = (9600 - CY) / dy;
      if (t < 160000) { const u8* R = PTR(u8, I_CIR); const float x = (p[0] + dx * t + p[WX] * 2) * (1 / 150.f) + 65536, y = (p[2] + dz * t) * (1 / 150.f) + 65536; const int ix = (int)x, iy = (int)y; const float fx = x - ix, fy = y - iy, a = R[(iy & 255) << 8 | (ix & 255)], b = R[(iy & 255) << 8 | ((ix + 1) & 255)], d = R[((iy + 1) & 255) << 8 | (ix & 255)], e = R[((iy + 1) & 255) << 8 | ((ix + 1) & 255)];
        al = ((a + (b - a) * fx) * (1 - fy) + (d + (e - d) * fx) * fy) * 0.0034f * p[CI] * minf(1, (160000 - t) * (1 / 80000.f)) * minf(1, dy * 9); B = B * sp(1 - al) + V3(CC) * sp(al * (0.5f + 0.05f * hf)) + V3(AM) * sp(al * 0.3f); }
    }
    C += B * sp(T); T2 = T * (1 - al);
  }
  C[3] = T2; PTR(f4, I_GC)[o] = C; PTR(float, I_GZ)[o] = z; PTR(float, I_GM)[o] = q[4];
}
/** Can the four corners stand in for everything between them? */
IN int flat(const f4* G, const float* Z, const float* Q, int a, int b, int d, int e) {
  const f4 lo = min4(min4(G[a], G[b]), min4(G[d], G[e])), hi = max4(max4(G[a], G[b]), max4(G[d], G[e])); const float t0 = minf(minf(G[a][3], G[b][3]), minf(G[d][3], G[e][3])), t1 = maxf(maxf(G[a][3], G[b][3]), maxf(G[d][3], G[e][3])), m = hi[1] - lo[1];
  if (t1 - t0 > 0.07f || m > 0.08f * hi[1] + 0.015f) return 0;
  if (t0 > 0.985f) return maxf(maxf(Q[a], Q[b]), maxf(Q[d], Q[e])) < -0.55f;
  const float z0 = minf(minf(Z[a], Z[b]), minf(Z[d], Z[e])), z1 = maxf(maxf(Z[a], Z[b]), maxf(Z[d], Z[e])); return z0 > z1 * 0.72f;
}
/** Refines one block column of the sky grid: rays go where the picture changes, the rest is interpolated. */
X(skyblocks)(Ctx* c, int jb, int lo, int hi) {
  const int NR = c->I[I_GNR], nj = c->I[I_GNJ], full = nj >= c->I[I_GNA], j = jb * 4, gen = c->I[I_GEN]; f4* G = PTR(f4, I_GC); float *Z = PTR(float, I_GZ), *Q = PTR(float, I_GM); int* S = PTR(int, I_GS);
#define W(n) (full && (n) >= nj ? (n) - nj : (n))
#define LERP(o, a, b, w) { G[o] = G[a] + (G[b] - G[a]) * sp(w); Z[o] = Z[a] + (Z[b] - Z[a]) * (w); Q[o] = maxf(Q[a], Q[b]); }
  if (!full && j + 4 >= nj) return;
  const int j2 = W(j + 2), j4 = W(j + 4);
  for (int r = lo * 4; r <= hi * 4 && r + 4 < NR; r += 4) {
    trace(c, j, r); trace(c, j4, r); trace(c, j, r + 4); trace(c, j4, r + 4);
    const int a = j * NR + r, b = j4 * NR + r;
    if (flat(G, Z, Q, a, b, a + 4, b + 4)) {
      f4 L = G[a], R = G[b]; const f4 dL = (G[a + 4] - L) * sp(0.25f), dR = (G[b + 4] - R) * sp(0.25f); const float za = maxf(Z[a], Z[b]), zb = maxf(Z[a + 4], Z[b + 4]);
      for (int y = 0; y < 4; y++, L += dL, R += dR) for (int x = 0; x < 4; x++) { const int o = (j + x) * NR + r + y; if (S[o] == gen) continue; G[o] = L + (R - L) * sp(x * 0.25f); Z[o] = za + (zb - za) * y * 0.25f; Q[o] = -1; }
      continue;
    }
    trace(c, j2, r); trace(c, j, r + 2); trace(c, j2, r + 2); trace(c, j4, r + 2); trace(c, j2, r + 4);
    for (int x = 0; x < 4; x += 2) for (int y = 0; y < 4; y += 2) {
      const int u = j + x, v = W(u + 2), o = u * NR + r + y, e = v * NR + r + y;
      if (flat(G, Z, Q, o, e, o + 2, e + 2)) { const int m = (u + 1) * NR + r + y; if (S[o + 1] != gen) LERP(o + 1, o, o + 2, 0.5f); if (S[m] != gen) LERP(m, o, e, 0.5f); if (S[m + 1] != gen) { G[m + 1] = (G[o] + G[e] + G[o + 2] + G[e + 2]) * sp(0.25f); Z[m + 1] = maxf(Z[o], Z[e + 2]); Q[m + 1] = -1; } }
      else { trace(c, u, r + y + 1); trace(c, u + 1, r + y); trace(c, u + 1, r + y + 1); }
    }
  }
}
/** Spreads cloud depth two cells into clear sky, so cloud edges move with their cloud, then softens distant cells the ray grid cannot resolve. */
X(skydilate)(Ctx* c, int a, int b, int lo, int hi) {
  const int NR = c->I[I_GNR], nj = c->I[I_GNJ]; f4 *G = PTR(f4, I_GC), *T = PTR(f4, I_TMPC); float* Z = PTR(float, I_GZ);
  a = maxi(1, a); b = mini(b, nj - 1); lo = maxi(1, lo); hi = mini(hi, NR - 1);
  for (int pass = 0; pass < 2; pass++) for (int j = a; j < b; j++) { float* z = Z + j * NR; const f4* g = G + j * NR; for (int r = lo; r < hi; r++) if (z[r] < 1.01e-5f && g[r][3] > 0.9f) { const float m = maxf(maxf(z[r - 1], z[r + 1]), maxf(z[r - NR], z[r + NR])); if (m > z[r]) z[r] = m; } }
  // T holds the untouched previous column while this one is filtered in place
  for (int r = 0; r < NR; r++) T[r] = G[(a - 1) * NR + r];
  for (int j = a; j < b; j++) {
    f4 *g = G + j * NR, up = g[lo - 1]; const float* z = Z + j * NR;
    for (int r = lo; r < hi; r++) { const f4 m = g[r], s = (up + g[r + 1] + T[r] + g[r + NR]) * sp(0.25f); const float w = clampf(0.62f - z[r] * 2600, 0.12f, 0.5f); g[r] = m + (s - m) * sp(w); up = m; T[r] = m; }
  }
}
/** Clouds as the sea sees them: 128 azimuths x RN elevations. */
X(mirror)(Ctx* c, int a, int b) {
  const float* p = c->F; f4* R = PTR(f4, I_RCL); const float *AZ = PTR(float, I_GAZ), y0 = minf(p[1], 40);
  for (int j = a; j < b; j++) for (int i = 0; i < RN; i++) {
    const float t = i * (1.f / (RN - 1)), v = 2 * t * t, sl = v > 1 ? 1 / maxf(0.02f, 2 - v) : maxf(0.008f, v), k = 1 / sqrf(1 + sl * sl), *A = AZ + (((j * c->I[I_GNJ]) >> 7) << 2), dx = A[0] * k, dy = sl * k, dz = -A[1] * k; float q[5]; cloudray(c, y0, dx, dy, dz, 0.05f, q);
    const float mu = dx * p[LD] + dy * p[LD + 1] + dz * p[LD + 2], g1 = 1.5376f - 1.48f * mu, op = 1 - q[2], f = op > 0.002f ? exp1(q[3] * 3.2e-5f) : 0;
    f4 C = (V3(CC) * sp(q[0] * (0.8f + 0.02488f / (g1 * sqrf(g1)))) + V3(AM) * sp(q[1] * 0.92f) + V3(AG) * sp(0.5f * op)) * sp(f); C[3] = 1 - op * f; R[j * RN + i] = C;
  }
}

// ── aircraft, missiles and wreckage ──────────────────────────────────────────
// Visibility buffer at 2x2 supersampling, then one PBR evaluation per surface in
// a pixel: smooth normals, livery, GGX sun glint, sky reflection, baked ambient
// occlusion, and shadows the airframe throws on itself through a small voxel hull.
#define J_POS 0
#define J_NRM 1
#define J_UV 2
#define J_MAT 3
#define J_PRT 4
#define J_IDX 5
#define J_RANGE 6
#define J_CP 7
#define J_WN 8
#define J_SX 9
#define J_SY 10
#define J_IZ 11
#define J_VD 12
#define J_VS 13
#define J_ZB 14
#define J_IB 15
#define J_ENV 16
#define J_ENVB 17
#define J_TEX 18
#define J_CM 24
#define J_RM 25
#define J_OUT 26
#define J_KEY 27
#define J_VOX 28
#define J_TONE 29
#define J_LIN 30
#define F_JB 108
#define F_JBOX 144
#define F_JFOC 149
#define F_JCX 150
#define F_JCY 151
#define F_JSUN 152
enum { JNOZ = 13, JAB = 14, JACC = 16, JDMG = 19, JSUN = 20, JFT = 21, JFA = 24, JGLOW = 30 };
#define ENVN 32
#define VXX 72
#define VXY 28
#define VXZ 100
/** Blurred hull density at a body-frame point, 0..1. */
IN float voxel(const u8* V, float x, float y, float z) {
  const int i = (int)(x * 5 + VXX * 0.5f), j = (int)(y * 5 + 8.5f), k = (int)(z * 5 + 50.5f);
  return i < 0 || j < 0 || k < 0 || i >= VXX || j >= VXY || k >= VXZ ? 0 : V[(k * VXY + j) * VXX + i] * (1 / 255.f);
}
X(jetxf)(Ctx* c, int nv, int hide, int shade) {
  const f4 *P = PTR(f4, J_POS), *N = PTR(f4, J_NRM), *CM = PTR(f4, J_CM), *RM = PTR(f4, J_RM); f4 *CP = PTR(f4, J_CP), *WN = PTR(f4, J_WN); float *sx = PTR(float, J_SX), *sy = PTR(float, J_SY), *iz = PTR(float, J_IZ), *B = c->F + F_JBOX; const u8 *prt = PTR(u8, J_PRT), *V = PTR(u8, J_VOX);
  const float foc = c->F[F_JFOC], cx = c->F[F_JCX], cy = c->F[F_JCY], noz = c->F[F_JB + JNOZ], bx = c->F[F_JSUN], by = c->F[F_JSUN + 1], bz = c->F[F_JSUN + 2]; float x0 = 1e9f, y0 = 1e9f, x1 = -1e9f, y1 = -1e9f, zn = 1e9f;
  for (int i = 0; i < nv; i++) {
    const int pt = prt[i]; const f4 q = P[i], n = N[i], *m = CM + pt * 4, *r = RM + pt * 3; float X = q[0], Y = q[1];
    if (q[3] > 0) { const float k = 1 + q[3] * noz, ax = X < 0 ? -0.8f : 0.8f; X = ax + (X - ax) * k; Y = 0.02f + (Y - 0.02f) * k; }
    const f4 v = m[0] * sp(X) + m[1] * sp(Y) + m[2] * sp(q[2]) + m[3]; f4 w = r[0] * sp(n[0]) + r[1] * sp(n[1]) + r[2] * sp(n[2]); float s = 1;
    if (shade && n[0] * bx + n[1] * by + n[2] * bz > -0.05f) { float d = 0; for (int k = 0; k < 13; k++) { const float t = 0.35f + k * 0.34f; d += voxel(V, X + n[0] * 0.42f + bx * t, Y + n[1] * 0.42f + by * t, q[2] + n[2] * 0.42f + bz * t); } s = exp1(d * 1.6f); }
    w[3] = s; CP[i] = v; WN[i] = w;
    const float z = v[2];
    if (z > 0.4f && !((hide >> pt) & 1)) { const float k = foc / z, px = cx + v[0] * k, py = cy - v[1] * k; sx[i] = px; sy[i] = py; iz[i] = 1 / z; x0 = minf(x0, px); x1 = maxf(x1, px); y0 = minf(y0, py); y1 = maxf(y1, py); zn = minf(zn, z); } else iz[i] = 0;
  }
  B[0] = x0; B[1] = y0; B[2] = x1; B[3] = y1; B[4] = zn;
}
/** Nearest surface per sample: 16 bits of depth over 16 bits of triangle number + 1, so one unsigned max does the depth test. */
X(jetfill)(Ctx* c, int hide, int X0, int Y0, int w, int h, int S) {
  const int W = w * S, H = h * S, *range = PTR(int, J_RANGE); u32* ib = PTR(u32, J_IB); const float *sx = PTR(float, J_SX), *sy = PTR(float, J_SY), *iz = PTR(float, J_IZ), zs = c->F[F_JBOX + 4] * 65000.f; const u16* idx = PTR(u16, J_IDX);
#ifdef __wasm_simd128__
  { const v128_t o = wasm_i32x4_splat(0); for (int i = 0; i < W * H; i += 4) wasm_v128_store(ib + i, o); }
#else
  for (int i = 0; i < W * H; i++) ib[i] = 0;
#endif
  for (int pt = 0; pt < 17; pt++) if (!((hide >> pt) & 1)) for (int t = range[pt * 2], e = t + range[pt * 2 + 1]; t < e; t += 3) {
    const int a = idx[t], b = idx[t + 1], d = idx[t + 2]; if (iz[a] == 0 || iz[b] == 0 || iz[d] == 0) continue;
    const float ax = (sx[a] - X0) * S - 0.5f, bx = (sx[b] - X0) * S - 0.5f, cx = (sx[d] - X0) * S - 0.5f; if ((ax < 0 && bx < 0 && cx < 0) || (ax > W && bx > W && cx > W)) continue;
    const float ay = (sy[a] - Y0) * S - 0.5f, by = (sy[b] - Y0) * S - 0.5f, cy = (sy[d] - Y0) * S - 0.5f, ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (ar >= -1e-6f) continue; // screen y points down: front faces are negative
    int y0 = (int)__builtin_ceilf(clampf(minf(ay, minf(by, cy)), 0, H)), y1 = (int)__builtin_floorf(clampf(maxf(ay, maxf(by, cy)), -1, H - 1)); if (y0 > y1) continue;
    const float za = iz[a] * zs, zb1 = iz[b] * zs, zc = iz[d] * zs, ia = 1 / ar, dzx = ((zb1 - za) * (cy - ay) - (zc - za) * (by - ay)) * ia, dzy = ((zc - za) * (bx - ax) - (zb1 - za) * (cx - ax)) * ia; const u32 id = t / 3 + 1;
    const float s0 = by != ay ? (bx - ax) / (by - ay) : 0, s1 = cy != by ? (cx - bx) / (cy - by) : 0, s2 = ay != cy ? (ax - cx) / (ay - cy) : 0;
    for (int y = y0; y <= y1; y++) {
      float l = 1e9f, r = -1e9f;
      if ((ay <= y) != (by <= y)) { const float x = ax + s0 * (y - ay); l = minf(l, x); r = maxf(r, x); }
      if ((by <= y) != (cy <= y)) { const float x = bx + s1 * (y - by); l = minf(l, x); r = maxf(r, x); }
      if ((cy <= y) != (ay <= y)) { const float x = cx + s2 * (y - cy); l = minf(l, x); r = maxf(r, x); }
      int i = (int)__builtin_ceilf(clampf(l, 0, W)), n = (int)__builtin_floorf(clampf(r, -1, W - 1)); float z = za + (i - ax) * dzx + (y - ay) * dzy; u32* I = ib + y * W;
#ifdef __wasm_simd128__
      if (i + 3 <= n) {
        f4 zz = { z, z + dzx, z + 2 * dzx, z + 3 * dzx }; const f4 st = sp(4 * dzx); const v128_t q = wasm_i32x4_splat(id);
        for (; i + 3 <= n; i += 4, zz += st) wasm_v128_store(I + i, wasm_u32x4_max(wasm_v128_load(I + i), wasm_v128_or(wasm_i32x4_shl(wasm_i32x4_trunc_sat_f32x4((v128_t)zz), 16), q)));
        z = zz[0];
      }
#endif
      for (; i <= n; i++, z += dzx) { const u32 v = ((u32)(int)z << 16) | id; if (v > I[i]) I[i] = v; }
    }
  }
}
/** Dual-paraboloid environment lookup. */
IN f4 envat(const f4* E, int n, f4 d) {
  const float k = (0.5f * n) / (1 + absf(d[1])), u = clampf(d[0] * k + n * 0.5f - 0.5f, 0, n - 1.001f), v = clampf(d[2] * k + n * 0.5f - 0.5f, 0, n - 1.001f); const int i = (int)u, j = (int)v; const f4 *q = E + (d[1] >= 0 ? 0 : n * n) + j * n + i, a = q[0] + (q[1] - q[0]) * sp(u - i), b = q[n] + (q[n + 1] - q[n]) * sp(u - i);
  return a + (b - a) * sp(v - j);
}
static const float RO[7] = { 0.4f, 0.34f, 0.07f, 0.34f, 0.7f, 1, 0.4f }, F0[7] = { 0.06f, 0.055f, 0.5f, 0.45f, 0.03f, 0, 0.055f }, AL[7][3] = { { 0.2f, 0.2f, 0.21f }, { 0.045f, 0.047f, 0.052f }, { 0.02f, 0.014f, 0.006f }, { 0.085f, 0.078f, 0.072f }, { 0.012f, 0.012f, 0.013f }, { 0, 0, 0 }, { 0.6f, 0.61f, 0.61f } };
IN float dt3(f4 a, f4 b) { const f4 m = a * b; return m[0] + m[1] + m[2]; }
/** Sky light and broad reflection at every vertex near the slice; both vary slowly enough to interpolate. */
X(jetlight)(Ctx* c, int nv, int a0, int a1) {
  const float *p = c->F, *sx = PTR(float, J_SX), *iz = PTR(float, J_IZ); const f4 *CP = PTR(f4, J_CP), *WN = PTR(f4, J_WN), *N = PTR(f4, J_NRM), *E = PTR(f4, J_ENVB), R = V3(3), U = V3(6), D = V3(9), G = V3(F_JB + JGLOW); f4 *VD = PTR(f4, J_VD), *VS = PTR(f4, J_VS); const u8* mat = PTR(u8, J_MAT);
  for (int i = 0; i < nv; i++) {
    if (iz[i] == 0 || sx[i] < a0 || sx[i] > a1) continue;
    const f4 q = CP[i], n = WN[i]; const float l = 1 / sqrf(dt3(q, q)); const f4 v = (R * sp(q[0]) + U * sp(q[1]) + D * sp(q[2])) * sp(l); const float nv1 = maxf(0.03f, -dt3(n, v)), ao = N[i][3]; const int m = mat[i];
    const float f1 = 1 - nv1, f2 = f1 * f1, fr = F0[m] + (maxf(1 - RO[m], F0[m]) - F0[m]) * f2 * f2 * f1;
    VD[i] = envat(E, 8, n) * sp(ao) + G; VS[i] = envat(E, 8, v + n * sp(2 * nv1)) * sp(fr * (0.25f + 0.75f * ao));
  }
}
typedef struct { int t, mat; f4 n0, n1, n2, d0, d1, d2, s0, s1, s2; float x0, y0, ux, uy, kx, ky, za, zb, zc, ua, ub, uc, wa, wb, wc; } Tri;
typedef struct { const float *sx, *sy, *iz, *uv, *lin, *g; const f4 *WN, *VD, *VS, *E; const u16* idx; const u8 *mats, *tx; int tn, lod; float ab, dmg; f4 L, sun, acc; } JS_;
static __attribute__((noinline)) void trisetup(const JS_* J, Tri* T, int t) {
  T->t = t; const int a = J->idx[t], b = J->idx[t + 1], d = J->idx[t + 2], tn = J->tn; const float x0 = J->sx[a], y0 = J->sy[a], x1 = J->sx[b] - x0, y1 = J->sy[b] - y0, x2 = J->sx[d] - x0, y2 = J->sy[d] - y0, i = 1 / (x1 * y2 - x2 * y1), *uv = J->uv;
  T->x0 = x0; T->y0 = y0; T->ux = y2 * i; T->uy = -x2 * i; T->kx = -y1 * i; T->ky = x1 * i; T->za = J->iz[a]; T->zb = J->iz[b]; T->zc = J->iz[d]; T->mat = J->mats[a]; T->n0 = J->WN[a]; T->n1 = J->WN[b]; T->n2 = J->WN[d]; T->d0 = J->VD[a]; T->d1 = J->VD[b]; T->d2 = J->VD[d]; T->s0 = J->VS[a]; T->s1 = J->VS[b]; T->s2 = J->VS[d];
  T->ua = uv[a * 2] * tn; T->ub = uv[b * 2] * tn; T->uc = uv[d * 2] * tn; T->wa = uv[a * 2 + 1] * tn; T->wb = uv[b * 2 + 1] * tn; T->wc = uv[d * 2 + 1] * tn;
}
/** Perspective barycentrics; `in` keeps them inside the triangle. */
IN f4 bary(const Tri* T, float qx, float qy, int in) {
  const float dx = qx - T->x0, dy = qy - T->y0; float u = dx * T->ux + dy * T->uy, k = dx * T->kx + dy * T->ky; if (in) { u = clampf(u, 0, 1); k = clampf(k, 0, 1 - u); }
  const float a = (1 - u - k) * T->za, b = u * T->zb, d = k * T->zc, i = 1 / (a + b + d); return (f4){ a * i, b * i, d * i, 0 };
}
IN f4 paint(const JS_* J, const Tri* T, f4 w, float* wear, float* zv) {
  f4 A = { AL[T->mat][0], AL[T->mat][1], AL[T->mat][2], 0 }; if (T->mat > 1) return A;
  const int tn = J->tn; const float U = clampf(T->ua * w[0] + T->ub * w[1] + T->uc * w[2] - 0.5f, 0, tn - 2), V = clampf(T->wa * w[0] + T->wb * w[1] + T->wc * w[2] - 0.5f, 0, tn - 2); const int iu = (int)U, iv = (int)V; *zv = V / tn;
  if (T->mat == 0) { const int* q = (const int*)J->tx + iv * tn + iu; const f4 e = blend4(q[0], q[1], q[tn], q[tn + 1], (int)((U - iu) * 256), (int)((V - iv) * 256)); A = (f4){ J->lin[(int)e[0]], J->lin[(int)e[1]], J->lin[(int)e[2]], 0 }; const float ac = 1 - e[3] * (1 / 255.f); if (ac > 0.004f) A += (J->acc - A) * sp(ac); *wear = (e[1] - 96) * 0.0011f; }
  if (J->dmg > 0.02f) { const float fx = U * (1 << J->lod) * 0.013f, fy = V * (1 << J->lod) * 0.011f, a = fx - (int)fx, b = fy - (int)fy, m = (a < 0.5f ? a : 1 - a) * 2 + (b < 0.5f ? b : 1 - b) * 2 - 0.55f; if (m > 0) A *= sp(1 - J->dmg * 0.88f * minf(1, m)); }
  return A;
}
/** Splits the light reaching a point into what the paint tints and what it mirrors. */
IN void light(const JS_* J, const Tri* T, f4 w, f4 v, float wear, float zv, f4* dif, f4* spec) {
  const f4 w0 = sp(w[0]), w1 = sp(w[1]), w2 = sp(w[2]); f4 N = T->n0 * w0 + T->n1 * w1 + T->n2 * w2; const float shd = N[3]; N *= sp(1 / sqrf(dt3(N, N) + 1e-9f)); const int mat = T->mat;
  const float vn = maxf(0.03f, -dt3(N, v)), ndl = dt3(N, J->L); f4 D = T->d0 * w0 + T->d1 * w1 + T->d2 * w2, C;
  if (mat == 2) { const float f1 = 1 - vn, f2 = f1 * f1; C = envat(J->E, ENVN, v + N * sp(2 * vn)) * (f4){ 1.25f, 0.92f, 0.42f, 0 } * sp(0.5f + 0.41f * f2 * f2 * f1); } // the canopy is a gold mirror
  else C = T->s0 * w0 + T->s1 * w1 + T->s2 * w2;
  if (ndl > 0 && shd > 0.02f) {
    const f4 H = J->L - v; const float hl = 1 / sqrf(dt3(H, H)), nh = dt3(N, H) * hl; const f4 S = J->sun * sp(shd); D += S * sp(ndl);
    if (nh > 0.5f) { const float ro = clampf(RO[mat] + wear, 0.06f, 1), f0 = F0[mat], vh = 1 + dt3(v, H) * hl, v2 = vh * vh, r2 = ro * ro, a2 = r2 * r2, dd = nh * nh * (a2 - 1) + 1, k2 = (ro + 1) * (ro + 1) * 0.125f, q = minf(14, (a2 * (f0 + (1 - f0) * v2 * v2 * vh) * 0.25f * ndl) / (dd * dd * (ndl * (1 - k2) + k2) * (vn * (1 - k2) + k2))); C += S * (mat == 2 ? (f4){ 1.2f, 0.95f, 0.55f, 0 } : (f4){ 1, 1, 1, 0 }) * sp(q); }
  }
  if (J->ab > 0.02f) { if (zv > 0.5f && mat <= 1) C += (f4){ 1.6f, 0.7f, 0.3f, 0 } * sp(J->ab * minf(1, (zv - 0.5f) * 8) * 0.14f * (1.2f - absf(N[1]))); if (mat == 3) C += (f4){ 0.5f, 0.14f, 0.03f, 0 } * sp(J->ab); }
  *dif = D; *spec = C;
}
X(jetshade)(Ctx* c, int VW, int VH, int X0, int Y0, int w, int h, int S, int AW, int ax, int ay) {
  const float *p = c->F, *g = p + F_JB, foc = p[F_JFOC], ifo = 1 / foc, zn = p[F_JBOX + 4]; const u32* ib = PTR(u32, J_IB); const u8 *key = PTR(u8, J_KEY), *T8 = PTR(u8, J_TONE); int lod = log2i(maxf(1, 36.571f * zn * ifo * 1.35f)); if (lod > 5) lod = 5;
  const JS_ J = { PTR(float, J_SX), PTR(float, J_SY), PTR(float, J_IZ), PTR(float, J_UV), PTR(float, J_LIN), g, PTR(f4, J_WN), PTR(f4, J_VD), PTR(f4, J_VS), PTR(f4, J_ENV), PTR(u16, J_IDX), PTR(u8, J_MAT), PTR(u8, J_TEX + lod), 1024 >> lod, lod, g[JAB], g[JDMG], V3(LD), V3(LC) * sp(g[JSUN]), V3(F_JB + JACC) };
  const f4 tr = V3(F_JB + JFT), fa = V3(F_JB + JFA), R3 = V3(3), U3 = V3(6), D3 = V3(9); const int W = w * S, B = S == 2 ? 2 : 1; Tri T; T.t = -1;
#define RAY(qx, qy) ({ const float xx = ((qx) - VW * 0.5f) * ifo, yy = (VH * 0.5f - (qy)) * ifo; (D3 + U3 * sp(yy) + R3 * sp(xx)) * sp(1 / sqrf(1 + xx * xx + yy * yy)); })
#define TRI(id) { const int t_ = ((id) & 0xffff) * 3 - 3; if (t_ != T.t) trisetup(&J, &T, t_); }
  for (int y = 0; y < h; y += B) {
    int* o = PTR(int, J_OUT) + (ay + y) * AW + ax;
    for (int x = 0; x < w; x += B) {
      if (B == 2 && x + 1 < w && y + 1 < h) {
        // a 2 x 2 pixel quad on one smooth surface shares its lighting; only the paint is looked up per pixel
        const u32 *q = ib + y * 2 * W + x * 2, a = q[0], *r1 = q + W, *r2 = r1 + W, *r3 = r2 + W; int any = 0, same = a != 0; const int k0 = a ? key[(a & 0xffff) - 1] : -1;
        for (int i = 0; i < 4; i++) { const u32 b0 = q[i], b1 = r1[i], b2 = r2[i], b3 = r3[i]; any |= (b0 | b1 | b2 | b3) != 0; if (same) same = b0 && b1 && b2 && b3 && key[(b0 & 0xffff) - 1] == k0 && key[(b1 & 0xffff) - 1] == k0 && key[(b2 & 0xffff) - 1] == k0 && key[(b3 & 0xffff) - 1] == k0; else if (any) break; }
        if (!any) { o[x] = o[x + 1] = o[x + AW] = o[x + AW + 1] = 0; continue; }
        const int mt = k0 & 7;
        if (same && mt != 2 && mt != 5) {
          TRI(r2[2]); const float qx = X0 + x + 1, qy = Y0 + y + 1; const f4 v = RAY(qx, qy), wm = bary(&T, qx, qy, 1); f4 D, C; float wear = 0, zv = 0; const f4 A0 = paint(&J, &T, wm, &wear, &zv); light(&J, &T, wm, v, wear, zv, &D, &C);
          for (int i = 0; i < 4; i++) { const int dx = i & 1, dy = i >> 1; float u1, u2; const f4 A = mt == 0 ? paint(&J, &T, bary(&T, qx - 0.5f + dx, qy - 0.5f + dy, 0), &u1, &u2) : A0; o[x + dx + dy * AW] = tone(T8, (A * D + C) * tr + fa) | 0xff000000; }
          continue;
        }
      }
      for (int i = 0; i < B * B; i++) {
        const int px = x + (i & 1), py = y + (i >> 1); if (px >= w || py >= h) continue; int id[4], wt[4], n = 0; int* O = o + px + (i >> 1) * AW;
        if (S == 2) {
          const u32* q = ib + py * 2 * W + px * 2; const u32 s[4] = { q[0], q[1], q[W], q[W + 1] };
          for (int k = 0; k < 4; k++) if (s[k]) { const int e = key[(s[k] & 0xffff) - 1]; int m = 0; while (m < n && key[(id[m] & 0xffff) - 1] != e) m++; if (m < n) wt[m]++; else { id[n] = s[k]; wt[n++] = 1; } }
        } else if (ib[py * W + px]) { id[0] = ib[py * W + px]; wt[0] = 1; n = 1; }
        if (!n) { *O = 0; continue; }
        const float qx = X0 + px + 0.5f, qy = Y0 + py + 0.5f; const f4 v = RAY(qx, qy); f4 sum = sp(0); int tot = 0;
        for (int k = 0; k < n; k++) {
          tot += wt[k]; TRI(id[k]); if (T.mat == 5) { sum += (f4){ 1.5f, 0.72f, 0.38f, 0 } * sp((0.03f + J.ab * 5) * wt[k]); continue; }
          float wear = 0, zv = 0; f4 D, C; const f4 b = bary(&T, qx, qy, 1), A = paint(&J, &T, b, &wear, &zv); light(&J, &T, b, v, wear, zv, &D, &C); sum += (A * D + C) * sp(wt[k]);
        }
        *O = tone(T8, sum * sp(1.f / tot) * tr + fa) | ((S == 2 ? mini(255, tot * 64) : 255) << 24);
      }
    }
  }
}
