// Luminous vector head-up display. Every symbol is placed from live flight state
// and the frame's own camera, so the ladder sits on the real horizon.
import { canvas, ctx2d, type Cv } from "./art";
import { VIEW } from "./camera";
import { FRIEND } from "./config";
import { PF, TRIMS } from "./hangar";
import { clamp, DEG, qrot, wrapD, wrapPi } from "./math";
import type { Ink, Pen } from "./ink";
import type { Proj } from "./proj";
import { KIND, MF, MJ, MS, NM, ST, type Sim } from "./sim";

export const MONO = '"B612 Mono", ui-monospace, Menlo, Consolas, monospace';
export const KT = 1.94384, FT = 3.28084;
const G = "#8dffba", AMB = "#ffc552", RED = "#ff4a4a";

/** Squadron colour of an aircraft; a wingman shows as a friend. */
export const tintOf = (sim: Sim, j: number): string => (j > 0 && sim.team[j] === 0 ? FRIEND : TRIMS[sim.kits[j].trim].hex);

export interface HudIn {
  /** The canvas, or null when the symbols go into the software renderer's picture through `ink`. */
  cv: CanvasRenderingContext2D | null; ink: Ink | null; sim: Sim; proj: Proj; VW: number; VH: number; dpr: number; view: number; time: number; /** Device pixels at each side that belong to touch buttons. */ side: number;
  /** Steering cursor in device pixels, or null on touch. */
  cur: { x: number; y: number } | null;
  note: string; noteT: number;
  /** Height at the top edge taken by the page's own controls, device pixels. */
  top: number;
  /** Parts of the screen that belong to the page's controls, device pixels: left, top, right, bottom. No numeral is drawn there. */
  keep: number[][];
  hidden: (sx: number, sy: number, hd: number) => boolean;
}

export class Hud {
  private u = 1;
  private c!: Pen; private cv: CanvasRenderingContext2D | null = null; private pen: Ink | null = null;
  private t = new Float64Array(9);

  private ink(col: string, w: number): void {
    if (this.pen) { this.pen.duo(col, w, 2.3 * this.u); return; } const c = this.c;
    c.strokeStyle = "rgba(0,14,10,.5)"; c.lineWidth = w + 2.3 * this.u; c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.stroke();
  }
  /** Text with a soft shadow. Strings that keep coming back are drawn once and then copied, which is several times cheaper. */
  private txt(s: string, x: number, y: number, col: string): void {
    if (this.pen) { this.pen.word(s, x, y, col, 3.2 * this.u); return; } const c = this.cv!, al = c.textAlign, key = s + c.font + col; let e = this.words.get(key);
    if (!e) { if (this.words.size > 420) this.words.clear(); this.words.set(key, (e = { n: 0, cv: null, w: 0, h: 0 })); }
    if (!e.cv && ++e.n > 5) {
      const px = parseInt(/(\d+)px/.exec(c.font)?.[1] ?? "12"), w = Math.ceil(c.measureText(s).width) + 6, h = Math.ceil(px * 1.5) + 4, cv = canvas(w, h), g = ctx2d(cv); g.font = c.font; g.textBaseline = "middle"; g.textAlign = "left";
      g.strokeStyle = "rgba(0,16,12,.62)"; g.lineWidth = 3.2 * this.u; g.lineJoin = "round"; g.strokeText(s, 3, h / 2); g.fillStyle = col; g.fillText(s, 3, h / 2); e.cv = cv; e.w = w; e.h = h;
    }
    if (e.cv) { c.drawImage(e.cv, Math.round(x - (al === "center" ? e.w / 2 : al === "right" ? e.w - 3 : 3)), Math.round(y - e.h / 2)); return; }
    c.fillStyle = "rgba(0,14,10,.55)"; c.fillText(s, x + this.u, y + this.u); c.fillStyle = col; c.fillText(s, x, y);
  }
  private words = new Map<string, { n: number; cv: Cv | null; w: number; h: number }>();
  private font(px: number, w = 400): void { this.c.font = `${w} ${Math.round(px * this.u)}px ${MONO}`; }

