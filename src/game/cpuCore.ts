// Software renderer: drives the compiled core in native/patrol.c.
//
// Strip renders one vertical slice of the picture in two decoupled halves. A
// world pass shades terrain, sea and sky into a world-aligned polar buffer, in
// small time slices, for where the camera is about to be. Every display frame
// then warps the newest finished pass to the current camera, corrected for
// parallax by depth, so motion never waits for shading.
//
// Sky runs on its own thread and ray-marches the clouds around the view axis.
import { SA, SE, skyRow } from "./atmosphere";
import { cloudProfile, CH, LEVELS } from "./bake";
import { H_OFF, H_SCALE, LOGN, N, TEXEL, WORLD } from "./config";
import { P } from "./env";
import { clamp, mulberry, wrapD, wrapPi } from "./math";
import { apply, Bump, constants, F, I, MAP, native, SKY_CELLS, SKY_MEM, STACK, STRIP_MEM, type Native, type Part } from "./native";

const BIAS = 2 * N, CURV = 1 / (2 * 6371000), FB = 14, BIN = 300, KM = 1400;
/** Polar texels one pass may use. */
const TX = 2_200_000;

export const curve = (x: number): number => {
  x *= 0.92;
  let y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  y = y < 0 ? 0 : y > 1 ? 1 : y;
  return Math.round((y <= 0.0031308 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055) * 255);
};
/** sRGB(ACES(x)) indexed by sqrt(x) * 1024. */
export const TONE = (() => { const t = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) t[i] = curve((i / 1024) ** 2); return t; })();
/** Linear radiance behind an 8-bit display value: the inverse of TONE. */
const INV = (() => { const t = new Float32Array(256); for (let v = 0, i = 0; v < 256; v++) { while (i < 4096 && TONE[i] < v) i++; t[v] = (i / 1024) ** 2; } return t; })();
const SQ = (() => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) t[i] = (i / 255) ** 2; return t; })();

// ── night sky ────────────────────────────────────────────────────────────────
const NS = 1500, GT = 1.05, MA = 128, ME = 36, LAT = (38 * Math.PI) / 180;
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
  w[o + I.WAVES] = MAP.waves; w[o + I.WISP] = MAP.wisp; w[o + I.MAXC] = MAP.maxC; w[o + I.CIR] = MAP.cir; w[o + I.OCC] = MAP.occ; w[o + I.TONE] = MAP.tone; w[o + I.WTAB] = MAP.wtab;
}
/** RGB table to four-lane texels. */
function putLut(n: Native, at: number, l: Float32Array): void { for (let i = 0, o = at >> 2; i < SE * SA; i++, o += 4) { n.f32[o] = l[i * 3]; n.f32[o + 1] = l[i * 3 + 1]; n.f32[o + 2] = l[i * 3 + 2]; n.f32[o + 3] = 0; } }

/** Everything a finished pass needs to be shown again. */
class Pass {
  p = new Float64Array(P.SIZE);
  uS = 1; vS = 1; c0 = 0; nC = 0; RT = 0; rB = 0; rE = 0; stride = 0; pole = 0; az0 = 0; CS = 4; rl0 = 0; NR = 0; nL = 0; ds = 0;
  constructor(readonly c: number, readonly pol: number, readonly idp: number, readonly tdp: number, readonly cld: number, readonly clz: number, readonly lo: number, readonly hi: number) {}
}

export class Strip {
  readonly n: Native;
  /** What is left of this worker's memory. */
  readonly room: Bump;
  private front: Pass; private back: Pass;
  private a: Record<"dist" | "invD" | "dTex" | "camK" | "lev" | "skip" | "kInv" | "slope" | "cosr" | "secr" | "fog" | "cola" | "rowT" | "dep" | "flag" | "wi" | "wh" | "ww" | "col" | "wf" | "ws" | "ct" | "cz" | "sk" | "erow" | "efr" | "re" | "sky" | "cela" | "clo" | "chi" | "skye" | "hze" | "gu" | "gv" | "glr" | "out" | "lut", number>;
  private K = 0; private grow = 0; private hMax = 3000; private lutOk = false; private worldOk = false; private sunOk = false; private lightOk = false;
  private at = -1; private cellAt = 0; private sharpAt = 0; private stage = 0;
  /** True once at least one pass can be displayed. */
  shown = false;
  /** Milliseconds of work in the current pass, and the polar texels it covers. */
  spent = 0; texels = 0;

