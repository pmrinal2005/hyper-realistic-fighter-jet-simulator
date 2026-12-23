import re
exec(open('/tmp/qa/patch_sim.py').read().split('# ── livery: only')[0])

f=F('src/game/hangar.ts')
f.rep("m: { AB: 1.1, CD0: 0.9, WAVE: 0.9, HULL: 0.9 }","m: { AB: 1.1, CD0: 0.935, WAVE: 0.935, HULL: 0.9 }"); f.rep("FLRT: 0.55, CD0: 1.13, WAVE: 1.13 }","FLRT: 0.55, CD0: 1.115, WAVE: 1.115 }")
f.rep("return ((REF.G * Math.sqrt(n * n - 1)) / v) * 57.2958;","return ((REF.G * Math.sqrt(n * n - 1)) / v) * 57.2958 * 0.92; // the pull takes a moment to build")
f.save()

# ── native / viewer: spread + frost
f=F('src/game/native.ts'); f.rep("lay: Fn; skyblocks","lay: Fn; spread: Fn; frost: Fn; skyblocks"); f.save()
f=F('src/game/viewer.ts')
f.rep("interface Side { c: number; pol: number; idp: number;","interface Side { c: number; pol: number; idp: number; near: number;")
f.rep("gv: number; gq: number }; private k = 1;","gv: number; gq: number; tmp: number; ice: number }; private k = 1;")
f.rep("idp: b.take(TX / 4 + 90000), tdp:","idp: b.take(TX / 4 + 90000), near: b.take(TX / 4 + 90000), tdp:")
f.rep("gq: b.take(1024 * 4) }","gq: b.take(1024 * 4), tmp: b.take(TX / 4 + 90000), ice: b.take(ICE * 16) }")
f.rep("[I.IDP, q.idp]","[I.IDP, q.near]")
f.rep("ex.dilate(q.c, (l.nC + 7) >> 3, l.fh, q.raw);","ex.dilate(q.c, (l.nC + 7) >> 3, l.fh, q.raw); ex.spread(q.idp, q.near, (l.nC + 3) >> 2, l.ds, this.a.tmp);")
f.rep("RUNS = 24000, INK = 700_000;","RUNS = 24000, INK = 700_000, ICE = 40_000;")
f.rep("  /** Results of probe()","  /** Rectangles that turn to frosted glass, in display pixels: left, top, right, bottom, corner radius. */\n  glass: number[][] = [];\n  /** Results of probe()")
f.rep("    if (!this.img || this.img.width !== W","    for (const g of this.glass) { const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full); if (((x1 - x0) / 16 + 2) * ((y1 - y0) / 16 + 2) < ICE) ex.frost(this.a.out, W, x0, y0, x1, y1, this.a.ice, Math.min(g[4], (x1 - x0) >> 1, (y1 - y0) >> 1)); }\n    if (!this.img || this.img.width !== W")
f.save()

# ── worker / raster: kits instead of pixels, with a quick first coat
f=F('src/game/worker.ts')
f.rep('import { apply, applySun','import type { Kit } from "./hangar";\nimport { apply, applySun')
f.rep(".texture(m.slot as number, m.px as Uint8ClampedArray); return reply({});",".texture(m.slot as number, m.kit as Kit, m.quick === true); return reply({});")
f.save()
f=F('src/game/raster.ts')
f.rep("  /** Paints a kit into a slot and builds its mips. */\n  texture(slot: number, kit: Kit): void {","  /** Paints a kit into a slot and builds its mips. A quick coat has half the resolution: good enough until the choice settles. */\n  texture(slot: number, kit: Kit, quick = false): void {")
f.rep("let w = 1024 >> l0, s: Uint8Array | Uint8ClampedArray = paintLivery(kit, w);\n    for (let l = 0; l < at.length; l++) {","quick &&= l0 === 0; let w = 1024 >> (quick ? 1 : l0), s: Uint8Array | Uint8ClampedArray = paintLivery(kit, w);\n    if (quick) { const u = this.n.i32, v = new Int32Array(s.buffer as ArrayBuffer, s.byteOffset, w * w), a = at[0] >> 2; for (let y = 0; y < 1024; y++) for (let x = 0, r = (y >> 1) * w, o = a + y * 1024; x < 1024; x++) u[o + x] = v[r + (x >> 1)]; }\n    for (let l = quick ? 1 : 0; l < at.length; l++) {")
f.save()

