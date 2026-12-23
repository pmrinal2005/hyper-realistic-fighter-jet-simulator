// Patrol software renderer core. Plain C, no libc, compiled twice to WebAssembly
// (SIMD128 and scalar MVP) by native/build.mjs and embedded in src/game/native.gen.ts.
//
// Workers march the world once per azimuth column into a world-aligned polar
// buffer, front to back, shaded in linear HDR and tone mapped. The page itself
// resamples the newest finished buffer for the current camera, corrected for
// parallax by depth, so motion never waits for shading.
typedef unsigned char u8; typedef signed char i8; typedef unsigned short u16; typedef unsigned int u32;
typedef float f4 __attribute__((vector_size(16)));
typedef float f4_u __attribute__((vector_size(16), aligned(4)));
typedef int i4 __attribute__((vector_size(16)));
typedef int i4_u __attribute__((vector_size(16), aligned(4)));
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
#define I_BLM 31
#define I_BN 32
#define I_BC 33
#define I_WAVES 34
#define I_WISP 35
#define I_MAXC 36
#define I_LGT 37
#define I_BX 39
#define I_TONE 40
#define I_WTAB 41
#define I_BY 42
#define I_BW 43
#define I_LUT 44
#define I_RCL 45
#define I_MXF 46
#define I_GRX 49
#define I_RAWD 47
#define I_LEV 50
#define I_GLV 51
#define I_GRZ 52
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
#define I_GQ 98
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
#define I_BH 122
#define I_FLT 123
#define I_PITCH 122
#define I_W1 124
#define I_W2 125
#define I_WY 126
#define I_LC 127
#define F_VS 124
#define F_US 125
#define F_HMAX 126
#define F_AZ0 127
#define F_C0 128
#define F_HZI 129
#define F_HZF 130
#define F_HZT 131
#define F_DX 132
#define F_DY 133
#define F_DZ 134
#define F_VB 135
#define F_VF 144
#define F_VW 145
#define F_VH 146
#define F_GDX 147
#define F_GDY 148
#define F_GDZ 149
#define F_GUS 150
#define F_GVS 151
#define F_PXS 152
#define F_PYS 153
#define F_MWK 154
#define F_GEX 155
#define F_IVS 156
#define F_GK 157
#define F_LYR 158

// frame parameter block (src/game/env.ts)
enum { LD = 15, LC = 18, AM = 21, AG = 24, CC = 27, FR = 30, FM = 33, FG = 36, EX = 39, TM = 40, NI = 41, WE = 42, WI = 43, CB = 44, CTP = 45, CV = 46, CD = 47, WX = 48, WZ = 49, CI = 50, FL = 52, FP = 53, DP = 57, FARD = 63, NL = 64, LI = 65, EM = 94, OC = 104, SAT = 108, AU = 109, AUT = 110, LVG = 111 };
typedef struct { int I[128]; float F[192]; double D[8]; } Ctx;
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

#ifdef __wasm_simd128__
#include <wasm_simd128.h>
// scalar f32.min has to honour NaN and signed zero, which costs branches; the vector forms are one instruction
IN float minf(float a, float b) { return wasm_f32x4_extract_lane(wasm_f32x4_pmin(wasm_f32x4_splat(b), wasm_f32x4_splat(a)), 0); }
IN float maxf(float a, float b) { return wasm_f32x4_extract_lane(wasm_f32x4_pmax(wasm_f32x4_splat(b), wasm_f32x4_splat(a)), 0); }
#else
IN float minf(float a, float b) { return a < b ? a : b; }
IN float maxf(float a, float b) { return a > b ? a : b; }
#endif
#ifndef __wasm_bulk_memory__
void* memset(void* d, int v, unsigned long n) { u8* p = (u8*)d; for (unsigned long i = 0; i < n; i++) p[i] = (u8)v; return d; }
#endif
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
/** Sine for 0 .. 8 rad, 1e-4. */
IN float sinf1(float x) { while (x > 3.14159265f) x -= 6.28318531f; const float y = x * (1.27323954f - 0.405284735f * absf(x)); return 0.225f * (y * absf(y) - y) + y; }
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

/** Display value through the filmic curve in 8.8 fixed point; `dz` 0..255 dithers the last bit away. */
IN int tone(const u16* T, f4 v, int dz) {
  i4 b = ((i4)min4(max4(v, sp(0.000244141f)), sp(15.99f)) >> 15) - (115 << 8);
  return ((T[b[0]] + dz) >> 8) | ((T[b[1]] + dz) & 0xff00) | (((T[b[2]] + dz) & 0xff00) << 8);
}
static const u8 DZT[64] = { 0, 128, 32, 160, 8, 136, 40, 168, 192, 64, 224, 96, 200, 72, 232, 104, 48, 176, 16, 144, 56, 184, 24, 152, 240, 112, 208, 80, 248, 120, 216, 88, 12, 140, 44, 172, 4, 132, 36, 164, 204, 76, 236, 108, 196, 68, 228, 100, 60, 188, 28, 156, 52, 180, 20, 148, 252, 124, 220, 92, 244, 116, 212, 84 };
IN f4 grade(f4 v, float k) { const float l = v[0] * 0.24f + v[1] * 0.64f + v[2] * 0.12f; const f4 r = sp(l) + (v - sp(l)) * sp(k); return max4(r, sp(0)); }
/** Bilinear lookup in a 256 x 256 four-float world map. */
IN f4 map256(const f4* M4, float x, float z) {
  const float u = x * (1 / 192.f) + 1023.5f, v = z * (1 / 192.f) + 1023.5f; const int i = (int)u, j = (int)v, y0 = (j & 255) << 8, y1 = ((j + 1) & 255) << 8, x0 = i & 255, x1 = (i + 1) & 255; const f4 fu = sp(u - i), a = M4[y0 | x0] + (M4[y0 | x1] - M4[y0 | x0]) * fu, b = M4[y1 | x0] + (M4[y1 | x1] - M4[y1 | x0]) * fu;
  return a + (b - a) * sp(v - j);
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

// ── height march: distance, surface gradient, mip level and water flag per row; returns first sky row ──
// The ray visits every grid line of the height map that it crosses, so its samples include every crest and no
// spire can fall between two of them. Cells whose highest point stays under the horizon found so far are crossed
// in one step, which pays for the exactness.
static int march(Ctx* c, float sA, float cA, int r0, int r1) {
  const float *slope = PTR(float, I_SLOPE), *maxC = PTR(float, I_MAXC); const u8 *lev = PTR(u8, I_LEV), *glv = PTR(u8, I_GLV); const u16* mxf = PTR(u16, I_MXF);
  float *dep = PTR(float, I_DEP), *eFr = PTR(float, I_EFR), *GX = PTR(float, I_GRX), *GZ = PTR(float, I_GRZ); u8* flag = PTR(u8, I_FLAG); int* eRow = PTR(int, I_EROW);
  const float hMax = c->F[F_HMAX], CX = c->F[0], CY = c->F[1], CZ = c->F[2], far = c->F[FARD], vS = c->F[F_VS], iT = 1 / TEXEL, cu = c->D[0], cv = c->D[1]; const float gk = c->F[F_GK]; const u16* mxc = mxf + 512 * 512 * 2;
  int r = r0; float sC = slope[r0], d = 2.5f;
#define MAXAT(d) maxC[((int)((CZ - cA * (d)) * (1 / 384.f) + 1024.f) & 127) * 128 + ((int)((CX + sA * (d)) * (1 / 384.f) + 1024.f) & 127)]
  for (int g = 0; g < 130; g++) { if (CY + sC * d <= MAXAT(d)) break; d += 384.f; if (d > far) break; }
  if (d > 380) d -= 384.f;
  // distance between grid lines along the ray, and the same for the cells of the max map
  const float aS = absf(sA) < 1e-5f ? 1e-5f : absf(sA), aC = absf(cA) < 1e-5f ? 1e-5f : absf(cA), jS = TEXEL / aS, jC = TEXEL / aC; const int pS = sA > 0, pC = cA < 0; const float bX = pS ? 0.004f : -0.004f, bZ = pC ? 0.004f : -0.004f;
  int lvl = -1, gv = 0, lv = 0, sh = 11, mk = 2047, val = 0, vis = 0, nE = 0, wP = 0, cell = -1, block = -1, smooth = 0; float dN = 0, exitD = 0, tX = 0, tZ = 0, dX = jS, dZ = jC, k0 = 1;
  const u16* hL = 0; float isc = 1, off = 0, sP = 0, iP = 0; const i8* WN = PTR(i8, I_WISP); const float bx = CX * (1 / 3.4f) + 65536, bz = CZ * (1 / 3.4f) + 65536, bA = sA * (1 / 3.4f), bC = cA * (1 / 3.4f);
#define EDGE() { vis = 0; if (nE < 128) { float v = sP > 1 ? 2 - 1 / sP : sP < -1 ? -2 - 1 / sP : sP; eRow[nE] = r - 1; eFr[nE++] = (v + 2) * vS - (r - 1); } }
  for (int guard = 0; d < 46000.f && guard < 6000; guard++) {
    int sync = 0;
    if (d >= dN) { const int i = mini(1023, (int)(sqrf(d) * 4.6f)); lv = lev[i]; gv = glv[i]; dN = d * 1.06f + 4; }
    const float st = d < 440 ? 2.4f : d * gk;
    const float px = cu + sA * (d * iT), pz = cv - cA * (d * iT); const int cx = (int)px >> 2, cz = (int)pz >> 2, id = ((cz & 511) << 9) | (cx & 511); const float cK = d * d * CURV;
    if (id != cell) {
      const float base = CY + cK; const int big = ((cz >> 2 & 127) << 7) | (cx >> 2 & 127); int out = 0; float e = 0, top = 0;
      // the 384 m block first, then the 96 m cell: nothing in it reaches the horizon, so nothing in it can be seen
      if (big != block || vis) {
        const float bx1 = (float)((cx >> 2) << 4), bz1 = (float)((cz >> 2) << 4); block = big; e = d + minf(pS ? (bx1 + 16 - px) * jS : (px - bx1) * jS, pC ? (bz1 + 16 - pz) * jC : (pz - bz1) * jC) + 0.02f + d * 3e-6f; out = mxc[big] * HS - HO < base + sC * (sC < 0 ? e : d);
      }
      if (!out) { e = d + minf((pS ? (cx + 1) * 4 - px : px - cx * 4) * jS, (pC ? (cz + 1) * 4 - pz : pz - cz * 4) * jC) + 0.02f + d * 3e-6f; top = mxf[id * 2] * HS - HO; out = top < base + sC * (sC < 0 ? e : d); }
      if (out) {
        if (vis) EDGE();
        if (sC > 0 && hMax - base < sC * d) break;
        d = e; val = 0; cell = -1; tX = tZ = 0; continue;
      }
      cell = id; exitD = e; const float dev = mxf[id * 2 + 1] * HS; smooth = dev < d * 0.0016f || top <= 0.03f ? 2 : dev < d * 0.0045f; sync = 1; // a cell that is nearly a plane needs no more than its two ends
      // full height resolution where the ground is steep, half of it where it only rolls
      const int want = d > 3000.f && dev < d * 0.01f ? gv + 1 : gv; if (want != lvl) { lvl = want; hL = PTR(u16, I_HM + lvl); sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1.f / (1 << lvl); off = ((1 << lvl) - 1) * 0.5f; dX = jS * (1 << lvl); dZ = jC * (1 << lvl); k0 = isc; }
    }
    // samples sit on grid lines: take the cell just crossed, not the one the rounding happens to favour
    const float su = (px - off) * isc, sv = (pz - off) * isc; const int ix = (int)(su - bX), iy = (int)(sv - bZ); const float fx = su - ix, fy = sv - iy;
    if (!smooth) {
    if (sync || d + 0.01f >= tX) { tX = d + (pS ? 1 - fx : fx) * dX; if (tX < d + 0.4f) tX += dX; }
    if (sync || d + 0.01f >= tZ) { tZ = d + (pC ? 1 - fy : fy) * dZ; if (tZ < d + 0.4f) tZ += dZ; }
    }
    const int x0 = ix & mk, x1 = (ix + 1) & mk, y0 = iy & mk, y1 = (iy + 1) & mk, ra = ((y0 & -4) << sh) | ((y0 & 3) << 3), rb = ((y1 & -4) << sh) | ((y1 & 3) << 3), ca = ((x0 & -8) << 2) | (x0 & 7), cc = ((x1 & -8) << 2) | (x1 & 7);
    const float h0 = hL[ra | ca], h1 = hL[rb | ca], h2 = hL[ra | cc], h3 = hL[rb | cc], t0 = h0 + (h2 - h0) * fx, t1 = h1 + (h3 - h1) * fx;
    float y = (t0 + (t1 - t0) * fy) * HS - HO; const int wat = y < 0; if (wat) y = 0;
    else if (d < 760) { const float q = minf(absf(h2 - h0) + absf(h1 - h0), 420) - 26; if (q > 0) y += (WN[(((int)(bz - bC * d) & 255) << 8) | ((int)(bx + bA * d) & 255)] + 0.4f * WN[(((int)((bz - bC * d) * 3.1f) & 255) << 8) | ((int)((bx + bA * d) * 3.1f) & 255)]) * q * minf(1, (760 - d) * 0.0022f) * 4.4e-5f; }
    const float iD = 1 / d, s = (y - CY - cK) * iD;
    if (s < sC) {
      if (vis) EDGE();
      if (sC > 0 && (hMax - CY - cK) * iD < sC) break;
    } else {
      const u8 fg = (lv << 1) | (wat || wP); const float gx = ((h2 - h0) + (h3 - h1 - h2 + h0) * fy) * k0, gz = (t1 - t0) * k0;
      if (!val) do { dep[r] = d; flag[r] = fg; GX[r] = gx; GZ[r] = gz; r++; } while (r <= r1 && slope[r] <= s);
      else { const float q = (iD - iP) / (s - sP), b = iP - sP * q; do { dep[r] = 1 / (b + slope[r] * q); flag[r] = fg; GX[r] = gx; GZ[r] = gz; r++; } while (r <= r1 && slope[r] <= s); }
      if (r > r1) { c->I[I_ROWT] = nE; return r; }
      sC = slope[r]; vis = 1;
    }
    sP = s; iP = iD; wP = wat; val = 1;
    d = smooth == 2 ? maxf(exitD, d + st) : smooth ? minf(maxf(exitD, d + 0.5f), d + maxf(st, 46)) : minf(minf(tX, tZ), d + st);
  }
  if (vis) EDGE();
  c->I[I_ROWT] = nE;
  return r;
}

/** Relief on ground of any steepness: seen from above on flat land, from the side on walls, blended in between so no projection ever stretches or flips. */
IN float relief3(const u8* T, u32 u, u32 v, u32 q, int l, float cl, float wx) {
  float o = 0; if (cl < 1) o = relief(T, u, v, l) * (1 - cl);
  if (cl > 0) { float w = 0; if (wx > 0) w = relief(T, v, q, l) * wx; if (wx < 1) w += relief(T, u + 0x5a00000, q, l) * (1 - wx); o += w * cl; }
  return o;
}

/** Distance as one byte, 16 steps per doubling, larger = nearer; 0 is the sky. It rides in the alpha of every polar texel. */
IN int dcode(float d) { union { float f; int i; } u; u.f = d; const int k = 255 - ((u.i >> 19) - (128 << 4)); return k < 1 ? 1 : k > 255 ? 255 : k; }
IN float dcodeinv(int k) { union { int i; float f; } u; if (!k) return 0; u.i = ((255 - k + (128 << 4)) << 19) + (1 << 18); return 1 / u.f; }

typedef struct { f4 a; float dl, mv, jit; int mi; } Wall;
/** Rock too steep for the ground plan. Everything is read in the wall's own plane, at the size a pixel really has there. */
typedef struct { float y, d, wob, bed, fis; } Slow;
static __attribute__((noinline)) Wall cliff(Ctx* c, Slow* k, u32 tu, u32 tv, float y, float d, float D, float dd, float gx, float gz, float cl, int lvl, float jit) {
  const u8 *dR = PTR(u8, I_DET), *dC = PTR(u8, I_DET + 1), *mL = PTR(u8, I_MT + lvl); const int sh = LOGN - lvl, mk = (1 << sh) - 1; const u32 au = atLevel(tu, lvl), av = atLevel(tv, lvl), ru = tu * 5, rv = tv * 5, q = (u32)(int)(y * 98000.f);
  const float ax = absf(gx), az = absf(gz), side = clampf((ax - az) / (ax + az) * 1.5f + 0.5f, 0, 1); const int foot = log2i(d * c->F[F_IVS] * (7.2f / TEXEL)); (void)dd;
  // large relief bends the stretched ground plan into blotches; the same relief tilts the bedding planes
  // these change over tens of metres, so neighbouring rows share them
  if (absf(y - k->y) + absf(d - k->d) > 1.3f + d * 0.0006f) {
    k->y = y; k->d = d; k->wob = k->bed = k->fis = 0;
    if (D < 16000) { k->wob = relief3(dR, ru >> 2, rv >> 2, q >> 2, foot - 2, 1, side); k->bed = relief(dC, (ru + rv) >> 4, (u32)((int)q + (int)(k->wob * 5200.f)) >> 1, foot - 1); }
    if (D < 6000) { const float t = 1 - minf(absf(relief(dR, side > 0.5f ? rv : ru, q >> 3, foot)) * 0.075f, 1); k->fis = t * t * minf(1, (6000 - D) * 5e-4f); }
  }
  const float wob = k->wob, bed = k->bed, fis = k->fis;
  const int wo = (int)((wob + bed * 0.5f) * cl * 2100.f) >> lvl, off = (int)(jit * 2600.f) + wo; f4 a = texA(PTR(int, I_AL + lvl), sh, mk, au + wo, av - wo); float dl = 1, mv = 0; jit = 0;
  const int mi = TU8(((au + off) >> 19) & mk, ((av - off) >> 19) & mk, sh); const u8 *P2 = mL[mi] >= 165 && cl < 0.5f ? dC : dR;
  if (D < 24000) {
    if (D < 11000) { const float f = 1 - D * (1 / 11000.f); jit = relief3(dR, ru, rv, q, foot, cl, side); dl += jit * f * (0.0124f + 0.0043f * cl); mv = wob * 0.0078f * f; }
    if (D < 3600) dl += relief3(P2, ru << 2, rv << 2, q << 2, foot + 2, cl, side) * (1 - D * 0.000277f) * (0.0136f + cl * 0.0085f);
    else if (D > 5000) dl += wob * (D < 11000 ? (D - 5000) * 1.667e-4f : (24000 - D) * 7.7e-5f) * 0.0106f;
    if (D < 1300) dl += relief3(P2, ru * 15, rv * 15, q * 15, foot + 4, cl, side) * (1 - D * (1 / 1300.f)) * (0.0112f + cl * 0.005f);
    if (D < 16000) {
      // ledges, joints, and growth that only holds on where the wall offers a ledge
      const float f = cl * minf(1, (16000 - D) * 2e-4f), gr = a[1] - maxf(a[0], a[2]), led = minf(absf(bed + 6) * 0.06f, 1);
      dl *= 1 - f * (fis * 0.5f + (1 - led) * 0.24f); dl += f * bed * 0.0022f;
      if (gr > 3) { const float moss = clampf(0.08f + wob * 0.03f + bed * 0.022f + (dl - 1) * 0.9f, 0, 1), t = (1 - moss) * f * minf(1, gr * 0.05f); const f4 rk = { a[1] * 1.13f + 14, a[1] * 1.04f + 9, a[1] * 0.94f + 4, a[3] }; a += (rk - a) * sp(t); }
      a *= (f4){ 1 + bed * f * 0.0014f, 1 + bed * f * 0.0009f, 1 + bed * f * 0.0004f, 1 };
    }
    if (dl < 0.55f) dl = 0.55f / (1 + (0.55f - dl) * 1.7f);
  }
  return (Wall){ a, dl, mv, jit, mi };
}

// ── land shading; returns how many rows are at least partly water ──
static int land(Ctx* c, float sA, float cA, int r0, int rT, f4 haze, int* mirrors) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *secr = PTR(float, I_SECR), *GX = PTR(float, I_GRX), *GZ = PTR(float, I_GRZ); const u8* flag = PTR(u8, I_FLAG);
  f4 *col = PTR(f4, I_COL), *SK = PTR(f4, I_SK), *fog = PTR(f4, I_FOG); const u8 *dR = PTR(u8, I_DET), *dC = PTR(u8, I_DET + 1), *dS = PTR(u8, I_DET + 2);
  float *wF = PTR(float, I_WF), *wS = PTR(float, I_WS), *wH = PTR(float, I_WH), *wW = PTR(float, I_WW), *wY = PTR(float, I_WY); int* wI = PTR(int, I_WI);
  const float CX = p[0], CY = p[1], CZ = p[2], iT = 1 / TEXEL, wet = p[WE], wk = 1 - 0.3f * wet, night = p[NI], iUS = 1 / p[F_US], iVS = 1 / p[F_VS], iCS = 1.f / c->I[I_CS], Lx = p[LD], Ly = p[LD + 1], Lz = p[LD + 2]; const double cu = c->D[0], cv = c->D[1];
  const f4 sun = V3(LC) * sp(wk), amb = V3(AM) * sp(wk);
  const float emK = night > 0.03f ? night * 2.8f : 0, lavaK = (0.5f + night) * 3.2f, f0 = p[FARD] * 0.72f, f1 = 1 / (p[FARD] * 0.27f); const int emOn = p[EM] > 0, rl0 = c->I[I_RL0], lit = p[NL] > 0;
  Slow slow = { -1e9f, 0, 0, 0, 0 }; int lvl = -1, sh = 11, mk = 2047, nW = 0, mir = 0; const u16* hL = 0; const int* aL = 0; const u8 *eL = 0, *mL = 0; float isc = 1, nextD = 0, lastY = -1e9f, jit = 0; f4 fg4 = sp(0), L4 = sp(0), K4 = amb;
  for (int r = r0; r < rT; r++) {
    const float d = dep[r], dd = r + 1 < rT ? absf(dep[r + 1] - d) : d * 0.02f, ft = maxf(d * iVS, minf(dd, d * 0.05f) * 0.4f); const int fg = flag[r], lv = (fg & 1) || GX[r] * GX[r] + GZ[r] * GZ[r] < 81000.f ? (fg >> 1) & 7 : ft < 20.f ? 0 : mini(6, log2i(ft * 0.0531f));
    if (lv != lvl) { lvl = lv; hL = PTR(u16, I_HM + lvl); aL = PTR(int, I_AL + lvl); eL = PTR(u8, I_EM + lvl); mL = PTR(u8, I_MT + lvl); sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1.f / (1 << lvl); }
    const float dT = d * iT; const u32 tu = fix(cu + sA * dT), tv = fix(cv - cA * dT), au = atLevel(tu, lvl), av = atLevel(tv, lvl);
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
    const float g2 = (GX[r] * GX[r] + GZ[r] * GZ[r]) * (HS * HS / (TEXEL * TEXEL)), D = d * secr[r]; float dl = 1, mv = 0, still = 0; int mi, mt; f4 a;
    if (g2 > 0.55f) {
      const Wall w = cliff(c, &slow, tu, tv, y, d, D, dd, GX[r], GZ[r], minf(1, (g2 - 0.55f) * 0.62f), lvl, jit); a = w.a; dl = w.dl; mv = w.mv; jit = w.jit; mi = w.mi; mt = mL[mi];
    } else {
      // material is read a little off to the side, by the last relief value, so forest edges come out ragged instead of square
      a = texA(aL, sh, mk, au, av); const int off = (int)(jit * 2600.f); mi = TU8(((au + off) >> 19) & mk, ((av - off) >> 19) & mk, sh); mt = mL[mi]; still = mt > 215 ? minf(1, (mt - 215) * (1 / 34.f)) : 0;
      if (still > 0) jit = 0;
      else if (D < 24000) {
        // relief octaves at 19, 4.8, 1.2 and 0.3 m
        const int foot = log2i(maxf(d * iUS, minf(dd, d * 0.05f) * 0.5f) * iT * 7.2f); const u32 ru = tu * 5, rv = tv * 5; const u8 *P1 = mt < 58 ? dS : dR, *P2 = mt < 58 ? dS : mt < 165 ? dR : dC;
        if (D < 9000) { jit = relief(P1, ru, rv, foot); dl += jit * (1 - D * 1.1111e-4f) * 0.0124f; mv = relief(P1, ru >> 3, rv >> 3, foot - 3) * (0.0078f * (1 - D * 1.1111e-4f)); } else jit = 0;
        if (D < 3600) dl += relief(P2, ru << 2, rv << 2, foot + 2) * (1 - D * 0.000277f) * 0.0136f;
        else if (D > 5000) dl += relief(P1, ru >> 2, rv >> 2, foot - 2) * (D < 9000 ? (D - 5000) * 2.5e-4f : (24000 - D) * 6.66e-5f) * 0.0106f;
        if (D < 700) dl += relief(P2, ru * 15, rv * 15, foot + 4) * (1 - D * 0.001428f) * 0.0112f;
        if (dl < 0.45f) dl = 0.45f / (1 + (0.45f - dl) * 2);
      }
    }
    // sunlit ground lights the slopes that face away from the sun, warmly; the same relief carves both kinds of light
    const float sl = a[3] * (1 / SUNK), bo = maxf(0, 1 - sl) * 0.14f; const f4 warm = { 1.12f, 0.94f, 0.72f, 0 }, hue = { 1 + mv * 0.15f, 1 + mv * 0.045f, 1 - mv * 0.13f, 0 };
    f4 C = a * a * hue * sp(1 / 65025.f) * (L4 * sp(sl * dl) + (K4 + L4 * warm * sp(bo)) * sp(0.18f + 0.82f * dl));
    if (emOn) {
      const float e = eL[mi] * 0.00392157f;
      if (e > 0) C += mt > 80 && !(still > 0) ? (f4){ e * 1.15f, e * e * 0.42f, e * e * e * 0.1f, 0 } * sp(lavaK) : (f4){ e, e * 0.62f, e * 0.27f, 0 } * sp(emK);
    }
    const f4 T = expn(fg4 * sp(d)); const float s = slope[r], ic = 1 / secr[r];
    if (still > 0) {
      // a tarn or a film of brine over salt: a Fresnel mirror at its own altitude, with a tight sun track
      const float vx = sA * ic, vy = s * ic, vz = -cA * ic, x = 1 + vy, x2 = x * x, Fr = still * minf(0.97f, 0.024f + 0.94f * x2 * x2 * x + a[1] * a[1] * 5.6e-6f), hx = Lx - vx, hy = Ly - vy, hz = Lz - vz, ih = 1 / hy, ex = hx * ih, ez = hz * ih, qe = (ex * ex + ez * ez) * 330.f;
      C *= sp(1 - Fr); wF[r] = Fr * T[1]; wS[r] = maxf(0.003f, -s); wY[r] = y; mir = 1;
      if (qe < 8 && hy > 0) { const float hq = hx * hx + hy * hy + hz * hz, hv = 1 - (Lx * hx + Ly * hy + Lz * hz) / sqrf(hq), h2 = hv * hv; C += L4 * sp(still * minf(16, (0.022f + 0.98f * h2 * h2 * hv) * exp1(qe) * 82.f / maxf(0.09f, -vy))); }
    } else if (wet > 0.05f) { const float x = 1 + s * ic, x2 = x * x; wF[r] = wet * 0.36f * (0.05f + x2 * x2 * x) * T[1]; wS[r] = maxf(0.01f, -s); wY[r] = 0; }
    C = C * T + haze * (sp(1) - T);
    if (d > f0) { float t = minf(1, (d - f0) * f1); t = t * t * (3 - 2 * t); const float o = r * iCS; const int i = (int)o; const f4 q = SK[i - rl0] + (SK[i - rl0 + 1] - SK[i - rl0]) * sp(o - i); C += (q - C) * sp(t); wF[r] *= 1 - t; }
    col[r] = C;
  }
  *mirrors = mir;
  return nW;
}

