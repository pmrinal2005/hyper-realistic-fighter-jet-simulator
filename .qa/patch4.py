exec(open('/tmp/qa/patch_sim.py').read().split('# ── livery: only')[0])
f=F('native/patrol.c')
f.rep("#define I_FLT 123\n","#define I_FLT 123\n#define I_PITCH 122\n")
a=f.t.index("#ifdef __wasm_simd128__\n/** Two weighted texel pairs of one sample; JOIN"); b=f.t.index("/** Bilinear resample of the polar buffer to the screen")
f.t=f.t[:a]+'''/* The page keeps the pass row by row: neighbours on screen are then neighbours in memory for any ordinary bank angle. Texel (u, v) is pol[v * pitch + u]; past the last column of a full circle the first one is repeated. */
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
#define FOUR(U4, V4, at) { v128_t iu = wasm_i32x4_shr(U4, 16); if (pole) { iu = wasm_i32x4_sub(iu, wasm_v128_and(wasm_i32x4_ge(iu, nc), nc)); iu = wasm_i32x4_sub(iu, wasm_v128_and(wasm_i32x4_ge(iu, nc), nc)); } \\
      const v128_t ad = wasm_i32x4_shl(wasm_i32x4_add(iu, wasm_i32x4_mul(wasm_i32x4_shr(V4, 16), pt)), 2), wi = wasm_i32x4_shl(wasm_v128_or(wasm_v128_and(wasm_i32x4_shr(U4, 8), wasm_i32x4_splat(240)), wasm_v128_and(wasm_u32x4_shr(V4, 12), wasm_i32x4_splat(15))), 5); \\
      const long long a0 = wasm_i64x2_extract_lane(ad, 0), a1 = wasm_i64x2_extract_lane(ad, 1), w0 = wasm_i64x2_extract_lane(wi, 0), w1 = wasm_i64x2_extract_lane(wi, 1); v128_t a, b, e, d; const u8* B = (const u8*)pol; \\
      PICK(a, (const int*)(B + (int)a0), w0) PICK(b, (const int*)(B + (int)(a0 >> 32)), w0 >> 32) PICK(e, (const int*)(B + (int)a1), w1) PICK(d, (const int*)(B + (int)(a1 >> 32)), w1 >> 32) \\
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
'''+f.t[b:]
f.rep("typedef int i4 __attribute__((vector_size(16)));","typedef int i4 __attribute__((vector_size(16)));\ntypedef int i4_u __attribute__((vector_size(16), aligned(4)));")
f.rep("const int *pol = PTR(int, I_POL), stride = c->I[I_STRIDE], nC = c->I[I_NC], pole = c->I[I_POLE], fh = (stride + 7) >> 3; int* out = PTR(int, I_OUT);","const int *pol = PTR(int, I_POL), stride = c->I[I_STRIDE], pitch = c->I[I_PITCH], nC = c->I[I_NC], pole = c->I[I_POLE], fh = (stride + 7) >> 3; int* out = PTR(int, I_OUT);")
f.rep("const int k = pol[(int)clampf(va, 0, stride - 2)];","const int k = pol[(int)clampf(va, 0, stride - 2) * pitch];")
f.rep("if (pole) cell(pol, WT, stride, nC, 1,","if (pole) cell(pol, WT, pitch, nC, 1,"); f.rep("else cell(pol, WT, stride, nC, 0,","else cell(pol, WT, pitch, nC, 0,")
f.save()
f=F('src/game/native.ts')
f.rep("frost: Fn; skyblocks","frost: Fn; turn: Fn; place: Fn; seam: Fn; skyblocks"); f.rep("STRIP_MEM = 30 << 20","STRIP_MEM = 40 << 20"); f.save()
f=F('src/game/cpuCore.ts')
f.rep('| "bc" | "blm", number>;','| "bc" | "blm" | "rows", number>;')
f.rep("blm: g(BINX * BINY),\n    });","blm: g(BINX * BINY), rows: b.take(TX * 4 + 9000 * 40),\n    });")
f.rep("export interface Layout { x: number;","export interface Layout { /** Texels per row of a share: its columns and a little room. */ pitch: number; x: number;")
f.rep("private lay: Layout = { x: 0,","private lay: Layout = { pitch: 0, x: 0,")
f.rep("L = this.local, n0 = L * q.stride * 4,","L = this.local, pitch = L + 8, n0 = pitch * q.stride * 4,")
f.rep("const d = new Uint8Array(buf); d.set(u8.subarray(a.pol, a.pol + n0));","this.n.ex.turn(a.pol, q.stride, L, a.rows, pitch); const d = new Uint8Array(buf); d.set(u8.subarray(a.rows, a.rows + n0));")
f.rep("return { lay: { ...q }, blocks","return { lay: { ...q, pitch }, blocks")
f.rep("bloom: Bloom | null; i: number; n: number }","bloom: Bloom | null; /** Highlights of the last pass, still raw: the worker turns them into `bloom`. */ glow?: { bins: Bloom; p: Float64Array; k: number } | null; i: number; n: number }")
f.save()
f=F('src/game/viewer.ts')
f.rep("tmp: number; ice: number }; private k = 1;","tmp: number; ice: number; stage: number; list: number }; private k = 1;")
f.rep("pol: b.take(TX * 4), idp:","pol: b.take(TX * 4 + 400000), idp:")
f.rep("ice: b.take(ICE * 16) }","ice: b.take(ICE * 16), stage: b.take(strips > 1 ? TX * 4 + 400000 : 64), list: b.take(4096) }")
f.rep("static async create(plain = false)","static async create(plain = false, strips = 1)")
a=f.t.index("    for (let i = 0, c = 0; i < s.blocks.length; i += 2) {"); b=f.t.index("  /** Shows the pass whose last share has just arrived. */")
f.t=f.t[:a]+'''    // a single worker delivers the whole picture in one piece; several bring interleaved blocks that have to be put in order
    const { i32, ex } = this.n, P0 = l.pitch * st; if (n === 1) { u8.set(d.subarray(0, P0), q.pol); q.pitch = l.pitch; } else { q.pitch = l.nC + 8; u8.set(d.subarray(0, P0), this.a.stage); i32.set(s.blocks, this.a.list >> 2); ex.place(this.a.stage, l.pitch, q.pol, q.pitch, l.stride, this.a.list, s.blocks.length); }
    for (let i = 0, c = 0; i < s.blocks.length; i += 2) {
      const a = s.blocks[i], w = s.blocks[i + 1] - a, m = (w + 3) >> 2, k = (w + 7) >> 3;
      u8.set(d.subarray(P0 + (c >> 2) * l.ds * 4, P0 + ((c >> 2) + m) * l.ds * 4), q.idp + (a >> 2) * l.ds * 4);
      u8.set(d.subarray(P0 + n1 + (c >> 2) * l.ds * 16, P0 + n1 + ((c >> 2) + m) * l.ds * 16), q.tdp + (a >> 2) * l.ds * 16);
      u8.set(d.subarray(P0 + n1 + n2 + (c >> 3) * l.fh, P0 + n1 + n2 + ((c >> 3) + k) * l.fh), q.raw + (a >> 3) * l.fh); c += (w + 7) & ~7;
    }
  }
'''+f.t[b:]
f.rep("  put(s: Share): void {\n    const { u8 } = this.n, q = this.back, l = s.lay, d = new Uint8Array(s.buf), L = s.cols, st = l.stride * 4, n0 = L * st, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4; q.lay = l;","  put(s: Share, n = 1): void {\n    const { u8 } = this.n, q = this.back, l = s.lay, d = new Uint8Array(s.buf), L = s.cols, st = l.stride * 4, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4; q.lay = l;")
f.rep("flt: number; lay: Layout | null }","flt: number; pitch: number; lay: Layout | null }"); f.rep("lay: null });\n    const s = [side()","pitch: 0, lay: null });\n    const s = [side()")
f.rep("i32[o + I.NC] = l.nC; f32","i32[o + I.NC] = l.nC; i32[o + I.PITCH] = q.pitch; if (l.pole) ex.seam(q.pol, q.pitch, l.nC, l.stride); f32")
f.save()
f=F('src/game/painter.ts')
f.rep('import { bloomOf } from "./glow";','import { gather } from "./glow";')
f.rep("this.bloom = this.glare > 0 ? bloomOf(b.bins, b.p, this.glare) : null;","this.bloom = this.glare > 0 ? { bins: gather(b.bins), p: b.p, k: this.glare } : null;")
f.rep("private bloom: Bloom | null = null;","private bloom: PassJob[\"glow\"] = null;")
f.rep("sky: this.sky, bloom: this.bloom, i, n }, buf = this.bufs[i], m: PassMsg = { k: \"p\", job, lut, buf }; this.bufs[i] = null; this.pool[i].w.postMessage(m, buf ? [buf] : []); }","sky: this.sky, bloom: null, glow: this.bloom, i, n }, buf = this.bufs[i], m: PassMsg = { k: \"p\", job, lut, buf }, t: Transferable[] = buf ? [buf] : []; if (n === 1 && this.bloom) t.push(this.bloom.bins.d.buffer as ArrayBuffer); this.bufs[i] = null; this.pool[i].w.postMessage(m, t); }\n      this.bloom = null;")
f.rep("this.viewer!.put(m.share);","this.viewer!.put(m.share, this.pool.length);")
f.save()
f=F('src/game/glow.ts')
a=f.t.index("/** Highlights gathered by every worker"); b=f.t.index("  // a tight core, then a wide veil")
f.t=f.t[:a]+'''/** Sums what several workers gathered. Runs on the page, so it does no more than that. */
export function gather(bins: Bloom[]): Bloom { const a = bins[0]; for (let i = 1; i < bins.length; i++) { const b = bins[i].d; for (let k = 0; k < a.d.length; k++) a.d[k] += b[k]; } return a; }

/** Gathered highlights -> the glow the next pass should add. Runs on the shading workers. */
export function bloomOf(bins: Bloom, p: Float64Array, strength = 1): Bloom {
  const { x, y, w, h, d: b } = bins, S = w * h, a = new Float32Array(S * 4), t = new Float32Array(S * 4), out = new Float32Array(S * 4), vis = new Float32Array(S);
  for (let i = 0; i < S; i++) { const k = i * 5, n = b[k + 4]; if (n > 0) for (let c = 0; c < 4; c++) a[i * 4 + c] = b[k + c] / n; vis[i] = a[i * 4 + 3]; }
'''+f.t[b:]
f.save()
f=F('src/game/worker.ts')
f.rep('import { solveSky } from "./env";','import { solveSky } from "./env";\nimport { bloomOf } from "./glow";')
f.rep("if (!strip!.ready || !strip!.lit) return; strip!.begin(pass.job); pump(); }","if (!strip!.ready || !strip!.lit) return; const j = pass.job; if (j.glow) j.bloom = bloomOf(j.glow.bins, j.glow.p, j.glow.k); strip!.begin(j); pump(); }")
f.save()
f=F('src/game/engine.ts')
f.rep("this.viewer = await Viewer.create(plain);","this.viewer = await Viewer.create(plain, n);")
f.save()
