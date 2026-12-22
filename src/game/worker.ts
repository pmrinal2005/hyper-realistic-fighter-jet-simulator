// Everything that must stay off the main thread: world generation, light and
// cloud baking, and strip rendering. One file serves every role.
import { Atmosphere } from "./atmosphere";
import {
  bakeCloudLight, bakeSun, CF, CH, cloudProfile, halfVolume, lightDetail, makeCirrus, makeCloudField, makeDetail, makeWaves, makeWisps,
  maxGrid, mips4x8, mipsU16, mipsU8, tileI32, tileU16, tileU8,
} from "./bake";
import { CpuCore, type CoreShared } from "./cpuCore";
import { solveSky } from "./env";
import { buildJet, buildMissile } from "./jetMesh";
import { JetRaster } from "./raster";
import { carve, fineRows, finish, macroRows, setup, type Fine, type Setup, type WorldData } from "./worldgen";

interface Scope { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null; crossOriginIsolated?: boolean }
const g = self as unknown as Scope;
type Arr = Uint8Array | Uint16Array | Int32Array | Int8Array | Float32Array;

/** One physical copy of the maps for all workers when the page is cross-origin isolated. */
const SHARED = typeof SharedArrayBuffer !== "undefined" && g.crossOriginIsolated === true;
function share<T extends Arr>(a: T): T {
  if (!SHARED) return a;
  const b = new (a.constructor as new (s: SharedArrayBuffer) => T)(new SharedArrayBuffer(a.byteLength));
  b.set(a as never);
  return b;
}
const own = (...a: Arr[]) => a.map((x) => x.buffer as ArrayBuffer);

export interface FrameMsg {
  k: "f"; id: number; i: number; p: Float64Array; x0: number; x1: number; buf: ArrayBuffer; aux: ArrayBuffer; atlas: ArrayBuffer;
  AW: number; AH: number; jobs: Float32Array | null; nj: number; VW: number; VH: number; foc: number; cx0: number; cx1: number; sky: Float32Array | null; world: boolean;
}
export interface FrameReply { k: "f"; id: number; i: number; x0: number; x1: number; buf: ArrayBuffer; aux: ArrayBuffer; atlas: ArrayBuffer; rects: Float32Array; nr: number; ms: number; mj: number }

// ── strip renderer ───────────────────────────────────────────────────────────
const core = new CpuCore();
let ras: JetRaster | null = null, lut: Float32Array | null = null, envAge = 99, told = false;
const tint = new Float32Array(3), noRects = new Float32Array(0);

function frame(m: FrameMsg): void {
  const t0 = performance.now(), H = m.p[14];
  if (m.sky) { lut = m.sky; core.setSky(m.sky); envAge = 99; }
  if (core.ready && m.world) core.render(m.p, m.x0, m.x1, new Int32Array(m.buf, 0, (m.x1 - m.x0) * H), new Float32Array(m.aux));
  const t1 = performance.now();
  let nr = 0;
  if (ras && lut && m.jobs && m.nj > 0) {
    if (++envAge > 20) { envAge = 0; if (core.ready) core.groundTint(m.p, tint); else for (let k = 0; k < 3; k++) { const p = m.p, li = p[15 + 3 + k] * Math.max(0.05, p[16]) + p[21 + k]; tint[k] = p[107] > 0 ? (p[57 + k] * 1.6 + 0.012) * li + p[21 + k] * 0.09 : [0.13, 0.13, 0.09][k] * li; } ras.setEnv(lut, m.p, tint); }
    nr = ras.draw(m.p, m.VW, m.VH, m.foc, m.jobs, m.nj, new Int32Array(m.atlas), m.AW, m.AH, m.cx0, m.cx1);
  }
  const t2 = performance.now();
  const r: FrameReply = { k: "f", id: m.id, i: m.i, x0: m.x0, x1: m.x1, buf: m.buf, aux: m.aux, atlas: m.atlas, rects: nr && ras ? ras.rects.slice(0, nr * 8) : noRects, nr, ms: t1 - t0, mj: t2 - t1 };
  g.postMessage(r, [m.buf, m.aux, m.atlas]);
}

interface PeerMsg { k: string; s?: CoreShared; sun?: Uint8Array[]; det?: Uint8Array[]; L?: Uint8Array; occ?: Uint8Array }
function fromBaker(m: PeerMsg): void {
  if (m.k === "world" && m.s) core.setShared(m.s);
  else if (m.k === "sun" && m.sun && m.det) { core.setSun(m.sun); core.setDetail(m.det); }
  else if (m.k === "clouds" && m.L && m.occ) core.setClouds(m.L, m.occ);
  if (core.ready && !told) { told = true; g.postMessage({ k: "ready" }); }
}

// ── baker ────────────────────────────────────────────────────────────────────
let S: Setup | null = null, W: WorldData | null = null, half: Uint16Array | null = null, cloud: Uint8Array | null = null, cloudHalf: Uint8Array | null = null;
let det: Float32Array[] = [], atm: Atmosphere | null = null, peers: MessagePort[] = [], raw: MessagePort | null = null, flip = 0;
let extras: { waves: Int32Array; cir: Uint8Array; wisp: Int8Array } | null = null;
const sets: Uint8Array[][] = [];
const setupFor = (seed: number): Setup => (S && S.seed === seed ? S : (S = setup(seed)));
let fi: { seed: number; h: Float32Array; flow: Float32Array; river: Float32Array; lava: Float32Array } | null = null;

