import re
B="/home/user/sandbox/src/game/"
class F:
    def __init__(s,n): s.n=n; s.t=open(B+n).read()
    def rep(s,a,b,n=1):
        c=s.t.count(a); assert c>=1,("missing",s.n,a[:100]); assert n==0 or c==n,("count",c,s.n,a[:100]); s.t=s.t.replace(a,b); return s
    def save(s): open(B+s.n,"w").write(s.t)
# ── native.ts
f=F("native.ts"); f.rep("lay: Fn; blit: Fn;","lay: Fn; blit: Fn; strokes: Fn; fills: Fn; stamp: Fn; premul: Fn; veil: Fn;"); f.save()
# ── viewer.ts
f=F("viewer.ts")
f.rep('import { clamp, wrapD, wrapPi } from "./math";','import { Ink, SEGS } from "./ink";\nimport { clamp, wrapD, wrapPi } from "./math";')
f.rep('RIMS = 30_000, ART = 7 << 20;','RIMS = 30_000, ART = 7 << 20, TYPE = 6 << 20, PICS = 14 << 20;\n/** Small copy of the view that drops on the canopy refract. */\nexport const MINI = { w: 320, h: 180 };\n/** An aircraft picture kept in our memory, premultiplied; n is the room it takes. */\nexport interface Pix { at: number; w: number; h: number; n: number }')
f.rep('wt: number; cells: number; n: number }; private k = 1;','wt: number; cells: number; n: number; seg: number; mask: number; ext: number; acc: number; type: number; pics: number; mini: number }; private k = 1; private s = 1; private full = 0;\n  /** Draws symbols, lettering and lines into the finished picture. */\n  readonly ink: Ink; private used: Pix[] = [];')
f.rep('cells: b.take(70000 * 12), n: b.take(64) },','cells: b.take(70000 * 12), n: b.take(64), seg: b.take(SEGS * 16), mask: b.take(PX), ext: b.take(4096 * 8), acc: b.take(4096 * 4 + 64), type: b.take(TYPE), pics: b.take(PICS), mini: b.take(MINI.w * MINI.h * 4) },')
f.rep('this.front = s[0]; this.back = s[1]; this.a = a; }','this.front = s[0]; this.back = s[1]; this.a = a; this.ink = new Ink(n, { seg: a.seg, mask: a.mask, ext: a.ext, acc: a.acc, type: a.type, typeEnd: a.type + TYPE }); }')
f.rep('if (this.under) { this.to = { at: level ? this.a.low : this.a.out, w, h }; this.under(); } if (level)','if (this.under) { this.s = k; this.to = { at: level ? this.a.low : this.a.out, w, h }; this.under(); } if (level)')
f.rep('''    if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g of this.glass) { const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full); if''','''    // from here on everything is drawn at full resolution
    this.s = 1; this.to = { at: this.a.out, w: W, h: H }; this.full = full; this.ink.aim(this.a.out, W, H);
    if (!this.img || this.img.width !== W || this.img.height !== full) { this.px = new Uint8ClampedArray(mem.buffer as ArrayBuffer, this.a.out, W * full * 4); this.img = new ImageData(this.px, W, full); }
    return this.img;
  }
  /** Lays the painted cockpit over the world and turns panels to frosted glass. Instruments may still be drawn on top. */
  finish(): ImageData {
    const { ex } = this.n, W = this.to.w, full = this.full; if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g of this.glass) { const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full); if''')
