// The conductor: loads the world, runs the frame pipeline, feeds input to the
// simulation, schedules light bakes, governs resolution and speaks to the UI.
import { canvas, type Cv } from "./art";
import { skySample } from "./atmosphere";
import { Sound } from "./audio";
import { CGAIN, CH, CN, cloudProfile, CTILE } from "./bake";
import { Camera, VIEW } from "./camera";
import { BIOME } from "./biomes";
import { FRIEND, TIMES, WEATHERS, WORLD } from "./config";
import { buildWorld, Hand, type Built } from "./crew";
import { Env, P, type SkyPack } from "./env";
import { Fx, LS, MAXL } from "./fx";
import { GpuWorld } from "./gpu";
import { FT, Hud, KT } from "./hud";
import { cleanKit, fromWire, PF, SWEEP_MAX, tail2, toWire, TRIMS, type Kit } from "./hangar";
import { PART, pivotOf } from "./jetMesh";
import { paintKey } from "./livery";
import type { Ink } from "./ink";
import { clamp, DEG, mulberry, smooth, wrapD, wrapW } from "./math";
import { Viewer } from "./viewer";
import { MiniMap } from "./minimap";
import { sharedMemory } from "./native";
import { Net, type Peer, type RoomCfg, type Welcome, type Wire } from "./net";
import { Painter } from "./painter";
import { Panel } from "./panel";
import { BIG, dress, J, JOB, SLOTS } from "./raster";
import { Scene, type Bolt, type SceneIn } from "./scene";
import { DS, KIND, MF, MJ, MS, ND, NM, Sim, ST } from "./sim";

export interface Settings {
  /** -1 = surprise me. */
  region: number;
  /** -1 = auto-cycle, for both. */
  weather: number; time: number;
  bots: number; skill: number; gcas: boolean; wing: boolean; gfx: "auto" | "ultra" | "performance"; name: string; vol: number; kit: Kit;
}
/** Someone in the room, as the lobby shows them. */
export interface Mate { id: number; name: string; kit: Kit; host: boolean; me: boolean }
export interface Row { name: string; color: string; kind: string; kills: number; deaths: number; me: boolean }
export interface Ui {
  phase: "load" | "title" | "fly"; prog: number; msg: string; error: string; paused: boolean; view: number; touch: boolean; sound: boolean; fade: boolean;
  set: Settings; seed: number; room: string; count: number; link: string; feed: { id: number; text: string; color: string }[]; roster: Row[] | null;
  msl: number; flares: number; ammo: number; hull: number; kt: number; mach: number; alt: number; kills: number; fps: number; res: string; gpu: boolean; down: boolean; map: boolean;
  rails: number; heat: number; jam: boolean; /** Region the showcase is really in, hangar camera, room members, and when the invite was last copied. */ here: number; show: number; crew: Mate[]; copied: number;
}
export interface Dom { root: HTMLElement; gl: Cv; view: Cv; panel: Cv; map: Cv }