  draw(h: HudIn): void {
    const c = (this.c = h.ink ?? h.cv!), { VW, VH } = h; this.pen = h.ink; this.cv = h.cv;
    this.u = clamp(Math.min(VW / h.dpr / 1180, VH / h.dpr / 560), 0.72, 1.35) * h.dpr;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
    c.lineCap = "round"; c.lineJoin = "round"; c.textBaseline = "middle"; c.globalAlpha = 1;
    if (h.sim.st[0] === ST.FLY) {
      const u = this.u, cx = VW / 2, cy = VH / 2, dx = this.reach(h), ty = 44 * u + h.top; this.no = [...h.keep, [cx - 134 * u, ty - 20 * u, cx + 134 * u, ty + 18 * u], [cx - dx - 44 * u, cy - 30 * u, cx - dx + 44 * u, cy + 64 * u], [cx + dx - 44 * u, cy - 30 * u, cx + dx + 44 * u, cy + 64 * u]];
      if (h.view !== VIEW.TOP) this.ladder(h);
      this.readouts(h); this.targets(h); this.gun(h); this.cursor(h);
    }
    this.threats(h); this.cues(h); if (h.sim.st[0] === ST.FLY) this.heat(h);
    c.restore();
  }

  private no: number[][] = [];
  /** Is there room for a small label at x, y? */
  private free(x: number, y: number): boolean { const a = 12 * this.u, b = 9 * this.u; for (const r of this.no) if (x + a > r[0] && x - a < r[2] && y + b > r[1] && y - b < r[3]) return false; return true; }
  private ladder(h: HudIn): void {
    const { sim, proj: q, VW, VH } = h, c = this.c, u = this.u, v = sim.vel, V = Math.max(30, sim.tas[0]), full = h.view === VIEW.COCKPIT, az = Math.atan2(v[0], -v[2]), lim = full ? 0.42 : 0.3;
    const at = (a: number, e: number) => q.rel(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) && q.z > 0.2;
    c.globalAlpha = full ? 0.95 : 0.62; this.font(10.5); c.textAlign = "center";
    for (let neg = 0; neg < 2; neg++) {
      c.beginPath(); c.setLineDash(neg ? [7 * u, 5 * u] : []);
      for (let e = neg ? -85 : 0; neg ? e < 0 : e <= 85; e += full ? 5 : 10) {
        const E = e * DEG, k = 1 / Math.max(0.12, Math.cos(E)), gap = 2.7 * DEG * k, len = (e === 0 ? 15 : 7) * DEG * k;
        if (!at(az, E) || Math.abs(q.sy - q.cy) > VH * lim || Math.abs(q.sx - q.cx) > VW * 0.36) continue;
        for (let s = -1; s <= 1; s += 2) {
          if (!at(az + gap * s, E)) continue;
          const x = q.sx, y = q.sy; if (!at(az + len * s, E)) continue;
          const X = q.sx, Y = q.sy, l = Math.hypot(X - x, Y - y) || 1, tx = (-(Y - y) / l) * s, ty = ((X - x) / l) * s, d = e === 0 ? 0 : 6 * u * (e > 0 ? 1 : -1);
          const lx = X + ((X - x) / l) * 14 * u, ly = Y + ((Y - y) / l) * 14 * u; if (e && !this.free(lx, ly)) continue;
          c.moveTo(x, y); c.lineTo(X, Y); if (d) c.lineTo(X + tx * d, Y + ty * d);
          if (e) this.txt(String(Math.abs(e)), lx, ly, G);
        }
      }
      this.ink(G, 1.25 * u);
    }
    c.setLineDash([]); c.globalAlpha = 1;
    // flight-path marker: where the jet is really going
    if (q.rel(v[0] / V, v[1] / V, v[2] / V)) {
      const x = q.sx, y = q.sy, r = 6.5 * u;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.moveTo(x - r, y); c.lineTo(x - r * 2.5, y); c.moveTo(x + r, y); c.lineTo(x + r * 2.5, y); c.moveTo(x, y - r); c.lineTo(x, y - r * 1.9); this.ink(G, 1.6 * u);
    }
    qrot(sim.rq, 0, 0, 0, -1, this.t);
    if (full && q.rel(this.t[0], this.t[1], this.t[2])) { const x = q.sx, y = q.sy, w = 5 * u; c.beginPath(); c.moveTo(x - w * 2.4, y); c.lineTo(x - w * 1.2, y); c.lineTo(x - w * 0.6, y + w); c.lineTo(x, y); c.lineTo(x + w * 0.6, y + w); c.lineTo(x + w * 1.2, y); c.lineTo(x + w * 2.4, y); this.ink(G, 1.3 * u); }
  }

