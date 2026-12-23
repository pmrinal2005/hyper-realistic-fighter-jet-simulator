// Cockpit instrument panel. Bezels, faces and ticks are painted once per resize
// into their own canvas; each frame only moves needles, drums and the radar.
import { canvas, ctx2d, type Cv } from "./art";
import { WORLD } from "./config";
import { PF } from "./hangar";
import { FT, KT, MONO, tintOf } from "./hud";
import { clamp, DEG, wrapD } from "./math";
import { MF, MJ, MS, NM, ST, type Sim } from "./sim";
import type { Viewer } from "./viewer";

interface Dial { k: string; x: number; y: number; r: number }
const A0 = -2.45, A1 = 2.45;

export class Panel {
  /** Top of the instrument area in device pixels. */
  top = 0;
  private d = new Map<string, Dial>();
  private r = 40;
  private mfd = { x: 0, y: 0, s: 100 };
  private lever = { x: 0, y: 0, h: 0 };
  private lamps: number[] = [];
  private gloss = canvas(8);
  private rad = canvas(8);
  private topo: Cv | null = null;
  private night = -1;
  private key = "";
  private VW = 0;
  private VH = 0;
  private dpr = 1;
  private hood = 0;
  private tick = 0;
  private bow: { a: CanvasGradient; b: CanvasGradient } | null = null;

  constructor(readonly cv: Cv) {}

