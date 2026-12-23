B="/home/user/sandbox/src/game/"
f=B+"panel.ts"; t=open(f).read()
t=t.replace("const { VW, VH, top, r, dpr } = this, ph = VH - top, off = (1 - slide) * ph * 1.12, v = sim.vel;","const { VW, VH, top, r } = this, ph = VH - top, off = (1 - slide) * ph * 1.12;").replace("    const D = 0, cream = this.night","    const cream = this.night").replace("    void D; for (const k of this.d.keys())","    for (const k of this.d.keys())"); open(f,"w").write(t)
n=B+"engine.ts"; s=open(n).read()
def rep(a,b,c=1):
    global s
    k=s.count(a); assert k>=1,("missing",a[:110]); assert c==0 or k==c,("count",k,a[:110]); s=s.replace(a,b)
rep('import { clamp, DEG, mulberry, smooth, wrapD, wrapW } from "./math";\nimport { Viewer } from "./viewer";','import type { Ink } from "./ink";\nimport { clamp, DEG, mulberry, smooth, wrapD, wrapW } from "./math";\nimport { Viewer } from "./viewer";')
rep('''const REMOTE0 = 10;
''','''const REMOTE0 = 10;
/** Refresh rates displays really have; the measured one snaps to these. */
const RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240];
/** Share of the canvas resolution (per side) left when sharpness is given up for frame rate. */
const LEAN = 0.8;
''')
rep('private aux!: Hand; private viewer: Viewer | null = null; private small = false;','private aux!: Hand; private viewer: Viewer | null = null; private ink: Ink | null = null; private small = false;\n  /** Phones, tablets and narrow windows: fewer pixels, fewer threads. Cores, and extra hands that only help to build the world. */\n  private lite = false; private cores = 4; private spare = 0;\n  /** Shared flag that keeps the shading worker off our core while a frame is being made. */\n  private gate: Int32Array | null = null;')
rep('  /** Inner resolution of the display (0 full, 1 two thirds, 2 half), share of late frames, main-thread work per frame, refresh interval. */\n  level = 0; private late = 0; private busy = 6; private best = 16.7;','  /** Inner resolution of the display (0 full, 1 two thirds, 2 half), share of late frames, what a frame costs this thread including the browser\'s own part of it, refresh interval, canvas resolution kept. */\n  level = 0; private late = 0; private busy = 6; private best = 16.7; private fit = 1;')
rep('  private div = 1; private fine2 = 1; private divT = 0; private failT = -1e9; private failAt = 0;','  private div = 1; private fine2 = 1; private divT = 0; private failT = -1e9; private failAt = 0; private hold = 6000;\n  private gaps: number[] = []; private low: number[] = []; private tail = new MessageChannel(); private began = 0; private mapT = 0;')
rep('''    this.sound.vol = this.ui.set.vol;
  }

  // ── start-up''','''    this.sound.vol = this.ui.set.vol;
    // a message sent from a frame arrives once the browser has taken that frame over: only then is its real cost known
    this.tail.port1.onmessage = () => { const ms = (this.cost[2] = performance.now() - this.began); this.busy += (Math.min(ms, 50) - this.busy) * 0.1; if (this.gate) { Atomics.store(this.gate, 0, 0); Atomics.notify(this.gate, 0); } };
  }

  // ── start-up''')
rep('''const n = clamp(Number(q.get("threads")) || (this.gpu ? Math.min(3, hc - 1) : hc <= 2 ? 1 : hc <= 4 ? 2 : hc <= 6 ? 3 : 4), 1, 6); this.small = hc <= 2 && !this.gpu;''','''this.cores = hc; this.lite = this.ui.touch || Math.min(innerWidth, innerHeight) < 500;
      // The page and the browser's compositor keep a core each. Phones have few fast ones, so they shade with one or two workers whatever they report.
      const n = clamp(Number(q.get("threads")) || (this.gpu ? Math.min(3, hc - 1) : hc <= 2 ? 1 : this.lite ? (hc <= 5 ? 1 : 2) : hc <= 4 ? 2 : hc <= 6 ? 3 : 4), 1, 6); this.small = hc <= 2 && !this.gpu; this.spare = this.gpu || q.has("threads") ? 0 : clamp(hc - 2 - n, 0, 3);
      const isolated = typeof SharedArrayBuffer !== "undefined" && (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated === true, few = hc <= 2 || (this.lite && hc <= 4);
      this.gate = isolated && !this.gpu && few && q.get("gate") !== "0" ? new Int32Array(new SharedArrayBuffer(4)) : null;''')