f.rep('''(y1 - y0) >> 1)); }
    if (!this.img || this.img.width !== W || this.img.height !== full) { this.px = new Uint8ClampedArray(mem.buffer as ArrayBuffer, this.a.out, W * full * 4); this.img = new ImageData(this.px, W, full); }
    return this.img;
  }''','''(y1 - y0) >> 1)); }
    return this.img!;
  }
  /** Files an aircraft picture; null when there is no room. */
  keep(d: Uint8Array, w: number, h: number): Pix | null {
    const n = (d.length + 63) & ~63, U = this.used; let at = this.a.pics, i = 0; for (; i < U.length; i++) { if (U[i].at - at >= n) break; at = U[i].at + U[i].n; } if (at + n > this.a.pics + PICS) return null;
    const p = { at, w, h, n }; U.splice(i, 0, p); this.n.u8.set(d, at); return p;
  }
  free(p: Pix): void { const i = this.used.indexOf(p); if (i >= 0) this.used.splice(i, 1); }
  /** Draws a filed picture under the canvas matrix `m`. */
  picture(p: Pix, m: number[], alpha: number): void { const t = this.to; this.n.ex.blit(t.at, t.w, t.h, p.at, p.w, p.w, p.h, this.a.wt, m[0], m[1], m[2], m[3], m[4], m[5], 255, 255, 255, Math.min(256, alpha * 256), 0); }
  /** Refreshes the small copy of the view. */
  mini(): void { const { w: W, h: H, at } = this.to, u = this.n.i32, d = this.a.mini >> 2, s = at >> 2; for (let y = 0; y < MINI.h; y++) for (let x = 0, r = s + ((y * H / MINI.h) | 0) * W; x < MINI.w; x++) u[d + y * MINI.w + x] = u[r + ((x * W / MINI.w) | 0)]; }
  /** A drop at x, y showing the part X Y w h of the small copy upside down. */
  bead(x: number, y: number, rx: number, ry: number, X: number, Y: number, w: number, h: number, alpha: number): void { const t = this.to; w |= 0; h |= 0; if (w < 3 || h < 3) return; this.n.ex.blit(t.at, t.w, t.h, this.a.mini + ((Y | 0) * MINI.w + (X | 0)) * 4, MINI.w, w, h, this.a.wt, (-2 * rx) / w, 0, 0, (-2 * ry) / h, x + rx, y + ry, 255, 255, 255, Math.min(256, alpha * 256), 2); }
  /** Tints the edges of the view, or all of it. */
  veil(r: number, g: number, b: number, a: number, even = false): void { if (a < 0.02) return; const t = this.to; this.n.ex.veil(t.at, t.w, t.h, r | (g << 8) | (b << 16), Math.min(1, a), even ? 1 : 0, this.a.acc); }
  /** Copies finished opaque pixels into the picture. Below the view they stay until they are replaced. */
  paste(d: Uint8ClampedArray, x: number, y: number, w: number, h: number): void { const W = this.to.w, u = this.n.u8; for (let r = 0; r < h; r++) u.set(d.subarray(r * w * 4, (r + 1) * w * 4), this.a.out + ((y + r) * W + x) * 4); }''')
