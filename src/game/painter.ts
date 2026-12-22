// Drives the strip workers. World passes run in the background for where the
// camera is heading; every display frame shows the newest finished one. Also
// splits the frame by measured cost, assembles the strips, and works out bloom,
// sun glare and light shafts, which the workers add while they warp.
import { canvas, ctx2d, type Cv } from "./art";
import type { SkyMeta } from "./cpuCore";
import type { Hand } from "./crew";
import { P } from "./env";
import { clamp, wrapD } from "./math";
import type { FrameMsg, FrameReply, PassMsg } from "./worker";

/** Fields per aircraft sprite: tag, worker, atlas x y w h, screen x y, depth. */
export const RF = 9;
const CELL = 8, AUX = 6;

export interface FrameIn {
  p: Float64Array; W: number; H: number; jobs: Float32Array; nj: number; VW: number; VH: number; foc: number;
  sky: Float32Array | null;
  /** False when the GPU draws the world and workers only rasterise aircraft. */
  world: boolean;
  /** Bloom and shaft strength, 0 disables the pass. */
  glare: number;
  /** Seconds since the last frame, and background milliseconds allowed per worker and frame. */
  dt: number; budget: number;
  /** The camera has jumped: render the world for this very frame. */
  cut: boolean;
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
  /** Slowest worker's display work in the last frame, ms. */
  ms = 0;
  /** Smoothed wall time of a background pass, ms, and how many have finished. */
  passMs = 40; passes = 0;
  /** Work of the last pass, ms and texels per worker, for diagnostics. */
  readonly work = [new Float64Array(8), new Float64Array(8)];
  /** Newest sky from the sky thread. */
  sky: SkyMeta | null = null;
  private ax: CanvasRenderingContext2D[] = [];
  private cx: CanvasRenderingContext2D;
  private cut: Float64Array;
  /** Rectangles of the own aircraft as last rendered, and the pose they show. */
  private own = new Float32Array(16 * RF); private nOwn = 0; private pose = new Float64Array(8); private keep = false; private shift2 = [0, 0];
  /** How big aircraft are sliced between workers. */
  private jc: Float64Array;
  private front: { cut: Float64Array; p: Float64Array } | null = null;
  private back: { id: number; cut: Float64Array; p: Float64Array; left: number; t0: number; ms: Float64Array; frames: number } | null = null;
  private got: (FrameReply | null)[];
  private buf: ArrayBuffer[]; private aux: ArrayBuffer[]; private at: ArrayBuffer[];
  private left = 0; private id = 0; private pid = 0;
  private f: FrameIn | null = null;
  private done: () => void = () => {};
  private AW: number; private AH = 768;
  private last = new Float64Array(9); private om = [0, 0, 0];
  private mesh: Float32Array<ArrayBuffer> = new Float32Array(0); private meshOk = false;
  private hb = [new Float32Array(0), new Float32Array(0), new Float32Array(0)]; private tb = new Float32Array(0); private sh = new Float32Array(0); private raw = new Float32Array(0);

  constructor(private pool: Hand[], readonly out: Cv) {
    const n = pool.length;
    this.cx = out.getContext("2d", { alpha: false })!;
    this.AW = n < 3 ? 1152 : 832;
    this.cut = Float64Array.from({ length: n + 1 }, (_, i) => i / n);
    this.jc = this.cut.slice(); this.got = new Array(n).fill(null);
    this.buf = pool.map(() => new ArrayBuffer(0)); this.aux = pool.map(() => new ArrayBuffer(0)); this.at = pool.map(() => new ArrayBuffer(this.AW * this.AH * 4));
    // one sheet per worker for everybody else, one for the own aircraft, which can outlive a frame
    for (let i = 0; i < n * 2; i++) { const c = canvas(this.AW, this.AH); this.atlas.push(c); this.ax.push(ctx2d(c)); }
    pool.forEach((h, i) => {
      h.onframe = (m) => { if (m.id !== this.id) return; this.got[i] = m; if (--this.left === 0) this.done(); };
      h.onpass = (m) => { const b = this.back; if (b && m.id === b.id) { b.ms[i] = m.ms; this.work[0][i] = m.ms; this.work[1][i] = m.tx; if (--b.left === 0) { const w = performance.now() - b.t0; this.passMs += (Math.min(w, 400) - this.passMs) * 0.25; } } };
    });
  }

