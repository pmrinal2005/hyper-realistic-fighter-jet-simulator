// Software renderer: drives the compiled core in native/patrol.c.
//
// Strip shades a worker's share of a world pass: terrain, sea and sky in a
// world-aligned polar buffer, in small time slices, for where the camera is
// about to be. The page (viewer.ts) warps the newest finished pass to the
// current camera on every refresh, so motion never waits for shading.
//
// Sky ray-marches the clouds around the view axis, also in slices.
import { SA, SE, skyRow } from "./atmosphere";
import { cloudProfile, CH, LEVELS } from "./bake";
import { H_OFF, H_SCALE, LOGN, N, TEXEL, WORLD } from "./config";
import { P } from "./env";
import { clamp, mulberry, wrapD, wrapPi } from "./math";
import { apply, Bump, constants, CTX, DO, F, FO, I, MAP, native, SKY_CELLS, SKY_MEM, STACK, STRIP_MEM, type Native, type Part } from "./native";

const BIAS = 2 * N, FB = 14, BIN = 300;
/** Polar texels one pass may use. */
const TX = 2_200_000;

/** Filmic display curve, 0..255 unrounded. */
export const film = (x: number): number => {
  x *= 0.92;
  let y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  y = y < 0 ? 0 : y > 1 ? 1 : y;
  return (y <= 0.0031308 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055) * 255;
};
export const curve = (x: number): number => Math.round(film(x));
/** sRGB(ACES(x)) indexed by sqrt(x) * 1024. */
export const TONE = (() => { const t = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) t[i] = curve((i / 1024) ** 2); return t; })();
/** Linear radiance behind an 8-bit display value: the inverse of TONE. */
const INV = (() => { const t = new Float32Array(256); for (let v = 0, i = 0; v < 256; v++) { while (i < 4096 && TONE[i] < v) i++; t[v] = (i / 1024) ** 2; } return t; })();
const SQ = (() => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) t[i] = (i / 255) ** 2; return t; })();

// ── night sky ────────────────────────────────────────────────────────────────
const NS = 1900, GT = 1.05, MA = 128, ME = 36, LAT = (38 * Math.PI) / 180;
/** Equatorial unit vector, brightness, warmth. A third of the stars crowd the galactic plane. */
const STARS = (() => {
  const r = mulberry(4021), s = new Float32Array(NS * 5), c = Math.cos(GT), n = Math.sin(GT);
  for (let i = 0; i < NS; i++) {
    const g = i % 3 === 0, a = r() * 6.2832;
    let z = g ? (r() + r() + r() - 1.5) * 0.3 : r() * 2 - 1;
    const q = Math.sqrt(1 - z * z), x = q * Math.cos(a); let y = q * Math.sin(a);
    if (g) { const t = y * c - z * n; z = y * n + z * c; y = t; }
    s[i * 5] = x; s[i * 5 + 1] = y; s[i * 5 + 2] = z; s[i * 5 + 3] = 0.13 + 0.87 * r() ** 6; s[i * 5 + 4] = r();
  }
  return s;
})();
/** Lunar maria: x, y, radius, depth on the unit disc. */
const MARIA = [-0.35, 0.35, 0.42, 0.3, 0.25, 0.42, 0.3, 0.26, -0.55, -0.1, 0.36, 0.24, 0.45, 0.02, 0.26, 0.22, -0.1, -0.35, 0.3, 0.14];

/** A finished sky: which buffer, and the frame it was rendered in. */
export interface SkyMeta { buf: number; seq: number; x: number; y: number; z: number; wx: number; wz: number; na: number; nj: number; j0: number; nr: number; r0: number; ug: number; vg: number; ex: number }

const vmap = (s: number): number => (s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s);

/** Fields common to every context: world maps and constant tables. */
function bind(n: Native, c: number): void {
  const w = n.i32, o = c >> 2, set = (k: number, a: number[]) => a.forEach((v, i) => { w[o + k + i] = v; });
  set(I.HM, MAP.hm); set(I.AL, MAP.al); set(I.EM, MAP.em); set(I.MT, MAP.mt); set(I.DET, MAP.det); set(I.LGT, MAP.lgt); set(I.VOL, MAP.vol);
  w[o + I.WAVES] = MAP.waves; w[o + I.WISP] = MAP.wisp; w[o + I.MAXC] = MAP.maxC; w[o + I.MXF] = MAP.mxf; w[o + I.CIR] = MAP.cir; w[o + I.OCC] = MAP.occ; w[o + I.TONE] = MAP.tone; w[o + I.WTAB] = MAP.wtab; w[o + I.W1] = MAP.w1; w[o + I.W2] = MAP.w2;
}
/** RGB table to four-lane texels. */
function putLut(n: Native, at: number, l: Float32Array): void { for (let i = 0, o = at >> 2; i < SE * SA; i++, o += 4) { n.f32[o] = l[i * 3]; n.f32[o + 1] = l[i * 3 + 1]; n.f32[o + 2] = l[i * 3 + 2]; n.f32[o + 3] = 0; } }

/** Bloom and light shafts on a grid fixed to world directions: w azimuth columns of h rows, RGB + spare. */
export interface Bloom { x: number; y: number; w: number; h: number; d: Float32Array }
/** Azimuth bins per turn and slope bins of the bloom grid. */
export const BINX = 256, BINY = 160;
/** One world pass, shared by `n` workers in interleaved blocks of columns; `i` says which are ours. */
export interface PassJob { id: number; p: Float64Array; views: Float64Array; sky: SkyMeta | null; bloom: Bloom | null; /** Highlights of the last pass, still raw: the worker turns them into `bloom`. */ glow?: { bins: Bloom; p: Float64Array; k: number } | null; i: number; n: number }
/** Geometry of a polar buffer: everything the page needs to look things up in it. */
export interface Layout { /** Texels per row of a share: its columns and a little room. */ pitch: number; x: number; y: number; z: number; uS: number; vS: number; c0: number; nC: number; rB: number; stride: number; ds: number; fh: number; pole: number; az0: number }
/** A worker's finished share. The buffer holds colour, inverse depth, distances and smoothness flags, back to back. */
export interface Share { lay: Layout; blocks: Int32Array; cols: number; buf: ArrayBuffer; bins: Bloom; ms: number; tx: number }
/** Columns per work block: a multiple of the 8 x 8 smoothness blocks. */
export const BLOCK = 32;

