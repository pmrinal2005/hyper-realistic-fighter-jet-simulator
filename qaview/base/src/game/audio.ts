// Fully synthesised sound. Continuous beds (engines, wind, rain, buffet) are
// noise loops through moving filters; events are short filtered bursts and tones.
import { clamp, smooth } from "./math";

interface Bed { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode }
export interface Mix {
  rpm: number; ab: number; v: number; brake: number; buffet: number; g: number; rain: number; sea: number; gun: boolean; lock: number; locked: boolean;
  /** 0 none, 1 enemy lock, 2 missile inbound. */
  rwr: number; pull: boolean; stall: boolean; cockpit: number; alive: boolean; time: number;
}

export class Sound {
  on = false;
  vol = 0.7;
  private a: AudioContext | null = null;
  private out!: GainNode;
  private white!: AudioBuffer;
  private brown!: AudioBuffer;
  private b: Record<string, Bed> = {};
  private wh: { o: OscillatorNode; g: GainNode }[] = [];
  private grow!: { o: OscillatorNode; g: GainNode; am: GainNode };
  private tone!: { o: OscillatorNode; g: GainNode };
  private gunG!: GainNode;
  private live = 0;
  private beepT = 0;
  private duck = 1;

  /** Must be called from a user gesture the first time. */
  toggle(on: boolean): void {
    this.on = on;
    if (on && !this.a) this.build();
    if (!this.a) return;
    if (on) void this.a.resume();
    this.out.gain.setTargetAtTime(on ? this.vol * this.duck : 0, this.a.currentTime, 0.06);
  }
  volume(v: number): void { this.vol = v; if (this.a && this.on) this.out.gain.setTargetAtTime(v * this.duck, this.a.currentTime, 0.05); }
  /** Pause menu: fade to near silence without stopping the graph. */
  hush(q: boolean): void { this.duck = q ? 0.05 : 1; this.volume(this.vol); }

