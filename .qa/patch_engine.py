exec(open('/tmp/qa/patch_sim.py').read().split('# ── livery: only')[0])
f=F('src/game/engine.ts')
def cut(a,b,new):
    i=f.t.index(a); j=f.t.index(b,i+1); f.t=f.t[:i]+new+f.t[j:]
f.rep('import { ACCENTS, FRIEND, TIMES, WORLD } from "./config";','import { FRIEND, TIMES, WEATHERS, WORLD } from "./config";')
f.rep('import { paintLivery, PART } from "./jetMesh";','import { cleanKit, fromWire, PF, SWEEP_MAX, tail2, toWire, TRIMS, type Kit } from "./hangar";\nimport { PART, pivotOf } from "./jetMesh";\nimport { paintKey } from "./livery";')
f.rep('import { J, JOB } from "./raster";','import { BIG, dress, J, JOB, SLOTS } from "./raster";')
f.rep('''export interface Settings {
  region: number;''','''export interface Settings {
  /** -1 = surprise me. */
  region: number;''')
f.rep('name: string; vol: number;\n}','name: string; vol: number; kit: Kit;\n}\n/** Someone in the room, as the lobby shows them. */\nexport interface Mate { id: number; name: string; kit: Kit; host: boolean; me: boolean }')
f.rep('gpu: boolean; down: boolean; map: boolean;\n}','gpu: boolean; down: boolean; map: boolean;\n  rails: number; heat: number; jam: boolean; /** Region the showcase is really in, hangar camera, room members, and when the invite was last copied. */ here: number; show: number; crew: Mate[]; copied: number;\n}')
cut('const lin = (hex: string)','const START_AUTO','''const SHARD = [PART.FLAP_L, PART.STAB_R, PART.FIN_L];
const cleanName = (s: unknown): string => (typeof s === "string" ? s.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) : "");
/** Stored settings from any earlier version, made whole. */
function sane(s: Partial<Settings>): Settings {
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d);
  return { region: n(s.region, -1, BIOME.length - 1, 7), weather: n(s.weather, -1, WEATHERS.length - 1, 1), time: n(s.time, -1, TIMES.length - 1, 3), bots: n(s.bots, 0, 8, 3), skill: n(s.skill, 0, 2, 1), gcas: s.gcas === true, wing: s.wing === true, gfx: s.gfx === "ultra" || s.gfx === "performance" ? s.gfx : "auto", name: cleanName(s.name), vol: typeof s.vol === "number" ? clamp(s.vol, 0, 1) : 0.7, kit: cleanKit(s.kit) };
}
const dice = (): number => Math.floor(Math.random() * BIOME.length);
''')
f.rep('set: { region: 7, weather: 1, time: 3, bots: 3, skill: 1, gcas: false, wing: false, gfx: "auto", name: "", vol: 0.7, ...set },','set: sane(set),')
f.rep('down: false, map: true,\n    };','down: false, map: true, rails: 4, heat: 0, jam: false, here: 7, show: 0, crew: [], copied: 0,\n    };\n    this.ui.here = this.ui.set.region < 0 ? dice() : this.ui.set.region;')
f.rep('      const livery = paintLivery().data; for (const slot of [0, 2]) void this.aux.call({ k: "livery", slot, px: livery });\n','')
f.rep('''    this.sim.names[0] = this.ui.set.name || "VIPER-1"; this.sim.accent[0] = 255;''','''    this.sim.names[0] = this.ui.set.name || "VIPER-1"; this.sim.equip(0, this.ui.set.kit); this.plate();''')
f.rep('''this.environment(true); this.sim.teleport(this.ui.set.region); this.cam.view = VIEW.ORBIT;''','''this.environment(true); this.sim.teleport(this.ui.here); this.cam.view = VIEW.ORBIT; this.coat();''')
# settings
cut('  set(p: Partial<Settings>): void {','  private environment(snap: boolean','''  set(p: Partial<Omit<Settings, "kit">> & { kit?: Partial<Kit> }): void {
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
  private plate(): void { const s = this.ui.set; this.panel.badge = { text: `${s.name || "VIPER-1"} \\u00b7 ${tail2(s.kit.tail)}`, hex: TRIMS[s.kit.trim].hex }; }

''')
cut('  solo(): void {','  private enter(): void {','''  /** Starts the sortie: alone, or into the room whose lobby we are in. */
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
''')
f.rep('''this.sim.inp.active = false; this.sim.orbit = false; this.since = performance.now();''','''this.demo = false; this.sim.inp.active = false; this.sim.orbit = false; this.since = performance.now();''')
f.rep('''    this.net?.close(); this.net = null; this.slots.clear(); const s = this.sim;
    for (let i = 1; i < MJ; i++) s.st[i] = ST.OFF;''','''    this.drop(); const s = this.sim;
    for (let i = 1; i < MJ; i++) s.st[i] = ST.OFF;''')