IN int wave(const int* W, float x, float y) {
  const int m = (int)x, n = (int)y, a = (int)((x - m) * 256), b = (int)((y - n) * 256), o = (n & 255) << 8, w = ((n + 1) & 255) << 8, g = m & 255, h = (m + 1) & 255;
  return (((W[o | g] * (256 - a) + W[o | h] * a) >> 8 & M) * (256 - b) + ((W[w | g] * (256 - a) + W[w | h] * a) >> 8 & M) * b) >> 8;
}
/** Beer-Lambert water with wave slopes, Fresnel, foam and sun glitter, blended over the shore by coverage. Its optics come from the biome table, baked into two small world maps. */
static void water(Ctx* c, float sA, float cA, int nW, f4 haze) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *cosr = PTR(float, I_COSR); const u8* flag = PTR(u8, I_FLAG); const int *W = PTR(int, I_WAVES), *wI = PTR(int, I_WI);
  f4 *col = PTR(f4, I_COL), *SK = PTR(f4, I_SK); const float *wH = PTR(float, I_WH), *wW = PTR(float, I_WW); float *wF = PTR(float, I_WF), *wS = PTR(float, I_WS), *wY = PTR(float, I_WY);
  const float CX = p[0], CZ = p[2], iT = 1 / TEXEL, Lx = p[LD], Ly = p[LD + 1], Lz = p[LD + 2], up = maxf(0.05f, Ly), wind = p[WI], tm = p[TM], f0 = p[FARD] * 0.72f, f1 = 1 / (p[FARD] * 0.27f), iCS = 1.f / c->I[I_CS], night = p[NI]; const double cu = c->D[0], cv = c->D[1];
  const f4 sun = V3(LC), amb = V3(AM), fog = PTR(f4, I_FOG)[0], *W1 = PTR(f4, I_W1), *W2 = PTR(f4, I_W2); const int rl0 = c->I[I_RL0], lit = p[NL] > 0; f4 L4 = sp(0), K4 = amb, deep = sp(0), ab = sp(0); float nextD = 0, calm = 0, bio = 0;
  for (int i = 0; i < nW; i++) {
    const int r = wI[i], lvl = (flag[r] >> 1) & 7, sh = LOGN - lvl, mk = (1 << sh) - 1; const float d = dep[r], dp = wH[i], wx = CX + sA * d, wz = CZ - cA * d;
    if (d > nextD) {
      nextD = d * 1.04f + 12; L4 = sun * sp(shadow(c, wx, 0, wz)); if (lit) { K4 = glow(p, wx, 0, wz, amb); if (nextD > d + 50) nextD = d + 50; }
      const f4 o1 = map256(W1, wx, wz), o2 = map256(W2, wx, wz); deep = o1; deep[3] = 0; ab = (f4){ 0.3f, 0.052f, 0.034f, 0 } * sp(o1[3]); calm = o2[0]; bio = o2[1] * night;
    }
    const float dT = d * iT; const u32 au = atLevel(fix(cu + sA * dT), lvl), av = atLevel(fix(cv - cA * dT), lvl);
    const f4 a = texA(PTR(int, I_AL + lvl), sh, mk, au, av); const int mt = PTR(u8, I_MT + lvl)[TU8((au >> 19) & mk, (av >> 19) & mk, sh)];
    f4 C = a * a * sp(1 / 65025.f);
    const float c1 = cosr[r], vx = sA * c1, vy = slope[r] * c1, vz = -cA * c1, a1 = 1 / (1 + d * d * 4e-6f), a2 = 1 / (1 + d * d * 2.8e-8f);
    const int n1 = wave(W, wx * 0.62f + tm * 2.3f + 65536, wz * 0.62f + tm * 1.2f + 65536), n2 = wave(W, wx * 0.083f - tm * 0.62f + 65536, wz * 0.083f + tm * 0.5f + 65536);
    const float ice = mt > 90 ? minf(1, (mt - 90) * (1 / 90.f)) : 0, wa = (1 - ice * 0.96f) * (1 - calm * 0.82f) * (0.4f + wind * 0.75f) * 0.0014f;
    float nx = (((n1 >> 16) & 255) - 128) * wa * a1 + (((n2 >> 16) & 255) - 128) * wa * 0.8f * a2, nz = ((n1 & 255) - 128) * wa * a1 + ((n2 & 255) - 128) * wa * 0.8f * a2;
    if (d < 900) { const int n3 = wave(W, wx * 2.7f - tm * 3 + 262144, wz * 2.7f + tm * 4 + 262144); const float k = wa * 0.55f * (1 - d * (1 / 900.f)); nx += (((n3 >> 16) & 255) - 128) * k; nz += ((n3 & 255) - 128) * k; }
    const float ci = maxf(0.012f, -(vy + vx * nx + vz * nz)), x = 1 - ci, x2 = x * x, F = (0.02f + 0.86f * x2 * x2 * x) * (1 - ice * 0.55f);
    // light crosses the water twice; the slanted view path is bent towards the vertical
    const f4 A = expn(ab * sp(dp * (1 + 0.35f * (1 - ci))));
    C = (C * A + deep * (sp(1) - A)) * sp(1 - ice) + C * sp(ice);
    float foam = 0;
    if (dp < 3.2f && ice < 0.5f) { const float e = 1 - dp / 3.2f, ph = dp * 0.8276f - tm * 0.2069f + (nx + nz) * 6.4f, w = ph - (int)(ph < 0 ? ph - 1 : ph), t = w < 0.5f ? w * 4 - 1 : 3 - w * 4; foam = e * e * (0.55f + 0.45f * t * (1.5f - 0.5f * t * t)) * (1 - 0.7f * calm); }
    const float crest = ((nx + nz) / wa) * 0.0078f, cap = crest - (1.32f - wind * 0.62f) - calm * 0.5f;
    if (cap > 0 && ice < 0.5f) foam += cap * 1.6f * wind;
    if (foam > 0) C += ((f4){ 0.78f, 0.8f, 0.8f, 0 } - C) * sp(minf(foam, 0.85f));
    C = C * (L4 * sp(up) + K4) * sp(1 - F);
    if (bio > 0.01f) { // living light: surf lines, wave crests and shallows
      const float v = maxf(0, crest * 1.5f - 0.35f), g = bio * (minf(foam, 1) * 1.5f + v * v * 0.5f * a2 + 0.2f / (1 + dp * 0.22f)); C += (f4){ 0.02f, 0.62f, 0.78f, 0 } * sp(g);
    }
    // Cox-Munk style sun and moon glitter
    const float hx = Lx - vx, hy = Ly - vy, hz = Lz - vz, ih = 1 / hy, ex = hx * ih - nx, ez = hz * ih - nz, s2 = (0.0042f + 0.02f * wind * (1.25f - a2 * 0.5f - a1 * 0.5f)) * (1 - 0.6f * calm) + ice * 0.004f, qe = (ex * ex + ez * ez) / s2;
    if (qe < 8 && hy > 0) { const float hq = hx * hx + hy * hy + hz * hz, hn = (hy * hy) / hq, hv = 1 - (Lx * hx + Ly * hy + Lz * hz) / sqrf(hq), h2 = hv * hv; C += L4 * sp(minf(26, ((0.022f + 0.98f * h2 * h2 * hv) * exp1(qe)) / (s2 * 4 * maxf(0.09f, -vy) * hn * hn))); }
    const f4 T = expn(fog * sp(d)); float ff = 0;
    C = C * T + haze * (sp(1) - T);
    if (d > f0) { ff = minf(1, (d - f0) * f1); ff = ff * ff * (3 - 2 * ff); const float o = r * iCS; const int q = (int)o; const f4 s = SK[q - rl0] + (SK[q - rl0 + 1] - SK[q - rl0]) * sp(o - q); C += (s - C) * sp(ff); }
    const float w = wW[i];
    col[r] = w < 0.996f ? col[r] + (C - col[r]) * sp(w) : C;
    wF[r] = F * T[1] * (1 - ff) * w; wY[r] = 0;
    const float ry = vy + 2 * ci, rh = c1 + 2 * ci * (nx * sA - nz * cA);
    wS[r] = ry / maxf(0.05f, rh);
  }
}

