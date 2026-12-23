// A pen that draws into the software renderer's own picture. It speaks the part of
// the 2-D canvas language that instruments and effects use, so the same drawing
// code serves both paths. With a GPU a real context is passed instead.
//
// Why not the canvas itself: without a GPU the browser strokes every path in
// software after our frame is finished, then copies the whole picture again. Drawn
// here, the page hands over exactly one finished picture per frame.
import type { Native } from "./native";

/** What instruments and effects draw with. A canvas context fits it, and so does Ink. */
export type Pen = Pick<CanvasRenderingContext2D, "save" | "restore" | "setTransform" | "beginPath" | "closePath" | "moveTo" | "lineTo" | "arc" | "ellipse" | "rect" | "quadraticCurveTo" | "clip" | "stroke" | "fill" | "fillRect" | "setLineDash" | "globalAlpha" | "globalCompositeOperation" | "strokeStyle" | "fillStyle" | "lineWidth" | "lineCap" | "lineJoin" | "font" | "textAlign" | "textBaseline">;

/** Where the pen finds its memory: segments, distance field, touched rows, scratch row and letters. */
export interface InkRoom { seg: number; mask: number; ext: number; acc: number; type: number; typeEnd: number }
/** Segments one path can hold. */
export const SEGS = 6000;

interface Glyph { at: number; halo: number; w: number; pitch: number; adv: number }
/** Letters by character code. */
interface Face { font: string; edge: number; h: number; pad: number; g: (Glyph | undefined)[]; more: Map<number, Glyph> }
interface Colour { v: number; r: number; g: number; b: number; a: number }
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.[]km\u03b1\u25b2\u25bc";
const DARK = 0x000a0e00;

export class Ink implements Pen {
  globalAlpha = 1; globalCompositeOperation: GlobalCompositeOperation = "source-over"; lineWidth = 1; font = "12px monospace";
  strokeStyle: string | CanvasGradient | CanvasPattern = "#fff"; fillStyle: string | CanvasGradient | CanvasPattern = "#fff";
  lineCap: CanvasLineCap = "round"; lineJoin: CanvasLineJoin = "round"; textAlign: CanvasTextAlign = "left"; textBaseline: CanvasTextBaseline = "middle";
  private p = new Float32Array(SEGS * 4); private n = 0; private x = 0; private y = 0; private x0 = 0; private y0 = 0; private open = false; private starts: number[] = [];
  private dash: number[] = []; private out = 0; private W = 1; private H = 1;
  private colours = new Map<string, Colour>(); private faces = new Map<string, Face>(); private top: number; private cv: HTMLCanvasElement | null = null; private stale = false;

  constructor(private nat: Native, private m: InkRoom) {
    this.top = m.type; nat.u8.fill(255, m.mask, m.ext); for (let y = 0; y < 4096; y++) { nat.i32[(m.ext >> 2) + y * 2] = 1 << 29; nat.i32[(m.ext >> 2) + y * 2 + 1] = -1; }
    // letters drawn before the typeface arrived are drawn again
    if (typeof document !== "undefined" && document.fonts) document.fonts.addEventListener("loadingdone", () => { this.stale = true; });
  }
  /** Points the pen at the first H rows of a picture W pixels wide. */
  aim(out: number, W: number, H: number): void { this.out = out; this.W = W; this.H = H; this.globalAlpha = 1; this.globalCompositeOperation = "source-over"; this.dash.length = 0; this.beginPath(); if (this.stale) { this.stale = false; this.faces.clear(); this.lastFace = null; this.top = this.m.type; } }

