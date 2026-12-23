// Depth-sorted scene layer drawn over the world: aircraft sprites, plumes,
// vapour, smoke, fire, tracers, ground decals, lightning and precipitation.
import { Art, PUFF, Tint, type Cv } from "./art";
import { skySample } from "./atmosphere";
import { TONE } from "./cpuCore";
import { P, type Env } from "./env";
import { F, fireRamp, LS, MAXL, MAXP, MAXR, MAXS, PS, PT, RS, SS, TL } from "./fx";
import { BURNERS, JETS } from "./hangar";
import { clamp, mulberry, qrot, smooth, wrapD } from "./math";
import type { Pen } from "./ink";
import type { Painter, Sprite } from "./painter";
import { MINI, type Pix, type Viewer } from "./viewer";
import { Proj } from "./proj";
import { BS, DS, FS, KIND, MF, MJ, MS, NB, ND, NF, NM, ST, type Sim } from "./sim";

const BK = 190, MAXI = 3400;
const K = { PART: 0, JET: 1, PLUME: 2, TRAIL: 3, RING: 4, FLARE: 5, CONE: 6, SHEET: 7, MOTOR: 8, NAV: 9, SEAT: 10, NONE: 11 } as const;
/** Fields of a particle record; cells of the smoke occlusion grid. */
const RC = 9, GX = 40, GY = 24;
const q8 = (x: number) => TONE[x <= 0 ? 0 : x >= 15.9 ? 4095 : (Math.sqrt(x) * 1024) | 0];

export interface Bolt { seg: Float32Array; n: number; t: number; amp: number }
export interface SceneIn {
  sim: Sim; env: Env; p: Float64Array; painter: Painter;
  /** Display size of the 3-D viewport in device pixels. */
  VW: number; VH: number;
  world: Cv; grid: boolean; cockpit: number; budget: number; /** Panels of the page the aircraft must not be drawn over: left, top, right, bottom. */ holes: number[][]; bolt: Bolt | null; time: number; dt: number; dpr: number;
  /** Greyout at the edges of the view, 0..1. */ dim: number;
}

export class Scene {
  readonly proj = new Proj();
  readonly art = new Art();
  private smoke = new Tint(this.art.smoke);
  private fire = new Tint(this.art.fire);
  private glow = new Tint(this.art.glow);
  private disc = new Tint(this.art.disc);
  private head = new Int32Array(BK);
  private next = new Int32Array(MAXI);
  private kind = new Uint8Array(MAXI);
  private ref = new Int32Array(MAXI);
  private n = 0;
  private S!: SceneIn;
  private area = 0;
  private lr = new Float32Array(3);
  private fc = new Float32Array(3);
  private fs = 0;
  private col = [0, 0, 0];
  private v = new Float64Array(12);
  private ramp: [number, number, number][] = [];
  private tone: [number, number, number] = [255, 255, 255]; private vapour = new Tint(this.art.ribbon);
  private drops = new Float32Array(300 * 3);
  private beads = new Float32Array(44 * 4);
  private op = "";
  /** Set while drawing goes into the software renderer's picture instead of onto the canvas; and while it is still the part behind the player's aircraft. */
  private ink: Viewer | null = null; private split = false; private behind = false;
  /** What has to wait for the canvas: kind, index, and how much of it the smoke in front lets through. */
  private late: { k: number; r: number; T: number; x: number; y: number }[] = [];

  /** `c` draws lines and shapes on either path; `cv` is the canvas, where there is one to draw images on. */
  constructor(private c: Pen, private cv: CanvasRenderingContext2D | null) {
    const r = mulberry(5), o = [0, 0, 0, 0];
    for (let i = 0; i < this.drops.length; i++) this.drops[i] = r();
    for (let i = 0; i < 44; i++) { this.beads[i * 4] = r(); this.beads[i * 4 + 1] = r(); this.beads[i * 4 + 2] = r() ** 2; this.beads[i * 4 + 3] = r(); }
    for (let i = 0; i < 12; i++) { fireRamp((i + 0.5) / 12, o); const h = 1 - (i + 0.5) / 12; o[1] = o[1] * (0.42 + 0.58 * h * h) + 0.01; this.ramp.push([q8(o[0]), q8(o[1]), q8(o[2])]); }
  }

