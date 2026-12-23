// Display half of the software renderer. Runs on the page's own thread with its
// own small memory: it keeps the newest finished world pass and, on every
// refresh, resamples it for the current camera. It never waits for a worker, so
// the frame rate does not depend on how long shading takes.
import { ctx2d, type Cv } from "./art";
import type { Layout, Share } from "./cpuCore";
import { P } from "./env";
import { Ink, SEGS } from "./ink";
import { clamp, wrapD, wrapPi } from "./math";
import { Bump, CTX, F, FO, I, nativeAsync, STACK, weights, type Native } from "./native";

/** Most polar texels one pass can bring, and display pixels one frame can have. */
const TX = 2_300_000, PX = 4_000_000, RUNS = 24000, INK = 700_000, ICE = 40_000, RIMS = 30_000, ART = 7 << 20, TYPE = 6 << 20, PICS = 14 << 20;
/** Small copy of the view that drops on the canopy refract. */
export const MINI = { w: 320, h: 180 };
/** An aircraft picture kept in our memory, premultiplied; n is the room it takes. */
export interface Pix { at: number; w: number; h: number; n: number; /** Its table of occupied stretches. */ span: number }
/** Inner resolution per level: full, two thirds, one half. */
export const LEVEL = [1, 2 / 3, 1 / 2];
interface Side { c: number; pol: number; idp: number; near: number; tdp: number; raw: number; flt: number; rim: number; rims: number; span: number; pitch: number; lay: Layout | null }

export class Viewer {
  private a: { out: number; runs: number; ink: number; low: number; row: number; gu: number; gv: number; gq: number; tmp: number; ice: number; stage: number; list: number; art: number; wt: number; cells: number; n: number; seg: number; mask: number; ext: number; acc: number; type: number; pics: number; mini: number }; private k = 1; private s = 1; private full = 0;
  /** Draws symbols, lettering and lines into the finished picture. */
  readonly ink: Ink; private used: Pix[] = [];
  private tex = new Map<Cv, number>(); private texAt = 0; private to = { at: 0, w: 0, h: 0 };
  /** Paints effects into the finished world, before it is stretched, frosted and framed by the cockpit. */
  under: (() => void) | null = null;
  private front: Side; private back: Side; private gs = 0; private gw = 0; private gh = 0; private img: ImageData | null = null; private px: Uint8ClampedArray<ArrayBuffer> | null = null;
  private nr = 0;
  /** Follow outlines in two layers. Off only for comparison. */
  split = true;
  /** Rectangles that turn to frosted glass, in display pixels: left, top, right, bottom, corner radius. */
  glass: number[][] = [];
  /** Results of probe(): terrain distance, cloud transmittance and cloud distance. */
  dist = 1e9; T = 1; cloud = 1e9;

  static async create(plain = false, strips = 1): Promise<Viewer> {
    const b = new Bump(65536), stack = b.take(STACK), wtab = b.take(8192), side = (): Side => ({ c: b.take(CTX), pol: b.take(TX * 4 + 400000), idp: b.take(TX / 4 + 90000), near: b.take(TX / 4 + 90000), tdp: b.take(TX + 360000), raw: b.take(TX / 64 + 30000), flt: b.take(TX / 64 + 30000), rim: b.take(RIMS * 12), rims: 0, span: b.take(TX / 32 + 60000), pitch: 0, lay: null });
    const s = [side(), side()], a = { out: b.take(PX * 4 + 256), runs: b.take(RUNS * 8), ink: b.take(INK * 4), low: b.take(PX * 2 + 256), row: b.take(4096 * 4 + 256), gu: b.take(70000 * 4), gv: b.take(70000 * 4), gq: b.take(1024 * 4), tmp: b.take(TX / 4 + 90000), ice: b.take(ICE * 16), stage: b.take(strips > 1 ? TX * 4 + 400000 : 64), list: b.take(4096), art: b.take(ART), wt: wtab, cells: b.take(70000 * 12), n: b.take(64), seg: b.take(SEGS * 16), mask: b.take(PX), ext: b.take(4096 * 8), acc: b.take(4096 * 4 + 64), type: b.take(TYPE), pics: b.take(PICS), mini: b.take(MINI.w * MINI.h * 4) }, n = await nativeAsync(stack + STACK, Math.ceil((b.at + 65536) / 65536), plain); weights(n, wtab);
    for (const q of s) for (const [k, v] of [[I.POL, q.pol], [I.IDP, q.near], [I.RAWD, q.idp], [I.TDP, q.tdp], [I.FLT, q.flt], [I.GU, a.gu], [I.GV, a.gv], [I.GQ, a.gq], [I.WTAB, wtab]]) n.i32[(q.c >> 2) + k] = v;
    return new Viewer(n, s, a);
  }
  private constructor(readonly n: Native, s: Side[], a: Viewer["a"]) { this.front = s[0]; this.back = s[1]; this.a = a; this.ink = new Ink(n, { seg: a.seg, mask: a.mask, ext: a.ext, acc: a.acc, type: a.type, typeEnd: a.type + TYPE }); }