rep('sky: this.small, plain }); link(h, ports);','sky: this.small, plain, gate: this.gate }); link(h, ports);')
rep('sky: true, plain, ports: priv }, priv);','sky: true, plain, ports: priv, gate: this.gate }, priv);')
rep('this.fine2 = 0.7; // phones start light and earn more','this.fine2 = 0.6; // phones start light and earn more')
rep('this.hush = this.small ? Number(q.get("hush") ?? 2) : 0;\n      this.scene = new Scene(this.vc); if (this.viewer) this.scene.preload(this.viewer);','this.hush = this.small && !this.gate ? Number(q.get("hush") ?? 2) : 0;\n      this.ink = this.viewer?.ink ?? null; this.scene = new Scene(this.ink ?? this.vc, this.ink ? null : this.vc); if (this.viewer) this.scene.preload(this.viewer);')
rep('''    const b = (this.built = await buildWorld(this.small ? this.pool : [...this.pool, this.aux], this.baker, seed, (prog, msg) => { if (prog > this.ui.prog) this.put({ prog, msg }); }));''','''    const extra = Array.from({ length: this.spare }, () => new Hand());
    const b = (this.built = await buildWorld([...(this.small ? this.pool : [...this.pool, this.aux]), ...extra], this.baker, seed, (prog, msg) => { if (prog > this.ui.prog) this.put({ prog, msg }); })); for (const h of extra) h.w.terminate();''')
rep('dispose(): void { this.stopped = true;','dispose(): void { this.stopped = true; this.tail.port1.close(); if (this.gate) { Atomics.store(this.gate, 0, 0); Atomics.notify(this.gate, 0); }')
# ── loop
a=s.index('  private loop = (now: number): void => {'); b=s.index('  /** Main-thread milliseconds of the last frame: advancing it and drawing it. */')
s=s[:a]+'''  private loop = (now: number): void => {
    if (this.stopped) return; this.raf = requestAnimationFrame(this.loop); this.refresh(now - this.tick); this.tick = now;
    // Every refresh of the display is used, whatever its rate. Half of them only where a frame does not fit into one: see govern().
    if (this.div > 1 && ++this.skip % this.div) return;
    this.began = 0; this.draw(now, this.best * this.div); if (this.began) this.tail.port2.postMessage(0);
  };
  /** Refresh interval of the display: the shortest gap that keeps coming back over the last few seconds. */
  private refresh(gap: number): void {
    if (gap > 2.5 && gap < 60) this.gaps.push(gap); if (this.gaps.length < 24) return;
    const g = this.gaps.sort((a, b) => a - b), base = g[3] * 1.15; let sum = 0, n = 0; for (const x of g) if (x < base) { sum += x; n++; } this.gaps = [];
    this.low.push(sum / n); if (this.low.length > 12) this.low.shift(); const l = this.low.slice().sort((a, b) => a - b); let t = l[Math.min(1, l.length - 1)];
    for (const hz of RATES) if (Math.abs((t * hz) / 1000 - 1) < 0.05) { t = 1000 / hz; break; }
    this.best = clamp(t, 4, 34);
  }

'''+s[b:]
rep('''  /** Main-thread milliseconds of the last frame: advancing it and drawing it. */
  readonly cost = [0, 0];''','''  /** Main-thread milliseconds of the last frame: advancing it, drawing it, and all of it including the browser's own work. */
  readonly cost = [0, 0, 0];''')
