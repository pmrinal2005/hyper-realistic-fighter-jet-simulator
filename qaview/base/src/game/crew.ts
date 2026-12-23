// Worker pool plumbing and the parallel world build.
import PatrolWorker from "./worker?worker&inline";
import { CF, CH } from "./bake";
import { N } from "./config";
import type { JetReply, PassReply, SkyReply } from "./worker";
import { MACRO } from "./worldgen";

export type Reply = Record<string, unknown>;

/** One worker with promise-style calls; rendering replies take a separate fast path. */
export class Hand {
  readonly w: Worker;
  private n = 0;
  private wait = new Map<number, (v: Reply) => void>();
  onjets: ((m: JetReply) => void) | null = null;
  onpass: ((m: PassReply) => void) | null = null;
  onsky: ((m: SkyReply) => void) | null = null;
  ready: Promise<void>;
  private ok: () => void = () => {};
  constructor(onerror?: (why: string) => void) {
    this.w = new PatrolWorker();
    this.ready = new Promise((r) => (this.ok = r));
    this.w.onerror = (e) => onerror?.(e.message || "worker failed to start");
    this.w.onmessage = (e: MessageEvent) => {
      const m = e.data as Reply;
      if (m.k === "d") this.onpass?.(m as unknown as PassReply);
      else if (m.k === "j") this.onjets?.(m as unknown as JetReply);
      else if (m.k === "y") this.onsky?.(m as unknown as SkyReply);
      else if (m.k === "ready") this.ok();
      else { const f = this.wait.get(m.id as number); this.wait.delete(m.id as number); f?.(m); }
    };
  }
  call(m: Reply, t: Transferable[] = []): Promise<Reply> {
    const id = ++this.n;
    return new Promise((r) => { this.wait.set(id, r); this.w.postMessage({ ...m, id }, t); });
  }
}

export interface Built {
  seed: number; height: Uint16Array; climate: Uint8Array; spawn: Float32Array; topo: Uint8ClampedArray<ArrayBuffer>; towns: Float32Array; hMax: number; cloud: Uint8Array;
}

const chunks = (n: number, size: number) => Array.from({ length: Math.ceil(n / size) }, (_, i) => [i * size, Math.min(n, (i + 1) * size)] as const);

/** Hands jobs to whichever worker is free. */
async function spread<T>(pool: Hand[], jobs: readonly T[], run: (w: Hand, job: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(pool.map(async (w) => { while (i < jobs.length) await run(w, jobs[i++]); }));
}

export async function buildWorld(pool: Hand[], baker: Hand, seed: number, progress: (p: number, msg: string) => void): Promise<Built> {
  const M = MACRO, S = M * M, all = [...pool, baker];
  progress(0.02, "Raising mountains");
  const h = new Float32Array(S), hard = new Float32Array(S), river = new Float32Array(S), rows = chunks(M, 64);
  let n = 0;
  await spread(all, rows, async (w, [j0, j1]) => {
    const r = await w.call({ k: "macro", seed, j0, j1 });
    h.set(r.h as Float32Array, j0 * M); hard.set(r.hard as Float32Array, j0 * M); river.set(r.river as Float32Array, j0 * M);
    progress(0.02 + (0.22 * ++n) / rows.length, "Raising mountains");
  });

  // Erosion is sequential, so the rest of the pool builds clouds and surface detail meanwhile.
  progress(0.26, "Carving rivers");
  const wet = baker.call({ k: "carve", seed, h, hard }, [h.buffer, hard.buffer]);
  const cloud = new Uint8Array(CF * CF * CH), sky = chunks(CF, 32), side: Reply = {}, extra = ["detail", "waves", "ice"];
  n = 0;
  await spread(pool, [...extra, ...sky], async (w, job) => {
    if (typeof job === "string") side[job] = await w.call({ k: job });
    else cloud.set((await w.call({ k: "cloud", seed, j0: job[0], j1: job[1] })).v as Uint8Array, job[0] * CF * CH);
    progress(0.26 + (0.24 * ++n) / (sky.length + 3), "Seeding clouds");
  });
  progress(0.52, "Carving rivers");
  const e = await wet;

  progress(0.6, "Laying biomes");
  const height = new Uint16Array(N * N), albedo = new Int32Array(N * N), ao = new Uint8Array(N * N), emis = new Uint8Array(N * N), strips = chunks(N, 128);
  let hMax = 0;
  n = 0;
  await Promise.all(all.map((w) => w.call({ k: "fineInit", seed, h: e.h, carved: e.carved, river })));
  await spread(all, strips, async (w, [j0, j1]) => {
    const r = await w.call({ k: "fine", j0, j1 }), o = j0 * N;
    height.set(r.height as Uint16Array, o); albedo.set(r.albedo as Int32Array, o); ao.set(r.ao as Uint8Array, o); emis.set(r.emis as Uint8Array, o);
    hMax = Math.max(hMax, r.hMax as number);
    progress(0.6 + (0.28 * ++n) / strips.length, "Laying biomes");
  });
  for (const w of all) void w.call({ k: "fineDone" });

  progress(0.9, "Lighting the scene");
  const ice = side.ice as Reply, dt = (side.detail as Reply).v as Float32Array[], waves = (side.waves as Reply).v as Int32Array;
  const r = await baker.call({ k: "finish", seed, fine: { height, albedo, ao, emis, hMax }, cloud, det: dt, waves, cir: ice.c, wisp: ice.w }, [height.buffer, albedo.buffer, ao.buffer, emis.buffer, cloud.buffer]);
  return { seed, height: r.height as Uint16Array, climate: r.climate as Uint8Array, spawn: r.spawn as Float32Array, topo: r.topo as Uint8ClampedArray<ArrayBuffer>, towns: r.towns as Float32Array, hMax: r.hMax as number, cloud: r.cloud as Uint8Array };
}
