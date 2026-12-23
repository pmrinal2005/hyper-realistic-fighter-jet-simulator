import re
f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
# only the nearer texel of an outline is blended
R("if (maxi(maxi(zl, zr), maxi(zu, zd)) - z < 4 && z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue;","if (z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue; // only the nearer side is blended: it carries its soft edge along when it moves, and leaves no trace on what lies behind")
R("const float f = eFr[n]; const int a = pol[q]","const float f = eFr[n]; if (f >= 0.5f) continue; const int a = pol[q]")
R("if (dl < 0.1f) dl = 0.1f;\n      }\n    }","if (dl < 0.45f) dl = 0.45f / (1 + (0.45f - dl) * 2);\n      }\n    }")
i=s.index("/** Where a point at inverse distance q"); j=s.index("/** Finds the mesh cells of this frame"); s=s[:i]+s[j:]
R("half = 4 * f / uS + 7,","half = 4 * f / uS + 2,")
i=s.index("/** Draws those cells over"); j=s.index("/** Bilinear resample of the polar buffer to the screen")
s=s[:i]+r'''/** Where four points at inverse distances q, seen in world directions d from the camera now, were in the pass. */
IN void where4(const Ctx* c, f4 dx, f4 dy, f4 dz, f4 ih, f4 az, f4 q, f4* U, f4* V) {
  const float* p = c->F; const f4 one = sp(1), DX = sp(p[F_DX]), DZ = sp(p[F_DZ]), nx = dx * ih, nz = dz * ih; f4 e = one + (DX * nx + DZ * nz) * q; e = SEL(e < sp(0.05f), sp(0.05f), e);
  const f4 l = (DX * -nz + DZ * nx) * q, s = (dy * ih + sp(p[F_DY]) * q) / root4(e * e + l * l);
  *U = lim4(wrap4(az + atan24(l, e)) * sp(p[F_US]) + sp(p[F_AZ0] * p[F_US] - p[F_C0]), sp(0), sp(c->I[I_NC] - 1.02f)); *V = lim4(vmap4(s) * sp(p[F_VS]) + sp(2 * p[F_VS] - c->I[I_RB]), sp(0), sp(c->I[I_STRIDE] - 2.02f));
}
/** Draws those cells over the mesh's picture. N: scratch for one near inverse distance per mesh corner. */
X(relief2)(Ctx* c, const float* G, int gw, int gh, int W, int H, float* N) {
  const float *p = c->F, *B = p + F_VB, f = p[F_VF], hw = p[F_VW] * 0.5f, hh = p[F_VH] * 0.5f; const int *pol = PTR(int, I_POL), pitch = c->I[I_PITCH], nC1 = c->I[I_NC] - 1; int* out = PTR(int, I_OUT); float qOf[256]; for (int k = 0; k < 256; k++) qOf[k] = dcodeinv(k); (void)nC1;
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
    const float span = 1 / maxf(maxf(maxf(qn[0], qn[1]), maxf(qn[2], qn[3])) - far, 1e-9f); const int thr = dcode(1 / (g[0] * 0.55f + far * 0.45f));
    // near coordinates and the way from the far to the near ones; both are bilinear over the cell
    const int nu = FX(u[0]), nv = FX(v[0]), ux = FX(u[1] - u[0]) >> 3, vx = FX(v[1] - v[0]) >> 3, uy = FX(u[2] - u[0]) >> 3, vy = FX(v[2] - v[0]) >> 3, uc = FX(u[3] - u[2] - u[1] + u[0]) >> 6, vc = FX(v[3] - v[2] - v[1] + v[0]) >> 6;
    const int fu = FX(r[0]), fv = FX(t[0]), gx = FX(r[1] - r[0]) >> 3, hx = FX(t[1] - t[0]) >> 3, gy = FX(r[2] - r[0]) >> 3, hy = FX(t[2] - t[0]) >> 3, gc = FX(r[3] - r[2] - r[1] + r[0]) >> 6, hc = FX(t[3] - t[2] - t[1] + t[0]) >> 6;
#define ALPHA(U, V) ((u32)pol[(((V) + 32768) >> 16) * pitch + (((U) + 32768) >> 16)] >> 24)
    for (int y = yb; y < ye; y++) {
      const int t = y - yb; int U = nu + uy * t, V = nv + vy * t, E = fu + gy * t, F = fv + hy * t; const int dU = ux + uc * t, dV = vx + vc * t, dE = gx + gc * t, dF = hx + hc * t; int* q = out + y * W + xb;
      for (int x = xb; x < xe; x++, U += dU, V += dV, E += dE, F += dF, q++) {
        const int* P = pol + (V >> 16) * pitch + (U >> 16);
        if ((int)ALPHA(U, V) >= thr) { *q = bil(P, P + pitch, (V >> 12) & 15, (U >> 12) & 15); continue; }
        // not on the crest: place the background by its own distance; what the pass never saw is filled from beside the crest
        const int z = ALPHA(E, F); int a = E, b = F; if (z) { const float w = clampf((qOf[z] - far) * span, 0, 1); a += (int)((U - E) * w); b += (int)((V - F) * w); }
        P = pol + (b >> 16) * pitch + (a >> 16); const int *S = P + pitch, t0 = (u32)P[0] >> 24 < (u32)thr, t1 = (u32)P[1] >> 24 < (u32)thr, t2 = (u32)S[0] >> 24 < (u32)thr, t3 = (u32)S[1] >> 24 < (u32)thr;
        *q = (t0 & t1 & t2 & t3) ? bil(P, S, (b >> 12) & 15, (a >> 12) & 15) : 0xff000000 | (t0 ? P[0] : t1 ? P[1] : t2 ? S[0] : t3 ? S[1] : pol[((V + 32768) >> 16) * pitch + ((U + 32768) >> 16)]);
      }
    }
  }
}
'''+s[j:]
open(f,'w').write(s)
f='/home/user/sandbox/src/game/viewer.ts'; s=open(f).read()
R("ex.relief2(q.c, this.a.cells, gw, gh, w, h);","ex.relief2(q.c, this.a.cells, gw, gh, w, h, this.a.cells + 70000 * 8);"); R("cells: b.take(70000 * 8)","cells: b.take(70000 * 12)")
open(f,'w').write(s)