  /** Forgets every finished pass: used when a new world is loaded. */
  reset(): void { this.nOwn = 0; this.front = this.back = null; this.sky = null; this.meshOk = false; }

  private edge(cut: Float64Array, i: number, W: number): number {
    const n = this.pool.length; if (i === 0) return 0; if (i === n) return W;
    return clamp(Math.round((cut[i] * W) / CELL) * CELL, 24 * i, W - 24 * (n - i));
  }

  /** Camera bases the next pass has to cover: extrapolated over the time it will be on screen. */
  private views(p: Float64Array, dt: number): Float64Array {
    const T = this.passMs / 1000 + dt, w = this.om, sp = Math.hypot(w[0], w[1], w[2]), n = clamp(Math.ceil((sp * (T + dt)) / 0.09) + 1, 2, 6), v = new Float64Array(n * 10);
    for (let k = 0; k < n; k++) {
      const t = T + ((T + dt) * k) / (n - 1), a = Math.min(sp * t, 1.4), s = Math.sin(a), c = Math.cos(a), x = sp > 1e-5 ? w[0] / sp : 0, y = sp > 1e-5 ? w[1] / sp : 1, z = sp > 1e-5 ? w[2] / sp : 0;
      for (let e = 0; e < 3; e++) { const X = p[3 + e * 3], Y = p[4 + e * 3], Z = p[5 + e * 3], d = (x * X + y * Y + z * Z) * (1 - c); v[k * 10 + e * 3] = X * c + (y * Z - z * Y) * s + x * d; v[k * 10 + e * 3 + 1] = Y * c + (z * X - x * Z) * s + y * d; v[k * 10 + e * 3 + 2] = Z * c + (x * Y - y * X) * s + z * d; }
      v[k * 10 + 9] = p[P.FOC];
    }
    return v;
  }
  /** View axis some seconds from now, for the sky thread. */
  axis(p: Float64Array, t: number): number[] { const w = this.om, x = p[9], y = p[10], z = p[11], a = [x + (w[1] * z - w[2] * y) * t, y + (w[2] * x - w[0] * z) * t, z + (w[0] * y - w[1] * x) * t], l = 1 / Math.hypot(a[0], a[1], a[2]); return a.map((q) => q * l); }

  start(f: FrameIn, done: () => void): void {
    const n = this.pool.length, { W, H, VW, p } = f, L = this.last; let swap = false, sync = false, begin: { id: number; cut: Float64Array; views: Float64Array } | null = null;
    this.f = f; this.done = done; this.left = n; this.id++;
    // angular velocity of the camera, lightly smoothed
    const o = [0, 0, 0]; for (let e = 0; e < 9; e += 3) { const x = L[e], y = L[e + 1], z = L[e + 2], a = p[3 + e] - x, b = p[4 + e] - y, c = p[5 + e] - z; o[0] += y * c - z * b; o[1] += z * a - x * c; o[2] += x * b - y * a; }
    const jump = f.cut || L[0] === 0; for (let k = 0; k < 3; k++) this.om[k] = jump ? 0 : this.om[k] + ((o[k] * 0.5) / Math.max(0.004, f.dt) - this.om[k]) * 0.6;
    for (let k = 0; k < 9; k++) L[k] = p[3 + k];
    if (f.world) {
      const b = this.back; if (b) b.frames++;
      if (b && b.left === 0) { swap = true; this.front = b; this.back = null; this.balance(b); this.passes++; }
      const q = this.front?.p, far = !q || Math.hypot(wrapD(p[0] - q[0]), p[1] - q[1], wrapD(p[2] - q[2])) > 190 || p[9] * q[9] + p[10] * q[10] + p[11] * q[11] < 0.72;
      if (f.cut || far) { sync = true; this.back = null; this.front = { cut: this.cut.slice(), p: p.slice() }; const v = new Float64Array(10); for (let k = 0; k < 9; k++) v[k] = p[3 + k]; v[9] = p[P.FOC]; begin = { id: ++this.pid, cut: this.front.cut, views: v }; }
      else if (!this.back) { const c = this.cut.slice(); this.back = { id: ++this.pid, cut: c, p: p.slice(), left: n, t0: performance.now(), ms: new Float64Array(n), frames: 0 }; begin = { id: this.pid, cut: c, views: this.views(p, f.dt) }; }
    }
    const cw = Math.ceil(W / CELL), ch = Math.ceil(H / CELL), cut = this.front?.cut ?? this.cut, lit = f.world && this.meshOk && this.mesh.length === (cw + 1) * (ch + 1) * 4;
    for (let i = 0; i < n; i++) {
      const x0 = this.edge(cut, i, W), x1 = this.edge(cut, i + 1, W), px = f.world ? (x1 - x0) * H * 4 : 0, ax = f.world ? Math.ceil((x1 - x0) / CELL) * ch * AUX * 4 : 0;
      if (this.buf[i].byteLength < px) this.buf[i] = new ArrayBuffer((px * 1.3) & ~3);
      if (this.aux[i].byteLength < ax) this.aux[i] = new ArrayBuffer((ax * 1.3) & ~3);
      const pass: PassMsg | null = begin ? { id: begin.id, p, x0: this.edge(begin.cut, i, W), x1: this.edge(begin.cut, i + 1, W), views: begin.views, sky: this.sky } : null;
      const m: FrameMsg = {
        k: "f", id: this.id, i, p, x0, x1, buf: this.buf[i], aux: this.aux[i], atlas: this.at[i], AW: this.AW, AH: this.AH,
        jobs: f.nj ? f.jobs.slice(0, f.nj * 36) : null, nj: f.nj, VW, VH: f.VH, foc: f.foc, n, a0: this.jc[i], a1: this.jc[i + 1], sky: f.sky, world: f.world,
        pass, swap, sync, budget: f.budget, glare: lit ? this.mesh : null, GS: cw + 1,
      };
      this.pool[i].w.postMessage(m, [this.buf[i], this.aux[i], this.at[i]]);
    }
    this.GW = cw; this.GH = ch;
  }