export class Strip {
  readonly n: Native;
  /** What is left of this worker's memory. */
  readonly room: Bump;
  private a: Record<"c" | "lev" | "glv" | "grx" | "grz" | "slope" | "cosr" | "secr" | "fog" | "cola" | "rowT" | "dep" | "flag" | "wi" | "wh" | "ww" | "wy" | "col" | "wf" | "ws" | "ct" | "cz" | "sk" | "erow" | "efr" | "re" | "sky" | "cela" | "clo" | "chi" | "skye" | "hze" | "lut" | "pol" | "idp" | "tdp" | "flt" | "cld" | "clz" | "lo" | "hi" | "bn" | "bc" | "blm" | "rows", number>;
  private hMax = 3000; private lutOk = false; private worldOk = false; private sunOk = false; private lightOk = false;
  private next: Float32Array | null = null; private job: PassJob | null = null; private p = new Float64Array(P.SIZE);
  private lay: Layout = { pitch: 0, x: 0, y: 0, z: 0, uS: 1, vS: 1, c0: 0, nC: 0, rB: 0, stride: 0, ds: 0, fh: 0, pole: 0, az0: 0 };
  private CS = 4; private RT = 0; private rE = 0; private rl0 = 0; private NR = 0; private nL = 0;
  private at = 0; private col = 0; private local = 0; private blocks: number[] = []; private bin = [0, 0, 0, 0];
  private su = new Float32Array(NS); private sv = new Float32Array(NS); private ns = 0; private si = new Uint16Array(NS);
  /** Milliseconds of work in the current pass, and the polar texels it covers. */
  spent = 0; texels = 0;

  constructor(mem: WebAssembly.Memory | null, index: number, plain = false) {
    const base = MAP.end + index * STRIP_MEM, b = (this.room = new Bump(base, base + STRIP_MEM)), stack = b.take(STACK);
    this.n = native(mem, stack + STACK, plain);
    const f = (k: number) => b.take(k * 4), g = (k: number) => b.take(k * 16), R = 9100;
    const a = (this.a = {
      c: b.take(CTX), lev: b.take(1024), glv: b.take(1024), grx: f(R), grz: f(R), slope: f(R), cosr: f(R), secr: f(R), fog: g(FB + 1), cola: g(8400), rowT: f(8400),
      dep: f(R), flag: b.take(R), wi: f(R), wh: f(R), ww: f(R), wy: f(R), col: g(R), wf: f(R), ws: f(R), ct: g(2400), cz: f(4800), sk: g(2400), erow: f(128), efr: f(128), re: f(32), sky: g(TX / 16 + 8000), cela: g(2200), clo: f(2200), chi: f(2200), skye: f(2400), hze: f(2400), lut: g(SA * SE),
      pol: b.take(TX * 4), idp: b.take(TX / 4 + 80000), tdp: b.take(TX + 320000), flt: b.take(TX / 64 + 20000), cld: g(TX / 16 + 8000), clz: f(TX / 8 + 16000), lo: f(8400), hi: f(8400), bn: g(BINX * BINY), bc: f(BINX * BINY), blm: g(BINX * BINY), rows: b.take(TX * 4 + 9000 * 40),
    });
    constants(this.n, film); bind(this.n, a.c);
    const w = this.n.i32, S: [number, number][] = [[I.LEV, a.lev], [I.GLV, a.glv], [I.GRX, a.grx], [I.GRZ, a.grz], [I.SLOPE, a.slope], [I.COSR, a.cosr], [I.SECR, a.secr], [I.FOG, a.fog], [I.COLA, a.cola], [I.TMPC, a.rowT], [I.DEP, a.dep], [I.FLAG, a.flag], [I.WI, a.wi], [I.WH, a.wh], [I.WW, a.ww], [I.WY, a.wy], [I.COL, a.col], [I.WF, a.wf], [I.WS, a.ws], [I.CT, a.ct], [I.CZ, a.cz], [I.SK, a.sk], [I.EROW, a.erow], [I.EFR, a.efr], [I.RE, a.re], [I.SKY, a.sky], [I.CELA, a.cela], [I.CLO, a.clo], [I.CHI, a.chi], [I.SKYE, a.skye], [I.HZE, a.hze], [I.LUT, a.lut], [I.POL, a.pol], [I.IDP, a.idp], [I.TDP, a.tdp], [I.FLT, a.flt], [I.CLD, a.cld], [I.CLZ, a.clz], [I.ROWLO, a.lo], [I.ROWHI, a.hi], [I.BN, a.bn], [I.BC, a.bc], [I.RCL, MAP.sky[0].rcl]];
    for (const [k, v] of S) w[(a.c >> 2) + k] = v;
  }

  /** Copies parts into a private memory; with a shared one the baker has already written them. */
  take(parts: Part[] | null): void { if (parts) apply(this.n, parts); }
  worldReady(): void { this.worldOk = true; this.hMax = 0; for (let i = 0, o = MAP.maxC >> 2; i < 128 * 128; i++) this.hMax = Math.max(this.hMax, this.n.f32[o + i]); }
  sunReady(): void { this.sunOk = true; }
  lightReady(): void { this.lightOk = true; }
  setSky(l: Float32Array): void { this.next = l; this.lutOk = true; }
  get ready(): boolean { return this.worldOk && this.sunOk && this.lightOk; }
  get lit(): boolean { return this.lutOk; }
  get busy(): boolean { return this.job !== null; }

