// The conductor: loads the world, runs the frame pipeline, feeds input to the
// simulation, schedules light bakes, governs resolution and speaks to the UI.
import { canvas, type Cv } from "./art";
import { skySample } from "./atmosphere";
import { Sound } from "./audio";
import { CGAIN, CH, CN, cloudProfile, CTILE } from "./bake";
import { Camera, VIEW } from "./camera";
import { ACCENTS, BIOMES, FRIEND, TIMES, WORLD } from "./config";
import { buildWorld, Hand, type Built } from "./crew";
import { Env, P, type SkyPack } from "./env";
import { Fx, LS, MAXL } from "./fx";
import { GpuWorld } from "./gpu";
import { FT, Hud, KT } from "./hud";
import { paintLivery, PART } from "./jetMesh";
import { clamp, DEG, mulberry, smooth, wrapD, wrapW } from "./math";
import { MiniMap } from "./minimap";
import { sharedMemory } from "./native";
import { Net, type Peer, type RoomCfg, type Welcome, type Wire } from "./net";
import { Painter } from "./painter";
import { Panel } from "./panel";
import type { SkyMeta } from "./cpuCore";
import { J, JOB } from "./raster";
import { Scene, type Bolt } from "./scene";
import { DS, KIND, MF, MJ, MS, ND, NM, Sim, ST } from "./sim";

export interface Settings {
  region: number;
  /** -1 = auto-cycle, for both. */
  weather: number; time: number;
  bots: number; skill: number; gcas: boolean; wing: boolean; gfx: "auto" | "ultra" | "performance"; name: string; vol: number;
}
export interface Row { name: string; color: string; kind: string; kills: number; deaths: number; me: boolean }
export interface Ui {
  phase: "load" | "title" | "fly"; prog: number; msg: string; error: string; paused: boolean; view: number; touch: boolean; sound: boolean; fade: boolean;
  set: Settings; seed: number; room: string; count: number; link: string; feed: { id: number; text: string; color: string }[]; roster: Row[] | null;
  msl: number; flares: number; ammo: number; hull: number; kt: number; mach: number; alt: number; kills: number; fps: number; res: string; gpu: boolean; down: boolean; map: boolean;
}
export interface Dom { root: HTMLElement; world: Cv; gl: Cv; view: Cv; panel: Cv; map: Cv }

const lin = (hex: string): number[] => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const ACC = ACCENTS.map(lin), FRI = lin(FRIEND);
const PIVOT: Record<number, number[]> = {
  [PART.WING_L]: [-4, 0, 2.2], [PART.WING_R]: [4, 0, 2.2], [PART.FIN_L]: [-2.2, 1.7, 5.2], [PART.FIN_R]: [2.2, 1.7, 5.2], [PART.STAB_L]: [-2.9, 0, 7.4], [PART.STAB_R]: [2.9, 0, 7.4],
  [PART.NOZZLE]: [0, 0, 7.4], [PART.CANOPY]: [0, 1, -5.2], [PART.FLAP_L]: [-4, 0, 4.4], [PART.FLAP_R]: [4, 0, 4.4],
};
const SHARD = [PART.FLAP_L, PART.STAB_R, PART.FIN_L];
const START_AUTO = 16.4;
/** Slots: 0 player, 1-8 bots, 9 wingman, 10+ remote pilots. */
const REMOTE0 = 10;

export class Engine {
  readonly ui: Ui;
  private subs = new Set<() => void>();
  private ver = 0;
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = (): number => this.ver;
  private put(p: Partial<Ui>): void { Object.assign(this.ui, p); this.ver++; for (const f of this.subs) f(); }

  // world and simulation
  private pool: Hand[] = [];
  private baker!: Hand;
  private skyHand: Hand | null = null;
  private built!: Built;
  sim!: Sim;
  readonly env = new Env();
  readonly cam = new Camera();
  private fx = new Fx(MJ);
  private painter!: Painter;
  private scene!: Scene;
  private hud = new Hud();
  private panel: Panel;
  private map: MiniMap;
  readonly sound = new Sound();
  private gpu: GpuWorld | null = null;
  // frame state
  private vc: CanvasRenderingContext2D;
  readonly p = new Float64Array(P.SIZE);
  private fwd = this.p.subarray(9, 12);
  private jobs = new Float32Array(60 * JOB);
  private VW = 0; private VH = 0; private vh = 0; private dpr = 1;
  /** World detail as a fraction of the display resolution. */
  scale = 0.6;
  /** Output resolution of the world layer, background milliseconds per worker and frame, share of missed refreshes, refresh interval. */
  private outS = 1; private budget = 7; private slip = 0; private pace = 16.7; private best = 16.7; private ease = 0;
  private tier = 0; private gn = 0; private frames = 0; private fpsT = 0;
  /** 0 idle, 1 with the workers, 2 ready to show. */
  private flight = 0; private last = 0; private tick = 0; private raf = 0; private dirty = 4; private drawn = 0; private jump = true;
  private skyRun = false; private skyT = 0; private skyMs = 60; private lutNew = true;
  time = 0;
  private dt = 0.016;
  private stopped = false;
  // light bakes
  private skyBusy = false; private sunBusy = false; private cldBusy = false; private skyNew = false; private snapEx = true;
  private sunDir = [0, 0, 0]; private cldKey = [9, 9, 9, 9, 9, 9]; private thr = new Float32Array(CH); private amb = new Float32Array(CH);
  private tod0 = START_AUTO; private wx0 = 1;
  // events
  private bolt: Bolt = { seg: new Float32Array(90 * 7), n: 0, t: 9, amp: 0 }; private boltK = -1; private flashK = 0; private note = ""; private noteT = 9; private near = new Float32Array(MJ).fill(1e9); private mist = 0; private lastT = 0; private lastS = 0; private feedN = 0;
  // input
  private mouse = { x: 0, y: 0, l: false, lt: 0, burn: false }; private keys = new Set<string>(); private btn = { boost: false, gun: false, brake: false }; private stick: { id: number; x: number; y: number; mx: number; my: number } | null = null; private off: (() => void)[] = []; private since = 0; private mapOn = true; private camPick: number = VIEW.CHASE;
  // multiplayer
  private net: Net | null = null; private slots = new Map<number, number>(); private hostId = 0; private sendT = 0; private botT = 0;

  constructor(private el: Dom, set: Partial<Settings>) {
    const touch = matchMedia("(pointer: coarse)").matches;
    this.ui = {
      phase: "load", prog: 0, msg: "Starting engines", error: "", paused: false, view: VIEW.CHASE, touch, sound: false, fade: false,
      set: { region: 7, weather: 1, time: 3, bots: 3, skill: 1, gcas: false, wing: false, gfx: "auto", name: "", vol: 0.7, ...set },
      seed: Number(new URLSearchParams(location.search).get("seed")) || 20260, room: "", count: 1, link: "", feed: [], roster: null,
      msl: 15, flares: 6, ammo: 520, hull: 100, kt: 0, mach: 0, alt: 0, kills: 0, fps: 60, res: "", gpu: false, down: false, map: true,
    };
    this.vc = el.view.getContext("2d")!;
    this.panel = new Panel(el.panel); this.map = new MiniMap(el.map);
    this.sound.vol = this.ui.set.vol;
  }