  constructor(mem: WebAssembly.Memory | null, index: number, plain = false) {
    const base = MAP.end + (mem ? index : 0) * STRIP_MEM, b = (this.room = new Bump(base, base + STRIP_MEM)), stack = b.take(STACK);
    this.n = native(mem, stack + STACK, plain);
    const f = (k: number) => b.take(k * 4), g = (k: number) => b.take(k * 16), R = 9100;
    this.a = {
      dist: f(KM), invD: f(KM), dTex: f(KM), camK: f(KM), lev: b.take(KM), skip: b.take(KM * 2), kInv: f(1024), slope: f(R), cosr: f(R), secr: f(R), fog: g(FB + 1), cola: g(8400), rowT: f(8400),
      dep: f(R), flag: b.take(R), wi: f(R), wh: f(R), ww: f(R), col: g(R), wf: f(R), ws: f(R), ct: g(2400), cz: f(4800), sk: g(2400), erow: f(128), efr: f(128), re: f(32), sky: g(TX / 16 + 4000), cela: g(2200), clo: f(2200), chi: f(2200), skye: f(2400), hze: f(2400),
      gu: f(42000), gv: f(42000), glr: g(42000), out: b.take(5 << 20), lut: g(SA * SE),
    };
    const pass = () => new Pass(b.take(2048), b.take(TX * 4), b.take(TX / 4 + 80000), b.take(TX / 4 + 80000), g(TX / 16 + 4000), f(TX / 8 + 8000), f(8400), f(8400));
    this.front = pass(); this.back = pass();
    constants(this.n, curve);
    const w = this.n.i32, S: [number, number][] = [[I.DIST, this.a.dist], [I.INVD, this.a.invD], [I.DTEX, this.a.dTex], [I.CAMK, this.a.camK], [I.LEV, this.a.lev], [I.SKIP, this.a.skip], [I.KINV, this.a.kInv], [I.SLOPE, this.a.slope], [I.COSR, this.a.cosr], [I.SECR, this.a.secr], [I.FOG, this.a.fog], [I.COLA, this.a.cola], [I.TMPC, this.a.rowT], [I.DEP, this.a.dep], [I.FLAG, this.a.flag], [I.WI, this.a.wi], [I.WH, this.a.wh], [I.WW, this.a.ww], [I.COL, this.a.col], [I.WF, this.a.wf], [I.WS, this.a.ws], [I.CT, this.a.ct], [I.CZ, this.a.cz], [I.SK, this.a.sk], [I.EROW, this.a.erow], [I.EFR, this.a.efr], [I.RE, this.a.re], [I.SKY, this.a.sky], [I.CELA, this.a.cela], [I.CLO, this.a.clo], [I.CHI, this.a.chi], [I.SKYE, this.a.skye], [I.HZE, this.a.hze], [I.GU, this.a.gu], [I.GV, this.a.gv], [I.OUT, this.a.out], [I.LUT, this.a.lut]];
    for (const q of [this.front, this.back]) {
      bind(this.n, q.c); for (const [k, v] of S) w[(q.c >> 2) + k] = v;
      w[(q.c >> 2) + I.POL] = q.pol; w[(q.c >> 2) + I.IDP] = q.idp; w[(q.c >> 2) + I.TDP] = q.tdp; w[(q.c >> 2) + I.CLD] = q.cld; w[(q.c >> 2) + I.CLZ] = q.clz; w[(q.c >> 2) + I.ROWLO] = q.lo; w[(q.c >> 2) + I.ROWHI] = q.hi; w[(q.c >> 2) + I.RCL] = MAP.sky[0].rcl;
    }
  }

  /** Copies parts into a private memory; with a shared one the baker has already written them. */
  take(parts: Part[] | null): void { if (parts) apply(this.n, parts); }
  worldReady(): void { this.worldOk = true; this.hMax = 0; for (let i = 0, o = MAP.maxC >> 2; i < 128 * 128; i++) this.hMax = Math.max(this.hMax, this.n.f32[o + i]); }
  sunReady(): void { this.sunOk = true; }
  lightReady(): void { this.lightOk = true; }
  setSky(l: Float32Array): void { this.next = l; this.lutOk = true; }
  private next: Float32Array | null = null;
  get ready(): boolean { return this.worldOk && this.sunOk && this.lightOk; }
  get lit(): boolean { return this.lutOk; }
  get busy(): boolean { return this.at >= 0; }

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