/** Mirror lookups in the finished column, falling back to sky and to clouds seen from the surface. */
static void reflect(Ctx* c, int r0, int rT, float turn, int ai, float da) {
  const float *p = c->F, *wF = PTR(float, I_WF), *wS = PTR(float, I_WS), *wY = PTR(float, I_WY), *dep = PTR(float, I_DEP), *RE = PTR(float, I_RE); f4* col = PTR(f4, I_COL); const f4 *LUT = PTR(f4, I_LUT), *RCL = PTR(f4, I_RCL);
  const float vS = p[F_VS], CY = p[1], a0 = turn * 128; const int j0 = (int)a0; const f4 ex = V3(FG) * sp(p[EX]), fj = sp(a0 - j0), d4 = sp(da), *A = RCL + (j0 & 127) * RN, *B = RCL + ((j0 + 1) & 127) * RN; f4 refl[33];
  for (int i = 0; i < 32; i++) {
    const float e = RE[i]; const int ie = mini(SE - 2, (int)e); const f4 fe = sp(e - ie), *L = LUT + ie * SA + ai, s = L[0] + (L[1] - L[0]) * d4, t = L[SA] + (L[SA + 1] - L[SA]) * d4;
    const float u = i * (1 / 31.f) * (RN - 1); const int k = mini(RN - 2, (int)u); const f4 f = sp(u - k), a = A[k] + (A[k + 1] - A[k]) * f, b = B[k] + (B[k + 1] - B[k]) * f, q = a + (b - a) * fj;
    refl[i] = grade((s + (t - s) * fe) * ex, p[SAT]) * sp(q[3]) + q;
  }
  refl[32] = refl[31];
  for (int q = r0; q < rT; q++) {
    const float F = wF[q]; if (F < 0.004f) continue;
    const float s = maxf(0.0008f, wS[q]), v = s > 1 ? 2 - 1 / s : s; const int m = (int)((v + 2) * vS);
    if (m < rT) {
      const float s2 = s - (2 * (CY - wY[q])) / dep[m]; const int m2 = s2 > -0.9f ? (int)((s2 + 2) * vS) : -1;
      if (m2 > q && m2 < rT) { col[q] += col[dep[m2] > dep[q] ? m2 : m] * sp(F); continue; }
    }
    const float t = sqrf(v * 0.5f) * 31; const int i = mini(31, (int)t);
    col[q] += (refl[i] + (refl[i + 1] - refl[i]) * sp(t - i)) * sp(F);
  }
}

/**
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
/** Sky, eroded cloud, bloom, tone map and ridge anti-aliasing for one column. */
static void compose(Ctx* c, float sA, float cA, int r0, int r1, int rT, int* pol, int n) {
  const float *p = c->F, *dep = PTR(float, I_DEP), *slope = PTR(float, I_SLOPE), *CZ = PTR(float, I_CZ); const f4 *col = PTR(f4, I_COL), *CT = PTR(f4, I_CT), *SK = PTR(f4, I_SK); const u16* T8 = PTR(u16, I_TONE); const i8* WT = PTR(i8, I_WISP);
  const int CS = c->I[I_CS], rl0 = c->I[I_RL0], NR = c->I[I_NR]; const float iCS = 1.f / CS, cX = p[0] + p[WX] + CTILE * 4, cZ = p[2] + p[WZ] + CTILE * 4, CY = p[1]; const u8* DZ = DZT + ((n & 7) << 3); const float turn = PTR(float, I_COLA)[n * 4 + 3] * 256;
  // last pass's bloom and light shafts, on a grid fixed to world directions
  f4 BL[NR + 1]; const f4* BM = PTR(f4, I_BLM);
  if (BM) {
    const int bw = c->I[I_BW], bh = c->I[I_BH]; float gx = turn - c->I[I_BX]; if (gx < -1) gx += 256; else if (gx > 255) gx -= 256; gx = clampf(gx - 0.5f, 0, bw - 1.01f); const int ix = (int)gx; const f4 fx = sp(gx - ix), *A = BM + ix * bh, *B = A + bh; const float k = CS * (NBY / 4) / p[F_VS], y0 = rl0 * k - c->I[I_BY] - 0.5f;
    for (int i = maxi(0, r0 / CS - rl0), e = mini(NR, r1 / CS + 2 - rl0); i <= e; i++) { const float y = clampf(y0 + i * k, 0, bh - 1.01f); const int j = (int)y; const f4 u = A[j] + (B[j] - A[j]) * fx, v = A[j + 1] + (B[j + 1] - A[j + 1]) * fx; BL[i] = u + (v - u) * sp(y - j); }
  } else for (int i = 0; i <= NR; i++) BL[i] = sp(0);
  float er = 0; int lastq = -9; const float side = clampf((absf(sA) - absf(cA)) * 2.5f + 0.5f, 0, 1);
  f4* BN = n & 3 ? 0 : PTR(f4, I_BN); float* BC = PTR(float, I_BC); const int bo = ((int)turn & 255) * NBY; const float kb = (NBY / 4) / p[F_VS];
  for (int q = r0; q <= r1;) {
    const int i = q / CS, qe = mini(r1, i * CS + CS - 1), o = i - rl0; const float f = (q - i * CS) * iCS;
    const f4 ds = (SK[o + 1] - SK[o]) * sp(iCS), dc = (CT[o + 1] - CT[o]) * sp(iCS), dg = (BL[o + 1] - BL[o]) * sp(iCS); f4 S = SK[o] + (SK[o + 1] - SK[o]) * sp(f), C = CT[o] + (CT[o + 1] - CT[o]) * sp(f), G = BL[o] + (BL[o + 1] - BL[o]) * sp(f);
    if (BN) { const int b = bo + mini(NBY - 1, (int)(q * kb)); const float T = C[3]; f4 B = (q >= rT ? S : col[q]) * sp(T) + C; B = min4(max4(B - sp(1.02f), sp(0)), sp(7)); B[3] = q >= rT ? T : 0; BN[b] += B; BC[b] += 1; }
    if (CT[o][3] > 0.997f && CT[o + 1][3] > 0.997f) { C[3] = 0; f4 d0 = dc; d0[3] = 0; for (; q <= qe; q++, S += ds, C += d0, G += dg) pol[q] = tone(T8, (q >= rT ? S + C : col[q]) + G, DZ[q & 7]); continue; } // clear air: aurora and Milky Way still shine behind it
    float z = CZ[o * 2] + (CZ[o * 2 + 2] - CZ[o * 2]) * f, k0 = CZ[o * 2 + 1] + (CZ[o * 2 + 3] - CZ[o * 2 + 1]) * f; const float dz = (CZ[o * 2 + 2] - CZ[o * 2]) * iCS, dk = (CZ[o * 2 + 3] - CZ[o * 2 + 1]) * iCS;
    for (; q <= qe; q++, S += ds, C += dc, G += dg, z += dz, k0 += dk) {
      f4 B = q >= rT ? S : col[q]; const float T = C[3], op = 1 - T;
      if (op > 0.003f && z > 1e-9f) {
        const float iD = z / op; float w = 1;
        if (q < rT) w = clampf((dep[q] * iD - 1) * 8.333f + 0.5f, 0, 1);
        if (w > 0) {
          float T2 = T, br = w;
          if (k0 > 0.02f) {
            // full-resolution erosion of the cloud surface; every weight is continuous
            if ((q & 1) || q != lastq + 1) { const float D = 1 / iD; er = D > 420 && D < 30000 ? billow(WT, sA, cA, slope[q], cX, CY, cZ, side, D) * 0.0072f * (D / (D + 900)) * minf(minf(1, (D - 420) * 1.1e-3f), (30000 - D) * 1e-4f) : 0; }
            lastq = q; const float k = er * k0; T2 = clampf(T - k * 3 * op * T, 0, 1); br = ((w * (1 - T2)) / op) * (1 + k * 0.24f);
          }
          B = B * sp(1 - (1 - T2) * w) + C * sp(br);
        }
      } else if (q >= rT) B = B * sp(T) + C;
      pol[q] = tone(T8, B + G, DZ[q & 7]);
    }
  }
  const int nE = c->I[I_ROWT], *eRow = PTR(int, I_EROW); const float* eFr = PTR(float, I_EFR);
  for (int n = 0; n < nE; n++) {
    const int q = eRow[n]; if (q < r0 || q + 1 > r1 || (q + 1 < rT && dep[q + 1] < dep[q] * 1.06f)) continue;
    const float f = eFr[n]; if (f >= 0.5f) continue; const int a = pol[q], b = pol[q + 1], lo = f < 0.5f, w = (int)clampf((lo ? f + 0.5f : f - 0.5f) * 256, 0, 256), v = 256 - w;
    pol[lo ? q : q + 1] = ((((a & M) * w + (b & M) * v) >> 8) & M) | ((((a & 0xff00) * w + (b & 0xff00) * v) >> 8) & 0xff00);
  }
}

/** Renders polar columns [a, b). Column n lands at n + I_LC of the worker's own buffer. */
X(columns)(Ctx* c, int a, int b) {
  const float *p = c->F, *COLA = PTR(float, I_COLA); const int *lo = PTR(int, I_ROWLO), *hi = PTR(int, I_ROWHI), lc = c->I[I_LC]; const f4 *LUT = PTR(f4, I_LUT), *CLD = PTR(f4, I_CLD), *SKY = PTR(f4, I_SKY); const float* CLZ = PTR(float, I_CLZ);
  f4 *CT = PTR(f4, I_CT), *SK = PTR(f4, I_SK); float *CZ = PTR(float, I_CZ), *IDP = PTR(float, I_IDP), *dep = PTR(float, I_DEP); f4* TDP = PTR(f4, I_TDP);
  const int CS = c->I[I_CS], rl0 = c->I[I_RL0], NR = c->I[I_NR], NLc = c->I[I_NL], rB = c->I[I_RB], stride = c->I[I_STRIDE], DS = c->I[I_DS], pole = c->I[I_POLE], hI = (int)p[F_HZI]; const float iCS = 1.f / CS, hF = p[F_HZF], hT = p[F_HZT];
  const f4 gain = V3(FG) * sp(p[EX]);
  for (int n = a; n < b; n++) {
    const int r0 = lo[n], r1 = hi[n]; if (r1 < r0) continue;
    const float sA = COLA[n * 4], cA = COLA[n * 4 + 1], ia = COLA[n * 4 + 2]; const int ai = mini(SA - 2, (int)ia); const float da = ia - ai;
    const f4 *L = LUT + hI * SA + ai, h0 = L[0] + (L[1] - L[0]) * sp(da), h1 = L[SA] + (L[SA + 1] - L[SA]) * sp(da); f4 h = grade((h0 + (h1 - h0) * sp(hF)) * gain, p[SAT]); const float l = (h[0] + h[1] + h[2]) * (1 / 3.f);
    h += ((f4){ l, l * 1.01f, l * 1.03f, 0 } - h) * sp(hT);
    const float jf = n * iCS; const int j0 = mini(NLc - 1, (int)jf), j1 = pole ? (j0 + 1 == NLc ? 0 : j0 + 1) : mini(NLc - 1, j0 + 1); const float t = jf - j0; const f4 t4 = sp(t);
    for (int q = maxi(0, r0 / CS - rl0), e = mini(NR - 1, r1 / CS + 1 - rl0), u = j0 * NR, v = j1 * NR; q <= e; q++) {
      CT[q] = CLD[u + q] + (CLD[v + q] - CLD[u + q]) * t4; SK[q] = SKY[u + q] + (SKY[v + q] - SKY[u + q]) * t4;
      CZ[q * 2] = CLZ[(u + q) * 2] + (CLZ[(v + q) * 2] - CLZ[(u + q) * 2]) * t; CZ[q * 2 + 1] = CLZ[(u + q) * 2 + 1] + (CLZ[(v + q) * 2 + 1] - CLZ[(u + q) * 2 + 1]) * t;
    }
    int mir = 0; const int rT = march(c, sA, cA, r0, r1);
#if defined(ABL) && ABL < 1
    continue;
#endif
    const int nW = land(c, sA, cA, r0, rT, h, &mir);
#if defined(ABL) && ABL < 2
    continue;
#endif
    if (nW) water(c, sA, cA, nW, h);
    if (nW || mir || p[WE] > 0.05f) reflect(c, r0, rT, COLA[n * 4 + 3], ai, da);
#if defined(ABL) && ABL < 3
    continue;
#endif
    int* pol = PTR(int, I_POL) + (n + lc) * stride - rB; compose(c, sA, cA, r0, r1, rT, pol, n);
    for (int q = r0, e = mini(rT, r1 + 1); q < e; q++) pol[q] = (pol[q] & 0xffffff) | (dcode(dep[q]) << 24);
    for (int q = maxi(r0, rT); q <= r1; q++) pol[q] &= 0xffffff;
    // a little of the edge colour past the covered span, for the moments the view outruns the prediction
    const int pad = r1 - r0 < 12 ? stride : 140; for (int q = r1 + 1, e = mini(rB + stride - 1, r1 + pad), k = pol[r1]; q <= e; q++) pol[q] = k; for (int q = maxi(rB, r0 - pad), k = pol[r0]; q < r0; q++) pol[q] = k;
    PTR(int, I_TMPC)[n] = rT;
    if (!(n & 3)) {
      float *D = IDP + ((n + lc) >> 2) * DS; f4* E = TDP + ((n + lc) >> 2) * DS;
      for (int q = rB + ((r0 - rB + 3) & ~3); q <= r1; q += 4) {
        const float o = q * iCS; const int i = (int)o, k = i - rl0; const float f = o - i, T = CT[k][3] + (CT[k + 1][3] - CT[k][3]) * f, op = 1 - T, z = CZ[k * 2] + (CZ[k * 2 + 2] - CZ[k * 2]) * f, g = q < rT ? 1 / dep[q] : 0;
        D[(q - rB) >> 2] = z > g * op ? z + g * (1 - op) : g; E[(q - rB) >> 2] = (f4){ q < rT ? dep[q] : 1e9f, T, z > 1e-9f ? op / z : 90000, 0 };
      }
      // hold the last depth past the covered span so edge lookups stay sane
      const int e0 = (((r0 - rB + 3) & ~3)) >> 2, e1 = (r1 - rB) >> 2; if (e1 >= e0) { const int far = (pad >> 2) + 1; for (int k = maxi(0, e0 - far); k < e0; k++) { D[k] = D[e0]; E[k] = E[e0]; } for (int k = e1 + 1; k <= mini(DS - 2, e1 + far); k++) { D[k] = D[e1]; E[k] = E[e1]; } }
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
      SKY[o] = grade(S + (hz - S) * sp(HZE[r]), p[SAT]);
      if (!G) { CLD[o] = (f4){ 0, 0, 0, 1 }; CLZ[o * 2] = CLZ[o * 2 + 1] = 0; continue; }
      // where was this piece of cloud when the sky was rendered? two fixed-point steps through its depth
      float da2 = 0, s1 = s, q = 0, hh = 1; int i0 = 0, i1 = 0, k0 = 0; float fu = 0, fv = 0;
      for (int it = 0; it < 3; it++) {
        const float vm = s1 > 1 ? 2 - 1 / s1 : s1 < -1 ? -2 - 1 / s1 : s1; float gu = (az + da2) * uG - gj, gv = clampf((vm + 2) * vG - g0, 0, GNR - 1.01f);
        if (gu < 0) gu += GNA; else if (gu >= GNA) gu -= GNA;
        if (!full) gu = gu > GNJ - 1.01f ? (gu > (GNA + GNJ) * 0.5f ? 0 : GNJ - 1.01f) : gu;
        const int iu = (int)gu; k0 = (int)gv; fu = gu - iu; fv = gv - k0; i0 = iu * GNR; i1 = (full && iu + 1 >= GNA ? 0 : iu + 1) * GNR;
        if (it == 2) break;
        q = (absf(GZ[i0 + k0]) * (1 - fv) + absf(GZ[i0 + k0 + 1]) * fv) * (1 - fu) + (absf(GZ[i1 + k0]) * (1 - fv) + absf(GZ[i1 + k0 + 1]) * fv) * fu;
        const float f = maxf(0.05f, 1 + df * q), l = dl * q, t = l / f; da2 = absf(t) < 0.5f ? t * (1 - t * t * 0.3333f) : atan22(l, f); hh = sqrf(f * f + l * l); s1 = (s + gy * q) / hh;
      }
      const f4 t0 = G[i0 + k0] + (G[i0 + k0 + 1] - G[i0 + k0]) * sp(fv), t1 = G[i1 + k0] + (G[i1 + k0 + 1] - G[i1 + k0]) * sp(fv), C = t0 + (t1 - t0) * sp(fu);
      const float ga = GZ[i0 + k0], gb = GZ[i0 + k0 + 1], gc = GZ[i1 + k0], gd = GZ[i1 + k0 + 1], own = ((ga > 0 ? 1 - fv : 0) + (gb > 0 ? fv : 0)) * (1 - fu) + ((gc > 0 ? 1 - fv : 0) + (gd > 0 ? fv : 0)) * fu, za = absf(ga), zb = absf(gb), zc = absf(gc), zd = absf(gd), hiZ = maxf(maxf(za, zb), maxf(zc, zd)), loZ = minf(minf(za, zb), minf(zc, zd)), rel = (hiZ - loZ) / (hiZ + 1e-9f) * 5;
      CLD[o] = C * gex; CLZ[o * 2] = (1 - C[3]) * q * hh; CLZ[o * 2 + 1] = own * own / (1 + rel * rel);
    }
  }
}

