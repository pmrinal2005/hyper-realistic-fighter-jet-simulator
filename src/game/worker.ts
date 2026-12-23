// Everything that must stay off the main thread: world generation, light and
// cloud baking, world shading, the sky and aircraft. One file serves every role.
import { Atmosphere } from "./atmosphere";
import { bakeCloudLight, bakeSun, CF, CH, cloudProfile, halfVolume, lightDetail, makeCirrus, makeCloudField, makeDetail, makeWaves, makeWisps, mipsU16 } from "./bake";
import { Sky, Strip, type PassJob, type Share, type SkyJob, type SkyMeta } from "./cpuCore";
import { solveSky } from "./env";
import { bloomOf } from "./glow";
import type { Kit } from "./hangar";
import { apply, applySun, lightParts, MAP, MIRROR, reliefParts, RN, skyPart, sunMips, worldParts, type Part } from "./native";
import { JetRaster, RECT } from "./raster";
import { carve, fineRows, finish, macroRows, setup, type Carved, type Fine, type Setup, type WorldData } from "./worldgen";

interface Scope { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null }
const g = self as unknown as Scope;
type Arr = Uint8Array | Uint16Array | Int32Array | Int8Array | Float32Array;
const own = (...a: Arr[]) => a.map((x) => x.buffer as ArrayBuffer);

/** Start shading our share of a pass; `buf` is an old result buffer to reuse. */
export interface PassMsg { k: "p"; job: PassJob; lut: Float32Array | null; buf: ArrayBuffer | null }
export interface PassReply { k: "d"; id: number; i: number; share: Share }
/** Draw aircraft for a VW x VH view. */
export interface JetMsg { k: "j"; id: number; p: Float64Array; VW: number; VH: number; foc: number; jobs: Float32Array; n: number; lut: Float32Array | null; ground: number[] | null; /** Send texels instead of images. */ bare: boolean }
export interface JetReply { k: "j"; id: number; rects: Float32Array; n: number; art: (ImageBitmap | ImageData)[]; texels: ArrayBuffer[]; ms: number }
export interface SkyMsg { k: "y"; job: SkyJob }
export interface SkyReply { k: "y"; meta: SkyMeta | null; ms: number }

// ── rendering: passes and skies advance in short slices, aircraft jump the queue
const SLICE = 3;
let strip: Strip | null = null, sky: Sky | null = null, ras: JetRaster | null = null, told = false, skyPeers: MessagePort[] = [], skyLit = false, pass: PassMsg | null = null, jets: JetMsg | null = null, queued = false, turn = 0, lut: Float32Array | null = null, envAt = -1e9, plain = false;
const chan = new MessageChannel(), tint = new Float32Array([0.05, 0.06, 0.05]);
let rest = 0; const nap = typeof SharedArrayBuffer !== "undefined" ? new Int32Array(new SharedArrayBuffer(4)) : null;
/** Raised by the page while it works on a frame. Where cores are few we run on the very one it needs, so we step aside. */
let gate: Int32Array | null = null;
const held = (): boolean => gate !== null && Atomics.load(gate, 0) === 1;
const pump = (): void => { if (!queued) { queued = true; chan.port2.postMessage(0); } };
chan.port1.onmessage = () => {
  // step aside while the browser puts the finished frame on screen: on two cores it needs one of them for a moment
  // looking again every millisecond costs us little; being woken would cost the page a system call in every frame
  for (let i = 0; i < 7 && held(); i++) Atomics.wait(gate!, 0, 1, 1);
  if (rest > 0) { const ms = Math.min(4, rest); rest = 0; if (nap) Atomics.wait(nap, 0, 0, ms); }
  queued = false; const until = performance.now() + SLICE;
  if (jets) { const m = jets; jets = null; drawJets(m); }
  else if (strip?.busy && (!sky?.busy || turn++ % 3 > 0)) { if (strip.step(until, held)) { const m = pass!, share = strip.finish(m.buf); pass = null; g.postMessage({ k: "d", id: m.job.id, i: m.job.i, share } satisfies PassReply, [share.buf, share.bins.d.buffer as ArrayBuffer]); } }
  else if (sky?.busy) { const meta = sky.step(until, held); if (meta) skyDone(meta); }
  if (jets || strip?.busy || sky?.busy) pump();
};
function skyDone(meta: SkyMeta): void {
  if (skyPeers.length && sky) {
    // private memories: hand every strip worker its own copy
    const b = MAP.sky[meta.buf], n = meta.nj * meta.nr, u = sky.n.u8, parts: Part[] = [{ at: b.g, a: u.slice(b.g, b.g + n * 16) }, { at: b.z, a: u.slice(b.z, b.z + n * 4) }, { at: b.rcl, a: u.slice(b.rcl, b.rcl + MIRROR * RN * 16) }];
    for (const p of skyPeers) p.postMessage({ k: "sky", parts, sun: null });
  }
  g.postMessage({ k: "y", meta, ms: sky!.spent } satisfies SkyReply);
}
function drawJets(m: JetMsg): void {
  const t0 = performance.now(); ras ??= new JetRaster(plain); if (m.lut) { lut = m.lut; envAt = -1e9; }
  if (lut && t0 - envAt > 350) { envAt = t0; if (m.ground) tint.set(m.ground); ras.setEnv(lut, m.p, tint); }
  const n = lut ? ras.draw(m.p, m.VW, m.VH, m.foc, m.jobs, m.n, m.bare) : 0, rects = ras.rects.slice(0, n * RECT), out = ras.images.slice(0, n), ms = performance.now() - t0;
  const send = (art: (ImageBitmap | ImageData)[]) => g.postMessage({ k: "j", id: m.id, rects, n, art, texels: [], ms } satisfies JetReply, art.filter((a): a is ImageBitmap => typeof ImageBitmap !== "undefined" && a instanceof ImageBitmap));
  if (m.bare) { const texels = ras.texels; g.postMessage({ k: "j", id: m.id, rects, n, art: [], texels, ms } satisfies JetReply, texels); return; }
  if (typeof createImageBitmap === "function") Promise.all(out.map((i) => createImageBitmap(i))).then(send, () => send(out)); else send(out);
}