const SHARD = [PART.FLAP_L, PART.STAB_R, PART.FIN_L];
const cleanName = (s: unknown): string => (typeof s === "string" ? s.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) : "");
/** Stored settings from any earlier version, made whole. */
function sane(s: Partial<Settings>): Settings {
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d);
  return { region: n(s.region, -1, BIOME.length - 1, 7), weather: n(s.weather, -1, WEATHERS.length - 1, 1), time: n(s.time, -1, TIMES.length - 1, 3), bots: n(s.bots, 0, 8, 3), skill: n(s.skill, 0, 2, 1), gcas: s.gcas === true, wing: s.wing === true, gfx: s.gfx === "ultra" || s.gfx === "performance" ? s.gfx : "auto", name: cleanName(s.name), vol: typeof s.vol === "number" ? clamp(s.vol, 0, 1) : 0.7, kit: cleanKit(s.kit) };
}
const dice = (): number => Math.floor(Math.random() * BIOME.length);
const START_AUTO = 16.4;
/** Slots: 0 player, 1-8 bots, 9 wingman, 10+ remote pilots. */
const REMOTE0 = 10;
/** Refresh rates displays really have; the measured one snaps to these. */
const RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240];
/** Share of the canvas resolution (per side) left when sharpness is given up for frame rate. */
const LEAN = 0.8;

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
  /** Draws clouds and aircraft; the same worker as the strips on two-core machines. */
  private aux!: Hand; private viewer: Viewer | null = null; private ink: Ink | null = null; private small = false;
  /** Phones, tablets and narrow windows: fewer pixels, fewer threads. Cores, and extra hands that only help to build the world. */
  private lite = false; private cores = 4; private spare = 0;
  /** Shared flag that keeps the shading worker off our core while a frame is being made. */
  private gate: Int32Array | null = null;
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
  private vc!: CanvasRenderingContext2D;
  readonly p = new Float64Array(P.SIZE);
  private fwd = this.p.subarray(9, 12);
  private jobs = new Float32Array(60 * JOB);
  private VW = 0; private VH = 0; private vh = 0; private dpr = 1;
  /** World detail: shaded texels per canvas pixel. */
  scale = 0.7;
  /** Inner resolution of the display (0 full, 1 two thirds, 2 half), share of late frames, what a frame costs this thread including the browser's own part of it, refresh interval, canvas resolution kept. */
  level = 0; private late = 0; /** The same over seconds: one hiccup must not cost a display its rate. */ private jam = 0; private busy = 6; /** What frames have cost over the last seconds: one heavy moment is no reason to halve the rate. */ private strain = 6; private best = 16.7; private fit = 1; private calm = 0; private bar = 0; private barT = 0; private sizeT = 0; private seen = 0; private idle = false; private hush = 0; private room4 = { x: 0, y: 0, w: 1, h: 1 }; private glass: number[][] = [];
  /** Refreshes per frame, share of the full resolution the GPU shades at, and when either last changed or failed. */
  private div = 1; private fine2 = 1; private divT = 0; private failT = -1e9; private failAt = 0; private patience = 4000;
  private gaps: number[] = []; private low: number[] = []; private tail = new MessageChannel(); private began = 0; private mapT = 0; private keep: number[][] = []; private keepT = 0; /** Height a camera notch takes from the top edge, CSS pixels. */ private notch = 0;
  private tier = 0; private gn = 0; private frames = 0; private fpsT = 0;
  private last = 0; private tick = 0; private raf = 0; private skip = 0; private dirty = 4; private drawn = 0; private jump = true;
  /** Panel paint job kept in the picture: -1 none. */
  private baked = -1;
  private thumb = canvas(8); private thumbT = 0;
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
      set: sane(set),
      seed: Number(new URLSearchParams(location.search).get("seed")) || 20260, room: "", count: 1, link: "", feed: [], roster: null,
      msl: 15, flares: 6, ammo: 520, hull: 100, kt: 0, mach: 0, alt: 0, kills: 0, fps: 60, res: "", gpu: false, down: false, map: true, rails: 4, heat: 0, jam: false, here: 7, show: 0, crew: [], copied: 0,
    };
    this.ui.here = this.ui.set.region < 0 ? dice() : this.ui.set.region;
    this.panel = new Panel(el.panel); this.map = new MiniMap(el.map);
    this.sound.vol = this.ui.set.vol;
    // a message sent from a frame arrives once the browser has taken that frame over: only then is its real cost known
    this.tail.port1.onmessage = () => { const ms = (this.cost[2] = performance.now() - this.began); this.busy += (Math.min(ms, 50) - this.busy) * 0.1; if (this.gate) Atomics.store(this.gate, 0, 0); };
  }

  // ── start-up ───────────────────────────────────────────────────────────────
  async boot(): Promise<void> {
    try {
      // One worker does everything on two cores; otherwise clouds and aircraft get their own, and the page keeps a core to itself.
      const q = new URLSearchParams(location.search), hc = navigator.hardwareConcurrency || 4, plain = q.get("simd") === "0", bad = (why: string) => this.put({ error: `A background worker failed: ${why}` });
      // A hardware GPU takes over the world when there is one; everything else stays identical.
      this.gpu = q.get("gpu") === "0" ? null : GpuWorld.create(this.el.gl, q.get("gpu") === "1");
      this.cores = hc; this.lite = this.ui.touch || Math.min(innerWidth, innerHeight) < 500;
      // The page and the browser's compositor keep a core each. Phones have few fast ones, so they shade with one or two workers whatever they report.
      const n = clamp(Number(q.get("threads")) || (this.gpu ? Math.min(3, hc - 1) : hc <= 2 ? 1 : this.lite ? (hc <= 5 ? 1 : 2) : hc <= 4 ? 2 : hc <= 6 ? 3 : 4), 1, 6); this.small = hc <= 2 && !this.gpu; this.spare = this.gpu || q.has("threads") ? 0 : clamp(hc - 2 - n, 0, 3);
      const isolated = typeof SharedArrayBuffer !== "undefined" && (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated === true, few = hc <= 2 || (this.lite && hc <= 4);
      this.gate = isolated && !this.gpu && few && q.get("gate") !== "0" ? new Int32Array(new SharedArrayBuffer(4)) : null;
      this.pool = Array.from({ length: n }, () => new Hand(bad)); this.baker = new Hand(bad); this.aux = this.small ? this.pool[0] : new Hand(bad);
      this.vc = this.el.view.getContext("2d", { alpha: !!this.gpu })!;
      if (this.gpu) { const ch = new MessageChannel(); this.gpu.listen(ch.port1); await this.baker.call({ k: "peers", ports: [] }); void this.baker.call({ k: "raw", port: ch.port2 }, [ch.port2]); }
      else {
        this.viewer = await Viewer.create(plain, n);
        const mem = q.get("shared") === "0" ? null : sharedMemory(n), ports: MessagePort[] = [], priv: MessagePort[] = [], link = (h: Hand, to: MessagePort[]) => { const ch = new MessageChannel(); void h.call({ k: "peer", port: ch.port1 }, [ch.port1]); to.push(ch.port2); };
        this.pool.forEach((h, i) => { void h.call({ k: "role", mem, i, n, sky: this.small, plain, gate: this.gate }); link(h, ports); if (!mem && !this.small) link(h, priv); });
        if (!this.small) { void this.aux.call({ k: "role", mem, i: -1, n, sky: true, plain, ports: priv, gate: this.gate }, priv); link(this.aux, ports); }
        await this.baker.call({ k: "peers", ports, mem, skyLast: !this.small }, ports);
      }
      this.el.gl.style.display = this.gpu ? "block" : "none"; this.el.root.dataset.gpu = String(!!this.gpu);
      if (this.gpu && this.ui.touch) this.fine2 = 0.6; // phones start light and earn more
      this.painter = new Painter(this.pool, this.aux, this.viewer, (x, z) => this.sim.ground(x, z));
      this.painter.jetGap = this.small ? 30 : 14; this.painter.passGap = this.small ? 70 : 55; this.painter.skyGap = this.small ? 460 : 260; this.painter.thrift = this.small ? Number(q.get("thrift") ?? 5) : 0; this.hush = this.small && !this.gate ? Number(q.get("hush") ?? 2) : 0;
      this.ink = this.viewer?.ink ?? null; this.scene = new Scene(this.ink ?? this.vc, this.ink ? null : this.vc); if (this.viewer) this.scene.preload(this.viewer);
      this.put({ gpu: !!this.gpu });
      this.listen();
      await this.load(this.ui.seed);
      if (this.stopped) return;
      this.put({ phase: "title" });
    } catch (e) { this.put({ error: e instanceof Error ? e.message : String(e) }); }
  }

  private async load(seed: number): Promise<void> {
    this.put({ phase: "load", seed, prog: 0.01, msg: "Raising mountains" });
    const extra = Array.from({ length: this.spare }, () => new Hand());
    const b = (this.built = await buildWorld([...(this.small ? this.pool : [...this.pool, this.aux]), ...extra], this.baker, seed, (prog, msg) => { if (prog > this.ui.prog) this.put({ prog, msg }); })); for (const h of extra) h.w.terminate();
    this.fx.clear();
    this.sim = new Sim({ height: b.height, climate: b.climate, spawn: b.spawn }, this.env, this.fx, {
      sound: (n, x, y, z, g) => this.sfx(n, x, y, z, g), feed: (t, c) => this.feed(t, c), net: (e) => this.tell(e), flash: (t) => { this.note = t; this.noteT = 0; },
    });
    this.sim.names[0] = this.ui.set.name || "VIPER-1"; this.sim.equip(0, this.ui.set.kit); this.plate();
    this.sim.cloudFn = (x, y, z) => {
      const w = this.env.w, l = (((y - w.base) / (w.top - w.base)) * CH) | 0; if (l < 0 || l >= CH) return 0;
      const i = Math.floor(((x + this.env.windX) / CTILE) * CN) & (CN - 1), j = Math.floor(((z + this.env.windZ) / CTILE) * CN) & (CN - 1);
      return clamp((b.cloud[(j * CN + i) * CH + l] / 255 - this.thr[l]) * CGAIN, 0, 1);
    };
    this.panel.setTopo(b.topo); this.map.setTopo(b.topo);
    this.environment(true); this.sim.teleport(this.ui.here); this.cam.view = VIEW.ORBIT; this.coat(); this.cam.snap(this.sim);
    this.put({ prog: 0.94, msg: "Lighting the scene" });
    this.env.tick(0, this.tod0, this.wx0, seed); this.env.locate(b.climate, this.sim.pos[0], this.sim.pos[2]);
    this.sunDir = [0, 0, 0]; this.cldKey.fill(9);
    this.skyBusy = this.sunBusy = this.cldBusy = false;
    this.painter.reset(); this.cam.update(this.sim, 0.016, 0); this.bakes();
    if (this.gpu) await this.gpu.ready; else await Promise.all((this.small ? this.pool : [...this.pool, this.aux]).map((h) => h.ready));
    const nap = () => new Promise((r) => setTimeout(r, 8)); while (!this.env.sky || this.sunBusy || this.cldBusy) await nap();
    // the opening view is drawn before the loading screen lifts; a few passes let the compiler warm up and detail settle
    this.jump = true; this.last = this.tick = performance.now(); this.raf = requestAnimationFrame(this.loop);
    const t0 = performance.now(); while (!this.stopped && performance.now() - t0 < 6000 && !(this.painter.posed && (this.gpu || (this.painter.passes >= 4 && this.painter.skies >= 1)))) { await nap(); this.put({ prog: Math.min(0.995, 0.95 + this.painter.passes * 0.01) }); }
    this.put({ prog: 1 });
  }

  dispose(): void { this.stopped = true; this.tail.port1.close(); if (this.gate) { Atomics.store(this.gate, 0, 0); Atomics.notify(this.gate, 0); } clearTimeout(this.fine); cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.net?.close(); this.sound.toggle(false); for (const h of this.pool) h.w.terminate(); this.aux?.w.terminate(); this.baker?.w.terminate(); }

  // ── settings: the title card, the pause menu and rooms all come through here ─
  set(p: Partial<Omit<Settings, "kit">> & { kit?: Partial<Kit> }): void {
    const old = this.ui.set, s: Settings = { ...old, ...p, name: p.name !== undefined ? cleanName(p.name) : old.name, kit: p.kit ? cleanKit({ ...old.kit, ...p.kit }) : old.kit }, title = this.ui.phase === "title";
    this.put({ set: s });
    try { localStorage.setItem("patrol", JSON.stringify(s)); } catch { /* private mode */ }
    if (p.vol !== undefined) this.sound.volume(s.vol);
    if (p.gfx !== undefined) this.gn = 0;
    if (p.kit || p.name !== undefined) { if (this.sim) { this.sim.names[0] = s.name || "VIPER-1"; if (p.kit) { this.sim.equip(0, s.kit); this.coat(); this.net?.kit(toWire(s.kit)); this.crew(); } } this.plate(); }
    if (!this.sim || this.ui.phase === "load") return;
    this.dirty = 12;
    if (p.region !== undefined) { const r = s.region < 0 ? dice() : s.region; this.put({ here: r }); this.warp(r); if (this.net && this.sim.isHost) this.net.setCfg({ biome: r, biomeId: r }); }
    const wx = p.weather !== undefined, tm = p.time !== undefined, bt = p.bots !== undefined || p.skill !== undefined;
    if (this.net) {
      if (wx || tm || bt) this.net.setCfg({ ...(wx ? { weather: s.weather < 0 ? 1 : s.weather, weatherAuto: s.weather < 0 } : {}), ...(tm ? { tod: s.time < 0 ? START_AUTO : TIMES[s.time].h, todAuto: s.time < 0 } : {}), ...(bt ? { bots: s.bots, skill: s.skill } : {}), rebase: (tm && s.time < 0) || (wx && s.weather < 0) });
    } else {
      if (wx || tm) this.environment(title || this.ui.paused, wx, tm);
      if ((bt || p.wing !== undefined) && !title) this.sim.setBots(s.bots, s.skill, s.wing);
    }
    this.sim.gcas = s.gcas;
  }
  /** Hangar camera: orbit, nose, top or exhaust. */
  show(mode: number): void { this.cam.show = mode; this.put({ show: mode }); }
  /** Lights the burner and works the wings while the page shows them off. */
  demo = false;

  // ── paint: slot 0 belongs to the player, the others are shared by everybody with the same paint job ─
  private coated = ""; private coating = false; private fine = 0; private rev = new Float32Array(SLOTS); private coats = new Map<string, { slot: number; used: number }>();
  /** Repaints the player's aircraft: a quick coat at once, the full one when the choice has settled. */
  private coat(): void {
    const k = this.ui.set.kit, key = paintKey(k); if (this.coating || key === this.coated) return;
    clearTimeout(this.fine); this.coating = true; this.coated = key;
    const brush = (quick: boolean, then: () => void) => { this.rev[0]++; void this.aux.call({ k: "livery", slot: 0, kit: k, quick }).then(() => { this.dirty = Math.max(this.dirty, 3); then(); }); };
    brush(true, () => { this.coating = false; if (paintKey(this.ui.set.kit) !== key) { this.coat(); return; } this.fine = window.setTimeout(() => { if (!this.stopped && this.coated === key) brush(false, () => {}); }, this.ui.phase === "title" ? 420 : 30); });
  }
  private slotFor(k: Kit): number {
    const key = paintKey(k), had = this.coats.get(key); if (had) { had.used = this.frames; return had.slot; }
    let slot = BIG + this.coats.size; if (slot >= SLOTS) { let old = ""; for (const [q, v] of this.coats) if (!old || v.used < this.coats.get(old)!.used) old = q; slot = this.coats.get(old)!.slot; this.coats.delete(old); }
    this.coats.set(key, { slot, used: this.frames }); this.rev[slot]++; void this.aux.call({ k: "livery", slot, kit: k }); return slot;
  }
  private plate(): void { const s = this.ui.set; this.panel.badge = { text: `${s.name || "VIPER-1"} \u00b7 ${tail2(s.kit.tail)}`, hex: TRIMS[s.kit.trim].hex }; }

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
  async reseed(seed: number): Promise<void> { cancelAnimationFrame(this.raf); this.env.sky = null; await this.load(seed); this.put({ phase: "title" }); }

  /** Starts the sortie: alone, or into the room whose lobby we are in. */
  launch(): void {
    if (this.ui.phase !== "title" || this.ui.link) return; const s = this.ui.set, m = this.sim; m.gcas = s.gcas; m.kills.fill(0); m.deaths.fill(0);
    if (!this.net) { this.solo(); return; }
    // stagger arrivals so nobody spawns inside a friend
    const k = this.slots.size, a = m.netId[0] * 2.1; m.spawnAt(0, m.pos[0] + Math.sin(a) * (300 + k * 160), m.pos[2] + Math.cos(a) * (300 + k * 160), a + 3.1, 700); this.cam.snap(m);
    m.setBots(s.bots, s.skill, false); for (let i = 1; i <= 8; i++) { m.netId[i] = -100 - i; if (!m.isHost && m.net[i * 11] === 0) m.st[i] = ST.OFF; } this.enter(); this.net.kit(toWire(s.kit));
  }
  solo(): void {
    const s = this.ui.set; this.sim.online = false; this.sim.isHost = true; this.sim.gcas = s.gcas;
    this.sim.kills.fill(0); this.sim.deaths.fill(0);
    this.sim.setBots(s.bots, s.skill, s.wing);
    this.enter();
  }
  private enter(): void {
    this.demo = false; this.sim.inp.active = false; this.sim.orbit = false; this.since = performance.now(); this.camPick = VIEW.CHASE; this.cam.set(VIEW.CHASE); this.mapOn = true; this.sim.place(0, this.sim.pos[0], this.sim.pos[1], this.sim.pos[2], Math.atan2(this.sim.vel[0], -this.sim.vel[2]));
    this.put({ phase: "fly", paused: false, view: VIEW.CHASE, feed: [], error: "", map: true });
    this.sound.play("click");
  }
  title(): void {
    this.drop(); const s = this.sim;
    for (let i = 1; i < MJ; i++) s.st[i] = ST.OFF;
    s.online = false; s.isHost = true; s.orbit = false; s.inp.active = false; if (s.st[0] !== ST.FLY) s.spawnAt(0, s.pos[0], s.pos[2], 0);
    this.fx.clear(); this.cam.set(VIEW.ORBIT); this.sound.hush(false); this.environment(true); this.dirty = 6;
    this.put({ phase: "title", paused: false, roster: null, feed: [] });
  }
  /** Leaves the room, if there is one. */
  private drop(): void {
    this.net?.close(); this.net = null; for (const k of this.slots.values()) this.sim.st[k] = ST.OFF; this.slots.clear(); this.sim.online = false; this.sim.isHost = true; this.put({ room: "", count: 1, link: "", crew: [] });
    try { const q = new URLSearchParams(location.search); if (q.has("room")) { q.delete("room"); const t = q.toString(); history.replaceState(null, "", `${location.pathname}${t ? `?${t}` : ""}`); } } catch { /* sandboxed frame */ }
  }
  leave(): void { if (this.ui.phase === "title") this.drop(); }
  pause(on = !this.ui.paused): void {
    if (this.ui.phase !== "fly") return;
    this.sim.orbit = on && !!this.net; this.keys.clear(); this.mouse.l = this.mouse.burn = false; this.btn = { boost: false, gun: false, brake: false }; this.dirty = 6; this.last = performance.now();
    this.sound.hush(on); this.sound.play("click"); this.put({ paused: on, roster: null });
  }
  toggleSound(on = !this.ui.sound): void { this.sound.toggle(on); this.put({ sound: on }); }
  cycleView(): void { if (this.ui.paused) return; this.keepT = performance.now() - 330; const v = (this.camPick = this.camPick === VIEW.COCKPIT ? VIEW.TOP : this.camPick + 1); this.cam.set(v); this.mapOn = v !== VIEW.COCKPIT; this.sim.altHold = this.sim.pos[1]; this.sound.play("click"); this.put({ view: v, map: this.mapOn }); }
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
  private loop = (now: number): void => {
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

  /** Main-thread milliseconds of the last frame: advancing it, drawing it, and all of it including the browser's own work. */
  readonly cost = [0, 0, 0];
  /** One displayed frame, start to finish. Nothing in here waits for a worker. */
  private draw(now: number, period: number): void {
    const { sim, env, cam, p, painter, viewer } = this, frozen = this.ui.paused && !this.net, gap = now - this.last, dt = (this.dt = clamp(gap / 1000, 0.001, 0.12)), t0 = performance.now(), fly = this.ui.phase === "fly";
    // a paused sortie redraws only when something changed, and then barely; the title idles at half rate on weak machines
    if (frozen && this.dirty <= 0 && now - this.drawn < 700) return;
    // the menu keeps the full refresh rate while there is time to spare, and half of it on machines where the page needs the rest
    const title = this.ui.phase === "title"; if (title) this.idle = this.busy > (this.idle ? 0.62 : 0.86) * Math.max(period, 16.6); const half = title && this.idle; if (half && gap < period * 1.7) return;
    this.began = t0; this.last = now;
    // while frames are being missed the page gets its core to itself, at the price of a softer world; faster than 75 Hz the worker would do nothing but stop and start
    if (this.gate && period > 12 && this.jam > 0.035) Atomics.store(this.gate, 0, 1);
    this.drawn = now; this.dirty--;
    if (!frozen) {
      this.time += dt; this.noteT += dt; this.controls(now);
      const was = sim.st[0]; sim.advance(dt); if (was === ST.DEAD && sim.st[0] === ST.FLY) { this.snapEx = false; cam.snap(sim); }
      env.tick(dt, this.tod0, this.wx0, this.ui.seed); this.lightning(dt); this.passes(); if (title) this.flaunt(dt);
      const x = sim.pos[0], z = sim.pos[2]; if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) { const ax = wrapW(x) - x, az = wrapW(z) - z; sim.rebase(ax, az); cam.pos[0] += ax; cam.pos[2] += az; }
      if (this.net) this.beat(now);
    }
    if ((this.frames & 15) === 0) { env.locate(this.built.climate, sim.pos[0], sim.pos[2]); cloudProfile(env.w.cover, env.w.storm, this.thr, this.amb); }
    this.measure();
    const { VW, VH, dpr } = this;
    if (!fly || this.ui.paused) { if (this.dirty > 0 || this.frames % 8 === 0) this.survey(); if (title) { const F = 0.74 * Math.max(VW, VH * 0.95), q = this.room4; cam.stage((q.x * VW) / F, (q.y * VH) / F, clamp(Math.max((24.5 * F) / (q.w * VW), (12 * F) / (q.h * VH)), 22, 70)); cam.sun = env.sun.useMoon ? env.sun.az + Math.PI : env.sun.az; } } else this.glass.length = 0;
    cam.update(sim, frozen ? 0.0001 : dt, this.time);
    const ck = cam.cockpit, k = smooth(0.02, 0.98, ck), vh = (this.vh = Math.round(VH * (1 - 0.36 * k))), g = this.ui.set.gfx;
    cam.write(p, VW, vh, sim, this.time, env.w.storm * 0.6 * env.inCloud);
    env.inCloud += ((sim.cloudFn?.(p[0], p[1], p[2]) ?? 0) - env.inCloud) * Math.min(1, dt * 5);
    p[P.GR] = g === "ultra" ? 0.0115 : 0.0145; p[P.CS] = VW * this.scale > 1300 ? 6 : 4; p[P.Q] = Math.min(1.05, this.scale); p[P.FAR] = 42000; p[P.OW] = sim.h(p[0], p[2]) < 0 ? 1 : 0; p[P.SH] = clamp(0.42 - this.scale * 0.26, 0.12, 0.32);
    env.fill(p, this.snapEx ? 0 : dt, p[1], this.fwd); Scene.lights(p, sim); this.bakes();
    if (this.skyNew) { this.skyNew = false; painter.setSky(env.sky!.lut); this.gpu?.sky(env.sky!); this.snapEx = false; }
    const cut = this.jump || cam.cut, shown = this.gpu ? true : env.sky !== null && painter.world(p, dt, cut, now); this.jump = cam.cut = false;
    if (viewer && env.sky && (!frozen || this.dirty > 0)) painter.clouds(p, now, Math.atan(Math.hypot(VW, vh) / 2 / p[P.FOC]), g === "ultra" ? 0.0046 : g === "performance" || this.tier > 1 ? 0.0075 : 0.0058, cut);
    if (env.sky) painter.jets(this.jobs, this.build(), p, VW, vh, p[P.FOC], now, null);
    this.cost[0] = performance.now() - t0;
    if (!shown) return; // the camera has jumped: the last picture stays up for the few frames the new one takes

    const c = this.vc, ps = this.el.panel.style, slide = smooth(0.25, 1, ck);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    const b = this.bolt; b.t += dt; b.amp = b.t < 0.5 ? Math.max(0, 1 - b.t * 2) * (0.55 + 0.45 * Math.sin(b.t * 70)) : 0;
    const scene: SceneIn = { sim, env, p, painter, VW, VH: vh, world: this.thumb, grid: !this.gpu, cockpit: ck, budget: this.gpu ? 6e6 : [2.6e6, 1.9e6, 1.2e6][this.tier], bolt: b.amp > 0 ? b : null, time: this.time, dt, dpr, holes: title ? this.glass : [], dim: fly ? sim.gStrain * 1.05 : 0 };
    // the pause menu frosts everything, so there is nothing to draw on top
    const covered = this.ui.paused && this.glass.length > 0;
    const veils = (put: (r: number, g: number, b: number, a: number) => void) => { put(150, 160, 170, this.mist * 0.55 * ck); put(4, 6, 9, sim.gStrain * 1.05); if (sim.gStrain > 0.72) put(4, 6, 9, (sim.gStrain - 0.72) * 3); put(190, 14, 10, sim.redout * 0.72); };
    const sideways = this.ui.touch && innerHeight <= 500, upright = innerWidth <= 720 && innerHeight > 500;
    if (fly && now - this.keepT > 380) {
      this.keepT = now; this.keep.length = 0; this.notch = parseFloat(getComputedStyle(this.el.root).getPropertyValue("--st")) || 0; for (const e of Array.from(this.el.root.querySelectorAll<HTMLElement>(".touch button,.badge,.top > *,.count,.guns button,.p-map"))) { const r = e.getBoundingClientRect(); if (r.width > 4 && (this.mapOn || e !== this.el.map)) this.keep.push([r.left * dpr, r.top * dpr, r.right * dpr, r.bottom * dpr]); }
    }
    const symbols = () => this.hud.draw({ side: sideways ? (this.camPick === VIEW.COCKPIT ? 192 : 206) * dpr : 0, cv: this.ink ? null : c, ink: this.ink, sim, proj: this.scene.proj, VW, VH: vh, dpr, view: this.camPick, time: this.time, cur: this.ui.touch || this.ui.paused || !sim.inp.active ? null : { x: this.mouse.x * dpr, y: this.mouse.y * dpr }, note: this.note, noteT: this.noteT, keep: this.keep, top: (this.ui.touch || upright ? (upright ? 104 : 42) + this.notch : 0) * dpr, hidden: (x, y, d) => { if (!viewer) return false; viewer.probe(x, y); return viewer.dist < d - 70; } });
    if (viewer) {
      // Everything goes into one picture in our own memory, and the browser gets it in one piece: it never has to stroke a line itself.
      const v = viewer, up = slide > 0.999; if (slide > 0.002) this.panel.layout(VW, VH, Math.round(VH * 0.64), dpr, p[P.NI]);
      if (up) { if (this.baked !== this.panel.stamp) { const d = this.panel.still(); this.baked = v.cockpit(d.data, VW, VH, vh) ? this.panel.stamp : -2; } } else { if (this.baked !== -1) { v.cockpit(null); this.baked = -1; } if (vh < VH) v.blank(VW, VH, vh); }
      v.glass = this.glass; v.under = env.sky ? () => { this.scene.under(scene, v); if (!covered && fly) { veils((r, g, b2, a) => v.veil(r, g, b2, a)); if (up && env.flash > 0.1) v.veil(207, 220, 255, Math.min(0.3, env.flash * 0.12), true); } } : null; v.render(p, VW, vh, this.level, VH);
      if (!covered) { if (ck > 0.5 && env.w.rain > 0.05 && now - this.thumbT > 90) { this.thumbT = now; v.mini(); } this.scene.draw(scene, v); }
      const picture = v.finish();
      if (!covered && fly) symbols();
      if (!covered && up && this.baked >= 0) { this.panel.live(v, sim, this.time, env.tod, now); }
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
    if (fly && this.mapOn && now - this.mapT > 62) { this.map.draw(sim, this.time, Math.min(0.2, (now - this.mapT) / 1000)); this.mapT = now; }
    this.mixer(); this.stats(); this.frames++; if (this.hush) this.pool[0].w.postMessage({ k: "h", ms: this.hush });
    this.cost[1] = performance.now() - t0 - this.cost[0]; if (!frozen) this.govern(now, gap, half ? period * 2 : period);
  }
  /** Reads from the page where the aircraft has room to stand and which panels are glass. Glass is frosted inside the picture itself: a browser without a GPU would spend several milliseconds a frame on the CSS filter. */
  survey(): void {
    const q = this.el.root, W = innerWidth, H = innerHeight, s = q.querySelector("[data-stage]")?.getBoundingClientRect(); this.glass.length = 0;
    const was = this.room4; this.room4 = s && s.width > 60 && s.height > 60 ? { x: (s.left + s.right) / 2 / W - 0.5, y: 0.5 - (s.top + s.bottom) / 2 / H, w: s.width / W, h: s.height / H } : { x: 0, y: 0, w: 1, h: 1 };
    // the page has given the aircraft another place to stand: the camera jumps there, so the world is drawn anew at once
    if (this.ui.phase === "title" && Math.abs(was.x - this.room4.x) + Math.abs(was.y - this.room4.y) + Math.abs(was.w - this.room4.w) + Math.abs(was.h - this.room4.h) > 0.05) this.jump = true;
    if (!this.gpu) for (const e of Array.from(q.querySelectorAll<HTMLElement>("[data-frost]"))) { const r = e.getBoundingClientRect(), k = this.dpr; if (r.width > 8 && r.height > 8) this.glass.push([Math.round(r.left * k), Math.round(r.top * k), Math.round(r.right * k), Math.round(r.bottom * k), (Number(e.dataset.frost) || 0) * k]); }
  }
  /** Shows off what the page is about: burner lit without gaining speed, swing wings at work. */
  private flaunt(dt: number): void {
    const s = this.sim; if (s.kits[0].jet === 2) s.sweep[0] = 0.5 - 0.5 * Math.cos(this.time * 0.55);
    s.ab[0] += ((this.demo || this.cam.show === 3 ? 1 : 0) - s.ab[0]) * Math.min(1, dt * 9); const V = Math.hypot(s.vel[0], s.vel[1], s.vel[2]); if (V > 240) for (let i = 0; i < 3; i++) s.vel[i] *= 240 / V;
  }
  /** Pixels of the canvas. The page thread has to fill every one of them on every refresh, so without a GPU phones get what they can fill at 120 Hz; Ultra buys more. */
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
      a[o + J.SUN] = sun; a[o + J.TAG] = tag; a[o + J.CAN] = 1.25; a[o + J.CAN + 1] = 0.92; a[o + J.CAN + 2] = 0.42; a[o + J.RO] = 0.4; a[o + J.F0] = 0.06; a[o + J.BURN] = 1; a[o + J.BURN + 1] = 0.44; a[o + J.BURN + 2] = 0.19; a[o + J.NX] = 0.8; a[o + J.NY] = 0.02;
      for (let k = 0, q2 = 0; k < MAXL; k++, q2 += LS) { if (lights[q2 + 7] <= 0) continue; const ex = wrapD(lights[q2] - x), ey = lights[q2 + 1] - y, ez = wrapD(lights[q2 + 2] - z), e = 1 / (1 + (ex * ex + ey * ey + ez * ez) / (lights[q2 + 6] ** 2)), f = e * e * (lights[q2 + 7] / lights[q2 + 8]); for (let i = 0; i < 3; i++) a[o + J.GLOW + i] += lights[q2 + 3 + i] * f * lk; }
      return o;
    };
    for (let i = 0; i < MJ; i++) {
      const s = sim.st[i]; if (s === ST.OFF || s === ST.DEAD || (i === 0 && inside)) continue;
      const o = add(0, sim.rpos[i * 3], sim.rpos[i * 3 + 1], sim.rpos[i * 3 + 2], sim.rq, i * 4, i); if (o < 0) continue;
      const kit = sim.kits[i], S = i * 5, pull = (sim.surf[S] + sim.surf[S + 1]) * 0.5; dress(a, o, kit); for (let k = 0; k < 5; k++) a[o + J.SURF + k] = sim.surf[S + k];
      const slot = i ? this.slotFor(kit) : 0; a[o + J.TEX] = slot; a[o + J.REV] = this.rev[slot];
      if (kit.jet === 2) a[o + J.SWEEP] = SWEEP_MAX * sim.sweep[i]; else if (kit.jet === 4) a[o + J.CANARD] = clamp(-pull * 0.85, -0.42, 0.5) + 0.004; else if (kit.jet < 2) a[o + J.VEC] = clamp(pull * 0.6, -0.3, 0.3);
      a[o + J.NOZ] = 0.16 * sim.ab[i] - 0.07 * sim.spool[i] * (1 - sim.ab[i]); a[o + J.AB] = sim.ab[i]; a[o + J.HIDE] = sim.hide[i] | ((~sim.msl[i] & 255) << 13);
      a[o + J.DMG] = clamp(1 - sim.hull[i] / 100, 0, 1);
    }
    const M = sim.mis; for (let i = 0, o = 0; i < NM; i++, o += MS) if (M[o + MF.LIVE]) add(2, M[o], M[o + 1], M[o + 2], M, o + MF.Q, 100 + i);
    const D = sim.deb;
    for (let i = 0, o = 0; i < ND; i++, o += DS) {
      if (D[o + 14] <= 0 || D[o + 13] === 100) continue;
      const part = D[o + 13] > 100 ? SHARD[D[o + 13] - 101] : D[o + 13], j = add(3, D[o], D[o + 1], D[o + 2], D, o + 6, 200 + i); if (j < 0) continue;
      let keep = 1 << part; if (part === PART.WING_L) keep |= 1 << PART.FLAP_L; else if (part === PART.WING_R) keep |= 1 << PART.FLAP_R; else if (part === PART.FIN_L) keep |= 1 << PART.RUD_L; else if (part === PART.FIN_R) keep |= 1 << PART.RUD_R;
      const from = D[o + 16], kit = sim.kits[from] ?? sim.kits[0]; dress(a, j, kit); a[j + J.TEX] = from ? this.slotFor(kit) : 0; a[j + J.HIDE] = ~keep & 0x1fffff; a[j + J.DMG] = 0.85; const v = pivotOf(kit.jet, part); for (let k = 0; k < 3; k++) a[j + J.PIV + k] = v[k];
    }
    return n;
  }

  /**
   * Smoothness first. What a frame costs this thread is weighed against one refresh of the display. When it does not
   * fit, sharpness goes first, in steps that take effect within a few frames: inner resolution, then canvas
   * resolution. Only when all of that is spent does a fast display get every second refresh; the full rate is tried
   * again after a while, less and less often if it keeps failing. World detail follows how long a pass takes in the
   * background, which never affects the frame rate.
   */
  private govern(now: number, gap: number, period: number): void {
    const miss = gap > period * 1.45 ? 1 : 0, t = Math.min(gap, 200) / 1000; this.late += (miss - this.late) * Math.min(1, t * 3.6); this.jam += (miss - this.jam) * Math.min(1, t * 0.45); this.strain += (this.busy - this.strain) * Math.min(1, t * 0.7);
    if (++this.gn < 8) return; this.gn = 0; const g = this.ui.set.gfx;
    if (this.gpu) { this.pace(now); this.fx.budget = this.late > 0.3 ? 0.7 : 1; return; }
    // a picture shaded at low density gains nothing from a finer display pass
    const lo = Math.max(g === "performance" ? 1 : 0, this.scale < 0.6 ? 2 : this.scale < 0.8 ? 1 : 0, this.bar), hi = g === "ultra" ? 1 : 2, over = this.late > 0.22 || this.busy > period * 0.88, since = now - this.sizeT, one = this.best * this.div;
    const eased = () => { this.sizeT = now; this.calm = 0; this.late *= 0.35; };
    // few cores and a fast display: the shading worker leaves part of its time to the threads that put frames on screen
    const brisk = one < 12 && this.small; this.painter.passGap = this.small ? (brisk ? clamp(this.painter.passMs * 1.3, 70, 260) : 70) : 55; this.painter.skyGap = this.small ? (brisk ? 850 : 600) : 260;
    if (over) {
      this.calm = 0;
      if (this.level < hi) { if (since > 350) { if (since < 6000) { this.bar = this.level + 1; this.barT = now; } this.level++; this.busy *= 0.8; eased(); } }
      else if (this.fit > LEAN && g !== "ultra") { if (since > 900) { this.fit = LEAN; this.busy *= 0.8; eased(); } }
      // half the refreshes only when a frame really does not fit into one: hiccups from outside would not go away
      else if (one < 15 && since > 3000 && (Math.min(this.busy, this.strain) > one * 0.95 || this.jam > 0.55)) { this.jam = 0; this.strain = 0; this.div++; this.divT = now; this.patience = Math.min(60000, this.patience * 2); eased(); }
    } else if (this.late < 0.06) {
      if (this.bar && now - this.barT > 25000) this.bar = 0;
      if (this.div > 1 && (now - this.divT > this.patience || (now - this.divT > 2500 && Math.max(this.busy, this.strain) < this.best * (this.div - 1) * 0.8))) { this.div--; this.jam = 0; this.level = hi; eased(); }
      else if (this.busy < period * 0.56 && ++this.calm > 12 && since > 2000 && this.div === 1) { if (this.fit < 1) { if (since > 30000) { this.fit = 1; eased(); } } else if (this.level > lo) { this.level--; eased(); } }
    } else this.calm = 0;
    this.level = clamp(this.level, Math.min(lo, hi), hi); if (g === "ultra") this.fit = 1;
    // detail: a new pass every six to eight refreshes
    const n = this.painter.passes, pf = this.painter.passMs, goal = this.small ? 180 : this.lite ? 120 : 104, sLo = g === "ultra" ? 0.8 : g === "performance" ? 0.4 : 0.46, sHi = g === "performance" ? 0.8 : 1;
    if (n !== this.seen) { this.seen = n; this.scale = clamp(pf > goal * 1.12 ? this.scale * 0.95 : pf < goal * 0.85 ? this.scale * 1.03 : this.scale, sLo, sHi); }
    this.tier = this.late > 0.35 ? 2 : this.late > 0.18 ? 1 : 0; this.fx.budget = [1, 0.8, 0.55][this.tier];
  }

  /**
   * Keeps frames on the display's own rhythm. A GPU that falls behind shades fewer pixels first; only when that is
   * exhausted, or the page thread itself cannot keep up, does a fast display get every second refresh.
   */
  private pace(now: number): void {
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

  private stats(): void {
    const n = performance.now(), s = this.sim; if (n - this.fpsT < 200) return;
    const f = (this.frames - this.lastS) / ((n - this.fpsT) / 1000); this.fpsT = n; this.lastS = this.frames; const res = `${this.VW} x ${this.vh}`;
    if (this.ui.phase === "title") { if (res !== this.ui.res) this.put({ res }); return; } // nothing else on the menu moves: no reason to render the page
    const u: Partial<Ui> = { msl: s.msl[0], flares: s.flares[0], ammo: s.ammo[0], hull: Math.max(0, Math.round(s.hull[0])), kt: Math.round(s.ias[0] * KT), mach: s.mach[0], alt: Math.round((s.pos[1] * FT) / 100) * 100, kills: s.kills[0], down: s.st[0] !== ST.FLY, fps: this.ui.fps + (f - this.ui.fps) * 0.35, res, rails: s.pf[PF.RAILS], heat: Math.round(s.gunH[0] * 25) / 25, jam: s.jam[0] === 1 };
    if (this.ui.roster) u.roster = this.roster();
    const old = this.ui.feed; if (old.length && n - this.lastT > 7000) u.feed = old.slice(1), (this.lastT = n);
    this.put(u);
  }
  private roster(): Row[] {
    const s = this.sim, r: Row[] = [];
    for (let i = 0; i < MJ; i++) if (i === 0 || s.st[i] !== ST.OFF) r.push({ name: s.names[i] || "VIPER-1", color: i && s.team[i] === 0 ? FRIEND : TRIMS[s.kits[i].trim].hex, kind: i === 0 ? "You" : s.kind[i] === KIND.BOT ? "Bot" : s.kind[i] === KIND.WING ? "Wingman" : "Pilot", kills: s.kills[i], deaths: s.deaths[i], me: i === 0 });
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
  /** Opens or joins a room and stays in the menu: its lobby shows who is there, and launch() flies into it. */
  async room(create: boolean, code: string): Promise<void> {
    const s = this.ui.set, here = this.ui.here; if (this.net) this.drop(); this.put({ error: "", link: create ? "Opening a room" : `Joining ${code}` });
    const cfg: RoomCfg = { seed: this.ui.seed, biome: here, biomeId: here, weather: s.weather < 0 ? 1 : s.weather, weatherAuto: s.weather < 0, tod: s.time < 0 ? START_AUTO : TIMES[s.time].h, todAuto: s.time < 0, bots: s.bots, skill: s.skill };
    const net = new Net({
      welcome: (w) => { if (this.net) this.adopt(w); }, join: (q) => { this.peer(q); this.feed(`${q.name} joined`, TRIMS[fromWire(q.kit, q.accent).trim].hex); this.net?.kit(toWire(this.ui.set.kit)); }, leave: (id) => this.gone(id), host: (id) => { this.hostId = id; this.sim.isHost = id === this.net?.id; this.crew(); this.feed(this.sim.isHost ? "You are now hosting" : "Host changed"); },
      cfg: (c, clock) => this.shared(c, clock), frame: (f, a) => this.frame(f, a), clock: (c) => { if (Math.abs(c - this.env.clock) > 0.25) this.env.clock = c; }, kit: (id, k) => this.refit(id, fromWire(k)),
      link: (l) => { this.put({ link: l === "retry" ? "Reconnecting" : l === "down" ? "Offline" : "" }); if (l === "down") { this.feed("Connection lost. Continuing solo.", "#ffb02e"); const title = this.ui.phase === "title"; for (const [id] of this.slots) this.gone(id); this.drop(); if (title) this.put({ error: "Connection to the room was lost. Solo patrol is ready." }); } },
    });
    try {
      const w = await net.connect(create, code, s.name, cfg, toWire(s.kit));
      if (w.cfg.seed !== this.built.seed) await this.reseed(w.cfg.seed);
      const b = clamp(Math.round(w.cfg.biomeId ?? w.cfg.biome ?? 7), 0, BIOME.length - 1); this.net = net; this.put({ here: b }); this.adopt(w); this.sim.teleport(b); this.cam.snap(this.sim); this.snapEx = true; this.dirty = 14; net.kit(toWire(s.kit));
      try { history.replaceState(null, "", `${location.pathname}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(location.search)), room: w.room })}`); } catch { /* sandboxed frame */ }
      this.put({ link: "" }); if (create) await this.copyLink();
    } catch (e) { net.close(); this.put({ error: e instanceof Error ? e.message : String(e), link: "" }); }
  }
  async copyLink(): Promise<void> { try { const u = new URL(location.href); u.searchParams.set("room", this.ui.room); await navigator.clipboard.writeText(u.toString()); this.feed(`Room ${this.ui.room} link copied`); this.put({ copied: Date.now() }); } catch { this.feed(`Room code ${this.ui.room}`); } }
  private crew(): void {
    if (!this.net) return; const s = this.sim, me = this.net.id;
    this.put({ crew: [{ id: me, name: s.names[0], kit: s.kits[0], host: this.hostId === me, me: true }, ...[...this.slots].map(([id, k]) => ({ id, name: s.names[k], kit: s.kits[k], host: id === this.hostId, me: false }))], count: this.slots.size + 1 });
  }
  private refit(id: number, k: Kit): void { const n = this.slots.get(id); if (n !== undefined && paintKey(k) + k.trim + k.canopy + k.burner !== paintKey(this.sim.kits[n]) + this.sim.kits[n].trim + this.sim.kits[n].canopy + this.sim.kits[n].burner) { this.sim.equip(n, k); this.crew(); } }

  private adopt(w: Welcome): void {
    const s = this.sim; s.online = true; s.netId[0] = w.id; s.names[0] = w.name; this.hostId = w.host; s.isHost = w.host === w.id;
    for (const id of [...this.slots.keys()]) if (!w.players.some((q) => q.id === id)) this.gone(id);
    for (const q of w.players) this.peer(q);
    this.shared(w.cfg, w.clock); this.put({ room: w.room }); this.crew();
  }
  private shared(c: RoomCfg, clock: number): void {
    const e = this.env, s = this.sim, set = { ...this.ui.set, weather: c.weatherAuto ? -1 : c.weather, time: c.todAuto ? -1 : Math.max(0, TIMES.findIndex((t) => Math.abs(t.h - c.tod) < 0.05)), bots: c.bots, skill: c.skill };
    e.weatherAuto = c.weatherAuto; e.todAuto = c.todAuto; this.wx0 = c.weather; this.tod0 = c.tod; e.clock = clock; if (!c.weatherAuto) e.setWeather(c.weather); if (!c.todAuto && Math.abs(e.tod - c.tod) > 0.01) { e.tod = c.tod; this.snapEx = true; }
    if (this.ui.phase === "fly") s.setBots(c.bots, c.skill, false); for (let k = 1; k <= 8; k++) { s.netId[k] = -100 - k; if (!s.isHost && s.net[k * 11] === 0) s.st[k] = ST.OFF; }
    this.dirty = 12; this.put({ set });
  }
  private peer(q: Peer): void {
    if (this.slots.has(q.id)) return;
    for (let k = REMOTE0; k < MJ; k++) if (![...this.slots.values()].includes(k)) { const s = this.sim; this.slots.set(q.id, k); s.st[k] = ST.OFF; s.kind[k] = KIND.REMOTE; s.team[k] = k; s.netId[k] = q.id; s.names[k] = q.name; s.equip(k, fromWire(q.kit, q.accent)); s.kills[k] = s.deaths[k] = 0; break; }
    this.crew();
  }
  private gone(id: number): void { const k = this.slots.get(id); if (k === undefined) return; this.feed(`${this.sim.names[k]} left`); this.sim.st[k] = ST.OFF; this.slots.delete(id); this.crew(); }

  private pack(i: number, a: Wire): void {
    const s = this.sim, o = i * 3, q = i * 4, r = (v: number, k: number) => Math.round(v * k) / k;
    a.push(r(wrapW(s.pos[o]), 10), r(s.pos[o + 1], 10), r(wrapW(s.pos[o + 2]), 10), r(s.vel[o], 10), r(s.vel[o + 1], 10), r(s.vel[o + 2], 10), r(s.q[q], 1e4), r(s.q[q + 1], 1e4), r(s.q[q + 2], 1e4), r(s.q[q + 3], 1e4),
      (s.ab[i] > 0.4 ? 1 : 0) | (s.brake[i] > 0.4 ? 2 : 0) | (s.firing[i] && s.ammo[i] > 0 ? 4 : 0) | (i === 0 && this.ui.paused ? 8 : 0) | (s.st[i] !== ST.FLY ? 16 : 0) | (s.st[i] === ST.DEAD ? 32 : 0), Math.max(0, Math.round(s.hull[i])), s.kills[i], s.deaths[i]);
  }
  /** 20 Hz own state; the host adds its bots at 12 Hz. */
  private beat(now: number): void {
    if (this.ui.phase !== "fly") return; const n = this.net!; if (now - this.sendT < 1000 / n.hz - 3) return; this.sendT = now;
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
    if (a[0] === "k") { const v = (i: number) => Number(a[i]); this.refit(from, cleanKit({ jet: v(1), livery: v(2), trim: v(3), canopy: v(4), burner: v(5), spec: v(6), tail: v(7) })); return; }
    if (a[0] === "b") { if (from === this.hostId && !s.isHost) for (let o = 1; o + 14 < a.length + 1; o += 15) { const b = Number(a[o]); if (b >= 1 && b <= 8) this.state(b, a, o + 1); } return; }
    if (a[0] !== "e") return;
    const n = (i: number) => Number(a[i]) || 0, bot = -n(2) - 100;
    switch (a[1]) {
      case "msl": { s.msl[k] |= 1; const t = n(3) ? this.slotOf(n(3), from) : -1; s.fireMissile(k, t, n(2)); break; }
      case "bmsl": if (bot > 0 && bot < 9) { s.msl[bot] |= 1; s.fireMissile(bot, n(3) ? this.slotOf(n(3), from) : -1); } break;
      case "flr": s.flares[k] = 6; s.dropFlares(k); break;
      case "bflr": if (bot > 0 && bot < 9) { s.flares[bot] = 6; s.dropFlares(bot); } break;
      case "die": s.kill(k, n(2) ? this.slotOf(n(2), from) : -1, String(a[4])); break;
      case "bdie": if (bot > 0 && bot < 9) s.kill(bot, n(3) ? this.slotOf(n(3), from) : -1, String(a[5])); break;
      case "boom": s.netBoom(k, n(2)); break;
      case "bboom": if (bot > 0 && bot < 9) s.netBoom(bot, n(3)); break;
      case "hit": { const t = this.slotOf(n(2), from), by = n(5) ? this.slotOf(n(5), from) : k; if (t === 0 || (s.isHost && t > 0 && t < 9)) s.damage(t, clamp(n(3), 0, 60), by, String(a[4]), s.pos[Math.max(0, by) * 3], s.pos[Math.max(0, by) * 3 + 2]); break; }
    }
  }
  get regions(): readonly string[] { return BIOME.map((b) => b.name); }
  /** Scratch canvas factory kept here so callers need no DOM access. */
  static scratch(): Cv { return canvas(1); }
}
export { DEG };