  /** Emerald copy of the chart for the ground-mapping radar. */
  setTopo(src: Uint8ClampedArray): void {
    const c = canvas(512), g = ctx2d(c), im = g.createImageData(512, 512), d = im.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const s = (y * 2 * 1024 + x * 2) * 4, l = (src[s] * 0.3 + src[s + 1] * 0.55 + src[s + 2] * 0.15) / 255, o = (y * 512 + x) * 4, k = Math.pow(l, 1.25); d[o] = 30 * k + 90 * k * k; d[o + 1] = 26 + 225 * k; d[o + 2] = 16 + 110 * k; d[o + 3] = 255; }
    g.putImageData(im, 0, 0); this.topo = c;
  }

  /** Name plate on the coaming: callsign with tail number, and the squadron colour. */
  badge = { text: "", hex: "#22d3ee" };
  /** Bumped whenever the painted part has changed. */
  stamp = 0;
  layout(VW: number, VH: number, vh: number, dpr: number, night: number): void {
    const key = `${VW}x${VH}x${dpr}${this.badge.text}${this.badge.hex}`;
    if (key === this.key && Math.abs(night - this.night) < 0.2) return;
    this.key = key; this.night = night; this.VW = VW; this.VH = VH; this.dpr = dpr; this.top = vh;
    const ph = VH - vh, r = (this.r = Math.min(ph * 0.192, VW * 0.055 + 10 * dpr)), s = Math.min(ph * 0.7, VW * 0.34), cx = VW / 2, step = r * 2.36, y1 = vh + ph * 0.345, y2 = vh + ph * 0.785;
    this.hood = ph * 0.11;
    this.mfd = { x: cx - s / 2, y: vh + ph * 0.23, s };
    const n = Math.max(1, Math.min(3, Math.floor((VW / 2 - s / 2 - r * 0.5) / step)));
    this.d.clear();
    const put = (k: string, col: number, y: number) => { if (Math.abs(col) <= n) this.d.set(k, { k, x: cx + Math.sign(col) * (s / 2 + r * 1.35 + (Math.abs(col) - 1) * step), y, r }); };
    put("adi", -1, y1); put("hsi", -1, y2); put("ias", -2, y1); put("g", -2, y2); put("turn", -3, y1); put("vsi", -3, y2);
    put("alt", 1, y1); put("ralt", 1, y2); put("e0", 2, y1); put("e1", 2, y2); put("clock", 3, y1); put("stat", 3, y2);
    const edge = cx + s / 2 + r * 1.35 + (n - 1) * step + r * 1.35;
    this.lever = { x: VW - edge > 30 * dpr && !matchMedia("(pointer: coarse)").matches ? edge + (VW - edge) * 0.42 : 0, y: vh + ph * 0.24, h: ph * 0.6 };
    const lw = Math.min(s * 0.3, 78 * dpr); this.lamps = [0, 1, 2, 3, 4].map((i) => cx + (i - 2) * (lw + 4 * dpr) - lw / 2); this.lamps.push(lw);
    this.paint(); this.stamp++; this.bow = null;
  }

  private paint(): void {
    const { cv, VW, VH, top, hood, dpr, r, night } = this, ph = VH - top, y0 = top - hood;
    cv.width = VW; cv.height = Math.ceil(ph + hood);
    cv.style.height = `${cv.height / dpr}px`;
    const c = ctx2d(cv);
    c.translate(0, -y0);
    // glareshield and panel face
    c.beginPath(); c.moveTo(0, top + hood * 0.5); c.quadraticCurveTo(VW * 0.2, top - hood * 0.55, VW / 2, top - hood * 0.7); c.quadraticCurveTo(VW * 0.8, top - hood * 0.55, VW, top + hood * 0.5); c.lineTo(VW, VH); c.lineTo(0, VH); c.closePath();
    let g = c.createLinearGradient(0, y0, 0, VH); g.addColorStop(0, "#1d2124"); g.addColorStop(0.1, "#0a0c0d"); g.addColorStop(0.17, "#171a1c"); g.addColorStop(1, "#0c0e10");
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 420; i++) { c.fillStyle = i & 1 ? "rgba(255,255,255,.011)" : "rgba(0,0,0,.05)"; c.fillRect(((i * 7919) % 1000) / 1000 * VW, top + (((i * 104729) % 1000) / 1000) * ph, (0.04 + (i % 7) * 0.02) * VW, dpr * 0.8); }
    g = c.createLinearGradient(0, top, 0, top + ph * 0.24); g.addColorStop(0, "rgba(0,0,0,.72)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, top - hood, VW, ph * 0.24 + hood);
    c.restore();
    c.strokeStyle = "rgba(190,205,215,.2)"; c.lineWidth = dpr; c.beginPath(); c.moveTo(0, top + hood * 0.5); c.quadraticCurveTo(VW * 0.2, top - hood * 0.55, VW / 2, top - hood * 0.7); c.quadraticCurveTo(VW * 0.8, top - hood * 0.55, VW, top + hood * 0.5); c.stroke();

    // engraved plate
    if (this.badge.text) { const w = 118 * dpr, h = 15 * dpr, x = VW / 2 - w / 2, y = top - hood * 0.42; g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#3a4146"); g.addColorStop(1, "#1b1f22"); c.fillStyle = g; this.round(c, x, y, w, h, 2.5 * dpr); c.fill(); c.strokeStyle = "rgba(210,225,232,.28)"; c.lineWidth = dpr * 0.8; c.stroke(); c.fillStyle = this.badge.hex; c.fillRect(x + 4 * dpr, y + 3 * dpr, 3 * dpr, h - 6 * dpr); c.font = `700 ${Math.round(9 * dpr)}px ${MONO}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#dfe8ec"; c.fillText(this.badge.text, x + w / 2 + 3 * dpr, y + h * 0.54); }
    const lit = night > 0.25, tick = lit ? "#ffbe78" : "#e9e6db", dim = lit ? "rgba(255,170,95,.62)" : "rgba(205,208,205,.62)";
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const q of this.d.values()) {
      this.bezel(c, q.x, q.y, r);
      if (lit) { c.shadowColor = "rgba(255,150,60,.75)"; c.shadowBlur = 5 * dpr; }
      if (q.k === "ias") this.scale(c, q, 0, 900, 100, 5, tick, (v) => String(v / 100), "KT x100");
      else if (q.k === "alt") this.ring(c, q, 10, 5, tick, (i) => String(i), "ALT FT");
      else if (q.k === "ralt") this.scale(c, q, 0, 2500, 500, 5, tick, (v) => (v / 1000).toFixed(1), "RADAR k");
      else if (q.k === "vsi") this.scale(c, q, -6, 6, 2, 2, tick, (v) => String(Math.abs(v)), "VS k/MIN");
      else if (q.k === "g") this.scale(c, q, -3, 9, 1, 2, tick, (v) => (v % 3 === 0 ? String(v) : ""), "G");
      else if (q.k === "e0" || q.k === "e1") { this.scale(c, q, 0, 110, 10, 2, tick, (v) => (v % 20 === 0 ? String(v) : ""), q.k === "e0" ? "ENG 1 RPM%" : "ENG 2 RPM%"); this.arc(c, q, 100, 110, 0, 110, "#d23c32"); }
      else if (q.k === "clock") this.ring(c, q, 12, 5, tick, (i) => (i % 3 === 0 ? String(i || 12) : ""), "");
      else if (q.k === "turn") { c.font = `${Math.round(r * 0.17)}px ${MONO}`; c.fillStyle = dim; c.fillText("2 MIN TURN", q.x, q.y + r * 0.66); c.strokeStyle = tick; c.lineWidth = r * 0.045; c.beginPath(); for (const a of [-0.95, 0, 0.95]) { c.moveTo(q.x + Math.sin(a) * r * 0.78, q.y - Math.cos(a) * r * 0.78); c.lineTo(q.x + Math.sin(a) * r * 0.62, q.y - Math.cos(a) * r * 0.62); } c.stroke(); }
      c.shadowBlur = 0;
    }
    // radar display housing and lamp row
    const m = this.mfd, b = 9 * dpr;
    g = c.createLinearGradient(m.x, m.y, m.x + m.s, m.y + m.s); g.addColorStop(0, "#41474b"); g.addColorStop(0.5, "#1a1d1f"); g.addColorStop(1, "#30353a");
    c.fillStyle = g; this.round(c, m.x - b, m.y - b, m.s + b * 2, m.s + b * 2, 7 * dpr); c.fill(); c.fillStyle = "#03110a"; this.round(c, m.x, m.y, m.s, m.s, 3 * dpr); c.fill();
    c.fillStyle = "#0c0e0f"; for (let i = 0; i < 5; i++) { this.round(c, m.x + (m.s * (i + 0.5)) / 5 - 8 * dpr, m.y + m.s + 1.5 * dpr, 16 * dpr, 5.5 * dpr, 2 * dpr); c.fill(); }
    if (this.lever.x) { const l = this.lever, w = 7 * dpr; c.fillStyle = "#050607"; this.round(c, l.x - w / 2, l.y, w, l.h, w / 2); c.fill(); c.strokeStyle = "rgba(200,210,215,.22)"; c.lineWidth = dpr; c.stroke(); c.font = `${Math.round(9 * dpr)}px ${MONO}`; c.fillStyle = dim; c.fillText("AB", l.x, l.y - 9 * dpr); c.fillText("IDLE", l.x, l.y + l.h + 10 * dpr); }

    // reusable glass highlight
    const z = (this.gloss = canvas(Math.ceil(r * 2))), x = ctx2d(z); x.beginPath(); x.arc(r, r, r * 0.86, 0, 7); x.clip();
    g = x.createLinearGradient(0, 0, r * 0.9, r * 1.7); g.addColorStop(0, "rgba(225,240,255,.17)"); g.addColorStop(0.42, "rgba(225,240,255,.045)"); g.addColorStop(0.43, "rgba(225,240,255,0)");
    x.fillStyle = g; x.beginPath(); x.ellipse(r * 0.82, r * 0.5, r * 1.05, r * 0.62, -0.32, 0, 7); x.fill();
    this.rad = canvas(Math.ceil(m.s)); this.bow = null;
  }
  private round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  private bezel(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    let g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, "#5d6469"); g.addColorStop(0.45, "#25292c"); g.addColorStop(1, "#4a5055");
    c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.arc(x + r * 0.03, y + r * 0.06, r * 1.08, 0, 7); c.fill();
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.04, 0, 7); c.fill();
    g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, "#15181a"); g.addColorStop(1, "#6a7176"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.92, 0, 7); c.fill();
    g = c.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r * 0.9); g.addColorStop(0, "#15191b"); g.addColorStop(1, "#050607"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.87, 0, 7); c.fill();
  }
  private ang(v: number, a: number, b: number): number { return A0 + ((clamp(v, a, b) - a) / (b - a)) * (A1 - A0); }
  private scale(c: CanvasRenderingContext2D, q: Dial, a: number, b: number, st: number, sub: number, col: string, f: (v: number) => string, name: string): void {
    const { x, y, r } = q; c.strokeStyle = col; c.fillStyle = col; c.font = `${Math.round(r * 0.21)}px ${MONO}`;
    c.beginPath(); for (let v = a; v <= b + 1e-6; v += st / sub) { const t = this.ang(v, a, b), big = Math.abs(v / st - Math.round(v / st)) < 1e-6, k = big ? 0.7 : 0.77; c.moveTo(x + Math.sin(t) * r * 0.83, y - Math.cos(t) * r * 0.83); c.lineTo(x + Math.sin(t) * r * k, y - Math.cos(t) * r * k); } c.lineWidth = Math.max(1, r * 0.024); c.stroke();
    for (let v = a; v <= b + 1e-6; v += st) { const t = this.ang(v, a, b); c.fillText(f(Math.round(v)), x + Math.sin(t) * r * 0.54, y - Math.cos(t) * r * 0.54); }
    c.font = `${Math.round(r * 0.145)}px ${MONO}`; c.globalAlpha = 0.72; c.fillText(name, x, y + r * 0.74); c.globalAlpha = 1;
  }
  private ring(c: CanvasRenderingContext2D, q: Dial, n: number, sub: number, col: string, f: (i: number) => string, name: string): void {
    const { x, y, r } = q; c.strokeStyle = col; c.fillStyle = col; c.font = `${Math.round(r * 0.22)}px ${MONO}`;
    c.beginPath(); for (let i = 0; i < n * sub; i++) { const t = (i / (n * sub)) * 6.28319, k = i % sub ? 0.78 : 0.71; c.moveTo(x + Math.sin(t) * r * 0.83, y - Math.cos(t) * r * 0.83); c.lineTo(x + Math.sin(t) * r * k, y - Math.cos(t) * r * k); } c.lineWidth = Math.max(1, r * 0.024); c.stroke();
    for (let i = 0; i < n; i++) { const t = (i / n) * 6.28319; c.fillText(f(i), x + Math.sin(t) * r * 0.56, y - Math.cos(t) * r * 0.56); }
    c.font = `${Math.round(r * 0.145)}px ${MONO}`; c.globalAlpha = 0.72; c.fillText(name, x, y + r * 0.34); c.globalAlpha = 1;
  }
  private arc(c: CanvasRenderingContext2D, q: Dial, v0: number, v1: number, a: number, b: number, col: string): void { c.strokeStyle = col; c.lineWidth = q.r * 0.05; c.beginPath(); c.arc(q.x, q.y, q.r * 0.81, this.ang(v0, a, b) - Math.PI / 2, this.ang(v1, a, b) - Math.PI / 2); c.stroke(); }

  private needle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, len: number, w: number, col: string): void {
    const s = Math.sin(a), k = Math.cos(a);
    for (let p = 0; p < 2; p++) { const o = p ? 0 : r * 0.035; c.fillStyle = p ? col : "rgba(0,0,0,.5)"; c.beginPath(); c.moveTo(x + s * r * len + o, y - k * r * len + o); c.lineTo(x + k * r * w - s * r * 0.16 + o, y + s * r * w + k * r * 0.16 + o); c.lineTo(x - k * r * w - s * r * 0.16 + o, y - s * r * w + k * r * 0.16 + o); c.closePath(); c.fill(); }
    c.fillStyle = "#2b3034"; c.beginPath(); c.arc(x, y, r * 0.09, 0, 7); c.fill();
  }

  /** Canopy bow, glass sheen and every moving part. slide 0..1 raises the panel into view. */
  /** Canopy frame across the view. */
  private arch(c: CanvasRenderingContext2D): void {
    const { VW, top, dpr } = this;
    if (!this.bow) { const a = c.createLinearGradient(0, 0, VW, 0), b = c.createLinearGradient(0, 0, VW, 0); for (const [t, k] of [[0, "#0a0c0e"], [0.05, "#2f3539"], [0.12, "#101315"], [0.5, "#23282b"], [0.88, "#101315"], [0.95, "#353b40"], [1, "#0a0c0e"]] as const) a.addColorStop(t, k); b.addColorStop(0, "rgba(255,226,170,.22)"); b.addColorStop(0.2, "rgba(255,240,215,.05)"); b.addColorStop(0.8, "rgba(255,240,215,.05)"); b.addColorStop(1, "rgba(255,226,170,.22)"); this.bow = { a, b }; }
    const bw = Math.max(20 * dpr, VW * 0.026);
    for (let p = 0; p < 2; p++) { c.beginPath(); c.moveTo(-bw * 0.6, top); c.bezierCurveTo(VW * 0.03, top * 0.34, VW * 0.17, -bw * 0.2, VW * 0.3, -bw * 1.1); c.moveTo(VW + bw * 0.6, top); c.bezierCurveTo(VW * 0.97, top * 0.34, VW * 0.83, -bw * 0.2, VW * 0.7, -bw * 1.1); c.strokeStyle = p ? this.bow.b : this.bow.a; c.lineWidth = p ? 1.6 * dpr : bw; c.stroke(); }
  }
  /** Everything that does not move, as one picture of the whole view. */
  still(): ImageData { const { VW, VH, cv } = this, t = canvas(VW, VH), c = ctx2d(t); this.bow = null; this.arch(c); this.bow = null; c.drawImage(cv, 0, VH - cv.height); return c.getImageData(0, 0, VW, VH); }

  /** `baked`: the painted parts are already in the picture. */
  draw(c: CanvasRenderingContext2D, sim: Sim, time: number, tod: number, slide: number, flash: number, baked = false): void {
    const { VW, VH, top, r } = this, ph = VH - top, off = (1 - slide) * ph * 1.12;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = slide; c.globalCompositeOperation = "source-over";
    if (!baked) this.arch(c);
    if (flash > 0.1) { c.globalAlpha = Math.min(0.3, flash * 0.12) * slide; c.fillStyle = "#cfdcff"; c.fillRect(0, 0, VW, top); c.globalAlpha = slide; }
    c.translate(0, off); c.textAlign = "center"; c.textBaseline = "middle"; c.lineCap = "round";
    const cream = this.night > 0.25 ? "#ffd9a8" : "#f3f0e6";
    for (const k of this.d.keys()) this.dial(c, k, sim, time, tod, slide, cream);
    for (const k of this.d.values()) c.drawImage(this.gloss, k.x - r, k.y - r);
    this.throttle(c, sim);
    this.annunciators(c, sim, time);
    if ((this.tick = (this.tick + 1) % 3) === 0) this.radar(sim, time);
    c.drawImage(this.rad, this.mfd.x, this.mfd.y);
    c.restore();
  }
  private throttle(c: CanvasRenderingContext2D, sim: Sim): void {
    const { dpr } = this; if (this.lever.x) { const l = this.lever, y = l.y + l.h * (1 - (sim.cAB[0] ? 1 : sim.cT[0] * 0.86)) - 7 * dpr; const g = c.createLinearGradient(0, y, 0, y + 15 * dpr); g.addColorStop(0, "#80888d"); g.addColorStop(1, "#23282b"); c.fillStyle = g; this.round(c, l.x - 15 * dpr, y, 30 * dpr, 15 * dpr, 4 * dpr); c.fill(); c.fillStyle = "#ffb02e"; c.fillRect(l.x - 15 * dpr, y + 6.5 * dpr, 30 * dpr, 1.6 * dpr); }
  }
  /** The moving parts of one dial. */
  private dial(c: CanvasRenderingContext2D, k: string, sim: Sim, time: number, tod: number, slide: number, cream: string): void {
    const { r } = this, v = sim.vel, D = (n: string) => (n === k ? this.d.get(n) : undefined);
    c.fillStyle = cream; let q = D("ias");
    if (q) { this.window(c, q.x, q.y + r * 0.34, r * 0.72, r * 0.25, sim.mach[0].toFixed(2), cream); this.needle(c, q.x, q.y, r, this.ang(sim.ias[0] * KT, 0, 900), 0.76, 0.045, cream); }
    if ((q = D("alt"))) { this.drum(c, q.x, q.y - r * 0.02, sim.pos[1] * FT, cream); this.needle(c, q.x, q.y, r, (((sim.pos[1] * FT) % 1000) / 1000) * 6.28319, 0.78, 0.04, cream); }
    if ((q = D("ralt"))) { const h = sim.agl[0] * FT; this.needle(c, q.x, q.y, r, this.ang(h, 0, 2500), 0.76, 0.045, h < 300 ? "#ff7a5c" : cream); }
    if ((q = D("vsi"))) this.needle(c, q.x, q.y, r, this.ang((v[1] * FT * 60) / 1000, -6, 6), 0.76, 0.045, cream);
    if ((q = D("g"))) this.needle(c, q.x, q.y, r, this.ang(sim.nz[0], -3, 9), 0.76, 0.045, sim.nz[0] > 7.5 ? "#ff7a5c" : cream);
    for (let e = 0; e < 2; e++) if ((q = D(e ? "e1" : "e0"))) {
      const wob = Math.sin(time * 3 + e * 2) * 0.3, rpm = 24 + sim.spool[0] * 76 + sim.ab[0] * 3 + wob, egt = clamp(0.25 + sim.spool[0] * 0.5 + sim.ab[0] * 0.25 + (sim.hull[0] < 35 && e ? 0.2 : 0), 0, 1);
      c.lineWidth = r * 0.075; c.strokeStyle = egt > 0.95 ? "#ff5b3c" : "#ffb347"; c.globalAlpha = 0.85 * slide; c.beginPath(); c.arc(q.x, q.y, r * 0.35, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * egt)); c.stroke(); c.globalAlpha = slide;
      if (sim.ab[0] > 0.2) { c.font = `700 ${Math.round(r * 0.19)}px ${MONO}`; c.fillStyle = "#ff9a3c"; c.fillText("AB", q.x, q.y + r * 0.42); }
      this.needle(c, q.x, q.y, r, this.ang(rpm, 0, 110), 0.76, 0.045, cream);
    }
    if ((q = D("adi"))) this.adi(c, q, sim);
    if ((q = D("hsi"))) this.hsi(c, q, (Math.atan2(v[0], -v[2]) / DEG + 360) % 360, cream);
    if ((q = D("turn"))) { const om = sim.om, w = clamp((sim.r[1] * om[0] - sim.u[1] * om[1]) * 6, -1.25, 1.25); this.needle(c, q.x, q.y + r * 0.1, r, w, 0.62, 0.06, cream); c.strokeStyle = "#0b0d0e"; c.lineWidth = r * 0.23; c.beginPath(); c.arc(q.x, q.y - r * 0.55, r * 0.98, 1.17, 1.97); c.stroke(); const s = clamp(-sim.beta[0] * 4, -0.36, 0.36); c.fillStyle = "#dfe3e0"; c.beginPath(); c.arc(q.x + Math.sin(s) * r * 0.98, q.y - r * 0.55 + Math.cos(s) * r * 0.98, r * 0.085, 0, 7); c.fill(); }
    if ((q = D("clock"))) { const now = new Date(); this.window(c, q.x, q.y + r * 0.36, r * 0.74, r * 0.23, `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, "#9fe8bf"); this.needle(c, q.x, q.y, r, ((tod % 12) / 12) * 6.28319, 0.46, 0.055, cream); this.needle(c, q.x, q.y, r, (tod % 1) * 6.28319, 0.72, 0.038, cream); }
    if ((q = D("stat"))) this.status(c, q, sim);
  }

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

  private window(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: string, col: string): void { c.fillStyle = "#020303"; c.fillRect(x - w / 2, y - h / 2, w, h); c.strokeStyle = "rgba(160,170,175,.35)"; c.lineWidth = this.dpr * 0.8; c.strokeRect(x - w / 2, y - h / 2, w, h); c.font = `${Math.round(h * 0.82)}px ${MONO}`; c.fillStyle = col; c.fillText(s, x, y + h * 0.05); }
  /** Rolling digits: each drum turns as the one below passes nine. */
  private drum(c: CanvasRenderingContext2D, x: number, y: number, v: number, col: string): void {
    const r = this.r, w = r * 0.18, h = r * 0.29, n = 5; v = Math.max(0, v);
    c.save(); c.fillStyle = "#020303"; c.fillRect(x - (w * n) / 2 - 2, y - h / 2, w * n + 4, h); c.beginPath(); c.rect(x - (w * n) / 2 - 2, y - h / 2, w * n + 4, h); c.clip(); c.font = `${Math.round(h * 0.78)}px ${MONO}`; c.fillStyle = col;
    for (let i = 0; i < n; i++) { const p = Math.pow(10, n - 1 - i), d = v / p, lo = Math.floor(d), f = i === n - 1 ? d - lo : Math.max(0, ((v % p) / p - 0.93) / 0.07), X = x + (i - (n - 1) / 2) * w; c.fillText(String(lo % 10), X, y + f * h); c.fillText(String((lo + 1) % 10), X, y + (f - 1) * h); }
    c.restore();
  }
  private adi(c: CanvasRenderingContext2D, q: Dial, sim: Sim): void {
    const { r } = this, R = r * 0.86, f = sim.f, bank = Math.atan2(-sim.r[1], sim.u[1]), pitch = Math.asin(clamp(f[1], -1, 1)), k = R / 0.75;
    c.save(); c.beginPath(); c.arc(q.x, q.y, R, 0, 7); c.clip(); c.translate(q.x, q.y); c.rotate(-bank); c.translate(0, clamp(pitch, -1.2, 1.2) * k);
    c.fillStyle = "#2f79b7"; c.fillRect(-R * 2, -R * 4, R * 4, R * 4); c.fillStyle = "#74492a"; c.fillRect(-R * 2, 0, R * 4, R * 4); c.fillStyle = "#f3f0e6"; c.fillRect(-R * 2, -r * 0.014, R * 4, r * 0.028);
    c.strokeStyle = "rgba(245,242,232,.9)"; c.lineWidth = r * 0.02; c.beginPath(); for (let e = -60; e <= 60; e += 10) if (e) { const y = -e * DEG * k, w = e % 20 ? r * 0.16 : r * 0.28; c.moveTo(-w, y); c.lineTo(w, y); } c.stroke(); c.restore();
    c.strokeStyle = "#ffb02e"; c.lineWidth = r * 0.055; c.beginPath(); c.moveTo(q.x - r * 0.5, q.y); c.lineTo(q.x - r * 0.2, q.y); c.lineTo(q.x - r * 0.1, q.y + r * 0.1); c.moveTo(q.x + r * 0.5, q.y); c.lineTo(q.x + r * 0.2, q.y); c.lineTo(q.x + r * 0.1, q.y + r * 0.1); c.stroke();
    // angle-of-attack indexer: slow, on speed, fast
    const a = sim.aoa[0] / DEG, x = q.x + r * 1.2, on = [a > 15, a > 7 && a < 18, a <= 9], col = ["#ff5b4a", "#ffc552", "#7dffb0"];
    for (let i = 0; i < 3; i++) { const y = q.y + (i - 1) * r * 0.36, w = r * 0.105; c.strokeStyle = on[i] ? col[i] : "rgba(150,160,165,.25)"; c.lineWidth = r * 0.055; c.beginPath(); if (i === 1) c.arc(x, y, w * 0.9, 0, 7); else { const s = i ? 1 : -1; c.moveTo(x - w, y + s * w * 0.6); c.lineTo(x, y - s * w * 0.6); c.lineTo(x + w, y + s * w * 0.6); } c.stroke(); }
  }
  private hsi(c: CanvasRenderingContext2D, q: Dial, hdg: number, col: string): void {
    const { r } = this; c.save(); c.translate(q.x, q.y); c.font = `${Math.round(r * 0.2)}px ${MONO}`; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = Math.max(1, r * 0.022);
    c.beginPath(); for (let i = 0; i < 36; i++) { const t = (i * 10 - hdg) * DEG, k = i % 3 ? 0.76 : 0.7; c.moveTo(Math.sin(t) * r * 0.83, -Math.cos(t) * r * 0.83); c.lineTo(Math.sin(t) * r * k, -Math.cos(t) * r * k); } c.stroke();
    for (let i = 0; i < 12; i++) { const t = (i * 30 - hdg) * DEG; c.save(); c.rotate(t); c.fillText(["N", "3", "6", "E", "12", "15", "S", "21", "24", "W", "30", "33"][i], 0, -r * 0.56); c.restore(); }
    c.fillStyle = "#ffb02e"; c.beginPath(); c.moveTo(0, -r * 0.34); c.lineTo(r * 0.09, r * 0.2); c.lineTo(0, r * 0.12); c.lineTo(-r * 0.09, r * 0.2); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, -r * 0.74); c.lineTo(r * 0.06, -r * 0.88); c.lineTo(-r * 0.06, -r * 0.88); c.closePath(); c.fill(); c.restore();
  }
  private status(c: CanvasRenderingContext2D, q: Dial, sim: Sim): void {
    const r = this.r, h = clamp(sim.hull[0] / 100, 0, 1), col = h > 0.6 ? "#7dffb0" : h > 0.3 ? "#ffc552" : "#ff5b4a"; c.lineWidth = r * 0.1;
    c.strokeStyle = "rgba(130,140,145,.25)"; c.beginPath(); c.arc(q.x, q.y, r * 0.72, A0 - Math.PI / 2, A1 - Math.PI / 2); c.stroke(); c.strokeStyle = col; if (h > 0.01) { c.beginPath(); c.arc(q.x, q.y, r * 0.72, A0 - Math.PI / 2, A0 - Math.PI / 2 + (A1 - A0) * h); c.stroke(); }
    c.font = `700 ${Math.round(r * 0.2)}px ${MONO}`; c.fillStyle = col; c.fillText(`HULL ${Math.round(h * 100)}`, q.x, q.y - r * 0.3); c.font = `${Math.round(r * 0.19)}px ${MONO}`; c.fillStyle = "#cfe8d8"; c.fillText(`GUN ${sim.ammo[0]}`, q.x, q.y - r * 0.05); c.fillText(`FLR ${sim.flares[0]}`, q.x, q.y + r * 0.19);
    for (let i = 0, n = sim.pf[PF.RAILS]; i < n; i++) { c.fillStyle = (sim.msl[0] >> i) & 1 ? "#ffb02e" : "rgba(130,140,145,.28)"; c.fillRect(q.x + (i - (n - 1) / 2) * r * 0.15 - r * 0.045, q.y + r * 0.36, r * 0.09, r * 0.24); }
  }
  private annunciators(c: CanvasRenderingContext2D, sim: Sim, time: number): void {
    const { top, VH, dpr } = this, w = this.lamps[5], h = 15 * dpr, y = top + (VH - top) * 0.075, on = (time * 5) % 1 < 0.6;
    let lk = false; for (let j = 1; j < MJ; j++) if (sim.st[j] === ST.FLY && sim.tgt[j] === 0 && sim.lock[j] > 0.5 && sim.hostile(j, 0)) lk = true;
    const L: [string, boolean, string][] = [["LOCK", lk, "#ffc552"], ["MISSILE", sim.inbound > 0 && on, "#ff4a3c"], ["PULL UP", sim.pullUp > 0.5 && on, "#ff4a3c"], ["STALL", (sim.aoa[0] > 0.36 && sim.ias[0] < 78) || sim.ias[0] < 58, "#ffc552"], ["DAMAGE", sim.hull[0] < 60, "#ff7a3c"]];
    c.font = `700 ${Math.round(Math.min(9.5 * dpr, w * 0.17))}px ${MONO}`;
    L.forEach(([s, a, col], i) => { const x = this.lamps[i]; c.fillStyle = a ? col : "#15181a"; this.round(c, x, y, w, h, 2.5 * dpr); c.fill(); c.strokeStyle = "rgba(170,180,185,.25)"; c.lineWidth = dpr * 0.8; c.stroke(); c.fillStyle = a ? "#140803" : "rgba(170,180,185,.42)"; c.fillText(s, x + w / 2, y + h * 0.54); });
  }

  /** Heading-up ground map with sweep, contacts and missiles. Range 12 km. */
  private radar(sim: Sim, time: number): void {
    const c = ctx2d(this.rad), s = this.rad.width, cx = s / 2, cy = s * 0.92, R = s * 0.86, k = R / 12000, v = sim.vel, h = Math.atan2(v[0], -v[2]), p = sim.pos, d = this.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#03110a"; c.fillRect(0, 0, s, s);
    c.save(); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, -Math.PI / 2 - 1.08, -Math.PI / 2 + 1.08); c.closePath(); c.clip();
    if (this.topo) { c.save(); c.translate(cx, cy); c.rotate(-h); c.globalAlpha = 0.72; const w = WORLD * k; const ox = (((p[0] % WORLD) + WORLD) % WORLD) * k, oz = (((p[2] % WORLD) + WORLD) % WORLD) * k; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = i * w - ox, Y = j * w - oz; if (X < R && X + w > -R && Y < R && Y + w > -R) c.drawImage(this.topo, X, Y, w + 0.6, w + 0.6); } c.restore(); }
    const sw = Math.sin(time * 1.7) * 1.04, dir = Math.cos(time * 1.7) > 0 ? -1 : 1; c.fillStyle = "#7dffb0";
    for (let i = 0; i < 7; i++) { c.globalAlpha = 0.085 * (1 - i / 7); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, sw + dir * i * 0.045 - Math.PI / 2, sw + dir * (i + 1) * 0.045 - Math.PI / 2, dir < 0); c.fill(); }
    c.globalAlpha = 0.5; c.strokeStyle = "#7dffb0"; c.lineWidth = d * 0.8; c.beginPath(); for (const q of [0.33, 0.66, 1]) { c.moveTo(cx + R * q * Math.sin(-1.08), cy - R * q * Math.cos(1.08)); c.arc(cx, cy, R * q, -Math.PI / 2 - 1.08, -Math.PI / 2 + 1.08); } c.moveTo(cx, cy); c.lineTo(cx, cy - R); c.stroke();
    c.restore(); c.globalAlpha = 1;
    const sn = Math.sin(h), cs = Math.cos(h), at = (x: number, z: number) => [cx + (x * cs + z * sn) * k, cy - (x * sn - z * cs) * k];
    for (let j = 1; j < MJ; j++) { if (sim.st[j] !== ST.FLY || sim.near(j) > 12500) continue; const [x, y] = at(wrapD(p[j * 3] - p[0]), wrapD(p[j * 3 + 2] - p[2])); if (y > cy + 2 || x < 3 || x > s - 3) continue; const w = 4.2 * d; c.strokeStyle = tintOf(sim, j); c.lineWidth = 1.6 * d; c.beginPath(); c.moveTo(x, y - w); c.lineTo(x + w, y); c.lineTo(x, y + w); c.lineTo(x - w, y); c.closePath(); c.stroke(); if (j === sim.tgt[0]) { c.beginPath(); c.arc(x, y, w * 2, 0, 7); c.stroke(); } }
    if ((time * 7) % 1 < 0.6) for (let i = 0, o = 0; i < NM; i++, o += MS) { const M = sim.mis; if (!M[o + MF.LIVE]) continue; const [x, y] = at(wrapD(M[o] - p[0]), wrapD(M[o + 2] - p[2])); c.fillStyle = M[o + MF.TGT] === 0 ? "#ff5148" : "#fff2d6"; c.beginPath(); c.arc(x, y, 2 * d, 0, 7); c.fill(); }
    c.font = `${Math.round(9 * d)}px ${MONO}`; c.textBaseline = "top"; c.textAlign = "left"; c.fillStyle = "#7dffb0"; c.fillText("GMAP 12", 5 * d, 5 * d); c.textAlign = "right"; c.fillText(`${sim.kills[0]} KILLS`, s - 5 * d, 5 * d);
  }
}