# ── painter: anything that changes how an aircraft looks makes its picture stale
f=F('src/game/painter.ts')
f.rep("jobs[o + J.TYPE] * 100 + jobs[o + J.TEX], jobs[o + J.DMG] * 4];","jobs[o + J.TYPE] * 100 + jobs[o + J.TEX], jobs[o + J.DMG] * 4, jobs[o + J.CANARD], jobs[o + J.VEC], jobs[o + J.REV], (jobs[o + J.ACC] * 3.1 + jobs[o + J.ACC + 1] * 5.7 + jobs[o + J.ACC + 2] * 9.3 + jobs[o + J.CAN] * 2.3 + jobs[o + J.CAN + 2] * 4.1 + jobs[o + J.BURN] * 1.7 + jobs[o + J.BURN + 2] * 3.7 + jobs[o + J.MIRROR]) * 10];")
f.save()

# ── art and scene
f=F('src/game/art.ts')
f.rep('import { clamp, mulberry, smooth } from "./math";','import { BURNERS, JETS } from "./hangar";\nimport { clamp, mulberry, smooth } from "./math";')
f.rep("function planform(blur: number): Cv {\n  const c = canvas(128), g = ctx2d(c), k = 128 / 24, half = [[0, -9.7], [0.9, -6], [1.2, -4.4], [1.95, -1.6], [6.75, 3.05], [6.75, 4.5], [1.95, 5.05], [1.8, 5.9], [4.35, 7.55], [4.35, 8.9], [1.5, 8.3], [0.8, 8.2], [0, 7.5]];","function planform(half: [number, number][], blur: number): Cv {\n  const c = canvas(128), g = ctx2d(c), k = 128 / 24;")
a=f.t.index("  /** Burner plume, nozzle at u = 0"); b=f.t.index("  readonly shell = paint(")
f.t=f.t[:a]+'''  /** Burner plume in one of the exhaust styles: nozzle at u = 0, a hot core, Mach diamonds that fade downstream, a coloured rim. */
  flame(style: number): Cv {
    return (this.plumes[style] ??= paint(256, 64, (u, v, o) => {
      const b = BURNERS[style], y = Math.abs(v * 2 - 1), R = 0.74 * Math.pow(1 - u, 0.5) + 0.015, e = Math.exp(-((y / R) ** 2) * 2.4), f = Math.pow(1 - u, 1.35), k = Math.exp(-((y / (R * 0.45)) ** 2) * 2) * f, edge = smooth(0.35, 0.95, y / R) * smooth(0.75, 0.05, u);
      let d = 0; for (let i = 0; i < 7; i++) { const c = 0.06 + i * 0.112, w = 0.3 * Math.pow(1 - u, 0.7) + 0.02, l = Math.abs(u - c) / 0.05 + y / w; d += (ga(u - c, 0.022 + i * 0.002) * ga(y, w) * 0.75 + Math.max(0, 1 - l) * 0.6) * (1 - i * 0.115); }
      const hot = Math.min(1, k * 1.15 + d); for (let i = 0; i < 3; i++) { const body = b.body[i] + (b.rim[i] - b.body[i]) * edge; o[i] = body + (b.core[i] - body) * hot; }
      o[3] = Math.min(1, e * f * 0.5 + k * 0.55 + d * 0.95) * smooth(1, 0.86, y);
    }));
  }
  private plumes: Cv[] = [];
'''+f.t[b:]
f.rep("  readonly shadowNear = planform(4);\n  readonly shadowFar = planform(13);\n","  shadow(jet: number, far: boolean): Cv { const k = jet * 2 + (far ? 1 : 0); return (this.shades[k] ??= planform(JETS[jet].plan, far ? 13 : 4)); }\n  private shades: Cv[] = [];\n")
f.save()
f=F('src/game/scene.ts')
f.rep('import { clamp, mulberry, qrot, smooth, wrapD } from "./math";','import { BURNERS, JETS } from "./hangar";\nimport { clamp, mulberry, qrot, smooth, wrapD } from "./math";')
f.rep("cockpit: number; budget: number;","cockpit: number; budget: number; /** Panels of the page the aircraft must not be drawn over: left, top, right, bottom. */ holes: number[][];")
f.rep("c.beginPath(); c.rect(0, 0, S.VW, S.VH); c.clip();\n    c.imageSmoothingEnabled","c.beginPath(); c.rect(0, 0, S.VW, S.VH); for (const h of S.holes) c.rect(h[0], h[1], h[2] - h[0], h[3] - h[1]); c.clip(\"evenodd\");\n    c.imageSmoothingEnabled")
f.rep("    this.basis(i);\n    const L = (5 + 4.4 * ab) * fl,","    this.basis(i); const jet = JETS[sim.kits[i].jet], [nx, ny, nz] = jet.noz, b = BURNERS[sim.kits[i].burner], h = b.halo, flame = this.art.flame(sim.kits[i].burner), wide = nx < 0.7 ? 0.46 : 0.6;\n    const L = (5 + 4.4 * ab) * fl,")
f.rep("const x = sim.rpos[a] + v[0] * 0.8 * s - v[6] * 8.1, y = sim.rpos[a + 1] + v[1] * 0.8 * s - v[7] * 8.1, z = sim.rpos[a + 2] + v[2] * 0.8 * s - v[8] * 8.1;","const x = sim.rpos[a] + v[0] * nx * s + v[3] * ny - v[6] * nz, y = sim.rpos[a + 1] + v[1] * nx * s + v[4] * ny - v[7] * nz, z = sim.rpos[a + 2] + v[2] * nx * s + v[5] * ny - v[8] * nz;")
f.rep("R = (0.6 * q.foc) / q.z;","R = (wide * q.foc) / q.z;")
f.rep("c.drawImage(this.art.flame, 0, 0);\n      }\n      const g = this.glow.get(255, 176, 96);","c.drawImage(flame, 0, 0);\n      }\n      const g = this.glow.get(h[0], h[1], h[2]);")
f.rep("this.spot(this.glow.get(255, 120, 60), x0 + dx * 0.25","this.spot(this.glow.get(b.rim[0] * 255, b.rim[1] * 255, b.rim[2] * 255), x0 + dx * 0.25")
f.rep("qrot(sim.rq, j * 4, id & 1 ? 6.7 : -6.7, 0, 4.4, v, 9);","const w = this.wt; sim.tip(j, w); qrot(sim.rq, j * 4, id & 1 ? w[0] : -w[0], w[1], w[2], v, 9);")
f.rep("  private trail(id: number): void {","  private wt = [0, 0, 0];\n  private trail(id: number): void {")
f.rep("const L = [-6.72, 0, 4.1, 255, 40, 30, 6.72, 0, 4.1, 40, 255, 110, 0, 1.0, 7.4, 255, 255, 255];","const w = this.wt; sim.tip(i, w); const L = [-w[0], w[1], w[2] - 0.4, 255, 40, 30, w[0], w[1], w[2] - 0.4, 40, 255, 110, 0, 1.0, JETS[sim.kits[i].jet].noz[2] - 1, 255, 255, 255];")
f.rep("c.globalAlpha = a; c.drawImage(this.art.flame, 0, 0); }","c.globalAlpha = a; c.drawImage(this.art.flame(1), 0, 0); }")
f.rep("this.quad(h < 190 ? this.art.shadowNear : this.art.shadowFar,","this.quad(this.art.shadow(sim.kits[i].jet, h >= 190),")
f.rep("if (sim.ab[0] > 0.2 && sim.st[0] === ST.FLY && sim.agl[0] < 260) put(sim.pos[0], sim.pos[1] - 2, sim.pos[2], 9 * sim.ab[0], 4 * sim.ab[0], 1.4 * sim.ab[0], 42);","if (sim.ab[0] > 0.2 && sim.st[0] === ST.FLY && sim.agl[0] < 260) { const b = BURNERS[sim.kits[0].burner].glow, e = 7.6 * sim.ab[0]; put(sim.pos[0], sim.pos[1] - 2, sim.pos[2], b[0] * e, b[1] * e, b[2] * e, 42); }")
f.save()

