f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
R("if (dl < 0.5f) dl = 0.5f - (0.5f - dl) * 0.55f; if (dl < 0.12f) dl = 0.12f;","if (dl < 0.55f) dl = 0.55f / (1 + (0.55f - dl) * 1.7f);")
# depth code
R("typedef struct { f4 a; float dl, mv, jit; int mi; } Wall;",'''/** Distance as one byte, 16 steps per doubling, larger = nearer; 0 is the sky. It rides in the alpha of every polar texel. */
IN int dcode(float d) { union { float f; int i; } u; u.f = d; const int k = 255 - ((u.i >> 19) - (128 << 4)); return k < 1 ? 1 : k > 255 ? 255 : k; }
IN float dcodeinv(int k) { union { int i; float f; } u; if (!k) return 0; u.i = ((255 - k + (128 << 4)) << 19) + (1 << 18); return 1 / u.f; }

typedef struct { f4 a; float dl, mv, jit; int mi; } Wall;''')
R("    // a little of the edge colour past the covered span,","    for (int q = r0, e = mini(rT, r1 + 1); q < e; q++) pol[q] = (pol[q] & 0xffffff) | (dcode(dep[q]) << 24);\n    for (int q = maxi(r0, rT); q <= r1; q++) pol[q] &= 0xffffff;\n    // a little of the edge colour past the covered span,")
# sharpen: leave alpha alone; smooth depth edges
R("const v128_t kk = wasm_i16x8_splat(k), top","const v128_t kk = wasm_i16x8_const(k0_, k0_, k0_, 0, k0_, k0_, k0_, 0), top") if False else None
R("const v128_t kk = wasm_i16x8_splat(k), top","const v128_t kk = wasm_i16x8_make(k, k, k, 0, k, k, k, 0), top")
R("P[r] = mini(255, maxi(0, (m & 255) + d)) | (mini(255, maxi(0, g + d)) << 8) | (mini(255, maxi(0, ((m >> 16) & 255) + d)) << 16);\n    }","P[r] = (m & 0xff000000) | mini(255, maxi(0, (m & 255) + d)) | (mini(255, maxi(0, g + d)) << 8) | (mini(255, maxi(0, ((m >> 16) & 255) + d)) << 16);\n    }\n    if (n > a && nx) outline(prev, cur, P + stride, P, r0 + 2, mini(r1, hi[n - lc] - rB - 1) - 2);")
R("/** Limited unsharp mask on local columns","""#define LUM(c) (((c) & 255) + (((c) >> 7) & 510) + (((c) >> 16) & 255))
IN int mix2(int a, int b, int w) { return ((((a & M) * (256 - w) + (b & M) * w) >> 8) & M) | ((((a >> 8) & 255) * (256 - w) + ((b >> 8) & 255) * w) & 0xff00); }
/** Smooths outlines: wherever distance jumps between neighbours, the texel is averaged along the edge. Texture is never touched. L, C, R are three neighbouring columns before sharpening. */
static void outline(const int* L, const int* C, const int* R, int* out, int r0, int r1) {
  for (int r = r0; r < r1; r++) {
#ifdef __wasm_simd128__
    // eight rows at once: is there a jump anywhere?
    if (r + 5 < r1) { const v128_t m = wasm_v128_load(C + r), j = wasm_v128_or(wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(L + r)), wasm_u8x16_sub_sat(wasm_v128_load(L + r), m)), wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(R + r)), wasm_u8x16_sub_sat(wasm_v128_load(R + r), m))), k = wasm_v128_or(wasm_u8x16_sub_sat(m, wasm_v128_load(C + r + 1)), wasm_u8x16_sub_sat(m, wasm_v128_load(C + r - 1))), k2 = wasm_v128_or(wasm_u8x16_sub_sat(wasm_v128_load(C + r + 1), m), wasm_u8x16_sub_sat(wasm_v128_load(C + r - 1), m));
      if (!wasm_v128_any_true(wasm_v128_and(wasm_u8x16_gt(wasm_v128_or(j, wasm_v128_or(k, k2)), wasm_u8x16_splat(3)), wasm_i32x4_splat(0xff000000)))) { r += 3; continue; } }
#endif
    const int z = (u32)C[r] >> 24, zl = (u32)L[r] >> 24, zr = (u32)R[r] >> 24, zu = (u32)C[r + 1] >> 24, zd = (u32)C[r - 1] >> 24;
    if (maxi(maxi(zl, zr), maxi(zu, zd)) - z < 4 && z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue;
    const int nw = LUM(L[r + 1]), ne = LUM(R[r + 1]), sw = LUM(L[r - 1]), se = LUM(R[r - 1]); float dx = (float)((sw + se) - (nw + ne)), dy = (float)((nw + sw) - (ne + se)); // along the edge, in columns and rows
    const float m = maxf(absf(dx), absf(dy)); if (m < 24) continue; dx /= m; dy /= m;
    // two taps to either side, at half and one and a half texels; steep edges reach further along the column
    int A[4]; for (int k = 0; k < 4; k++) { const float t = (k & 1 ? 1.f : 0.5f) * (k & 2 ? -1 : 1), x = dx * t, yy = r + dy * t * (1 + absf(dy) * 0.9f); const int iy = (int)yy, w = (int)((yy - iy) * 256), side = (int)(absf(x) * 256); const int* S = x < 0 ? L : R; A[k] = mix2(mix2(C[iy], C[iy + 1], w), mix2(S[iy], S[iy + 1], w), side); }
    out[r] = (C[r] & 0xff000000) | mix2(mix2(A[0], A[2], 128), mix2(A[1], A[3], 128), 110);
  }
}
/** Limited unsharp mask on local columns""")
open(f,'w').write(s)