  /** Inner resolution of the picture as a share of the display's. */
  get scale(): number { return this.k; }
  get ready(): boolean { return this.front.lay !== null; }
  /** Where the pass on screen was rendered from. */
  get lay(): Layout | null { return this.front.lay; }
  /** Forgets the pass on screen: a new world is being loaded. */
  clear(): void { this.front.lay = null; }

  /** Files one worker's share of the coming pass. */
  put(s: Share, n = 1): void {
    const { u8 } = this.n, q = this.back, l = s.lay, d = new Uint8Array(s.buf), L = s.cols, st = l.stride * 4, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4; q.lay = l;
    // a single worker delivers the whole picture in one piece; several bring interleaved blocks that have to be put in order
    const { i32, ex } = this.n, P0 = l.pitch * st; if (n === 1) { u8.set(d.subarray(0, P0), q.pol); q.pitch = l.pitch; } else { q.pitch = l.nC + 8; u8.set(d.subarray(0, P0), this.a.stage); i32.set(s.blocks, this.a.list >> 2); ex.place(this.a.stage, l.pitch, q.pol, q.pitch, l.stride, this.a.list, s.blocks.length); }
    for (let i = 0, c = 0; i < s.blocks.length; i += 2) {
      const a = s.blocks[i], w = s.blocks[i + 1] - a, m = (w + 3) >> 2, k = (w + 7) >> 3;
      u8.set(d.subarray(P0 + (c >> 2) * l.ds * 4, P0 + ((c >> 2) + m) * l.ds * 4), q.idp + (a >> 2) * l.ds * 4);
      u8.set(d.subarray(P0 + n1 + (c >> 2) * l.ds * 16, P0 + n1 + ((c >> 2) + m) * l.ds * 16), q.tdp + (a >> 2) * l.ds * 16);
      u8.set(d.subarray(P0 + n1 + n2 + (c >> 3) * l.fh, P0 + n1 + n2 + ((c >> 3) + k) * l.fh), q.raw + (a >> 3) * l.fh); c += (w + 7) & ~7;
    }
  }
  /** Shows the pass whose last share has just arrived. */
  swap(): void {
    const q = this.back, l = q.lay!, { i32, f32, ex } = this.n, o = q.c >> 2, fo = o + FO; this.back = this.front; this.front = q;
    i32[o + I.RB] = l.rB; i32[o + I.STRIDE] = l.stride; i32[o + I.POLE] = l.pole; i32[o + I.DS] = l.ds; i32[o + I.NC] = l.nC; i32[o + I.PITCH] = q.pitch; if (l.pole) ex.seam(q.pol, q.pitch, l.nC, l.stride); f32[fo + F.US] = l.uS; f32[fo + F.VS] = l.vS; f32[fo + F.AZ0] = l.az0; f32[fo + F.C0] = l.c0;
    ex.dilate(q.c, (l.nC + 7) >> 3, l.fh, q.raw); ex.spread(q.idp, q.near, (l.nC + 3) >> 2, l.ds, this.a.tmp);
    if (l.pole) q.rims = 0; else { ex.rims(q.c, q.rim, RIMS, this.a.n, q.span); q.rims = i32[this.a.n >> 2]; }
  }

