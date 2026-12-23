// Keeps the rendering workers busy without ever waiting for them. World passes
// are shaded for where the camera is heading and shown by the Viewer; aircraft
// are drawn now and then and re-posed on every frame by the affine map that best
// fits their new outline, so both stay glued to the camera at any frame rate.
import { canvas, ctx2d } from "./art";
import type { Bloom, PassJob, SkyMeta } from "./cpuCore";
import type { Hand } from "./crew";
import { P } from "./env";
import { gather } from "./glow";
import { clamp, wrapD } from "./math";
import { J, JOB, RECT } from "./raster";
import type { Pix, Viewer } from "./viewer";
import type { JetMsg, JetReply, PassMsg, PassReply, SkyMsg, SkyReply } from "./worker";

/** An aircraft image: its place on screen when drawn, and the transform that shows it now. */
export interface Sprite {
  tag: number; /** An image for the canvas, or a picture filed with the viewer. */ art: CanvasImageSource | Pix; w: number; h: number; x: number; y: number;
  /** Depth for sorting, metres. */
  z: number;
  /** Canvas matrix a b c d e f. */
  m: number[];
  /** Outline points on screen when it was drawn; control surfaces and burner at the time. */
  pts: Float64Array; state: number[]; born: number; seen: number; gone: boolean;
}
/** Outline points in the body frame: hub, wing tips, nose, tail, fin top, belly. */
const HULL = [0, 0, 1, 6.4, 0, 3, -6.4, 0, 3, 0, 0, -9, 0, 0, 8, 0, 3, 6, 0, -1, 2], BIT = HULL.map((v) => v * 0.36), NP = 7;

/** What an aircraft looks like besides its attitude; any change makes its picture stale. */
function look(a: Float32Array, o: number): number[] {
  return [a[o + J.AB], a[o + J.SURF], a[o + J.SURF + 1], a[o + J.SURF + 2], a[o + J.SURF + 3], a[o + J.HIDE], a[o], a[o + J.SWEEP], a[o + J.TYPE] * 100 + a[o + J.TEX], a[o + J.DMG] * 4, a[o + J.CANARD], a[o + J.VEC], a[o + J.REV], (a[o + J.ACC] * 3.1 + a[o + J.ACC + 1] * 5.7 + a[o + J.ACC + 2] * 9.3 + a[o + J.CAN] * 2.3 + a[o + J.CAN + 2] * 4.1 + a[o + J.BURN] * 1.7 + a[o + J.BURN + 2] * 3.7 + a[o + J.MIRROR]) * 10];
}

export class Painter {
  /** Longest wait for a picture that still fits, in multiples of what a batch costs. 0 = none. */
  thrift = 0;
  /** Smoothed wall time of a pass, of a sky and of an aircraft batch, ms; and how many there have been. */
  passMs = 70; skyMs = 60; jetMs = 6; passes = 0; skies = 0;
  /** Texels and worker milliseconds of the last pass, for diagnostics. */
  readonly work = { tx: 0, ms: 0 };
  /** Visible aircraft of this frame. */
  readonly list: Sprite[] = [];
  /** Glare strength, shortest time between passes, between skies and between aircraft batches. */
  glare = 1; passGap = 60; skyGap = 420; jetGap = 16;
  private sprites = new Map<number, Sprite>();
  private pass: { id: number; p: Float64Array; left: number; t0: number; bins: Bloom[]; tx: number; ms: number } | null = null;
  private id = 0; private t0 = -1e9; private hold = true; private bloom: PassJob["glow"] = null; private bufs: (ArrayBuffer | null)[]; private lut: Float32Array | null = null; private lutFor = [false, false, false];
  private sky: SkyMeta | null = null; private skyBusy = 0; private skyT = -1e9; private skyAx = [0, 0, 0];
  private jetBusy = false; private jetT = 0; private jetId = 0; private req = new Map<number, { pts: Float64Array; state: number[] }>(); private want = new Float32Array(60 * JOB); private at = new Float64Array(NP * 2);
  private last = new Float64Array(12); private om = [0, 0, 0]; private vel = [0, 0, 0];

  constructor(private pool: Hand[], private aux: Hand, readonly viewer: Viewer | null, private ground: (x: number, z: number) => number) {
    this.bufs = pool.map(() => null);
    if (viewer) pool.forEach((h) => { h.onpass = (m) => this.gotPass(m); });
    aux.onsky = (m) => this.gotSky(m); aux.onjets = (m) => this.gotJets(m);
  }