  // ── start-up ───────────────────────────────────────────────────────────────
  async boot(): Promise<void> {
    try {
      // strip workers leave one hardware thread for the page and the compositor; the sky thread is mostly asleep
      const q = new URLSearchParams(location.search), hc = navigator.hardwareConcurrency || 4, n = clamp(Number(q.get("threads")) || (hc <= 2 ? 2 : hc - 1), 2, 6), plain = q.get("simd") === "0", bad = (why: string) => this.put({ error: `A background worker failed: ${why}` });
      this.pool = Array.from({ length: n }, () => new Hand(bad)); this.baker = new Hand(bad);
      // A hardware GPU takes over the world when there is one; everything else stays identical.
      this.gpu = q.get("gpu") === "0" ? null : GpuWorld.create(this.el.gl, q.get("gpu") === "1");
      if (this.gpu) { const ch = new MessageChannel(); this.gpu.listen(ch.port1); await this.baker.call({ k: "peers", ports: [] }); void this.baker.call({ k: "raw", port: ch.port2 }, [ch.port2]); }
      else {
        const mem = q.get("shared") === "0" ? null : sharedMemory(n), ports: MessagePort[] = [], priv: MessagePort[] = [], link = (h: Hand, to: MessagePort[]) => { const ch = new MessageChannel(); void h.call({ k: "peer", port: ch.port1 }, [ch.port1]); to.push(ch.port2); };
        this.skyHand = new Hand(bad);
        this.pool.forEach((h, i) => { void h.call({ k: "strip", mem, i, plain }); link(h, ports); if (!mem) link(h, priv); });
        void this.skyHand.call({ k: "skyinit", mem, n, plain, ports: priv }, priv); link(this.skyHand, ports);
        await this.baker.call({ k: "peers", ports, mem }, ports);
      }
      this.el.gl.style.display = this.gpu ? "block" : "none"; this.el.world.style.display = this.gpu ? "none" : "block";
      const livery = paintLivery().data;
      for (const h of this.pool) void h.call({ k: "livery", px: livery });
      this.painter = new Painter(this.pool, this.el.world);
      this.scene = new Scene(this.vc);
      this.put({ gpu: !!this.gpu });
      this.listen();
      await this.load(this.ui.seed);
      if (this.stopped) return;
      this.put({ phase: "title" });
      this.last = this.tick = performance.now(); this.raf = requestAnimationFrame(this.loop);
    } catch (e) { this.put({ error: e instanceof Error ? e.message : String(e) }); }
  }

  private async load(seed: number): Promise<void> {
    this.put({ phase: "load", seed, prog: 0.01, msg: "Raising mountains" });
    const b = (this.built = await buildWorld(this.skyHand ? [...this.pool, this.skyHand] : this.pool, this.baker, seed, (prog, msg) => { if (prog > this.ui.prog) this.put({ prog, msg }); }));
    this.fx.clear();
    this.sim = new Sim({ height: b.height, climate: b.climate, spawn: b.spawn }, this.env, this.fx, {
      sound: (n, x, y, z, g) => this.sfx(n, x, y, z, g), feed: (t, c) => this.feed(t, c), net: (e) => this.tell(e), flash: (t) => { this.note = t; this.noteT = 0; },
    });
    this.sim.names[0] = this.ui.set.name || "VIPER-1"; this.sim.accent[0] = 255;
    this.sim.cloudFn = (x, y, z) => {
      const w = this.env.w, l = (((y - w.base) / (w.top - w.base)) * CH) | 0; if (l < 0 || l >= CH) return 0;
      const i = Math.floor(((x + this.env.windX) / CTILE) * CN) & (CN - 1), j = Math.floor(((z + this.env.windZ) / CTILE) * CN) & (CN - 1);
      return clamp((b.cloud[(j * CN + i) * CH + l] / 255 - this.thr[l]) * CGAIN, 0, 1);
    };
    this.panel.setTopo(b.topo); this.map.setTopo(b.topo);
    this.environment(true); this.sim.teleport(this.ui.set.region); this.cam.view = VIEW.ORBIT; this.cam.snap(this.sim);
    this.put({ prog: 0.94, msg: "Lighting the scene" });
    this.env.tick(0, this.tod0, this.wx0, seed); this.env.locate(b.climate, this.sim.pos[0], this.sim.pos[2]);
    this.sunDir = [0, 0, 0]; this.cldKey.fill(9);
    this.skyBusy = this.sunBusy = this.cldBusy = false;
    this.cam.update(this.sim, 0.016, 0); this.bakes();
    if (this.gpu) await this.gpu.ready; else await Promise.all(this.pool.map((h) => h.ready));
    const nap = () => new Promise((r) => setTimeout(r, 8)); while (!this.env.sky || this.sunBusy || this.cldBusy) await nap();
    // draw the opening view before the loading screen lifts; the repeats let the compiler warm up and calibrate detail
    this.painter.reset();
    for (let k = 0; k < (this.gpu ? 1 : 3) && !this.stopped; k++) {
      this.jump = true; this.last = performance.now() - 16; this.measure(); this.begin(performance.now()); while ((this.flight as number) === 1) await nap(); this.present();
      if (this.skyHand) { this.skyTick(performance.now(), true); while (this.skyRun) await nap(); if (k > 0) this.scale = clamp(this.scale * Math.sqrt(26 / Math.max(4, this.painter.ms)), 0.46, 1); }
      this.put({ prog: 0.95 + k * 0.02 });
    }
    this.put({ prog: 1 });
  }

  dispose(): void { this.stopped = true; cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.net?.close(); this.sound.toggle(false); for (const h of this.pool) h.w.terminate(); this.skyHand?.w.terminate(); this.baker?.w.terminate(); }

  // ── settings: the title card, the pause menu and rooms all come through here ─
  set(p: Partial<Settings>): void {
    const s = { ...this.ui.set, ...p }, title = this.ui.phase === "title";
    this.put({ set: s });
    try { localStorage.setItem("patrol", JSON.stringify({ ...s })); } catch { /* private mode */ }
    if (p.vol !== undefined) this.sound.volume(p.vol);
    if (p.gfx !== undefined) this.gn = 0;
    if (p.name !== undefined && this.sim) this.sim.names[0] = p.name || "VIPER-1";
    if (!this.sim || this.ui.phase === "load") return;
    this.dirty = 12;
    if (p.region !== undefined) this.warp(p.region);
    const wx = p.weather !== undefined, tm = p.time !== undefined, bt = p.bots !== undefined || p.skill !== undefined;
    if (this.net) {
      if (wx || tm || bt) this.net.setCfg({ ...(wx ? { weather: s.weather < 0 ? 1 : s.weather, weatherAuto: s.weather < 0 } : {}), ...(tm ? { tod: s.time < 0 ? START_AUTO : TIMES[s.time].h, todAuto: s.time < 0 } : {}), ...(bt ? { bots: s.bots, skill: s.skill } : {}), rebase: (tm && s.time < 0) || (wx && s.weather < 0) });
    } else {
      if (wx || tm) this.environment(title || this.ui.paused, wx, tm);
      if ((bt || p.wing !== undefined) && !title) this.sim.setBots(s.bots, s.skill, s.wing);
    }
    this.sim.gcas = s.gcas;
  }
  private environment(snap: boolean, wx = true, tm = true): void {
    const s = this.ui.set, e = this.env;
    if (wx) { e.weatherAuto = s.weather < 0; this.wx0 = s.weather < 0 ? 1 : s.weather; e.setWeather(this.wx0, snap); if (s.weather < 0) e.clock = 0; }
    if (tm) { e.todAuto = s.time < 0; this.tod0 = s.time < 0 ? START_AUTO : TIMES[s.time].h; e.tod = this.tod0; if (s.time < 0) e.clock = 0; this.snapEx = true; }
    if (snap) e.tick(0, this.tod0, this.wx0, this.ui.seed);
  }
  /** Jump to a region behind a short fade. */
  private warp(region: number): void {
    this.put({ fade: true }); this.dirty = 14;
    window.setTimeout(() => { this.sim.teleport(region); this.fx.clear(); this.cam.snap(this.sim); this.env.locate(this.built.climate, this.sim.pos[0], this.sim.pos[2]); this.snapEx = true; if (!this.net && this.ui.phase === "fly") { for (let k = 1; k <= 9; k++) if (this.sim.st[k] !== ST.OFF) this.sim.respawnBot(k); } this.dirty = 14; this.put({ fade: false }); }, 190);
  }