interface PeerMsg { k: string; parts: Part[] | null; sun: Uint8Array[] | null }
function fromPeer(m: PeerMsg): void {
  if (strip) { strip.take(m.parts); if (m.sun) applySun(strip.n, m.sun); if (m.k === "world") strip.worldReady(); else if (m.k === "sun") strip.sunReady(); else if (m.k === "clouds") strip.lightReady(); }
  else if (sky) sky.take(m.parts);
  if (m.k === "world") sky?.worldReady(); if (m.k === "clouds") skyLit = true;
  if (!told && (strip ? strip.ready : skyLit)) { told = true; g.postMessage({ k: "ready" }); }
}

// ── baker ────────────────────────────────────────────────────────────────────
let S: Setup | null = null, W: WorldData | null = null, half: Uint16Array | null = null, cloud: Uint8Array | null = null, cloudHalf: Uint8Array | null = null;
let det: Float32Array[] = [], atm: Atmosphere | null = null, peers: MessagePort[] = [], skyLast = false, raw: MessagePort | null = null, store: { u8: Uint8Array } | null = null;
let extras: { waves: Int32Array; cir: Uint8Array; wisp: Int8Array } | null = null;
const setupFor = (seed: number): Setup => (S && S.seed === seed ? S : (S = setup(seed)));
let fi: { seed: number; h: Float32Array; carved: Carved; river: Float32Array } | null = null;

/** Writes baked maps into the shared memory, or posts a copy to each worker. A last peer that only draws the sky gets a selection. */
function publish(k: string, parts: Part[], sun: Uint8Array[] | null = null): void {
  if (!peers.length) return;
  if (store) { apply(store, parts); if (sun) applySun(store, sun); for (const p of peers) p.postMessage({ k, parts: null, sun: null }); return; }
  peers.forEach((p, i) => { const last = skyLast && i === peers.length - 1; if (last && k === "sun") return; p.postMessage({ k, parts: last ? parts.filter(skyPart) : parts, sun: last ? null : sun }); });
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
    case "role": {
      // a strip renderer, the sky, or both in one memory; without a shared memory the sky hands copies to `ports`
      plain = m.plain === true; gate = (m.gate as Int32Array | null | undefined) ?? null; const i = m.i as number, n = m.n as number;
      if (i >= 0) strip = new Strip(mem, mem ? i : 0, plain); if (m.sky) { sky = new Sky(mem ?? strip?.n.mem ?? null, mem ? n : 1, plain); skyPeers = (m.ports as MessagePort[] | undefined) ?? []; }
      return reply({ simd: (strip ?? sky!).n.simd });
    }
    case "peer": (m.port as MessagePort).onmessage = (e) => fromPeer(e.data as PeerMsg); told = false; return reply({});
    case "tint": { if (strip?.ready) strip.groundTint(m.p as Float64Array, tint); return reply({ c: Array.from(tint) }); }
    case "livery": (ras ??= new JetRaster(plain)).texture(m.slot as number, m.kit as Kit, m.quick === true); return reply({});
    case "macro": { const r = macroRows(setupFor(seed), j0, j1); return reply({ ...r }, own(r.h, r.hard, r.river)); }
    case "fineInit": fi = m as unknown as typeof fi; return reply({});
    case "fine": { if (!fi) return reply({}); const r = fineRows(setupFor(fi.seed), fi.h, fi.carved, fi.river, j0, j1); return reply({ ...r }, own(r.height, r.albedo, r.ao, r.emis)); }
    case "fineDone": fi = null; return reply({});
    case "cloud": { const v = makeCloudField(seed, j0, j1); return reply({ v }, own(v)); }
    case "detail": { const v = makeDetail(); return reply({ v }, own(...v)); }
    case "waves": { const v = makeWaves(); return reply({ v }, own(v)); }
    case "ice": { const c = makeCirrus(), w = makeWisps(); return reply({ c, w }, own(c, w)); }
    // baker only from here on
    case "peers": peers = m.ports as MessagePort[]; skyLast = m.skyLast === true; store = mem ? { u8: new Uint8Array(mem.buffer as ArrayBuffer) } : null; atm ??= new Atmosphere(); return reply({});
    case "raw": raw = m.port as MessagePort; feedRaw(); return reply({});
    case "carve": { const h = m.h as Float32Array, r = carve(setupFor(seed), h, m.hard as Float32Array); return reply({ h, carved: r }, own(h, r.flow, r.lava, r.lakes, r.lk)); }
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

g.onmessage = (e: MessageEvent) => {
  const m = e.data as { k: string };
  if (m.k === "h") rest = (m as unknown as { ms: number }).ms;
  else if (m.k === "p") { pass = m as PassMsg; if (pass.lut) strip!.setSky(pass.lut); if (!strip!.ready || !strip!.lit) return; const j = pass.job; if (j.glow) j.bloom = bloomOf(j.glow.bins, j.glow.p, j.glow.k); strip!.begin(j); pump(); }
  else if (m.k === "j") { jets = m as JetMsg; pump(); }
  else if (m.k === "y") { if (!sky || !skyLit) g.postMessage({ k: "y", meta: null, ms: 0 } satisfies SkyReply); else { sky.begin((m as SkyMsg).job); pump(); } }
  else handle(m as Req);
};