  /** Forgets every finished picture: a new world is being loaded. */
  reset(): void { this.viewer?.clear(); this.pass = null; this.sky = null; this.bloom = null; this.hold = true; this.passes = this.skies = 0; this.t0 = this.skyT = -1e9; for (const s of this.sprites.values()) this.drop(s); this.sprites.clear(); this.list.length = 0; }
  /** New sky table: handed to each user with its next job. */
  setSky(lut: Float32Array): void { this.lut = lut; this.lutFor = [true, true, true]; }

  // ── world ──────────────────────────────────────────────────────────────────
  private track(p: Float64Array, dt: number, cut: boolean): void {
    const L = this.last, o = [0, 0, 0], jump = cut || L[0] === 0, k = Math.max(0.004, dt);
    for (let e = 0; e < 9; e += 3) { const x = L[e], y = L[e + 1], z = L[e + 2], a = p[3 + e] - x, b = p[4 + e] - y, c = p[5 + e] - z; o[0] += y * c - z * b; o[1] += z * a - x * c; o[2] += x * b - y * a; }
    const v = [wrapD(p[0] - L[9]), p[1] - L[10], wrapD(p[2] - L[11])];
    for (let i = 0; i < 3; i++) { this.om[i] = jump ? 0 : this.om[i] + ((o[i] * 0.5) / k - this.om[i]) * 0.4; this.vel[i] = jump ? 0 : this.vel[i] + (v[i] / k - this.vel[i]) * 0.3; }
    for (let i = 0; i < 9; i++) L[i] = p[3 + i]; for (let i = 0; i < 3; i++) L[9 + i] = p[i];
  }
  /** Camera bases a pass has to cover: extrapolated over the time it will be on screen. */
  private views(p: Float64Array, T: number): Float64Array {
    const w = this.om, sp = Math.hypot(w[0], w[1], w[2]), n = clamp(Math.ceil((sp * T) / 0.1) + 1, 2, 6), v = new Float64Array(n * 10);
    for (let k = 0; k < n; k++) {
      const a = Math.min(sp * T * (0.85 + (1.25 * k) / (n - 1)), 1.4), s = Math.sin(a), c = Math.cos(a), x = sp > 1e-5 ? w[0] / sp : 0, y = sp > 1e-5 ? w[1] / sp : 1, z = sp > 1e-5 ? w[2] / sp : 0;
      for (let e = 0; e < 3; e++) { const X = p[3 + e * 3], Y = p[4 + e * 3], Z = p[5 + e * 3], d = (x * X + y * Y + z * Z) * (1 - c); v[k * 10 + e * 3] = X * c + (y * Z - z * Y) * s + x * d; v[k * 10 + e * 3 + 1] = Y * c + (z * X - x * Z) * s + y * d; v[k * 10 + e * 3 + 2] = Z * c + (x * Y - y * X) * s + z * d; }
      v[k * 10 + 9] = p[P.FOC];
    }
    return v;
  }
  /** Shows the pass that has just finished and starts the next. False while the camera has jumped and nothing fits it yet. */
  world(p: Float64Array, dt: number, cut: boolean, now: number): boolean {
    const v = this.viewer!, b = this.pass; this.track(p, dt, cut);
    if (b && b.left === 0) {
      v.swap(); this.pass = null; this.passes++; this.hold = false; this.work.tx = b.tx; this.work.ms = b.ms;
      this.bloom = this.glare > 0 ? { bins: gather(b.bins), p: b.p, k: this.glare } : null;
    }
    const l = v.lay;
    if (cut) this.hold = true;
    if (cut || (!this.pass && now - this.t0 >= this.passGap)) {
      const T = cut || !l ? 0 : (this.passMs + 8) / 1000, q = p.slice(); if (cut) q[P.Q] = Math.min(q[P.Q], 0.5); // after a cut the first picture has to be quick, the next one sharp
      const lead = Math.min(0.28, T * 1.5), lut = this.lutFor[0] ? this.lut : null; this.lutFor[0] = false;
      // shade from where the camera will be in the middle of the time this pass is on screen
      q[0] += this.vel[0] * lead; q[2] += this.vel[2] * lead; q[1] = Math.max(this.ground(q[0], q[2]) + 2.5, p[1] + this.vel[1] * lead);
      const views = this.views(p, T), n = this.pool.length, id = ++this.id; this.t0 = now; this.pass = { id, p: q, left: n, t0: now, bins: [], tx: 0, ms: 0 };
      for (let i = 0; i < n; i++) { const job: PassJob = { id, p: q, views, sky: this.sky, bloom: null, glow: this.bloom, i, n }, buf = this.bufs[i], m: PassMsg = { k: "p", job, lut, buf }, t: Transferable[] = buf ? [buf] : []; if (n === 1 && this.bloom) t.push(this.bloom.bins.d.buffer as ArrayBuffer); this.bufs[i] = null; this.pool[i].w.postMessage(m, t); }
      this.bloom = null;
    }
    return !this.hold && v.ready;
  }
  private gotPass(m: PassReply): void {
    this.bufs[m.i] = m.share.buf; const b = this.pass; if (!b || m.id !== b.id) return;
    this.viewer!.put(m.share, this.pool.length); b.bins.push(m.share.bins); b.tx += m.share.tx; b.ms += m.share.ms;
    if (--b.left === 0) this.passMs += (Math.min(400, performance.now() - b.t0) - this.passMs) * 0.25;
  }