#define LUM(c) (((c) & 255) + (((c) >> 7) & 510) + (((c) >> 16) & 255))
IN int mix2(int a, int b, int w) { return (((((u32)a & M) * (256 - w) + ((u32)b & M) * w) >> 8) & M) | ((((a >> 8) & 255) * (256 - w) + ((b >> 8) & 255) * w) & 0xff00); }
/** Smooths outlines: wherever distance jumps between neighbours, the texel is averaged along the edge. Texture is never touched. L, C, R are three neighbouring columns before sharpening. */
static void outline(const int* L, const int* C, const int* R, int* out, int r0, int r1) {
  for (int r = r0; r < r1; r++) {
#ifdef __wasm_simd128__
    // eight rows at once: is there a jump anywhere?
    if (r + 5 < r1) { const v128_t m = wasm_v128_load(C + r), j = wasm_v128_or(wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(L + r)), wasm_u8x16_sub_sat(wasm_v128_load(L + r), m)), wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(R + r)), wasm_u8x16_sub_sat(wasm_v128_load(R + r), m))), k = wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(C + r + 1)), wasm_u8x16_sub_sat(m, wasm_v128_load(C + r - 1))), k2 = wasm_v128_or(wasm_u8x16_sub_sat(wasm_v128_load(C + r + 1), m), wasm_u8x16_sub_sat(wasm_v128_load(C + r - 1), m));
      if (!wasm_v128_any_true(wasm_v128_and(wasm_u8x16_gt(wasm_v128_or(j, wasm_v128_or(k, k2)), wasm_u8x16_splat(3)), wasm_i32x4_splat(0xff000000)))) { r += 3; continue; } }
#endif
    const int z = (u32)C[r] >> 24, zl = (u32)L[r] >> 24, zr = (u32)R[r] >> 24, zu = (u32)C[r + 1] >> 24, zd = (u32)C[r - 1] >> 24;
    if (maxi(maxi(zl, zr), maxi(zu, zd)) - z >= 4) { out[r] = C[r]; continue; } // no sharpening halo on what lies behind
    if (z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue; // only the nearer side is blended: it carries its soft edge along when it moves, and leaves no trace on what lies behind
    const int nw = LUM(L[r + 1]), ne = LUM(R[r + 1]), sw = LUM(L[r - 1]), se = LUM(R[r - 1]); float dx = (float)((sw + se) - (nw + ne)), dy = (float)((nw + sw) - (ne + se)); // along the edge, in columns and rows
    const float m = maxf(absf(dx), absf(dy)); if (m < 24) continue; dx /= m; dy /= m;
    // two taps to either side, at half and one and a half texels; steep edges reach further along the column
    int A[4]; for (int k = 0; k < 4; k++) { const float t = (k & 1 ? 1.f : 0.5f) * (k & 2 ? -1 : 1), x = dx * t, yy = r + dy * t * (1 + absf(dy) * 0.9f); const int iy = (int)yy, w = (int)((yy - iy) * 256), side = (int)(absf(x) * 256); const int* S = x < 0 ? L : R; A[k] = mix2(mix2(C[iy], C[iy + 1], w), mix2(S[iy], S[iy + 1], w), side); }
    out[r] = (C[r] & 0xff000000) | mix2(mix2(A[0], A[2], 128), mix2(A[1], A[3], 128), 110);
  }
}
/** Limited unsharp mask on local columns [a, b) of one share, so an upscaled view keeps its bite without halos. */
X(sharp)(Ctx* c, int a, int b, int k) {
  const int stride = c->I[I_STRIDE], rB = c->I[I_RB], lc = c->I[I_LC], *lo = PTR(int, I_ROWLO), *hi = PTR(int, I_ROWHI), *top_ = PTR(int, I_TMPC); int *pol = PTR(int, I_POL), *prev = PTR(int, I_WI), *cur = PTR(int, I_WH);
  for (int r = 0; r < stride; r++) prev[r] = pol[a * stride + r];
  for (int n = a; n < b; n++) {
    const int r0 = lo[n - lc] - rB, r1 = mini(hi[n - lc], top_[n - lc] + 3) - rB, nx = n + 1 < b ? stride : 0; int* P = pol + n * stride;
    if (r1 <= r0) { for (int r = 0; r < stride; r++) prev[r] = P[r]; continue; }
    for (int r = 0; r < stride; r++) cur[r] = P[r];
    int r = r0 + 1;
#ifdef __wasm_simd128__
    const v128_t kk = wasm_i16x8_make(k, k, k, 0, k, k, k, 0), top = wasm_i16x8_splat(18), bot = wasm_i16x8_splat(-18);
    for (; r + 4 <= r1; r += 4) {
      const v128_t m = wasm_v128_load(cur + r), u = wasm_v128_load(cur + r - 1), d = wasm_v128_load(cur + r + 1), l = wasm_v128_load(prev + r), t = wasm_v128_load(P + r + nx);
#define HALF(E) ({ v128_t g = wasm_i16x8_sub(wasm_i16x8_shl(E(m), 2), wasm_i16x8_add(wasm_i16x8_add(E(u), E(d)), wasm_i16x8_add(E(l), E(t)))); wasm_i16x8_add(E(m), wasm_i16x8_max(bot, wasm_i16x8_min(top, wasm_i16x8_shr(wasm_i16x8_mul(g, kk), 6)))); })
      wasm_v128_store(P + r, wasm_u8x16_narrow_i16x8(HALF(wasm_u16x8_extend_low_u8x16), HALF(wasm_u16x8_extend_high_u8x16)));
    }
#endif
    for (; r < r1; r++) {
      const int m = cur[r], g = (m >> 8) & 255; int d = (((g << 2) - ((cur[r - 1] >> 8) & 255) - ((cur[r + 1] >> 8) & 255) - ((prev[r] >> 8) & 255) - ((P[r + nx] >> 8) & 255)) * k) >> 6; d = maxi(-18, mini(18, d));
      P[r] = (m & 0xff000000) | mini(255, maxi(0, (m & 255) + d)) | (mini(255, maxi(0, g + d)) << 8) | (mini(255, maxi(0, ((m >> 16) & 255) + d)) << 16);
    }
    if (n > a && nx) outline(prev, cur, P + stride, P, r0 + 2, mini(r1, hi[n - lc] - rB - 1) - 2);
    int* t = prev; prev = cur; cur = t;
  }
}
/** Marks the 8 x 8 blocks of local columns [a, b) that a bilinear patch through their corners reproduces to within `th` levels. */
X(flatmap)(Ctx* c, int a, int b, int th) {
  const int stride = c->I[I_STRIDE], fh = (stride + 7) >> 3, *pol = PTR(int, I_POL); u8* F = PTR(u8, I_FLT);
  for (int n = a; n < b; n += 8) for (int r = 0; r < fh; r++) {
    u8* o = F + (n >> 3) * fh + r; *o = 0; if (b - n < 8 || stride - r * 8 < 8) continue;
#ifdef __wasm_simd128__
    const int *P0 = pol + n * stride + r * 8, *P7 = P0 + 7 * stride;
    const v128_t A = wasm_u16x8_extend_low_u8x16(wasm_v128_load32_zero(P0)), B = wasm_u16x8_extend_low_u8x16(wasm_v128_load32_zero(P0 + 7)), C = wasm_u16x8_extend_low_u8x16(wasm_v128_load32_zero(P7)), D = wasm_u16x8_extend_low_u8x16(wasm_v128_load32_zero(P7 + 7)), lim = wasm_i16x8_splat(th * 49), rng = wasm_i16x8_splat(34);
    // reject strong gradients first: a kink between two of them would show
    v128_t bad = wasm_v128_or(wasm_i16x8_gt(wasm_i16x8_abs(wasm_i16x8_sub(A, D)), rng), wasm_i16x8_gt(wasm_i16x8_abs(wasm_i16x8_sub(B, C)), rng)); if (wasm_i64x2_extract_lane(bad, 0) & 0xffffffffffffll) continue;
    int ok = 1;
    for (int k = 0; k < 8 && ok; k++) {
      const int* P = P0 + k * stride; const v128_t l = wasm_i16x8_add(wasm_i16x8_mul(A, wasm_i16x8_splat(7 - k)), wasm_i16x8_mul(C, wasm_i16x8_splat(k))), h = wasm_i16x8_add(wasm_i16x8_mul(B, wasm_i16x8_splat(7 - k)), wasm_i16x8_mul(D, wasm_i16x8_splat(k)));
      const v128_t ll = wasm_i64x2_shuffle(l, l, 0, 0), st = wasm_i64x2_shuffle(wasm_i16x8_sub(h, l), l, 0, 0), p0 = wasm_v128_load(P), p1 = wasm_v128_load(P + 4), f9 = wasm_i16x8_splat(49); v128_t e = wasm_i16x8_splat(0);
#define DEV(px, m0, m1) e = wasm_i16x8_max(e, wasm_i16x8_abs(wasm_i16x8_sub(wasm_i16x8_mul(px, f9), wasm_i16x8_add(wasm_i16x8_mul(ll, wasm_i16x8_splat(7)), wasm_i16x8_mul(st, wasm_i16x8_const(m0, m0, m0, m0, m1, m1, m1, m1))))));
      DEV(wasm_u16x8_extend_low_u8x16(p0), 0, 1) DEV(wasm_u16x8_extend_high_u8x16(p0), 2, 3) DEV(wasm_u16x8_extend_low_u8x16(p1), 4, 5) DEV(wasm_u16x8_extend_high_u8x16(p1), 6, 7)
      bad = wasm_i16x8_gt(e, lim); ok = !((wasm_i64x2_extract_lane(bad, 0) | wasm_i64x2_extract_lane(bad, 1)) & 0xffffffffffffll);
    }
    *o = ok;
#endif
  }
}

// ── display: runs on the page's own thread ───────────────────────────────────
#define SEL(m, a, b) ((f4)(((m) & (i4)(a)) | (~(m) & (i4)(b))))
IN f4 abs4(f4 a) { return (f4)((i4)a & 0x7fffffff); }
#ifdef __wasm_simd128__
IN f4 root4(f4 a) { return sqrt4(a); }
#else
IN f4 root4(f4 a) { for (int i = 0; i < 4; i++) a[i] = sqrf(a[i]); return a; }
#endif
/** Four arctangents, 1e-5 rad. */
IN f4 atan24(f4 y, f4 x) {
  const f4 ax = abs4(x), ay = abs4(y); const i4 sw = ay > ax; const f4 a = SEL(sw, ax, ay) / (SEL(sw, ay, ax) + sp(1e-20f)), s = a * a;
  f4 r = a * (sp(0.99997726f) + s * (sp(-0.33262347f) + s * (sp(0.19354346f) + s * (sp(-0.11643287f) + s * (sp(0.05265332f) + s * sp(-0.0117212f))))));
  r = SEL(sw, sp(1.57079633f) - r, r); r = SEL(x < sp(0), sp(3.14159265f) - r, r); return (f4)((i4)r ^ ((i4)y & (int)0x80000000));
}
IN f4 wrap4(f4 a) { a = SEL(a > sp(3.14159265f), a - sp(6.28318531f), a); return SEL(a < sp(-3.14159265f), a + sp(6.28318531f), a); }
IN f4 vmap4(f4 s) { const f4 b = SEL(abs4(s) > sp(1), s, sp(1)), k = sp(1) / b; return SEL(s > sp(1), sp(2) - k, SEL(s < sp(-1), sp(-2) - k, s)); }
IN f4 lim4(f4 a, f4 lo, f4 hi) { a = SEL(a < lo, lo, a); return SEL(a > hi, hi, a); }

/** Polar texel under every eighth display pixel: the world point seen along each view ray, found in the frame the pass was rendered in. gs = floats per mesh row, a multiple of 4. */
X(grid)(Ctx* c, int gw, int gh, int gs, int moved) {
  float *U = PTR(float, I_GU), *V = PTR(float, I_GV), *Q = PTR(float, I_GQ); const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f, a0 = p[F_AZ0], uS = p[F_US], vS = p[F_VS], rB = c->I[I_RB], shim = p[105], tm = p[TM];
  const float* D = PTR(float, I_IDP); const int DS = c->I[I_DS], nC = c->I[I_NC], stride = c->I[I_STRIDE], pole = c->I[I_POLE]; const float nQ = ((nC + 3) >> 2) - 1.01f, nV = DS - 2.01f;
  const f4 uo = sp(a0 * uS - p[F_C0]), mU = sp(nC - 1.02f), mV = sp(stride - 2.02f), us = sp(uS), vs = sp(vS), vo = sp(2 * vS - rB), dX = sp(p[F_DX]), dY = sp(p[F_DY]), dZ = sp(p[F_DZ]), one = sp(1), zero = sp(0);
  // nothing may move further than about half a radian: beyond that the correction overshoots and starts to oscillate
  const f4 qmax = sp(0.5f / (sqrf(p[F_DX] * p[F_DX] + p[F_DY] * p[F_DY] + p[F_DZ] * p[F_DZ]) + 0.01f));
  for (int j = 0; j < gh; j++) {
    const float vy = hh - (j * 8 + 0.5f); const f4 X0 = sp(B[6] * f + B[3] * vy), Y0 = sp(B[7] * f + B[4] * vy), Z0 = sp(B[8] * f + B[5] * vy);
    for (int i = 0; i < gw; i += 4) {
      const float x = i * 8 + 0.5f - hw; const f4 vx = { x, x + 8, x + 16, x + 24 }, dx = X0 + sp(B[0]) * vx, dy = Y0 + sp(B[1]) * vx, dz = Z0 + sp(B[2]) * vx, ih = one / root4(dx * dx + dz * dz + sp(1e-9f)), s = dy * ih; f4 az = wrap4(atan24(dx, -dz) - sp(a0)), s1 = s;
      if (moved) {
        const f4 nx = dx * ih, nz = dz * ih, df = dX * nx + dZ * nz, dl = dZ * nx - dX * nz; f4 q = j ? *(const f4*)(Q + i) : zero, da = zero;
        for (int it = j ? 1 : 0; it < 3; it++) {
          const f4 e0 = one + df * q, e = SEL(e0 < sp(0.05f), sp(0.05f), e0), l = dl * q; da = atan24(l, e); s1 = (s + dY * q) / root4(e * e + l * l);
          if (it == 2) break;
          f4 u = (az + da) * us + uo; if (pole) { u = SEL(u < zero, u + sp(nC), u); u = SEL(u >= sp(nC), u - sp(nC), u); }
          const f4 gu = lim4(u * sp(0.25f), zero, sp(nQ)), gv = lim4((vmap4(s1) * vs + vo) * sp(0.25f), zero, sp(nV));
          const f4 was = q; for (int k = 0; k < 4; k++) { const int m = (int)gu[k], n = (int)gv[k]; const float fu = gu[k] - m, fv = gv[k] - n, *A = D + m * DS + n, *C = A + DS; q[k] = (A[0] * (1 - fv) + A[1] * fv) * (1 - fu) + (C[0] * (1 - fv) + C[1] * fv) * fu; }
          q = min4(q, qmax); if (it) q = was + (q - was) * sp(0.7f);
        }
        *(f4*)(Q + i) = q; az = wrap4(az + da);
      }
      const f4 u = az * us + uo; *(f4*)(U + j * gs + i) = pole ? u : lim4(u, zero, mU); *(f4*)(V + j * gs + i) = lim4(vmap4(s1) * vs + vo, zero, mV);
    }
    if (shim > 0.02f) for (int i = 0; i < gw; i++) { const float e = (V[j * gs + i] + rB) / vS - 1.97f; if (e > -0.14f && e < 0.09f) { const float ph = tm * 1.75f + i * 0.216f + j * 0.334f, w = ph - (int)ph, t = w < 0.5f ? w * 4 - 1 : 3 - w * 4; V[j * gs + i] = clampf(V[j * gs + i] + shim * exp1(e * e * 420) * t * (1.5f - 0.5f * t * t), 0, stride - 2.02f); } }
  }
}
/** Grows the busy blocks by one, so testing the block under a cell's centre covers all of its footprint. */
X(dilate)(Ctx* c, int bw, int bh, int src) {
  const u8* S = (const u8*)src; u8* D = PTR(u8, I_FLT);
  for (int i = 0; i < bw; i++) for (int j = 0; j < bh; j++) { int ok = 1; for (int a = maxi(0, i - 1); a <= mini(bw - 1, i + 1); a++) for (int b = maxi(0, j - 1); b <= mini(bh - 1, j + 1); b++) ok &= S[a * bh + b]; D[i * bh + j] = ok; }
}
IN int bil(const int* A, const int* C, int fu, int fv) {
  const int w3 = fu * fv, w2 = (fu << 4) - w3, w1 = (fv << 4) - w3, w0 = 256 - w1 - w2 - w3, e = A[0], g = A[1], h = C[0], k = C[1];
  return 0xff000000 | (((u32)((e & M) * w0 + (g & M) * w1 + (h & M) * w2 + (k & M) * w3) >> 8) & M) | ((((e & 0xff00) >> 8) * w0 + ((g & 0xff00) >> 8) * w1 + ((h & 0xff00) >> 8) * w2 + ((k & 0xff00) >> 8) * w3) & 0xff00);
}
/* The page keeps the pass row by row: neighbours on screen are then neighbours in memory for any ordinary bank angle. Texel (u, v) is pol[v * pitch + u]; past the last column of a full circle the first one is repeated. */
#ifdef __wasm_simd128__
/** Two weighted texel pairs of one sample; JOIN adds the pairs of two samples. */
#define PICK(m, P, wo) { const int* p_ = (P); const v128_t s = wasm_v128_load64_lane(p_ + pitch, wasm_v128_load64_zero(p_), 1), *w = (const v128_t*)((const u8*)WT + (int)(wo)); m = wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_extend_low_u8x16(s), w[0]), wasm_i16x8_mul(wasm_u16x8_extend_high_u8x16(s), w[1])); }
#define TAKE(m, u, v) { int iu = (u) >> 16; if (pole) while (iu >= nC) iu -= nC; PICK(m, pol + ((v) >> 16) * pitch + iu, (((((u) >> 8) & 240) | (((v) >> 12) & 15)) << 5)) }
#define JOIN(a, b) wasm_i16x8_add(wasm_i64x2_shuffle(a, b, 0, 2), wasm_i64x2_shuffle(a, b, 1, 3))
#endif
IN void cell(const int* pol, const s8* WT, int pitch, int nC, int pole, int* out, int W, int xb, int xe, int yb, int ye, int ua, int ub, int uc, int ud, int va, int vb, int vc, int vd) {
#ifdef __wasm_simd128__
  if (xe - xb == 8) {
    const int du = (ub - ua) >> 3, dv = (vb - va) >> 3, eu = (((ud - uc) >> 3) - du) >> 3, ev = (((vd - vc) >> 3) - dv) >> 3; const v128_t ramp = wasm_i32x4_const(0, 1, 2, 3), full = wasm_i32x4_splat(0xff000000), nc = wasm_i32x4_splat(nC), pt = wasm_i32x4_splat(pitch);
    // coordinates of the first four pixels of a row and the step to the next four; both advance by constants from row to row
    v128_t U = wasm_i32x4_add(wasm_i32x4_splat(ua), wasm_i32x4_mul(wasm_i32x4_splat(du), ramp)), V = wasm_i32x4_add(wasm_i32x4_splat(va), wasm_i32x4_mul(wasm_i32x4_splat(dv), ramp)), dU = wasm_i32x4_splat(du * 4), dV = wasm_i32x4_splat(dv * 4);
    const v128_t rU = wasm_i32x4_add(wasm_i32x4_splat((uc - ua) >> 3), wasm_i32x4_mul(wasm_i32x4_splat(eu), ramp)), rV = wasm_i32x4_add(wasm_i32x4_splat((vc - va) >> 3), wasm_i32x4_mul(wasm_i32x4_splat(ev), ramp)), eU = wasm_i32x4_splat(eu * 4), eV = wasm_i32x4_splat(ev * 4);
    int* q = out + yb * W + xb;
    for (int y = yb; y < ye; y++, q += W) {
#define FOUR(U4, V4, at) { v128_t iu = wasm_i32x4_shr(U4, 16); if (pole) { iu = wasm_i32x4_sub(iu, wasm_v128_and(wasm_i32x4_ge(iu, nc), nc)); iu = wasm_i32x4_sub(iu, wasm_v128_and(wasm_i32x4_ge(iu, nc), nc)); } \
      const v128_t ad = wasm_i32x4_shl(wasm_i32x4_add(iu, wasm_i32x4_mul(wasm_i32x4_shr(V4, 16), pt)), 2), wi = wasm_i32x4_shl(wasm_v128_or(wasm_v128_and(wasm_i32x4_shr(U4, 8), wasm_i32x4_splat(240)), wasm_v128_and(wasm_u32x4_shr(V4, 12), wasm_i32x4_splat(15))), 5); \
      const long long a0 = wasm_i64x2_extract_lane(ad, 0), a1 = wasm_i64x2_extract_lane(ad, 1), w0 = wasm_i64x2_extract_lane(wi, 0), w1 = wasm_i64x2_extract_lane(wi, 1); v128_t a, b, e, d; const u8* B = (const u8*)pol; \
      PICK(a, (const int*)(B + (int)a0), w0) PICK(b, (const int*)(B + (int)(a0 >> 32)), w0 >> 32) PICK(e, (const int*)(B + (int)a1), w1) PICK(d, (const int*)(B + (int)(a1 >> 32)), w1 >> 32) \
      wasm_v128_store(q + at, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_u16x8_shr(JOIN(a, b), 8), wasm_u16x8_shr(JOIN(e, d), 8)), full)); }
      const v128_t U2 = wasm_i32x4_add(U, dU), V2 = wasm_i32x4_add(V, dV); FOUR(U, V, 0) FOUR(U2, V2, 4)
      U = wasm_i32x4_add(U, rU); V = wasm_i32x4_add(V, rV); dU = wasm_i32x4_add(dU, eU); dV = wasm_i32x4_add(dV, eV);
    }
    return;
  }