  /** Discards this world and builds another from a new seed. */
  async reseed(seed: number): Promise<void> { cancelAnimationFrame(this.raf); while (this.flight === 1 || this.skyRun) await new Promise((r) => setTimeout(r, 8)); this.flight = 0; this.env.sky = null; await this.load(seed); this.last = this.tick = performance.now(); this.put({ phase: "title" }); this.raf = requestAnimationFrame(this.loop); }

  solo(): void {
    const s = this.ui.set; this.sim.online = false; this.sim.isHost = true; this.sim.gcas = s.gcas;
    this.sim.kills.fill(0); this.sim.deaths.fill(0);
    this.sim.setBots(s.bots, s.skill, s.wing);
    this.enter();
  }
  private enter(): void {
    this.sim.inp.active = false; this.sim.orbit = false; this.since = performance.now(); this.camPick = VIEW.CHASE; this.cam.set(VIEW.CHASE); this.mapOn = true; this.sim.place(0, this.sim.pos[0], this.sim.pos[1], this.sim.pos[2], Math.atan2(this.sim.vel[0], -this.sim.vel[2]));
    this.put({ phase: "fly", paused: false, view: VIEW.CHASE, feed: [], error: "", map: true });
    this.sound.play("click");
  }
  title(): void {
    this.net?.close(); this.net = null; this.slots.clear(); const s = this.sim;
    for (let i = 1; i < MJ; i++) s.st[i] = ST.OFF;
    s.online = false; s.isHost = true; s.orbit = false; s.inp.active = false; if (s.st[0] !== ST.FLY) s.spawnAt(0, s.pos[0], s.pos[2], 0);
    this.fx.clear(); this.cam.set(VIEW.ORBIT); this.sound.hush(false); this.environment(true); this.sim.accent[0] = 255; this.dirty = 6;
    this.put({ phase: "title", paused: false, room: "", count: 1, link: "", roster: null, feed: [] });
  }
  pause(on = !this.ui.paused): void {
    if (this.ui.phase !== "fly") return;
    this.sim.orbit = on && !!this.net; this.keys.clear(); this.mouse.l = this.mouse.burn = false; this.btn = { boost: false, gun: false, brake: false }; this.dirty = 6; this.last = performance.now();
    this.sound.hush(on); this.sound.play("click"); this.put({ paused: on, roster: null });
  }
  toggleSound(on = !this.ui.sound): void { this.sound.toggle(on); this.put({ sound: on }); }
  cycleView(): void { if (this.ui.paused) return; const v = (this.camPick = this.camPick === VIEW.COCKPIT ? VIEW.TOP : this.camPick + 1); this.cam.set(v); this.mapOn = v !== VIEW.COCKPIT; this.sim.altHold = this.sim.pos[1]; this.sound.play("click"); this.put({ view: v, map: this.mapOn }); }
  cycleMap(): void { if (this.ui.view === VIEW.COCKPIT) { this.mapOn = !this.mapOn; this.put({ map: this.mapOn }); } else this.map.zoom ^= 1; this.sound.play("click"); }
  action(k: "roll" | "missile" | "flare"): void {
    if (this.ui.phase !== "fly" || this.ui.paused) return;
    const s = this.sim; s.inp.active = true;
    if (k === "roll") s.barrelRoll(0, this.steer().mx || 1); else if (k === "missile") { if (s.msl[0]) s.fireMissile(0); else this.sound.play("click"); } else s.dropFlares(0);
  }
  hold(k: "boost" | "gun" | "brake", on: boolean): void { this.btn[k] = on; if (on) this.sim.inp.active = true; }