  // ── clouds ─────────────────────────────────────────────────────────────────
  /** Asks for fresh cloud around where the camera will look, `half` radians to each side of the axis. */
  clouds(p: Float64Array, now: number, half: number, cell: number, force = false): void {
    if (!this.viewer || !this.lut || (this.skyBusy && now - this.skyBusy < 4000)) return;
    const T = (this.skyMs + 90) / 1000, w = this.om, x = p[9], y = p[10], z = p[11], a = [x + (w[1] * z - w[2] * y) * T, y + (w[2] * x - w[0] * z) * T, z + (w[0] * y - w[1] * x) * T], l = 1 / Math.hypot(a[0], a[1], a[2]), s = this.skyAx, drift = Math.acos(clamp((a[0] * s[0] + a[1] * s[1] + a[2] * s[2]) * l, -1, 1));
    if (!force && now - this.skyT < this.skyGap && drift < 0.1) return;
    const ax = a.map((q) => q * l), m: SkyMsg = { k: "y", job: { p, ax, half: Math.min(1.5, half + 0.2), cell, lut: this.lutFor[1] ? this.lut : null, seq: this.id } }; this.lutFor[1] = false; this.skyBusy = now; this.skyT = now; this.skyAx = ax; this.aux.w.postMessage(m);
  }
  private gotSky(m: SkyReply): void { if (m.meta) { this.sky = m.meta; this.skies++; this.skyMs += (performance.now() - this.skyBusy - this.skyMs) * 0.3; } this.skyBusy = 0; }

