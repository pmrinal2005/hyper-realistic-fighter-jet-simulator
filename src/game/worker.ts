// Everything that must stay off the main thread: world generation, light and
// cloud baking, the sky, and strip rendering. One file serves every role.
import { Atmosphere } from "./atmosphere";
import { bakeCloudLight, bakeSun, CF, CH, cloudProfile, halfVolume, lightDetail, makeCirrus, makeCloudField, makeDetail, makeWaves, makeWisps, mipsU16 } from "./bake";
import { Sky, Strip, type SkyJob, type SkyMeta } from "./cpuCore";
import { solveSky } from "./env";
import { buildJet, buildMissile } from "./jetMesh";
import { apply, applySun, lightParts, MAP, MIRROR, reliefParts, RN, skyPart, sunMips, worldParts, type Part } from "./native";
import { JetRaster } from "./raster";
import { carve, fineRows, finish, macroRows, setup, type Fine, type Setup, type WorldData } from "./worldgen";

interface Scope { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null }
const g = self as unknown as Scope;
type Arr = Uint8Array | Uint16Array | Int32Array | Int8Array | Float32Array;
const own = (...a: Arr[]) => a.map((x) => x.buffer as ArrayBuffer);

export interface PassMsg { id: number; p: Float64Array; x0: number; x1: number; views: Float64Array; sky: SkyMeta | null }
export interface FrameMsg {
  k: "f"; id: number; i: number; p: Float64Array; x0: number; x1: number; buf: ArrayBuffer; aux: ArrayBuffer; atlas: ArrayBuffer;
  AW: number; AH: number; jobs: Float32Array | null; nj: number; VW: number; VH: number; foc: number;
  /** Worker count: aircraft are shared out evenly, whatever strip they fall in: slice [a0, a1) of the big ones. */
  n: number; a0: number; a1: number; sky: Float32Array | null; world: boolean;
  /** Next world pass; `swap` first puts the finished one on screen, `sync` renders and shows it at once. */
  pass: PassMsg | null; swap: boolean; sync: boolean;
  /** Milliseconds of background work this worker may do after the display work of this frame. */
  budget: number; glare: Float32Array | null; GS: number;
}
export interface FrameReply { k: "f"; id: number; i: number; x0: number; x1: number; buf: ArrayBuffer; aux: ArrayBuffer; atlas: ArrayBuffer; rects: Float32Array; nr: number; ms: number; mj: number }
/** A finished background pass and the work it took. */
export interface PassReply { k: "d"; id: number; i: number; ms: number; tx: number }

// ── strip renderer ───────────────────────────────────────────────────────────
let strip: Strip | null = null, ras: JetRaster | null = null, lut: Float32Array | null = null, envAge = 99, told = false, index = 0, passId = 0, until = 0, queued = false;
const tint = new Float32Array(3), noRects = new Float32Array(0), chan = new MessageChannel();
/** Background work runs in short slices between messages, so a display frame never waits long. */
function pump(): void {
  if (queued || !strip?.busy || performance.now() >= until) return;
  queued = true; chan.port2.postMessage(0);
}
chan.port1.onmessage = () => {
  queued = false; if (!strip) return;
  if (strip.step(performance.now() + 2)) { const r: PassReply = { k: "d", id: passId, i: index, ms: strip.spent, tx: strip.texels }; g.postMessage(r); } else pump();
};

function frame(m: FrameMsg): void {
  const t0 = performance.now(), H = m.p[14], s = strip; index = m.i;
  if (m.sky) { lut = m.sky; s?.setSky(m.sky); envAge = 99; }
  if (s && m.world && s.ready && s.lit) {
    if (m.swap) s.swap();
    if (m.sync && m.pass) { const q = m.pass; s.begin(q.p, q.x0, q.x1, q.views, q.sky); while (!s.step(Infinity)); s.swap(); }
    if (s.shown) s.present(m.p, m.x0, m.x1, new Int32Array(m.buf, 0, (m.x1 - m.x0) * H), new Float32Array(m.aux), m.glare, m.GS);
  }
  const t1 = performance.now();
  let nr = 0;
  if (ras && lut && m.jobs && m.nj > 0) {
    if (++envAge > 20) { envAge = 0; if (s?.ready) s.groundTint(m.p, tint); else for (let k = 0; k < 3; k++) { const p = m.p, li = p[15 + 3 + k] * Math.max(0.05, p[16]) + p[21 + k]; tint[k] = p[107] > 0 ? (p[57 + k] * 1.6 + 0.012) * li + p[21 + k] * 0.09 : [0.13, 0.13, 0.09][k] * li; } ras.setEnv(lut, m.p, tint); }
    nr = ras.draw(m.p, m.VW, m.VH, m.foc, m.jobs, m.nj, new Int32Array(m.atlas), m.AW, m.AH, m.i, m.n, m.a0, m.a1);
  }
  const t2 = performance.now(), r: FrameReply = { k: "f", id: m.id, i: m.i, x0: m.x0, x1: m.x1, buf: m.buf, aux: m.aux, atlas: m.atlas, rects: nr && ras ? ras.rects.slice(0, nr * 8) : noRects, nr, ms: t1 - t0, mj: t2 - t1 };
  g.postMessage(r, [m.buf, m.aux, m.atlas]);
  if (s && m.pass && !m.sync && s.ready && s.lit) { const q = m.pass; passId = q.id; s.begin(q.p, q.x0, q.x1, q.views, q.sky); }
  until = performance.now() + m.budget; pump();
}