  /**
   * Decides whether the own aircraft (job 0) has to be drawn again. While the
   * camera holds it steady its last image is moved instead, at most every other frame.
   */
  reuse(j: Float32Array, p: Float64Array, foc: number, VW: number, VH: number): boolean {
    const o = 1, z = j[o] * p[9] + j[o + 1] * p[10] + j[o + 2] * p[11], x = j[o] * p[3] + j[o + 1] * p[4] + j[o + 2] * p[5], y = j[o] * p[6] + j[o + 1] * p[7] + j[o + 2] * p[8], P0 = this.pose, X = VW / 2 + (x * foc) / z, Y = VH / 2 - (y * foc) / z;
    // camera axes in the aircraft's own frame describe the view of it completely
    const q = [j[4], j[5], j[6], j[7]], ax = (a: number, b: number, c: number) => { const tx = 2 * (-q[1] * c + q[2] * b), ty = 2 * (-q[2] * a + q[0] * c), tz = 2 * (-q[0] * b + q[1] * a); return [a + q[3] * tx - q[1] * tz + q[2] * ty, b + q[3] * ty - q[2] * tx + q[0] * tz, c + q[3] * tz - q[0] * ty + q[1] * tx]; }, f = ax(p[9], p[10], p[11]), r = ax(p[3], p[4], p[5]);
    const turn = Math.abs(f[0] - P0[0]) + Math.abs(f[1] - P0[1]) + Math.abs(f[2] - P0[2]) + Math.abs(r[0] - P0[3]) + Math.abs(r[1] - P0[4]) + Math.abs(r[2] - P0[5]), same = !this.keep && this.nOwn > 0 && z > 4 && turn < 0.022 && Math.abs(z / P0[6] - 1) < 0.006 && Math.abs(foc / P0[7] - 1) < 0.004;
    this.keep = same;
    if (same) { this.shift2[0] = X - this.at0[0]; this.shift2[1] = Y - this.at0[1]; } else { for (let k = 0; k < 3; k++) { P0[k] = f[k]; P0[3 + k] = r[k]; } P0[6] = z; P0[7] = foc; this.at0[0] = X; this.at0[1] = Y; }
    return same;
  }
  private at0 = [0, 0];
  /** The own aircraft is out of view: nothing to keep. */
  drop(): void { this.keep = false; this.nOwn = 0; }

  /** Shifts the cuts so every worker finishes its share of the next pass together. */
  private balance(b: { ms: Float64Array; frames: number }): void { this.shift(this.cut, Array.from(b.ms, (v, i) => v + Math.max(1, b.frames) * (this.got[i]?.ms ?? 0)), 0.35); }
  private shift(cut: Float64Array, t: number[], rate: number): void {
    const n = this.pool.length, old = cut.slice(), goal = t.reduce((x, y) => x + y, 0) / n; if (goal < 0.3) return;
    let i = 0, acc = 0;
    for (let k = 1; k < n; k++) {
      const want = goal * k; while (acc + t[i] < want && i < n - 1) acc += t[i++];
      const x = old[i] + (old[i + 1] - old[i]) * Math.min(1, (want - acc) / Math.max(1e-3, t[i])); cut[k] = old[k] + (x - old[k]) * rate;
    }
  }