f.rep('W = img.width, H = img.height, k = this.k, t = this.to; if (at < 0) return;','W = img.width, H = img.height, k = this.s, t = this.to; if (at < 0) return;')
f.save()
# ── raster.ts
f=F("raster.ts")
f.rep('  images: ImageData[] = [];','  images: ImageData[] = [];\n  /** The same pictures as bare premultiplied texels, when asked for that way. */\n  texels: ArrayBuffer[] = [];')
f.rep('foc: number, jobs: Float32Array, n: number): number {\n    const { f32, i32, ex } = this.n, c = this.c, w4 = c >> 2, fo = w4 + FO; let cnt = 0; this.images = [];','foc: number, jobs: Float32Array, n: number, bare = false): number {\n    const { f32, i32, ex } = this.n, c = this.c, w4 = c >> 2, fo = w4 + FO; let cnt = 0; this.images = []; this.texels = [];')
f.rep('      const im = new ImageData(w, h); im.data.set(this.n.u8.subarray(this.out, this.out + w * h * 4)); this.images.push(im);','      if (bare) { ex.premul(this.out, w * h); this.texels.push(this.n.u8.slice(this.out, this.out + w * h * 4).buffer as ArrayBuffer); }\n      else { const im = new ImageData(w, h); im.data.set(this.n.u8.subarray(this.out, this.out + w * h * 4)); this.images.push(im); }')
f.save()
# ── worker.ts
f=F("worker.ts")
f.rep('lut: Float32Array | null; ground: number[] | null }\nexport interface JetReply { k: "j"; id: number; rects: Float32Array; n: number; art: (ImageBitmap | ImageData)[]; ms: number }','lut: Float32Array | null; ground: number[] | null; /** Send texels instead of images. */ bare: boolean }\nexport interface JetReply { k: "j"; id: number; rects: Float32Array; n: number; art: (ImageBitmap | ImageData)[]; texels: ArrayBuffer[]; ms: number }')
f.rep('const pump = (): void =>','/** Raised by the page while it works on a frame. Where cores are few we run on the very one it needs, so we step aside. */\nlet gate: Int32Array | null = null;\nconst held = (): boolean => gate !== null && Atomics.load(gate, 0) === 1;\nconst pump = (): void =>')
f.rep('  if (rest > 0) {','  if (held()) Atomics.wait(gate!, 0, 1, 6);\n  if (rest > 0) {')
f.rep('if (strip.step(until))','if (strip.step(until, held))')
f.rep('const meta = sky.step(until);','const meta = sky.step(until, held);')
f.rep('m.jobs, m.n) : 0, rects','m.jobs, m.n, m.bare) : 0, rects')
f.rep('g.postMessage({ k: "j", id: m.id, rects, n, art, ms } satisfies JetReply,','g.postMessage({ k: "j", id: m.id, rects, n, art, texels: [], ms } satisfies JetReply,')
f.rep('  if (typeof createImageBitmap === "function") Promise.all','  if (m.bare) { const texels = ras.texels; g.postMessage({ k: "j", id: m.id, rects, n, art: [], texels, ms } satisfies JetReply, texels); return; }\n  if (typeof createImageBitmap === "function") Promise.all')
f.rep('plain = m.plain === true; const i','plain = m.plain === true; gate = (m.gate as Int32Array | null | undefined) ?? null; const i')
f.save()
# ── cpuCore.ts: slices end early when the page needs the core
f=F("cpuCore.ts")
f.rep('step(until: number): boolean {\n    const j = this.job; if (!j) return false;','step(until: number, held: () => boolean = () => false): boolean {\n    const j = this.job; if (!j) return false;')
f.rep('this.col = e; left = performance.now() < until;','this.col = e; left = performance.now() < until && !held();')
f.rep('step(until: number): SkyMeta | null {','step(until: number, held: () => boolean = () => false): SkyMeta | null {')
f.rep('if (performance.now() >= until) { this.ms','if (performance.now() >= until || held()) { this.ms')
f.save()
# ── painter.ts
f=F("painter.ts")
f.rep('import type { Viewer } from "./viewer";','import type { Pix, Viewer } from "./viewer";')
f.rep('  tag: number; art: CanvasImageSource; w','  tag: number; /** An image for the canvas, or a picture filed with the viewer. */ art: CanvasImageSource | Pix; w')
f.rep('lut: this.lutFor[2] ? this.lut : null, ground };','lut: this.lutFor[2] ? this.lut : null, ground, bare: this.viewer !== null };')
f.rep('''let a: CanvasImageSource | ImageData = m.art[i]; if (!q) continue; this.req.delete(tag);
      if (a instanceof ImageData) { const c = canvas(a.width, a.height); ctx2d(c).putImageData(a, 0, 0); a = c; }
      const old = this.sprites.get(tag); if (old) this.drop(old);''','''let a: CanvasImageSource | ImageData | Pix | null = m.art[i] ?? null; if (!q) continue; this.req.delete(tag);
      const old = this.sprites.get(tag); if (old) { this.drop(old); this.sprites.delete(tag); }
      if (this.viewer) a = this.viewer.keep(new Uint8Array(m.texels[i]), r[o + 1], r[o + 2]);
      else if (a instanceof ImageData) { const c = canvas(a.width, a.height); ctx2d(c).putImageData(a, 0, 0); a = c; }
      if (!a) continue;''')
