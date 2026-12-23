f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
R("X(rims)(Ctx* c, Rim* out, int max, int* count) {","X(rims)(Ctx* c, Rim* out, int max, int* count, unsigned short* span) {")
R("int n = 0;\n  for (int v = 0; v + 9 <= stride; v += 8) for (int u = 0; u + 9 <= nC; u += 8) {","int n = 0; const int bw = (nC + 7) >> 3, bh = (stride + 7) >> 3; for (int i = 0; i < bw * bh; i++) span[i] = 255; // farthest and nearest code of every block; unknown until read\n  for (int v = 0; v + 9 <= stride; v += 8) for (int u = 0; u + 9 <= nC; u += 8) {")
R("const v128_t j = wasm_u32x4_shr(J, 24); if (!wasm_v128_any_true(wasm_i32x4_gt(j, wasm_i32x4_splat(3)))) continue;\n    int h4[4]","const v128_t j = wasm_u32x4_shr(J, 24);\n    int h4[4]")
R("mini(l4[2], l4[3])); (void)jump;","mini(l4[2], l4[3])); span[(v >> 3) * bw + (u >> 3)] = hi | lo << 8; (void)jump; if (!wasm_v128_any_true(wasm_i32x4_gt(j, wasm_i32x4_splat(3)))) continue;")
R("    if (jump < 4) continue;\n#endif","    span[(v >> 3) * bw + (u >> 3)] = hi | lo << 8; if (jump < 4) continue;\n#endif")
R("int gw, int gh, int W, int H, float* N) {","int gw, int gh, int W, int H, float* N, const unsigned short* span) {")
R("nC1 = c->I[I_NC] - 1; int* out","nC1 = c->I[I_NC] - 1, bw = (nC1 + 8) >> 3; const s8* WT = PTR(s8, I_WTAB); int* out")
R("    const float span = 1 / maxf(maxf(maxf(qn","    const float per = 1 / maxf(maxf(maxf(qn"); R("(qOf[z] - far) * span, 0, 1)","(qOf[z] - far) * per, 0, 1)")
R("    // near coordinates and the way from","""    // most cells near an outline still lie wholly on one side of it
    {
      const int u0 = (int)minf(minf(u[0], u[1]), minf(u[2], u[3])) >> 3, u1 = (int)(maxf(maxf(u[0], u[1]), maxf(u[2], u[3])) + 1.5f) >> 3, v0 = (int)minf(minf(v[0], v[1]), minf(v[2], v[3])) >> 3, v1 = (int)(maxf(maxf(v[0], v[1]), maxf(v[2], v[3])) + 1.5f) >> 3; int lo = 255, hi = 0;
      if (u1 - u0 < 4 && v1 - v0 < 4) {
        for (int b = v0; b <= v1; b++) for (int a = u0; a <= u1; a++) { const int k = span[b * bw + a]; lo = mini(lo, k >> 8); hi = maxi(hi, k & 255); }
        if (lo >= thr) { cell(pol, WT, pitch, nC1 + 1, 0, out, W, xb, xe, yb, ye, FX(u[0]), FX(u[1]), FX(u[2]), FX(u[3]), FX(v[0]), FX(v[1]), FX(v[2]), FX(v[3])); continue; }
        if (hi < thr) {
          const int a0 = (int)minf(minf(r[0], r[1]), minf(r[2], r[3])) >> 3, a1 = (int)(maxf(maxf(r[0], r[1]), maxf(r[2], r[3])) + 1.5f) >> 3, b0 = (int)minf(minf(t[0], t[1]), minf(t[2], t[3])) >> 3, b1 = (int)(maxf(maxf(t[0], t[1]), maxf(t[2], t[3])) + 1.5f) >> 3; int h = 255; if (a1 - a0 < 4 && b1 - b0 < 4) { h = 0; for (int b = b0; b <= b1; b++) for (int a = a0; a <= a1; a++) h = maxi(h, span[b * bw + a] & 255); }
          if (h == 0) { cell(pol, WT, pitch, nC1 + 1, 0, out, W, xb, xe, yb, ye, FX(r[0]), FX(r[1]), FX(r[2]), FX(r[3]), FX(t[0]), FX(t[1]), FX(t[2]), FX(t[3])); continue; }
        }
      }
    }
    // near coordinates and the way from""")
R("*q = bil(P, P + pitch, (V >> 12) & 15, (U >> 12) & 15); continue; }","*q = ONE(P, V, U); continue; }")
R("*q = (t0 & t1 & t2 & t3) ? bil(P, S, (b >> 12) & 15, (a >> 12) & 15) :","*q = (t0 & t1 & t2 & t3) ? ONE(P, b, a) :")
R("/** Draws those cells over the mesh's picture.","""#ifdef __wasm_simd128__
IN int one(const int* P, int pitch, const s8* WT, int v, int u) { v128_t m; PICK(m, P, (((u >> 8) & 240) | ((v >> 12) & 15)) << 5) m = wasm_u16x8_shr(wasm_i16x8_add(m, wasm_i64x2_shuffle(m, m, 1, 0)), 8); return wasm_i32x4_extract_lane(wasm_u8x16_narrow_i16x8(m, m), 0) | 0xff000000; }
#define ONE(P, V, U) one(P, pitch, WT, V, U)
#else
#define ONE(P, V, U) bil(P, P + pitch, ((V) >> 12) & 15, ((U) >> 12) & 15)
#endif
/** Draws those cells over the mesh's picture.""")
# move the whole two-layer block after cell()
i=s.index("// ── outlines in motion ──"); j=s.index("/** Bilinear resample of the polar buffer to the screen"); blk=s[i:j]; s=s[:i]+s[j:]
k=s.index("/** A worker's columns, turned into rows"); s=s[:k]+blk+s[k:]
R("#define FX(x) (int)((x) * 65536.f)\n",""); k=s.index("// ── outlines in motion ──"); s=s[:k]+"#define FX(x) (int)((x) * 65536.f)\n"+s[k:]
# mesh skips cells the layers will draw
R("X(warp)(Ctx* c, int gw, int gh, int gs, int W, int H, int moved) {","X(warp)(Ctx* c, int gw, int gh, int gs, int W, int H, const float* G) {"); R("hC = nC * 0.5f; (void)moved;","hC = nC * 0.5f;")
R("const int o = j * gs + i, xb = i * 8,","if (G && G[(j * gw + i) * 2] > 0) continue; const int o = j * gs + i, xb = i * 8,")
open(f,'w').write(s)
f='/home/user/sandbox/src/game/viewer.ts'; s=open(f).read()
R("ex.warp(q.c, gw, gh, gs, w, h, 0); if (q.rims && this.split) { ex.split(q.c, q.rim, q.rims, this.a.cells, gw, gh); ex.relief2(q.c, this.a.cells, gw, gh, w, h, this.a.cells + 70000 * 8); }","const two = q.rims > 0 && this.split; if (two) ex.split(q.c, q.rim, q.rims, this.a.cells, gw, gh); ex.warp(q.c, gw, gh, gs, w, h, two ? this.a.cells : 0); if (two) ex.relief2(q.c, this.a.cells, gw, gh, w, h, this.a.cells + 70000 * 8, q.span);")
R("ex.rims(q.c, q.rim, RIMS, this.a.n);","ex.rims(q.c, q.rim, RIMS, this.a.n, q.span);")
R("rims: 0, pitch","rims: 0, span: b.take(TX / 32 + 60000), pitch"); R("rims: number;","rims: number; span: number;")
open(f,'w').write(s)