# ── HUD, map, panel
f=F('src/game/hud.ts')
f.rep('import { ACCENTS, FRIEND } from "./config";','import { FRIEND } from "./config";\nimport { PF, TRIMS } from "./hangar";')
f.rep("export const tintOf = (sim: Sim, j: number): string => (sim.accent[j] === 255 || sim.team[j] === 0 ? FRIEND : ACCENTS[sim.accent[j] % 12]);","/** Squadron colour of an aircraft; a wingman shows as a friend. */\nexport const tintOf = (sim: Sim, j: number): string => (j > 0 && sim.team[j] === 0 ? FRIEND : TRIMS[sim.kits[j].trim].hex);")
f.rep("    this.threats(h); this.cues(h);","    this.threats(h); this.cues(h); if (h.sim.st[0] === ST.FLY) this.heat(h);")
f.rep("  private bearing(h: HudIn","  /** Cannon temperature, only while it matters. */\n  private heat(h: HudIn): void {\n    const { sim } = h, t = sim.gunH[0], u = this.u, c = this.c; if (t < 0.3 && !sim.jam[0]) return;\n    const x = h.VW / 2, y = h.VH * 0.6, w = 58 * u, hot = sim.jam[0] === 1, col = hot ? RED : t > 0.75 ? AMB : G; c.globalAlpha = hot ? 1 : clamp((t - 0.3) * 4, 0, 0.9); c.fillStyle = \"rgba(0,16,11,.4)\"; c.fillRect(x - w, y, w * 2, 3 * u); c.fillStyle = col; c.fillRect(x - w, y, w * 2 * t, 3 * u);\n    if (hot) { this.font(10.5, 700); c.textAlign = \"center\"; this.txt(\"GUN COOLING\", x, y + 11 * u, RED); } c.globalAlpha = 1;\n  }\n\n  private bearing(h: HudIn")
f.rep("sim.aoa[0] > 0.36 ? AMB : G); ","sim.aoa[0] > sim.pf[PF.AMAX] - 0.07 ? AMB : G); ") if "sim.aoa[0] > 0.36 ? AMB : G); " in f.t else f.rep("sim.aoa[0] > 0.36 ? AMB : G);","sim.aoa[0] > sim.pf[PF.AMAX] - 0.07 ? AMB : G);")
f.save()
f=F('src/game/minimap.ts')
f.rep('c.rotate(hdg); c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,12,18,.8)";','c.rotate(hdg); c.fillStyle = tintOf(sim, 0); c.strokeStyle = "rgba(245,252,255,.95)";')
f.save()
f=F('src/game/panel.ts')
f.rep('import { ACCENTS, WORLD } from "./config";','import { WORLD } from "./config";\nimport { PF } from "./hangar";')
f.rep("    void ACCENTS;\n","")
f.rep("  /** Bumped whenever the painted part has changed. */","  /** Name plate on the coaming: callsign with tail number, and the squadron colour. */\n  badge = { text: \"\", hex: \"#22d3ee\" };\n  /** Bumped whenever the painted part has changed. */")
f.rep("const key = `${VW}x${VH}x${dpr}`;","const key = `${VW}x${VH}x${dpr}${this.badge.text}${this.badge.hex}`;")
f.rep("    const lit = night > 0.25, tick","    // engraved plate\n    if (this.badge.text) { const w = 118 * dpr, h = 15 * dpr, x = VW / 2 - w / 2, y = top - hood * 0.42; g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, \"#3a4146\"); g.addColorStop(1, \"#1b1f22\"); c.fillStyle = g; this.round(c, x, y, w, h, 2.5 * dpr); c.fill(); c.strokeStyle = \"rgba(210,225,232,.28)\"; c.lineWidth = dpr * 0.8; c.stroke(); c.fillStyle = this.badge.hex; c.fillRect(x + 4 * dpr, y + 3 * dpr, 3 * dpr, h - 6 * dpr); c.font = `700 ${Math.round(9 * dpr)}px ${MONO}`; c.textAlign = \"center\"; c.textBaseline = \"middle\"; c.fillStyle = \"#dfe8ec\"; c.fillText(this.badge.text, x + w / 2 + 3 * dpr, y + h * 0.54); }\n    const lit = night > 0.25, tick")
f.rep("for (let i = 0; i < 4; i++) { c.fillStyle = (sim.msl[0] >> i) & 1 ? \"#ffb02e\" : \"rgba(130,140,145,.28)\"; c.fillRect(q.x + (i - 1.5) * r * 0.17 - r * 0.045,","for (let i = 0, n = sim.pf[PF.RAILS]; i < n; i++) { c.fillStyle = (sim.msl[0] >> i) & 1 ? \"#ffb02e\" : \"rgba(130,140,145,.28)\"; c.fillRect(q.x + (i - (n - 1) / 2) * r * 0.15 - r * 0.045,")
f.save()