f.rep('  private drop(s: Sprite): void { if ("close" in s.art)','  private drop(s: Sprite): void { if (this.viewer) this.viewer.free(s.art as Pix); else if ("close" in s.art)')
f.save()
# ── scene.ts
f=F("scene.ts")
f.rep('import type { Painter, Sprite } from "./painter";\nimport type { Viewer } from "./viewer";','import type { Pen } from "./ink";\nimport type { Painter, Sprite } from "./painter";\nimport { MINI, type Pix, type Viewer } from "./viewer";')
f.rep('  /** Set while effects go into the software renderer\'s picture instead of onto the canvas. */\n  private ink: Viewer | null = null; private split = false;','  /** Set while drawing goes into the software renderer\'s picture instead of onto the canvas; and while it is still the part behind the player\'s aircraft. */\n  private ink: Viewer | null = null; private split = false; private behind = false;')
f.rep('  constructor(private c: CanvasRenderingContext2D) {','  /** `c` draws lines and shapes on either path; `cv` is the canvas, where there is one to draw images on. */\n  constructor(private c: Pen, private cv: CanvasRenderingContext2D | null) {')
f.rep('{ this.op = op; if (!this.ink) this.c.globalCompositeOperation = op; } }','{ this.op = op; this.c.globalCompositeOperation = op; } }')
f.rep('''    this.c.setTransform(a, b, c, d, e, f); this.c.globalAlpha = alpha > 1 ? 1 : alpha; this.c.drawImage(img instanceof''','''    const cv = this.cv!; cv.setTransform(a, b, c, d, e, f); cv.globalAlpha = alpha > 1 ? 1 : alpha; cv.drawImage(img instanceof''')
f.rep('    const c = this.c; c.globalAlpha = alpha > 1 ? 1 : alpha; c.setTransform(flip','    const c = this.cv!; c.globalAlpha = alpha > 1 ? 1 : alpha; c.setTransform(flip')
f.rep('a.trench, a.sheet, a.wake]) v.load(t);','a.trench, a.sheet, a.wake, a.bead]) v.load(t);')
f.rep('this.ready(S); this.ink = to; this.split = true; this.late.length = 0;','this.ready(S); this.ink = to; this.split = this.behind = true; this.late.length = 0;')
f.rep('''      else this.item(k, r);
    }
    this.ink = null;
  }

  draw(S: SceneIn): void {
    const c = this.c; if''','''      else this.item(k, r);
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
    const c = this.cv!; if''')
f.rep('    if (this.split) { this.split = false; if (S.bolt) this.bolt(S.bolt); for (const l of this.late) if (l.k === K.JET) this.jet(S.painter.list[l.r], l.T); else this.item(l.k, l.r); }\n    else {\n','    {\n')
f.rep('    const c = this.cv!; if (!this.split) this.ready(S); this.op = "";','    const c = this.cv!; this.ready(S); this.op = "";')
f.rep('''    this.mode("source-over"); this.c.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); this.c.globalAlpha = a;
    this.c.drawImage(s.art, 0, 0);''','''    this.mode("source-over"); if (this.ink) { this.ink.picture(s.art as Pix, m, a); return; }
    const c = this.cv!; c.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); c.globalAlpha = a; c.drawImage(s.art as CanvasImageSource, 0, 0);''')
f.rep('    if (this.ink) for (const l of this.late) {','    if (this.behind) for (const l of this.late) {')
f.rep('''    const S = this.S, c = this.c, b = this.beads, { VW, VH, world, sim, dt } = S, sp = 0.05 + sim.ias[0] * 0.0011, n = (44 * Math.min(1, k * 1.2)) | 0, sc = world.width / VW;
    this.mode("source-over"); c.setTransform(1, 0, 0, 1, 0, 0);''','''    const S = this.S, c = this.cv, ink = this.ink, b = this.beads, { VW, VH, world, sim, dt } = S, sp = 0.05 + sim.ias[0] * 0.0011, n = (44 * Math.min(1, k * 1.2)) | 0, ww = ink ? MINI.w : world.width, wh = ink ? MINI.h : world.height, sc = ww / VW;
    this.mode("source-over"); c?.setTransform(1, 0, 0, 1, 0, 0);''')