f.rep("this.sound.hush(false); this.environment(true); this.sim.accent[0] = 255; this.dirty = 6;\n    this.put({ phase: \"title\", paused: false, room: \"\", count: 1, link: \"\", roster: null, feed: [] });","this.sound.hush(false); this.environment(true); this.dirty = 6;\n    this.put({ phase: \"title\", paused: false, roster: null, feed: [] });")
f.rep("  pause(on = !this.ui.paused): void {","  /** Leaves the room, if there is one. */\n  private drop(): void {\n    this.net?.close(); this.net = null; for (const k of this.slots.values()) this.sim.st[k] = ST.OFF; this.slots.clear(); this.sim.online = false; this.sim.isHost = true; this.put({ room: \"\", count: 1, link: \"\", crew: [] });\n    try { const q = new URLSearchParams(location.search); if (q.has(\"room\")) { q.delete(\"room\"); history.replaceState(null, \"\", `${location.pathname}${q.size ? `?${q}` : \"\"}`); } } catch { /* sandboxed frame */ }\n  }\n  leave(): void { if (this.ui.phase === \"title\") this.drop(); }\n  pause(on = !this.ui.paused): void {")
# frame pipeline
f.rep('''    if (this.small && !fly && gap < 30 && this.ui.phase === "title") return;''','''    // the menu keeps the full refresh rate while there is time to spare, and half of it on machines where the page needs the rest
    const title = this.ui.phase === "title"; if (title) this.idle = this.idle ? this.busy > 6.5 : this.busy > 9; const half = title && this.idle; if (half && gap < period * 1.7) return;''')