interface PeerMsg { k: string; parts: Part[] | null; sun: Uint8Array[] | null }
function fromPeer(m: PeerMsg): void {
  if (sky) { sky.take(m.parts); if (m.k === "clouds") skyLit = true; return; }
  const s = strip; if (!s) return;
  s.take(m.parts); if (m.sun) applySun(s.n, m.sun);
  if (m.k === "world") s.worldReady(); else if (m.k === "sun") s.sunReady(); else if (m.k === "clouds") s.lightReady();
  if (s.ready && !told) { told = true; g.postMessage({ k: "ready" }); }
}

// ── sky ──────────────────────────────────────────────────────────────────────
let sky: Sky | null = null, skyPeers: MessagePort[] = [], skyLit = false;
function skyRun(m: Req): void {
  if (!sky || !skyLit) { g.postMessage({ id: m.id, meta: null, ms: 0 }); return; }
  const t0 = performance.now(), meta = sky.render(m.job as SkyJob);
  if (skyPeers.length) {
    // private memories: hand every strip worker its own copy
    const b = MAP.sky[meta.buf], n = meta.nj * meta.nr, u = sky.n.u8, parts: Part[] = [{ at: b.g, a: u.slice(b.g, b.g + n * 16) }, { at: b.z, a: u.slice(b.z, b.z + n * 4) }, { at: b.rcl, a: u.slice(b.rcl, b.rcl + MIRROR * RN * 16) }];
    for (const p of skyPeers) p.postMessage({ k: "sky", parts, sun: null });
  }
  g.postMessage({ id: m.id, meta, ms: performance.now() - t0 });
}

// ── baker ────────────────────────────────────────────────────────────────────
let S: Setup | null = null, W: WorldData | null = null, half: Uint16Array | null = null, cloud: Uint8Array | null = null, cloudHalf: Uint8Array | null = null;
let det: Float32Array[] = [], atm: Atmosphere | null = null, peers: MessagePort[] = [], raw: MessagePort | null = null, store: { u8: Uint8Array } | null = null;
let extras: { waves: Int32Array; cir: Uint8Array; wisp: Int8Array } | null = null;
const setupFor = (seed: number): Setup => (S && S.seed === seed ? S : (S = setup(seed)));
let fi: { seed: number; h: Float32Array; flow: Float32Array; river: Float32Array; lava: Float32Array } | null = null;

/** Writes baked maps into the shared memory, or posts a copy to each worker. The last peer is the sky thread. */
function publish(k: string, parts: Part[], sun: Uint8Array[] | null = null): void {
  if (!peers.length) return;
  if (store) { apply(store, parts); if (sun) applySun(store, sun); for (const p of peers) p.postMessage({ k, parts: null, sun: null }); return; }
  peers.forEach((p, i) => { const last = i === peers.length - 1; if (last && k === "sun") return; p.postMessage({ k, parts: last ? parts.filter(skyPart) : parts, sun: last ? null : sun }); });
}
/** Untiled copies for the WebGL2 path, which uploads them as textures. */
function feedRaw(): void {
  if (!raw || !W || !cloud || !extras) return;
  raw.postMessage({ k: "world", height: W.height, albedo: W.albedo, emis: W.emis, cloud, waves: extras.waves, cir: extras.cir, wisp: extras.wisp });
}