#endif
  for (int y = yb; y < ye; y++) {
    const int t = y - yb, us = ua + ((uc - ua) >> 3) * t, vs = va + ((vc - va) >> 3) * t, du = (ub + ((ud - ub) >> 3) * t - us) >> 3, dv = (vb + ((vd - vb) >> 3) * t - vs) >> 3; int u = us, v = vs, *q = out + y * W + xb;
    for (int x = xb; x < xe; x++, u += du, v += dv) { int iu = u >> 16; if (pole) while (iu >= nC) iu -= nC; const int* P = pol + (v >> 16) * pitch + iu; *q++ = bil(P, P + pitch, (v >> 12) & 15, (u >> 12) & 15); }
  }
}
#define FX(x) (int)((x) * 65536.f)
// ── outlines in motion ──
// A mesh can only stretch the picture where a near crest stands before a far background: rock would smear over sky
// that has just come into view. So wherever the finished pass holds such a jump, both sides are followed separately
// and every pixel decides by depth which of them it shows.
typedef struct { float n, f; short x, y; } Rim; // inverse distance of the near and the far side, and the block it is in

/** Lists the 8 x 8 blocks of the pass (row-major) that hold an outline. */
X(rims)(Ctx* c, Rim* out, int max, int* count, unsigned short* span) {
  const int stride = c->I[I_STRIDE], pitch = c->I[I_PITCH], nC = c->I[I_NC], DS = c->I[I_DS]; const int* pol = PTR(int, I_POL); const float* ID = PTR(float, I_RAWD); int n = 0; const int bw = (nC + 7) >> 3, bh = (stride + 7) >> 3; for (int i = 0; i < bw * bh; i++) span[i] = 255; // farthest and nearest code of every block; unknown until read
  for (int v = 0; v + 9 <= stride; v += 8) for (int u = 0; u + 9 <= nC; u += 8) {
    const int* P = pol + v * pitch + u; int hi = 0, lo = 255, jump = 0;
#ifdef __wasm_simd128__
    v128_t H = wasm_i8x16_splat(0), L = wasm_i8x16_splat(-1), J = H;
    for (int y = 0; y < 8; y++, P += pitch) for (int x = 0; x < 8; x += 4) { const v128_t a = wasm_v128_load(P + x), b = wasm_v128_load(P + x + 1), e = wasm_v128_load(P + pitch + x); H = wasm_u8x16_max(H, a); L = wasm_u8x16_min(L, a); J = wasm_u8x16_max(J, wasm_v128_or(wasm_v128_or(wasm_u8x16_sub_sat(a, b), wasm_u8x16_sub_sat(b, a)), wasm_v128_or(wasm_u8x16_sub_sat(a, e), wasm_u8x16_sub_sat(e, a)))); }
    const v128_t j = wasm_u32x4_shr(J, 24);
    int h4[4], l4[4]; wasm_v128_store(h4, wasm_u32x4_shr(H, 24)); wasm_v128_store(l4, wasm_u32x4_shr(L, 24)); hi = maxi(maxi(h4[0], h4[1]), maxi(h4[2], h4[3])); lo = mini(mini(l4[0], l4[1]), mini(l4[2], l4[3])); span[(v >> 3) * bw + (u >> 3)] = hi | lo << 8; (void)jump; if (!wasm_v128_any_true(wasm_i32x4_gt(j, wasm_i32x4_splat(3)))) continue;
#else
    for (int y = 0; y < 8; y++, P += pitch) for (int x = 0; x < 8; x++) { const int a = (u32)P[x] >> 24, b = (u32)P[x + 1] >> 24, e = (u32)P[x + pitch] >> 24; hi = maxi(hi, a); lo = mini(lo, a); jump = maxi(jump, maxi(maxi(a - b, b - a), maxi(a - e, e - a))); }
    span[(v >> 3) * bw + (u >> 3)] = hi | lo << 8; if (jump < 4) continue;
#endif
    if (n >= max) break;
    // the byte is coarse: take the exact value where one of the block's depth samples lies on the near side
    float q = dcodeinv(hi), best = 0; for (int a = 0; a <= 8; a += 4) for (int b = 0; b <= 8; b += 4) { const float t = ID[(mini(u + a, nC - 4) >> 2) * DS + ((v + b) >> 2)]; if (absf(t - q) < q * 0.07f && t > best) best = t; }
    out[n++] = (Rim){ best > 0 ? best : q, lo ? dcodeinv(lo) : 0, (short)u, (short)v };
  }
  *count = n;
}
/** Finds the mesh cells of this frame that an outline crosses, moves or uncovers. G: per cell, near and far inverse distance (near 0 = none). */
X(split)(Ctx* c, const Rim* R, int n, float* G, int gw, int gh) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f, uS = p[F_US], vS = p[F_VS], iu = 1 / uS, iv = 1 / vS, half = 4 * f / uS + 2, mv = sqrf(p[F_DX] * p[F_DX] + p[F_DY] * p[F_DY] + p[F_DZ] * p[F_DZ]) * f;
  __builtin_memset(G, 0, (unsigned)(gw * gh) * 8);
  for (int i = 0; i < n; i++) {
    const float near = R[i].n, far = R[i].f; if ((near - far) * mv < 1.f) continue; // moves by less than a pixel: the mesh does as well
    const float az = (R[i].x + 4 + p[F_C0]) * iu, v = (R[i].y + 4 + c->I[I_RB]) * iv - 2, s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v; float a = wrapPi(az); const float sa = a < 0 ? -sinf1(-a) : sinf1(a), b = a + 1.57079633f, ca = b < 0 ? -sinf1(-b) : sinf1(b), X = sa, Z = -ca; float x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f;
    for (int k = 0; k < 2; k++) { const float q = k ? far : near, wx = X - p[F_DX] * q, wy = s - p[F_DY] * q, wz = Z - p[F_DZ] * q, z = wx * B[6] + wy * B[7] + wz * B[8]; if (z < 0.05f) continue; const float t = f / z, x = hw + (wx * B[0] + wy * B[1] + wz * B[2]) * t, y = hh - (wx * B[3] + wy * B[4] + wz * B[5]) * t; x0 = minf(x0, x); x1 = maxf(x1, x); y0 = minf(y0, y); y1 = maxf(y1, y); }
    if (x1 < -half || y1 < -half || x0 > hw * 2 + half || y0 > hh * 2 + half || x1 - x0 > 400 || y1 - y0 > 400) continue;
    const int i0 = maxi(0, (int)((x0 - half) * 0.125f)), i1 = mini(gw - 2, (int)((x1 + half) * 0.125f)), j0 = maxi(0, (int)((y0 - half) * 0.125f)), j1 = mini(gh - 2, (int)((y1 + half) * 0.125f));
    for (int j = j0; j <= j1; j++) for (int k = i0; k <= i1; k++) { float* g = G + (j * gw + k) * 2; if (g[0] == 0) { g[0] = near; g[1] = far; } else { g[0] = maxf(g[0], near); g[1] = minf(g[1], far); } }
  }
}
/** Where four points at inverse distances q, seen in world directions d from the camera now, were in the pass. */
IN void where4(const Ctx* c, f4 dx, f4 dy, f4 dz, f4 ih, f4 az, f4 q, f4* U, f4* V) {
  const float* p = c->F; const f4 one = sp(1), DX = sp(p[F_DX]), DZ = sp(p[F_DZ]), nx = dx * ih, nz = dz * ih; f4 e = one + (DX * nx + DZ * nz) * q; e = SEL(e < sp(0.05f), sp(0.05f), e);
  const f4 l = (DX * -nz + DZ * nx) * q, s = (dy * ih + sp(p[F_DY]) * q) / root4(e * e + l * l);
  *U = lim4(wrap4(az + atan24(l, e)) * sp(p[F_US]) + sp(p[F_AZ0] * p[F_US] - p[F_C0]), sp(0), sp(c->I[I_NC] - 1.02f)); *V = lim4(vmap4(s) * sp(p[F_VS]) + sp(2 * p[F_VS] - c->I[I_RB]), sp(0), sp(c->I[I_STRIDE] - 2.02f));
}
#ifdef __wasm_simd128__
IN int one(const int* P, int pitch, const s8* WT, int v, int u) { v128_t m; PICK(m, P, (((u >> 8) & 240) | ((v >> 12) & 15)) << 5) m = wasm_u16x8_shr(wasm_i16x8_add(m, wasm_i64x2_shuffle(m, m, 1, 0)), 8); return wasm_i32x4_extract_lane(wasm_u8x16_narrow_i16x8(m, m), 0) | 0xff000000; }
#define ONE(P, V, U) one(P, pitch, WT, V, U)
#else
#define ONE(P, V, U) bil(P, P + pitch, ((V) >> 12) & 15, ((U) >> 12) & 15)
#endif
/** Draws those cells over the mesh's picture. N: scratch for one near inverse distance per mesh corner. */
X(relief2)(Ctx* c, const float* G, int gw, int gh, int W, int H, float* N, const unsigned short* span) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f; const int *pol = PTR(int, I_POL), pitch = c->I[I_PITCH], nC1 = c->I[I_NC] - 1, bw = (nC1 + 8) >> 3; const s8* WT = PTR(s8, I_WTAB); int* out = PTR(int, I_OUT); float qOf[256]; for (int k = 0; k < 256; k++) qOf[k] = dcodeinv(k); (void)nC1;
  // corners take the nearest crest of all cells around them, so neighbouring cells agree
  for (int j = 0; j < gh; j++) for (int i = 0; i < gw; i++) {
    float t = 0, sum = 0, m = 0, q[4]; int n = 0; if (j < gh - 1) { q[n++] = G[(j * gw + i) * 2]; if (i) q[n++] = G[(j * gw + i - 1) * 2]; } if (j) { q[n++] = G[((j - 1) * gw + i) * 2]; if (i) q[n++] = G[((j - 1) * gw + i - 1) * 2]; }
    for (int k = 0; k < n; k++) t = maxf(t, q[k]); if (t > 0) { for (int k = 0; k < n; k++) if (q[k] > t * 0.8f) { sum += q[k]; m += 1; } t = sum / m; } N[j * gw + i] = t;
  }
  const f4 kx = { 0.5f, 8.5f, 0.5f, 8.5f }, ky = { 0.5f, 0.5f, 8.5f, 8.5f };
  for (int j = 0; j < gh - 1; j++) for (int i = 0; i < gw - 1; i++) {
    const float* g = G + (j * gw + i) * 2; if (g[0] == 0) continue; const int xb = i * 8, yb = j * 8, xe = mini(W, xb + 8), ye = mini(H, yb + 8); if (xe <= xb || ye <= yb) continue;
    const float *n = N + j * gw + i, far = g[1]; const f4 qn = { n[0], n[1], n[gw], n[gw + 1] }, x4 = sp(xb - hw) + kx, y4 = sp(hh - yb) - ky, dx = sp(B[6] * f) + sp(B[0]) * x4 + sp(B[3]) * y4, dy = sp(B[7] * f) + sp(B[1]) * x4 + sp(B[4]) * y4, dz = sp(B[8] * f) + sp(B[2]) * x4 + sp(B[5]) * y4, ih = sp(1) / root4(dx * dx + dz * dz + sp(1e-9f)), az = wrap4(atan24(dx, -dz) - sp(p[F_AZ0]));
    f4 u, v, r, t; where4(c, dx, dy, dz, ih, az, qn, &u, &v); where4(c, dx, dy, dz, ih, az, sp(far), &r, &t);
    const float per = 1 / maxf(maxf(maxf(qn[0], qn[1]), maxf(qn[2], qn[3])) - far, 1e-9f); const int thr = dcode(1 / (g[0] * 0.55f + far * 0.45f));
    // most cells near an outline still lie wholly on one side of it
    {
      const int u0 = (int)minf(minf(u[0], u[1]), minf(u[2], u[3])) >> 3, u1 = (int)(maxf(maxf(u[0], u[1]), maxf(u[2], u[3])) + 1.5f) >> 3, v0 = (int)minf(minf(v[0], v[1]), minf(v[2], v[3])) >> 3, v1 = (int)(maxf(maxf(v[0], v[1]), maxf(v[2], v[3])) + 1.5f) >> 3; int lo = 255, hi = 0;
      if (u1 - u0 < 4 && v1 - v0 < 4) {
        for (int b = v0; b <= v1; b++) for (int a = u0; a <= u1; a++) { const int k = span[b * bw + a]; lo = mini(lo, k >> 8); hi = maxi(hi, k & 255); }
        if (lo >= thr) { cell(pol, WT, pitch, nC1 + 1, 0, out, W, xb, xe, yb, ye, FX(u[0]), FX(u[1]), FX(u[2]), FX(u[3]), FX(v[0]), FX(v[1]), FX(v[2]), FX(v[3])); continue; }
        if (hi < thr) {
          const int a0 = (int)minf(minf(r[0], r[1]), minf(r[2], r[3])) >> 3, a1 = (int)(maxf(maxf(r[0], r[1]), maxf(r[2], r[3])) + 1.5f) >> 3, b0 = (int)minf(minf(t[0], t[1]), minf(t[2], t[3])) >> 3, b1 = (int)(maxf(maxf(t[0], t[1]), maxf(t[2], t[3])) + 1.5f) >> 3; int h = 255, l = 0; if (a1 - a0 < 4 && b1 - b0 < 4) { h = 0; l = 255; for (int b = b0; b <= b1; b++) for (int a = a0; a <= a1; a++) { const int k = span[b * bw + a]; h = maxi(h, k & 255); l = mini(l, k >> 8); } }
          if (h - l < 4 && h < thr) { // background of one depth
            if (h) where4(c, dx, dy, dz, ih, az, sp(qOf[(h + maxi(l, 1)) >> 1]), &r, &t);
            cell(pol, WT, pitch, nC1 + 1, 0, out, W, xb, xe, yb, ye, FX(r[0]), FX(r[1]), FX(r[2]), FX(r[3]), FX(t[0]), FX(t[1]), FX(t[2]), FX(t[3])); continue;
          }
        }
      }
    }
    // near coordinates and the way from the far to the near ones; both are bilinear over the cell
    const int nu = FX(u[0]), nv = FX(v[0]), ux = FX(u[1] - u[0]) >> 3, vx = FX(v[1] - v[0]) >> 3, uy = FX(u[2] - u[0]) >> 3, vy = FX(v[2] - v[0]) >> 3, uc = FX(u[3] - u[2] - u[1] + u[0]) >> 6, vc = FX(v[3] - v[2] - v[1] + v[0]) >> 6;
    const int fu = FX(r[0]), fv = FX(t[0]), gx = FX(r[1] - r[0]) >> 3, hx = FX(t[1] - t[0]) >> 3, gy = FX(r[2] - r[0]) >> 3, hy = FX(t[2] - t[0]) >> 3, gc = FX(r[3] - r[2] - r[1] + r[0]) >> 6, hc = FX(t[3] - t[2] - t[1] + t[0]) >> 6;
#define ALPHA(U, V) ((u32)pol[(((V) + 32768) >> 16) * pitch + (((U) + 32768) >> 16)] >> 24)
    for (int y = yb; y < ye; y++) {
      const int t = y - yb; int U = nu + uy * t, V = nv + vy * t, E = fu + gy * t, F = fv + hy * t; const int dU = ux + uc * t, dV = vx + vc * t, dE = gx + gc * t, dF = hx + hc * t; int* q = out + y * W + xb;
      for (int x = xb; x < xe; x++, U += dU, V += dV, E += dE, F += dF, q++) {
#ifdef __wasm_simd128__
        if (x + 4 <= xe) {
          // four neighbours on one side of the outline are done together, whichever side it is
          const int k0 = (int)ALPHA(U, V) >= thr, k1 = (int)ALPHA(U + dU, V + dV) >= thr, k2 = (int)ALPHA(U + dU * 2, V + dV * 2) >= thr, k3 = (int)ALPHA(U + dU * 3, V + dV * 3) >= thr, near4_ = k0 & k1 & k2 & k3; int a = U, b = V, da = dU, db = dV, ok = near4_;
          if (!(k0 | k1 | k2 | k3)) {
            const int z = ALPHA(E, F), y = ALPHA(E + dE * 3, F + dF * 3);
            if (z - y < 3 && y - z < 3) { const float w = z ? clampf((qOf[z] - far) * per, 0, 1) : 0; a = E + (int)((U - E) * w); b = F + (int)((V - F) * w); da = dE + (int)((dU - dE) * w); db = dF + (int)((dV - dF) * w); ok = 1; }
          }
          if (ok) {
            v128_t m[4], all = wasm_i32x4_splat(0);
            for (int j = 0; j < 4; j++, a += da, b += db) { const int* p_ = pol + (b >> 16) * pitch + (a >> 16); const v128_t s = wasm_v128_load64_lane(p_ + pitch, wasm_v128_load64_zero(p_), 1), *w = (const v128_t*)((const u8*)WT + ((((a >> 8) & 240) | ((b >> 12) & 15)) << 5)); all = wasm_u8x16_max(all, s); m[j] = wasm_i16x8_add(wasm_i16x8_mul(wasm_u16x8_extend_low_u8x16(s), w[0]), wasm_i16x8_mul(wasm_u16x8_extend_high_u8x16(s), w[1])); }
            if (near4_ || !wasm_v128_any_true(wasm_i32x4_ge(wasm_u32x4_shr(all, 24), wasm_i32x4_splat(thr)))) {
              wasm_v128_store(q, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_u16x8_shr(JOIN(m[0], m[1]), 8), wasm_u16x8_shr(JOIN(m[2], m[3]), 8)), wasm_i32x4_splat(0xff000000)));
              x += 3; q += 3; U += dU * 3; V += dV * 3; E += dE * 3; F += dF * 3; continue;
            }
          }
        }
#endif
        const int* P = pol + (V >> 16) * pitch + (U >> 16);
        if ((int)ALPHA(U, V) >= thr) { *q = ONE(P, V, U); continue; }
        // not on the crest: place the background by its own distance; what the pass never saw is filled from beside the crest
        const int z = ALPHA(E, F); int a = E, b = F; if (z) { const float w = clampf((qOf[z] - far) * per, 0, 1); a += (int)((U - E) * w); b += (int)((V - F) * w); }
        P = pol + (b >> 16) * pitch + (a >> 16); const int *S = P + pitch, t0 = (u32)P[0] >> 24 < (u32)thr, t1 = (u32)P[1] >> 24 < (u32)thr, t2 = (u32)S[0] >> 24 < (u32)thr, t3 = (u32)S[1] >> 24 < (u32)thr;
        *q = (t0 & t1 & t2 & t3) ? ONE(P, b, a) : 0xff000000 | (t0 ? P[0] : t1 ? P[1] : t2 ? S[0] : t3 ? S[1] : pol[((V + 32768) >> 16) * pitch + ((U + 32768) >> 16)]);
      }
    }
  }
}
/** A worker's columns, turned into rows `pitch` texels apart. */
X(turn)(const int* S, int stride, int n, int* D, int pitch) {
  for (int c0 = 0; c0 < n; c0 += 32) for (int r = 0, cn = mini(32, n - c0); r + 4 <= stride; r += 4) {
    int c = 0; int* d = D + r * pitch + c0; const int* s = S + c0 * stride + r;
#ifdef __wasm_simd128__
    for (; c + 4 <= cn; c += 4) {
      const v128_t a = wasm_v128_load(s + c * stride), b = wasm_v128_load(s + (c + 1) * stride), e = wasm_v128_load(s + (c + 2) * stride), g = wasm_v128_load(s + (c + 3) * stride), p = wasm_i32x4_shuffle(a, b, 0, 4, 1, 5), q = wasm_i32x4_shuffle(e, g, 0, 4, 1, 5), u = wasm_i32x4_shuffle(a, b, 2, 6, 3, 7), v = wasm_i32x4_shuffle(e, g, 2, 6, 3, 7);
      wasm_v128_store(d + c, wasm_i64x2_shuffle(p, q, 0, 2)); wasm_v128_store(d + pitch + c, wasm_i64x2_shuffle(p, q, 1, 3)); wasm_v128_store(d + 2 * pitch + c, wasm_i64x2_shuffle(u, v, 0, 2)); wasm_v128_store(d + 3 * pitch + c, wasm_i64x2_shuffle(u, v, 1, 3));
    }
#endif
    for (; c < cn; c++) for (int k = 0; k < 4; k++) d[k * pitch + c] = s[c * stride + k];
  }
}
/** Puts blocks [from, to) of a share where they belong in the whole picture. */
X(place)(const int* S, int sp, int* D, int dp, int rows, const int* bl, int n) {
  for (int r = 0; r < rows; r++) for (int i = 0, c = 0; i < n; i += 2) { const int a = bl[i], w = bl[i + 1] - a; const int* s = S + r * sp + c; int *d = D + r * dp + a, k = 0; for (; k + 4 <= w; k += 4) *(i4_u*)(d + k) = *(const i4_u*)(s + k); for (; k < w; k++) d[k] = s[k]; c += (w + 7) & ~7; }
}
/** Repeats the first column after the last one of a full circle. */
X(seam)(int* D, int pitch, int nC, int rows) { for (int r = 0; r < rows; r++) D[r * pitch + nC] = D[r * pitch]; }
/** Bilinear resample of the polar buffer to the screen, 16.16 fixed point. Cells over smooth sky, haze and cloud are filled from their corners. */
X(warp)(Ctx* c, int gw, int gh, int gs, int W, int H, const float* G) {
  const float *U = PTR(float, I_GU), *V = PTR(float, I_GV), *p = c->F; const int *pol = PTR(int, I_POL), stride = c->I[I_STRIDE], pitch = c->I[I_PITCH], nC = c->I[I_NC], pole = c->I[I_POLE], fh = (stride + 7) >> 3; int* out = PTR(int, I_OUT); const u8* FL = PTR(u8, I_FLT); const s8* WT = PTR(s8, I_WTAB); const float pxs = p[F_PXS], pys = p[F_PYS], hC = nC * 0.5f;
  for (int j = 0; j < gh - 1; j++) for (int i = 0; i < gw - 1; i++) {
    if (G && G[(j * gw + i) * 2] > 0) continue; const int o = j * gs + i, xb = i * 8, xe = mini(W, xb + 8), yb = j * 8, ye = mini(H, yb + 8); float a = U[o], b = U[o + 1], e = U[o + gs], d = U[o + gs + 1]; const float va = V[o], vb = V[o + 1], vc = V[o + gs], vd = V[o + gs + 1];
    if (pole) {
      a += nC; b += nC; e += nC; d += nC; if (b - a > hC) b -= nC; else if (a - b > hC) b += nC; if (e - a > hC) e -= nC; else if (a - e > hC) e += nC; if (d - a > hC) d -= nC; else if (a - d > hC) d += nC;
      const float lo = minf(minf(a, b), minf(e, d)); if (lo < 0) { a += nC; b += nC; e += nC; d += nC; }
      if (pxs > xb - 12 && pxs < xe + 12 && pys > yb - 12 && pys < ye + 12) { // the azimuths all meet here: too curved for a mesh cell, so every pixel is looked up on its own
        const float *B = p + F_VB, *iD = PTR(float, I_IDP), f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f, a0 = p[F_AZ0], uS = p[F_US], vS = p[F_VS], rB = c->I[I_RB], sg = pole;
        // height of the ground (or cloud) at the pole, read a few rows away from it, gives the parallax
        const int far = clampf(pole < 0 ? 14 : stride - 16, 0, stride - 2); const float vm = (far + rB) / vS - 2, sl = absf(vm) > 1 ? 1 / maxf(0.0005f, 2 - absf(vm)) : absf(vm), hp = maxf(4, sl / (iD[far >> 2] + 1e-6f)), hn = maxf(3, hp - sg * p[F_DY]);
        for (int y = yb; y < ye; y++) for (int x = xb; x < xe; x++) {
          const float X = x + 0.5f - hw, Y = hh - (y + 0.5f), dx = B[6] * f + B[0] * X + B[3] * Y, dy = B[7] * f + B[1] * X + B[4] * Y, dz = B[8] * f + B[2] * X + B[5] * Y, t = hn / maxf(1e-3f, sg * dy), wx = dx * t + p[F_DX], wz = dz * t + p[F_DZ], s = hp / sqrf(wx * wx + wz * wz + 1e-3f), v = clampf((sg * (s > 1 ? 2 - 1 / s : s) + 2) * vS - rB, 0, stride - 2.02f);
          float u = atan22(wx, -wz) * uS - p[F_C0] + nC * 2; int iu = (int)u, fu = (int)((u - iu) * 16); while (iu >= nC) iu -= nC; const int iv = (int)v; const int* P = pol + iv * pitch + iu; out[y * W + x] = bil(P, P + pitch, (int)((v - iv) * 16), fu);
        }
        (void)a0; continue;
      }
    }
#ifdef __wasm_simd128__
    const float eu = maxf(absf(a - d), absf(b - e)), ev = maxf(absf(va - vd), absf(vb - vc));
    if (eu < 13 && ev < 13 && xe - xb == 8 && ye - yb == 8) {
      int cu = (int)((a + b + e + d) * 0.25f); while (cu >= nC) cu -= nC; const int cv = (int)((va + vb + vc + vd) * 0.25f);
      if (FL[(cu >> 3) * fh + (cv >> 3)]) {
        v128_t m0, m1, m2, m3; TAKE(m0, FX(a), FX(va)); TAKE(m1, FX(b), FX(vb)); TAKE(m2, FX(e), FX(vc)); TAKE(m3, FX(d), FX(vd));
        const v128_t up = wasm_u16x8_shr(JOIN(m0, m1), 2), dn = wasm_u16x8_shr(JOIN(m2, m3), 2), dy = wasm_i16x8_shr(wasm_i16x8_sub(dn, up), 3), full = wasm_i32x4_splat(0xff000000), k1 = wasm_i16x8_const(0, 0, 0, 0, 1, 1, 1, 1), two = wasm_i16x8_splat(32); v128_t lr = up;
        for (int y = 0; y < 8; y++, lr = wasm_i16x8_add(lr, dy)) {
          const v128_t L = wasm_i64x2_shuffle(lr, lr, 0, 0), R = wasm_i64x2_shuffle(lr, lr, 1, 1), st = wasm_i16x8_shr(wasm_i16x8_sub(R, L), 3), s2 = wasm_i16x8_shl(st, 1), p0 = wasm_i16x8_add(wasm_i16x8_add(L, two), wasm_i16x8_mul(st, k1)), p1 = wasm_i16x8_add(p0, s2), p2 = wasm_i16x8_add(p1, s2), p3 = wasm_i16x8_add(p2, s2); int* q = out + (yb + y) * W + xb;
          wasm_v128_store(q, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_i16x8_shr(p0, 6), wasm_i16x8_shr(p1, 6)), full)); wasm_v128_store(q + 4, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_i16x8_shr(p2, 6), wasm_i16x8_shr(p3, 6)), full));
        }
        continue;
      }
    }