  /** Puts the workers' strips on the world canvas and unpacks sprites and occlusion. */
  assemble(): void {
    const f = this.f!, { W, H } = f, n = this.pool.length, cx = this.cx, GW = this.GW, GH = this.GH, G = GW * GH;
    if (f.world) {
      if (this.out.width !== W || this.out.height !== H) { this.out.width = W; this.out.height = H; }
      if (this.occD.length < G) { const k = Math.ceil(G * 1.4); this.occD = new Float32Array(k); this.occT = new Float32Array(k); this.occC = new Float32Array(k); this.raw = new Float32Array(k * 3); }
    }
    this.nr = 0; this.ms = 0; let fresh = false;
    if (this.keep) for (let k = 0; k < this.nOwn; k++) { const d = this.nr++ * RF; this.rects.set(this.own.subarray(k * RF, k * RF + RF), d); this.rects[d + 6] += this.shift2[0]; this.rects[d + 7] += this.shift2[1]; }
    for (let i = 0; i < n; i++) {
      const m = this.got[i]!, sw = m.x1 - m.x0;
      this.buf[i] = m.buf; this.aux[i] = m.aux; this.at[i] = m.atlas; this.ms = Math.max(this.ms, m.ms + m.mj);
      if (f.world) {
        cx.putImageData(new ImageData(new Uint8ClampedArray(m.buf, 0, sw * H * 4), sw, H), m.x0, 0);
        const a = new Float32Array(m.aux), c = Math.ceil(sw / CELL), o = m.x0 / CELL, r = this.raw;
        for (let y = 0, k = 0; y < GH; y++) for (let x = 0; x < c; x++, k += AUX) { const q = y * GW + o + x; this.occD[q] = a[k]; this.occT[q] = a[k + 1]; this.occC[q] = a[k + 2]; r[q * 3] = a[k + 3]; r[q * 3 + 1] = a[k + 4]; r[q * 3 + 2] = a[k + 5]; }
      }
      if (m.nr) {
        const im = new ImageData(new Uint8ClampedArray(m.atlas), this.AW, this.AH), r = m.rects;
        for (let k = 0; k < m.nr && this.nr < 256; k++) {
          const s = k * 8, mine = r[s] === 0, sheet = mine ? i + n : i, d = this.nr++ * RF, R = this.rects;
          R[d] = r[s]; R[d + 1] = sheet; for (let q = 1; q < 8; q++) R[d + 1 + q] = r[s + q];
          if (mine) { if (!fresh) { fresh = true; this.nOwn = 0; } this.own.set(R.subarray(d, d + RF), this.nOwn++ * RF); }
          this.ax[sheet].putImageData(im, 0, 0, r[s + 1], r[s + 2], r[s + 3], r[s + 4]);
        }
      }
    }
    if (!this.keep) this.shift(this.jc, this.got.map((m) => m!.mj), 0.12);
    if (f.world && f.glare > 0) this.glare(f); else this.meshOk = false;
  }