/** Alternates between two shared mip chains so readers never see a half-written one. */
function publish(m: Uint8Array[]): Uint8Array[] {
  if (!SHARED) return m;
  const s = (sets[flip] ??= m.map((a) => new Uint8Array(new SharedArrayBuffer(a.length))));
  m.forEach((a, i) => s[i].set(a));
  flip ^= 1;
  return s;
}
/** Untiled copies for the WebGL2 path, which uploads them as textures. */
function feedRaw(): void {
  if (!raw || !W || !cloud || !extras) return;
  raw.postMessage({ k: "world", height: W.height, albedo: W.albedo, emis: W.emis, cloud, waves: extras.waves, cir: extras.cir, wisp: extras.wisp });
}

interface Req { id: number; k: string; [x: string]: unknown }
function handle(m: Req): void {
  const reply = (r: Record<string, unknown>, t: Transferable[] = []) => g.postMessage({ id: m.id, ...r }, t);
  const seed = m.seed as number, j0 = m.j0 as number, j1 = m.j1 as number;
  switch (m.k) {
    case "peer": (m.port as MessagePort).onmessage = (e) => fromBaker(e.data as PeerMsg); told = false; return reply({});
    case "livery": ras = new JetRaster(buildJet(0), buildJet(1), buildMissile(), m.px as Uint8ClampedArray); return reply({});
    case "macro": { const r = macroRows(setupFor(seed), j0, j1); return reply({ ...r }, own(r.h, r.hard, r.river)); }
    case "fineInit": fi = m as unknown as typeof fi; return reply({});
    case "fine": { if (!fi) return reply({}); const r = fineRows(setupFor(fi.seed), fi.h, fi.flow, fi.river, fi.lava, j0, j1); return reply({ ...r }, own(r.height, r.albedo, r.ao, r.emis)); }
    case "fineDone": fi = null; return reply({});
    case "cloud": { const v = makeCloudField(seed, j0, j1); return reply({ v }, own(v)); }
    case "detail": { const v = makeDetail(); return reply({ v }, own(...v)); }
    case "waves": { const v = makeWaves(); return reply({ v }, own(v)); }
    case "ice": { const c = makeCirrus(), w = makeWisps(); return reply({ c, w }, own(c, w)); }
    // baker only from here on
    case "peers": peers = m.ports as MessagePort[]; atm ??= new Atmosphere(); return reply({});
    case "raw": raw = m.port as MessagePort; feedRaw(); return reply({});
    case "carve": { const h = m.h as Float32Array, r = carve(setupFor(seed), h, m.hard as Float32Array); return reply({ h, ...r }, own(h, r.flow, r.lava)); }
    case "finish": {
      W = finish(setupFor(seed), m.fine as Fine); cloud = m.cloud as Uint8Array; det = m.det as Float32Array[];
      extras = { waves: m.waves as Int32Array, cir: m.cir as Uint8Array, wisp: m.wisp as Int8Array };
      const hm = mipsU16(W.height), v1 = halfVolume(cloud, CF);
      half = hm[1]; cloudHalf = v1;
      if (peers.length) {
        const s: CoreShared = {
          hm: hm.map(tileU16).map(share), al: mips4x8(W.albedo).map(tileI32).map(share), em: mipsU8(W.emis).map(tileU8).map(share), maxC: share(maxGrid(W.height)),
          V: [cloud, v1, halfVolume(v1, CF / 2)].map(share), waves: share(extras.waves), cir: share(extras.cir), wisp: share(extras.wisp),
        };
        for (const p of peers) p.postMessage({ k: "world", s });
      }
      feedRaw();
      const height = W.height.slice(), topo = W.topo, cl = v1.slice();
      return reply({ height, climate: W.climate, spawn: W.spawn, topo, towns: W.towns, hMax: W.hMax, cloud: cl }, [...own(height, cl), topo.buffer as ArrayBuffer]);
    }
    case "sky": return reply({ pack: solveSky((atm ??= new Atmosphere()), m.tod as number, m.alt as number, m.mie as number) });
    case "sun": {
      if (!W || !half) return reply({});
      const d = m.dir as number[], map = bakeSun(W.height, half, W.ao, d[0], d[1], d[2]), dl = lightDetail(det, d[0], d[1], d[2]);
      if (peers.length) { const sun = publish(mipsU8(map).map(tileU8)), q = dl.map(share); for (const p of peers) p.postMessage({ k: "sun", sun, det: q }); }
      raw?.postMessage({ k: "sun", map, det: dl });
      return reply({});
    }
    case "clouds": {
      if (!cloudHalf) return reply({});
      const thr = new Float32Array(CH), amb = new Float32Array(CH), d = m.dir as number[];
      cloudProfile(m.cover as number, m.storm as number, thr, amb);
      const r = bakeCloudLight(cloudHalf, thr, d[0], d[1], d[2], m.base as number, m.top as number, m.sigma as number);
      if (peers.length) { const L = share(r.L), occ = share(r.occ); for (const p of peers) p.postMessage({ k: "clouds", L, occ }); }
      raw?.postMessage({ k: "clouds", L: r.L });
      return reply({});
    }
  }
}

g.onmessage = (e: MessageEvent) => { const m = e.data as FrameMsg | Req; if (m.k === "f") frame(m as FrameMsg); else handle(m as Req); };
