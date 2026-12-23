f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
i=s.index("      const float base = CY + cK, bx1"); j=s.index("      if (out) {\n        if (vis) EDGE();")
s=s[:i]+'''      const float base = CY + cK; const int big = ((cz >> 2 & 127) << 7) | (cx >> 2 & 127); int out = 0; float e = 0, top = 0;
      // the 384 m block first, then the 96 m cell: nothing in it reaches the horizon, so nothing in it can be seen
      if (big != block || vis) {
        const float bx1 = (float)((cx >> 2) << 4), bz1 = (float)((cz >> 2) << 4); block = big; e = d + minf(pS ? (bx1 + 16 - px) * jS : (px - bx1) * jS, pC ? (bz1 + 16 - pz) * jC : (pz - bz1) * jC) + 0.02f + d * 3e-6f; out = mxc[big] * HS - HO < base + sC * (sC < 0 ? e : d);
      }
      if (!out) { e = d + minf((pS ? (cx + 1) * 4 - px : px - cx * 4) * jS, (pC ? (cz + 1) * 4 - pz : pz - cz * 4) * jC) + 0.02f + d * 3e-6f; top = mxf[id * 2] * HS - HO; out = top < base + sC * (sC < 0 ? e : d); }
'''+s[j:]
R("wP = 0, cell = -1,","wP = 0, cell = -1, block = -1,")
R("    if (sync || d + 0.01f >= tX) {","    if (!smooth) {\n    if (sync || d + 0.01f >= tX) {"); R("if (tZ < d + 0.4f) tZ += dZ; }","if (tZ < d + 0.4f) tZ += dZ; }\n    }")
open(f,'w').write(s)
