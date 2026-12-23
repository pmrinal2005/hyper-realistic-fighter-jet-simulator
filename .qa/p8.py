def E(f,rs):
    s=open(f).read()
    for a,b in rs:
        assert a in s,(f,a[:90]); s=s.replace(a,b,1)
    open(f,'w').write(s)
D='/home/user/sandbox/src/game/'
E(D+'engine.ts',[
("    const div = Math.max(1, Math.round(13.4 / this.best)); if (div > 1 && ++this.skip % div) return; // fast displays get an even divisor\n    this.draw(now, this.best * div);",
"""    // every refresh of the display is used, up to about 150 a second; an even divisor of it only where a frame would not fit
    const div = Math.max(this.div, Math.ceil(6.4 / this.best - 0.05), 1); if (div > 1 && ++this.skip % div) return;
    this.draw(now, this.best * div);"""),
("  private tier = 0; private gn = 0;","  /** Refreshes per frame, share of the full resolution the GPU shades at, and when either last changed or failed. */\n  private div = 1; private fine2 = 1; private divT = 0; private failT = -1e9; private failAt = 0;\n  private tier = 0; private gn = 0;"),
("    if (this.gpu) { this.fx.budget = this.late > 0.3 ? 0.7 : 1; return; }\n","""    this.pace(now, period);
    if (this.gpu) { this.fx.budget = this.late > 0.3 ? 0.7 : 1; return; }
"""),
("goal = this.small ? 120 : 92,","goal = this.small ? 150 : 104,"),
("  private stats(): void {","""  /**
   * Keeps frames on the display's own rhythm. A GPU that falls behind shades fewer pixels first; only when that is
   * exhausted, or the page thread itself cannot keep up, does a fast display get every second refresh.
   */
  private pace(now: number, period: number): void {
    const since = now - this.divT, g = this.ui.set.gfx, lo = g === "ultra" ? 0.8 : 0.5, hi = g === "performance" ? 0.7 : 1, over = this.late > 0.24; if (since < 450) return;
    const set = (div: number, k: number) => { this.div = div; this.fine2 = clamp(k, lo, hi); this.divT = now; this.late *= 0.35; };
    if (this.fine2 > hi || this.fine2 < lo) { set(this.div, this.fine2); return; }
    const room = this.best * this.div;
    if (this.busy > room * 0.82 && room < 15 && this.div < 4 && (this.gpu || this.level >= (g === "ultra" ? 1 : 2))) { this.failT = now; this.failAt = 0; set(this.div + 1, this.fine2); }
    else if (this.gpu && over) { if (this.fine2 > lo + 0.01) { this.failT = now; this.failAt = this.fine2; set(this.div, this.fine2 * 0.84); } else if (room < 15 && this.div < 4) { this.failT = now; set(this.div + 1, this.fine2); } }
    else if (!this.gpu && over && this.level >= (g === "ultra" ? 1 : 2) && room < 15 && since > 1500) { this.failT = now; set(this.div + 1, this.fine2); }
    else if (this.late < 0.05 && since > 2500) {
      if (this.div > 1 && this.busy < this.best * (this.div - 1) * 0.6 && now - this.failT > 12000) set(this.div - 1, this.fine2);
      else if (this.gpu && this.fine2 < hi - 0.01 && (this.fine2 * 1.12 < this.failAt * 0.98 || now - this.failT > 15000)) set(this.div, this.fine2 * 1.12);
    }
    void period;
  }

  private stats(): void {"""),
("if (this.gpu) { this.gpu.draw(p, VW, vh, this.time);","if (this.gpu) { this.gpu.draw(p, VW, vh, this.time, this.fine2);"),
("cap = Math.sqrt((this.gpu ? 5.2e6 : 3.8e6) / (w * h))","cap = Math.sqrt((this.ui.touch ? (this.gpu ? 2.4e6 : 1.25e6) : this.gpu ? 5.2e6 : 3.8e6) / (w * h))"),
("      this.painter = new Painter(","      if (this.gpu && this.ui.touch) this.fine2 = 0.7; // phones start light and earn more\n      this.painter = new Painter("),
])
E(D+'gpu.ts',[
("  draw(p: Float64Array, VW: number, vh: number, time: number): void {\n    const gl = this.gl, W = p[P.W], H = p[P.H],","  /** `k`: share of the display's resolution to shade at; the page stretches the result. */\n  draw(p: Float64Array, VW: number, vh: number, time: number, k = 1): void {\n    const gl = this.gl, W = Math.max(64, Math.round(p[P.W] * k)), H = Math.max(64, Math.round(p[P.H] * k)),"),
("    this.u.set(p);\n","    this.u.set(p); this.u[P.W] = W; this.u[P.H] = H; this.u[P.FOC] = (p[P.FOC] * W) / p[P.W];\n"),
])
E('/home/user/sandbox/native/patrol.c',[("dev < d * 0.0014f || top == 0 ? 2 : dev < d * 0.0038f","dev < d * 0.0016f || top <= 0.03f ? 2 : dev < d * 0.0045f")])
E('/home/user/sandbox/native/build.mjs',[("//   apt-get install clang lld && node native/build.mjs","//   apt-get install clang lld && node native/build.mjs\n// Without root, `pip install ziglang` brings the same tools: put wrappers for\n// `zig clang` and `zig wasm-ld` on the PATH under the names clang and wasm-ld.")])
