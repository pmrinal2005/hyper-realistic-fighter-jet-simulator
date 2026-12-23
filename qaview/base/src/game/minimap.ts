// Bottom-left tactical map: a pre-baked chart panned and scaled as one image,
// with aircraft, missiles and edge arrows drawn on top as vectors.
import { canvas, ctx2d, type Cv } from "./art";
import { WORLD } from "./config";
import { MONO, tintOf } from "./hud";
import { clamp, wrapD } from "./math";
import { KIND, MF, MJ, MS, NM, ST, type Sim } from "./sim";

export class MiniMap {
  /** 0 = close dogfight, 1 = full sector. */
  zoom = 0;
  private topo: Cv | null = null;
  private c: CanvasRenderingContext2D;
  private range = 4200;
  constructor(readonly cv: Cv) { this.c = ctx2d(cv); }
  setTopo(px: Uint8ClampedArray<ArrayBuffer>): void { const t = canvas(1024); ctx2d(t).putImageData(new ImageData(px, 1024, 1024), 0, 0); this.topo = t; }
  size(css: number, dpr: number): void { const s = Math.round(css * dpr); if (this.cv.width !== s) { this.cv.width = this.cv.height = s; } }

  draw(sim: Sim, time: number, dt: number): void {
    const { c, cv } = this, s = cv.width, u = s / 188, h = s / 2, p = sim.rpos;
    if (!s) return;
    this.range += ((this.zoom ? 17500 : 4200) - this.range) * Math.min(1, dt * 7);
    const k = h / this.range, x0 = p[0], z0 = p[2], v = sim.vel, hdg = Math.atan2(v[0], -v[2]);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "medium";
    c.fillStyle = "#07121b"; c.fillRect(0, 0, s, s);
    if (this.topo) {
      const w = WORLD * k, ox = h - (((x0 % WORLD) + WORLD) % WORLD) * k, oz = h - (((z0 % WORLD) + WORLD) % WORLD) * k;
      c.globalAlpha = 0.86;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = ox + i * w, Y = oz + j * w; if (X < s && X + w > 0 && Y < s && Y + w > 0) c.drawImage(this.topo, X, Y, w + 0.5, w + 0.5); }
    }
    c.globalAlpha = 1; c.fillStyle = "rgba(4,12,18,.3)"; c.fillRect(0, 0, s, s);
    // range rings, sweep, sensor cone
    c.strokeStyle = "rgba(190,230,245,.26)"; c.lineWidth = u; c.beginPath(); for (const r of [0.36, 0.72]) { c.moveTo(h + h * r, h); c.arc(h, h, h * r, 0, 7); } c.stroke();
    const sw = time * 1.5; c.fillStyle = "#9fe9ff"; for (let i = 0; i < 6; i++) { c.globalAlpha = 0.045 * (1 - i / 6); c.beginPath(); c.moveTo(h, h); c.arc(h, h, h * 1.42, sw - i * 0.07 - 0.07, sw - i * 0.07); c.fill(); }
    c.globalAlpha = 1; const cone = Math.min(h * 1.3, 6200 * k), a0 = hdg - Math.PI / 2;
    const g = c.createRadialGradient(h, h, 0, h, h, cone); g.addColorStop(0, "rgba(160,240,255,.26)"); g.addColorStop(1, "rgba(160,240,255,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(h, h); c.arc(h, h, cone, a0 - 0.37, a0 + 0.37); c.fill();

    const m = 9 * u;
    for (let j = 1; j < MJ; j++) {
      if (sim.st[j] !== ST.FLY) continue;
      const a = j * 3, dx = wrapD(p[a] - x0) * k, dz = wrapD(p[a + 2] - z0) * k, col = tintOf(sim, j), over = Math.max(Math.abs(dx), Math.abs(dz)) / (h - m);
      c.strokeStyle = c.fillStyle = col;
      if (over > 1) {
        // beyond the map: pulsing arrow pinned to the border
        const x = h + dx / over, y = h + dz / over, t = Math.atan2(dz, dx), w = 5.4 * u; c.globalAlpha = 0.55 + 0.45 * Math.sin(time * 5 + j);
        c.beginPath(); c.moveTo(x + Math.cos(t) * w, y + Math.sin(t) * w); c.lineTo(x + Math.cos(t + 2.5) * w, y + Math.sin(t + 2.5) * w); c.lineTo(x + Math.cos(t - 2.5) * w, y + Math.sin(t - 2.5) * w); c.closePath(); c.fill(); c.globalAlpha = 1; continue;
      }
      const x = h + dx, y = h + dz, t = Math.atan2(sim.vel[a], -sim.vel[a + 2]), sn = Math.sin(t), cs = Math.cos(t), w = 5 * u;
      c.lineWidth = 1.1 * u; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(x, y); c.lineTo(x + sn * w * 2.6, y - cs * w * 2.6); c.stroke(); c.globalAlpha = 1;
      c.beginPath(); c.moveTo(x + sn * w, y - cs * w); c.lineTo(x - sn * w * 0.8 + cs * w * 0.75, y + cs * w * 0.8 + sn * w * 0.75); c.lineTo(x - sn * w * 0.3, y + cs * w * 0.3); c.lineTo(x - sn * w * 0.8 - cs * w * 0.75, y + cs * w * 0.8 - sn * w * 0.75); c.closePath();
      if (sim.kind[j] === KIND.BOT) { c.fillStyle = "rgba(3,10,15,.75)"; c.fill(); c.lineWidth = 1.6 * u; c.stroke(); } else c.fill();
      // relative altitude: above, below, level
      const dy = p[a + 1] - p[1], X = x + 8.5 * u, Y = y - 6 * u, q = 2.6 * u; c.fillStyle = "#eaf6ff"; c.beginPath();
      if (dy > 160) { c.moveTo(X, Y - q); c.lineTo(X + q, Y + q); c.lineTo(X - q, Y + q); } else if (dy < -160) { c.moveTo(X, Y + q); c.lineTo(X + q, Y - q); c.lineTo(X - q, Y - q); } else c.arc(X, Y, 1.7 * u, 0, 7);
      c.fill();
    }
    const M = sim.mis, on = (time * 9) % 1 < 0.6;
    for (let i = 0, o = 0; i < NM; i++, o += MS) {
      if (!M[o + MF.LIVE]) continue;
      const x = clamp(h + wrapD(M[o] - x0) * k, 4, s - 4), y = clamp(h + wrapD(M[o + 2] - z0) * k, 4, s - 4), l = 1 / Math.max(1, Math.hypot(M[o + 3], M[o + 5])), hot = M[o + MF.TGT] === 0 && !M[o + MF.LOST];
      c.strokeStyle = hot ? (on ? "#ff3b3b" : "#ffffff") : "#ffe2a8"; if (!hot && !on) continue;
      c.lineWidth = (hot ? 2.6 : 1.8) * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x - M[o + 3] * l * 7 * u, y - M[o + 5] * l * 7 * u); c.stroke();
    }
    // own ship
    c.save(); c.translate(h, h); c.rotate(hdg); c.fillStyle = tintOf(sim, 0); c.strokeStyle = "rgba(245,252,255,.95)"; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(0, -8 * u); c.lineTo(6 * u, 6.5 * u); c.lineTo(0, 3 * u); c.lineTo(-6 * u, 6.5 * u); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.font = `700 ${Math.round(11 * u)}px ${MONO}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#eaf6ff"; c.fillText("N", h, 9 * u);
    c.font = `${Math.round(9 * u)}px ${MONO}`; c.textAlign = "right"; c.fillStyle = "rgba(225,242,250,.8)"; c.fillText(this.zoom ? "SECTOR" : "4 KM", s - 6 * u, s - 8 * u);
  }
}