  groundAt(x: number, z: number): number {
    const u = x / TEXEL + BIAS, v = z / TEXEL + BIAS, i = u | 0, j = v | 0, fx = u - i, fy = v - j, m = N - 1, h = this.n.u16, o = MAP.hm[0] >> 1;
    const x0 = i & m, x1 = (i + 1) & m, y0 = j & m, y1 = (j + 1) & m, X0 = ((x0 & -8) << 2) | (x0 & 7), X1 = ((x1 & -8) << 2) | (x1 & 7), Y0 = ((y0 & -4) << LOGN) | ((y0 & 3) << 3), Y1 = ((y1 & -4) << LOGN) | ((y1 & 3) << 3);
    const a = h[o + (Y0 | X0)], b = h[o + (Y0 | X1)], c = h[o + (Y1 | X0)], d = h[o + (Y1 | X1)], y = (a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy) * H_SCALE - H_OFF;
    return y < 0 ? 0 : y;
  }

  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p: Float64Array, out: Float32Array): void {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x = Math.floor(p[0] / TEXEL / 16) & m, y = Math.floor(p[2] / TEXEL / 16) & m;
    const v = this.n.i32[(MAP.al[l] >> 2) + (((y & -4) << sh) | ((y & 3) << 2) | ((x & -4) << 2) | (x & 3))], wet = this.n.u16[(MAP.hm[l] >> 1) + (((y & -4) << sh) | ((y & 3) << 3) | ((x & -8) << 2) | (x & 7))] * H_SCALE < H_OFF, up = Math.max(0.05, p[P.LD + 1]);
    for (let k = 0; k < 3; k++) { const li = p[P.LC + k] * up + p[P.AM + k]; out[k] = wet ? (p[P.DP + k] * 1.6 + 0.012) * li + p[P.AM + k] * 0.09 : SQ[(v >>> (k * 8)) & 255] * li; }
  }

  /**
   * Starts a pass. `views` holds the camera bases (right, up, forward, focal) it
   * has to cover while it is on screen: where the camera is predicted to point.
   */
  begin(j: PassJob): void {
    const q = this.lay, p = this.p, { f32, i32 } = this.n, t0 = performance.now(), views = j.views, nv = views.length / 10; p.set(j.p); this.job = j;
    const W = p[P.W], H = p[P.H], hw = W / 2, hh = H / 2, CS = (this.CS = p[P.CS] | 0), lo = this.a.lo >> 2, hi = this.a.hi >> 2;
    if (this.next) { putLut(this.n, this.a.lut, this.next); this.next = null; }
    // ── densities: as many columns as the flattest part of the view needs
    let cm = 0, pole = 0;
    for (let k = 0; k < nv; k++) {
      const v = views.subarray(k * 10, k * 10 + 10), f = v[9];
      for (let b = 0; b <= 4; b++) for (let i = 0; i <= 4; i++) { const X = (i / 4 - 0.5) * W, Y = (0.5 - b / 4) * H, dx = v[6] * f + v[0] * X + v[3] * Y, dy = v[7] * f + v[1] * X + v[4] * Y, dz = v[8] * f + v[2] * X + v[5] * Y, h = dx * dx + dz * dz; cm = Math.max(cm, h / (h + dy * dy)); }
      for (let s = -1; s <= 1; s += 2) { const d = v[7] * s; if (d > 0.02) { const sx = hw + (f * v[1] * s) / d, sy = hh - (f * v[4] * s) / d; if (sx > -28 && sx < W + 28 && sy > -28 && sy < H + 28) pole = s; } }
    }
    cm = Math.sqrt(cm); cm = pole ? Math.max(0.22, cm * 0.84) : cm > 0.97 ? 1 : Math.max(0.2, cm);
    const B = 32, mg = 20, gw = Math.ceil((W + mg * 2) / B) + 1, gh = Math.ceil((H + mg * 2) / B) + 1, U = new Float32Array(gw * gh * nv), V = new Float32Array(gw * gh * nv), snap = (x: number) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x) * 32) / 32)));
    q.pole = pole; q.az0 = pole ? 0 : Math.atan2(views[6], -views[8]); let u0 = 1e9, u1 = -1e9;
    for (let k = 0, o = 0; k < nv; k++) {
      const v = views.subarray(k * 10, k * 10 + 10), g = v[9];
      for (let b = 0; b < gh; b++) for (let i = 0; i < gw; i++, o++) {
        const X = Math.min(W + mg, i * B - mg) - hw, Y = hh - Math.min(H + mg, b * B - mg), dx = v[6] * g + v[0] * X + v[3] * Y, dy = v[7] * g + v[1] * X + v[4] * Y, dz = v[8] * g + v[2] * X + v[5] * Y, h = Math.sqrt(dx * dx + dz * dz) + 1e-6, u = wrapPi(Math.atan2(dx, -dz) - q.az0);
        U[o] = u; V[o] = vmap(dy / h); if (u < u0) u0 = u; if (u > u1) u1 = u;
      }
    }
    for (let den = p[P.Q], tries = 0; ; tries++, den *= 0.84) {
      const f = p[P.FOC] * den, nA = snap((f * cm * Math.PI * 2) / CS / 2) * 2, uS = (q.uS = (nA * CS) / (Math.PI * 2)), vS = (q.vS = snap(f / CS) * CS), RT = (this.RT = Math.min(8990, Math.ceil(4 * vS)));
      if (pole) { q.nC = nA * CS; q.c0 = 0; } else { q.c0 = Math.floor(((q.az0 + u0) * uS) / CS) * CS - CS; q.nC = Math.min(8384, (Math.ceil((q.az0 + u1) * uS) - q.c0 + CS + 5) & ~3); }
      const nC = q.nC; let rMin = RT, rMax = 0;
      if (nC <= 8380) {
        i32.fill(1 << 29, lo, lo + nC); i32.fill(-1, hi, hi + nC);
        for (let k = 0; k < nv; k++) {
          const v = views.subarray(k * 10, k * 10 + 10), d0 = v[7] * pole, px = d0 > 0.02 ? hw + (v[9] * v[1] * pole) / d0 : -1e9, py = d0 > 0.02 ? hh - (v[9] * v[4] * pole) / d0 : -1e9;
          for (let b = 0; b < gh - 1; b++) for (let i = 0; i < gw - 1; i++) {
            const o = k * gw * gh + b * gw + i, a = U[o]; let e = U[o + 1], c = U[o + gw], d = U[o + gw + 1];
            if (pole) { e = a + wrapPi(e - a); c = a + wrapPi(c - a); d = a + wrapPi(d - a); }
            let l = Math.floor((Math.min(a, e, c, d) + q.az0) * uS) - q.c0 - 2, h = Math.floor((Math.max(a, e, c, d) + q.az0) * uS) - q.c0 + 3;
            let r0 = Math.floor((Math.min(V[o], V[o + 1], V[o + gw], V[o + gw + 1]) + 2) * vS) - 4, r1 = Math.floor((Math.max(V[o], V[o + 1], V[o + gw], V[o + gw + 1]) + 2) * vS) + 5;
            if (pole) { const X = i * B - mg, Y = b * B - mg; if (px > X - 24 && px < X + B + 24 && py > Y - 24 && py < Y + B + 24) { l = 0; h = nC - 1; if (pole < 0) r0 = 0; else r1 = RT; } }
            if (r0 < 0) r0 = 0; if (r1 > RT) r1 = RT; if (r0 < rMin) rMin = r0; if (r1 > rMax) rMax = r1;
            for (let n = l; n <= h; n++) { const m = pole ? ((n % nC) + nC) % nC : n; if (m < 0 || m >= nC) continue; if (r0 < i32[lo + m]) i32[lo + m] = r0; if (r1 > i32[hi + m]) i32[hi + m] = r1; }
          }
        }
      }
      q.rB = rMin; this.rE = rMax; q.stride = (rMax - rMin + 12) & ~7;
      if ((nC <= 8380 && nC * q.stride < TX) || tries > 8) break;
    }
    // Columns none of the predicted views looks into still get a few texels, spread over their whole height by the core:
    // should the camera turn further than expected it finds blurred scenery there, never a black hole.
    { let near = -1; for (let n = 0; n < q.nC; n++) { if (i32[hi + n] >= i32[lo + n]) { near = n; continue; } let k = near; if (k < 0) for (let m = n + 1; m < q.nC; m++) if (i32[hi + m] >= i32[lo + m] && i32[hi + m] - i32[lo + m] > 5) { k = m; break; } if (k < 0) break; const mid = (i32[lo + k] + i32[hi + k]) >> 1; i32[lo + n] = Math.max(q.rB, mid - 2); i32[hi + n] = Math.min(this.rE, mid + 2); } }
    q.x = p[0]; q.y = p[1]; q.z = p[2]; q.ds = (q.stride >> 2) + 3; q.fh = (q.stride + 7) >> 3; this.rl0 = Math.floor(q.rB / CS); this.NR = Math.ceil(this.rE / CS) + 2 - this.rl0; this.nL = pole ? q.nC / CS : Math.ceil(q.nC / CS) + 1;
    this.tables(j.sky);
    // ── coarse cells: row span and azimuth constants
    const { nC, uS, c0 } = q, { NR, nL, rl0 } = this, clo = this.a.clo >> 2, chi = this.a.chi >> 2, ce = this.a.cela >> 2, ca = this.a.cola >> 2, sz = p[P.SZ], ia = (az: number) => Math.sqrt(Math.abs(wrapPi(wrapPi(az) - sz)) / Math.PI) * (SA - 1);
    for (let k = 0; k < nL; k++) {
      let l = 1 << 29, h = -1;
      for (let n = -CS; n <= CS; n++) { let c = k * CS + n; if (pole) c = ((c % nC) + nC) % nC; else if (c < 0 || c >= nC) continue; if (i32[lo + c] < l) l = i32[lo + c]; if (i32[hi + c] > h) h = i32[hi + c]; }
      const az = (k * CS + c0) / uS, t = ((az % 6.283185307) + 6.283185307) % 6.283185307;
      i32[clo + k] = h < 0 ? 0 : Math.max(rl0, Math.floor(l / CS)); i32[chi + k] = h < 0 ? -1 : Math.min(rl0 + NR - 1, Math.ceil(h / CS) + 1);
      f32[ce + k * 4] = Math.sin(az); f32[ce + k * 4 + 1] = Math.cos(az); f32[ce + k * 4 + 2] = ia(az); f32[ce + k * 4 + 3] = t;
    }
    for (let n = 0; n < nC; n++) { const az = (n + c0) / uS; f32[ca + n * 4] = Math.sin(az); f32[ca + n * 4 + 1] = Math.cos(az); f32[ca + n * 4 + 2] = ia(az); f32[ca + n * 4 + 3] = (((az / 6.283185307) % 1) + 1) % 1; }
    // ── bloom: last pass's glow in, this pass's highlights out
    const o = this.a.c >> 2, bl = j.bloom, x0 = Math.floor((c0 / uS / 6.283185307) * BINX) - 1, bw = pole ? BINX : Math.min(BINX, Math.ceil((nC / uS / 6.283185307) * BINX) + 3), by = Math.max(0, Math.floor((q.rB * BINY) / 4 / q.vS) - 1), bh = Math.min(BINY - by, Math.ceil((this.rE * BINY) / 4 / q.vS) - by + 2);
    i32[o + I.BLM] = bl ? this.a.blm : 0; if (bl) { f32.set(bl.d, this.a.blm >> 2); i32[o + I.BX] = ((bl.x % BINX) + BINX) % BINX; i32[o + I.BY] = bl.y; i32[o + I.BW] = bl.w; i32[o + I.BH] = bl.h; }
    this.bin = [x0, by, bw, bh]; for (let k = 0; k < bw; k++) { const c = ((((x0 + k) % BINX) + BINX) % BINX) * BINY; f32.fill(0, (this.a.bn >> 2) + c * 4, (this.a.bn >> 2) + (c + BINY) * 4); f32.fill(0, (this.a.bc >> 2) + c, (this.a.bc >> 2) + c + BINY); }
    this.placeStars();
    this.at = j.i; this.col = -1; this.local = 0; this.blocks.length = 0; this.texels = 0; this.spent = performance.now() - t0;
  }

  /** Per-pass tables and the native context. */
  private tables(sky: SkyMeta | null): void {
    const { f32, f64, i32, u8 } = this.n, q = this.lay, p = this.p, a = this.a, g = p[P.GR], CY = p[1], sl = a.slope >> 2, co = a.cosr >> 2, se = a.secr >> 2, { vS } = q, { RT, CS } = this;
    // by square root of distance: mip level the height is read from, and the coarsest one the ground's footprint allows
    const agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < 1024; k++) {
      const d = ((k + 0.5) / 4.6) ** 2, foot = Math.max(d / vS, Math.min((d * d) / (agl * vS), d * 0.05) * 0.4), l = Math.log2(foot / TEXEL) + 0.35, t = d * g;
      u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0; u8[a.glv + k] = t < 145 ? 0 : t < 310 ? 1 : 2;
    }
    // aerial perspective: mean extinction between the camera and a target altitude
    const mh = p[P.MH], eR = Math.exp(-CY / 8000), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b = 0; b <= FB; b++) {
      const h = b * BIN, d = CY - h, z = Math.abs(d) < 2, r = z ? eR : (8000 * (Math.exp(-h / 8000) - eR)) / d, m = (z ? eM : (1500 * (Math.exp(-h / 1500) - eM)) / d) * p[P.FM] + (z ? eF : (mh * (Math.exp(-h / mh) - eF)) / d) * p[P.MI];
      for (let c = 0; c < 3; c++) f32[(a.fog >> 2) + b * 4 + c] = p[P.FR + c] * r + m;
    }
    for (let r = 0; r <= RT + 1; r++) { let v = r / vS - 2; v = v > 1.9995 ? 1.9995 : v < -1.9995 ? -1.9995 : v; const s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v, h = Math.sqrt(1 + s * s); f32[sl + r] = s; f32[se + r] = h; f32[co + r] = 1 / h; }
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / CS) + 2); i < n; i++) { const s = f32[sl + Math.min(RT, i * CS)]; f32[(a.skye >> 2) + i] = skyRow(Math.atan(s)); f32[(a.hze >> 2) + i] = p[P.OC] * Math.exp(-Math.abs(s) * 8); }
    for (let i = 0; i < 32; i++) { const t = i / 31, v = 2 * t * t; f32[(a.re >> 2) + i] = skyRow(Math.atan(v > 1 ? 1 / Math.max(0.0005, 2 - v) : v)); }

    const o = a.c >> 2, fo = o + FO, w = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    f64[(a.c + DO) >> 3] = p[0] / TEXEL + BIAS; f64[((a.c + DO) >> 3) + 1] = p[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS; f32[fo + F.IVS] = 1 / vS; f32[fo + F.GK] = g * 0.45; f32[fo + F.US] = q.uS; f32[fo + F.HMAX] = this.hMax; f32[fo + F.AZ0] = q.az0; f32[fo + F.C0] = q.c0; f32[fo + F.HZI] = hI; f32[fo + F.HZF] = hz - hI; f32[fo + F.HZT] = 0.4 * Math.min(1, p[P.MI] * 2500);
    w[o + I.CS] = CS; w[o + I.RL0] = this.rl0; w[o + I.NR] = this.NR; w[o + I.RB] = q.rB; w[o + I.STRIDE] = q.stride; w[o + I.NL] = this.nL; w[o + I.POLE] = q.pole; w[o + I.DS] = q.ds; w[o + I.NC] = q.nC;
    if (sky) {
      const b = MAP.sky[sky.buf];
      w[o + I.GC] = b.g; w[o + I.GZ] = b.z; w[o + I.RCL] = b.rcl; w[o + I.GJ0] = sky.j0; w[o + I.GNJ] = sky.nj; w[o + I.GR0] = sky.r0; w[o + I.GNR] = sky.nr; w[o + I.GNA] = sky.na;
      f32[fo + F.GEX] = p[P.EX] / sky.ex; f32[fo + F.GUS] = sky.ug; f32[fo + F.GVS] = sky.vg; f32[fo + F.GDX] = wrapD(p[0] - sky.x) + p[P.WX] - sky.wx; f32[fo + F.GDY] = p[1] - sky.y; f32[fo + F.GDZ] = wrapD(p[2] - sky.z) + p[P.WZ] - sky.wz;
    } else w[o + I.GC] = 0;
  }

  /** Advances the pass until `until` (performance.now time); true when our share has just been finished. */
  step(until: number, held: () => boolean = () => false): boolean {
    const j = this.job; if (!j) return false;
    const q = this.lay, a = this.a, ex = this.n.ex, p = this.p, o = a.c >> 2, t0 = performance.now(), dv = p[P.DV + 1], rad = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, dv * dv))), sun = p[P.DC] > 0.01, dA = Math.atan2(p[P.DV], -p[P.DV + 2]); let left = true;
    while (left && this.at * BLOCK < q.nC) {
      const c0 = this.at * BLOCK, c1 = Math.min(q.nC, c0 + BLOCK);
      if (this.col < 0) { ex.cells(a.c, (c0 / this.CS) | 0, Math.min(this.nL, Math.ceil(c1 / this.CS) + 1)); if (q.pole && c1 === q.nC && c0 > 0) ex.cells(a.c, 0, 1); this.n.i32[o + I.LC] = this.local - c0; this.col = c0; }
      while (left && this.col < c1) {
        const c = this.col, near = sun && Math.abs(wrapPi(wrapPi((c + 4 + q.c0) / q.uS) - dA)) < rad + 8 / q.uS, e = Math.min(c1, c + (near ? 1 : 8));
        ex.columns(a.c, c, e); if (near) this.disc(c); this.col = e; left = performance.now() < until && !held();
      }
      if (this.col >= c1) {
        const l = this.local, n = c1 - c0; if (this.ns) this.stars(c0, c1);
        if (p[P.SH] > 0) ex.sharp(a.c, l, l + n, Math.round(p[P.SH] * 64));
        ex.flatmap(a.c, l, l + n, 3); this.blocks.push(c0, c1); this.local += (n + 7) & ~7; this.at += j.n; this.col = -1;
        const lo = a.lo >> 2, hi = a.hi >> 2; for (let c = c0; c < c1; c++) this.texels += Math.max(0, this.n.i32[hi + c] - this.n.i32[lo + c] + 1);
      }
    }
    this.spent += performance.now() - t0;
    return this.at * BLOCK >= q.nC;
  }

  /** Packs the finished share for the page, into `buf` if it is big enough. */
  finish(buf: ArrayBuffer | null): Share {
    const q = this.lay, a = this.a, { u8, f32 } = this.n, L = this.local, pitch = L + 8, n0 = pitch * q.stride * 4, n1 = (L >> 2) * q.ds * 4, n2 = n1 * 4, n3 = (L >> 3) * q.fh, all = n0 + n1 + n2 + n3; this.job = null;
    if (!buf || buf.byteLength < all) buf = new ArrayBuffer(Math.ceil((all * 1.25) / 64) * 64);
    this.n.ex.turn(a.pol, q.stride, L, a.rows, pitch); const d = new Uint8Array(buf); d.set(u8.subarray(a.rows, a.rows + n0)); d.set(u8.subarray(a.idp, a.idp + n1), n0); d.set(u8.subarray(a.tdp, a.tdp + n2), n0 + n1); d.set(u8.subarray(a.flt, a.flt + n3), n0 + n1 + n2);
    const [x, y, w, h] = this.bin, b = new Float32Array(w * h * 5), bn = a.bn >> 2, bc = a.bc >> 2;
    for (let i = 0, k = 0; i < w; i++) { const c = ((((x + i) % BINX) + BINX) % BINX) * BINY + y; for (let r = 0; r < h; r++, k += 5) { const s = bn + (c + r) * 4; b[k] = f32[s]; b[k + 1] = f32[s + 1]; b[k + 2] = f32[s + 2]; b[k + 3] = f32[s + 3]; b[k + 4] = f32[bc + c + r]; } }
    return { lay: { ...q, pitch }, blocks: Int32Array.from(this.blocks), cols: L, buf, bins: { x, y, w, h, d: b }, ms: this.spent, tx: this.texels };
  }

  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  private disc(n: number): void {
    const { f32, i32 } = this.n, q = this.lay, a0 = this.a, p = this.p, { CS, rl0 } = this, lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 0.0095 : 0.0068, reach = moon ? 0.045 : 0.085, sl = a0.slope >> 2, co = a0.cosr >> 2, ct = a0.ct >> 2, { vS } = q, r0 = i32[(a0.lo >> 2) + n], r1 = i32[(a0.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(a0.cola >> 2) + n * 4], cA = f32[(a0.cola >> 2) + n * 4 + 1], rT = i32[(a0.rowT >> 2) + n], cB = (a0.pol >> 2) + (n + i32[(a0.c >> 2) + I.LC]) * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = ((vmap(ly * hl) + 2) * vS) | 0, w = Math.ceil(reach * vS), iRS = 1 / CS;
    for (let r = Math.max(rT, r0, m - w), e = Math.min(r1, m + w); r <= e; r++) {
      const c = f32[co + r], dx = sA * c, dy = f32[sl + r] * c, dz = -cA * c, a = Math.sqrt(Math.max(0, 2 - 2 * (dx * lx + dy * ly + dz * lz)));
      if (a > reach) continue;
      const i = (r * iRS) | 0, o = ct + (i - rl0) * 4 + 3, T = f32[o] + (f32[o + 4] - f32[o]) * (r * iRS - i);
      if (T < 0.01) continue;
      let k = (rad - a) * vS + 0.5; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const fo = 1 - a / reach;
      let g: number;
      if (moon) {
        const X = (dz * lx - dx * lz) * hl / -rad, Y = (dy - ly) / rad; let t = 1;
        if (k > 0) for (let s = 0; s < 20; s += 4) { const ex = X - MARIA[s], ey = Y - MARIA[s + 1]; t -= MARIA[s + 3] * Math.exp(-(ex * ex + ey * ey) / (MARIA[s + 2] * MARIA[s + 2])); }
        g = k * t * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (a / rad) ** 2))) * 0.5 + 0.022 * fo * fo * fo + 0.05 * Math.exp(-Math.max(0, a - rad) * 260);
      } else g = k + 0.05 * Math.exp(-Math.max(0, a - rad) * 210) + 0.0042 * fo * fo * fo;
      g *= T;
      const x = i32[cB + r], R = Math.sqrt(INV[x & 255] + p[P.DC] * g) * 1024, G = Math.sqrt(INV[(x >>> 8) & 255] + p[P.DC + 1] * g) * 1024, B2 = Math.sqrt(INV[(x >>> 16) & 255] + p[P.DC + 2] * g) * 1024;
      i32[cB + r] = TONE[R > 4095 ? 4095 : R | 0] | (TONE[G > 4095 ? 4095 : G | 0] << 8) | (TONE[B2 > 4095 ? 4095 : B2 | 0] << 16);
    }
  }
  /** Polar position of every star in this pass. */
  private placeStars(): void {
    const p = this.p, q = this.lay; this.ns = 0; if (p[P.NI] <= 0.03) return;
    const c = Math.cos(p[P.SA]), s = -Math.sin(p[P.SA]), sl = Math.sin(LAT), cl = Math.cos(LAT);
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c - STARS[o + 1] * s, b = STARS[o] * s + STARS[o + 1] * c, z = STARS[o + 2], Y = -b * cl + z * sl; if (Y < 0.012) continue;
      const Z = -b * sl - z * cl, az = Math.atan2(a, -Z); let u = (q.pole ? az : q.az0 + wrapPi(az - q.az0)) * q.uS - q.c0; if (q.pole) u = ((u % q.nC) + q.nC) % q.nC;
      if (u < 0 || u >= q.nC - 1) continue; const k = this.ns++; this.su[k] = u; this.sv[k] = (vmap(Y / (Math.sqrt(a * a + Z * Z) + 1e-6)) + 2) * q.vS; this.si[k] = i;
    }
  }
  /** Splats the stars of columns [a, b) with sub-pixel weights into the sky part of the buffer. */
  private stars(a: number, b: number): void {
    const { f32, i32 } = this.n, p = this.p, NI = p[P.NI], tm = p[P.TM], { vS, rB, stride } = this.lay, { CS, rl0, NR, nL } = this, lo = this.a.lo >> 2, hi = this.a.hi >> 2, rT = this.a.rowT >> 2, pol = (this.a.pol >> 2) + (this.local - a) * stride - rB, cld = this.a.cld >> 2;
    for (let k = 0; k < this.ns; k++) {
      const u = this.su[k]; if (u < a || u >= b - 1) continue;
      const v = this.sv[k], i = this.si[k], o = i * 5, iu = u | 0, iv = v | 0, V = v / vS - 2, Y = V > 1 ? 1 : Math.min(1, V); if (iv < i32[lo + iu] || iv >= i32[hi + iu] || iv <= i32[rT + iu] || iv <= i32[rT + iu + 1]) continue;
      const T = f32[cld + (Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1)) * 4 + 3], m = STARS[o + 3], A = m * T * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + (i % 7)) + i)) * 330;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y = 1 - n; y <= n; y++) for (let x = 1 - n; x <= n; x++) {
        const cu = iu + x, rv = iv + y; if (cu < a || cu >= b || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v - rv, g = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), t = pol + cu * stride + rv, d = i32[t];
        i32[t] = Math.min(255, (d & 255) + g * kR) | (Math.min(255, ((d >>> 8) & 255) + g * 0.95) << 8) | (Math.min(255, ((d >>> 16) & 255) + g * kB) << 16);
      }
    }
  }
}