  // ── aircraft ───────────────────────────────────────────────────────────────
  /** Outline of job `o` on screen, into `at`; false when part of it is behind the lens. */
  private outline(j: Float32Array, o: number, p: Float64Array, foc: number, cx: number, cy: number): boolean {
    const H = j[o] >= 2 ? BIT : HULL, A = this.at, x = j[o + J.Q], y = j[o + J.Q + 1], z = j[o + J.Q + 2], w = j[o + J.Q + 3], r = (a: number, b: number, c: number) => a * p[3] + b * p[4] + c * p[5];
    let ok = true; void r;
    for (let k = 0; k < NP; k++) {
      const X = H[k * 3], Y = H[k * 3 + 1], Z = H[k * 3 + 2], tx = 2 * (y * Z - z * Y), ty = 2 * (z * X - x * Z), tz = 2 * (x * Y - y * X), a = X + w * tx + y * tz - z * ty + j[o + 1], b = Y + w * ty + z * tx - x * tz + j[o + 2], c = Z + w * tz + x * ty - y * tx + j[o + 3], d = a * p[9] + b * p[10] + c * p[11];
      if (d < 0.6) ok = false; const f = foc / Math.max(0.6, d); A[k * 2] = cx + (a * p[3] + b * p[4] + c * p[5]) * f; A[k * 2 + 1] = cy - (a * p[6] + b * p[7] + c * p[8]) * f;
    }
    return ok;
  }
  /** Least-squares affine map from the outline a sprite was drawn with to the current one; returns the worst error in pixels. */
  private fit(s: Sprite): number {
    const a = s.pts, b = this.at; let ax = 0, ay = 0, bx = 0, by = 0; for (let k = 0; k < NP; k++) { ax += a[k * 2]; ay += a[k * 2 + 1]; bx += b[k * 2]; by += b[k * 2 + 1]; } ax /= NP; ay /= NP; bx /= NP; by /= NP;
    let xx = 0, xy = 0, yy = 0, ux = 0, uy = 0, vx = 0, vy = 0; for (let k = 0; k < NP; k++) { const p = a[k * 2] - ax, q = a[k * 2 + 1] - ay, u = b[k * 2] - bx, v = b[k * 2 + 1] - by; xx += p * p; xy += p * q; yy += q * q; ux += u * p; uy += u * q; vx += v * p; vy += v * q; }
    // a little pull towards "no change" keeps edge-on views well behaved
    const e = (xx + yy) * 0.004 + 1; xx += e; yy += e; ux += e; vy += e; const D = 1 / (xx * yy - xy * xy), A = (ux * yy - uy * xy) * D, C = (uy * xx - ux * xy) * D, B = (vx * yy - vy * xy) * D, E = (vy * xx - vx * xy) * D;
    let worst = 0; for (let k = 0; k < NP; k++) { const p = a[k * 2] - ax, q = a[k * 2 + 1] - ay; worst = Math.max(worst, Math.abs(A * p + C * q + bx - b[k * 2]) + Math.abs(B * p + E * q + by - b[k * 2 + 1])); }
    const X = s.x - ax, Y = s.y - ay, m = s.m; m[0] = A; m[1] = B; m[2] = C; m[3] = E; m[4] = A * X + C * Y + bx; m[5] = B * X + E * Y + by; return worst;
  }
  /** Re-poses every aircraft for this frame and has the ones drawn again that no longer fit. */
  jets(jobs: Float32Array, n: number, p: Float64Array, VW: number, VH: number, foc: number, now: number, ground: number[] | null): void {
    const L = this.list, W = this.want; L.length = 0; let k = 0, worst = 0; const late = now - this.jetT, idle = !this.jetBusy && late >= this.jetGap;
    for (let i = 0; i < n; i++) {
      const o = i * JOB, tag = jobs[o + J.TAG], ok = this.outline(jobs, o, p, foc, VW / 2, VH / 2), s = this.sprites.get(tag), st = look(jobs, o);
      let stale = true, err = 99;
      if (s) {
        s.seen = now; err = ok ? this.fit(s) : 99; const own = tag === 0; s.z = Math.max(0.6, jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11] - (own ? 6 : 2));
        let d = 0; for (let q = 0; q < st.length; q++) d = Math.max(d, Math.abs(st[q] - s.state[q])); stale = err > (own ? 0.7 : 0.55) || d > 0.05 || now - s.born > 420; if (d > 0.3) err = 99; if (!s.gone) L.push(s);
      }
      if (stale && idle && k < 60) { W.set(jobs.subarray(o, o + JOB), k++ * JOB); this.req.set(tag, { pts: this.at.slice(), state: st }); worst = Math.max(worst, err); }
    }
    // pictures that still fit well can wait a little: the shading worker has better things to do
    if (k && worst < 4 && late < this.jetMs * this.thrift) { k = 0; this.req.clear(); }
    for (const [tag, s] of this.sprites) if (now - s.seen > 500) { this.drop(s); this.sprites.delete(tag); }
    if (k) {
      const m: JetMsg = { k: "j", id: ++this.jetId, p, VW, VH, foc, jobs: W.slice(0, k * JOB), n: k, lut: this.lutFor[2] ? this.lut : null, ground, bare: this.viewer !== null }; this.lutFor[2] = false; this.jetBusy = true; this.jetT = now; this.aux.w.postMessage(m, [m.jobs.buffer as ArrayBuffer]);
    }
  }
  private gotJets(m: JetReply): void {
    this.jetBusy = false; if (m.id !== this.jetId) { for (const a of m.art) if ("close" in a) a.close(); return; }
    const now = performance.now(); this.jetMs += (m.ms - this.jetMs) * 0.1;
    for (let i = 0; i < m.n; i++) {
      const o = i * RECT, r = m.rects, tag = r[o], q = this.req.get(tag); let a: CanvasImageSource | ImageData | Pix | null = m.art[i] ?? null; if (!q) continue; this.req.delete(tag);
      const old = this.sprites.get(tag); if (old) { this.drop(old); this.sprites.delete(tag); }
      if (this.viewer) a = this.viewer.keep(new Uint8Array(m.texels[i]), r[o + 1], r[o + 2]);
      else if (a instanceof ImageData) { const c = canvas(a.width, a.height); ctx2d(c).putImageData(a, 0, 0); a = c; }
      if (!a) continue;
      this.sprites.set(tag, { tag, art: a, w: r[o + 1], h: r[o + 2], x: r[o + 3], y: r[o + 4], z: r[o + 5], m: [1, 0, 0, 1, r[o + 3], r[o + 4]], pts: q.pts, state: q.state, born: now, seen: now, gone: false });
    }
    // asked for but not visible: off screen by now
    for (const [tag, q] of this.req) { const s = this.sprites.get(tag); if (s) { s.gone = true; s.pts = q.pts; s.state = q.state; s.born = now; } } this.req.clear();
  }
  private drop(s: Sprite): void { if (this.viewer) this.viewer.free(s.art as Pix); else if ("close" in s.art) (s.art as ImageBitmap).close(); }
  /** True once the own aircraft has been drawn at least once. */
  get posed(): boolean { return this.sprites.has(0); }
}