f.rep("  private seen = 0;" if "  private seen = 0;" in f.t else "private sizeT = 0; private seen = 0;","private sizeT = 0; private seen = 0; private idle = false; private room4 = { x: 0, y: 0, w: 1, h: 1 }; private glass: number[][] = [];")
f.rep("env.tick(dt, this.tod0, this.wx0, this.ui.seed); this.lightning(dt); this.passes();","env.tick(dt, this.tod0, this.wx0, this.ui.seed); this.lightning(dt); this.passes(); if (title) this.flaunt(dt);")
f.rep('''    cam.side = VW > VH * 1.15 ? 0.27 : 0;
''','''    if (!fly || this.ui.paused) { if (this.dirty > 0 || this.frames % 8 === 0) this.survey(); if (title) { const F = 0.74 * Math.max(VW, VH * 0.95), q = this.room4; cam.stage((q.x * VW) / F, (q.y * VH) / F, clamp(Math.max((20.5 * F) / (q.w * VW), (11.5 * F) / (q.h * VH)), 21, 64)); } } else this.glass.length = 0;
''')
f.rep("      c.putImageData(v.render(p, VW, vh, this.level, VH), 0, 0);","      v.glass = this.glass; c.putImageData(v.render(p, VW, vh, this.level, VH), 0, 0);")
f.rep("    const b = this.bolt; b.t += dt;","    // the pause menu frosts everything, so there is nothing to draw on top\n    if (this.ui.paused && this.glass.length) { this.stats(); this.frames++; const all = performance.now() - t0; this.cost[1] = all - this.cost[0]; if (!frozen) this.govern(now, gap, period, all); return; }\n    const b = this.bolt; b.t += dt;")
f.rep("time: this.time, dt, dpr });\n    if (fly) {","time: this.time, dt, dpr, holes: title ? this.glass : [] });\n    if (fly) {")
f.rep("if (!frozen) this.govern(now, gap, period, all);\n  }","if (!frozen) this.govern(now, gap, half ? period * 2 : period, all);\n  }\n  /** Reads from the page where the aircraft has room to stand and which panels are glass. Glass is frosted inside the picture itself: a browser without a GPU would spend several milliseconds a frame on the CSS filter. */\n  survey(): void {\n    const q = this.el.root, W = innerWidth, H = innerHeight, s = q.querySelector(\"[data-stage]\")?.getBoundingClientRect(); this.glass.length = 0;\n    this.room4 = s && s.width > 60 && s.height > 60 ? { x: (s.left + s.right) / 2 / W - 0.5, y: 0.5 - (s.top + s.bottom) / 2 / H, w: s.width / W, h: s.height / H } : { x: 0, y: 0, w: 1, h: 1 };\n    if (!this.gpu) for (const e of Array.from(q.querySelectorAll<HTMLElement>(\"[data-frost]\"))) { const r = e.getBoundingClientRect(), k = this.dpr; if (r.width > 8 && r.height > 8) this.glass.push([Math.round(r.left * k), Math.round(r.top * k), Math.round(r.right * k), Math.round(r.bottom * k), (Number(e.dataset.frost) || 0) * k]); }\n  }\n  /** Shows off what the page is about: burner lit without gaining speed, swing wings at work. */\n  private flaunt(dt: number): void {\n    const s = this.sim; if (s.kits[0].jet === 2) s.sweep[0] = 0.5 - 0.5 * Math.cos(this.time * 0.55);\n    s.ab[0] += ((this.demo || this.cam.show === 3 ? 1 : 0) - s.ab[0]) * Math.min(1, dt * 9); const V = Math.hypot(s.vel[0], s.vel[1], s.vel[2]); if (V > 240) for (let i = 0; i < 3; i++) s.vel[i] *= 240 / V;\n  }")
# draw jobs
f.rep("      for (let k = 0; k < 5; k++) a[o + J.SURF + k] = sim.surf[i * 5 + k];\n      a[o + J.NOZ]","      const kit = sim.kits[i], S = i * 5, pull = (sim.surf[S] + sim.surf[S + 1]) * 0.5; dress(a, o, kit); for (let k = 0; k < 5; k++) a[o + J.SURF + k] = sim.surf[S + k];\n      const slot = i ? this.slotFor(kit) : 0; a[o + J.TEX] = slot; a[o + J.REV] = this.rev[slot];\n      if (kit.jet === 2) a[o + J.SWEEP] = SWEEP_MAX * sim.sweep[i]; else if (kit.jet === 4) a[o + J.CANARD] = clamp(-pull * 0.85, -0.42, 0.5) + 0.004; else if (kit.jet < 2) a[o + J.VEC] = clamp(pull * 0.6, -0.3, 0.3);\n      a[o + J.NOZ]")
f.rep("| ((~sim.msl[i] & 15) << 13);\n      const col = sim.accent[i] === 255 ? FRI : ACC[sim.accent[i] % 12]; for (let k = 0; k < 3; k++) a[o + J.ACC + k] = col[k]; a[o + J.TEX] = i === 0 ? 0 : 2;\n","| ((~sim.msl[i] & 255) << 13);\n")
f.rep("a[j + J.HIDE] = ~keep & 0x1ffff; a[j + J.DMG] = 0.85; const v = PIVOT[part] ?? [0, 0, 0]; for (let k = 0; k < 3; k++) { a[j + J.PIV + k] = v[k]; a[j + J.ACC + k] = 0.2; }","const from = D[o + 16], kit = sim.kits[from] ?? sim.kits[0]; dress(a, j, kit); a[j + J.TEX] = from ? this.slotFor(kit) : 0; a[j + J.HIDE] = ~keep & 0x1fffff; a[j + J.DMG] = 0.85; const v = pivotOf(kit.jet, part); for (let k = 0; k < 3; k++) a[j + J.PIV + k] = v[k];")
# stats / roster
f.rep("this.fpsT = n; this.lastS = this.frames;","this.fpsT = n; this.lastS = this.frames; const res = `${this.VW} x ${this.vh}`;\n    if (this.ui.phase === \"title\") { if (res !== this.ui.res) this.put({ res }); return; } // nothing else on the menu moves: no reason to render the page")
f.rep("res: `${this.VW} x ${this.vh}` };","res, rails: s.pf[PF.RAILS], heat: Math.round(s.gunH[0] * 25) / 25, jam: s.jam[0] === 1 };")
f.rep("color: s.accent[i] === 255 ? FRIEND : ACCENTS[s.accent[i] % 12],","color: i && s.team[i] === 0 ? FRIEND : TRIMS[s.kits[i].trim].hex,")
# rooms
cut('  async room(create: boolean, code: string)','  private adopt(w: Welcome)','''  /** Opens or joins a room and stays in the menu: its lobby shows who is there, and launch() flies into it. */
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

''')
f.rep("s.names[0] = w.name; s.accent[0] = w.accent; this.hostId","s.names[0] = w.name; this.hostId")
f.rep("this.shared(w.cfg, w.clock); this.put({ room: w.room, count: w.players.length + 1 });","this.shared(w.cfg, w.clock); this.put({ room: w.room }); this.crew();")
f.rep("    s.setBots(c.bots, c.skill, false); for (let k = 1; k <= 8; k++)","    if (this.ui.phase === \"fly\") s.setBots(c.bots, c.skill, false); for (let k = 1; k <= 8; k++)")
f.rep("s.accent[k] = q.accent; s.kills[k]","s.equip(k, fromWire(q.kit, q.accent)); s.kills[k]")
f.rep("    this.put({ count: this.slots.size + 1 });\n  }\n  private gone","    this.crew();\n  }\n  private gone")
f.rep("this.slots.delete(id); this.put({ count: this.slots.size + 1 }); }","this.slots.delete(id); this.crew(); }")
f.rep("const n = this.net!; if (now - this.sendT","if (this.ui.phase !== \"fly\") return; const n = this.net!; if (now - this.sendT")
f.rep("    if (a[0] === \"s\") { this.state(k, a, 1); return; }","    if (a[0] === \"s\") { this.state(k, a, 1); return; }\n    if (a[0] === \"k\") { const v = (i: number) => Number(a[i]); this.refit(from, cleanKit({ jet: v(1), livery: v(2), trim: v(3), canopy: v(4), burner: v(5), spec: v(6), tail: v(7) })); return; }")
f.rep("case \"msl\": { s.msl[k] = 15; const t","case \"msl\": { s.msl[k] |= 1; const t")
f.rep("if (bot > 0 && bot < 9) { s.msl[bot] = 15; s.fire","if (bot > 0 && bot < 9) { s.msl[bot] |= 1; s.fire")
f.rep("dispose(): void { this.stopped = true;","dispose(): void { this.stopped = true; clearTimeout(this.fine);")
f.save()