  private build(): void {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext, a = (this.a = new C()), n = a.sampleRate * 2;
    this.out = a.createGain(); this.out.gain.value = 0;
    const comp = a.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; this.out.connect(comp); comp.connect(a.destination);
    this.white = a.createBuffer(1, n, a.sampleRate); this.brown = a.createBuffer(1, n, a.sampleRate);
    const w = this.white.getChannelData(0), b = this.brown.getChannelData(0);
    let l = 0; for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; l = (l + 0.02 * w[i]) / 1.02; b[i] = l * 3.4; }
    for (let i = 0; i < 2000; i++) { const t = i / 2000; b[i] = b[i] * t + b[n - 2000 + i] * (1 - t); w[i] = w[i] * t + w[n - 2000 + i] * (1 - t); }
    const bed = (k: string, buf: AudioBuffer, type: BiquadFilterType, f: number, q: number, rate = 1) => {
      const s = a.createBufferSource(), F = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F); F.connect(g); g.connect(this.out); s.start(0, Math.random()); this.b[k] = { g, f: F, s };
    };
    bed("rumble", this.brown, "lowpass", 180, 0.5); bed("jet", this.white, "bandpass", 520, 0.6, 0.7); bed("roar", this.brown, "lowpass", 900, 0.4, 1.35); bed("crackle", this.white, "bandpass", 1500, 1.1, 0.35);
    bed("wind", this.white, "bandpass", 700, 0.55, 0.8); bed("brake", this.white, "bandpass", 1900, 0.8); bed("buffet", this.brown, "lowpass", 75, 1.6, 0.7); bed("rain", this.white, "highpass", 3200, 0.3); bed("sea", this.white, "bandpass", 1200, 0.4, 0.6); bed("suit", this.white, "bandpass", 2600, 2.2);
    for (const k of [1, 1.507]) { const o = a.createOscillator(), g = a.createGain(), F = a.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = 900 * k; F.type = "bandpass"; F.frequency.value = 2600; F.Q.value = 1.4; g.gain.value = 0; o.connect(F); F.connect(g); g.connect(this.out); o.start(); this.wh.push({ o, g }); }
    // seeker growl with amplitude flutter
    { const o = a.createOscillator(), g = a.createGain(), am = a.createGain(), lf = a.createOscillator(), F = a.createBiquadFilter(); o.type = "square"; o.frequency.value = 240; F.type = "lowpass"; F.frequency.value = 900; am.gain.value = 0.6; lf.frequency.value = 17; const d = a.createGain(); d.gain.value = 0.4; lf.connect(d); d.connect(am.gain); g.gain.value = 0; o.connect(F); F.connect(am); am.connect(g); g.connect(this.out); o.start(); lf.start(); this.grow = { o, g, am }; }
    { const o = a.createOscillator(), g = a.createGain(); o.type = "triangle"; o.frequency.value = 980; g.gain.value = 0; o.connect(g); g.connect(this.out); o.start(); this.tone = { o, g }; }
    // rotary cannon: one loop of a hundred shots a second
    const sr = a.sampleRate, len = Math.round(sr * 0.5), gb = a.createBuffer(1, len, sr), d = gb.getChannelData(0), per = sr / 100;
    for (let i = 0; i < len; i++) { const t = (i % per) / per; d[i] = ((Math.random() * 2 - 1) * Math.exp(-t * 7) * 0.8 + Math.sin((i / sr) * 6.283 * 100) * 0.42 + Math.sin((i / sr) * 6.283 * 50) * 0.3) * 0.9; }
    const s = a.createBufferSource(), F = a.createBiquadFilter(); s.buffer = gb; s.loop = true; F.type = "lowpass"; F.frequency.value = 3600; this.gunG = a.createGain(); this.gunG.gain.value = 0; s.connect(F); F.connect(this.gunG); this.gunG.connect(this.out); s.start();
  }

  private burst(o: { b?: boolean; type?: BiquadFilterType; f0: number; f1?: number; q?: number; d: number; g: number; at?: number; pan?: number; when?: number; rate?: number; hold?: number }): void {
    const a = this.a; if (!a || !this.on || this.live > 26 || o.g < 0.004) return;
    const t = a.currentTime + (o.when ?? 0), s = a.createBufferSource(), F = a.createBiquadFilter(), g = a.createGain();
    s.buffer = o.b ? this.brown : this.white; s.loop = true; s.playbackRate.value = o.rate ?? 1; F.type = o.type ?? "lowpass"; F.Q.value = o.q ?? 0.6; F.frequency.setValueAtTime(o.f0, t); F.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 ?? o.f0), t + o.d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.g, t + (o.at ?? 0.006)); if (o.hold) g.gain.setValueAtTime(o.g, t + o.hold); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    s.connect(F); F.connect(g); this.place(g, o.pan ?? 0); this.live++; s.onended = () => { this.live--; g.disconnect(); }; s.start(t, Math.random()); s.stop(t + o.d + 0.03);
  }
  private beep(f0: number, d: number, g: number, o: { type?: OscillatorType; f1?: number; pan?: number; when?: number } = {}): void {
    const a = this.a; if (!a || !this.on || this.live > 28) return;
    const t = a.currentTime + (o.when ?? 0), s = a.createOscillator(), G = a.createGain(); s.type = o.type ?? "sine"; s.frequency.setValueAtTime(f0, t); if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    G.gain.setValueAtTime(0.0001, t); G.gain.exponentialRampToValueAtTime(g, t + 0.008); G.gain.setValueAtTime(g, t + d * 0.6); G.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(G); this.place(G, o.pan ?? 0); this.live++; s.onended = () => { this.live--; G.disconnect(); }; s.start(t); s.stop(t + d + 0.03);
  }
  private place(g: GainNode, pan: number): void { const a = this.a!; if (Math.abs(pan) > 0.02 && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.out); } else g.connect(this.out); }

  /** Event sounds. d = metres from the listener, already used for delay by the caller. */
  play(n: string, k = 1, pan = 0, d = 0, when = 0): void {
    if (!this.on || !this.a) return;
    const v = k / (1 + (d / 420) ** 1.25), far = clamp(1 - d / 5000, 0.12, 1), o = { pan, when };
    switch (n) {
      case "gun": this.burst({ ...o, f0: 2600 * far, f1: 900, d: 0.12, g: 0.4 * v }); break;
      case "launch": this.burst({ ...o, type: "bandpass", f0: 420, f1: 2600, d: 0.5, g: 0.9 * v, q: 0.7 }); this.burst({ ...o, type: "highpass", f0: 900, f1: 300, d: 2.1, g: 0.42 * v, at: 0.12 }); this.burst({ ...o, b: true, f0: 160, f1: 60, d: 0.7, g: 1.1 * v }); break;
      case "flare": for (let i = 0; i < 4; i++) { this.burst({ pan: pan + (i & 1 ? 0.2 : -0.2), when: when + i * 0.075, type: "bandpass", f0: 1300, f1: 500, d: 0.09, g: 0.75 * v }); } this.burst({ ...o, type: "highpass", f0: 4200, d: 1.2, g: 0.16 * v, at: 0.1 }); break;
      case "burst": this.burst({ ...o, f0: 5200 * far, f1: 120, d: 0.9, g: 1.25 * v }); this.burst({ ...o, b: true, f0: 190, f1: 40, d: 1.8, g: 1.5 * v }); break;
      case "explode": this.burst({ ...o, f0: 7000 * far, f1: 200, d: 0.3, g: 1.5 * v }); this.burst({ ...o, b: true, f0: 420, f1: 34, d: 3.4, g: 2.3 * v, at: 0.02 }); this.beep(62, 1.3, 0.75 * v, { ...o, f1: 24 }); break;
      case "break": this.burst({ ...o, type: "bandpass", f0: 2400, f1: 420, q: 3, d: 0.75, g: 1.1 * v }); this.burst({ ...o, b: true, f0: 300, f1: 50, d: 1.5, g: 1.5 * v }); break;
      case "scrape": for (let i = 0; i < 7; i++) this.burst({ pan, when: when + i * 0.19, type: "bandpass", f0: 1500 + Math.random() * 2300, f1: 700 + Math.random() * 900, q: 7, d: 0.32, g: 0.85 * v }); this.burst({ ...o, b: true, f0: 240, f1: 70, d: 1.9, g: 1.6 * v }); break;
      case "splash": this.burst({ ...o, type: "bandpass", f0: 1500, f1: 380, q: 0.4, d: 2.2, g: 1.3 * v, at: 0.03 }); this.burst({ ...o, b: true, f0: 110, f1: 32, d: 2.8, g: 2.3 * v, at: 0.05 }); break;
      case "boom": this.burst({ ...o, f0: 2600, f1: 50, d: 0.24, g: 1.3 * v }); this.burst({ pan, when: when + 0.11, f0: 1900, f1: 40, d: 0.5, g: 1.1 * v }); break;
      case "roll": this.burst({ ...o, type: "bandpass", f0: 420, f1: 1500, q: 1.2, d: 0.5, g: 0.42 * v, at: 0.2 }); break;
      case "evade": this.burst({ ...o, type: "bandpass", f0: 2800, f1: 240, q: 1.1, d: 0.75, g: 0.95 }); this.beep(1320, 0.12, 0.13); this.beep(1760, 0.18, 0.13, { when: 0.1 }); break;
      case "hit": this.burst({ ...o, type: "bandpass", f0: 1100, f1: 260, q: 2, d: 0.24, g: 1.15 }); this.burst({ ...o, b: true, f0: 260, f1: 60, d: 0.35, g: 1.2 }); break;
      case "ping": this.beep(2300 + Math.random() * 900, 0.075, 0.16, { type: "triangle", f1: 1500 }); break;
      case "confirm": this.beep(880, 0.09, 0.16, { type: "triangle" }); this.beep(1175, 0.18, 0.16, { type: "triangle", when: 0.1 }); break;
      case "arm": this.burst({ type: "bandpass", f0: 2100, f1: 900, q: 4, d: 0.07, g: 0.35 }); break;
      case "click": this.burst({ type: "bandpass", f0: 3000, f1: 1800, q: 5, d: 0.035, g: 0.3 }); break;
      case "flyby": this.burst({ ...o, type: "bandpass", f0: 1500, f1: 260, q: 0.8, d: 1.5, g: 1.25 * k, at: 0.35 }); this.burst({ ...o, b: true, f0: 520, f1: 90, d: 1.9, g: 1.7 * k, at: 0.4 }); break;
      case "thunder": for (let i = 0; i < 4; i++) this.burst({ pan: pan + (Math.random() - 0.5) * 0.7, when: when + i * (0.25 + Math.random() * 0.4), b: true, f0: (260 + Math.random() * 200) * far, f1: 38, d: 2 + Math.random() * 2, g: 1.7 * k, at: 0.05 + i * 0.05 }); break;
    }
  }

  update(m: Mix): void {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime, on = m.alive ? 1 : 0, muff = 1 - 0.35 * m.cockpit, set = (k: string, g: number, f?: number) => { const b = this.b[k]; b.g.gain.setTargetAtTime(g, t, 0.07); if (f) b.f.frequency.setTargetAtTime(f, t, 0.08); };
    set("rumble", (0.32 + m.rpm * 0.5 + m.ab * 0.6) * on, 110 + m.rpm * 170 + m.ab * 110); set("jet", (0.05 + m.rpm * 0.12) * on * muff, 320 + m.rpm * 640);
    set("roar", m.ab * 0.95 * on, 520 + m.ab * 900); set("crackle", m.ab * (0.13 + 0.12 * Math.abs(Math.sin(m.time * 37) * Math.sin(m.time * 23))) * on * muff);
    set("wind", clamp(m.v / 420, 0, 1.2) ** 1.6 * 0.4 * on, 380 + m.v * 3.4); set("brake", m.brake * 0.34 * on, 1300 + m.v * 3); set("buffet", m.buffet * (0.9 + 0.5 * Math.sin(m.time * 61)) * on, 60 + 35 * m.buffet);
    set("rain", m.rain * (0.1 + 0.14 * m.cockpit)); set("sea", m.sea * 0.3 * on); set("suit", smooth(4.5, 7.5, m.g) * 0.13 * on * (0.4 + 0.6 * m.cockpit));
    this.wh.forEach((w, i) => { w.o.frequency.setTargetAtTime((620 + m.rpm * 1500) * (i ? 1.507 : 1), t, 0.12); w.g.gain.setTargetAtTime((0.018 + m.rpm * 0.03) * on * muff, t, 0.1); });
    this.gunG.gain.setTargetAtTime(m.gun ? 0.75 * muff : 0, t, m.gun ? 0.012 : 0.05);
    this.grow.o.frequency.setTargetAtTime(210 + m.lock * 330, t, 0.05); this.grow.g.gain.setTargetAtTime(m.lock > 0.03 && !m.locked ? 0.05 + m.lock * 0.05 : 0, t, 0.04); this.tone.g.gain.setTargetAtTime(m.locked ? 0.1 : 0, t, 0.03);
    if (m.time > this.beepT) {
      if (m.rwr === 2) { this.beep(1480, 0.055, 0.17, { type: "square" }); this.beepT = m.time + 0.105; } else if (m.pull) { this.beep(740, 0.14, 0.2, { type: "triangle", f1: 1110 }); this.beepT = m.time + 0.3; }
      else if (m.rwr === 1) { this.beep(1050, 0.08, 0.1, { type: "square" }); this.beepT = m.time + 0.42; } else if (m.stall) { this.beep(420, 0.18, 0.13, { type: "square" }); this.beepT = m.time + 0.24; }
    }
  }
}