# ── showcase camera
f=F('src/game/camera.ts')
f.rep('import { clamp, ease, noise1, qnlerp, qrot, smooth, wrapD } from "./math";','import { clamp, ease, noise1, qnlerp, qrot, smooth, wrapD, wrapPi } from "./math";')
f.rep("  /** Horizontal framing offset for the title, radians. */\n  side = 0;\n","  /** Hangar camera: 0 orbit, 1 nose, 2 top, 3 exhaust. */\n  show = 0;\n  /** Where the aircraft should stand on the page: offset from the centre in focal lengths, and the distance that fits it there. */\n  private at = [0, 0, 26]; private want = [0, 0, 26]; private az = 2.4; private el = 0.15; private spin = 2.4;\n  stage(x: number, y: number, d: number): void { this.want[0] = x; this.want[1] = y; this.want[2] = d; if (this.cut) for (let i = 0; i < 3; i++) this.at[i] = this.want[i]; }\n")
a=f.t.index("      const w = time * 0.055 + 2.5, d = 25"); b=f.t.index("    } else {\n      const x = wrapD(this.wp[0]")
f.t=f.t[:a]+'''      const [ax, ay, d] = this.at, ce = Math.cos(this.el), x = ce * Math.sin(this.az), y = Math.sin(this.el), z = ce * Math.cos(this.az), rx = z / ce, rz = -x / ce, ux = -rz * y, uy = rz * x - rx * z, uz = rx * y;
      // looking past the aircraft puts it into the part of the page that is free; r = right, u = up of a camera aimed straight at it
      o[a] = x * d; o[a + 1] = y * d; o[a + 2] = z * d; o[a + 3] = 0.74; const s = uy < 0 ? -1 : 1; void time;
      look(-x - rx * ax - s * ux * ay, -y - s * uy * ay, -z - rz * ax - s * uz * ay, s * ux, s * uy, s * uz, this.rq, b);
'''+f.t[b:]
f.rep("    this.pose(this.rig, 1, sim, time);\n","    if (this.view === VIEW.ORBIT) {\n      const h = Math.atan2(sim.vel[0], -sim.vel[2]), m = this.show, k = ease(2.6, dt); if (m === 0) this.spin += dt * 0.115; else this.spin = this.az;\n      this.az += wrapPi((m === 0 ? this.spin : m === 1 ? Math.PI - h - 0.52 : m === 2 ? -h : 0.46 - h) - this.az) * (m === 0 ? 1 : k); this.el += ((m === 0 ? 0.15 + 0.09 * Math.sin(time * 0.13) : m === 1 ? 0.1 : m === 2 ? 1.28 : 0.2) - this.el) * k; for (let i = 0; i < 3; i++) this.at[i] += (this.want[i] - this.at[i]) * ease(5, dt);\n    }\n    this.pose(this.rig, 1, sim, time);\n")
f.save()