  // ── input ──────────────────────────────────────────────────────────────────
  private listen(): void {
    const on = <T extends Event>(t: EventTarget, e: string, f: (e: T) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f as EventListener, o); this.off.push(() => t.removeEventListener(e, f as EventListener, o)); };
    const v = this.el.view, flying = () => this.ui.phase === "fly" && !this.ui.paused, typing = (e: Event) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName ?? "");
    on<MouseEvent>(window, "mousemove", (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (flying() && !this.ui.touch && performance.now() - this.since > 900) this.sim.inp.active = true; });
    on<MouseEvent>(v, "mousedown", (e) => {
      if (!flying()) return; e.preventDefault();
      if (e.button === 0) { this.mouse.l = true; this.mouse.lt = performance.now(); } else if (e.button === 1) this.btn.gun = true; else if (e.button === 2) this.action("missile");
    });
    on<MouseEvent>(window, "mouseup", (e) => { if (e.button === 0 && this.mouse.l) { this.mouse.l = false; if (!this.mouse.burn && flying()) this.action("roll"); this.mouse.burn = false; } else if (e.button === 1) this.btn.gun = false; });
    on(this.el.root, "contextmenu", (e) => e.preventDefault()); on(v, "auxclick", (e) => e.preventDefault());
    on<WheelEvent>(v, "wheel", (e) => { if (flying()) this.sim.inp.thr = clamp(this.sim.inp.thr - Math.sign(e.deltaY) * 0.06, 0.12, 0.86); }, { passive: true });
    on<KeyboardEvent>(window, "keydown", (e) => {
      if (typing(e) || this.ui.phase !== "fly") return;
      const k = e.code;
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (k === "Escape" || k === "KeyP") { this.pause(); return; }
      if (this.ui.paused) return;
      this.keys.add(k);
      if (k === "Space") this.cycleView(); else if (k === "KeyF") this.action("missile"); else if (k === "KeyX") this.action("flare"); else if (k === "KeyM") this.cycleMap(); else if (k === "Tab") this.put({ roster: this.roster() });
      else if (k.startsWith("Arrow")) this.sim.inp.active = true;
    });
    on<KeyboardEvent>(window, "keyup", (e) => { this.keys.delete(e.code); if (e.code === "Tab") this.put({ roster: null }); });
    on(window, "blur", () => { this.keys.clear(); this.mouse.l = this.mouse.burn = false; this.btn = { boost: false, gun: false, brake: false }; if (!this.net && flying()) this.pause(true); });
    on(window, "resize", () => { this.dirty = 6; });
    on(document, "visibilitychange", () => { if (document.hidden && !this.net && flying()) this.pause(true); this.last = performance.now(); });
    // thumb steering: wherever the finger lands becomes the stick centre
    on<TouchEvent>(v, "touchstart", (e) => { if (!flying()) return; e.preventDefault(); const t = e.changedTouches[0]; if (!this.stick) { this.stick = { id: t.identifier, x: t.clientX, y: t.clientY, mx: 0, my: 0 }; this.sim.inp.active = true; } }, { passive: false });
    on<TouchEvent>(v, "touchmove", (e) => { const s = this.stick; if (!s) return; e.preventDefault(); for (const t of Array.from(e.changedTouches)) if (t.identifier === s.id) { s.mx = clamp((t.clientX - s.x) / 72, -1, 1); s.my = clamp((s.y - t.clientY) / 72, -1, 1); } }, { passive: false });
    const lift = (e: TouchEvent) => { const s = this.stick; if (s) for (const t of Array.from(e.changedTouches)) if (t.identifier === s.id) this.stick = null; };
    on<TouchEvent>(v, "touchend", lift); on<TouchEvent>(v, "touchcancel", lift);
  }
  private steer(): { mx: number; my: number } {
    const K = this.keys, kx = (K.has("ArrowRight") ? 1 : 0) - (K.has("ArrowLeft") ? 1 : 0), ky = (K.has("ArrowUp") ? 1 : 0) - (K.has("ArrowDown") ? 1 : 0);
    if (kx || ky) return { mx: kx * 0.8, my: ky * 0.7 };
    const ex = (v: number) => { const a = Math.abs(v); return a < 0.045 ? 0 : Math.sign(v) * Math.min(1, ((a - 0.045) / 0.955) ** 1.28); };
    if (this.ui.touch) return this.stick ? { mx: ex(this.stick.mx), my: ex(this.stick.my) } : { mx: 0, my: 0 };
    const w = innerWidth, h = this.vh / this.dpr, R = Math.min(w, h) * 0.44;
    return { mx: ex((this.mouse.x - w / 2) / R), my: ex((h / 2 - this.mouse.y) / R) };
  }
  private controls(now: number): void {
    const i = this.sim.inp, s = this.steer(), K = this.keys, m = this.mouse;
    if (this.ui.phase !== "fly") { i.active = false; i.boost = i.gun = i.brake = false; return; }
    if (m.l && now - m.lt > 170) m.burn = true;
    i.mx = s.mx; i.my = s.my; i.boost = m.burn || this.btn.boost || K.has("ShiftLeft") || K.has("ShiftRight"); i.gun = this.btn.gun || K.has("KeyC"); i.brake = this.btn.brake || K.has("KeyB");
    i.topDown = this.camPick === VIEW.TOP;
    if (i.topDown) i.bearing = this.ui.touch ? (this.stick ? Math.atan2(this.stick.mx, this.stick.my) : Math.atan2(this.sim.vel[0], -this.sim.vel[2])) : Math.atan2(m.x - innerWidth / 2, innerHeight / 2 - m.y);
  }

  // ── frame pipeline ─────────────────────────────────────────────────────────
  /** Each refresh shows the frame the workers have just finished, then sends them the next one. */
  private loop = (now: number): void => {
    if (this.stopped) return; this.raf = requestAnimationFrame(this.loop);
    const gap = now - this.tick; this.tick = now; if (gap > 1 && gap < 250) { this.pace += (gap - this.pace) * 0.04; this.best = Math.min(this.best + 0.0004, Math.max(4, this.pace)); }
    if (this.flight === 1) { this.slip += (1 - this.slip) * 0.05; return; }
    if (this.pace < 12 && now - this.last < 12.4) return; // fast displays get an even divisor instead of a race
    if (this.flight === 2) this.present();
    this.slip -= this.slip * 0.05;
    this.begin(now);
  };

  /** Main-thread milliseconds of the last frame: advancing it and drawing it. */
  readonly cost = [0, 0];
  private begin(now: number): void {
    const { sim, env, cam, p } = this, frozen = this.ui.paused && !this.net, dt = (this.dt = clamp((now - this.last) / 1000, 0.001, 0.12)), t0 = performance.now();
    // a paused sortie redraws only when something changed, and then barely
    if (frozen && this.dirty <= 0 && now - this.drawn < 700) return;
    this.last = now; this.drawn = now; this.dirty--;
    if (!frozen) {
      this.time += dt; this.noteT += dt; this.controls(now);
      const was = sim.st[0]; sim.advance(dt); if (was === ST.DEAD && sim.st[0] === ST.FLY) this.snapEx = false;
      env.tick(dt, this.tod0, this.wx0, this.ui.seed); this.lightning(dt); this.passes();
      const x = sim.pos[0], z = sim.pos[2]; if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) { const ax = wrapW(x) - x, az = wrapW(z) - z; sim.rebase(ax, az); cam.pos[0] += ax; cam.pos[2] += az; }
      if (this.net) this.beat(now);
    }
    if ((this.frames & 15) === 0) { env.locate(this.built.climate, sim.pos[0], sim.pos[2]); cloudProfile(env.w.cover, env.w.storm, this.thr, this.amb); }
    this.measure();
    cam.side = this.VW > this.VH * 1.15 ? 0.27 : 0;
    cam.update(sim, frozen ? 0.0001 : dt, this.time);
    const k = smooth(0.02, 0.98, cam.cockpit), vh = (this.vh = Math.round(this.VH * (1 - 0.36 * k)));
    const g = this.ui.set.gfx, W = Math.max(400, Math.round((this.VW * this.outS) / 8) * 8), H = Math.round((vh * W) / this.VW), dens = Math.min(1.1, this.scale * (this.VW / W));
    cam.write(p, W, H, sim, this.time, env.w.storm * 0.6 * env.inCloud);
    env.inCloud += ((sim.cloudFn?.(p[0], p[1], p[2]) ?? 0) - env.inCloud) * Math.min(1, dt * 5);
    p[P.GR] = g === "ultra" ? 0.0115 : 0.0145; p[P.CS] = this.scale * this.VW > 1300 ? 6 : 4; p[P.Q] = dens; p[P.FAR] = 42000; p[P.OW] = sim.h(p[0], p[2]) < 0 ? 1 : 0; p[P.SH] = clamp(0.46 - this.scale * 0.34, 0.08, 0.34);
    env.fill(p, this.snapEx ? 0 : dt, p[1], this.fwd);
    Scene.lights(p, sim); this.bakes();
    // the own aircraft is always job 0 when it is in view
    let nj = this.build(), jobs = this.jobs; const foc = (p[P.FOC] * this.VW) / W;
    if (!nj || jobs[J.TAG] !== 0 || jobs[0] !== 0 || sim.st[0] !== ST.FLY) this.painter.drop(); else if (this.painter.reuse(jobs, p, foc, this.VW, vh)) { jobs = jobs.subarray(JOB); nj--; }
    this.flight = 1;
    this.painter.start({ p, W, H, jobs, nj, VW: this.VW, VH: vh, foc, sky: this.skyNew && env.sky ? env.sky.lut : null, world: !this.gpu, glare: this.tier > 1 ? 0 : 0.85, dt, budget: this.budget, cut: this.jump || cam.cut }, () => { this.flight = 2; });
    this.jump = cam.cut = false;
    if (this.skyNew) { this.skyNew = false; this.lutNew = true; this.gpu?.sky(env.sky!); if (this.snapEx) this.snapEx = false; }
    if (!frozen || this.dirty > 0) this.skyTick(now);
    if (!frozen) this.govern();
    this.cost[0] = performance.now() - t0;
  }

  /** Asks the sky thread for fresh cloud around where the camera will be looking. It never gets more than half a core. */
  private skyTick(now: number, force = false): void {
    const h = this.skyHand, p = this.p, s = this.env.sky; if (!h || this.skyRun || !s || (!force && now - this.skyT < Math.max(70, this.skyMs * 2.4))) return;
    const T = (this.skyMs * 1.5 + 60) / 1000, g = this.ui.set.gfx, half = Math.min(1.5, Math.atan(Math.hypot(p[P.W], p[P.H]) / 2 / p[P.FOC]) + 0.13), t0 = performance.now();
    this.skyRun = true; this.skyT = now;
    void h.call({ k: "skyrun", job: { p, ax: this.painter.axis(p, T), half, cell: g === "ultra" ? 0.0046 : g === "performance" || this.tier > 1 ? 0.0078 : 0.006, lut: this.lutNew ? s.lut : null, seq: this.frames } }).then((r) => { this.skyRun = false; if (r.meta) this.painter.sky = r.meta as SkyMeta; this.skyMs += (performance.now() - t0 - this.skyMs) * 0.3; if (this.ui.paused) this.dirty = Math.max(this.dirty, 2); });
    this.lutNew = false;
  }

  private measure(): void {
    const w = innerWidth, h = innerHeight, cap = Math.sqrt((this.gpu ? 5.2e6 : 2.3e6) / (w * h)), dpr = clamp(Math.min(devicePixelRatio || 1, Math.max(cap, 0.8)), 0.8, 2.5), v = this.el.view, W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (v.width !== W || v.height !== H) { v.width = W; v.height = H; this.VW = W; this.VH = H; this.dpr = W / w; }
    this.map.size(this.el.map.clientWidth || 188, Math.max(1, Math.min(2, devicePixelRatio || 1)));
  }

  /** Requests new light data whenever sun, haze, altitude or cloud cover has moved enough to see. */
  private bakes(): void {
    const { env, baker, cldKey: c } = this, w = env.w, s = env.sky, d = env.sun.dir, alt = Math.max(30, this.cam.pos[1]), mie = env.mie();
    if (!this.skyBusy && (!s || Math.abs(((env.tod - s.tod + 36) % 24) - 12) > 0.014 || Math.abs(Math.log(alt / s.alt)) > 0.11 || Math.abs(mie / s.mie - 1) > 0.045)) {
      this.skyBusy = true; void baker.call({ k: "sky", tod: env.tod, alt, mie }).then((r) => { env.sky = r.pack as SkyPack; this.skyBusy = false; this.skyNew = true; this.dirty = Math.max(this.dirty, 3); });
    }
    if (!this.cldBusy && (Math.abs(w.cover - c[0]) > 0.012 || Math.abs(w.storm - c[1]) > 0.03 || Math.abs(w.top - c[2]) > 60 || d[0] * c[3] + d[1] * c[4] + d[2] * c[5] < 0.9996)) {
      this.cldBusy = true; this.cldKey = [w.cover, w.storm, w.top, d[0], d[1], d[2]];
      void baker.call({ k: "clouds", cover: w.cover, storm: w.storm, base: w.base, top: w.top, sigma: 0.0125 * w.dens, dir: [...d] }).then(() => { this.cldBusy = false; this.dirty = Math.max(this.dirty, 3); });
    }
    const q = this.sunDir; if (!this.sunBusy && d[0] * q[0] + d[1] * q[1] + d[2] * q[2] < 0.99988) { this.sunBusy = true; this.sunDir = [...d]; void baker.call({ k: "sun", dir: [...d] }).then(() => { this.sunBusy = false; this.dirty = Math.max(this.dirty, 4); }); }
  }

  /** Raster jobs for every visible airframe, wreck part and missile. */
  private build(): number {
    const { sim, p, jobs: a, env, cam } = this, c = [0, 0, 0], lights = this.fx.lights, inside = cam.cockpit > 0.55; let n = 0;
    const lk = Scene.gain(p), fs = p[P.FM] * Math.exp(-p[1] / 1700) + p[P.MI] * Math.exp(-p[1] / p[P.MH]);
    const add = (kind: number, x: number, y: number, z: number, q: ArrayLike<number>, qi: number, tag: number): number => {
      const dx = wrapD(x - p[0]), dy = y - p[1], dz = wrapD(z - p[2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (n >= 60 || d > 9500 || dx * p[9] + dy * p[10] + dz * p[11] < -13) return -1;
      const o = n++ * JOB; a.fill(0, o, o + JOB);
      a[o] = kind === 0 && d > 240 ? 1 : kind; a[o + J.POS] = dx; a[o + J.POS + 1] = dy; a[o + J.POS + 2] = dz; for (let k = 0; k < 4; k++) a[o + J.Q + k] = q[qi + k];
      if (env.sky) skySample(env.sky.lut, Math.atan2(dx, -dz) - p[P.SZ], Math.max(0.012, Math.asin(clamp(dy / (d + 1), -1, 1))), c);
      for (let k = 0; k < 3; k++) { const t = Math.exp(-d * (p[P.FR + k] * Math.exp(-p[1] / 8000) + fs)); a[o + J.FT + k] = t; a[o + J.FA + k] = c[k] * p[P.EX] * p[P.FG + k] * (1 - t); }
      let sun = 1; if (sim.cloudFn && y < env.w.top && p[P.LD + 1] > 0.04) { let tau = 0; const base = Math.max(y, env.w.base); for (let k = 0; k < 4; k++) { const Y = base + ((env.w.top - base) * (k + 0.5)) / 4, t = (Y - y) / p[P.LD + 1]; if (t < 30000) tau += sim.cloudFn(x + p[P.LD] * t, Y, z + p[P.LD + 2] * t); } sun = Math.exp(-tau * 1.1); }
      a[o + J.SUN] = sun; a[o + J.TAG] = tag;
      for (let k = 0, q2 = 0; k < MAXL; k++, q2 += LS) { if (lights[q2 + 7] <= 0) continue; const ex = wrapD(lights[q2] - x), ey = lights[q2 + 1] - y, ez = wrapD(lights[q2 + 2] - z), e = 1 / (1 + (ex * ex + ey * ey + ez * ez) / (lights[q2 + 6] ** 2)), f = e * e * (lights[q2 + 7] / lights[q2 + 8]); for (let i = 0; i < 3; i++) a[o + J.GLOW + i] += lights[q2 + 3 + i] * f * lk; }
      return o;
    };
    for (let i = 0; i < MJ; i++) {
      const s = sim.st[i]; if (s === ST.OFF || s === ST.DEAD || (i === 0 && inside)) continue;
      const o = add(0, sim.rpos[i * 3], sim.rpos[i * 3 + 1], sim.rpos[i * 3 + 2], sim.rq, i * 4, i); if (o < 0) continue;
      for (let k = 0; k < 5; k++) a[o + J.SURF + k] = sim.surf[i * 5 + k];
      a[o + J.NOZ] = 0.16 * sim.ab[i] - 0.07 * sim.spool[i] * (1 - sim.ab[i]); a[o + J.AB] = sim.ab[i]; a[o + J.HIDE] = sim.hide[i] | ((~sim.msl[i] & 15) << 13);
      const col = sim.accent[i] === 255 ? FRI : ACC[sim.accent[i] % 12]; for (let k = 0; k < 3; k++) a[o + J.ACC + k] = col[k];
      a[o + J.DMG] = clamp(1 - sim.hull[i] / 100, 0, 1);
    }
    const M = sim.mis; for (let i = 0, o = 0; i < NM; i++, o += MS) if (M[o + MF.LIVE]) add(2, M[o], M[o + 1], M[o + 2], M, o + MF.Q, 100 + i);
    const D = sim.deb;
    for (let i = 0, o = 0; i < ND; i++, o += DS) {
      if (D[o + 14] <= 0 || D[o + 13] === 100) continue;
      const part = D[o + 13] > 100 ? SHARD[D[o + 13] - 101] : D[o + 13], j = add(3, D[o], D[o + 1], D[o + 2], D, o + 6, 200 + i); if (j < 0) continue;
      let keep = 1 << part; if (part === PART.WING_L) keep |= 1 << PART.FLAP_L; else if (part === PART.WING_R) keep |= 1 << PART.FLAP_R; else if (part === PART.FIN_L) keep |= 1 << PART.RUD_L; else if (part === PART.FIN_R) keep |= 1 << PART.RUD_R;
      a[j + J.HIDE] = ~keep & 0x1ffff; a[j + J.DMG] = 0.85; const v = PIVOT[part] ?? [0, 0, 0]; for (let k = 0; k < 3; k++) { a[j + J.PIV + k] = v[k]; a[j + J.ACC + k] = 0.2; }
    }
    return n;
  }

  private present(): void {
    this.flight = 0; if (this.stopped) return;
    const e0 = performance.now(); this.painter.assemble();
    const { sim, env, cam, p, vc: c, VW, VH, vh, dpr, painter, dt } = this, fly = this.ui.phase === "fly", ck = cam.cockpit, s = this.el.world.style;
    if (this.gpu) this.gpu.draw(p, VW, vh, this.time);
    const hpx = `${vh / dpr}px`; if (s.height !== hpx) { s.height = hpx; this.el.gl.style.height = hpx; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, VW, VH);
    const b = this.bolt; b.t += dt; b.amp = b.t < 0.5 ? Math.max(0, 1 - b.t * 2) * (0.55 + 0.45 * Math.sin(b.t * 70)) : 0;
    this.scene.draw({ sim, env, p, painter, VW, VH: vh, world: this.gpu ? this.el.gl : this.el.world, grid: !this.gpu, cockpit: ck, budget: this.gpu ? 6e6 : [1.9e6, 1.1e6, 6e5][this.tier], bolt: b.amp > 0 ? b : null, time: this.time, dt, dpr });
    if (fly) {
      const e = this.scene; e.veil(150, 160, 170, this.mist * 0.55 * ck, VW, vh); e.veil(4, 6, 9, sim.gStrain * 1.05, VW, vh); if (sim.gStrain > 0.72) e.veil(4, 6, 9, (sim.gStrain - 0.72) * 3, VW, vh); e.veil(190, 14, 10, sim.redout * 0.72, VW, vh);
      const sc = painter.GW / VW, sr = painter.GH / vh;
      this.hud.draw({ c, sim, proj: this.scene.proj, VW, VH: vh, dpr, view: this.camPick, time: this.time, cur: this.ui.touch || this.ui.paused || !sim.inp.active ? null : { x: this.mouse.x * dpr, y: this.mouse.y * dpr }, note: this.note, noteT: this.noteT, hidden: (x, y, d) => !this.gpu && painter.occD[clamp((y * sr) | 0, 0, painter.GH - 1) * painter.GW + clamp((x * sc) | 0, 0, painter.GW - 1)] < d - 70 });
    }
    const slide = smooth(0.25, 1, ck), ps = this.el.panel.style;
    if (slide > 0.002) { this.panel.layout(VW, VH, Math.round(VH * 0.64), dpr, p[P.NI]); ps.visibility = "visible"; ps.transform = `translateY(${((1 - slide) * 112).toFixed(1)}%)`; this.panel.draw(c, sim, this.time, env.tod, slide, env.flash); } else if (ps.visibility !== "hidden") ps.visibility = "hidden";
    if (fly && this.mapOn && this.frames % 3 === 0) this.map.draw(sim, this.time, dt * 3);
    this.mixer(); this.stats();
    this.frames++; this.cost[1] = performance.now() - e0;
  }

  /**
   * Smoothness first. Missed refreshes shrink the background budget, then the
   * output size. World detail follows how long a background pass takes, aiming
   * for a fresh world every two to three refreshes.
   */
  private govern(): void {
    if (++this.gn < 20) return; this.gn = 0;
    const g = this.ui.set.gfx, over = this.slip > 0.1 || this.pace > this.best * 1.18 || this.pace > 26, calm = this.slip < 0.03 && this.pace < this.best * 1.07;
    this.ease = calm ? this.ease + 1 : 0;
    if (this.gpu) { const lo = g === "ultra" ? 0.8 : 0.5, hi = g === "performance" ? 0.7 : 1; this.outS = clamp(over ? this.outS * 0.92 : this.ease > 8 ? this.outS * 1.03 : this.outS, lo, hi); this.scale = this.outS; this.fx.budget = 1; return; }
    const lo = g === "ultra" ? 0.7 : g === "performance" ? 0.36 : 0.44, hi = g === "performance" ? 0.62 : 1, oLo = g === "ultra" ? 0.85 : g === "performance" ? 0.5 : 0.6, oHi = g === "performance" ? 0.8 : 1, pf = this.painter.passMs / Math.max(16, this.pace);
    if (over) { if (this.budget > 3.5) this.budget -= 0.7; else this.outS -= 0.08; this.ease = -10; } else if (calm) { this.budget = Math.min(10, this.budget + 0.3); if (this.ease > 12) { this.outS += 0.06; this.ease = 0; } }
    this.outS = clamp(this.outS, oLo, oHi);
    this.scale = clamp(pf > 3.4 ? this.scale * 0.93 : pf < 2.3 ? this.scale * 1.035 : this.scale, lo, hi);
    this.tier = this.scale > lo + 0.02 ? 0 : pf > 4.5 ? 2 : 1; this.fx.budget = [1, 0.8, 0.55][this.tier];
  }

  private stats(): void {
    const n = performance.now(), s = this.sim; if (n - this.fpsT < 200) return;
    const f = (this.frames - this.lastS) / ((n - this.fpsT) / 1000); this.fpsT = n; this.lastS = this.frames;
    const u: Partial<Ui> = { msl: s.msl[0], flares: s.flares[0], ammo: s.ammo[0], hull: Math.max(0, Math.round(s.hull[0])), kt: Math.round(s.ias[0] * KT), mach: s.mach[0], alt: Math.round((s.pos[1] * FT) / 100) * 100, kills: s.kills[0], down: s.st[0] !== ST.FLY, fps: this.ui.fps + (f - this.ui.fps) * 0.35, res: `${this.gpu ? this.el.gl.width : Math.round(this.VW * this.scale)} x ${this.gpu ? this.el.gl.height : Math.round(this.vh * this.scale)}` };
    if (this.ui.roster) u.roster = this.roster();
    const old = this.ui.feed; if (old.length && n - this.lastT > 7000) u.feed = old.slice(1), (this.lastT = n);
    this.put(u);
  }
  private roster(): Row[] {
    const s = this.sim, r: Row[] = [];
    for (let i = 0; i < MJ; i++) if (i === 0 || s.st[i] !== ST.OFF) r.push({ name: s.names[i] || "VIPER-1", color: s.accent[i] === 255 ? FRIEND : ACCENTS[s.accent[i] % 12], kind: i === 0 ? "You" : s.kind[i] === KIND.BOT ? "Bot" : s.kind[i] === KIND.WING ? "Wingman" : "Pilot", kills: s.kills[i], deaths: s.deaths[i], me: i === 0 });
    return r.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  }
  private feed(text: string, color = "#d9e7ee"): void { if (this.ui.phase !== "fly") return; this.lastT = performance.now(); this.put({ feed: [...this.ui.feed.slice(-3), { id: ++this.feedN, text, color }] }); }

  // ── weather events and sound ───────────────────────────────────────────────
  private lightning(dt: number): void {
    const e = this.env, w = e.w.storm, b = this.bolt; this.flashK *= Math.exp(-dt * 7.5);
    e.flash = this.flashK + (b.t > 0.13 && b.t < 0.4 ? this.flashK * 1.3 : 0);
    const k = Math.floor(e.clock / 3.3); if (w < 0.4 || k === this.boltK) return;
    this.boltK = k;
    // strikes are seeded by time and map cell, so pilots flying together see the same ones
    const x0 = this.sim.pos[0], z0 = this.sim.pos[2], cx = Math.floor(wrapW(x0) / 8192), cz = Math.floor(wrapW(z0) / 8192), r = mulberry((this.ui.seed ^ (k * 7919) ^ (cx * 131 + cz * 977)) >>> 0);
    if (r() > 0.45 + w * 0.4) return;
    let x = x0 + wrapD((cx + r() * 1.5 - 0.25) * 8192 - wrapW(x0)), z = z0 + wrapD((cz + r() * 1.5 - 0.25) * 8192 - wrapW(z0));
    const top = e.w.base + 900, d = Math.hypot(x - x0, z - z0), dx = (x - x0) / (d + 1);
    e.flashPos = [x, e.w.base + 1700, z]; this.flashK = clamp(2.6 / (1 + (d / 4200) ** 2), 0.25, 2.2); b.t = 0; b.n = 0;
    this.sound.play("thunder", clamp(1.6 - d / 9000, 0.35, 1.4), clamp(dx * this.p[3], -1, 1), 0, Math.min(9, d / 340));
    if (r() < 0.36) { b.t = 9; return; } // sheet flash inside the cloud
    const gy = this.sim.ground(x, z), N = 26, put = (a: number[], q: number[], k2: number) => { if (b.n >= 90) return; const o = b.n++ * 7; for (let i = 0; i < 3; i++) { b.seg[o + i] = a[i]; b.seg[o + 3 + i] = q[i]; } b.seg[o + 6] = k2; };
    let a = [x, top, z];
    for (let i = 1; i <= N; i++) {
      x += (r() - 0.5) * 150; z += (r() - 0.5) * 150; const q = [x, top + ((gy - top) * i) / N, z]; put(a, q, 1);
      if (i > 5 && r() < 0.17) { let f = q; const vx = (r() - 0.5) * 210, vz = (r() - 0.5) * 210; for (let j = 0; j < 7; j++) { const t = [f[0] + vx + (r() - 0.5) * 90, f[1] - 45 - r() * 45, f[2] + vz + (r() - 0.5) * 90]; put(f, t, 0.5); f = t; } }
      a = q;
    }
  }
  private sfx(n: string, x: number, y: number, z: number, g = 1): void {
    if (this.ui.phase !== "fly") return;
    if (x === 0 && y === 0 && z === 0) { this.sound.play(n, g); return; }
    const dx = wrapD(x - this.p[0]), dy = y - this.p[1], dz = wrapD(z - this.p[2]), d = Math.hypot(dx, dy, dz); if (d > 7000) return;
    this.sound.play(n, g, d < 25 ? 0 : clamp((dx * this.p[3] + dy * this.p[4] + dz * this.p[5]) / d, -0.9, 0.9), d, d < 60 ? 0 : d / 340);
  }
  /** Fly-by whoosh the moment something fast starts to recede; canopy mist from a cold-soaked dive. */
  private passes(): void {
    const s = this.sim, p = this.p, e = this.env;
    for (let i = 1; i < MJ; i++) {
      if (s.st[i] !== ST.FLY) { this.near[i] = 1e9; continue; }
      const dx = wrapD(s.pos[i * 3] - p[0]), dy = s.pos[i * 3 + 1] - p[1], dz = wrapD(s.pos[i * 3 + 2] - p[2]), d = Math.hypot(dx, dy, dz), was = this.near[i], rv = Math.hypot(s.vel[i * 3] - s.vel[0], s.vel[i * 3 + 1] - s.vel[1], s.vel[i * 3 + 2] - s.vel[2]);
      if (was < 190 && was > 0 && d > was + 0.4 && rv > 110) { this.sound.play("flyby", clamp(1.3 - was / 200, 0.2, 1), clamp((dx * p[3] + dz * p[5]) / (d + 1), -0.9, 0.9)); this.near[i] = -1; } else if (was >= 0 || d > 700) this.near[i] = d;
    }
    const cold = smooth(-28, -120, s.vel[1]) * e.humidity * smooth(5200, 2400, s.pos[1]); this.mist += ((Math.max(cold, e.inCloud * 0.8)) - this.mist) * Math.min(1, this.dt * (cold > this.mist ? 0.8 : 0.35));
  }
  private mixer(): void {
    const s = this.sim, e = this.env; if (!this.ui.sound) return;
    let rwr = 0; for (let j = 1; j < MJ; j++) if (s.st[j] === ST.FLY && s.tgt[j] === 0 && s.lock[j] > 0.45 && s.hostile(j, 0)) rwr = 1;
    const fly = this.ui.phase === "fly", al = s.st[0] === ST.FLY;
    this.sound.update({ rpm: s.spool[0], ab: s.ab[0], v: s.tas[0], brake: s.brake[0], buffet: s.buf[0] + smooth(5.5, 8.5, s.nz[0]) * 0.4, g: s.nz[0], rain: e.w.rain * (s.pos[1] < e.w.top ? 1 : 0), sea: smooth(90, 12, s.agl[0]) * (s.h(s.pos[0], s.pos[2]) < 0 ? 1 : 0.35), gun: s.firing[0] === 1 && s.ammo[0] > 0 && al, lock: fly && al ? s.lock[0] : 0, locked: fly && al && s.lock[0] >= 1, rwr: fly && al ? (s.inbound > 0 ? 2 : rwr) : 0, pull: fly && al && s.pullUp > 0.5, stall: fly && al && s.aoa[0] > 0.36 && s.ias[0] < 78, cockpit: this.cam.cockpit, alive: al, time: this.time });
  }

  // ── rooms ──────────────────────────────────────────────────────────────────
  async room(create: boolean, code: string): Promise<void> {
    const s = this.ui.set; this.put({ error: "", link: create ? "Opening a room" : `Joining ${code}` });
    const cfg: RoomCfg = { seed: this.ui.seed, biome: s.region, weather: s.weather < 0 ? 1 : s.weather, weatherAuto: s.weather < 0, tod: s.time < 0 ? START_AUTO : TIMES[s.time].h, todAuto: s.time < 0, bots: s.bots, skill: s.skill };
    const net = new Net({
      welcome: (w) => { if (this.net) this.adopt(w); }, join: (q) => { this.peer(q); this.feed(`${q.name} joined`, ACCENTS[q.accent % 12]); }, leave: (id) => this.gone(id), host: (id) => { this.hostId = id; this.sim.isHost = id === this.net?.id; this.feed(this.sim.isHost ? "You are now hosting" : "Host changed"); },
      cfg: (c, clock) => this.shared(c, clock), frame: (f, a) => this.frame(f, a), clock: (c) => { if (Math.abs(c - this.env.clock) > 0.25) this.env.clock = c; },
      link: (l) => { this.put({ link: l === "retry" ? "Reconnecting" : l === "down" ? "Offline" : "" }); if (l === "down") { this.feed("Connection lost. Continuing solo.", "#ffb02e"); this.sim.online = false; this.sim.isHost = true; for (const [id] of this.slots) this.gone(id); this.net = null; } },
    });
    try {
      const w = await net.connect(create, code, s.name, cfg);
      if (w.cfg.seed !== this.built.seed) await this.reseed(w.cfg.seed);
      this.net = net; this.sim.kills.fill(0); this.sim.deaths.fill(0);
      this.adopt(w); this.sim.teleport(w.cfg.biome);
      // stagger arrivals so nobody spawns inside a friend
      const k = w.players.length, a = k * 2.1; this.sim.spawnAt(0, this.sim.pos[0] + Math.sin(a) * k * 420, this.sim.pos[2] + Math.cos(a) * k * 420, a + 3.1, 700); this.cam.snap(this.sim);
      this.enter();
      try { history.replaceState(null, "", `${location.pathname}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(location.search)), room: w.room })}`); } catch { /* sandboxed frame */ }
      if (create) await this.copyLink();
    } catch (e) { net.close(); this.put({ error: e instanceof Error ? e.message : String(e), link: "" }); }
  }
  async copyLink(): Promise<void> { try { const u = new URL(location.href); u.searchParams.set("room", this.ui.room); await navigator.clipboard.writeText(u.toString()); this.feed(`Room ${this.ui.room} link copied`); } catch { this.feed(`Room code ${this.ui.room}`); } }

  private adopt(w: Welcome): void {
    const s = this.sim; s.online = true; s.netId[0] = w.id; s.names[0] = w.name; s.accent[0] = w.accent; this.hostId = w.host; s.isHost = w.host === w.id;
    for (const id of [...this.slots.keys()]) if (!w.players.some((q) => q.id === id)) this.gone(id);
    for (const q of w.players) this.peer(q);
    this.shared(w.cfg, w.clock); this.put({ room: w.room, count: w.players.length + 1 });
  }
  private shared(c: RoomCfg, clock: number): void {
    const e = this.env, s = this.sim, set = { ...this.ui.set, weather: c.weatherAuto ? -1 : c.weather, time: c.todAuto ? -1 : Math.max(0, TIMES.findIndex((t) => Math.abs(t.h - c.tod) < 0.05)), bots: c.bots, skill: c.skill };
    e.weatherAuto = c.weatherAuto; e.todAuto = c.todAuto; this.wx0 = c.weather; this.tod0 = c.tod; e.clock = clock; if (!c.weatherAuto) e.setWeather(c.weather); if (!c.todAuto && Math.abs(e.tod - c.tod) > 0.01) { e.tod = c.tod; this.snapEx = true; }
    s.setBots(c.bots, c.skill, false); for (let k = 1; k <= 8; k++) { s.netId[k] = -100 - k; if (!s.isHost && s.net[k * 11] === 0) s.st[k] = ST.OFF; }
    this.dirty = 12; this.put({ set });
  }
  private peer(q: Peer): void {
    if (this.slots.has(q.id)) return;
    for (let k = REMOTE0; k < MJ; k++) if (![...this.slots.values()].includes(k)) { const s = this.sim; this.slots.set(q.id, k); s.st[k] = ST.OFF; s.kind[k] = KIND.REMOTE; s.team[k] = k; s.netId[k] = q.id; s.names[k] = q.name; s.accent[k] = q.accent; s.kills[k] = s.deaths[k] = 0; break; }
    this.put({ count: this.slots.size + 1 });
  }
  private gone(id: number): void { const k = this.slots.get(id); if (k === undefined) return; this.feed(`${this.sim.names[k]} left`); this.sim.st[k] = ST.OFF; this.slots.delete(id); this.put({ count: this.slots.size + 1 }); }

  private pack(i: number, a: Wire): void {
    const s = this.sim, o = i * 3, q = i * 4, r = (v: number, k: number) => Math.round(v * k) / k;
    a.push(r(wrapW(s.pos[o]), 10), r(s.pos[o + 1], 10), r(wrapW(s.pos[o + 2]), 10), r(s.vel[o], 10), r(s.vel[o + 1], 10), r(s.vel[o + 2], 10), r(s.q[q], 1e4), r(s.q[q + 1], 1e4), r(s.q[q + 2], 1e4), r(s.q[q + 3], 1e4),
      (s.ab[i] > 0.4 ? 1 : 0) | (s.brake[i] > 0.4 ? 2 : 0) | (s.firing[i] && s.ammo[i] > 0 ? 4 : 0) | (i === 0 && this.ui.paused ? 8 : 0) | (s.st[i] !== ST.FLY ? 16 : 0) | (s.st[i] === ST.DEAD ? 32 : 0), Math.max(0, Math.round(s.hull[i])), s.kills[i], s.deaths[i]);
  }
  /** 20 Hz own state; the host adds its bots at 12 Hz. */
  private beat(now: number): void {
    const n = this.net!; if (now - this.sendT < 1000 / n.hz - 3) return; this.sendT = now;
    const a: Wire = ["s"]; this.pack(0, a); n.send(a);
    if (this.sim.isHost && now - this.botT > 80) { this.botT = now; const b: Wire = ["b"]; for (let k = 1; k <= 8; k++) if (this.sim.st[k] !== ST.OFF) { b.push(k); this.pack(k, b); } if (b.length > 1) n.send(b); }
  }
  private tell(e: Wire): void {
    if (!this.net) return;
    // guns are judged by the shooter, missiles by whoever is dodging them
    if (e[0] === "hit" && (e[3] === "missile" || (e[2] as number) <= 0)) return;
    this.net.send(["e", ...e]);
  }
  private slotOf(id: number, from: number): number { return id === 0 ? this.slots.get(from) ?? -1 : id === this.net?.id ? 0 : id <= -100 ? -id - 100 : id === -1 ? this.slots.get(this.hostId) ?? (this.hostId === this.net?.id ? 0 : -1) : this.slots.get(id) ?? -1; }

  private state(k: number, a: Wire, o: number): void {
    const s = this.sim, n = s.net, b = k * 11, v = (i: number) => Number(a[o + i]) || 0, f = v(10), dead = (f & 16) !== 0;
    const x = s.pos[0] + wrapD(v(0) - s.pos[0]), z = s.pos[2] + wrapD(v(2) - s.pos[2]); n[b] = x; n[b + 1] = v(1); n[b + 2] = z; for (let i = 3; i < 10; i++) n[b + i] = v(i); n[b + 10] = 0.045;
    if (!dead && s.st[k] !== ST.FLY) { s.place(k, x, v(1), z, 0); for (let i = 0; i < 3; i++) s.vel[k * 3 + i] = v(3 + i); for (let i = 0; i < 4; i++) s.q[k * 4 + i] = s.pq[k * 4 + i] = v(6 + i); s.inv[k] = 1.2; }
    else if (dead && s.st[k] === ST.FLY) s.kill(k, -1, "");
    s.cAB[k] = f & 1; s.cB[k] = (f >> 1) & 1; s.firing[k] = (f >> 2) & 1; s.paused[k] = (f >> 3) & 1; if (s.st[k] === ST.FLY) s.hull[k] = v(11); s.kills[k] = v(12); s.deaths[k] = v(13); s.ammo[k] = 520;
  }
  private frame(from: number, a: Wire): void {
    const s = this.sim, k = this.slots.get(from); if (!s || k === undefined || !this.net) return;
    if (a[0] === "s") { this.state(k, a, 1); return; }
    if (a[0] === "b") { if (from === this.hostId && !s.isHost) for (let o = 1; o + 14 < a.length + 1; o += 15) { const b = Number(a[o]); if (b >= 1 && b <= 8) this.state(b, a, o + 1); } return; }
    if (a[0] !== "e") return;
    const n = (i: number) => Number(a[i]) || 0, bot = -n(2) - 100;
    switch (a[1]) {
      case "msl": { s.msl[k] = 15; const t = n(3) ? this.slotOf(n(3), from) : -1; s.fireMissile(k, t, n(2)); break; }
      case "bmsl": if (bot > 0 && bot < 9) { s.msl[bot] = 15; s.fireMissile(bot, n(3) ? this.slotOf(n(3), from) : -1); } break;
      case "flr": s.flares[k] = 6; s.dropFlares(k); break;
      case "bflr": if (bot > 0 && bot < 9) { s.flares[bot] = 6; s.dropFlares(bot); } break;
      case "die": s.kill(k, n(2) ? this.slotOf(n(2), from) : -1, String(a[4])); break;
      case "bdie": if (bot > 0 && bot < 9) s.kill(bot, n(3) ? this.slotOf(n(3), from) : -1, String(a[5])); break;
      case "boom": s.netBoom(k, n(2)); break;
      case "bboom": if (bot > 0 && bot < 9) s.netBoom(bot, n(3)); break;
      case "hit": { const t = this.slotOf(n(2), from), by = n(5) ? this.slotOf(n(5), from) : k; if (t === 0 || (s.isHost && t > 0 && t < 9)) s.damage(t, clamp(n(3), 0, 60), by, String(a[4]), s.pos[Math.max(0, by) * 3], s.pos[Math.max(0, by) * 3 + 2]); break; }
    }
  }
  get regions(): readonly string[] { return BIOMES; }
  /** Scratch canvas factory kept here so callers need no DOM access. */
  static scratch(): Cv { return canvas(1); }
}
export { DEG };