// ── sky thread ───────────────────────────────────────────────────────────────
export interface SkyJob { p: Float64Array; ax: number[]; half: number; cell: number; lut: Float32Array | null; seq: number }
export class Sky {
  readonly n: Native;
  private c: number; private az: number; private sl: number; private gm: number; private gs: number; private lut: number; private thr: number; private amb: number; private mw: number;
  private top = 0; private mwA = 99; private gen = 0; private buf = 0; private thr0 = new Float32Array(CH); private amb0 = new Float32Array(CH);
  rays = 0;
  constructor(mem: WebAssembly.Memory | null, strips: number, plain = false) {
    const base = MAP.end + strips * STRIP_MEM, b = new Bump(base, base + SKY_MEM), stack = b.take(STACK);
    this.n = native(mem, stack + STACK, plain); constants(this.n, film);
    this.c = b.take(CTX); this.az = b.take(2100 * 16); this.sl = b.take(2100 * 16); this.lut = b.take(SA * SE * 16); this.thr = b.take((CH + 1) * 4); this.amb = b.take((CH + 1) * 4); this.mw = b.take(MA * ME * 4); this.gm = b.take(SKY_CELLS * 4); this.gs = b.take(SKY_CELLS * 4); const tmp = b.take(2100 * 16);
    bind(this.n, this.c); const w = this.n.i32, o = this.c >> 2;
    w[o + I.GAZ] = this.az; w[o + I.GSL] = this.sl; w[o + I.LUT] = this.lut; w[o + I.THR] = this.thr; w[o + I.AMB] = this.amb; w[o + I.MWAY] = this.mw; w[o + I.GM] = this.gm; w[o + I.GS] = this.gs; w[o + I.TMPC] = tmp;
  }
  take(parts: Part[] | null): void { if (parts) apply(this.n, parts); }
  /** A new world: its highest ground is looked up again. */
  worldReady(): void { this.top = 0; }