  /** How far speed and altitude stand from the centre. */
  private reach(h: HudIn): number { return Math.min(h.VW * 0.36, 300 * this.u, h.VW / 2 - h.side); }
  private readouts(h: HudIn): void {
    const { sim, VW, VH } = h, c = this.c, u = this.u, cx = VW / 2, cy = VH / 2, dx = this.reach(h), v = sim.vel, hdg = ((Math.atan2(v[0], -v[2]) / DEG) + 360) % 360;
    // heading tape
    const ty = 44 * u + h.top, pp = 4.1 * u; c.textAlign = "center"; this.font(11); c.globalAlpha = 0.95;
    c.beginPath();
    for (let d = Math.ceil((hdg - 30) / 5) * 5; d <= hdg + 30; d += 5) {
      const x = cx + (d - hdg) * pp, m = ((d % 360) + 360) % 360, big = d % 10 === 0;
      c.moveTo(x, ty); c.lineTo(x, ty + (big ? 8 : 4) * u);
      if (big && Math.abs(d - hdg) > 6.4) this.txt(m === 0 ? "N" : m === 90 ? "E" : m === 180 ? "S" : m === 270 ? "W" : String(m / 10).padStart(2, "0"), x, ty - 8 * u, G);
    }
    c.moveTo(cx - 5 * u, ty + 15 * u); c.lineTo(cx, ty + 9 * u); c.lineTo(cx + 5 * u, ty + 15 * u); this.ink(G, 1.2 * u);
    this.font(14, 700); this.txt(String(Math.round(hdg) % 360).padStart(3, "0"), cx, ty - 9 * u, G);

    const box = (x: number, s: string) => { const w = 72 * u, k = 25 * u; c.beginPath(); c.rect(x - w / 2, cy - k / 2, w, k); c.fillStyle = "rgba(0,16,11,.46)"; c.fill(); this.ink(G, 1.3 * u); this.font(16, 700); c.textAlign = "center"; this.txt(s, x, cy + u, G); };
    box(cx - dx, String(Math.round(sim.ias[0] * KT))); box(cx + dx, String(Math.round((sim.pos[1] * FT) / 10) * 10));
    this.font(11); c.textAlign = "left";
    const L = cx - dx - 36 * u, R = cx + dx - 36 * u, vs = Math.round((v[1] * FT * 60) / 100) * 100;
    this.txt("KT", L, cy - 21 * u, G); this.txt("FT", R, cy - 21 * u, G);
    this.txt(`M ${sim.mach[0].toFixed(2)}`, L, cy + 24 * u, G); this.txt(`G ${sim.nz[0].toFixed(1)}`, L, cy + 39 * u, sim.nz[0] > 7.5 ? AMB : G); this.txt(`\u03b1 ${(sim.aoa[0] / DEG).toFixed(1)}`, L, cy + 54 * u, sim.aoa[0] > sim.pf[PF.AMAX] - 0.07 ? AMB : G);
    if (sim.agl[0] < 1500) this.txt(`R ${Math.max(0, Math.round((sim.agl[0] * FT) / 10) * 10)}`, R, cy + 24 * u, sim.agl[0] < 90 ? AMB : G);
    this.txt(`${vs < 0 ? "\u25bc" : "\u25b2"} ${Math.abs(vs)}`, R, cy + (sim.agl[0] < 1500 ? 39 : 24) * u, G);
  }

