// Drives the strip workers: splits the frame by measured cost, assembles the
// strips, and adds bloom, sun glare and light shafts from an eighth-res buffer.
import { canvas, ctx2d, type Cv } from "./art";
import type { Hand } from "./crew";
import { P } from "./env";
import type { FrameMsg, FrameReply } from "./worker";

/** Fields per aircraft sprite: tag, worker, atlas x y w h, screen x y, depth. */
export const RF = 9;
const CELL = 8;

export interface FrameIn {
  p: Float64Array; W: number; H: number; jobs: Float32Array; nj: number; VW: number; VH: number; foc: number;
  sky: Float32Array | null;
  /** False when the GPU draws the world and workers only rasterise aircraft. */
  world: boolean;
  /** Bloom and shaft strength, 0 disables the pass. */
  glare: number;
}

export class Painter {
  GW = 0; GH = 0;
  /** Horizontal distance to terrain (1e9 for sky), cloud transmittance and cloud distance per 8 px cell. */
  occD = new Float32Array(0);
  occT = new Float32Array(0);
  occC = new Float32Array(0);
  rects = new Float32Array(256 * RF);
  nr = 0;
  readonly atlas: Cv[] = [];
  /** Slowest worker of the last frame, ms. */
  ms = 0;
  private ax: CanvasRenderingContext2D[] = [];
  private cx: CanvasRenderingContext2D;
  private cut: Float64Array;
  private got: (FrameReply | null)[];
  private buf: ArrayBuffer[];
  private aux: ArrayBuffer[];
  private at: ArrayBuffer[];
  private left = 0;
  private id = 0;
  private f: FrameIn | null = null;
  private done: () => void = () => {};
  private AW: number;
  private AH = 768;
  private gl = canvas(8);
  private glx = ctx2d(this.gl);
  private gi: ImageData = this.glx.createImageData(8, 8);
  private a = [new Float32Array(0), new Float32Array(0), new Float32Array(0)];
  private b = new Float32Array(0);
  private sh = new Float32Array(0);

  constructor(private pool: Hand[], readonly out: Cv) {
    const n = pool.length;
    this.cx = out.getContext("2d", { alpha: false })!;
    this.AW = n < 3 ? 1152 : 832;
    this.cut = Float64Array.from({ length: n + 1 }, (_, i) => i / n);
    this.got = new Array(n).fill(null);
    this.buf = pool.map(() => new ArrayBuffer(0)); this.aux = pool.map(() => new ArrayBuffer(0)); this.at = pool.map(() => new ArrayBuffer(this.AW * this.AH * 4));
    pool.forEach((h, i) => {
      const c = canvas(this.AW, this.AH);
      this.atlas.push(c); this.ax.push(ctx2d(c));
      h.onframe = (m) => { if (m.id !== this.id) return; this.got[i] = m; if (--this.left === 0) this.assemble(); };
    });
  }

