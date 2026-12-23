import re
f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
for a,b in [('#define I_DIST 46\n','#define I_MXF 46\n'),('#define I_INVD 47\n',''),('#define I_DTEX 48\n','#define I_STEP 48\n'),('#define I_CAMK 49\n','#define I_GRX 49\n'),('#define I_SKIP 51\n','#define I_GLV 51\n'),('#define I_KINV 52\n','#define I_GRZ 52\n')]:
    assert a in s; s=s.replace(a,b)
i=s.index('// ── height march'); j=s.index('// ── land shading')
march=r'''// ── height march: distance, surface gradient, mip level and water flag per row; returns first sky row ──
// The ray visits every grid line of the height map that it crosses, so its samples include every crest and no
// spire can fall between two of them. Cells whose highest point stays under the horizon found so far are crossed
// in one step, which pays for the exactness.
static int march(Ctx* c, float sA, float cA, int r0, int r1) {
  const float *stp = PTR(float, I_STEP), *slope = PTR(float, I_SLOPE), *maxC = PTR(float, I_MAXC); const u8 *lev = PTR(u8, I_LEV), *glv = PTR(u8, I_GLV); const u16* mxf = PTR(u16, I_MXF);
  float *dep = PTR(float, I_DEP), *eFr = PTR(float, I_EFR), *GX = PTR(float, I_GRX), *GZ = PTR(float, I_GRZ); u8* flag = PTR(u8, I_FLAG); int* eRow = PTR(int, I_EROW);
  const float hMax = c->F[F_HMAX], CX = c->F[0], CY = c->F[1], CZ = c->F[2], far = c->F[FARD], vS = c->F[F_VS], iT = 1 / TEXEL; const double cu = c->D[0], cv = c->D[1];
  int r = r0; float sC = slope[r0], d = 2.5f;
#define MAXAT(d) maxC[((int)((CZ - cA * (d)) * (1 / 384.f) + 1024.f) & 127) * 128 + ((int)((CX + sA * (d)) * (1 / 384.f) + 1024.f) & 127)]
  for (int g = 0; g < 130; g++) { if (CY + sC * d <= MAXAT(d)) break; d += 384.f; if (d > far) break; }
  if (d > 380) d -= 384.f;
  // distance between grid lines along the ray, and the same for the cells of the max map
  const float aS = absf(sA) < 1e-5f ? 1e-5f : absf(sA), aC = absf(cA) < 1e-5f ? 1e-5f : absf(cA), jS = TEXEL / aS, jC = TEXEL / aC; const int pS = sA > 0, pC = cA < 0;
  int lvl = -1, lv = 0, sh = 11, mk = 2047, val = 0, vis = 0, nE = 0, wP = 0, cell = -1, smooth = 0; float dN = 0, st = 2.4f, exitD = 0, tX = 0, tZ = 0, dX = jS, dZ = jC, k0 = 1;
  const u16* hL = 0; float isc = 1, off = 0, sP = 0, iP = 0; const i8* WN = PTR(i8, I_WISP); const float bx = CX * (1 / 3.4f) + 65536, bz = CZ * (1 / 3.4f) + 65536, bA = sA * (1 / 3.4f), bC = cA * (1 / 3.4f);
#define EDGE() { vis = 0; if (nE < 128) { float v = sP > 1 ? 2 - 1 / sP : sP < -1 ? -2 - 1 / sP : sP; eRow[nE] = r - 1; eFr[nE++] = (v + 2) * vS - (r - 1); } }
  for (int guard = 0; d < 46000.f && guard < 6000; guard++) {
    int sync = 0;
    if (d >= dN) {
      const int i = mini(1023, (int)(sqrf(d) * 4.6f)); st = stp[i]; lv = lev[i]; dN = (i + 1.02f) * (i + 1.02f) * (1 / 21.16f);
      if (glv[i] != lvl) { lvl = glv[i]; hL = PTR(u16, I_HM + lvl); sh = LOGN - lvl; mk = (1 << sh) - 1; isc = 1.f / (1 << lvl); off = ((1 << lvl) - 1) * 0.5f; dX = jS * (1 << lvl); dZ = jC * (1 << lvl); k0 = isc; sync = 1; }
    }
    const double px = cu + sA * (d * iT), pz = cv - cA * (d * iT); const int cx = (int)px >> 2, cz = (int)pz >> 2, id = ((cz & 511) << 9) | (cx & 511); const float cK = d * d * CURV;
    if (id != cell) {
      const float ex = (float)(pS ? (cx + 1) * 4 - px : px - cx * 4) * jS, ez = (float)(pC ? (cz + 1) * 4 - pz : pz - cz * 4) * jC, e = d + minf(ex, ez) + 0.02f + d * 2e-6f, top = maxf(mxf[id * 2] * HS - HO, 0), lo = CY + cK + sC * (sC < 0 ? e : d);
      if (top < lo) {
        if (vis) EDGE();
        if (sC > 0 && hMax - CY - cK < sC * d) break;
        d = CY + cK + sC * (sC < 0 ? d + 384.f : d) > MAXAT(d) ? maxf(e, d + 370.f) : e; val = 0; cell = -1; tX = tZ = 0; continue;
      }
      cell = id; exitD = e; smooth = top - maxf(mxf[id * 2 + 1] * HS - HO, 0) < d * 0.0016f; sync = 1;
    }
    const double su = (px - off) * isc, sv = (pz - off) * isc; const int ix = (int)su, iy = (int)sv; const float fx = (float)(su - ix), fy = (float)(sv - iy);
    if (sync || d + 0.01f >= tX) { tX = d + (pS ? 1 - fx : fx) * dX; if (tX < d + 0.3f) tX += dX; }
    if (sync || d + 0.01f >= tZ) { tZ = d + (pC ? 1 - fy : fy) * dZ; if (tZ < d + 0.3f) tZ += dZ; }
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
    d = smooth ? maxf(exitD, d + st) : minf(minf(tX, tZ), d + st);
  }
  if (vis) EDGE();
  c->I[I_ROWT] = nE;
  return r;
}

'''
s=s[:i]+march+s[j:]
# relief in blended planes
s=s.replace('// ── land shading; returns','''/** Relief on ground of any steepness: seen from above on flat land, from the side on walls, blended in between so no projection ever stretches or flips. */
IN float relief3(const u8* T, u32 u, u32 v, u32 q, int l, float cl, float wx) {
  float o = 0; if (cl < 1) o = relief(T, u, v, l) * (1 - cl);
  if (cl > 0) { float w = 0; if (wx > 0) w = relief(T, v, q, l) * wx; if (wx < 1) w += relief(T, u + 0x5a00000, q, l) * (1 - wx); o += w * cl; }
  return o;
}

// ── land shading; returns''')
s=s.replace("*secr = PTR(float, I_SECR); const u8* flag = PTR(u8, I_FLAG);\n  f4 *col","*secr = PTR(float, I_SECR), *GX = PTR(float, I_GRX), *GZ = PTR(float, I_GRZ); const u8* flag = PTR(u8, I_FLAG);\n  f4 *col",1)
a='''    const float d = dep[r]; const int fg = flag[r], lv = (fg >> 1) & 7;
'''
assert a in s
s=s.replace(a,'''    const float d = dep[r], dd = r + 1 < rT ? absf(dep[r + 1] - d) : d * 0.02f, ft = maxf(d * iVS, minf(dd, d * 0.05f) * 0.4f); const int fg = flag[r], lv = fg & 1 ? (fg >> 1) & 7 : ft < 20.f ? 0 : mini(6, log2i(ft * 0.0531f));
''')
s=s.replace("    const float dd = r + 1 < rT ? absf(dep[r + 1] - d) : d * 0.02f;\n    wF[r] = 0;","    wF[r] = 0;")
s=s.replace("iUS = 1 / p[F_US], iCS = 1.f / c->I[I_CS], Lx","iUS = 1 / p[F_US], iVS = 1 / p[F_VS], iCS = 1.f / c->I[I_CS], Lx",1)
i=s.index("    // material is read a little off to the side"); j=s.index("    // sunlit ground lights the slopes that face away")
s=s[:i]+r'''    // how steep, and which way the wall faces
    const float gx = GX[r] * (HS / TEXEL), gz = GZ[r] * (HS / TEXEL), g2 = gx * gx + gz * gz, cl = clampf((g2 - 0.55f) * 0.62f, 0, 1), D = d * secr[r]; float wx = 0, bed = 0, crack = 0, wob = 0; const int q = (int)(y * 98000.f); const u32 ru = tu * 5, rv = tv * 5; int foot = 0, fw = 0;
    if (D < 24000) foot = log2i(maxf(d * iUS, minf(dd, d * 0.05f) * 0.5f) * iT * 7.2f);
    if (cl > 0) {
      const float ax = absf(gx), az = absf(gz); wx = clampf((ax - az) / (ax + az) * 2.2f + 0.5f, 0, 1); fw = log2i(d * iVS * iT * 7.2f);
      // the ground plan stretches over a wall: large relief read in the wall's own plane bends it into blotches instead
      if (D < 16000) { wob = relief3(dR, ru >> 2, rv >> 2, q >> 2, fw - 2, 1, wx); bed = relief(dC, (ru + rv) >> 4, (u32)(q + (int)(wob * 5200.f)) >> 1, fw - 1); if (D < 6000) crack = wx > 0.5f ? relief(dR, rv, q >> 3, fw) : relief(dR, ru, q >> 3, fw); }
    }
    // material is read a little off to the side, by the last relief value, so forest edges come out ragged instead of square
    const int wo = (int)((wob + bed * 0.5f) * cl * 2100.f) >> lvl; f4 a = texA(aL, sh, mk, au + wo, av - wo); const int off = (int)(jit * 2600.f) + wo, mi = TU8(((au + off) >> 19) & mk, ((av - off) >> 19) & mk, sh), mt = mL[mi];
    float dl = 1, mv = 0; const float still = mt > 215 ? minf(1, (mt - 215) * (1 / 34.f)) : 0;
    if (still > 0) jit = 0;
    else if (D < 24000) {
      // relief octaves at 19, 4.8, 1.2 and 0.3 m
      const int rock = cl > 0.5f; if (rock) foot = fw; const u8 *P1 = mt < 58 && !rock ? dS : dR, *P2 = mt < 58 && !rock ? dS : mt < 165 || rock ? dR : dC; const float kc = 1 + cl * 0.35f;
      if (D < 11000) { const float f = 1 - D * (1 / 11000.f); jit = relief3(P1, ru, rv, q, foot, cl, wx); dl += jit * f * 0.0124f * kc; mv = relief3(P1, ru >> 3, rv >> 3, q >> 3, foot - 3, cl, wx) * (0.0078f * f); } else jit = 0;
      if (D < 3600) dl += relief3(P2, ru << 2, rv << 2, q << 2, foot + 2, cl, wx) * (1 - D * 0.000277f) * 0.0136f;
      else if (D > 5000) dl += relief3(P1, ru >> 2, rv >> 2, q >> 2, foot - 2, cl, wx) * (D < 11000 ? (D - 5000) * 1.667e-4f : (24000 - D) * 7.7e-5f) * 0.0106f;
      if (D < 700) dl += relief3(P2, ru * 15, rv * 15, q * 15, foot + 4, cl, wx) * (1 - D * 0.001428f) * 0.0112f;
      if (cl > 0) {
        // bedding planes and joints; growth only holds on where the wall offers a ledge
        const float f = cl * minf(1, (16000 - D) * 2e-4f), gr = a[1] - maxf(a[0], a[2]);
        if (f > 0) {
          dl += f * (bed * 0.0052f + minf(crack, 0) * 0.0062f);
          if (gr > 3) { const float moss = clampf(0.34f + wob * 0.012f + bed * 0.009f + (dl - 1) * 0.5f, 0, 1), t = (1 - moss) * f * minf(1, gr * 0.05f); const f4 rk = { a[1] * 1.13f + 14, a[1] * 1.04f + 9, a[1] * 0.94f + 4, a[3] }; a += (rk - a) * sp(t); }
          a *= (f4){ 1 + bed * f * 0.0014f, 1 + bed * f * 0.0009f, 1 + bed * f * 0.0004f, 1 };
        }
      }
      if (dl < 0.1f) dl = 0.1f;
    }
'''+s[j:]
open(f,'w').write(s)