f.rep('''      c.globalAlpha = a;
      if (r > 4.5 * S.dpr) {
        const w = r * 5 * sc, h = r * 5 * sc, X = clamp(x * sc - w / 2, 0, world.width - w), Y = clamp(y * sc - h / 2, 0, world.height - h);
        c.save();''','''      const w = r * 5 * sc, h = r * 5 * sc, X = clamp(x * sc - w / 2, 0, ww - w), Y = clamp(y * sc - h / 2, 0, wh - h), big = r > 4.5 * S.dpr;
      if (ink) { if (big) ink.bead(x, y, r * 0.88, r * st * 0.9, X, Y, w, h, a); const e = this.art.bead, k2 = (r * 2) / e.width; ink.sprite(e, k2, 0, 0, k2 * st, x - r, y - r * st, 255, 255, 255, a * 0.75, false); continue; }
      if (!c) continue; c.globalAlpha = a;
      if (big) {
        c.save();''')
f.rep('''    if (a < 0.02) return;
    this.c.globalAlpha = Math.min(1, a); this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.drawImage(this.edge.get(r, g, b), 0, 0, VW, VH); this.c.globalAlpha = 1;''','''    if (a < 0.02) return; const c = this.cv!;
    c.globalAlpha = Math.min(1, a); c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.edge.get(r, g, b), 0, 0, VW, VH); c.globalAlpha = 1;''')
f.save()
# ── hud.ts
f=F("hud.ts")
f.rep('import type { Proj } from "./proj";','import type { Ink, Pen } from "./ink";\nimport type { Proj } from "./proj";')
f.rep('  c: CanvasRenderingContext2D; sim: Sim; proj: Proj;','  /** The canvas, or null when the symbols go into the software renderer\'s picture through `ink`. */\n  cv: CanvasRenderingContext2D | null; ink: Ink | null; sim: Sim; proj: Proj;')
f.rep('  private c!: CanvasRenderingContext2D;\n','  private c!: Pen; private cv: CanvasRenderingContext2D | null = null; private pen: Ink | null = null;\n')
f.rep('  private ink(col: string, w: number): void {\n    const c = this.c;','  private ink(col: string, w: number): void {\n    if (this.pen) { this.pen.duo(col, w, 2.3 * this.u); return; } const c = this.c;')
f.rep('  private txt(s: string, x: number, y: number, col: string): void {\n    const c = this.c, al','  private txt(s: string, x: number, y: number, col: string): void {\n    if (this.pen) { this.pen.word(s, x, y, col, 3.2 * this.u); return; } const c = this.cv!, al')
f.rep('    const c = (this.c = h.c), { VW, VH } = h;','    const c = (this.c = h.ink ?? h.cv!), { VW, VH } = h; this.pen = h.ink; this.cv = h.cv;')
f.rep('if (big && Math.abs(d - hdg) > 4) this.txt(','if (big && Math.abs(d - hdg) > 6.4) this.txt(')
f.save()
# ── panel.ts: instruments one by one, so the software path can refresh a few per frame
f=F("panel.ts")
f.rep('import { MF, MJ, MS, NM, ST, type Sim } from "./sim";','import { MF, MJ, MS, NM, ST, type Sim } from "./sim";\nimport type { Viewer } from "./viewer";')
a=f.t.index('    c.fillStyle = cream; let q = D("ias");'); b=f.t.index('    for (const k of this.d.values()) c.drawImage(this.gloss')
body=f.t[a:b]
f.t=f.t[:a]+'''    void D; for (const k of this.d.keys()) this.dial(c, k, sim, time, tod, slide, cream);
'''+f.t[b:]
f.rep('    const D = (k: string) => this.d.get(k), cream','    const D = 0, cream')
f.rep('''    if (this.lever.x) { const l = this.lever, y = l.y + l.h * (1 - (sim.cAB[0]''','''    this.throttle(c, sim);
    this.annunciators(c, sim, time);
    if ((this.tick = (this.tick + 1) % 3) === 0) this.radar(sim, time);
    c.drawImage(this.rad, this.mfd.x, this.mfd.y);
    c.restore();
  }
  private throttle(c: CanvasRenderingContext2D, sim: Sim): void {
    const { dpr } = this; if (this.lever.x) { const l = this.lever, y = l.y + l.h * (1 - (sim.cAB[0]''')