  /** Galactic band in local azimuth / elevation, refreshed as the sky turns. */
  private milkyWay(sa: number): void {
    this.mwA = sa;
    const c = Math.cos(sa), s = -Math.sin(sa), sl = Math.sin(LAT), cl = Math.cos(LAT), gc = Math.cos(GT), gs = Math.sin(GT), w = new Int8Array(this.n.mem.buffer as ArrayBuffer, MAP.wisp, 65536), m0 = this.mw >> 2;
    for (let e = 0; e < ME; e++) for (let a = 0; a < MA; a++) {
      const az = (a / MA) * 6.28319, el = (e / (ME - 1)) * 1.5708, q = Math.cos(el), X = Math.sin(az) * q, Y = Math.sin(el), Z = -Math.cos(az) * q, e2 = -Y * cl - Z * sl, z = Y * sl - Z * cl, x = X * c + e2 * s, y = -X * s + e2 * c;
      const gy = y * gc + z * gs, b = -y * gs + z * gc, l = Math.atan2(gy, x) * 40.74, i = (((b * 190 + 400) & 255) << 8) | ((l + 512) & 255), j = (((b * 420 + 900) & 255) << 8) | ((l * 2 + 640) & 255);
      this.n.f32[m0 + e * MA + a] = Math.max(0, Math.exp(-((b / 0.2) ** 2)) * (0.62 + w[i] * 0.0036) - Math.exp(-((b / 0.055) ** 2)) * Math.max(0, w[j] + 30) * 0.0042) * Math.min(1, el * 5);
    }
  }