  // ── world pass ─────────────────────────────────────────────────────────────
  /**
   * Starts a pass for screen columns [x0, x1) of a W x H view. `views` holds the
   * camera bases (right, up, forward, focal) the pass has to cover while it is on
   * screen: where the camera is predicted to point.
   */
  begin(p: Float64Array, x0: number, x1: number, views: Float64Array, sky: SkyMeta | null): void {
    const q = this.back, W = p[P.W], H = p[P.H], hw = W / 2, hh = H / 2, nv = views.length / 10, { f32, i32 } = this.n, t0 = performance.now();
    q.p.set(p); q.CS = p[P.CS] | 0;
    if (this.next) { putLut(this.n, this.a.lut, this.next); this.next = null; }
    // ── densities: as many columns as the flattest part of the view needs
    let cm = 0, pole = 0;
    for (let k = 0; k < nv; k++) {
      const v = views.subarray(k * 10, k * 10 + 10), f = v[9];
      for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const X = (i / 4 - 0.5) * W, Y = (0.5 - j / 4) * H, dx = v[6] * f + v[0] * X + v[3] * Y, dy = v[7] * f + v[1] * X + v[4] * Y, dz = v[8] * f + v[2] * X + v[5] * Y, h = dx * dx + dz * dz; cm = Math.max(cm, h / (h + dy * dy)); }
      for (let s = -1; s <= 1; s += 2) { const d = v[7] * s; if (d > 0.02) { const sx = hw + (f * v[1] * s) / d, sy = hh - (f * v[4] * s) / d; if (sx > x0 - 22 && sx < x1 + 22 && sy > -22 && sy < H + 22) pole = s; } }
    }
    cm = Math.sqrt(cm); cm = pole ? Math.max(0.22, cm * 0.84) : cm > 0.97 ? 1 : Math.max(0.2, cm);
    const CS = q.CS, lo = q.lo >> 2, hi = q.hi >> 2;
    for (let den = p[P.Q], tries = 0; ; tries++, den *= 0.84) {
      const snap = (x: number) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x) * 32) / 32))), f = p[P.FOC] * den, nA = snap((f * cm * Math.PI * 2) / CS), uS = (nA * CS) / (Math.PI * 2), vS = snap(f / CS) * CS, RT = Math.min(8990, Math.ceil(4 * vS));
      const mid = (x0 + x1) / 2 - hw, az0 = pole ? 0 : Math.atan2(views[6] * views[9] + views[0] * mid, -(views[8] * views[9] + views[2] * mid));
      q.uS = uS; q.vS = vS; q.RT = RT; q.pole = pole; q.az0 = az0;
      const B = 16, mg = 16, gw = Math.ceil((x1 - x0 + mg * 2) / B) + 1, gh = Math.ceil((H + mg * 2) / B) + 1, U = new Float32Array(gw * gh * nv), V = new Float32Array(gw * gh * nv); let u0 = 1e9, u1 = -1e9;
      for (let k = 0, o = 0; k < nv; k++) {
        const v = views.subarray(k * 10, k * 10 + 10), g = v[9];
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++, o++) {
          const X = Math.min(x1 + mg, x0 - mg + i * B) - hw, Y = hh - Math.min(H + mg, j * B - mg), dx = v[6] * g + v[0] * X + v[3] * Y, dy = v[7] * g + v[1] * X + v[4] * Y, dz = v[8] * g + v[2] * X + v[5] * Y, h = Math.sqrt(dx * dx + dz * dz) + 1e-6, u = wrapPi(Math.atan2(dx, -dz) - az0);
          U[o] = u; V[o] = vmap(dy / h); if (u < u0) u0 = u; if (u > u1) u1 = u;
        }
      }
      if (pole) { q.nC = nA * CS; q.c0 = 0; } else { q.c0 = Math.floor(((az0 + u0) * uS) / CS) * CS - CS; q.nC = Math.min(8380, Math.ceil((az0 + u1) * uS) - q.c0 + CS + 2); }
      const nC = q.nC; let rMin = RT, rMax = 0;
      if (nC <= 8380) {
        i32.fill(1 << 29, lo, lo + nC); i32.fill(-1, hi, hi + nC);
        for (let k = 0; k < nv; k++) {
          const v = views.subarray(k * 10, k * 10 + 10), d0 = v[7] * pole, px = d0 > 0.02 ? hw + (v[9] * v[1] * pole) / d0 : -1e9, py = d0 > 0.02 ? hh - (v[9] * v[4] * pole) / d0 : -1e9;
          for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
            const o = k * gw * gh + j * gw + i, a = U[o]; let b = U[o + 1], c = U[o + gw], d = U[o + gw + 1];
            if (pole) { b = a + wrapPi(b - a); c = a + wrapPi(c - a); d = a + wrapPi(d - a); }
            let l = Math.floor((Math.min(a, b, c, d) + az0) * uS) - q.c0 - 1, h = Math.floor((Math.max(a, b, c, d) + az0) * uS) - q.c0 + 2;
            let r0 = Math.floor((Math.min(V[o], V[o + 1], V[o + gw], V[o + gw + 1]) + 2) * vS) - 2, r1 = Math.floor((Math.max(V[o], V[o + 1], V[o + gw], V[o + gw + 1]) + 2) * vS) + 3;
            if (pole) { const X = x0 - mg + i * B, Y = j * B - mg; if (px > X - 14 && px < X + B + 14 && py > Y - 14 && py < Y + B + 14) { l = 0; h = nC - 1; if (pole < 0) r0 = 0; else r1 = RT; } }
            if (r0 < 0) r0 = 0; if (r1 > RT) r1 = RT; if (r0 < rMin) rMin = r0; if (r1 > rMax) rMax = r1;
            for (let n = l; n <= h; n++) { const m = pole ? ((n % nC) + nC) % nC : n; if (m < 0 || m >= nC) continue; if (r0 < i32[lo + m]) i32[lo + m] = r0; if (r1 > i32[hi + m]) i32[hi + m] = r1; }
          }
        }
      }
      q.rB = rMin; q.rE = rMax; q.stride = (rMax - rMin + 8) & ~3;
      if ((nC <= 8380 && nC * q.stride < TX) || tries > 8) break;
    }
    q.ds = (q.stride >> 2) + 3; q.rl0 = Math.floor(q.rB / CS); q.NR = Math.ceil(q.rE / CS) + 2 - q.rl0; q.nL = pole ? q.nC / CS : Math.ceil(q.nC / CS) + 1;
    this.tables(q, sky);
    // ── coarse cells: row span and azimuth constants
    const { nC, uS, c0, NR, nL, rl0 } = q, clo = this.a.clo >> 2, chi = this.a.chi >> 2, ce = this.a.cela >> 2, ca = this.a.cola >> 2, sz = p[P.SZ], ia = (az: number) => Math.sqrt(Math.abs(wrapPi(wrapPi(az) - sz)) / Math.PI) * (SA - 1);
    for (let j = 0; j < nL; j++) {
      let l = 1 << 29, h = -1;
      for (let n = -CS; n <= CS; n++) { let c = j * CS + n; if (pole) c = ((c % nC) + nC) % nC; else if (c < 0 || c >= nC) continue; if (i32[lo + c] < l) l = i32[lo + c]; if (i32[hi + c] > h) h = i32[hi + c]; }
      const az = (j * CS + c0) / uS, t = ((az % 6.283185307) + 6.283185307) % 6.283185307;
      i32[clo + j] = h < 0 ? 0 : Math.max(rl0, Math.floor(l / CS)); i32[chi + j] = h < 0 ? -1 : Math.min(rl0 + NR - 1, Math.ceil(h / CS) + 1);
      f32[ce + j * 4] = Math.sin(az); f32[ce + j * 4 + 1] = Math.cos(az); f32[ce + j * 4 + 2] = ia(az); f32[ce + j * 4 + 3] = t;
    }
    for (let n = 0; n < nC; n++) { const az = (n + c0) / uS; f32[ca + n * 4] = Math.sin(az); f32[ca + n * 4 + 1] = Math.cos(az); f32[ca + n * 4 + 2] = ia(az); f32[ca + n * 4 + 3] = (((az / 6.283185307) % 1) + 1) % 1; }
    let tx = 0; for (let n = 0; n < nC; n++) tx += Math.max(0, i32[hi + n] - i32[lo + n] + 1); this.texels = tx;
    this.stage = 0; this.at = 0; this.cellAt = 0; this.sharpAt = 0; this.spent = performance.now() - t0;
  }

  /** Per-pass tables and the native context. */
  private tables(q: Pass, sky: SkyMeta | null): void {
    const { f32, f64, i32, u8, u16 } = this.n, p = q.p, a = this.a, g = p[P.GR], CY = p[1], dist = a.dist >> 2, invD = a.invD >> 2, dTex = a.dTex >> 2, camK = a.camK >> 2, kInv = a.kInv >> 2, sl = a.slope >> 2, co = a.cosr >> 2, se = a.secr >> 2, { vS, RT, CS } = q;
    if (g !== this.grow) {
      this.grow = g;
      let d = 2.5, k = 0;
      while (d < 47000 && k < KM - 1) { f32[dist + k] = d; f32[invD + k] = 1 / d; f32[dTex + k] = d / TEXEL; k++; d += Math.max(2.4, d * g * (1 + d * 5e-5)); }
      this.K = k;
      for (let i = 0, j = 0; i < 1024; i++) { const t = (i / 4.6) ** 2; while (j < k - 1 && f32[dist + j + 1] < t) j++; i32[kInv + i] = Math.max(0, j - 1); }
      for (let i = 0, n = 0; i < k; i++) { while (n < k - 1 && f32[dist + n + 1] < f32[dist + i] + 370) n++; u16[(a.skip >> 1) + i] = Math.max(0, n - i - 1); }
    }
    const K = this.K, agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < K; k++) {
      const d = f32[dist + k]; f32[camK + k] = CY + d * d * CURV;
      const foot = Math.max(d / vS, Math.min((d * d) / (agl * vS), d * 0.05) * 0.4, d * g * 0.42), l = Math.log2(foot / TEXEL) + 0.35; u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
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

    const o = q.c >> 2, fo = o + 128, w = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    f64[(q.c + 1152) >> 3] = p[0] / TEXEL + BIAS; f64[((q.c + 1152) >> 3) + 1] = p[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS; f32[fo + F.US] = q.uS; f32[fo + F.HMAX] = this.hMax; f32[fo + F.AZ0] = q.az0; f32[fo + F.C0] = q.c0; f32[fo + F.HZI] = hI; f32[fo + F.HZF] = hz - hI; f32[fo + F.HZT] = 0.4 * Math.min(1, p[P.MI] * 2500);
    w[o + I.K] = K; w[o + I.CS] = CS; w[o + I.RL0] = q.rl0; w[o + I.NR] = q.NR; w[o + I.RB] = q.rB; w[o + I.STRIDE] = q.stride; w[o + I.NL] = q.nL; w[o + I.POLE] = q.pole; w[o + I.DS] = q.ds; w[o + I.NC] = q.nC;
    if (sky) {
      const b = MAP.sky[sky.buf];
      w[o + I.GC] = b.g; w[o + I.GZ] = b.z; w[o + I.RCL] = b.rcl; w[o + I.GJ0] = sky.j0; w[o + I.GNJ] = sky.nj; w[o + I.GR0] = sky.r0; w[o + I.GNR] = sky.nr; w[o + I.GNA] = sky.na;
      f32[fo + F.GEX] = p[P.EX] / sky.ex; f32[fo + F.GUS] = sky.ug; f32[fo + F.GVS] = sky.vg; f32[fo + F.GDX] = wrapD(p[0] - sky.x) + p[P.WX] - sky.wx; f32[fo + F.GDY] = p[1] - sky.y; f32[fo + F.GDZ] = wrapD(p[2] - sky.z) + p[P.WZ] - sky.wz;
    } else w[o + I.GC] = 0;
  }

  /** Advances the pass until `until` (performance.now time); true when it has just finished. */
  step(until: number): boolean {
    if (this.at < 0) return false;
    const q = this.back, ex = this.n.ex, p = q.p, t0 = performance.now(); let left = true;
    if (this.stage === 0) {
      while (this.cellAt < q.nL && left) { const e = Math.min(q.nL, this.cellAt + 12); ex.cells(q.c, this.cellAt, e); this.cellAt = e; left = performance.now() < until; }
      if (this.cellAt >= q.nL) this.stage = 1;
    }
    if (this.stage === 1 && left) {
      const dv = p[P.DV + 1], rad = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, dv * dv))), sun = p[P.DC] > 0.01, dA = Math.atan2(p[P.DV], -p[P.DV + 2]);
      while (this.at < q.nC && left) {
        const c = this.at, near = sun && Math.abs(wrapPi(wrapPi((c + 4 + q.c0) / q.uS) - dA)) < rad + 8 / q.uS, e = Math.min(q.nC, c + (near ? 1 : 8));
        ex.columns(q.c, c, e); if (near) this.disc(q, c);
        this.at = e; left = performance.now() < until;
      }
      if (this.at >= q.nC) { if (p[P.NI] > 0.03) this.stars(q); this.stage = p[P.SH] > 0 ? 2 : 3; }
    }
    if (this.stage === 2 && left) { while (this.sharpAt < q.nC && left) { ex.sharp(q.c, this.sharpAt, q.nC, Math.round(p[P.SH] * 64)); this.sharpAt = q.nC; } this.stage = 3; }
    this.spent += performance.now() - t0;
    if (this.stage < 3) return false;
    this.at = -1; return true;
  }
  swap(): void { const t = this.front; this.front = this.back; this.back = t; this.shown = true; }

  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  private disc(q: Pass, n: number): void {
    const { f32, i32 } = this.n, p = q.p, lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 0.0095 : 0.0068, reach = moon ? 0.045 : 0.085, sl = this.a.slope >> 2, co = this.a.cosr >> 2, ct = this.a.ct >> 2, { vS, CS, rl0 } = q, r0 = i32[(q.lo >> 2) + n], r1 = i32[(q.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(this.a.cola >> 2) + n * 4], cA = f32[(this.a.cola >> 2) + n * 4 + 1], rT = i32[(this.a.rowT >> 2) + n], cB = (q.pol >> 2) + n * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = ((vmap(ly * hl) + 2) * vS) | 0, w = Math.ceil(reach * vS), iRS = 1 / CS;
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
  /** Star field splatted with sub-pixel weights into the sky part of the polar buffer. */
  private stars(q: Pass): void {
    const { f32, i32 } = this.n, p = q.p, c = Math.cos(p[P.SA]), s = -Math.sin(p[P.SA]), sl = Math.sin(LAT), cl = Math.cos(LAT), NI = p[P.NI], tm = p[P.TM], { nC, c0, uS, vS, CS, rl0, NR, nL, rB, stride, pole, az0 } = q, lo = q.lo >> 2, hi = q.hi >> 2, rT = this.a.rowT >> 2, pol = q.pol >> 2, cld = q.cld >> 2;
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c - STARS[o + 1] * s, b = STARS[o] * s + STARS[o + 1] * c, z = STARS[o + 2], Y = -b * cl + z * sl;
      if (Y < 0.012) continue;
      const Z = -b * sl - z * cl, h = Math.sqrt(a * a + Z * Z) + 1e-6, az = Math.atan2(a, -Z);
      let u = (pole ? az : az0 + wrapPi(az - az0)) * uS - c0; if (pole) u = ((u % nC) + nC) % nC;
      const v = (vmap(Y / h) + 2) * vS, iu = u | 0, iv = v | 0;
      if (u < 0 || iu >= nC - 1 || iv < i32[lo + iu] || iv >= i32[hi + iu] || iv <= i32[rT + iu] || iv <= i32[rT + iu + 1]) continue;
      const T = f32[cld + (Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1)) * 4 + 3], m = STARS[o + 3], A = m * T * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + (i % 7)) + i)) * 300;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y = 1 - n; y <= n; y++) for (let x = 1 - n; x <= n; x++) {
        const cu = iu + x, rv = iv + y; if (cu < 0 || cu >= nC || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v - rv, g = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), k = pol + cu * stride + rv - rB, d = i32[k];
        i32[k] = Math.min(255, (d & 255) + g * kR) | (Math.min(255, ((d >>> 8) & 255) + g * 0.95) << 8) | (Math.min(255, ((d >>> 16) & 255) + g * kB) << 16);
      }
    }
  }

  // ── display ────────────────────────────────────────────────────────────────
  /**
   * Shows the front pass from camera `p`. `aux` receives six floats per 8 px cell:
   * terrain distance, cloud transmittance, cloud distance (sprite occlusion) and
   * the highlight colour that feeds the glare. `glare` is the additive mesh, four
   * floats per vertex of the whole frame, GS vertices per row.
   */
  present(p: Float64Array, x0: number, x1: number, out: Int32Array, aux: Float32Array, glare: Float32Array | null, GS: number): void {
    const q = this.front, { f32, i32, ex } = this.n, o = q.c >> 2, fo = o + 128, W = p[P.W], H = p[P.H], sw = x1 - x0, gw = Math.ceil(sw / 8) + 1, gh = Math.ceil(H / 8) + 1, dx = wrapD(p[0] - q.p[0]), dy = p[1] - q.p[1], dz = wrapD(p[2] - q.p[2]), moved = dx * dx + dy * dy + dz * dz > 1e-4 ? 1 : 0;
    f32[fo + F.DX] = dx; f32[fo + F.DY] = dy; f32[fo + F.DZ] = dz; for (let i = 0; i < 9; i++) f32[fo + F.VB + i] = p[3 + i];
    f32[fo + F.VF] = p[P.FOC]; f32[fo + F.VW] = W; f32[fo + F.VH] = H; f32[fo + P.TM] = p[P.TM]; f32[fo + P.HH] = p[P.HH];
    const d = p[10] * q.pole; f32[fo + F.PXS] = d > 0.02 ? W / 2 + (p[P.FOC] * p[4] * q.pole) / d : -1e9; f32[fo + F.PYS] = d > 0.02 ? H / 2 - (p[P.FOC] * p[7] * q.pole) / d : -1e9;
    if (glare) f32.set(glare, this.a.glr >> 2);
    i32[o + I.GLR] = glare ? this.a.glr : 0;
    ex.grid(q.c, x0, gw, gh, moved); ex.warp(q.c, x0, gw, gh, sw, H, x0 >> 3, GS, moved);
    const op = this.a.out >> 2; out.set(i32.subarray(op, op + sw * H));
    // ── occlusion and highlight samples
    const gu = this.a.gu >> 2, gv = this.a.gv >> 2, { uS, vS, c0, nC, rB, rE, ds, CS, nL, NR, rl0, pole, az0 } = q, tdp = q.tdp >> 2, cld = q.cld >> 2, clz = q.clz >> 2;
    for (let j = 0, k = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++, k += 6) {
      const e = j * gw + i, a = f32[gu + e], b = f32[gu + e + gw + 1]; let u = (a + (pole ? wrapPi(b - a) : b - a) * 0.5 + az0) * uS - c0; if (pole) u = ((u % nC) + nC) % nC;
      const v = ((f32[gv + e] + f32[gv + e + gw + 1]) * 0.5 + 2) * vS, iu = clamp(u | 0, 0, nC - 1), iv = clamp(v | 0, rB, rE), c = Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1), T = f32[cld + c * 4 + 3], z = f32[clz + c * 2];
      aux[k] = f32[tdp + (iu >> 2) * ds + ((iv - rB) >> 2)] || 1e9; aux[k + 1] = T; aux[k + 2] = z > 1e-9 ? (1 - T) / z : 90000;
      const s = out[Math.min(H - 1, j * 8 + 2) * sw + Math.min(sw - 1, i * 8 + 2)], t = out[Math.min(H - 1, j * 8 + 6) * sw + Math.min(sw - 1, i * 8 + 6)], ms = Math.max(s & 255, (s >>> 8) & 255), mt = Math.max(t & 255, (t >>> 8) & 255), g = ms > 226 ? (ms - 226) * 0.017 : 0, h = mt > 226 ? (mt - 226) * 0.017 : 0;
      aux[k + 3] = (s & 255) * g + (t & 255) * h; aux[k + 4] = ((s >>> 8) & 255) * g + ((t >>> 8) & 255) * h; aux[k + 5] = ((s >>> 16) & 255) * g + ((t >>> 16) & 255) * h;
    }
  }
}