  private mode(op: GlobalCompositeOperation): void { if (this.op !== op) { this.op = op; this.c.globalCompositeOperation = op; } }
  /** One textured sprite under a canvas matrix, wherever effects currently go. */
  private stamp(img: Cv | Tint, col: ArrayLike<number> | null, a: number, b: number, c: number, d: number, e: number, f: number, alpha: number): void {
    const base = img instanceof Tint ? img.base : img;
    if (this.ink) { this.ink.sprite(base, a, b, c, d, e, f, col ? col[0] : 255, col ? col[1] : 255, col ? col[2] : 255, alpha, this.op === "lighter"); return; }
    const cv = this.cv!; cv.setTransform(a, b, c, d, e, f); cv.globalAlpha = alpha > 1 ? 1 : alpha; cv.drawImage(img instanceof Tint ? img.get(col![0], col![1], col![2]) : img, 0, 0);
  }
  /** One cell of a smoke or fire sheet, centred on x, y. */
  private billow(img: Tint, col: ArrayLike<number>, k: number, x: number, y: number, r: number, alpha: number, flip: boolean): void {
    const sx = (k & 3) * PUFF, sy = (k >> 2) * PUFF, s = (r * 2) / PUFF;
    if (this.ink) { this.ink.sprite(img.base, flip ? -s : s, 0, 0, s, flip ? x + r : x - r, y - r, col[0], col[1], col[2], alpha, this.op === "lighter", PUFF, sx, sy); return; }
    const c = this.cv!; c.globalAlpha = alpha > 1 ? 1 : alpha; c.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? x * 2 : 0, 0); c.drawImage(img.get(col[0], col[1], col[2]), sx, sy, PUFF, PUFF, x - r, y - r, r * 2, r * 2);
  }

  /** 0..1 visibility of a sprite against terrain and cloud. */
  private occ(size: number): number {
    const S = this.S, q = this.proj, hd = q.hd;
    if (!S.grid) {
      const c = q.c, b = q.b, k = q.z / q.foc, x = (q.sx - q.cx) * k, y = (q.cy - q.sy) * k;
      return S.sim.clear(c[0], c[1], c[2], (b[6] * q.z + b[0] * x + b[3] * y) * 0.97, (b[7] * q.z + b[1] * x + b[4] * y) * 0.97, (b[8] * q.z + b[2] * x + b[5] * y) * 0.97) ? 1 : 0;
    }
    const w = S.painter.viewer!; w.probe(q.sx, q.sy);
    let a = (w.dist - hd) / (size + hd * 0.012 + 3) + 0.75;
    if (a <= 0) return 0;
    if (a > 1) a = 1;
    const cd = w.cloud;
    if (cd < hd) { const T = w.T; a *= T + (1 - T) * clamp(1 - (hd - cd) / (260 + cd * 0.1), 0, 1); }
    return a;
  }

  /** Lit, hazed display colour of a diffuse albedo; k scales the light. */
  private lit(r: number, g: number, b: number, d: number, k: number): number[] {
    const t = Math.exp(-d * this.fs), l = this.lr, f = this.fc, c = this.col;
    c[0] = q8(r * l[0] * k * t + f[0] * (1 - t)); c[1] = q8(g * l[1] * k * t + f[1] * (1 - t)); c[2] = q8(b * l[2] * k * t + f[2] * (1 - t));
    return c;
  }

  private push(kind: number, ref: number, z: number): void {
    if (this.n >= MAXI) return;
    const b = clamp((Math.log2(Math.max(1, z)) * 12.5) | 0, 0, BK - 1), i = this.n++;
    this.kind[i] = kind; this.ref[i] = ref; this.next[i] = this.head[b]; this.head[b] = i;
  }

  /** Affine texture on the plane through (x,y,z) with half-extent vectors a and b (stored in v[0..5]). */
  private quad(img: Cv | Tint, x: number, y: number, z: number, alpha: number, col: ArrayLike<number> | null = null): void {
    const q = this.proj, v = this.v, base = img instanceof Tint ? img.base : img, w = base.width, h = base.height;
    if (alpha < 0.01 || !q.pt(x + v[0], y + v[1], z + v[2])) return;
    const ax = q.sx, ay = q.sy;
    if (!q.pt(x + v[3], y + v[4], z + v[5])) return;
    const bx = q.sx, by = q.sy;
    if (!q.pt(x, y, z)) return;
    const ux = ax - q.sx, uy = ay - q.sy, vx = bx - q.sx, vy = by - q.sy;
    if (Math.abs(ux) + Math.abs(uy) + Math.abs(vx) + Math.abs(vy) > 5200) return;
    this.stamp(img, col, (ux * 2) / w, (uy * 2) / w, (vx * 2) / h, (vy * 2) / h, q.sx - ux - vx, q.sy - uy - vy, alpha);
  }
  private spot(img: Cv | Tint, x: number, y: number, r: number, a: number, R = 255, G = 255, B = 255): void {
    if (a < 0.006) return; const s = (r * 2) / (img instanceof Tint ? img.base : img).width, c = this.tc; c[0] = R; c[1] = G; c[2] = B;
    this.stamp(img, c, s, 0, 0, s, x - r, y - r, a);
  }
  private tc = [255, 255, 255];

  /** Hands every texture to the software renderer up front. */
  preload(v: Viewer): void { const a = this.art; for (const t of [a.smoke, a.fire, a.glow, a.ribbon, a.glint, a.shell, a.foam, a.disc, a.crater, a.ember, a.trench, a.sheet, a.wake, a.bead]) v.load(t); for (let i = 0; i < BURNERS.length; i++) v.load(a.flame(i)); for (let j = 0; j < JETS.length; j++) { v.load(a.shadow(j, false)); v.load(a.shadow(j, true)); } }
  /** Projection, light and haze of this frame. */
  private ready(S: SceneIn): void {
    const { p, env } = S; this.S = S; this.op = ""; this.area = 0; this.proj.set(p, S.VW, S.VH);
    const y = p[1];
    this.fs = p[P.FM] * Math.exp(-y / 1700) + p[P.MI] * Math.exp(-y / p[P.MH]) + 9e-6 * Math.exp(-y / 8000);
    if (env.sky) { skySample(env.sky.lut, Math.atan2(p[9], -p[11]) - p[P.SZ], 0.02, this.fc); for (let k = 0; k < 3; k++) this.fc[k] *= p[P.EX] * p[P.FG + k]; }
    for (let k = 0; k < 3; k++) this.lr[k] = p[P.LC + k] * 0.52 * (1 - p[P.OC] * 0.8) + p[P.AM + k] * 0.8;
    const wc = this.lit(0.93, 0.95, 1, 0, 1); this.tone = [wc[0], wc[1], wc[2]]; this.side = p[P.LD] * p[3] + p[P.LD + 1] * p[4] + p[P.LD + 2] * p[5];
  }
  /** Which side of the screen the light comes from, -1 left .. 1 right. */
  private side = 0;
  /**
   * First half of a software-rendered frame: everything behind the player's own aircraft goes straight into the
   * picture, far to near. Other aircraft and wreckage follow on the canvas, dimmed by the smoke in front of them.
   */
  under(S: SceneIn, to: Viewer): void {
    this.ready(S); this.ink = to; this.split = this.behind = true; this.late.length = 0; this.mode("source-over"); this.decals(); this.sort(); this.cull(to.scale); let own = false;
    for (let b = BK - 1; b >= 0; b--) for (let i = this.head[b]; i >= 0; i = this.next[i]) {
      const k = this.kind[i], r = this.ref[i]; if (k === K.NONE) continue; if (k === K.JET && S.painter.list[r].tag === 0) own = true;
      if (own) this.late.push({ k, r, T: 1, x: 0, y: -1e6 });
      else if (k === K.JET) { const s = S.painter.list[r], m = s.m; this.late.push({ k, r, T: 1, x: m[0] * s.w * 0.5 + m[2] * s.h * 0.5 + m[4], y: m[1] * s.w * 0.5 + m[3] * s.h * 0.5 + m[5] }); }
      else if (k === K.SEAT) this.late.push({ k, r, T: 1, x: 0, y: -1e6 });
      else if (k === K.PART) this.show(i);
      else this.item(k, r);
    }
    this.ink = null; this.behind = false;
  }

  /** Aircraft, whatever is in front of them, and line work. `to`: the finished picture, at full resolution, instead of the canvas. */
  draw(S: SceneIn, to: Viewer | null = null): void {
    if (to) {
      if (!this.split) return; this.split = false; this.ink = to; this.op = ""; this.mode("source-over"); if (S.bolt) this.bolt(S.bolt);
      for (const l of this.late) if (l.k === K.JET) this.jet(S.painter.list[l.r], l.T); else this.item(l.k, l.r);
      this.streaks(); this.precipitation(); this.ink = null; this.mode("source-over"); this.c.globalAlpha = 1; return;
    }
    const c = this.cv!; this.ready(S); this.op = "";
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, 0, S.VW, S.VH); for (const h of S.holes) c.rect(h[0], h[1], h[2] - h[0], h[3] - h[1]); c.clip("evenodd");
    c.imageSmoothingEnabled = true; this.mode("source-over");
    {
      this.decals(); if (S.bolt) this.bolt(S.bolt); this.sort();
      for (let b = BK - 1; b >= 0; b--) for (let i = this.head[b]; i >= 0; i = this.next[i]) this.item(this.kind[i], this.ref[i]);
    }
    this.streaks();
    this.precipitation();
    c.restore();
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }

  /** Files everything visible by distance. */
  private sort(): void {
    const S = this.S, { sim, p } = S, fx = sim.fx, q = this.proj;
    this.head.fill(-1); this.n = 0;
    const own = S.cockpit < 0.5 ? 0 : 1, d = fx.p;
    for (let i = 0, o = 0; i < MAXP; i++, o += PS) {
      if (d[o + F.LIFE] <= 0 || d[o + F.TYPE] === PT.SPARK) continue;
      if (q.pt(d[o], d[o + 1], d[o + 2]) && q.z > 1.2) this.push(K.PART, i, q.z);
    }
    for (let i = 0; i < S.painter.list.length; i++) this.push(K.JET, i, S.painter.list[i].z);
    for (let i = own; i < MJ; i++) {
      const s = sim.st[i];
      if (s === ST.OFF || s === ST.DEAD || !q.pt(sim.rpos[i * 3], sim.rpos[i * 3 + 1], sim.rpos[i * 3 + 2])) continue;
      const z = q.z;
      if (z > 9000) continue;
      if (sim.ab[i] > 0.04) { qrot(sim.rq, i * 4, 0, 0, 9, this.v, 9); if (q.pt(sim.rpos[i * 3] + this.v[9], sim.rpos[i * 3 + 1] + this.v[10], sim.rpos[i * 3 + 2] + this.v[11])) this.push(K.PLUME, i, q.z); }
      if (z < 2600) { this.push(K.TRAIL, i * 2, z + 2); this.push(K.TRAIL, i * 2 + 1, z + 2); }
      if (sim.pg[i] > 0.03) this.push(K.CONE, i, z - 1);
      if (sim.vap[i] > 0.06 && z < 1500) this.push(K.SHEET, i, z - 1);
      if (p[P.NI] > 0.12 && z < 6000) this.push(K.NAV, i, z - 2);
    }
    for (let i = 0, o = 0; i < MAXR; i++, o += RS) if (fx.rings[o + 8] > 0 && fx.rings[o + 10] !== 1 && q.pt(fx.rings[o], fx.rings[o + 1], fx.rings[o + 2])) this.push(K.RING, i, q.z);
    for (let i = 0, o = 0; i < NF; i++, o += FS) if (sim.flr[o + 6] > 0 && q.pt(sim.flr[o], sim.flr[o + 1], sim.flr[o + 2])) this.push(K.FLARE, i, q.z);
    for (let i = 0, o = 0; i < NM; i++, o += MS) if (sim.mis[o + MF.LIVE] && q.pt(sim.mis[o], sim.mis[o + 1], sim.mis[o + 2])) this.push(K.MOTOR, i, q.z + 1);
    for (let i = 0, o = 0; i < ND; i++, o += DS) if (sim.deb[o + 14] > 0 && sim.deb[o + 13] === 100 && q.pt(sim.deb[o], sim.deb[o + 1], sim.deb[o + 2])) this.push(K.SEAT, i, q.z);

  }
  private item(k: number, r: number): void {
    switch (k) {
      case K.PART: this.particle(r); break;
      case K.JET: this.jet(this.S.painter.list[r], 1); break;
      case K.PLUME: this.plume(r); break;
      case K.TRAIL: this.trail(r); break;
      case K.RING: this.ring(r); break;
      case K.FLARE: this.flare(r); break;
      case K.CONE: this.cone(r); break;
      case K.SHEET: this.sheet(r); break;
      case K.MOTOR: this.motor(r); break;
      case K.NAV: this.nav(r); break;
      default: this.seat(r);
    }
  }

  private jet(s: Sprite, T: number): void {
    const { VW, VH } = this.S, m = s.m, q = this.proj, x = m[0] * s.w * 0.5 + m[2] * s.h * 0.5 + m[4], y = m[1] * s.w * 0.5 + m[3] * s.h * 0.5 + m[5];
    q.sx = clamp(x, 0, VW - 1); q.sy = clamp(y, 0, VH - 1); q.z = s.z;
    const X = ((q.sx - q.cx) * q.z) / q.foc, Y = ((q.cy - q.sy) * q.z) / q.foc, b = q.b;
    q.hd = Math.hypot(b[6] * q.z + b[0] * X + b[3] * Y, b[8] * q.z + b[2] * X + b[5] * Y);
    const a = (s.tag === 0 || q.z < 60 ? 1 : this.occ(14)) * T;
    if (a < 0.02) return;
    this.mode("source-over"); if (this.ink) { this.ink.picture(s.art as Pix, m, a, this.S.dim > 0.02 ? 1 - Math.min(1, this.S.dim) * smooth(0.34, 1.16, Math.hypot((x / VW) * 2 - 1, (y / VH) * 2 - 1)) : 1); return; }
    const c = this.cv!; c.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); c.globalAlpha = a; c.drawImage(s.art as CanvasImageSource, 0, 0);
  }

  /** Screen place, size, opacity, look and tint of particle `i`, written to record `n`. False when there is nothing to draw. */
  private gauge(i: number, n: number): boolean {
    const S = this.S, q = this.proj, d = S.sim.fx.p, o = i * PS, type = d[o + F.TYPE], t = 1 - d[o + F.LIFE] / d[o + F.MAX], g = 1 - (1 - t) * (1 - t), w = this.rec, e = n * RC;
    if (!q.pt(d[o], d[o + 1], d[o + 2])) return false;
    const size = d[o + F.S0] + (d[o + F.S1] - d[o + F.S0]) * g, r = (size * q.foc) / q.z;
    if (r < 0.4 || !q.on(r)) return false;
    let a = this.occ(size) * d[o + F.A];
    if (a < 0.01) return false;
    // fade what is about to fill the lens
    if (q.z < size * 1.6) a *= clamp(q.z / (size * 1.6), 0, 1);
    const sd = d[o + F.SEED]; w[e] = q.sx; w[e + 1] = q.sy; w[e + 2] = r;
    if (type === PT.GLOW) { a *= (1 - t) ** 1.3; w[e + 4] = 0; for (let k = 0; k < 3; k++) w[e + 5 + k] = d[o + F.R + k] * 255; }
    else if (type === PT.FIRE) {
      a *= smooth(1, 0.5, t) * 0.92; w[e + 4] = t < 0.42 ? 1 : 2;
      const u = clamp(t * 12 - 0.5, 0, 10.99), m = this.ink ? u | 0 : Math.round(u), f = this.ink ? u - m : 0, A = this.ramp[m], B = this.ramp[Math.min(11, m + 1)]; for (let k = 0; k < 3; k++) w[e + 5 + k] = A[k] + (B[k] - A[k]) * f;
    } else {
      const hot = type === PT.SMOKE && d[o + F.R] < 0.1 && t < 0.16 ? (0.16 - t) * 9 : 0, l = this.lit(d[o + F.R], d[o + F.G], d[o + F.B], q.hd, type === PT.SMOKE ? 0.86 + sd * 0.25 : 1.15);
      w[e + 4] = 3; w[e + 5] = Math.min(255, l[0] + hot * 120); w[e + 6] = Math.min(255, l[1] + hot * 52); w[e + 7] = Math.min(255, l[2] + hot * 14);
      a *= Math.min(1, t * 14 + 0.25) * (1 - t) ** (type === PT.SPRAY ? 0.8 : 1.25);
    }
    w[e + 3] = Math.min(1, a);
    // the sheets are lit from the upper left: turn them towards the sun, and mix both ways when it stands ahead or behind
    w[e + 8] = ((sd * 8) | 0) + (Math.abs(this.side) > 0.3 ? (this.side > 0 ? 8 : 0) : ((sd * 16) & 1) * 8);
    return a >= 0.006;
  }
  private show(n: number): void {
    const w = this.rec, e = n * RC, x = w[e], y = w[e + 1], r = w[e + 2], a = w[e + 3], how = w[e + 4], col = this.pc; for (let k = 0; k < 3; k++) col[k] = w[e + 5 + k];
    if (how === 0) { this.mode("lighter"); this.spot(this.glow, x, y, r * 1.5, a, col[0], col[1], col[2]); return; }
    this.mode(how === 1 ? "lighter" : "source-over"); this.billow(how === 3 ? this.smoke : this.fire, col, w[e + 8] & 7, x, y, r, a, w[e + 8] > 7);
    if (this.behind) for (const l of this.late) { const u = (l.x - x) / r, v = (l.y - y) / r, c = 1 - u * u - v * v; if (c > 0) l.T *= 1 - Math.min(0.85, a * c); }
  }
  private particle(i: number): void {
    if (!this.gauge(i, 0)) return; const r = this.rec[2];
    if (r > 26) { if (this.area > this.S.budget && (i & 3) !== 0) return; this.area += r * r * 4; } // shed big sprites once the fill budget is spent
    this.show(0);
  }
  private rec = new Float32Array(MAXI * RC); private veilT = new Float32Array(GX * GY);
  /**
   * Walks the sorted particles from the lens outwards and keeps those that can be seen: behind a few layers of thick
   * smoke nothing shows, and drawing it anyway is what makes explosions expensive. `scale` is the picture's inner resolution.
   */
  private cull(scale: number): void {
    const { VW, VH } = this.S, T = this.veilT.fill(1), w = this.rec, cx = VW / GX, cy = VH / GY; let area = 0; const most = this.S.budget;
    for (let b = 0; b < BK; b++) for (let i = this.head[b]; i >= 0; i = this.next[i]) {
      if (this.kind[i] !== K.PART) continue; const e = i * RC; if (!this.gauge(this.ref[i], i)) { this.kind[i] = K.NONE; continue; }
      const x = w[e], y = w[e + 1], r = w[e + 2]; if (r < 9) continue;
      const x0 = Math.max(0, ((x - r) / cx) | 0), x1 = Math.min(GX - 1, ((x + r) / cx) | 0), y0 = Math.max(0, ((y - r) / cy) | 0), y1 = Math.min(GY - 1, ((y + r) / cy) | 0), solid = w[e + 4] >= 2 ? w[e + 3] : 0; let see = 0;
      for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) {
        const k = v * GX + u, t = T[k]; if (t > see) see = t;
        if (solid > 0.05) { const dx = Math.max(Math.abs((u + 0.5) * cx - x) + cx * 0.5, 0) / r, dy = Math.max(Math.abs((v + 0.5) * cy - y) + cy * 0.5, 0) / r, c = 1 - (dx * dx + dy * dy) * 1.5; if (c > 0) T[k] = t * (1 - solid * Math.min(0.9, c * 1.6)); }
      }
      const px = Math.max(0, Math.min(VW, x + r) - Math.max(0, x - r)) * Math.max(0, Math.min(VH, y + r) - Math.max(0, y - r)) * scale * scale;
      if (see * w[e + 3] < 0.028 || (area > most && r > 26)) this.kind[i] = K.NONE; else area += px;
    }
  }
  private pc = [255, 255, 255];

  private basis(i: number): void { const q = this.S.sim.rq, v = this.v; qrot(q, i * 4, 1, 0, 0, v, 0); qrot(q, i * 4, 0, 1, 0, v, 3); qrot(q, i * 4, 0, 0, -1, v, 6); }

  private plume(i: number): void {
    const { sim, p, time } = this.S, q = this.proj, v = this.v, a = i * 3, ab = sim.ab[i], fl = 0.93 + 0.07 * Math.sin(time * 71 + i) + 0.05 * Math.sin(time * 117);
    this.basis(i); const jet = JETS[sim.kits[i].jet], [nx, ny, nz] = jet.noz, b = BURNERS[sim.kits[i].burner], h = b.halo, flame = this.art.flame(sim.kits[i].burner), wide = nx < 0.7 ? 0.46 : 0.6;
    const L = (5 + 4.4 * ab) * fl, back = smooth(-0.25, 0.45, v[6] * q.b[6] + v[7] * q.b[7] + v[8] * q.b[8]), night = 0.72 + 0.28 * p[P.NI];
    this.mode("lighter");
    for (let s = -1; s <= 1; s += 2) {
      const x = sim.rpos[a] + v[0] * nx * s + v[3] * ny - v[6] * nz, y = sim.rpos[a + 1] + v[1] * nx * s + v[4] * ny - v[7] * nz, z = sim.rpos[a + 2] + v[2] * nx * s + v[5] * ny - v[8] * nz;
      if (!q.pt(x, y, z)) continue;
      const o = this.occ(6); if (o < 0.03) continue;
      const x0 = q.sx, y0 = q.sy, R = (wide * q.foc) / q.z;
      if (!q.pt(x - v[6] * L, y - v[7] * L, z - v[8] * L)) continue;
      const dx = q.sx - x0, dy = q.sy - y0, l = Math.hypot(dx, dy);
      if (l > 1.2) {
        const w = (R * 2.3) / 64, nx = (-dy / l) * w, ny = (dx / l) * w;
        this.stamp(flame, null, dx / 256, dy / 256, nx, ny, x0 - nx * 32, y0 - ny * 32, Math.min(1, ab * night * o));
      }
      this.spot(this.glow, x0 + dx * 0.1, y0 + dy * 0.1, R * 2.1, ab * o * back * 0.95, h[0], h[1], h[2]);
      this.spot(this.glow, x0 + dx * 0.25, y0 + dy * 0.25, Math.max(3, R * (5 + 6 * p[P.NI])), ab * o * (0.16 + 0.3 * p[P.NI]), b.rim[0] * 255, b.rim[1] * 255, b.rim[2] * 255);
    }
  }

  private wt = [0, 0, 0];
  private trail(id: number): void {
    const { sim } = this.S, q = this.proj, T = sim.fx.trails, h = sim.fx.trailHead[id], j = id >> 1, b = id * TL * 4, v = this.v;
    if (T[b + h * 4 + 3] < 0.02 && T[b + ((h + TL - 14) % TL) * 4 + 3] < 0.02) return;
    const w = this.wt; sim.tip(j, w); qrot(sim.rq, j * 4, id & 1 ? w[0] : -w[0], w[1], w[2], v, 9);
    if (!q.pt(sim.rpos[j * 3] + v[9], sim.rpos[j * 3 + 1] + v[10], sim.rpos[j * 3 + 2] + v[11])) return;
    const o = this.occ(4); if (o < 0.04) return;
    // soft textured segments: they stay smooth however close the camera flies past
    this.mode("source-over"); const dp = this.S.dpr; let px = q.sx, py = q.sy, pz = q.z;
    for (let k = 0; k < TL - 3; k += 3) {
      const r = b + ((h - k - 2 + TL * 2) % TL) * 4, s = T[r + 3]; if ((T[r] === 0 && T[r + 2] === 0) || !q.pt(T[r], T[r + 1], T[r + 2])) break;
      const x = q.sx, y = q.sy, z = q.z, near = Math.min(z, pz), al = s * o * 0.6 * (1 - k / TL) ** 1.4 * smooth(7, 26, near), dx = x - px, dy = y - py, l = Math.hypot(dx, dy);
      if (al > 0.01 && l > 0.5 && l < 4000) {
        const w = clamp(((0.24 + k * 0.05) * q.foc) / near, 2.4 * dp, 46 * dp), nx = (-dy / l) * (w / 32), ny = (dx / l) * (w / 32), e = 0.12;
        this.stamp(this.vapour, this.tone, (dx * (1 + e * 2)) / 32, (dy * (1 + e * 2)) / 32, nx, ny, px - dx * e - nx * 16, py - dy * e - ny * 16, al);
      }
      px = x; py = y; pz = z;
    }
  }

  private cone(i: number): void {
    const { sim, time } = this.S, v = this.v, a = i * 3, k = sim.pg[i], col = this.lit(1, 1, 1, 0, 1.15);
    this.basis(i); this.mode("source-over");
    const r = [v[0], v[1], v[2]], u = [v[3], v[4], v[5]], f = [v[6], v[7], v[8]];
    for (let n = 0; n < 5; n++) {
      const z = 2.6 - n * 1.5, R = (2.5 + n * 1.25) * (1 + 0.05 * Math.sin(time * 40 + n));
      for (let e = 0; e < 3; e++) { v[e] = r[e] * R; v[3 + e] = u[e] * R; }
      this.quad(this.disc, sim.rpos[a] + f[0] * z, sim.rpos[a + 1] + f[1] * z, sim.rpos[a + 2] + f[2] * z, k * (0.62 - n * 0.09), col);
    }
  }

  private sheet(i: number): void {
    const { sim, time } = this.S, v = this.v, q = this.proj, a = i * 3, k = sim.vap[i];
    this.basis(i); this.mode("source-over");
    const r = [v[0], v[1], v[2]], u = [v[3], v[4], v[5]], f = [v[6], v[7], v[8]], col = this.lit(1, 1, 1, 0, 1.1);
    for (let s = -1; s <= 1; s += 2) {
      for (let e = 0; e < 3; e++) { v[e] = r[e] * 1.9 + u[e] * 0.3 * s; v[3 + e] = -f[e] * 4.6; }
      const w = 0.75 + 0.25 * Math.sin(time * 33 + s * 2 + i);
      this.quad(this.art.sheet, sim.rpos[a] + r[0] * 2.5 * s + u[0] * 0.7 - f[0], sim.rpos[a + 1] + r[1] * 2.5 * s + u[1] * 0.7 - f[1], sim.rpos[a + 2] + r[2] * 2.5 * s + u[2] * 0.7 - f[2], k * 0.62 * w);
      for (let n = 0; n < 3; n++) {
        const z = 1.4 - n * 2.4, x = (1.5 + n * 0.55) * s;
        if (!q.pt(sim.rpos[a] + r[0] * x + u[0] * 0.9 + f[0] * z, sim.rpos[a + 1] + r[1] * x + u[1] * 0.9 + f[1] * z, sim.rpos[a + 2] + r[2] * x + u[2] * 0.9 + f[2] * z)) continue;
        const R = ((1.25 + n * 0.45) * q.foc) / q.z, e = (n * 3 + (s > 0 ? 1 : 0) + ((time * 22) | 0)) & 7;
        this.billow(this.smoke, col, e, q.sx, q.sy, R, k * 0.3 * w, false);
      }
    }
  }

  private flare(i: number): void {
    const f = this.S.sim.flr, o = i * FS, q = this.proj;
    if (!q.pt(f[o], f[o + 1], f[o + 2])) return;
    const a = this.occ(3) * Math.min(1, f[o + 6] * 1.4); if (a < 0.02) return;
    const w = 0.88 + 0.12 * Math.sin(this.S.time * 60 + i * 2), R = Math.max(3.5, (1.5 * q.foc) / q.z) * w;
    this.mode("lighter");
    this.spot(this.glow, q.sx, q.sy, R * 6, a * 0.42, 255, 196, 120);
    this.spot(this.glow, q.sx, q.sy, R * 2.4, a, 255, 244, 224);
    this.spot(this.art.glint, q.sx, q.sy, R * 6.5, a * 0.55);
  }

  private motor(i: number): void {
    const m = this.S.sim.mis, o = i * MS, q = this.proj, age = m[o + MF.AGE];
    if (age < 0.1 || age > 3.1) return;
    const vx = m[o + 3], vy = m[o + 4], vz = m[o + 5], l = 1 / Math.max(1, Math.hypot(vx, vy, vz)), x = m[o] - vx * l * 1.6, y = m[o + 1] - vy * l * 1.6, z = m[o + 2] - vz * l * 1.6;
    if (!q.pt(x, y, z)) return;
    const a = this.occ(3); if (a < 0.02) return;
    const x0 = q.sx, y0 = q.sy, R = Math.max(1.6, (0.34 * q.foc) / q.z);
    this.mode("lighter");
    if (q.pt(x - vx * l * 6, y - vy * l * 6, z - vz * l * 6)) {
      const dx = q.sx - x0, dy = q.sy - y0, L = Math.hypot(dx, dy);
      if (L > 1.5) { const w = (R * 2.4) / 64, nx = (-dy / L) * w, ny = (dx / L) * w; this.stamp(this.art.flame(1), null, dx / 256, dy / 256, nx, ny, x0 - nx * 32, y0 - ny * 32, a); }
    }
    this.spot(this.glow, x0, y0, R * 4, a, 255, 226, 180); this.spot(this.glow, x0, y0, R * 12, a * 0.3, 255, 150, 70);
  }

  private nav(i: number): void {
    const { sim, p, time } = this.S, v = this.v, q = this.proj, a = i * 3, k = p[P.NI];
    this.mode("lighter");
    const w = this.wt; sim.tip(i, w); const L = [-w[0], w[1], w[2] - 0.4, 255, 40, 30, w[0], w[1], w[2] - 0.4, 40, 255, 110, 0, 1.0, JETS[sim.kits[i].jet].noz[2] - 1, 255, 255, 255];
    for (let n = 0; n < 18; n += 6) {
      if (n === 12 && (time * 1.05 + i * 0.37) % 1 > 0.07) continue;
      qrot(sim.rq, i * 4, L[n], L[n + 1], L[n + 2], v, 9);
      if (!q.pt(sim.rpos[a] + v[9], sim.rpos[a + 1] + v[10], sim.rpos[a + 2] + v[11])) continue;
      const o = this.occ(3), R = Math.max(2.4, (0.42 * q.foc) / q.z) * (n === 12 ? 2.4 : 1);
      this.spot(this.glow, q.sx, q.sy, R * 2.4, k * o, L[n + 3], L[n + 4], L[n + 5]);
    }
  }

  private ring(i: number): void {
    const r = this.S.sim.fx.rings, o = i * RS, q = this.proj, k = r[o + 8] / r[o + 9], v = this.v;
    if (r[o + 10] === 0) {
      if (!q.pt(r[o], r[o + 1], r[o + 2])) return;
      const R = (r[o + 6] * q.foc) / q.z; if (R > this.S.VW * 1.6) return;
      this.mode("lighter"); this.spot(this.art.shell, q.sx, q.sy, R, r[o + 11] * k * this.occ(30) * 0.7);
      return;
    }
    if (!q.pt(r[o], r[o + 1], r[o + 2])) return;
    const a = this.occ(40), c = this.S.sim.dustC, R = r[o + 6];
    v[0] = R; v[1] = 0; v[2] = 0; v[3] = 0; v[4] = 0; v[5] = R; this.mode("source-over");
    this.quad(this.disc, r[o], r[o + 1], r[o + 2], r[o + 11] * k * a, this.lit(c[0], c[1], c[2], q.hd, 1.2));
  }

  /** Ejection seat, then a small canopy once it has slowed. */
  private seat(i: number): void {
    const d = this.S.sim.deb, o = i * DS, q = this.proj, c = this.c, age = d[o + 17] - d[o + 14];
    if (!q.pt(d[o], d[o + 1], d[o + 2])) return;
    const s = q.foc / q.z, a = this.occ(4), x = q.sx, y = q.sy;
    if (a < 0.05 || s < 0.25) return;
    this.mode("source-over"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a;
    c.fillStyle = "#23262a"; c.beginPath(); c.ellipse(x, y, Math.max(0.9, 0.42 * s), Math.max(1.3, 0.85 * s), 0, 0, 7); c.fill();
    if (age > 1.5) {
      const w = Math.max(3, 3.6 * s * Math.min(1, (age - 1.5) * 2.2)), h = 6.4 * s, l = this.lit(0.86, 0.5, 0.2, q.hd, 1.2);
      c.strokeStyle = "rgba(30,32,36,.7)"; c.lineWidth = Math.max(0.6, 0.05 * s); c.beginPath(); for (let k = -1; k <= 1; k++) { c.moveTo(x, y); c.lineTo(x + k * w * 0.92, y - h); } c.stroke();
      c.fillStyle = `rgb(${l[0]},${l[1]},${l[2]})`; c.beginPath(); c.ellipse(x, y - h, w, w * 0.62, 0, Math.PI, 0); c.quadraticCurveTo(x, y - h + w * 0.22, x - w, y - h); c.fill();
    }
  }

  // ── decals: everything lying on the ground, the sea or a cloud top ─────────
  private decals(): void {
    const { sim, p, env, time } = this.S, q = this.proj, v = this.v, fx = sim.fx, lx = p[15], ly = p[16], lz = p[17];
    const s = fx.scars;
    for (let i = 0, o = 0; i < MAXS; i++, o += SS) {
      const age = fx.time - s[o + 7]; if (s[o + 9] === 0 || age > 75 || !q.pt(s[o], s[o + 1], s[o + 2]) || q.hd > 4200) continue;
      const vis = this.occ(30) * smooth(75, 50, age); if (vis < 0.02) continue;
      const w = s[o + 6], trench = s[o + 8] === 1, dx = trench ? s[o + 3] : 0, dz = trench ? s[o + 4] : 1, l = trench ? s[o + 5] / 2 : w, x = s[o], z = s[o + 2], g = s[o + 1];
      v[0] = -dz * w; v[2] = dx * w; v[1] = sim.ground(x + v[0], z + v[2]) - g; v[3] = dx * l; v[5] = dz * l; v[4] = sim.ground(x + v[3], z + v[5]) - g;
      this.mode("source-over"); this.quad(trench ? this.art.trench : this.art.crater, x, g + 0.4, z, vis * 0.9);
      const e = Math.exp(-age / 8); if (e > 0.03) { this.mode("lighter"); this.quad(this.art.ember, x, g + 0.5, z, vis * e * (0.85 + 0.15 * Math.sin(time * 9 + i))); }
    }
    this.mode("source-over");
    for (let i = 0, o = 0; i < MAXR; i++, o += RS) {
      const r = fx.rings; if (r[o + 8] <= 0 || r[o + 10] !== 1 || !q.pt(r[o], r[o + 1], r[o + 2])) continue;
      v[0] = r[o + 6]; v[1] = 0; v[2] = 0; v[3] = 0; v[4] = 0; v[5] = r[o + 6];
      this.quad(this.art.foam, r[o], 0.3, r[o + 2], r[o + 11] * (r[o + 8] / r[o + 9]) * this.occ(40) * 0.85);
    }
    const lum = p[18] * 0.3 + p[19] * 0.6 + p[20] * 0.1, am = p[21] * 0.3 + p[22] * 0.6 + p[23] * 0.1, k0 = (0.72 * lum) / (lum + am * 1.6 + 1e-4) * (1 - p[P.OC] * 0.85);
    for (let i = 0; i < MJ; i++) {
      const st = sim.st[i]; if (st === ST.OFF || st === ST.DEAD || sim.near(i) > 3500) continue;
      const a = i * 3, x = sim.rpos[a], y = sim.rpos[a + 1], z = sim.rpos[a + 2];
      this.basis(i);
      const f = [v[6], v[7], v[8]], r = [v[0], v[1], v[2]];
      const agl0 = y - sim.ground(x, z);
      if (agl0 < 46 && sim.tas[i] > 70 && sim.h(x, z) < 0) {
        const l = 1 / Math.max(0.2, Math.hypot(f[0], f[2])), fx2 = f[0] * l, fz2 = f[2] * l, k = smooth(46, 8, agl0);
        v[0] = -fz2 * 34; v[1] = 0; v[2] = fx2 * 34; v[3] = -fx2 * 62; v[4] = 0; v[5] = -fz2 * 62;
        this.quad(this.art.wake, x - fx2 * 60, 0.3, z - fz2 * 60, k * 0.55);
      }
      if (ly < 0.075 || k0 < 0.03) continue;
      const drop = (gy: number, gx: number, gz: number, al: number, flat: boolean) => {
        const h = y - gy, w = 12 + h * 0.012;
        for (let n = 0; n < 2; n++) { const e = n ? f : r, m = n ? -w : w, ax = (e[0] - (lx * e[1]) / ly) * m, az = (e[2] - (lz * e[1]) / ly) * m; v[n * 3] = ax; v[n * 3 + 2] = az; v[n * 3 + 1] = flat ? 0 : sim.ground(gx + ax, gz + az) - gy; }
        this.quad(this.art.shadow(sim.kits[i].jet, h >= 190), gx, gy + 0.3, gz, al);
      };
      let t = 0; for (let n = 0; n < 5; n++) t = (y - sim.ground(x - lx * t, z - lz * t)) / ly;
      const gx = x - lx * t, gz = z - lz * t, gy = sim.ground(gx, gz), h = y - gy;
      if (h < 1500 && q.pt(gx, gy + 1, gz)) drop(gy, gx, gz, k0 * smooth(1500, 60, h) * this.occ(12), false);
      const top = env.w.base + (env.w.top - env.w.base) * 0.55;
      if (y > top + 30 && y - top < 1400) { const tt = (y - top) / ly, cx = x - lx * tt, cz = z - lz * tt, dn = sim.cloudAt(cx, top, cz); if (dn > 0.35 && q.pt(cx, top, cz)) drop(top, cx, cz, k0 * 0.55 * dn * smooth(1400, 100, y - top), true); }
    }
  }

  // ── line work: tracers and sparks, batched into a handful of strokes ───────
  private streaks(): void {
    const { sim } = this.S, q = this.proj, c = this.c, b = sim.bul, v = sim.vel, d = sim.fx.p;
    c.setTransform(1, 0, 0, 1, 0, 0); this.mode("lighter"); c.lineCap = "round";
    for (let far = 0; far < 2; far++) {
      c.beginPath();
      let any = false, w = 0;
      for (let i = 0, o = 0; i < NB; i++, o += BS) {
        if (b[o + 6] <= 0 || !q.pt(b[o], b[o + 1], b[o + 2]) || q.z < 7 || (q.z > 380 ? 1 : 0) !== far || !q.on(60)) continue;
        if (this.occ(4) < 0.3) continue;
        const x = q.sx, y = q.sy, z = q.z;
        if (!q.pt(b[o] - (b[o + 3] - v[0]) * 0.011, b[o + 1] - (b[o + 4] - v[1]) * 0.011, b[o + 2] - (b[o + 5] - v[2]) * 0.011) || q.z < 5) continue;
        c.moveTo(x, y); c.lineTo(q.sx, q.sy); any = true; w = Math.max(w, Math.min(5, (0.09 * q.foc) / z));
      }
      if (!any) continue;
      c.globalAlpha = 0.34; c.strokeStyle = "#ff9d3a"; c.lineWidth = Math.max(3, w * 3.2); c.stroke();
      c.globalAlpha = 0.95; c.strokeStyle = "#ffe9bd"; c.lineWidth = Math.max(1.2, w); c.stroke();
    }
    for (let g = 0; g < 3; g++) {
      c.beginPath();
      let any = false;
      for (let i = 0, o = 0; i < MAXP; i++, o += PS) {
        if (d[o + F.LIFE] <= 0 || d[o + F.TYPE] !== PT.SPARK) continue;
        const t = 1 - d[o + F.LIFE] / d[o + F.MAX]; if (((t * 3) | 0) !== g || !q.pt(d[o], d[o + 1], d[o + 2]) || q.z < 2 || q.z > 3500 || !q.on(20)) continue;
        const x = q.sx, y = q.sy;
        if (!q.pt(d[o] - (d[o + 3] - v[0] * 0.5) * 0.02, d[o + 1] - d[o + 4] * 0.02, d[o + 2] - (d[o + 5] - v[2] * 0.5) * 0.02)) continue;
        const l = Math.hypot(q.sx - x, q.sy - y), k = l > 70 ? 70 / l : 1;
        c.moveTo(x, y); c.lineTo(x + (q.sx - x) * k, y + (q.sy - y) * k); any = true;
      }
      if (any) { c.globalAlpha = 0.95 - g * 0.25; c.strokeStyle = g === 0 ? "#fff0c4" : g === 1 ? "#ffb44a" : "#ff6a22"; c.lineWidth = 1.7 - g * 0.3; c.stroke(); }
    }
  }

  private bolt(b: Bolt): void {
    const q = this.proj, c = this.c, a = b.amp;
    if (a < 0.02) return;
    this.mode("lighter"); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = "round"; c.lineJoin = "round";
    for (let pass = 0; pass < 3; pass++) {
      c.beginPath();
      for (let i = 0, o = 0; i < b.n; i++, o += 7) {
        const s = b.seg; if (pass === 0 && s[o + 6] < 0.9) continue;
        if (!q.pt(s[o], s[o + 1], s[o + 2])) continue;
        const x = q.sx, y = q.sy; if (!q.pt(s[o + 3], s[o + 4], s[o + 5])) continue;
        c.moveTo(x, y); c.lineTo(q.sx, q.sy);
      }
      const d = q.dprScale(this.S.dpr);
      c.strokeStyle = pass === 2 ? "#ffffff" : "#9fb4ff"; c.globalAlpha = Math.min(1, a * (pass === 0 ? 0.16 : pass === 1 ? 0.3 : 0.95)); c.lineWidth = (pass === 0 ? 15 : pass === 1 ? 5 : 1.6) * d; c.stroke();
    }
  }

  // ── rain, snow, ash, and beads on the canopy ───────────────────────────────
  private precipitation(): void {
    const S = this.S, { env, sim, time, p } = S, w = env.w, cold = clamp((sim.pos[1] - 3200) / 1800, 0, 1), ash = env.biome[6] * smooth(2600, 700, sim.pos[1]) * (1 - w.rain);
    const inside = sim.pos[1] < w.top ? 1 : 0;
    if (w.rain > 0.05 && cold < 1) this.fall(w.rain * inside * (1 - cold), 26, -11, 0.0095, 0.95, 1.25, 0.5);
    if (w.snow + w.rain * cold > 0.05) this.fall((w.snow + w.rain * cold) * inside, 26, -1.8, 0.0045, 1, 2.6, 0.62);
    if (ash > 0.12) this.fall(ash * 0.35, 28, 1.4, 0.004, 0.16, 2.2, 0.55);
    if (S.cockpit > 0.6 && w.rain * inside > 0.1) this.canopy(w.rain * inside * S.cockpit);
    void time; void p;
  }
  private fall(k: number, B: number, vy: number, ex: number, al: number, width: number, a: number): void {
    const S = this.S, { sim, env, time } = S, q = this.proj, c = this.c, n = Math.min(300, (k * 300 * (S.budget > 9e5 ? 1 : 0.75)) | 0), d = this.drops, wx = env.w.wind * 0.6, wz = env.w.wind * 0.3;
    const rx = wx - sim.vel[0], ry = vy - sim.vel[1], rz = wz - sim.vel[2], cx = q.c, h = B / 2, fr = (x: number) => x - Math.floor(x), l = this.lit(al, al, al * 1.03, 0, 1.25);
    this.mode("source-over"); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = "round"; c.strokeStyle = `rgb(${l[0]},${l[1]},${l[2]})`;
    for (let g = 0; g < 2; g++) {
      c.beginPath();
      for (let i = g; i < n; i += 2) {
        const o = i * 3, s = 1 + (i % 5) * 0.12, x = fr(d[o] + (wx * time * s - cx[0]) / B) * B - h, y = fr(d[o + 1] + (vy * time * s - cx[1]) / B) * B - h, z = fr(d[o + 2] + (wz * time * s - cx[2]) / B) * B - h;
        if (!q.rel(x, y, z) || q.z < (g ? 9 : 2.2) || (!g && q.z > 9) || !q.on(10)) continue;
        const X = q.sx, Y = q.sy;
        if (!q.rel(x - rx * ex, y - ry * ex, z - rz * ex) || q.z < 1.6) continue;
        c.moveTo(X, Y); c.lineTo(q.sx, q.sy);
      }
      c.globalAlpha = a * (g ? 0.55 : 0.8); c.lineWidth = width * S.dpr * (g ? 0.8 : 1.35); c.stroke();
    }
  }
  /** Beads refract a small inverted copy of the view and stream back with airspeed. */
  private canopy(k: number): void {
    const S = this.S, c = this.cv, ink = this.ink, b = this.beads, { VW, VH, world, sim, dt } = S, sp = 0.05 + sim.ias[0] * 0.0011, n = (44 * Math.min(1, k * 1.2)) | 0, ww = ink ? MINI.w : world.width, wh = ink ? MINI.h : world.height, sc = ww / VW;
    this.mode("source-over"); c?.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < n; i++) {
      const o = i * 4, r = (2.6 + b[o + 2] * 7.5) * S.dpr, run = sp * (0.35 + b[o + 2]) * dt;
      b[o] += (b[o] - 0.5) * run * 1.5; b[o + 1] -= run * (0.55 + b[o + 1] * 0.5); b[o + 3] += dt;
      if (b[o + 1] < -0.03 || b[o] < -0.03 || b[o] > 1.03) { b[o] = Math.random(); b[o + 1] = 0.35 + Math.random() * 0.65; b[o + 2] = Math.random() ** 2; b[o + 3] = 0; }
      const x = b[o] * VW, y = b[o + 1] * VH, st = 1 + sp * 1.4, a = Math.min(1, b[o + 3] * 4) * Math.min(1, k * 1.4);
      const w = r * 5 * sc, h = r * 5 * sc, X = clamp(x * sc - w / 2, 0, ww - w), Y = clamp(y * sc - h / 2, 0, wh - h), big = r > 4.5 * S.dpr;
      if (ink) { if (big) ink.bead(x, y, r * 0.88, r * st * 0.9, X, Y, w, h, a); const e = this.art.bead, k2 = (r * 2) / e.width; ink.sprite(e, k2, 0, 0, k2 * st, x - r, y - r * st, 255, 255, 255, a * 0.75, false); continue; }
      if (!c) continue; c.globalAlpha = a;
      if (big) {
        c.save(); c.beginPath(); c.ellipse(x, y, r * 0.88, r * st * 0.9, 0, 0, 7); c.clip(); c.translate(x, y); c.scale(-1, -1); c.drawImage(world, X, Y, w, h, -r, -r * st, r * 2, r * 2 * st); c.restore();
      }
      c.globalAlpha = a * 0.75; c.drawImage(this.art.bead, x - r, y - r * st, r * 2, r * 2 * st);
    }
  }

  /** Full-view edge tint: greyout, redout, cold-soak mist. */
  veil(r: number, g: number, b: number, a: number, VW: number, VH: number): void {
    if (a < 0.02) return; const c = this.cv!;
    c.globalAlpha = Math.min(1, a); c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.edge.get(r, g, b), 0, 0, VW, VH); c.globalAlpha = 1;
  }
  private edge = new Tint(this.art.edge);

  /** Daylight swamps a fireball, night does not. */
  static gain(p: Float64Array): number { return 0.05 + 0.085 * Math.min(8, p[P.EX]); }
  /** Strongest four point lights for the renderer's light block, scaled for the current exposure. */
  static lights(p: Float64Array, sim: Sim): void {
    const L = sim.fx.lights, k = Scene.gain(p);
    let n = 0;
    const put = (x: number, y: number, z: number, r: number, g: number, b: number, R: number) => { if (n >= 4) return; const o = P.LI + n++ * 7; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = r * k; p[o + 4] = g * k; p[o + 5] = b * k; p[o + 6] = 1 / (R * R); };
    const order = [-1, -1, -1, -1], score = [0, 0, 0, 0];
    for (let i = 0; i < MAXL; i++) {
      const o = i * LS; if (L[o + 7] <= 0) continue;
      const d = Math.hypot(wrapD(L[o] - p[0]), L[o + 1] - p[1], wrapD(L[o + 2] - p[2])); if (d > 5000) continue;
      const s = ((L[o + 3] * L[o + 7]) / L[o + 8]) * L[o + 6] / (200 + d);
      for (let j = 0; j < 4; j++) if (s > score[j]) { score.splice(j, 0, s); order.splice(j, 0, i); score.length = order.length = 4; break; }
    }
    for (const i of order) if (i >= 0) { const o = i * LS, f = (L[o + 7] / L[o + 8]) ** 1.5; put(L[o], L[o + 1], L[o + 2], L[o + 3] * f, L[o + 4] * f, L[o + 5] * f, L[o + 6]); }
    let fl = -1; for (let i = 0; i < NF; i++) if (sim.flr[i * FS + 6] > 0.5) { fl = i; break; }
    if (fl >= 0) { const o = fl * FS; put(sim.flr[o], sim.flr[o + 1], sim.flr[o + 2], 16, 13, 8, 75); }
    if (sim.ab[0] > 0.2 && sim.st[0] === ST.FLY && sim.agl[0] < 260) { const b = BURNERS[sim.kits[0].burner].glow, e = 7.6 * sim.ab[0]; put(sim.pos[0], sim.pos[1] - 2, sim.pos[2], b[0] * e, b[1] * e, b[2] * e, 42); }
    p[P.NL] = n;
  }
}
export { KIND };