interface Req { id: number; k: string; [x: string]: unknown }
function handle(m: Req): void {
  const reply = (r: Record<string, unknown>, t: Transferable[] = []) => g.postMessage({ id: m.id, ...r }, t);
  const seed = m.seed as number, j0 = m.j0 as number, j1 = m.j1 as number, mem = (m.mem ?? null) as WebAssembly.Memory | null;
  switch (m.k) {
    case "strip": strip = new Strip(mem, m.i as number, m.plain === true); return reply({ simd: strip.n.simd });
    case "skyinit": sky = new Sky(mem, m.n as number, m.plain === true); skyPeers = (m.ports as MessagePort[] | undefined) ?? []; return reply({});
    case "skyrun": return skyRun(m);
    case "peer": (m.port as MessagePort).onmessage = (e) => fromPeer(e.data as PeerMsg); told = false; return reply({});
    case "livery": ras = new JetRaster(strip, buildJet(0), buildJet(1), buildMissile(), m.px as Uint8ClampedArray); return reply({});
    case "macro": { const r = macroRows(setupFor(seed), j0, j1); return reply({ ...r }, own(r.h, r.hard, r.river)); }
    case "fineInit": fi = m as unknown as typeof fi; return reply({});
    case "fine": { if (!fi) return reply({}); const r = fineRows(setupFor(fi.seed), fi.h, fi.flow, fi.river, fi.lava, j0, j1); return reply({ ...r }, own(r.height, r.albedo, r.ao, r.emis)); }
    case "fineDone": fi = null; return reply({});
    case "cloud": { const v = makeCloudField(seed, j0, j1); return reply({ v }, own(v)); }
    case "detail": { const v = makeDetail(); return reply({ v }, own(...v)); }
    case "waves": { const v = makeWaves(); return reply({ v }, own(v)); }
    case "ice": { const c = makeCirrus(), w = makeWisps(); return reply({ c, w }, own(c, w)); }
    // baker only from here on
    case "peers": peers = m.ports as MessagePort[]; store = mem ? { u8: new Uint8Array(mem.buffer as ArrayBuffer) } : null; atm ??= new Atmosphere(); return reply({});
    case "raw": raw = m.port as MessagePort; feedRaw(); return reply({});
    case "carve": { const h = m.h as Float32Array, r = carve(setupFor(seed), h, m.hard as Float32Array); return reply({ h, ...r }, own(h, r.flow, r.lava)); }
    case "finish": {
      W = finish(setupFor(seed), m.fine as Fine); cloud = m.cloud as Uint8Array; det = m.det as Float32Array[];
      extras = { waves: m.waves as Int32Array, cir: m.cir as Uint8Array, wisp: m.wisp as Int8Array };
      half = mipsU16(W.height, undefined, 2)[1]; cloudHalf = halfVolume(cloud, CF);
      if (peers.length) publish("world", worldParts(W, cloud, extras.waves, extras.cir, extras.wisp));
      feedRaw();
      const height = W.height.slice(), topo = W.topo, cl = cloudHalf.slice();
      return reply({ height, climate: W.climate, spawn: W.spawn, topo, towns: W.towns, hMax: W.hMax, cloud: cl }, [...own(height, cl), topo.buffer as ArrayBuffer]);
    }
    case "sky": return reply({ pack: solveSky((atm ??= new Atmosphere()), m.tod as number, m.alt as number, m.mie as number) });
    case "sun": {
      if (!W || !half) return reply({});
      const d = m.dir as number[], map = bakeSun(W.height, half, W.ao, d[0], d[1], d[2]), dl = lightDetail(det, d[0], d[1], d[2]);
      if (peers.length) publish("sun", reliefParts(dl), sunMips(map));
      raw?.postMessage({ k: "sun", map, det: dl });
      return reply({});
    }
    case "clouds": {
      if (!cloudHalf) return reply({});
      const thr = new Float32Array(CH), amb = new Float32Array(CH), d = m.dir as number[];
      cloudProfile(m.cover as number, m.storm as number, thr, amb);
      const r = bakeCloudLight(cloudHalf, thr, d[0], d[1], d[2], m.base as number, m.top as number, m.sigma as number);
      if (peers.length) publish("clouds", lightParts(r.L, r.occ));
      raw?.postMessage({ k: "clouds", L: r.L });
      return reply({});
    }
  }
}

g.onmessage = (e: MessageEvent) => { const m = e.data as FrameMsg | Req; if (m.k === "f") frame(m as FrameMsg); else handle(m as Req); };