# ── network: kits and the wider biome range
f=F('src/game/net.ts')
f.rep('import { MULTIPLAYER_ENDPOINT } from "./config";','import { MULTIPLAYER_ENDPOINT } from "./config";\nimport type { WireKit } from "./hangar";')
f.rep("export interface RoomCfg { seed: number; biome: number;","export interface RoomCfg { seed: number; biome: number; /** Same as biome; older relays only know the short name. */ biomeId?: number;")
f.rep("export interface Peer { id: number; name: string; accent: number }","export interface Peer { id: number; name: string; accent: number; kit?: WireKit }")
f.rep("  link(s: \"up\" | \"retry\" | \"down\"): void;","  link(s: \"up\" | \"retry\" | \"down\"): void;\n  kit(id: number, k: WireKit): void;")
f.rep("private args: [string, RoomCfg] | null = null;","private args: [string, RoomCfg] | null = null; private mine: WireKit | null = null;")
f.rep("  connect(create: boolean, code: string, name: string, cfg: RoomCfg): Promise<Welcome> {\n    this.want = true;","  connect(create: boolean, code: string, name: string, cfg: RoomCfg, kit: WireKit): Promise<Welcome> {\n    this.mine = kit; this.want = true;")
f.rep('ws.send(JSON.stringify({ t: "hello", create, room: code, name, cfg }));','ws.send(JSON.stringify({ t: "hello", create, room: code, name, cfg, kit: this.mine }));')
f.rep('      case "join": this.h.join(m as unknown as Peer); break;','      case "join": this.h.join(m as unknown as Peer); break;\n      case "kit": this.h.kit(m.id as number, m.kit as WireKit); break;')
f.rep("  setCfg(c: Partial<RoomCfg>): void {","  /** Tells the room what we fly: a record for whoever joins later, and a compact frame that also gets through relays that know nothing of kits. */\n  kit(k: WireKit): void {\n    this.mine = k; if (this.sb) { this.sb.me.kit = k; this.sbSend(this.sb.topic, \"presence\", { type: \"presence\", event: \"track\", payload: this.sb.me }); } else if (this.up && this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: \"kit\", kit: k }));\n    this.send([\"k\", k.aircraftId, k.liveryId, k.accentId, k.canopyId, k.burnerId, k.specId, k.tail]);\n  }\n  setCfg(c: Partial<RoomCfg>): void {")
f.rep("accent: 0, at: now, born: now, cfg };","accent: 0, at: now, born: now, cfg, kit: this.mine ?? undefined };")
f.save()
f=F('server/index.js')
f.rep("    biome: int(c.biome, 0, 7, old.biome ?? 7),","    biome: int(c.biomeId ?? c.biome, 0, BIOMES - 1, old.biome ?? 7),\n    biomeId: int(c.biomeId ?? c.biome, 0, BIOMES - 1, old.biome ?? 7),")
f.rep("const RATE = 90;","const BIOMES = 20;\nconst RATE = 90;")
f.rep("  function newCode() {","  /** Aircraft, paint, trim, glass, burner, loadout and tail number, as small integers; clients map them to what they know. */\n  const cleanKit = (k) => (k && typeof k === \"object\" ? { aircraftId: int(k.aircraftId, 0, 31, 0), liveryId: int(k.liveryId, 0, 31, 0), accentId: int(k.accentId, 0, 31, 0), canopyId: int(k.canopyId, 0, 31, 0), burnerId: int(k.burnerId, 0, 31, 0), specId: int(k.specId, 0, 31, 0), tail: int(k.tail, 0, 99, 7) } : null);\n  const card = ({ id, name, accent, kit }) => (kit ? { id, name, accent, kit } : { id, name, accent });\n\n  function newCode() {")
f.rep("const me = { ws, id: ws.id, name, accent };","const me = { ws, id: ws.id, name, accent, kit: cleanKit(m.kit) };")
f.rep(".filter((p) => p.id !== ws.id).map(({ id, name, accent }) => ({ id, name, accent })) });",".filter((p) => p.id !== ws.id).map(card) });")
f.rep('cast(room, { t: "join", id: me.id, name: me.name, accent: me.accent }, ws);','cast(room, { t: "join", ...card(me) }, ws);')
f.rep('      } else if (m.t === "ping") {','      } else if (m.t === "kit" && ws.room) {\n        const me = ws.room.players.get(ws.id), kit = cleanKit(m.kit);\n        if (me && kit) { me.kit = kit; cast(ws.room, { t: "kit", id: ws.id, kit }, ws); }\n      } else if (m.t === "ping") {')
f.save()