  private blur(a: Float32Array, w: number, h: number, s: number): void {
    const b = this.tb;
    for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++) b[o + x] = a[o + x] * 0.5 + (a[o + Math.max(0, x - s)] + a[o + Math.min(w - 1, x + s)]) * 0.25;
    for (let y = 0; y < h; y++) { const u = Math.max(0, y - s) * w, d = Math.min(h - 1, y + s) * w, o = y * w; for (let x = 0; x < w; x++) a[o + x] = b[o + x] * 0.5 + (b[u + x] + b[d + x]) * 0.25; }
  }

  /** Highlights and shafts on a 16 px grid, resampled to the warp mesh. */
  private glare(f: FrameIn): void {
    const { GW, GH, occD, occT, raw } = this, p = f.p, w = (GW + 1) >> 1, h = (GH + 1) >> 1, S = w * h;
    if (this.tb.length < S) { const k = Math.ceil(S * 1.4); this.hb = this.hb.map(() => new Float32Array(k)); this.tb = new Float32Array(k); this.sh = new Float32Array(k); }
    const [R, G, B] = this.hb, sh = this.sh; let any = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = (Math.min(GH - 1, y * 2) * GW + Math.min(GW - 1, x * 2)) * 3, b = (Math.min(GH - 1, y * 2) * GW + Math.min(GW - 1, x * 2 + 1)) * 3, c = (Math.min(GH - 1, y * 2 + 1) * GW + Math.min(GW - 1, x * 2)) * 3, d = (Math.min(GH - 1, y * 2 + 1) * GW + Math.min(GW - 1, x * 2 + 1)) * 3, o = y * w + x;
      R[o] = (raw[a] + raw[b] + raw[c] + raw[d]) * 0.25; G[o] = (raw[a + 1] + raw[b + 1] + raw[c + 1] + raw[d + 1]) * 0.25; B[o] = (raw[a + 2] + raw[b + 2] + raw[c + 2] + raw[d + 2]) * 0.25; any += R[o];
    }
    if (any > 1) for (const a of this.hb) { this.blur(a, w, h, 1); this.blur(a, w, h, 2); }
    // light shafts: smear the visible sky away from the sun, so ridges and cloud cut dark lanes
    const lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], q = lx * p[9] + ly * p[10] + lz * p[11], foc = p[P.FOC] / 16; let k0 = 0, sr = 0, sg = 0, sb = 0;
    if (q > 0.18) {
      const sx = p[P.W] / 32 + ((lx * p[3] + ly * p[4] + lz * p[5]) / q) * foc, sy = p[P.H] / 32 - ((lx * p[6] + ly * p[7] + lz * p[8]) / q) * foc, m = Math.max(p[P.DC], p[P.DC + 1], p[P.DC + 2]), moon = p[P.MN] > 0;
      if (m > 0.02 && sx > -w * 0.7 && sx < w * 1.7 && sy > -h * 0.9 && sy < h * 1.7) {
        k0 = f.glare * (moon ? 16 : 74) * Math.min(1, (q - 0.18) * 4) * Math.min(1, m) * (1 - 0.75 * p[P.OC]); sr = p[P.DC] / m; sg = Math.min(1, (p[P.DC + 1] / m) * 1.04); sb = p[P.DC + 2] / m;
        const iR = 1 / (w * (moon ? 0.05 : 0.17)), iF = 1 / (w * 0.95), N = 10;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const dx = sx - x, dy = sy - y, d = Math.sqrt(dx * dx + dy * dy), e = 1 - d * iF; let a = 0;
          if (e > 0) for (let n = 0; n < N; n++) { const t = (n + 0.5) / N, u = ((x + dx * t) * 2) | 0, v = ((y + dy * t) * 2) | 0, c = (v < 0 ? 0 : v >= GH ? GH - 1 : v) * GW + (u < 0 ? 0 : u >= GW ? GW - 1 : u); if (occD[c] > 1e8) { const z = d * (1 - t) * iR; a += occT[c] / (1 + z * z); } }
          sh[y * w + x] = e > 0 ? (a / N) * e * e : 0;
        }
        this.blur(sh, w, h, 1);
      }
    }
    const vw = GW + 1, vh = GH + 1, n = vw * vh * 4, bk = f.glare * 0.62; if (this.mesh.length !== n) this.mesh = new Float32Array(n);
    const M = this.mesh;
    for (let y = 0, o = 0; y < vh; y++) {
      const v = clamp(y * 0.5 - 0.5, 0, h - 1.001), j = v | 0, fv = v - j;
      for (let x = 0; x < vw; x++, o += 4) {
        const u = clamp(x * 0.5 - 0.5, 0, w - 1.001), i = u | 0, fu = u - i, a = j * w + i, c = a + w, w3 = fu * fv, w1 = fu - w3, w2 = fv - w3, w0 = 1 - fu - w2, s = k0 > 0 ? (sh[a] * w0 + sh[a + 1] * w1 + sh[c] * w2 + sh[c + 1] * w3) * k0 : 0;
        M[o] = (R[a] * w0 + R[a + 1] * w1 + R[c] * w2 + R[c + 1] * w3) * bk + s * sr; M[o + 1] = (G[a] * w0 + G[a + 1] * w1 + G[c] * w2 + G[c + 1] * w3) * bk + s * sg; M[o + 2] = (B[a] * w0 + B[a + 1] * w1 + B[c] * w2 + B[c + 1] * w3) * bk + s * sb;
      }
    }
    this.meshOk = true;
  }
}