f.rep('''30 * dpr, 1.6 * dpr); }
    this.annunciators(c, sim, time);
    if ((this.tick = (this.tick + 1) % 3) === 0) this.radar(sim, time);
    c.drawImage(this.rad, this.mfd.x, this.mfd.y);
    c.restore();
  }
''','''30 * dpr, 1.6 * dpr); }
  }
  /** The moving parts of one dial. */
  private dial(c: CanvasRenderingContext2D, k: string, sim: Sim, time: number, tod: number, slide: number, cream: string): void {
    const { r } = this, v = sim.vel, D = (n: string) => (n === k ? this.d.get(n) : undefined);
'''+body+'''  }

  /** How often each part is worth drawing again, ms. A horizon has to be smooth, a clock does not. */
  private static readonly EVERY: Record<string, number> = { adi: 30, hsi: 45, alt: 45, radar: 66, lever: 80, lamps: 100, stat: 160, clock: 500 };
  private due = new Map<string, number>(); private shown = -1; private desk: CanvasRenderingContext2D | null = null;
  /** Refreshes the few parts that are most overdue and copies them into the software renderer's picture, where they stay until next time. */
  live(v: Viewer, sim: Sim, time: number, tod: number, now: number): void {
    const { cv, r, dpr, mfd: m, lever: l } = this, y0 = this.VH - cv.height, cream = this.night > 0.25 ? "#ffd9a8" : "#f3f0e6";
    if (this.shown !== this.stamp || !this.desk) { this.shown = this.stamp; this.due.clear(); const t = canvas(this.VW, cv.height); this.desk = t.getContext("2d", { willReadFrequently: true })!; }
    const c = this.desk, all = [...this.d.keys(), "radar", "lamps", ...(l.x ? ["lever"] : [])];
    for (let n = 0; n < 3; n++) {
      let k = "", most = 1; for (const q of all) { const w = (now - (this.due.get(q) ?? -1e6)) / (Panel.EVERY[q] ?? 60); if (w > most) { most = w; k = q; } } if (!k) return; this.due.set(k, now);
      const q = this.d.get(k), box = q ? [q.x - r * 1.02, q.y - r * 1.02, r * (k === "adi" ? 2.4 : 2.04), r * 2.04] : k === "radar" ? [m.x, m.y, m.s, m.s] : k === "lamps" ? [this.lamps[0] - dpr, this.top + (this.VH - this.top) * 0.075 - dpr, this.lamps[4] - this.lamps[0] + this.lamps[5] + dpr * 2, 17 * dpr] : [l.x - 16 * dpr, l.y - 8 * dpr, 32 * dpr, l.h + 16 * dpr];
      const x = Math.max(0, Math.floor(box[0])), y = Math.max(this.top, Math.floor(box[1])), w = Math.min(this.VW, Math.ceil(box[0] + box[2])) - x, h = Math.min(this.VH, Math.ceil(box[1] + box[3])) - y; if (w < 1 || h < 1) continue;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(cv, x, y - y0, w, h, x, y - y0, w, h); c.save(); c.beginPath(); c.rect(x, y - y0, w, h); c.clip(); c.translate(0, -y0); c.textAlign = "center"; c.textBaseline = "middle"; c.lineCap = "round";
      if (q) { this.dial(c, k, sim, time, tod, 1, cream); c.drawImage(this.gloss, q.x - r, q.y - r); } else if (k === "radar") { this.radar(sim, time); c.drawImage(this.rad, m.x, m.y); } else if (k === "lamps") this.annunciators(c, sim, time); else this.throttle(c, sim);
      c.restore(); v.paste(c.getImageData(x, y - y0, w, h).data, x, y, w, h);
    }
  }
''')
f.save()