rep('if (title) this.idle = this.idle ? this.busy > 6.5 : this.busy > 9; const half = title && this.idle; if (half && gap < period * 1.7) return;\n    this.last = now;','if (title) this.idle = this.busy > (this.idle ? 0.62 : 0.86) * Math.max(period, 16.6); const half = title && this.idle; if (half && gap < period * 1.7) return;\n    this.began = t0; if (this.gate) Atomics.store(this.gate, 0, 1); this.last = now;')
# ── picture
a=s.index("    const scene: SceneIn = {"); b=s.index("    if (fly && this.mapOn && this.frames % 4 === 0)")
s=s[:a]+'''    const scene: SceneIn = { sim, env, p, painter, VW, VH: vh, world: this.thumb, grid: !this.gpu, cockpit: ck, budget: this.gpu ? 6e6 : [2.6e6, 1.9e6, 1.2e6][this.tier], bolt: b.amp > 0 ? b : null, time: this.time, dt, dpr, holes: title ? this.glass : [] };
    // the pause menu frosts everything, so there is nothing to draw on top
    const covered = this.ui.paused && this.glass.length > 0;
    const veils = (put: (r: number, g: number, b: number, a: number) => void) => { put(150, 160, 170, this.mist * 0.55 * ck); put(4, 6, 9, sim.gStrain * 1.05); if (sim.gStrain > 0.72) put(4, 6, 9, (sim.gStrain - 0.72) * 3); put(190, 14, 10, sim.redout * 0.72); };
    const sideways = this.ui.touch && innerHeight <= 500, upright = innerWidth <= 720 && !sideways;
    const symbols = () => this.hud.draw({ side: sideways ? (this.camPick === VIEW.COCKPIT ? 192 : 206) * dpr : 0, cv: this.ink ? null : c, ink: this.ink, sim, proj: this.scene.proj, VW, VH: vh, dpr, view: this.camPick, time: this.time, cur: this.ui.touch || this.ui.paused || !sim.inp.active ? null : { x: this.mouse.x * dpr, y: this.mouse.y * dpr }, note: this.note, noteT: this.noteT, top: this.ui.touch || upright ? (upright ? 104 : 42) * dpr : 0, hidden: (x, y, d) => { if (!viewer) return false; viewer.probe(x, y); return viewer.dist < d - 70; } });
    if (viewer) {
      // Everything goes into one picture in our own memory, and the browser gets it in one piece: it never has to stroke a line itself.
      const v = viewer, up = slide > 0.999; if (slide > 0.002) this.panel.layout(VW, VH, Math.round(VH * 0.64), dpr, p[P.NI]);
      if (up) { if (this.baked !== this.panel.stamp) { const d = this.panel.still(); this.baked = v.cockpit(d.data, VW, VH, vh) ? this.panel.stamp : -2; } } else { if (this.baked !== -1) { v.cockpit(null); this.baked = -1; } if (vh < VH) v.blank(VW, VH, vh); }
      v.glass = this.glass; v.under = env.sky ? () => this.scene.under(scene, v) : null; v.render(p, VW, vh, this.level, VH);
      if (!covered) { if (ck > 0.5 && env.w.rain > 0.05 && now - this.thumbT > 90) { this.thumbT = now; v.mini(); } this.scene.draw(scene, v); }
      const picture = v.finish();
      if (!covered && fly) { veils((r, g, b2, a) => v.veil(r, g, b2, a)); symbols(); }
      if (!covered && up && this.baked >= 0) { if (env.flash > 0.1) v.veil(207, 220, 255, Math.min(0.3, env.flash * 0.12), true); this.panel.live(v, sim, this.time, env.tod, now); }
      c.putImageData(picture, 0, 0);
      // while the panel rises into view, or where it is too intricate to keep, the canvas still draws it
      if (!covered && slide > 0.002 && this.baked < 0) { const cv = this.el.panel; c.globalAlpha = 1; c.drawImage(cv, 0, Math.round(VH - cv.height + (1 - slide) * 1.12 * cv.height)); this.panel.draw(c, sim, this.time, env.tod, slide, env.flash); }
      if (ps.visibility !== "hidden") ps.visibility = "hidden";
    } else if (this.gpu) {
      this.gpu.draw(p, VW, vh, this.time, this.fine2); const hpx = `${vh / dpr}px`, gs = this.el.gl.style; if (gs.height !== hpx) gs.height = hpx; c.clearRect(0, 0, VW, VH);
      if (!covered) {
        scene.world = this.el.gl; this.scene.draw(scene); if (fly) { veils((r, g, b2, a) => this.scene.veil(r, g, b2, a, VW, vh)); symbols(); }
        // over the GPU's picture the painted panel is its own layer
        if (slide > 0.002) { this.panel.layout(VW, VH, Math.round(VH * 0.64), dpr, p[P.NI]); ps.visibility = "visible"; ps.transform = `translateY(${((1 - slide) * 112).toFixed(1)}%)`; this.panel.draw(c, sim, this.time, env.tod, slide, env.flash); } else if (ps.visibility !== "hidden") ps.visibility = "hidden";
      }
    }
    if (covered) { this.stats(); this.frames++; this.cost[1] = performance.now() - t0 - this.cost[0]; if (!frozen) this.govern(now, gap, period); return; }
'''+s[b:]
rep('    if (fly && this.mapOn && this.frames % 4 === 0) this.map.draw(sim, this.time, dt * 4);','    if (fly && this.mapOn && now - this.mapT > 62) { this.map.draw(sim, this.time, Math.min(0.2, (now - this.mapT) / 1000)); this.mapT = now; }')
rep('const all = performance.now() - t0; this.cost[1] = all - this.cost[0]; if (!frozen) this.govern(now, gap, half ? period * 2 : period, all);','this.cost[1] = performance.now() - t0 - this.cost[0]; if (!frozen) this.govern(now, gap, half ? period * 2 : period);')
# ── thumb is for the canvas path only now
a=s.index("  /** A small copy of the view for the drops on the canopy to refract. */"); b=s.index("  /** Canvas at the display's own resolution:")
s=s[:a]+s[b:]
rep("private thumb = canvas(320, 180);","private thumb = canvas(8);")
a=s.index("  /** Canvas at the display's own resolution:"); b=s.index("  /** Requests new light data whenever sun")
s=s[:a]+'''  /** Pixels of the canvas. The page thread has to fill every one of them on every refresh, so without a GPU phones get what they can fill at 120 Hz; Ultra buys more. */
  private budget(): number {
    const g = this.ui.set.gfx, ultra = g === "ultra", perf = g === "performance";
    if (this.gpu) return this.lite ? (ultra ? 2.4e6 : 1.7e6) : 5.2e6;
    if (this.lite) return ultra ? 1.3e6 : perf ? 4.4e5 : this.cores <= 4 ? 6.2e5 : 8e5;
    return ultra ? 3.8e6 : perf ? 1.4e6 : 2.1e6;
  }
  private measure(): void {
    const w = innerWidth, h = innerHeight, cap = Math.sqrt(this.budget() / (w * h)), k = clamp(Math.min(devicePixelRatio || 1, cap) * this.fit, 0.5, 2.5), v = this.el.view, W = Math.round(w * k), H = Math.round(h * k);
    if (v.width !== W || v.height !== H) { v.width = W; v.height = H; this.VW = W; this.VH = H; this.dpr = W / w; this.baked = -3; }
    this.map.size(this.el.map.clientWidth || 188, Math.max(1, Math.min(2, devicePixelRatio || 1)));
  }

'''+s[b:]
# ── governor
a=s.index("  /**\n   * Smoothness first. Late frames"); b=s.index("  /**\n   * Keeps frames on the display's own rhythm.")
s=s[:a]+'''  /**
   * Smoothness first. What a frame costs this thread is weighed against one refresh of the display. When it does not
   * fit, sharpness goes first, in steps that take effect within a few frames: inner resolution, then canvas
   * resolution. Only when all of that is spent does a fast display get every second refresh; the full rate is tried
   * again after a while, less and less often if it keeps failing. World detail follows how long a pass takes in the
   * background, which never affects the frame rate.
   */
  private govern(now: number, gap: number, period: number): void {
    this.late += ((gap > period * 1.45 ? 1 : 0) - this.late) * 0.07;
    if (++this.gn < 8) return; this.gn = 0; const g = this.ui.set.gfx;
    if (this.gpu) { this.pace(now); this.fx.budget = this.late > 0.3 ? 0.7 : 1; return; }
    // a picture shaded at low density gains nothing from a finer display pass
    const lo = Math.max(g === "performance" ? 1 : 0, this.scale < 0.6 ? 2 : this.scale < 0.8 ? 1 : 0, this.bar), hi = g === "ultra" ? 1 : 2, over = this.late > 0.22 || this.busy > period * 0.88, since = now - this.sizeT, one = this.best * this.div;
    const eased = () => { this.sizeT = now; this.calm = 0; this.late *= 0.35; };
    if (over) {
      this.calm = 0;
      if (this.level < hi) { if (since > 350) { if (since < 6000) { this.bar = this.level + 1; this.barT = now; } this.level++; this.busy *= 0.8; eased(); } }
      else if (this.fit > LEAN && g !== "ultra") { if (since > 900) { this.fit = LEAN; this.busy *= 0.8; eased(); } }
      else if (one < 15 && since > 1200 && (this.late > 0.3 || this.busy > one * 0.92)) { this.div++; this.divT = now; this.hold = Math.min(90000, this.hold * 2); eased(); }
    } else if (this.late < 0.06) {
      if (this.bar && now - this.barT > 25000) this.bar = 0;
      if (this.div > 1 && now - this.divT > this.hold) { this.div--; this.level = hi; eased(); }
      else if (this.busy < period * 0.56 && ++this.calm > 12 && since > 2000 && this.div === 1) { if (this.fit < 1) { if (since > 30000) { this.fit = 1; eased(); } } else if (this.level > lo) { this.level--; eased(); } }
    } else this.calm = 0;
    this.level = clamp(this.level, Math.min(lo, hi), hi); if (g === "ultra") this.fit = 1;
    // detail: a new pass every six to eight refreshes
    const n = this.painter.passes, pf = this.painter.passMs, goal = this.small ? 160 : this.lite ? 120 : 104, sLo = g === "ultra" ? 0.8 : g === "performance" ? 0.4 : 0.46, sHi = g === "performance" ? 0.8 : 1;
    if (n !== this.seen) { this.seen = n; this.scale = clamp(pf > goal * 1.12 ? this.scale * 0.95 : pf < goal * 0.85 ? this.scale * 1.03 : this.scale, sLo, sHi); }
    this.tier = this.late > 0.35 ? 2 : this.late > 0.18 ? 1 : 0; this.fx.budget = [1, 0.8, 0.55][this.tier];
  }

'''+s[b:]
a=s.index("  private pace(now: number, period: number): void {"); b=s.index("  private stats(): void {")
s=s[:a]+'''  private pace(now: number): void {
    const since = now - this.divT, g = this.ui.set.gfx, lo = g === "ultra" ? 0.8 : this.lite ? 0.4 : 0.5, hi = g === "performance" ? 0.7 : 1, over = this.late > 0.24; if (since < 450) return;
    const set = (div: number, k: number) => { this.div = div; this.fine2 = clamp(k, lo, hi); this.divT = now; this.late *= 0.35; };
    if (this.fine2 > hi || this.fine2 < lo) { set(this.div, this.fine2); return; }
    const room = this.best * this.div;
    if (this.busy > room * 0.92 && room < 15) { this.failT = now; this.failAt = 0; set(this.div + 1, this.fine2); }
    else if (over) { if (this.fine2 > lo + 0.01) { this.failT = now; this.failAt = this.fine2; set(this.div, this.fine2 * 0.84); } else if (room < 15) { this.failT = now; set(this.div + 1, this.fine2); } }
    else if (this.late < 0.05 && since > 2500) {
      if (this.div > 1 && this.busy < this.best * (this.div - 1) * 0.75 && now - this.failT > 12000) set(this.div - 1, this.fine2);
      else if (this.fine2 < hi - 0.01 && (this.fine2 * 1.12 < this.failAt * 0.98 || now - this.failT > 15000)) set(this.div, this.fine2 * 1.12);
    }
  }

'''+s[b:]
open(n,"w").write(s)