  // ── path ───────────────────────────────────────────────────────────────────
  beginPath(): void { this.n = 0; this.open = false; this.starts.length = 0; }
  moveTo(x: number, y: number): void { this.x = this.x0 = x; this.y = this.y0 = y; this.open = true; this.starts.push(this.n); }
  lineTo(x: number, y: number): void { if (!this.open) { this.moveTo(x, y); return; } if (this.n < SEGS) { const o = this.n++ * 4, p = this.p; p[o] = this.x; p[o + 1] = this.y; p[o + 2] = x; p[o + 3] = y; } this.x = x; this.y = y; }
  closePath(): void { if (this.open && (this.x !== this.x0 || this.y !== this.y0)) this.lineTo(this.x0, this.y0); }
  arc(x: number, y: number, r: number, a: number, b: number, ccw = false): void { this.ellipse(x, y, r, r, 0, a, b, ccw); }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a: number, b: number, ccw = false): void {
    const T = 6.283185307; let d = b - a; if (ccw) { d = d <= -T ? -T : -(((a - b) % T) + T) % T; } else d = d >= T ? T : ((d % T) + T) % T;
    const n = Math.min(96, Math.max(3, Math.ceil(Math.abs(d) * Math.sqrt(Math.max(rx, ry, 1)) * 1.25))), c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= n; i++) { const t = a + (d * i) / n, u = Math.cos(t) * rx, v = Math.sin(t) * ry; this.lineTo(x + u * c - v * s, y + u * s + v * c); }
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void { const ax = this.x, ay = this.y; for (let i = 1; i <= 10; i++) { const t = i / 10, k = 1 - t; this.lineTo(ax * k * k + 2 * cx * k * t + x * t * t, ay * k * k + 2 * cy * k * t + y * t * t); } }
  rect(x: number, y: number, w: number, h: number): void { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  setLineDash(d: number[]): void { this.dash = d; }
  save(): void { /* the picture has no state to keep */ }
  restore(): void { /* see save */ }
  setTransform(..._: unknown[]): void { /* always pixels */ }
  clip(..._: unknown[]): void { /* the viewport clips */ }

  private colour(s: string | CanvasGradient | CanvasPattern): Colour {
    const k = String(s), had = this.colours.get(k); if (had) return had;
    let r = 255, g = 255, b = 255, a = 1; const h = /^#([0-9a-f]{3,8})$/i.exec(k), f = /^rgba?\(([^)]+)\)/.exec(k);
    if (h) { const t = h[1].length < 6 ? h[1].replace(/./g, "$&$&") : h[1], v = parseInt(t.slice(0, 6), 16); r = v >> 16; g = (v >> 8) & 255; b = v & 255; }
    else if (f) { const q = f[1].split(/[\s,/]+/).map(Number); r = q[0]; g = q[1]; b = q[2]; a = q[3] ?? 1; }
    const e = (v: number) => Math.max(0, Math.min(255, Math.round(v))), c = { v: e(r) | (e(g) << 8) | (e(b) << 16), r: e(r), g: e(g), b: e(b), a }; if (this.colours.size > 600) this.colours.clear(); this.colours.set(k, c); return c;
  }
  /** Hands the path over, cut into dashes if asked to; returns its segments. */
  private lay(): number {
    const f = this.nat.f32, at = this.m.seg >> 2, p = this.p, D = this.dash; if (!D.length) { for (let i = 0, e = this.n * 4; i < e; i++) f[at + i] = p[i]; return this.n; }
    let n = 0, i = 0, left = D[0], on = true, lx = NaN, ly = NaN;
    for (let k = 0; k < this.n; k++) {
      const o = k * 4, ax = p[o], ay = p[o + 1], dx = p[o + 2] - ax, dy = p[o + 3] - ay, l = Math.hypot(dx, dy); if (ax !== lx || ay !== ly) { i = 0; left = D[0]; on = true; } lx = p[o + 2]; ly = p[o + 3];
      for (let t = 0; t < l && n < SEGS;) { const s = Math.min(left, l - t); if (on) { const q = at + n++ * 4; f[q] = ax + (dx * t) / l; f[q + 1] = ay + (dy * t) / l; f[q + 2] = ax + (dx * (t + s)) / l; f[q + 3] = ay + (dy * (t + s)) / l; } t += s; left -= s; if (left <= 1e-4) { i = (i + 1) % D.length; left = D[i]; on = !on; } }
    }
    return n;
  }
  stroke(..._: unknown[]): void {
    const n = this.lay(); if (!n) return; const c = this.colour(this.strokeStyle), m = this.m;
    this.nat.ex.strokes(this.out, this.W, this.H, m.seg, n, m.mask, m.ext, this.lineWidth / 2, c.v, Math.min(1, this.globalAlpha) * c.a, 0, 0, 0, this.globalCompositeOperation === "lighter" ? 1 : 0);
  }
  /** A line `w` wide in one colour over a darker one that is `more` wider: every symbol stays readable over snow. */
  duo(col: string, w: number, more: number): void {
    const n = this.lay(); if (!n) return; const c = this.colour(col), m = this.m, a = Math.min(1, this.globalAlpha);
    this.nat.ex.strokes(this.out, this.W, this.H, m.seg, n, m.mask, m.ext, w / 2, c.v, a * c.a, (w + more) / 2, DARK, a * 0.5, 0);
  }
  fill(..._: unknown[]): void {
    const c = this.colour(this.fillStyle), m = this.m, p = this.p, f = this.nat.f32, at = m.seg >> 2; let n = this.n; if (!n) return; f.set(p.subarray(0, n * 4), at);
    // every open outline is closed first
    for (let k = 0; k < this.starts.length; k++) { const a = this.starts[k], b = this.starts[k + 1] ?? this.n; if (b <= a || n >= SEGS) continue; const o = a * 4, e = b * 4 - 2; if (p[o] !== p[e] || p[o + 1] !== p[e + 1]) { const q = at + n++ * 4; f[q] = p[e]; f[q + 1] = p[e + 1]; f[q + 2] = p[o]; f[q + 3] = p[o + 1]; } }
    this.nat.ex.fills(this.out, this.W, this.H, m.seg, n, m.acc, c.v, Math.min(1, this.globalAlpha) * c.a, this.globalCompositeOperation === "lighter" ? 1 : 0);
  }
  fillRect(x: number, y: number, w: number, h: number): void { const n = this.n, q = this.p.slice(0, 16), s = this.starts, x0 = this.x, y0 = this.y; this.n = 0; this.starts = []; this.rect(x, y, w, h); this.fill(); this.p.set(q); this.n = n; this.starts = s; this.x = x0; this.y = y0; }

  // ── lettering ──────────────────────────────────────────────────────────────
  /** Draws letters once into our memory: white, and a dark halo of `edge` pixels. */
  private cut(f: Face, s: string): void {
    const cv = (this.cv ??= document.createElement("canvas")); let g = cv.getContext("2d", { willReadFrequently: true })!; g.font = f.font;
    const adv = [...s].map((c) => g.measureText(c).width), w = adv.map((a) => Math.ceil(a) + f.pad * 2), W = w.reduce((a, b) => a + b, 0), H = f.h * 2, bytes = W * H * 4;
    if (this.top + bytes > this.m.typeEnd) { this.faces.clear(); this.top = this.m.type; f.g.length = 0; f.more.clear(); this.faces.set(f.font + f.edge, f); if (bytes > this.m.typeEnd - this.m.type) return; }
    if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); g = cv.getContext("2d", { willReadFrequently: true })!; }
    g.clearRect(0, 0, W, H); g.font = f.font; g.textBaseline = "middle"; g.textAlign = "left"; g.lineJoin = "round"; g.lineWidth = f.edge; g.strokeStyle = "rgba(0,16,12,.62)"; g.fillStyle = "#fff"; const at = this.top; let x = 0;
    [...s].forEach((c, i) => { g.fillText(c, x + f.pad, f.h / 2); g.strokeText(c, x + f.pad, f.h * 1.5); const q = { at: at + x * 4, halo: at + (f.h * W + x) * 4, w: w[i], pitch: W, adv: adv[i] }, k = c.charCodeAt(0); if (k < 128) f.g[k] = q; else f.more.set(k, q); x += w[i]; });
    const d = g.getImageData(0, 0, W, H).data; this.nat.u8.set(d, at); this.nat.ex.premul(at, W * H); this.top = (at + bytes + 63) & ~63;
  }
  private glyph(f: Face, k: number): Glyph | undefined { const q = k < 128 ? f.g[k] : f.more.get(k); if (q || k === 32) return q; this.cut(f, String.fromCharCode(k)); return k < 128 ? f.g[k] : f.more.get(k); }
  /** One line of lettering, centred on y, with a dark edge that keeps it readable over snow. */
  word(s: string, x: number, y: number, col: string, edge: number): void {
    const al = Math.round(Math.min(1, this.globalAlpha) * 256), n = s.length; if (al < 2) return;
    edge = Math.round(edge * 2) / 2; if (this.font !== this.lastFont || edge !== this.lastEdge || !this.lastFace) { this.lastFont = this.font; this.lastEdge = edge; const key = this.font + edge; let f = this.faces.get(key); if (!f) { const px = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 12); f = { font: this.font, edge, h: Math.ceil(px * 1.5) + 4, pad: Math.ceil(edge / 2) + 1, g: [], more: new Map() }; this.faces.set(key, f); this.cut(f, CHARS); } this.lastFace = f; }
    const f = this.lastFace, gap = f.g[48]?.adv ?? 0; let w = 0; for (let i = 0; i < n; i++) w += this.glyph(f, s.charCodeAt(i))?.adv ?? gap;
    const c = this.colour(col), ex = this.nat.ex, Y = Math.round(y - f.h / 2), k = al / 255, r = Math.round(c.r * k), g = Math.round(c.g * k), b = Math.round(c.b * k), X0 = this.textAlign === "center" ? x - w / 2 : this.textAlign === "right" ? x - w : x, { out, W, H } = this; if (X0 > W || X0 + w < 0 || Y > H || Y + f.h < 0) return;
    // every halo first, so none of them darkens the letter beside it
    for (let pass = 0; pass < 2; pass++) { let X = X0; for (let i = 0; i < n; i++) { const q = this.glyph(f, s.charCodeAt(i)); if (q) ex.stamp(out, W, H, pass ? q.at : q.halo, q.pitch, q.w, f.h, Math.round(X) - f.pad, Y, pass ? r : al, pass ? g : al, pass ? b : al, al); X += q?.adv ?? gap; } }
  }
  private lastFont = ""; private lastEdge = -1; private lastFace: Face | null = null;
}
