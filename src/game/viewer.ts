// Display half of the software renderer. Runs on the page's own thread with its
// own small memory: it keeps the newest finished world pass and, on every
// refresh, resamples it for the current camera. It never waits for a worker, so
// the frame rate does not depend on how long shading takes.
import type { Layout, Share } from "./cpuCore";
import { P } from "./env";
import { clamp, wrapD, wrapPi } from "./math";
import { Bump, CTX, F, FO, I, nativeAsync, STACK, weights, type Native } from "./native";

/** Most polar texels one pass can bring, and display pixels one frame can have. */
const TX = 2_300_000, PX = 4_000_000, RUNS = 24000, INK = 700_000;
/** Inner resolution per level: full, two thirds, one half. */
export const LEVEL = [1, 2 / 3, 1 / 2];
interface Side { c: number; pol: number; idp: number; tdp: number; raw: number; flt: number; lay: Layout | null }

export class Viewer {
  private a: { out: number; runs: number; ink: number; low: number; row: number; gu: number; gv: number; gq: number }; private k = 1;
  private front: Side; private back: Side; private gs = 0; private gw = 0; private gh = 0; private img: ImageData | null = null; private px: Uint8ClampedArray<ArrayBuffer> | null = null;
  private nr = 0;
  /** Results of probe(): terrain distance, cloud transmittance and cloud distance. */
  dist = 1e9; T = 1; cloud = 1e9;

  static async create(plain = false): Promise<Viewer> {
    const b = new Bump(65536), stack = b.take(STACK), wtab = b.take(8192), side = (): Side => ({ c: b.take(CTX), pol: b.take(TX * 4), idp: b.take(TX / 4 + 90000), tdp: b.take(TX + 360000), raw: b.take(TX / 64 + 30000), flt: b.take(TX / 64 + 30000), lay: null });
    const s = [side(), side()], a = { out: b.take(PX * 4 + 256), runs: b.take(RUNS * 8), ink: b.take(INK * 4), low: b.take(PX * 2 + 256), row: b.take(4096 * 4 + 256), gu: b.take(70000 * 4), gv: b.take(70000 * 4), gq: b.take(1024 * 4) }, n = await nativeAsync(stack + STACK, Math.ceil((b.at + 65536) / 65536), plain); weights(n, wtab);
    for (const q of s) for (const [k, v] of [[I.POL, q.pol], [I.IDP, q.idp], [I.TDP, q.tdp], [I.FLT, q.flt], [I.GU, a.gu], [I.GV, a.gv], [I.GQ, a.gq], [I.WTAB, wtab]]) n.i32[(q.c >> 2) + k] = v;
    return new Viewer(n, s, a);
  }
  private constructor(readonly n: Native, s: Side[], a: Viewer["a"]) { this.front = s[0]; this.back = s[1]; this.a = a; }

  get ready(): boolean { return this.front.lay !== null; }
  /** Where the pass on screen was rendered from. */
  get lay(): Layout | null { return this.front.lay; }
  /** Forgets the pass on screen: a new world is being loaded. */
  clear(): void { this.front.lay = null; }

  /** Files one worker's share of the coming pass. */
  put(s: Share): void {
    const { u8 } = this.n, q = this.back, l = s.lay, d = new Uint8Array(s.buf), L = s.cols, st = l.stride * 4, n0 = L * st, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4; q.lay = l;
    for (let i = 0, c = 0; i < s.blocks.length; i += 2) {
      const a = s.blocks[i], n = s.blocks[i + 1] - a, m = (n + 3) >> 2, k = (n + 7) >> 3;
      u8.set(d.subarray(c * st, (c + n) * st), q.pol + a * st);
      u8.set(d.subarray(n0 + (c >> 2) * l.ds * 4, n0 + ((c >> 2) + m) * l.ds * 4), q.idp + (a >> 2) * l.ds * 4);
      u8.set(d.subarray(n0 + n1 + (c >> 2) * l.ds * 16, n0 + n1 + ((c >> 2) + m) * l.ds * 16), q.tdp + (a >> 2) * l.ds * 16);
      u8.set(d.subarray(n0 + n1 + n2 + (c >> 3) * l.fh, n0 + n1 + n2 + ((c >> 3) + k) * l.fh), q.raw + (a >> 3) * l.fh); c += (n + 7) & ~7;
    }
  }
  /** Shows the pass whose last share has just arrived. */
  swap(): void {
    const q = this.back, l = q.lay!, { i32, f32, ex } = this.n, o = q.c >> 2, fo = o + FO; this.back = this.front; this.front = q;
    i32[o + I.RB] = l.rB; i32[o + I.STRIDE] = l.stride; i32[o + I.POLE] = l.pole; i32[o + I.DS] = l.ds; i32[o + I.NC] = l.nC; f32[fo + F.US] = l.uS; f32[fo + F.VS] = l.vS; f32[fo + F.AZ0] = l.az0; f32[fo + F.C0] = l.c0;
    ex.dilate(q.c, (l.nC + 7) >> 3, l.fh, q.raw);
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
    ex.grid(q.c, gw, gh, gs, dx * dx + dy * dy + dz * dz > 1e-4 ? 1 : 0); ex.warp(q.c, gw, gh, gs, w, h, 0); if (level) ex.grow(this.a.low, w, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
    if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    if (!this.img || this.img.width !== W || this.img.height !== full) { this.px = new Uint8ClampedArray(mem.buffer as ArrayBuffer, this.a.out, W * full * 4); this.img = new ImageData(this.px, W, full); }
    return this.img;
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
