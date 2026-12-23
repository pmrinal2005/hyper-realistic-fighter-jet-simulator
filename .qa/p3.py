import re
f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
s,n=re.subn(r"IN int mix2\(int a, int b, int w\) \{.*?\n","IN int mix2(int a, int b, int w) { return (((((u32)a & M) * (256 - w) + ((u32)b & M) * w) >> 8) & M) | ((((a >> 8) & 255) * (256 - w) + ((b >> 8) & 255) * w) & 0xff00); }\n",s); assert n==1
R("#define F_GK 157\n","#define F_GK 157\n#define F_LYR 158\n")
R("/** Bilinear resample of the polar buffer to the screen","""// ── outlines in motion ──
// A mesh can only stretch the picture where a near crest stands before a far background: rock would smear over sky
// that has just come into view. So wherever the finished pass holds such a jump, both sides are followed separately
// and every pixel decides by depth which of them it shows.
typedef struct { float n, f; short x, y; } Rim; // inverse distance of the near and the far side, and the block it is in

/** Lists the 8 x 8 blocks of the pass (row-major) that hold an outline. */
X(rims)(Ctx* c, Rim* out, int max, int* count) {
  const int stride = c->I[I_STRIDE], pitch = c->I[I_PITCH], nC = c->I[I_NC], DS = c->I[I_DS]; const int* pol = PTR(int, I_POL); const float* ID = PTR(float, I_RAWD); int n = 0;
  for (int v = 0; v + 9 <= stride; v += 8) for (int u = 0; u + 9 <= nC; u += 8) {
    const int* P = pol + v * pitch + u; int hi = 0, lo = 255, jump = 0;
#ifdef __wasm_simd128__
    v128_t H = wasm_i8x16_splat(0), L = wasm_i8x16_splat(-1), J = H;
    for (int y = 0; y < 8; y++, P += pitch) for (int x = 0; x < 8; x += 4) { const v128_t a = wasm_v128_load(P + x), b = wasm_v128_load(P + x + 1), e = wasm_v128_load(P + pitch + x); H = wasm_u8x16_max(H, a); L = wasm_u8x16_min(L, a); J = wasm_u8x16_max(J, wasm_v128_or(wasm_v128_or(wasm_u8x16_sub_sat(a, b), wasm_u8x16_sub_sat(b, a)), wasm_v128_or(wasm_u8x16_sub_sat(a, e), wasm_u8x16_sub_sat(e, a)))); }
    const v128_t j = wasm_u32x4_shr(J, 24); if (!wasm_v128_any_true(wasm_i32x4_gt(j, wasm_i32x4_splat(3)))) continue;
    int h4[4], l4[4]; wasm_v128_store(h4, wasm_u32x4_shr(H, 24)); wasm_v128_store(l4, wasm_u32x4_shr(L, 24)); hi = maxi(maxi(h4[0], h4[1]), maxi(h4[2], h4[3])); lo = mini(mini(l4[0], l4[1]), mini(l4[2], l4[3])); (void)jump;
#else
    for (int y = 0; y < 8; y++, P += pitch) for (int x = 0; x < 8; x++) { const int a = (u32)P[x] >> 24, b = (u32)P[x + 1] >> 24, e = (u32)P[x + pitch] >> 24; hi = maxi(hi, a); lo = mini(lo, a); jump = maxi(jump, maxi(maxi(a - b, b - a), maxi(a - e, e - a))); }
    if (jump < 4) continue;
#endif
    if (n >= max) break;
    // the byte is coarse: take the exact value where one of the block's depth samples lies on the near side
    float q = dcodeinv(hi), best = 0; for (int a = 0; a <= 8; a += 4) for (int b = 0; b <= 8; b += 4) { const float t = ID[(mini(u + a, nC - 4) >> 2) * DS + ((v + b) >> 2)]; if (absf(t - q) < q * 0.07f && t > best) best = t; }
    out[n++] = (Rim){ best > 0 ? best : q, lo ? dcodeinv(lo) : 0, (short)u, (short)v };
  }
  *count = n;
}
/** Where a point at inverse distance q, seen in world direction (dx, dy, dz) from the camera now, was in the pass. */
IN void where(const float* p, const Ctx* c, float dx, float dy, float dz, float q, float* U, float* V) {
  const float ih = 1 / sqrf(dx * dx + dz * dz + 1e-9f), nx = dx * ih, nz = dz * ih, e = maxf(0.05f, 1 + (p[F_DX] * nx + p[F_DZ] * nz) * q), l = (p[F_DX] * -nz + p[F_DZ] * nx) * q, s = (dy * ih + p[F_DY] * q) / sqrf(e * e + l * l), v = s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s;
  *U = clampf(wrapPi(wrapPi(atan22(dx, -dz) - p[F_AZ0]) + atan22(l, e)) * p[F_US] + p[F_AZ0] * p[F_US] - p[F_C0], 0, c->I[I_NC] - 1.02f); *V = clampf((v + 2) * p[F_VS] - c->I[I_RB], 0, c->I[I_STRIDE] - 2.02f);
}
/** Finds the mesh cells of this frame that an outline crosses, moves or uncovers. G: per cell, near and far inverse distance (near 0 = none). */
X(split)(Ctx* c, const Rim* R, int n, float* G, int gw, int gh) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f, uS = p[F_US], vS = p[F_VS], iu = 1 / uS, iv = 1 / vS, half = 4 * f / uS + 7, mv = sqrf(p[F_DX] * p[F_DX] + p[F_DY] * p[F_DY] + p[F_DZ] * p[F_DZ]) * f;
  __builtin_memset(G, 0, (unsigned)(gw * gh) * 8);
  for (int i = 0; i < n; i++) {
    const float near = R[i].n, far = R[i].f; if ((near - far) * mv < 0.6f) continue; // moves by less than a pixel: the mesh does as well
    const float az = (R[i].x + 4 + p[F_C0]) * iu, v = (R[i].y + 4 + c->I[I_RB]) * iv - 2, s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v; float a = wrapPi(az); const float sa = a < 0 ? -sinf1(-a) : sinf1(a), b = a + 1.57079633f, ca = b < 0 ? -sinf1(-b) : sinf1(b), X = sa, Z = -ca; float x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f;
    for (int k = 0; k < 2; k++) { const float q = k ? far : near, wx = X - p[F_DX] * q, wy = s - p[F_DY] * q, wz = Z - p[F_DZ] * q, z = wx * B[6] + wy * B[7] + wz * B[8]; if (z < 0.05f) continue; const float t = f / z, x = hw + (wx * B[0] + wy * B[1] + wz * B[2]) * t, y = hh - (wx * B[3] + wy * B[4] + wz * B[5]) * t; x0 = minf(x0, x); x1 = maxf(x1, x); y0 = minf(y0, y); y1 = maxf(y1, y); }
    if (x1 < -half || y1 < -half || x0 > hw * 2 + half || y0 > hh * 2 + half || x1 - x0 > 400 || y1 - y0 > 400) continue;
    const int i0 = maxi(0, (int)((x0 - half) * 0.125f)), i1 = mini(gw - 2, (int)((x1 + half) * 0.125f)), j0 = maxi(0, (int)((y0 - half) * 0.125f)), j1 = mini(gh - 2, (int)((y1 + half) * 0.125f));
    for (int j = j0; j <= j1; j++) for (int k = i0; k <= i1; k++) { float* g = G + (j * gw + k) * 2; if (g[0] == 0) { g[0] = near; g[1] = far; } else { g[0] = maxf(g[0], near); g[1] = minf(g[1], far); } }
  }
}
/** Draws those cells over the mesh's picture. */
X(relief2)(Ctx* c, const float* G, int gw, int gh, int W, int H) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f; const int *pol = PTR(int, I_POL), pitch = c->I[I_PITCH]; int* out = PTR(int, I_OUT); float qOf[256]; for (int k = 0; k < 256; k++) qOf[k] = dcodeinv(k);
  for (int j = 0; j < gh - 1; j++) for (int i = 0; i < gw - 1; i++) {
    const float* g = G + (j * gw + i) * 2; if (g[0] == 0) continue; const int xb = i * 8, yb = j * 8, xe = mini(W, xb + 8), ye = mini(H, yb + 8); float u[8], v[8]; if (xe <= xb || ye <= yb) continue;
    // corners take the nearest crest of all cells around them, so neighbouring cells agree
    float far = g[1], top = 0, qn[4];
    for (int k = 0; k < 4; k++) { float t = 0, sum = 0, m = 0; const int cx = i + (k & 1), cy = j + (k >> 1); for (int a = maxi(0, cy - 1); a <= mini(gh - 2, cy); a++) for (int b = maxi(0, cx - 1); b <= mini(gw - 2, cx); b++) t = maxf(t, G[(a * gw + b) * 2]); for (int a = maxi(0, cy - 1); a <= mini(gh - 2, cy); a++) for (int b = maxi(0, cx - 1); b <= mini(gw - 2, cx); b++) { const float q = G[(a * gw + b) * 2]; if (q > t * 0.8f) { sum += q; m += 1; } } qn[k] = sum / m; top = maxf(top, qn[k]); }
    for (int k = 0; k < 4; k++) { const float X = (i + (k & 1)) * 8 + 0.5f - hw, Y = hh - ((j + (k >> 1)) * 8 + 0.5f), dx = B[6] * f + B[0] * X + B[3] * Y, dy = B[7] * f + B[1] * X + B[4] * Y, dz = B[8] * f + B[2] * X + B[5] * Y; where(p, c, dx, dy, dz, qn[k], u + k, v + k); where(p, c, dx, dy, dz, far, u + 4 + k, v + 4 + k); }
    const float span = 1 / maxf(top - far, 1e-9f), mid = (g[0] * 0.55f + far * 0.45f); int thr = 0; while (thr < 255 && qOf[thr] < mid) thr++;
    // near coordinates and the way from the far to the near ones; both are bilinear over the cell
    const int nu = FX(u[0]), nv = FX(v[0]), ux = FX(u[1] - u[0]) >> 3, vx = FX(v[1] - v[0]) >> 3, uy = FX(u[2] - u[0]) >> 3, vy = FX(v[2] - v[0]) >> 3, uc = FX(u[3] - u[2] - u[1] + u[0]) >> 6, vc = FX(v[3] - v[2] - v[1] + v[0]) >> 6;
    const int fu = FX(u[4]), fv = FX(v[4]), gx = FX(u[5] - u[4]) >> 3, hx = FX(v[5] - v[4]) >> 3, gy = FX(u[6] - u[4]) >> 3, hy = FX(v[6] - v[4]) >> 3, gc = FX(u[7] - u[6] - u[5] + u[4]) >> 6, hc = FX(v[7] - v[6] - v[5] + v[4]) >> 6;
#define ALPHA(U, V) ((u32)pol[(((V) + 32768) >> 16) * pitch + (((U) + 32768) >> 16)] >> 24)
    for (int y = yb; y < ye; y++) {
      const int t = y - yb; int U = nu + uy * t, V = nv + vy * t, E = fu + gy * t, F = fv + hy * t; const int dU = ux + uc * t, dV = vx + vc * t, dE = gx + gc * t, dF = hx + hc * t; int* q = out + y * W + xb;
      for (int x = xb; x < xe; x++, U += dU, V += dV, E += dE, F += dF) {
        int a = U, b = V;
        if ((int)ALPHA(U, V) < thr) { // not on the crest: place the background by its own distance; what nothing in the pass ever saw is filled from beside the crest
          const float w = clampf((qOf[ALPHA(E, F)] - far) * span, 0, 1); a = E + (int)((U - E) * w); b = F + (int)((V - F) * w);
        }
        const int* P = pol + (b >> 16) * pitch + (a >> 16); *q++ = bil(P, P + pitch, (b >> 12) & 15, (a >> 12) & 15);
      }
    }
  }
}
/** Bilinear resample of the polar buffer to the screen""")
R("#define FX(x) (int)((x) * 65536.f)\n",""); R("// ── outlines in motion ──","#define FX(x) (int)((x) * 65536.f)\n// ── outlines in motion ──")
R("#define I_GRX 49\n","#define I_GRX 49\n#define I_RAWD 47\n")
open(f,'w').write(s)
f='/home/user/sandbox/src/game/native.ts'; s=open(f).read(); R("skyblocks: Fn;","rims: Fn; split: Fn; relief2: Fn; skyblocks: Fn;"); open(f,'w').write(s)
f='/home/user/sandbox/src/game/viewer.ts'; s=open(f).read()
R("raw: number; flt: number;","raw: number; flt: number; rim: number; rims: number;")
R("flt: b.take(TX / 64 + 30000), pitch: 0","flt: b.take(TX / 64 + 30000), rim: b.take(RIMS * 12), rims: 0, pitch: 0")
R("ICE = 40_000,","ICE = 40_000, RIMS = 30_000,")
R("art: number; wt: number }","art: number; wt: number; cells: number; n: number }")
R("art: b.take(ART), wt: wtab }","art: b.take(ART), wt: wtab, cells: b.take(70000 * 8), n: b.take(64) }")
R("[I.IDP, q.near],","[I.IDP, q.near], [I.RAWD, q.idp],")
R("ex.spread(q.idp, q.near, (l.nC + 3) >> 2, l.ds, this.a.tmp);","ex.spread(q.idp, q.near, (l.nC + 3) >> 2, l.ds, this.a.tmp);\n    if (l.pole) q.rims = 0; else { ex.rims(q.c, q.rim, RIMS, this.a.n); q.rims = i32[this.a.n >> 2]; }")
R("ex.warp(q.c, gw, gh, gs, w, h, 0);","ex.warp(q.c, gw, gh, gs, w, h, 0); if (q.rims && this.split) { ex.split(q.c, q.rim, q.rims, this.a.cells, gw, gh); ex.relief2(q.c, this.a.cells, gw, gh, w, h); }")
R("  private nr = 0;\n","  private nr = 0;\n  /** Follow outlines in two layers. Off only for comparison. */\n  split = true;\n")
open(f,'w').write(s)