  /**
   * The world as seen from camera `p`, W x H pixels. A level above 0 works on a
   * smaller picture and stretches it smoothly, several times faster than the
   * browser would. The image aliases our memory and is valid until the next call.
   */
  render(p: Float64Array, W: number, H: number, level = 0, full = H): ImageData {
    const { f32, i32, ex, mem } = this.n, k = (this.k = LEVEL[level]), w = Math.ceil(W * k - 1e-6), h = Math.ceil(H * k - 1e-6), q = this.front, l = q.lay!, fo = (q.c >> 2) + FO, gw = (this.gw = Math.ceil(w / 8) + 1), gh = (this.gh = Math.ceil(h / 8) + 1), gs = (this.gs = (gw + 3) & ~3), dx = wrapD(p[0] - l.x), dy = p[1] - l.y, dz = wrapD(p[2] - l.z);
    f32[fo + F.DX] = dx; f32[fo + F.DY] = dy; f32[fo + F.DZ] = dz; for (let i = 0; i < 9; i++) f32[fo + F.VB + i] = p[3 + i];
    f32[fo + F.VF] = p[P.FOC] * k; f32[fo + F.VW] = W * k; f32[fo + F.VH] = H * k; f32[fo + P.TM] = p[P.TM]; f32[fo + P.HH] = p[P.HH]; i32[(q.c >> 2) + I.OUT] = level ? this.a.low : this.a.out;
    const d = p[10] * l.pole; f32[fo + F.PXS] = d > 0.02 ? (W / 2 + (p[P.FOC] * p[4] * l.pole) / d) * k : -1e9; f32[fo + F.PYS] = d > 0.02 ? (H / 2 - (p[P.FOC] * p[7] * l.pole) / d) * k : -1e9;
    ex.grid(q.c, gw, gh, gs, dx * dx + dy * dy + dz * dz > 1e-4 ? 1 : 0); const two = q.rims > 0 && this.split; if (two) ex.split(q.c, q.rim, q.rims, this.a.cells, gw, gh); ex.warp(q.c, gw, gh, gs, w, h, two ? this.a.cells : 0); if (two) ex.relief2(q.c, this.a.cells, gw, gh, w, h, this.a.cells + 70000 * 8, q.span); if (this.under) { this.s = k; this.to = { at: level ? this.a.low : this.a.out, w, h }; this.under(); } if (level) ex.grow(this.a.low, w, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
    // from here on everything is drawn at full resolution
    this.s = 1; this.to = { at: this.a.out, w: W, h: H }; this.full = full; this.ink.aim(this.a.out, W, H);
    if (!this.img || this.img.width !== W || this.img.height !== full) { this.px = new Uint8ClampedArray(mem.buffer as ArrayBuffer, this.a.out, W * full * 4); this.img = new ImageData(this.px, W, full); }
    return this.img;
  }
  /** Lays the painted cockpit over the world and turns panels to frosted glass. Instruments may still be drawn on top. */
  finish(): ImageData {
    const { ex } = this.n, W = this.to.w, full = this.full; if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g of this.glass) { const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full); if (((x1 - x0) / 16 + 2) * ((y1 - y0) / 16 + 2) < ICE) ex.frost(this.a.out, W, x0, y0, x1, y1, this.a.ice, Math.min(g[4], (x1 - x0) >> 1, (y1 - y0) >> 1)); }
    return this.img!;
  }
  /** Files an aircraft picture; null when there is no room. */
  keep(d: Uint8Array, w: number, h: number): Pix | null {
    const span = (d.length + 3) & ~3, n = (span + h * 4 + 63) & ~63, U = this.used; let at = this.a.pics, i = 0; for (; i < U.length; i++) { if (U[i].at - at >= n) break; at = U[i].at + U[i].n; } if (at + n > this.a.pics + PICS) return null;
    const p = { at, w, h, n, span: at + span }; U.splice(i, 0, p); this.n.u8.set(d, at); this.n.ex.spans(at, w, h, p.span); return p;
  }
  free(p: Pix): void { const i = this.used.indexOf(p); if (i >= 0) this.used.splice(i, 1); }
  /** Draws a filed picture under the canvas matrix `m`. */
  picture(p: Pix, m: number[], alpha: number, light = 1): void { const t = this.to, c = 255 * light; this.n.ex.blit(t.at, t.w, t.h, p.at, p.w, p.w, p.h, this.a.wt, m[0], m[1], m[2], m[3], m[4], m[5], c, c, c, Math.min(256, alpha * 256), 0, p.span); }
  /** Refreshes the small copy of the view. */
  mini(): void { const { w: W, h: H, at } = this.to, u = this.n.i32, d = this.a.mini >> 2, s = at >> 2; for (let y = 0; y < MINI.h; y++) for (let x = 0, r = s + ((y * H / MINI.h) | 0) * W; x < MINI.w; x++) u[d + y * MINI.w + x] = u[r + ((x * W / MINI.w) | 0)]; }
  /** A drop at x, y showing the part X Y w h of the small copy upside down. */
  bead(x: number, y: number, rx: number, ry: number, X: number, Y: number, w: number, h: number, alpha: number): void { const t = this.to; w |= 0; h |= 0; if (w < 3 || h < 3) return; this.n.ex.blit(t.at, t.w, t.h, this.a.mini + ((Y | 0) * MINI.w + (X | 0)) * 4, MINI.w, w, h, this.a.wt, (-2 * rx) / w, 0, 0, (-2 * ry) / h, x + rx, y + ry, 255, 255, 255, Math.min(256, alpha * 256), 2, 0); }
  /** Tints the edges of the view, or all of it. */
  veil(r: number, g: number, b: number, a: number, even = false): void { if (a < 0.02) return; const t = this.to; this.n.ex.veil(t.at, t.w, t.h, r | (g << 8) | (b << 16), Math.min(1, a), even ? 1 : 0, this.a.acc); }
  /** Copies finished opaque pixels into the picture. Below the view they stay until they are replaced. */
  paste(d: Uint8ClampedArray, x: number, y: number, w: number, h: number): void { const W = this.to.w, u = this.n.u8; for (let r = 0; r < h; r++) u.set(d.subarray(r * w * 4, (r + 1) * w * 4), this.a.out + ((y + r) * W + x) * 4); }
  /** Copies a texture into our memory ahead of its first use, so no frame has to wait for it. */
  load(img: Cv): number {
    const W = img.width, H = img.height, n = W * H * 4; if (this.texAt + n > ART) { this.tex.clear(); this.texAt = 0; if (n > ART) return -1; }
    const at = this.a.art + this.texAt; this.texAt += (n + 63) & ~63; this.tex.set(img, at);
    const s = ctx2d(img).getImageData(0, 0, W, H).data, o = this.n.u8; for (let i = 0; i < n; i += 4) { const q = s[i + 3]; for (let j = 0; j < 3; j++) o[at + i + j] = Math.round((s[i + j] * q) / 255); o[at + i + 3] = q; }
    return at;
  }
  /**
   * Draws `img` (or its square cell of `cell` texels at sx, sy) under the canvas matrix a b c d e f, in display
   * pixels, tinted. Same result as drawImage with a tinted copy, at the inner resolution and many times faster.
   */
  sprite(img: Cv, a: number, b: number, c: number, d: number, e: number, f: number, R: number, G: number, B: number, alpha: number, add: boolean, cell = 0, sx = 0, sy = 0): void {
    const at = this.tex.get(img) ?? this.load(img), W = img.width, H = img.height, k = this.s, t = this.to; if (at < 0) return;
    this.n.ex.blit(t.at, t.w, t.h, at + (sy * W + sx) * 4, W, cell || W, cell || H, this.a.wt, a * k, b * k, c * k, d * k, e * k, f * k, R, G, B, Math.min(256, alpha * 256), (add ? 1 : 0) | (cell ? 2 : 0), 0);
  }
  /**
   * Bakes a painted W x H foreground (straight alpha) into the picture. Below row
   * `top` it simply stays in memory; above, it becomes runs laid over each frame.
   * Null removes it. False if it is too intricate to keep.
   */
  cockpit(d: Uint8ClampedArray | null, W = 0, H = 0, top = 0): boolean {
    this.nr = 0; if (!d) return true; const s = new Uint32Array(d.buffer as ArrayBuffer, d.byteOffset, W * H), { i32, u8 } = this.n, o = this.a.out >> 2; let n = 0, k = 0;
    const pre = (v: number): number => { const a = v >>> 24, f = (c: number) => Math.round((c * a) / 255); return (f(v & 255) | (f((v >>> 8) & 255) << 8) | (f((v >>> 16) & 255) << 16) | (a << 24)) | 0; };
    for (let y = 0; y < top; y++) for (let x = 0, r = y * W; x < W;) { if (s[r + x] >>> 24 < 3) { x++; continue; } const x0 = x; while (x < W && s[r + x] >>> 24 >= 3) { if (k >= INK) return false; i32[(this.a.ink >> 2) + k++] = pre(s[r + x++]); } if (n >= RUNS) return false; i32[(this.a.runs >> 2) + n * 2] = r + x0; i32[(this.a.runs >> 2) + n++ * 2 + 1] = x - x0; }
    for (let i = top * W; i < W * H; i++) { const v = pre(s[i]); i32[o + i] = (((v & 255) + 5 * (1 - (v >>> 24) / 255)) | (v & 0xffff00)) | 0xff000000; }
    void u8; this.nr = n; return true;
  }
  /** Paints rows [top, H) in one colour. */
  blank(W: number, H: number, top: number): void { this.n.i32.fill(0xff0d0905 | 0, (this.a.out >> 2) + top * W, (this.a.out >> 2) + H * W); }
  /** Raw pixels of the last frame, for tests outside a browser. */
  pixels(W: number, H: number): Uint8Array { return new Uint8Array(this.n.mem.buffer as ArrayBuffer, this.a.out, W * H * 4); }

  /** What lies behind display pixel (x, y): fills dist, T and cloud. */
  probe(x: number, y: number): void {
    const l = this.front.lay; if (!l) return; const { f32 } = this.n, i = clamp(((x * this.k) / 8) | 0, 0, this.gw - 1), j = clamp(((y * this.k) / 8) | 0, 0, this.gh - 1), g = j * this.gs + i, u = f32[(this.a.gu >> 2) + g], v = f32[(this.a.gv >> 2) + g];
    const m = clamp((l.pole ? ((u % l.nC) + l.nC) % l.nC : u) / 4, 0, (l.nC >> 2) - 1) | 0, r = clamp(v / 4, 0, l.ds - 2) | 0, o = (this.front.tdp >> 2) + (m * l.ds + r) * 4; this.dist = f32[o] || 1e9; this.T = f32[o + 1]; this.cloud = f32[o + 2];
  }
  /** How far the view axis has turned past what the pass covers, radians; 0 while it is inside. */
  outside(p: Float64Array): number { const l = this.front.lay; if (!l || l.pole) return 0; const u = (l.az0 + wrapPi(Math.atan2(p[9], -p[11]) - l.az0)) * l.uS - l.c0; return Math.max(0, -u, u - l.nC) / l.uS; }
}