  private targets(h: HudIn): void {
    const { sim, proj: q, VW, VH } = h, c = this.c, u = this.u, p = sim.rpos, sel = sim.tgt[0], m = 26 * u;
    for (let j = 1; j < MJ; j++) {
      if (sim.st[j] !== ST.FLY) continue;
      const a = j * 3, dx = wrapD(p[a] - q.c[0]), dy = p[a + 1] - q.c[1], dz = wrapD(p[a + 2] - q.c[2]), d = sim.near(j);
      if (d > 14000) continue;
      const col = tintOf(sim, j), foe = sim.hostile(0, j), on = q.pt(p[a], p[a + 1], p[a + 2]) && q.on(-m);
      if (on) {
        const x = q.sx, y = q.sy, s = clamp((9.5 * q.foc) / q.z, 8 * u, 40 * u), dim = h.hidden(x, y, q.hd);
        c.globalAlpha = dim ? 0.38 : j === sel ? 1 : 0.86;
        c.beginPath(); if (dim) c.setLineDash([3 * u, 3 * u]);
        if (sim.kind[j] === KIND.REMOTE || !foe) { c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); }
        else for (let k = 0; k < 4; k++) { const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1, e = s * 0.55; c.moveTo(x + sx * s, y + sy * (s - e)); c.lineTo(x + sx * s, y + sy * s); c.lineTo(x + sx * (s - e), y + sy * s); }
        this.ink(col, (j === sel ? 1.9 : 1.3) * u); c.setLineDash([]);
        if (d < 9500 || j === sel) {
          c.textAlign = "center"; this.font(10.5, j === sel ? 700 : 400);
          const up = dy > 150 ? "\u25b2" : dy < -150 ? "\u25bc" : "";
          this.txt(`${sim.names[j]}${sim.paused[j] ? " [PAUSED]" : ""}`, x, y + s + 11 * u, col); this.txt(`${(d / 1000).toFixed(1)}km${up}`, x, y + s + 23 * u, col);
        }
        c.globalAlpha = 1;
        if (j === sel) this.lock(h, x, y, s);
      } else if (foe || d > 700) {
        // off-screen chevron on an ellipse around the view centre
        const b = q.b; let X = dx * b[0] + dy * b[1] + dz * b[2], Y = -(dx * b[3] + dy * b[4] + dz * b[5]); const l = Math.hypot(X, Y) || 1; X /= l; Y /= l;
        const x = q.cx + X * VW * 0.4, y = q.cy + Y * VH * 0.36, an = Math.atan2(Y, X), w = 8 * u, near = clamp(1.25 - d / 9000, 0.35, 1);
        c.globalAlpha = near; c.beginPath(); c.moveTo(x + Math.cos(an - 2.45) * w, y + Math.sin(an - 2.45) * w); c.lineTo(x + Math.cos(an) * w, y + Math.sin(an) * w); c.lineTo(x + Math.cos(an + 2.45) * w, y + Math.sin(an + 2.45) * w); this.ink(col, 2.1 * u);
        this.font(9.5); c.textAlign = "center"; this.txt((d / 1000).toFixed(1), x - X * 19 * u, y - Y * 17 * u, col); c.globalAlpha = 1;
      }
    }
    if (sel < 0 && h.view !== VIEW.TOP) { c.globalAlpha = 0.4; c.beginPath(); c.setLineDash([4 * u, 9 * u]); c.arc(q.cx, q.cy, VH * 0.17, 0, 7); this.ink(G, 1.2 * u); c.setLineDash([]); c.globalAlpha = 1; }
  }

  private lock(h: HudIn, x: number, y: number, s: number): void {
    const { sim, time } = h, L = sim.lock[0], c = this.c, u = this.u;
    if (L >= 1) {
      const r = s + 7 * u + Math.sin(time * 16) * 1.5 * u;
      c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); this.ink(RED, 2.3 * u);
      this.font(13, 700); c.textAlign = "center"; if (sim.msl[0]) this.txt("SHOOT", x, y - r - 11 * u, (time * 5) % 1 < 0.6 ? RED : "#ffd0d0");
    } else if (L > 0.02) {
      const r = s + (46 - 34 * L) * u, a = time * 3.4 * (1.15 - L);
      c.beginPath(); for (let k = 0; k < 4; k++) { const b = a + (k * Math.PI) / 2; c.moveTo(x + Math.cos(b) * r, y + Math.sin(b) * r); c.arc(x, y, r, b, b + 0.72); } this.ink(AMB, 2 * u);
    }
  }

  /** Lead-computing pipper: lay it on the target and the rounds arrive. */
  private gun(h: HudIn): void {
    const { sim, proj: q } = h, t = sim.tgt[0], c = this.c, u = this.u;
    if (t < 0 || h.view === VIEW.TOP) return;
    const d = sim.near(t); if (d > 1500 || !sim.solve(0, t)) return;
    const p = sim.pos, a = t * 3, dx = wrapD(p[a] - p[0]) / d, dy = (p[a + 1] - p[1]) / d, dz = wrapD(p[a + 2] - p[2]) / d, f = this.t;
    qrot(sim.rq, 0, 0, 0, -1, f);
    // The offset is taken at the target's range so the pipper lines up from the chase camera too.
    const X = dx + f[0] - sim.aim[0], Y = dy + f[1] - sim.aim[1], Z = dz + f[2] - sim.aim[2];
    if (!q.pt(p[0] + X * d, p[1] + Y * d, p[2] + Z * d)) return;
    const x = q.sx, y = q.sy, r = 13 * u, hot = d < 950, col = hot ? AMB : G;
    c.beginPath(); c.arc(x, y, r, 0, 7); this.ink(col, 1.3 * u);
    c.beginPath(); c.arc(x, y, r + 4 * u, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(1 - d / 1500, 0.02, 1)); this.ink(col, 2.6 * u);
    c.beginPath(); c.arc(x, y, 1.7 * u, 0, 7); c.fillStyle = col; c.fill();
  }

  /** Cannon temperature, only while it matters. */
  private heat(h: HudIn): void {
    const { sim } = h, t = sim.gunH[0], u = this.u, c = this.c; if (t < 0.3 && !sim.jam[0]) return;
    const x = h.VW / 2, y = h.VH * 0.6, w = 58 * u, hot = sim.jam[0] === 1, col = hot ? RED : t > 0.75 ? AMB : G; c.globalAlpha = hot ? 1 : clamp((t - 0.3) * 4, 0, 0.9); c.fillStyle = "rgba(0,16,11,.4)"; c.fillRect(x - w, y, w * 2, 3 * u); c.fillStyle = col; c.fillRect(x - w, y, w * 2 * t, 3 * u);
    if (hot) { this.font(10.5, 700); c.textAlign = "center"; this.txt("GUN COOLING", x, y + 11 * u, RED); } c.globalAlpha = 1;
  }

  private bearing(h: HudIn, x: number, z: number): number {
    const b = h.proj.b;
    if (h.view === VIEW.TOP) return Math.atan2(x, -z);
    const l = Math.hypot(b[6], b[8]) || 1, fx = b[6] / l, fz = b[8] / l;
    return Math.atan2(-x * fz + z * fx, x * fx + z * fz);
  }
  private arc(h: HudIn, a: number, half: number, R: number, col: string, w: number): void { const c = this.c; c.beginPath(); c.arc(h.VW / 2, h.VH / 2, R, a - Math.PI / 2 - half, a - Math.PI / 2 + half); c.lineCap = "butt"; this.ink(col, w); c.lineCap = "round"; }

  private threats(h: HudIn): void {
    const { sim, time } = h, R = Math.min(h.VW, h.VH) * 0.31, u = this.u, c = this.c, M = sim.mis, p = sim.pos;
    if (sim.st[0] !== ST.FLY) return;
    for (let j = 1; j < MJ; j++) if (sim.st[j] === ST.FLY && sim.tgt[j] === 0 && sim.lock[j] > 0.35 && sim.hostile(j, 0)) { c.globalAlpha = 0.35 + 0.55 * sim.lock[j]; this.arc(h, this.bearing(h, wrapD(p[j * 3] - p[0]), wrapD(p[j * 3 + 2] - p[2])), 0.13, R + 9 * u, AMB, 2.4 * u); }
    for (let k = 0, o = 0; k < NM; k++, o += MS) {
      if (!M[o + MF.LIVE] || M[o + MF.TGT] !== 0 || M[o + MF.LOST] || M[o + MF.FL] >= 0) continue;
      const x = wrapD(M[o] - p[0]), z = wrapD(M[o + 2] - p[2]), d = Math.hypot(x, M[o + 1] - p[1], z), a = this.bearing(h, x, z);
      c.globalAlpha = 0.55 + 0.45 * Math.sin(time * (14 + 2600 / (d + 100))); this.arc(h, a, 0.2, R, RED, 5.5 * u);
      c.globalAlpha = 1; this.font(11, 700); c.textAlign = "center"; this.txt((d / 1000).toFixed(1), h.VW / 2 + Math.sin(a) * (R - 17 * u), h.VH / 2 - Math.cos(a) * (R - 17 * u), RED);
    }
    if (sim.hitT < 1.1) { const b = h.proj.b, az = h.view === VIEW.TOP ? 0 : Math.atan2(b[6], -b[8]); c.globalAlpha = 1 - sim.hitT / 1.1; this.arc(h, wrapPi(sim.hitDir - az), 0.34, R * 1.16, RED, 9 * u); }
    c.globalAlpha = 1;
  }

  private cues(h: HudIn): void {
    const { sim, time, VW, VH } = h, c = this.c, u = this.u, cx = VW / 2, on = (time * 4.2) % 1 < 0.62;
    c.textAlign = "center";
    if (sim.st[0] === ST.FLY) {
      const y = VH * 0.67;
      if (sim.gcasOn > 0) { this.font(17, 700); this.txt("AUTO GCAS", cx, y + 26 * u, AMB); }
      if ((sim.pullUp > 0.5 || sim.gcasOn > 0) && on) { this.font(27, 700); this.txt("PULL UP", cx, y, RED); const w = 46 * u; c.beginPath(); c.moveTo(cx - w, y - 22 * u); c.lineTo(cx, y - 42 * u); c.lineTo(cx + w, y - 22 * u); this.ink(RED, 3 * u); }
      else if (sim.inbound > 0 && sim.inboundDist < 1500 && on) { this.font(25, 700); this.txt("BREAK", cx, y, RED); }
      else if (((sim.aoa[0] > 0.36 && sim.ias[0] < 78) || sim.ias[0] < 58) && on) { this.font(21, 700); this.txt("STALL", cx, y, AMB); }
      if (sim.killT < 2) { c.globalAlpha = clamp(2 - sim.killT, 0, 1); this.font(17, 700); this.txt("TARGET DESTROYED", cx, VH * 0.29, G); c.globalAlpha = 1; }
    }
    if (h.noteT < 1.5 && h.note) { c.globalAlpha = clamp((1.5 - h.noteT) * 2, 0, 1); this.font(22 + 10 * Math.exp(-h.noteT * 9), 700); this.txt(h.note, cx, VH * 0.35, G); c.globalAlpha = 1; }
  }

  private cursor(h: HudIn): void {
    if (!h.cur) return;
    const c = this.c, u = this.u, { x, y } = h.cur, dx = x - h.VW / 2, dy = y - h.VH / 2, l = Math.hypot(dx, dy);
    if (l > 26 * u) { c.globalAlpha = 0.28; c.beginPath(); c.moveTo(h.VW / 2 + (dx / l) * 16 * u, h.VH / 2 + (dy / l) * 16 * u); c.lineTo(x - (dx / l) * 9 * u, y - (dy / l) * 9 * u); this.ink("#fff", 1 * u); }
    c.globalAlpha = 0.9; c.beginPath(); c.arc(x, y, 7.5 * u, 0, 7); c.moveTo(x + 2 * u, y); c.arc(x, y, 2 * u, 0, 7); this.ink("#fff", 1.4 * u); c.globalAlpha = 1;
  }
}