# TS side
f='/home/user/sandbox/src/game/bake.ts'; s=open(f).read()
i=s.index('export function maxGrid'); k=s.rfind('\n/**',0,i) if '/**' in s[i-300:i] else i-1
s=s[:i]+'''export function rangeGrid(h: Uint16Array): Uint16Array {
  const G = N >> 2, m = N - 1, o = new Uint16Array(G * G * 2);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    let hi = 0, lo = 65535;
    for (let b = 0; b <= 4; b++) for (let a = 0, r = ((j * 4 + b) & m) * N; a <= 4; a++) { const v = h[r + ((i * 4 + a) & m)]; if (v > hi) hi = v; if (v < lo) lo = v; }
    o[(j * G + i) * 2] = hi; o[(j * G + i) * 2 + 1] = lo;
  }
  return o;
}
'''+s[i:]
open(f,'w').write(s); print(s[i-300:i+40])
f='/home/user/sandbox/src/game/native.ts'; s=open(f).read()
s=s.replace('maxGrid, mips4x8','maxGrid, rangeGrid, mips4x8').replace('maxC: b.take(128 * 128 * 4),','maxC: b.take(128 * 128 * 4), mxf: b.take(512 * 512 * 4),').replace('{ at: MAP.maxC, a: maxGrid(w.height) }','{ at: MAP.maxC, a: maxGrid(w.height) }, { at: MAP.mxf, a: rangeGrid(w.height) }')
open(f,'w').write(s)
f='/home/user/sandbox/src/game/cpuCore.ts'; s=open(f).read()
s=s.replace('w[o + I.MAXC] = MAP.maxC;','w[o + I.MAXC] = MAP.maxC; w[o + I.MXF] = MAP.mxf;')
s=s.replace('dist: f(KM), invD: f(KM), dTex: f(KM), camK: f(KM), lev: b.take(KM), skip: b.take(KM * 2), kInv: f(1024),','step: f(1024), lev: b.take(1024), glv: b.take(1024), grx: f(R), grz: f(R),')
s=s.replace('"dist" | "invD" | "dTex" | "camK" | "lev" | "skip" | "kInv"','"step" | "lev" | "glv" | "grx" | "grz"')
s=s.replace('[I.DIST, a.dist], [I.INVD, a.invD], [I.DTEX, a.dTex], [I.CAMK, a.camK], [I.LEV, a.lev], [I.SKIP, a.skip], [I.KINV, a.kInv]','[I.STEP, a.step], [I.LEV, a.lev], [I.GLV, a.glv], [I.GRX, a.grx], [I.GRZ, a.grz]')
s=s.replace(', KM = 1400;',';').replace('private K = 0; private grow = 0; private hMax','private hMax')
s=s.replace(', dist = a.dist >> 2, invD = a.invD >> 2, dTex = a.dTex >> 2, camK = a.camK >> 2, kInv = a.kInv >> 2, sl',', sl').replace('{ f32, f64, i32, u8, u16 } = this.n','{ f32, f64, i32, u8 } = this.n')
i=s.index('    if (g !== this.grow) {'); j=s.index('    // aerial perspective: mean extinction')
s=s[:i]+'''    // by square root of distance: longest step, mip level the height is read from, and the coarsest one the ground's footprint allows
    const agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < 1024; k++) {
      const d = ((k + 0.5) / 4.6) ** 2, foot = Math.max(d / vS, Math.min((d * d) / (agl * vS), d * 0.05) * 0.4), l = Math.log2(foot / TEXEL) + 0.35, t = d * g;
      f32[(a.step >> 2) + k] = Math.max(2.4, d * g * 0.45); u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0; u8[a.glv + k] = t < 145 ? 0 : t < 310 ? 1 : 2;
    }
'''+s[j:]
s=s.replace('w[o + I.K] = K; ','')
open(f,'w').write(s)