  private job: SkyJob | null = null; private span: number[] = []; private nb = 0; private kb = 0; private rb0 = 0; private nj = 0; private nr = 0; private na = 0; private j0 = 0; private ug = 0; private vg = 0; private ms = 0;
  get busy(): boolean { return this.job !== null; }
  /** Milliseconds of work in the finished sky. */
  get spent(): number { return this.ms; }
  /** Starts the cone of `half` radians around `ax`, cells `cell` radians wide. */
  begin(m: SkyJob): void {
    const { f32, i32 } = this.n, p = m.p, o = this.c >> 2, fo = o + FO, CY = p[1], el0 = Math.asin(clamp(m.ax[1], -1, 1)), az0 = Math.atan2(m.ax[0], -m.ax[2]), cs = Math.cos(m.half), full = Math.abs(el0) + m.half > 1.5, t0 = performance.now(), span = this.span; this.job = m;
    if (m.lut) putLut(this.n, this.lut, m.lut);
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    if (this.top === 0) for (let i = 0, k = MAP.maxC >> 2; i < 128 * 128; i++) this.top = Math.max(this.top, f32[k + i]);
    f32[fo + F.HMAX] = this.top;
    cloudProfile(p[P.CV], p[P.ST], this.thr0, this.amb0); f32.set(this.thr0, this.thr >> 2); f32.set(this.amb0, this.amb >> 2); f32[(this.thr >> 2) + CH] = 2; f32[(this.amb >> 2) + CH] = 1;
    if (p[P.NI] > 0.03 && Math.abs(p[P.SA] - this.mwA) > 0.008) this.milkyWay(p[P.SA]);
    f32[fo + F.HZI] = Math.min(SE - 2, skyRow(0.02) | 0); f32[fo + F.MWK] = p[P.NI] > 0.03 ? p[P.NI] * p[P.EX] * 0.0036 : 0;
    // ── the smallest window of whole 4 x 4 blocks around the cone
    const cm = Math.abs(el0) - m.half < 0 ? 1 : Math.cos(Math.abs(el0) - m.half), wob = (x: number, k: number) => ((x % k) + k) % k;
    let na = 0, vg = 0, jb0 = 0, nb = 0, rb0 = 0, rb1 = 0, nj = 0, nr = 0;
    for (let cell = m.cell; ; cell *= 1.15) {
      na = clamp(Math.round((6.283185 * Math.max(0.35, cm)) / cell / 4) * 4, 64, 2048); vg = 1 / cell; const NB = na / 4, half = full ? NB / 2 : Math.min(NB / 2 - 1, Math.ceil((Math.asin(Math.min(1, Math.sin(Math.min(1.57, m.half)) / Math.max(0.02, Math.cos(el0)))) * na) / 6.283185 / 4) + 2), mid = Math.round((az0 * na) / 6.283185 / 4);
      jb0 = full ? 0 : mid - Math.floor(half); nb = full ? NB : Math.floor(half) * 2; rb0 = 1e9; rb1 = -1; span.length = 0;
      for (let b = 0; b < nb; b++) {
        const az = ((jb0 + b + 0.5) * 4 * 6.283185) / na - az0, A = Math.cos(el0) * Math.cos(az), B = Math.sin(el0), R = Math.hypot(A, B), ph = Math.atan2(B, A), w = R > cs ? Math.acos(cs / R) : -1;
        if (w < 0) { span.push(1, 0); continue; }
        const e0 = clamp(ph - w, -1.5706, 1.5706), e1 = clamp(ph + w, -1.5706, 1.5706), l = Math.max(0, Math.floor(((vmap(Math.tan(e0)) + 2) * vg) / 4) - 1), h = Math.floor(((vmap(Math.tan(e1)) + 2) * vg) / 4) + 1; span.push(l, h); rb0 = Math.min(rb0, l); rb1 = Math.max(rb1, h);
      }
      nj = full ? na : nb * 4 + 5; nr = (rb1 - rb0 + 1) * 4 + 5; if (nj * nr <= SKY_CELLS && nr < 2100) break;
    }
    const j0 = wob(jb0 * 4, na), r0 = rb0 * 4; this.buf = (this.buf + 1) % MAP.sky.length; const b = MAP.sky[this.buf], ug = na / 6.283185307, sz = p[P.SZ], fall = Math.exp(-CY / 6000);
    for (let j = 0; j < nj; j++) { const az = (j0 + j) / ug, a = (this.az >> 2) + j * 4; f32[a] = Math.sin(az); f32[a + 1] = Math.cos(az); f32[a + 2] = Math.sqrt(Math.abs(wrapPi(wrapPi(az % 6.283185307) - sz)) / Math.PI) * (SA - 1); f32[a + 3] = (((az / 6.283185307) % 1) + 1) % 1; }
    for (let r = 0; r < nr; r++) { const v = clamp((r0 + r) / vg - 2, -1.9995, 1.9995), s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v, a = (this.sl >> 2) + r * 4; f32[a] = s; f32[a + 1] = 1 / Math.sqrt(1 + s * s); f32[a + 2] = fall; f32[a + 3] = s <= 0 ? -1 : (Math.atan(s) / 1.5708) * (ME - 1.001); }
    i32[o + I.GC] = b.g; i32[o + I.GZ] = b.z; i32[o + I.RCL] = b.rcl; i32[o + I.GNJ] = nj; i32[o + I.GNR] = nr; i32[o + I.GNA] = na; i32[o + I.GEN] = ++this.gen; i32[o + I.RAYS] = 0;
    // everything outside the cone is clear sky
    for (let j = 0; j < nj; j++) { const k = Math.min(nb - 1, j >> 2), prev = Math.max(0, k - 1), l = Math.min(span[k * 2], span[prev * 2]) * 4 - r0, h = Math.max(span[k * 2 + 1], span[prev * 2 + 1]) * 4 - r0 + 4, g = (b.g >> 2) + j * nr * 4, z = (b.z >> 2) + j * nr; for (let r = 0; r < nr; r++) if (r < l || r > h) { f32[g + r * 4] = f32[g + r * 4 + 1] = f32[g + r * 4 + 2] = 0; f32[g + r * 4 + 3] = 1; f32[z + r] = 0; } }
    this.nb = nb; this.kb = 0; this.rb0 = rb0; this.nj = nj; this.nr = nr; this.na = na; this.j0 = j0; this.ug = ug; this.vg = vg; this.ms = performance.now() - t0;
  }
  /** Works until `until`; the description of the finished sky once it is done, else null. */
  step(until: number, held: () => boolean = () => false): SkyMeta | null {
    const m = this.job; if (!m) return null; const { f32, i32, ex } = this.n, p = m.p, t0 = performance.now(), sp = this.span;
    while (this.kb < this.nb) { const k = this.kb++; if (sp[k * 2 + 1] >= sp[k * 2]) ex.skyblocks(this.c, k, sp[k * 2] - this.rb0, sp[k * 2 + 1] - this.rb0); if (performance.now() >= until || held()) { this.ms += performance.now() - t0; return null; } }
    const b = MAP.sky[this.buf]; ex.skydilate(this.c, 0, this.nj, 0, this.nr);
    if (p[P.OW] > 0 || p[P.WE] > 0.05 || (this.gen & 3) === 1 || this.gen < 6) ex.mirror(this.c, 0, 128); else { const q = MAP.sky[(this.buf + MAP.sky.length - 1) % MAP.sky.length].rcl >> 2; f32.copyWithin(b.rcl >> 2, q, q + 128 * 14 * 4); }
    this.rays = i32[(this.c >> 2) + I.RAYS]; this.job = null; this.ms += performance.now() - t0;
    return { buf: this.buf, seq: m.seq, x: p[0], y: p[1], z: p[2], wx: p[P.WX], wz: p[P.WZ], na: this.na, nj: this.nj, j0: this.j0, nr: this.nr, r0: this.rb0 * 4, ug: this.ug, vg: this.vg, ex: p[P.EX] };
  }
}
export { WORLD };