// ── sky thread ───────────────────────────────────────────────────────────────
export interface SkyJob { p: Float64Array; ax: number[]; half: number; cell: number; lut: Float32Array | null; seq: number }
export class Sky {
  readonly n: Native;
  private c: number; private az: number; private sl: number; private gm: number; private gs: number; private lut: number; private thr: number; private amb: number; private mw: number;
  private mwA = 99; private gen = 0; private buf = 0; private thr0 = new Float32Array(CH); private amb0 = new Float32Array(CH);
  rays = 0;
  constructor(mem: WebAssembly.Memory | null, strips: number, plain = false) {
    const base = MAP.end + (mem ? strips : 1) * STRIP_MEM, b = new Bump(base, base + SKY_MEM), stack = b.take(STACK);
    this.n = native(mem, stack + STACK, plain); constants(this.n, curve);
    this.c = b.take(2048); this.az = b.take(2100 * 16); this.sl = b.take(2100 * 16); this.lut = b.take(SA * SE * 16); this.thr = b.take((CH + 1) * 4); this.amb = b.take((CH + 1) * 4); this.mw = b.take(MA * ME * 4); this.gm = b.take(SKY_CELLS * 4); this.gs = b.take(SKY_CELLS * 4); const tmp = b.take(2100 * 16);
    bind(this.n, this.c); const w = this.n.i32, o = this.c >> 2;
    w[o + I.GAZ] = this.az; w[o + I.GSL] = this.sl; w[o + I.LUT] = this.lut; w[o + I.THR] = this.thr; w[o + I.AMB] = this.amb; w[o + I.MWAY] = this.mw; w[o + I.GM] = this.gm; w[o + I.GS] = this.gs; w[o + I.TMPC] = tmp;
  }
  take(parts: Part[] | null): void { if (parts) apply(this.n, parts); }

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