  start(f: FrameIn, done: () => void): void {
    const n = this.pool.length, { W, H, VW } = f;
    this.f = f; this.done = done; this.left = n; this.id++;
    const cw = Math.ceil(W / CELL), ch = Math.ceil(H / CELL);
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const x0 = prev, x1 = i === n - 1 ? W : Math.max(x0 + 24, Math.min(W - 24 * (n - 1 - i), Math.round((this.cut[i + 1] * W) / CELL) * CELL));
      prev = x1;
      const px = f.world ? (x1 - x0) * H * 4 : 0, ax = f.world ? Math.ceil((x1 - x0) / CELL) * ch * 12 : 0;
      if (this.buf[i].byteLength < px) this.buf[i] = new ArrayBuffer((px * 1.3) & ~3);
      if (this.aux[i].byteLength < ax) this.aux[i] = new ArrayBuffer((ax * 1.3) & ~3);
      const m: FrameMsg = {
        k: "f", id: this.id, i, p: f.p, x0, x1, buf: this.buf[i], aux: this.aux[i], atlas: this.at[i], AW: this.AW, AH: this.AH,
        jobs: f.nj ? f.jobs : null, nj: f.nj, VW, VH: f.VH, foc: f.foc, cx0: Math.round((x0 * VW) / W), cx1: Math.round((x1 * VW) / W), sky: f.sky, world: f.world,
      };
      this.pool[i].w.postMessage(m, [this.buf[i], this.aux[i], this.at[i]]);
    }
    this.GW = cw; this.GH = ch;
  }

  private assemble(): void {
    const f = this.f!, { W, H } = f, n = this.pool.length, cx = this.cx, GW = this.GW, GH = this.GH, G = GW * GH;
    if (f.world) {
      if (this.out.width !== W || this.out.height !== H) { this.out.width = W; this.out.height = H; }
      if (this.occD.length < G) { this.occD = new Float32Array(G * 1.4); this.occT = new Float32Array(G * 1.4); this.occC = new Float32Array(G * 1.4); }
    }
    let sum = 0;
    this.nr = 0; this.ms = 0;
    for (let i = 0; i < n; i++) {
      const m = this.got[i]!, t = m.ms + m.mj, sw = m.x1 - m.x0;
      this.buf[i] = m.buf; this.aux[i] = m.aux; this.at[i] = m.atlas;
      sum += t; if (t > this.ms) this.ms = t;
      if (f.world) {
        cx.putImageData(new ImageData(new Uint8ClampedArray(m.buf, 0, sw * H * 4), sw, H), m.x0, 0);
        const a = new Float32Array(m.aux), c = Math.ceil(sw / CELL), o = m.x0 / CELL;
        for (let y = 0, k = 0; y < GH; y++) for (let x = 0; x < c; x++, k += 3) { const q = y * GW + o + x; this.occD[q] = a[k]; this.occT[q] = a[k + 1]; this.occC[q] = a[k + 2]; }
        if (f.glare > 0) this.bright(new Int32Array(m.buf, 0, sw * H), sw, H, o, c);
      }
      if (m.nr) {
        const im = new ImageData(new Uint8ClampedArray(m.atlas), this.AW, this.AH), r = m.rects;
        for (let k = 0; k < m.nr && this.nr < 256; k++) {
          const s = k * 8, d = this.nr++ * RF, R = this.rects;
          R[d] = r[s]; R[d + 1] = i; for (let q = 1; q < 8; q++) R[d + 1 + q] = r[s + q];
          this.ax[i].putImageData(im, 0, 0, r[s + 1], r[s + 2], r[s + 3], r[s + 4]);
        }
      }
    }
    // shift the cuts so every worker finishes together
    if (sum > 0.5) {
      const old = Float64Array.from(this.cut), goal = sum / n;
      let i = 0, acc = 0;
      for (let k = 1; k < n; k++) {
        const want = goal * k;
        let t = this.got[i]!.ms + this.got[i]!.mj;
        while (acc + t < want && i < n - 1) { acc += t; i++; t = this.got[i]!.ms + this.got[i]!.mj; }
        const x = old[i] + (old[i + 1] - old[i]) * Math.min(1, (want - acc) / Math.max(1e-3, t));
        this.cut[k] = old[k] + (x - old[k]) * 0.3;
      }
    }
    if (f.world && f.glare > 0) this.glare(f);
    this.done();
  }

  /** Two samples per cell above the highlight knee. */
  private bright(px: Int32Array, sw: number, H: number, o: number, c: number): void {
    const { GW, GH } = this, G = GW * GH;
    if (this.b.length < G) { this.a = this.a.map(() => new Float32Array(G * 1.4)); this.b = new Float32Array(G * 1.4); this.sh = new Float32Array(G * 1.4); }
    const [R, Gr, B] = this.a;
    for (let y = 0; y < GH; y++) {
      const r0 = Math.min(H - 1, y * CELL + 2) * sw, r1 = Math.min(H - 1, y * CELL + 6) * sw;
      for (let x = 0; x < c; x++) {
        const u = px[r0 + Math.min(sw - 1, x * CELL + 2)], v = px[r1 + Math.min(sw - 1, x * CELL + 6)], q = y * GW + o + x;
        let r = 0, g = 0, b = 0;
        for (let k = 0; k < 2; k++) { const s = k ? v : u, m = Math.max(s & 255, (s >>> 8) & 255), w = m > 226 ? (m - 226) * 0.034 : 0; r += (s & 255) * w; g += ((s >>> 8) & 255) * w; b += ((s >>> 16) & 255) * w; }
        R[q] = r * 0.5; Gr[q] = g * 0.5; B[q] = b * 0.5;
      }
    }
  }

  private blur(a: Float32Array, s: number): void {
    const { GW, GH, b } = this;
    for (let y = 0; y < GH; y++) for (let x = 0, o = y * GW; x < GW; x++) b[o + x] = a[o + x] * 0.5 + (a[o + Math.max(0, x - s)] + a[o + Math.min(GW - 1, x + s)]) * 0.25;
    for (let y = 0; y < GH; y++) { const u = Math.max(0, y - s) * GW, d = Math.min(GH - 1, y + s) * GW, o = y * GW; for (let x = 0; x < GW; x++) a[o + x] = b[o + x] * 0.5 + (b[u + x] + b[d + x]) * 0.25; }
  }

  private glare(f: FrameIn): void {
    const { GW, GH, sh, occD, occT } = this, p = f.p, [R, G, B] = this.a, S = GW * GH, foc = p[P.FOC] / CELL;
    for (const a of this.a) { this.blur(a, 1); this.blur(a, 2); this.blur(a, 3); }
    // light shafts: smear the visible sky away from the sun, so ridges and cloud cut dark lanes
    const lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], w = lx * p[9] + ly * p[10] + lz * p[11];
    let k0 = 0, sr = 0, sg = 0, sb = 0;
    if (w > 0.18) {
      const sx = GW / 2 + ((lx * p[3] + ly * p[4] + lz * p[5]) / w) * foc, sy = GH / 2 - ((lx * p[6] + ly * p[7] + lz * p[8]) / w) * foc, m = Math.max(p[P.DC], p[P.DC + 1], p[P.DC + 2]);
      const moon = p[P.MN] > 0;
      if (m > 0.02 && sx > -GW * 0.7 && sx < GW * 1.7 && sy > -GH * 0.9 && sy < GH * 1.7) {
        k0 = f.glare * (moon ? 16 : 74) * Math.min(1, (w - 0.18) * 4) * Math.min(1, m) * (1 - 0.75 * p[P.OC]);
        sr = p[P.DC] / m; sg = Math.min(1, (p[P.DC + 1] / m) * 1.04); sb = p[P.DC + 2] / m;
        const iR = 1 / (GW * (moon ? 0.05 : 0.17)), iF = 1 / (GW * 0.95), N = 11;
        for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
          const dx = sx - x, dy = sy - y, d = Math.sqrt(dx * dx + dy * dy);
          let a = 0;
          for (let n = 0; n < N; n++) {
            const t = (n + 0.5) / N, u = (x + dx * t) | 0, v = (y + dy * t) | 0;
            const q = (v < 0 ? 0 : v >= GH ? GH - 1 : v) * GW + (u < 0 ? 0 : u >= GW ? GW - 1 : u);
            if (occD[q] > 1e8) { const e = d * (1 - t) * iR; a += occT[q] / (1 + e * e); }
          }
          const h = 1 - d * iF;
          sh[y * GW + x] = h > 0 ? (a / N) * h * h : 0;
        }
        this.blur(sh, 1);
      }
    }
    if (this.gl.width !== GW || this.gl.height !== GH) { this.gl.width = GW; this.gl.height = GH; this.gi = this.glx.createImageData(GW, GH); }
    const d = this.gi.data, bk = f.glare * 0.62;
    for (let i = 0, o = 0; i < S; i++, o += 4) { const s = k0 > 0 ? sh[i] * k0 : 0; d[o] = R[i] * bk + s * sr; d[o + 1] = G[i] * bk + s * sg; d[o + 2] = B[i] * bk + s * sb; d[o + 3] = 255; }
    this.glx.putImageData(this.gi, 0, 0);
    const c = this.cx;
    c.globalCompositeOperation = "lighter"; c.imageSmoothingEnabled = true;
    c.drawImage(this.gl, 0, 0, GW, GH, 0, 0, GW * CELL, GH * CELL);
    c.globalCompositeOperation = "source-over";
  }
}