#endif
    if (pole) cell(pol, WT, pitch, nC, 1, out, W, xb, xe, yb, ye, FX(a), FX(b), FX(e), FX(d), FX(va), FX(vb), FX(vc), FX(vd)); else cell(pol, WT, pitch, nC, 0, out, W, xb, xe, yb, ye, FX(a), FX(b), FX(e), FX(d), FX(va), FX(vb), FX(vc), FX(vd));
  }
}

#ifdef __wasm_simd128__
#define AV(a, b) wasm_u8x16_avgr(a, b)
#endif
IN int mix8(int a, int b, int w) { return (((a & M) * (8 - w) + (b & M) * w) >> 3 & M) | (((((a >> 8) & M) * (8 - w) + ((b >> 8) & M) * w) >> 3 & M) << 8); }
/** One display row from two rows of a smaller picture: weight w/8 of b, then stretched 2 -> 4 or 2 -> 3 pixels. T holds the blended row with a pixel to spare at both ends. */
IN void stretch(const int* a, const int* b, int w, int* T, int sw, int* o, int W, int two) {
  int i = 0;
#ifdef __wasm_simd128__
  for (; i < sw; i += 4) { const v128_t x = wasm_v128_load(a + i), y = wasm_v128_load(b + i), h = AV(x, y); wasm_v128_store(T + i, w == 4 ? h : w == 2 ? AV(x, h) : AV(x, AV(x, h))); }
#else
  for (; i < sw; i++) T[i] = mix8(a[i], b[i], w);
#endif
  T[-1] = T[0]; T[sw] = T[sw - 1]; int x = 0; i = 0;
#ifdef __wasm_simd128__
  if (two) for (; x + 8 <= W; x += 8, i += 4) { const v128_t v = wasm_v128_load(T + i), l = wasm_v128_load(T + i - 1), r = wasm_v128_load(T + i + 1), e = AV(v, AV(v, l)), d = AV(v, AV(v, r)); wasm_v128_store(o + x, wasm_i32x4_shuffle(e, d, 0, 4, 1, 5)); wasm_v128_store(o + x + 4, wasm_i32x4_shuffle(e, d, 2, 6, 3, 7)); }
  else for (; x + 8 <= W; x += 6, i += 4) { const v128_t v = wasm_v128_load(T + i), l = wasm_v128_load(T + i - 1), r = wasm_v128_load(T + i + 1), h = AV(v, r), e = AV(v, AV(v, AV(v, l))), d = AV(v, AV(v, h)), t = wasm_i32x4_shuffle(e, h, 0, 4, 2, 6); wasm_v128_store(o + x, wasm_i32x4_shuffle(t, d, 0, 1, 5, 2)); wasm_v128_store(o + x + 4, wasm_i32x4_shuffle(t, d, 3, 7, 3, 7)); }
#endif
  for (; x < W; x++) { if (two) { const int k = x >> 1; o[x] = mix8(T[k], T[x & 1 ? k + 1 : k - 1], 2); } else { const int k = x / 3 * 2, m = x % 3; o[x] = m == 0 ? mix8(T[k], T[k - 1], 1) : m == 1 ? mix8(T[k], T[k + 1], 4) : mix8(T[k + 1], T[k + 2], 1); } o[x] |= 0xff000000; }
}
/** Grows the sw x sh picture at `src` to W x H: twice the size, or half as big again. */
X(grow)(const int* src, int sw, int sh, int* out, int W, int H, int* T, int two) {
  for (int y = 0; y < H; y++) {
    int k, n, w; if (two) { k = y >> 1; n = y & 1 ? k + 1 : k - 1; w = 2; } else { const int m = y % 3; k = y / 3 * 2 + (m == 2); n = m == 0 ? k - 1 : k + 1; w = m == 1 ? 4 : 1; }
    k = mini(k, sh - 1); n = maxi(0, mini(n, sh - 1)); stretch(src + k * sw, src + n * sw, w, T + 4, sw, out + y * W, W, two);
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
    const u16* G2 = PTR(u16, I_HM + 2); const float hT = p[F_HMAX] + 40;
    float t = t0 + 4, iC = 1, iL = 1; int lv = -1, nV = 512, nL = LN, fine = 0, miss = 0;
    for (int n = 0; n < 210 && t < t1; n++) {
      const int l = t < 5500 ? 0 : t < 19000 ? 1 : 2;
      if (l != lv) { lv = l; const int q = l > 1; V = PTR(u8, I_VOL + l); L = PTR(u8, I_LGT + q); nV = 512 >> l; nL = LN >> q; iC = nV / CTILE; iL = nL / CTILE; }
      float dt = minf(maxf(t * gr, 46), lim); if (fine) dt *= 0.45f + 0.75f * (1 - T);
      const float wx = X0 + dx * t, wz = Z0 + dz * t;
      const int oc = occ[((int)(wz * iO) & 127) * LN + ((int)(wx * iO) & 127)]; if (oc >= 128) { t += maxf(dt, (oc - 128) * 192.f + 60); fine = 0; continue; }
      const float wy = CY + dy * t, y = (wy - cb) * iY - 0.5f;
      if (wy < hT && G2) { // 96 m relief is plenty to stop fog from shining through a hillside
        const float gx = (p[0] + dx * t) * (1 / 96.f) + 1023.625f, gz = (p[2] + dz * t) * (1 / 96.f) + 1023.625f; const int i = (int)gx, j = (int)gz, x0 = i & 511, x1 = (i + 1) & 511, z0 = j & 511, z1 = (j + 1) & 511; const float fx = gx - i, fz = gz - j, a = G2[TU16(x0, z0, 9)], b = G2[TU16(x1, z0, 9)], e = G2[TU16(x0, z1, 9)], g = G2[TU16(x1, z1, 9)], u = a + (b - a) * fx, v = e + (g - e) * fx;
        if (wy + t * t * CURV < (u + (v - u) * fz) * HS - HO) break;
      } const int iy = y < 0 ? 0 : (int)y; if (iy >= CH - 1 || iy > oc) { t += maxf(dt, minf(lim, 130)); fine = 0; continue; }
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
    if (p[AU] > 0.01f && dy > 0.02f) {
      // aurora: six slices through folded curtains, green at the hem, violet at the top
      const i8* N = PTR(i8, I_WISP); const float t = p[AUT], ih = 1 / (dy + 0.12f), X1 = dx * ih, Z1 = dz * ih; f4 A = sp(0);
      for (int k = 0; k < 6; k++) {
        const float h = 1 + k * 0.17f, x = X1 * h * 21 + 1024 + t * 0.32f, z = Z1 * h * 21 + 1024, w = wisp2(N, x * 0.42f + 3 * t * 0.05f, z * 0.42f) * 0.06f, r = wisp2(N, x + w * 1.7f, z * 0.34f + w) * 0.0078f, g = r > 0 ? r : -r, band = maxf(0, 1 - g * 6.2f), ray = 0.55f + 0.0045f * wisp2(N, x * 5.1f + w * 3, z * 0.22f + t * 0.2f), f = k * 0.2f;
        A += (f4){ 0.05f + 0.5f * f * f, 0.85f * (1 - f) + 0.04f, 0.34f + 0.42f * f, 0 } * sp(band * band * maxf(0, ray) * (1 - 0.72f * f));
      }
      B += A * sp(p[AU] * minf(1, dy * 5) * (1 - 0.55f * dy));
    }
    if (p[CI] > 0.02f && dy > 0.015f && CY < 9300) {
      const float t = (9600 - CY) / dy;
      if (t < 160000) { const u8* R = PTR(u8, I_CIR); const float x = (p[0] + dx * t + p[WX] * 2) * (1 / 150.f) + 65536, y = (p[2] + dz * t) * (1 / 150.f) + 65536; const int ix = (int)x, iy = (int)y; const float fx = x - ix, fy = y - iy, a = R[(iy & 255) << 8 | (ix & 255)], b = R[(iy & 255) << 8 | ((ix + 1) & 255)], d = R[((iy + 1) & 255) << 8 | (ix & 255)], e = R[((iy + 1) & 255) << 8 | ((ix + 1) & 255)];
        al = ((a + (b - a) * fx) * (1 - fy) + (d + (e - d) * fx) * fy) * 0.0034f * p[CI] * minf(1, (160000 - t) * (1 / 80000.f)) * minf(1, dy * 9); B = B * sp(1 - al) + V3(CC) * sp(al * (0.5f + 0.05f * hf)) + V3(AM) * sp(al * 0.3f); }
    }
    C += B * sp(T); T2 = T * (1 - al);
  }
  if (p[LVG] > 0.002f && op > 0.002f) C += (f4){ 1, 0.24f, 0.05f, 0 } * sp(p[LVG] * q[1] * op * clampf(0.55f - dy, 0, 1)); // molten rock lights the cloud base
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
/** Lets cloud depth fade out into the clear sky on all sides, so nothing tears when the picture is corrected for parallax, then softens distant cells the ray grid cannot resolve. */
X(skydilate)(Ctx* c, int a, int b, int lo, int hi) {
  const int NR = c->I[I_GNR], nj = c->I[I_GNJ]; f4 *G = PTR(f4, I_GC), *T = PTR(f4, I_TMPC); float* Z = PTR(float, I_GZ);
  a = maxi(1, a); b = mini(b, nj - 1); lo = maxi(1, lo); hi = mini(hi, NR - 1);
  for (int j = a; j < b; j++) { float* z = Z + j * NR; const f4* g = G + j * NR; for (int r = lo; r < hi; r++) if (g[r][3] > 0.965f) { const float m = maxf(absf(z[r - 1]), absf(z[r - NR])) * 0.965f; if (m > absf(z[r])) z[r] = -m; } } // borrowed depth is negative: it moves the picture but carries no cloud texture
  for (int j = b - 1; j >= a; j--) { float* z = Z + j * NR; const f4* g = G + j * NR; for (int r = hi - 1; r >= lo; r--) if (g[r][3] > 0.965f) { const float m = maxf(absf(z[r + 1]), absf(z[r + NR])) * 0.965f; if (m > absf(z[r])) z[r] = -m; } }
  // T holds the untouched previous column while this one is filtered in place
  for (int r = 0; r < NR; r++) T[r] = G[(a - 1) * NR + r];
  for (int j = a; j < b; j++) {
    f4 *g = G + j * NR, up = g[lo - 1]; const float* z = Z + j * NR;
    for (int r = lo; r < hi; r++) { const f4 m = g[r], s = (up + g[r + 1] + T[r] + g[r + NR]) * sp(0.25f); const float w = clampf(0.62f - absf(z[r]) * 2600, 0.12f, 0.5f); g[r] = m + (s - m) * sp(w); up = m; T[r] = m; }
  }
  // the depth that steers the parallax correction has to be smooth: where it jumped from a near cloud to a far one the picture would tear
  float *S = (float*)T; const float w = 0.3f;
#define SOFT(o) { const float z = Z[o]; m += (absf(z) - m) * w; Z[o] = z < 0 ? -m : m; }
  for (int j = a; j < b; j++) { float* q = Z + j * NR; float m = absf(q[lo]); for (int o = j * NR + lo; o < j * NR + hi; o++) SOFT(o) for (int o = j * NR + hi - 1; o >= j * NR + lo; o--) SOFT(o) }
  for (int r = lo; r < hi; r++) S[r] = absf(Z[a * NR + r]);
  for (int j = a; j < b; j++) for (int r = lo; r < hi; r++) { float m = S[r]; const int o = j * NR + r; SOFT(o) S[r] = m; }
  for (int j = b - 1; j >= a; j--) for (int r = lo; r < hi; r++) { float m = S[r]; const int o = j * NR + r; SOFT(o) S[r] = m; }
}
/** Clouds as the sea sees them: 128 azimuths x RN elevations. */
X(mirror)(Ctx* c, int a, int b) {
  const float* p = c->F; f4* R = PTR(f4, I_RCL); const float y0 = minf(p[1], 40);
  for (int j = a; j < b; j++) for (int i = 0; i < RN; i++) {
    const float t = i * (1.f / (RN - 1)), v = 2 * t * t, sl = v > 1 ? 1 / maxf(0.02f, 2 - v) : maxf(0.008f, v), k = 1 / sqrf(1 + sl * sl), az = j * (6.28318531f / 128), dx = sinf1(az) * k, dy = sl * k, dz = -sinf1(az + 1.57079633f) * k; float q[5]; cloudray(c, y0, dx, dy, dz, 0.05f, q);
    const float mu = dx * p[LD] + dy * p[LD + 1] + dz * p[LD + 2], g1 = 1.5376f - 1.48f * mu, op = 1 - q[2], f = op > 0.002f ? exp1(q[3] * 3.2e-5f) : 0;
    f4 C = (V3(CC) * sp(q[0] * (0.8f + 0.02488f / (g1 * sqrf(g1)))) + V3(AM) * sp(q[1] * 0.92f) + V3(AG) * sp(0.5f * op)) * sp(f); C[3] = 1 - op * f; R[j * RN + i] = C;
  }
  // waves smear a reflection sideways too
  if (a == 0 && b == 128) for (int i = 0; i < RN; i++) { const f4 first = R[i]; f4 prev = R[127 * RN + i]; for (int j = 0; j < 128; j++) { const f4 m = R[j * RN + i], n = j == 127 ? first : R[(j + 1) * RN + i]; R[j * RN + i] = m * sp(0.4f) + (prev + n) * sp(0.3f); prev = m; } }
}
/** Foreground wins: every coarse depth cell takes the nearest depth around it, so a ridge line moves in one piece when the picture is corrected for parallax. */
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
/** n premultiplied pixels over n others, tinted: channel multipliers 0..256. */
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

// ── effects: smoke, fire, glows, vapour and ground decals, painted straight into the picture ──
/**
 * One tinted sprite under the canvas-style matrix [a b c d e f] (texture to screen), over (or, flag 1, added to) W x H
 * pixels. Texels are premultiplied; r g b are 0..255, al 0..256. Flag 2: nothing lives outside the inscribed circle.
 * `span`, if given, holds the first and last texel of every row that is not empty.
 */
X(blit)(int* out, int W, int H, const int* tex, int pitch, int tw, int th, const s8* WT, float a, float b, float c, float d, float e, float f, int r, int g, int bl, int al, int flags, const u16* span) {
  const float det = a * d - b * c; if (absf(det) < 1e-7f || al < 1) return; const float q = 1 / det, ux = d * q, uy = -c * q, vx = -b * q, vy = a * q;
  const float cx = a * tw * 0.5f + c * th * 0.5f + e, cy = b * tw * 0.5f + d * th * 0.5f + f, ex = (absf(a) * tw + absf(c) * th) * 0.5f, ey = (absf(b) * tw + absf(d) * th) * 0.5f;
  if (cx + ex < 0 || cy + ey < 0 || cx - ex > W || cy - ey > H) return;
  const int y0 = (int)maxf(0, cy - ey), y1 = (int)minf(H, cy + ey + 1), add = flags & 1; const float um = tw - 1.02f, vm = th - 1.02f, x0 = maxf(0, cx - ex), x1 = minf(W, cx + ex + 1);
  const int mr = r * al / 255, mg = g * al / 255, mb = bl * al / 255;
#ifdef __wasm_simd128__
  const v128_t mul = wasm_i16x8_make(mr, mg, mb, al, mr, mg, mb, al), full = wasm_i32x4_splat(0xff000000), k256 = wasm_i16x8_splat(256);
#endif
  for (int y = y0; y < y1; y++) {
    const float Y = y + 0.5f - f, u0 = ux * (0.5f - e) + uy * Y - 0.5f, v0 = vx * (0.5f - e) + vy * Y - 0.5f; float lo = x0, hi = x1;
    // the stretch of this row that lies on the sprite
#define SPAN(o, s, m) if (absf(s) > 1e-7f) { const float i_ = 1 / (s), p_ = (0.f - (o)) * i_, q_ = ((m) - (o)) * i_; lo = maxf(lo, minf(p_, q_)); hi = minf(hi, maxf(p_, q_)); } else if ((o) < 0 || (o) > (m)) continue;
    SPAN(u0, ux, um) SPAN(v0, vx, vm)
    if (flags & 2) { const float t = (y + 0.5f - cy) / ey, h = 1 - t * t; if (h <= 0) continue; const float w = ex * sqrf(h); lo = maxf(lo, cx - w); hi = minf(hi, cx + w); }
    if (span && absf(ux) > 0.02f) {
      // only the stretch in which the rows of texels this line passes through hold anything
      const float va = v0 + vx * lo, vb = v0 + vx * hi; const int ra = maxi(0, (int)minf(va, vb)), rb = mini(th - 1, (int)maxf(va, vb) + 1);
      if (rb - ra < 40) { int s0 = 65535, s1 = -1; for (int k = ra; k <= rb; k++) if (span[k * 2 + 1] >= span[k * 2]) { s0 = mini(s0, span[k * 2]); s1 = maxi(s1, span[k * 2 + 1]); } if (s1 < 0) continue; const float i_ = 1 / ux, p_ = (s0 - 1.f - u0) * i_, q_ = (s1 + 1.f - u0) * i_; lo = maxf(lo, minf(p_, q_)); hi = minf(hi, maxf(p_, q_)); }
    }
    int x = (int)lo, n = (int)hi; if (x < lo) x++; if (n > W) n = W; if (x >= n) continue;
    const int du = (int)(ux * 65536.f), dv = (int)(vx * 65536.f), uM = (int)(um * 65536.f), vM = (int)(vm * 65536.f); int u = (int)((u0 + ux * x) * 65536.f), v = (int)((v0 + vx * x) * 65536.f); int* o = out + y * W;
#ifdef __wasm_simd128__
#define TEX(m, u, v) { const int uu = maxi(0, mini(uM, u)), vv = maxi(0, mini(vM, v)); PICK(m, tex + (vv >> 16) * pitch + (uu >> 16), (((uu >> 8) & 240) | ((vv >> 12) & 15)) << 5) }
    if (x + 4 <= n) {
      // the span keeps every sample inside the texture, so four of them are found at once and need no clamping
      const v128_t ramp = wasm_i32x4_const(0, 1, 2, 3), pt = wasm_i32x4_splat(pitch), d4 = wasm_i32x4_splat(du * 4), e4 = wasm_i32x4_splat(dv * 4), zero = wasm_i32x4_splat(0); v128_t U = wasm_i32x4_add(wasm_i32x4_splat(u), wasm_i32x4_mul(wasm_i32x4_splat(du), ramp)), V = wasm_i32x4_add(wasm_i32x4_splat(v), wasm_i32x4_mul(wasm_i32x4_splat(dv), ramp));
      for (; x + 4 <= n; x += 4, u += 4 * du, v += 4 * dv, U = wasm_i32x4_add(U, d4), V = wasm_i32x4_add(V, e4)) {
        const v128_t U_ = wasm_i32x4_max(zero, wasm_i32x4_min(U, wasm_i32x4_splat(uM))), V_ = wasm_i32x4_max(zero, wasm_i32x4_min(V, wasm_i32x4_splat(vM))), ad = wasm_i32x4_shl(wasm_i32x4_add(wasm_i32x4_shr(U_, 16), wasm_i32x4_mul(wasm_i32x4_shr(V_, 16), pt)), 2), wi = wasm_i32x4_shl(wasm_v128_or(wasm_v128_and(wasm_i32x4_shr(U_, 8), wasm_i32x4_splat(240)), wasm_v128_and(wasm_u32x4_shr(V_, 12), wasm_i32x4_splat(15))), 5);
        const long long a0 = wasm_i64x2_extract_lane(ad, 0), a1 = wasm_i64x2_extract_lane(ad, 1), w0 = wasm_i64x2_extract_lane(wi, 0), w1 = wasm_i64x2_extract_lane(wi, 1); v128_t m0, m1, m2, m3; const u8* B_ = (const u8*)tex;
        PICK(m0, (const int*)(B_ + (int)a0), w0) PICK(m1, (const int*)(B_ + (int)(a0 >> 32)), w0 >> 32) PICK(m2, (const int*)(B_ + (int)a1), w1) PICK(m3, (const int*)(B_ + (int)(a1 >> 32)), w1 >> 32)
        const v128_t s0 = wasm_u16x8_shr(wasm_i16x8_mul(wasm_u16x8_shr(JOIN(m0, m1), 8), mul), 8), s1 = wasm_u16x8_shr(wasm_i16x8_mul(wasm_u16x8_shr(JOIN(m2, m3), 8), mul), 8); if (!wasm_v128_any_true(wasm_v128_or(s0, s1))) continue;
        const v128_t D = wasm_v128_load(o + x), D0 = wasm_u16x8_extend_low_u8x16(D), D1 = wasm_u16x8_extend_high_u8x16(D); v128_t R0, R1;
        if (add) { R0 = wasm_i16x8_add(D0, s0); R1 = wasm_i16x8_add(D1, s1); }
        else { const v128_t A0 = wasm_i16x8_shuffle(s0, s0, 3, 3, 3, 3, 7, 7, 7, 7), A1 = wasm_i16x8_shuffle(s1, s1, 3, 3, 3, 3, 7, 7, 7, 7); R0 = wasm_i16x8_add(s0, wasm_u16x8_shr(wasm_i16x8_mul(D0, wasm_i16x8_sub(k256, wasm_i16x8_add(A0, wasm_u16x8_shr(A0, 7)))), 8)); R1 = wasm_i16x8_add(s1, wasm_u16x8_shr(wasm_i16x8_mul(D1, wasm_i16x8_sub(k256, wasm_i16x8_add(A1, wasm_u16x8_shr(A1, 7)))), 8)); }
        wasm_v128_store(o + x, wasm_v128_or(wasm_u8x16_narrow_i16x8(R0, R1), full));
      }
    }
    for (; x + 2 <= n; x += 2, u += 2 * du, v += 2 * dv) {
      v128_t m0, m1; TEX(m0, u, v) TEX(m1, u + du, v + dv) const v128_t s = wasm_u16x8_shr(wasm_i16x8_mul(wasm_u16x8_shr(JOIN(m0, m1), 8), mul), 8);
      if (!wasm_v128_any_true(s)) continue;
      const v128_t D = wasm_u16x8_load8x8(o + x); v128_t R;
      if (add) R = wasm_i16x8_add(D, s); else { const v128_t A = wasm_i16x8_shuffle(s, s, 3, 3, 3, 3, 7, 7, 7, 7); R = wasm_i16x8_add(s, wasm_u16x8_shr(wasm_i16x8_mul(D, wasm_i16x8_sub(k256, wasm_i16x8_add(A, wasm_u16x8_shr(A, 7)))), 8)); }
      wasm_v128_store64_lane(o + x, wasm_v128_or(wasm_u8x16_narrow_i16x8(R, R), full), 0);
    }
#endif
    for (; x < n; x++, u += du, v += dv) {
      const int uu = maxi(0, mini(uM, u)), vv = maxi(0, mini(vM, v)), *P = tex + (vv >> 16) * pitch + (uu >> 16), fu = (uu >> 12) & 15, fv = (vv >> 12) & 15, w3 = fu * fv, w1 = (fu << 4) - w3, w2 = (fv << 4) - w3, w0 = 256 - w1 - w2 - w3, p0 = P[0], p1 = P[1], p2 = P[pitch], p3 = P[pitch + 1];
#define CH1(s) ((((p0 >> s) & 255) * w0 + ((p1 >> s) & 255) * w1 + ((p2 >> s) & 255) * w2 + ((p3 >> s) & 255) * w3) >> 8)
      const int A = (CH1(24) * al) >> 8, k = add ? 256 : 256 - A - (A >> 7), D = o[x];
      o[x] = 0xff000000 | mini(255, ((CH1(0) * mr) >> 8) + (((D & 255) * k) >> 8)) | (mini(255, ((CH1(8) * mg) >> 8) + ((((D >> 8) & 255) * k) >> 8)) << 8) | (mini(255, ((CH1(16) * mb) >> 8) + ((((D >> 16) & 255) * k) >> 8)) << 16);
    }
  }
}

// ── instruments: symbols, lettering and veils, laid over the finished picture ─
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
/** First and last texel of every row that is not empty; first > last where none is. */
X(spans)(const int* p, int w, int h, u16* s) { for (int y = 0; y < h; y++, p += w, s += 2) { int a = 0, b = w - 1; while (a < w && !p[a]) a++; while (b > a && !p[b]) b--; s[0] = a; s[1] = a < w ? b : 0; if (a >= w) s[0] = 1; } }
/** Straight to premultiplied alpha. */
X(premul)(int* p, int n) { for (int i = 0; i < n; i++) { const u32 v = p[i], a = v >> 24, k = a + (a >> 7); if (a != 255) p[i] = a ? (a << 24) | (((v & M) * k >> 8) & M) | (((v & 0xff00) * k >> 8) & 0xff00) : 0; } }
#define TOI16(a, b) wasm_i16x8_narrow_i32x4(wasm_i32x4_trunc_sat_f32x4((v128_t)(a)), wasm_i32x4_trunc_sat_f32x4((v128_t)(b)))
/** Edge tint for greyout, redout and canopy mist: nothing in the middle, `a` in the corners; or everywhere alike. T: scratch for two rows of the coarse grid. */
X(veil)(int* out, int W, int H, int col, float a, int even, float* T) {
  const int gw = ((W + 7) >> 3) + 1; float *A = T, *B = T + gw; RGBF(c, col); const f4 ramp = { 0, 0.125f, 0.25f, 0.375f };
  for (int j = 0; j * 8 < H + 8; j++) {
    float* t = A; A = B; B = t;
    for (int i = 0; i < gw; i++) { const float x = i * 16.f / W - 1, y = j * 16.f / H - 1, k = clampf((sqrf(x * x + y * y) - 0.34f) * 1.2195f, 0, 1); B[i] = even ? a : a * k * k * (3 - 2 * k); }
    if (j) for (int y = j * 8 - 8, e = mini(H, j * 8); y < e; y++) {
      const float f = (y & 7) * 0.125f; int* o = out + y * W;
      for (int i = 0; i + 1 < gw; i++) { const float p = A[i] + (B[i] - A[i]) * f, q = A[i + 1] + (B[i + 1] - A[i + 1]) * f; if (p + q < 0.006f) continue;
#ifdef __wasm_simd128__
        if (i * 8 + 8 <= W) {
          const v128_t K = TOI16(sp(p * 256) + sp((q - p) * 256) * ramp, sp((p + q) * 128) + sp((q - p) * 256) * ramp), C = wasm_i16x8_make(col & 255, (col >> 8) & 255, (col >> 16) & 255, 255, col & 255, (col >> 8) & 255, (col >> 16) & 255, 255), n = wasm_i16x8_splat(256); int* t = o + i * 8;
#define MIX(E, k) ({ const v128_t w_ = k; wasm_u16x8_shr(wasm_i16x8_add(wasm_i16x8_mul(E, wasm_i16x8_sub(n, w_)), wasm_i16x8_mul(C, w_)), 8); })
          const v128_t a_ = wasm_v128_load(t), b_ = wasm_v128_load(t + 4);
          wasm_v128_store(t, wasm_u8x16_narrow_i16x8(MIX(wasm_u16x8_extend_low_u8x16(a_), wasm_i16x8_shuffle(K, K, 0, 0, 0, 0, 1, 1, 1, 1)), MIX(wasm_u16x8_extend_high_u8x16(a_), wasm_i16x8_shuffle(K, K, 2, 2, 2, 2, 3, 3, 3, 3))));
          wasm_v128_store(t + 4, wasm_u8x16_narrow_i16x8(MIX(wasm_u16x8_extend_low_u8x16(b_), wasm_i16x8_shuffle(K, K, 4, 4, 4, 4, 5, 5, 5, 5)), MIX(wasm_u16x8_extend_high_u8x16(b_), wasm_i16x8_shuffle(K, K, 6, 6, 6, 6, 7, 7, 7, 7)))); continue;
        }
#endif
        const f4 k = sp(p) + sp(q - p) * ramp; const int x = i * 8; for (int h = 0; h < 8; h += 4) { f4 g = k + sp((q - p) * h * 0.125f); if (x + h >= W) break; if (x + h + 4 > W) for (int z = W - x - h; z < 4; z++) g[z] = 0; *(i4_u*)(o + x + h) = wash4(*(const i4_u*)(o + x + h), c, g, 0); } }
    }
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
#define F_JB 124
#define F_JBOX 172
#define F_JFOC 177
#define F_JCX 178
#define F_JCY 179
#define F_JSUN 180
#define F_JLOD 183
#define F_JX 184
enum { JNOZ = 13, JAB = 14, JACC = 16, JDMG = 19, JSUN = 20, JFT = 21, JFA = 24, JGLOW = 30, JCAN = 36, JRO = 39, JBURN = 40, JF0 = 43, JNX = 46, JNY = 47 };
#define ENVN 64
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
  const float foc = c->F[F_JFOC], cx = c->F[F_JCX], cy = c->F[F_JCY], noz = c->F[F_JB + JNOZ], nzx = c->F[F_JB + JNX], nzy = c->F[F_JB + JNY], bx = c->F[F_JSUN], by = c->F[F_JSUN + 1], bz = c->F[F_JSUN + 2]; float x0 = 1e9f, y0 = 1e9f, x1 = -1e9f, y1 = -1e9f, zn = 1e9f;
  for (int i = 0; i < nv; i++) {
    const int pt = prt[i]; const f4 q = P[i], n = N[i], *m = CM + pt * 4, *r = RM + pt * 3; float X = q[0], Y = q[1];
    if (q[3] > 0) { const float k = 1 + q[3] * noz, ax = X < 0 ? -nzx : nzx; X = ax + (X - ax) * k; Y = nzy + (Y - nzy) * k; }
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
  for (int pt = 0; pt < 21; pt++) if (!((hide >> pt) & 1)) for (int t = range[pt * 2], e = t + range[pt * 2 + 1]; t < e; t += 3) {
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
  const float *p = c->F, *sx = PTR(float, J_SX), *iz = PTR(float, J_IZ); const f4 *CP = PTR(f4, J_CP), *WN = PTR(f4, J_WN), *N = PTR(f4, J_NRM), *E = PTR(f4, J_ENVB), R = V3(3), U = V3(6), D = V3(9), G = V3(F_JB + JGLOW); f4 *VD = PTR(f4, J_VD), *VS = PTR(f4, J_VS); const u8* mat = PTR(u8, J_MAT); const float ro0 = p[F_JB + JRO], f00 = p[F_JB + JF0];
  for (int i = 0; i < nv; i++) {
    if (iz[i] == 0 || sx[i] < a0 || sx[i] > a1) continue;
    const f4 q = CP[i], n = WN[i]; const float l = 1 / sqrf(dt3(q, q)); const f4 v = (R * sp(q[0]) + U * sp(q[1]) + D * sp(q[2])) * sp(l); const float nv1 = maxf(0.03f, -dt3(n, v)), ao = N[i][3]; const int m = mat[i];
    const float f1 = 1 - nv1, f2 = f1 * f1, f0 = m ? F0[m] : f00, fr = f0 + (maxf(1 - (m ? RO[m] : ro0), f0) - f0) * f2 * f2 * f1;
    VD[i] = envat(E, 8, n) * sp(ao) + G; VS[i] = envat(E, 8, v + n * sp(2 * nv1)) * sp(fr * (0.25f + 0.75f * ao));
  }
}
typedef struct { int t, mat; f4 n0, n1, n2, d0, d1, d2, s0, s1, s2; float x0, y0, ux, uy, kx, ky, za, zb, zc, ua, ub, uc, wa, wb, wc; } Tri;
typedef struct { const float *sx, *sy, *iz, *uv, *lin, *g; const f4 *WN, *VD, *VS, *E; const u16* idx; const u8 *mats, *tx; int tn, lod; float ab, dmg; f4 L, sun, acc, tz, can, burn; float ro, f0; const f4 *P, *R; f4 eye, sb; float seat, clear, shift, mirror; } JS_;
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
  { const int* q = (const int*)J->tx + iv * tn + iu; const f4 e = blend4(q[0], q[1], q[tn], q[tn + 1], (int)((U - iu) * 256), (int)((V - iv) * 256)); A = (f4){ J->lin[(int)e[0]], J->lin[(int)e[1]], J->lin[(int)e[2]], 0 }; const float ac = 1 - e[3] * (1 / 122.f); if (ac > 0.004f) { A += (J->acc - A) * sp(ac); *wear = 0; } else *wear = (191.f - e[3]) * 0.0042f; }
  if (J->dmg > 0.02f) { const float fx = U * (1 << J->lod) * 0.013f, fy = V * (1 << J->lod) * 0.011f, a = fx - (int)fx, b = fy - (int)fy, m = (a < 0.5f ? a : 1 - a) * 2 + (b < 0.5f ? b : 1 - b) * 2 - 0.55f; if (m > 0) A *= sp(1 - J->dmg * 0.88f * minf(1, m)); }
  return A;
}
/** Crew and cockpit as ellipsoids around the pilot's eyes: centre, inverse radii, colour, sheen. */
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
/** Splits the light reaching a point into what the paint tints and what it mirrors. */
IN void light(const JS_* J, const Tri* T, f4 w, f4 v, float wear, float zv, f4* dif, f4* spec) {
  const f4 w0 = sp(w[0]), w1 = sp(w[1]), w2 = sp(w[2]); f4 N = T->n0 * w0 + T->n1 * w1 + T->n2 * w2; const float shd = N[3]; N *= sp(1 / sqrf(dt3(N, N) + 1e-9f)); const int mat = T->mat;
  const float vn = maxf(0.03f, -dt3(N, v)), ndl = dt3(N, J->L); f4 D = T->d0 * w0 + T->d1 * w1 + T->d2 * w2, C;
  const float g1 = 1 - vn, g2 = g1 * g1, g5 = g2 * g2 * g1; f4 tint = J->can;
  if (mat == 2) { // the canopy is a tinted mirror with a cockpit behind it
    if (J->shift > 0) tint = max4(tint + (f4){ 0.95f, -0.62f, 0.5f, 0 } * sp(J->shift * g1), sp(0.04f));
    C = envat(J->E, ENVN, v + N * sp(2 * vn)) * tint * sp(J->mirror * (0.36f + 0.62f * g5)); if (J->clear > 0.04f) C += inside(J, T, w, v, D) * (tint * sp(0.55f) + sp(0.45f)) * sp(J->clear * (1 - g5));
  } else {
    C = T->s0 * w0 + T->s1 * w1 + T->s2 * w2;
    if (mat == 0) { const float ro = J->ro + wear, g = clampf(1.2f - ro * 2.1f, 0, 0.9f); if (g > 0.03f) C = C * sp(1 - g) + envat(J->E, ENVN, v + N * sp(2 * vn)) * sp(g * (J->f0 + (maxf(1 - ro, J->f0) - J->f0) * g5) * 0.9f); }
  }
  if (ndl > 0 && shd > 0.02f) {
    const f4 H = J->L - v; const float hl = 1 / sqrf(dt3(H, H)), nh = dt3(N, H) * hl; const f4 S = J->sun * sp(shd); D += S * sp(ndl);
    if (nh > 0.5f) { const float ro = clampf((mat ? RO[mat] : J->ro) + wear, 0.06f, 1), f0 = mat ? F0[mat] : J->f0, vh = 1 + dt3(v, H) * hl, v2 = vh * vh, r2 = ro * ro, a2 = r2 * r2, dd = nh * nh * (a2 - 1) + 1, k2 = (ro + 1) * (ro + 1) * 0.125f, q = minf(14, (a2 * (f0 + (1 - f0) * v2 * v2 * vh) * 0.25f * ndl) / (dd * dd * (ndl * (1 - k2) + k2) * (vn * (1 - k2) + k2))); C += S * (mat == 2 ? tint * sp(0.8f) + sp(0.2f) : sp(1)) * sp(q); }
    // brushed skin stretches the highlight across the grain
    if (mat == 0 || mat == 3) { const float th = dt3(J->tz, H) * hl, a = maxf(0, 1 - th * th), a2 = a * a, a4 = a2 * a2, a16 = a4 * a4 * a4 * a4; C += S * sp(a16 * a16 * (mat ? 0.2f : 0.03f + J->f0 * 0.35f) * minf(1, ndl * 2)); }
  }
  if (J->ab > 0.02f) { if (zv > 0.5f && mat <= 1) C += J->burn * sp(1.6f * J->ab * minf(1, (zv - 0.5f) * 8) * 0.14f * (1.2f - absf(N[1]))); if (mat == 3) C += (J->burn * sp(0.3f) + (f4){ 0.2f, 0.05f, 0.01f, 0 }) * sp(J->ab); }
  *dif = D; *spec = C;
}
X(jetshade)(Ctx* c, int VW, int VH, int X0, int Y0, int w, int h, int S, int AW, int ax, int ay) {
  const float *p = c->F, *g = p + F_JB, foc = p[F_JFOC], ifo = 1 / foc, zn = p[F_JBOX + 4]; const u32* ib = PTR(u32, J_IB); const u16 *key = PTR(u16, J_KEY), *T8 = PTR(u16, J_TONE); int lod = log2i(maxf(1, 36.571f * zn * ifo * 1.35f)); if (lod > 5) lod = 5; if (lod < (int)p[F_JLOD]) lod = (int)p[F_JLOD];
  const JS_ J = { PTR(float, J_SX), PTR(float, J_SY), PTR(float, J_IZ), PTR(float, J_UV), PTR(float, J_LIN), g, PTR(f4, J_WN), PTR(f4, J_VD), PTR(f4, J_VS), PTR(f4, J_ENV), PTR(u16, J_IDX), PTR(u8, J_MAT), PTR(u8, J_TEX + lod), 1024 >> lod, lod, g[JAB], g[JDMG], V3(LD), V3(LC) * sp(g[JSUN]), V3(F_JB + JACC), PTR(f4, J_RM)[2], V3(F_JB + JCAN), V3(F_JB + JBURN), g[JRO], g[JF0], PTR(f4, J_POS), PTR(f4, J_RM) + 36, V3(F_JX), V3(F_JSUN), p[F_JX + 3], p[F_JX + 4], p[F_JX + 5], p[F_JX + 6] };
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
          for (int i = 0; i < 4; i++) { const int dx = i & 1, dy = i >> 1; float u1, u2; const f4 A = mt == 0 ? paint(&J, &T, bary(&T, qx - 0.5f + dx, qy - 0.5f + dy, 0), &u1, &u2) : A0; o[x + dx + dy * AW] = tone(T8, (A * D + C) * tr + fa, 128) | 0xff000000; }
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
          tot += wt[k]; TRI(id[k]); if (T.mat == 5) { sum += (J.burn * sp(1.2f) + (f4){ 0.3f, 0.12f, 0.05f, 0 }) * sp((0.03f + J.ab * 5) * wt[k]); continue; }
          float wear = 0, zv = 0; f4 D, C; const f4 b = bary(&T, qx, qy, 1), A = paint(&J, &T, b, &wear, &zv); light(&J, &T, b, v, wear, zv, &D, &C); sum += (A * D + C) * sp(wt[k]);
        }
        *O = tone(T8, sum * sp(1.f / tot) * tr + fa, 128) | ((S == 2 ? mini(255, tot * 64) : 255) << 24);
      }
    }
  }
}