  /** Renders the cone of `half` radians around `ax`, cells `cell` radians wide, and names the buffer it landed in. */
  render(m: SkyJob): SkyMeta {
    const { f32, i32, ex } = this.n, p = m.p, o = this.c >> 2, fo = o + 128, CY = p[1], el0 = Math.asin(clamp(m.ax[1], -1, 1)), az0 = Math.atan2(m.ax[0], -m.ax[2]), cs = Math.cos(m.half), full = Math.abs(el0) + m.half > 1.5;
    if (m.lut) putLut(this.n, this.lut, m.lut);
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    cloudProfile(p[P.CV], p[P.ST], this.thr0, this.amb0); f32.set(this.thr0, this.thr >> 2); f32.set(this.amb0, this.amb >> 2); f32[(this.thr >> 2) + CH] = 2; f32[(this.amb >> 2) + CH] = 1;
    if (p[P.NI] > 0.03 && Math.abs(p[P.SA] - this.mwA) > 0.008) this.milkyWay(p[P.SA]);
    f32[fo + F.HZI] = Math.min(SE - 2, skyRow(0.02) | 0); f32[fo + F.MWK] = p[P.NI] > 0.03 ? p[P.NI] * p[P.EX] * 0.0036 : 0;
    // ── the smallest window of whole 4 x 4 blocks around the cone
    const cm = Math.abs(el0) - m.half < 0 ? 1 : Math.cos(Math.abs(el0) - m.half), wob = (x: number, k: number) => ((x % k) + k) % k;
    let na = 0, vg = 0, jb0 = 0, nb = 0, rb0 = 0, rb1 = 0, nj = 0, nr = 0; const span: number[] = [];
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
    for (let k = 0; k < nb; k++) if (span[k * 2 + 1] >= span[k * 2]) ex.skyblocks(this.c, k, span[k * 2] - rb0, span[k * 2 + 1] - rb0);
    ex.skydilate(this.c, 0, nj, 0, nr);
    if (p[P.OW] > 0 || p[P.WE] > 0.05 || (this.gen & 3) === 1 || this.gen < 6) ex.mirror(this.c, 0, 128); else f32.copyWithin(b.rcl >> 2, MAP.sky[(this.buf + MAP.sky.length - 1) % MAP.sky.length].rcl >> 2, (MAP.sky[(this.buf + MAP.sky.length - 1) % MAP.sky.length].rcl >> 2) + 128 * 14 * 4);
    this.rays = i32[o + I.RAYS];
    return { buf: this.buf, seq: m.seq, x: p[0], y: p[1], z: p[2], wx: p[P.WX], wz: p[P.WZ], na, nj, j0, nr, r0, ug, vg, ex: p[P.EX] };
  }
}
export { WORLD };
