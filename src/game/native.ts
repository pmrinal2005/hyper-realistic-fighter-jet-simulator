// Loads the compiled renderer core and lays out its linear memory. When the page
// is cross-origin isolated all workers share one memory, so there is one physical
// copy of the world; otherwise each worker fills its own with the same layout.
import { CF, CH, CN, DN, halfVolume, LEVELS, LN, maxGrid, rangeGrid, mips4x8, mipsU16, mipsU8, tileI32, tileU16, tileU8 } from "./bake";
import { N } from "./config";
import { SCALAR, SIMD } from "./native.gen";
export { F, I, JS } from "./native.gen";

type Fn = (ctx: number, ...a: number[]) => void;
export interface Exports { columns: Fn; cells: Fn; sharp: Fn; flatmap: Fn; grid: Fn; dilate: Fn; warp: Fn; grow: Fn; lay: Fn; blit: Fn; strokes: Fn; fills: Fn; stamp: Fn; premul: Fn; spans: Fn; veil: Fn; spread: Fn; frost: Fn; turn: Fn; place: Fn; seam: Fn; rims: Fn; split: Fn; relief2: Fn; skyblocks: Fn; skydilate: Fn; mirror: Fn; jetxf: Fn; jetfill: Fn; jetlight: Fn; jetshade: Fn; __stack_pointer: WebAssembly.Global }
export interface Native {
  mem: WebAssembly.Memory; ex: Exports; simd: boolean;
  f32: Float32Array; f64: Float64Array; i32: Int32Array; u16: Uint16Array; u8: Uint8Array;
}
/** Array bytes destined for a fixed address in linear memory. */
export interface Part { at: number; a: Uint8Array | Uint16Array | Int32Array | Int8Array | Float32Array }

const bytes = (s: string): Uint8Array<ArrayBuffer> => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; };

/** Most cells one sky buffer can hold. */
export const SKY_CELLS = 360000;
export const RN = 14, MIRROR = 128, SKY_BUFS = 3;
/** Private memory of a strip worker and of the sky worker. */
export const STRIP_MEM = 40 << 20, SKY_MEM = 6 << 20, STACK = 32768;
/** Word offset of the float block inside a context, byte offset of its doubles, and the size of a context. */
export const FO = 128, DO = 1280, CTX = 2048;

export class Bump {
  constructor(public at: number, private end = Infinity) {}
  take(n: number): number { const o = (this.at + 63) & ~63; this.at = o + Math.ceil(n); if (this.at > this.end) throw new Error("renderer memory layout overflow"); return o; }
}

/** Addresses of everything shared between workers. Deterministic, so nobody has to send it around. */
export const MAP = (() => {
  const b = new Bump(65536), lv = (size: number, n = N, c = LEVELS) => Array.from({ length: c }, (_, l) => b.take((n >> l) * (n >> l) * size));
  const m = {
    hm: lv(2), al: lv(4), em: lv(1), mt: lv(1), det: [b.take(349536), b.take(349536), b.take(349536)], waves: b.take(65536 * 4), wisp: b.take(65536), cir: b.take(65536), maxC: b.take(128 * 128 * 4), mxf: b.take(512 * 512 * 4 + 128 * 128 * 2),
    lgt: [b.take(LN * LN * CH), b.take((LN * LN * CH) / 4)], vol: [b.take(CF * CF * CH), b.take(CN * CN * CH), b.take((CN * CN * CH) / 4)], occ: b.take(LN * LN),
    tone: b.take(8192), wtab: b.take(256 * 32), w1: b.take(65536 * 16), w2: b.take(65536 * 16),
    sky: Array.from({ length: SKY_BUFS }, () => ({ g: b.take(SKY_CELLS * 16), z: b.take(SKY_CELLS * 4), rcl: b.take(MIRROR * RN * 16) })), end: 0,
  };
  m.end = b.take(0);
  return m;
})();

export const memoryPages = (strips: number, own: boolean): number => Math.ceil((MAP.end + (own ? 1 : strips) * STRIP_MEM + SKY_MEM + 65536) / 65536);

/** One memory for every worker, or null where the page is not isolated (or too little address space is left). */
export function sharedMemory(strips: number): WebAssembly.Memory | null {
  if (typeof SharedArrayBuffer === "undefined" || (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated !== true) return null;
  try { const n = memoryPages(strips, false); return new WebAssembly.Memory({ initial: n, maximum: n, shared: true }); } catch { return null; }
}

const views = (m: WebAssembly.Memory, ex: Exports, simd: boolean): Native => { const b = m.buffer as ArrayBuffer; return { mem: m, ex, simd, f32: new Float32Array(b), f64: new Float64Array(b), i32: new Int32Array(b), u16: new Uint16Array(b), u8: new Uint8Array(b) }; };
/** The page's own instance. Compiled asynchronously, because browsers limit synchronous compilation there. */
export async function nativeAsync(stackTop: number, pages: number, plain = false): Promise<Native> {
  const m = new WebAssembly.Memory({ initial: pages, maximum: pages });
  for (const [code, simd] of [[SIMD, true], [SCALAR, false]] as const) {
    if (simd && (plain || !WebAssembly.validate(bytes(SIMD)))) continue;
    try { const r = await WebAssembly.instantiate(bytes(code), { env: { memory: m } }), ex = r.instance.exports as unknown as Exports; ex.__stack_pointer.value = stackTop; return views(m, ex, simd); } catch (e) { if (!simd) throw e; }
  }
  throw new Error("WebAssembly is not available in this browser");
}

/** Instantiates the core on `mem`, or on a private memory. Falls back to the scalar build on CPUs without SSE4.1. */
export function native(mem: WebAssembly.Memory | null, stackTop: number, plain = false, pages = memoryPages(1, true)): Native {
  let code = bytes(SIMD), simd = !plain && WebAssembly.validate(code);
  if (!simd) code = bytes(SCALAR);
  const m = mem ?? new WebAssembly.Memory({ initial: pages, maximum: pages });
  if (typeof SharedArrayBuffer !== "undefined" && m.buffer instanceof SharedArrayBuffer) {
    // the build imports a plain memory; flipping one flag byte in the import lets it accept the shared one
    const key = [3, 101, 110, 118, 6, 109, 101, 109, 111, 114, 121, 2];
    for (let i = 8; i < 400; i++) if (key.every((v, k) => code[i + k] === v)) { code[i + key.length] |= 2; break; }
  }
  const go = (c: Uint8Array<ArrayBuffer>) => new WebAssembly.Instance(new WebAssembly.Module(c), { env: { memory: m } }).exports as unknown as Exports;
  let ex: Exports;
  try { ex = go(code); } catch (e) { if (!simd) throw e; simd = false; return native(mem, stackTop, true, pages); }
  ex.__stack_pointer.value = stackTop;
  return views(m, ex, simd);
}

/** World maps as addressed parts: mip chains in cache-friendly tiles, material split from colour. */
export function worldParts(w: { height: Uint16Array; albedo: Int32Array; emis: Uint8Array; water: Float32Array }, cloud: Uint8Array, waves: Int32Array, cir: Uint8Array, wisp: Int8Array): Part[] {
  const p: Part[] = [], v1 = halfVolume(cloud, CF);
  mipsU16(w.height).forEach((a, l) => p.push({ at: MAP.hm[l], a: tileU16(a) }));
  mips4x8(w.albedo).forEach((a, l) => { const m = new Uint8Array(a.length); for (let i = 0; i < m.length; i++) m[i] = a[i] >>> 24; p.push({ at: MAP.mt[l], a: tileU8(m) }, { at: MAP.al[l], a: tileI32(a) }); });
  mipsU8(w.emis).forEach((a, l) => p.push({ at: MAP.em[l], a: tileU8(a) }));
  p.push({ at: MAP.w1, a: w.water.subarray(0, 262144) }, { at: MAP.w2, a: w.water.subarray(262144) }, { at: MAP.maxC, a: maxGrid(w.height) }, { at: MAP.mxf, a: rangeGrid(w.height) }, { at: MAP.waves, a: waves }, { at: MAP.cir, a: cir }, { at: MAP.wisp, a: wisp }, { at: MAP.vol[0], a: cloud }, { at: MAP.vol[1], a: v1 }, { at: MAP.vol[2], a: halfVolume(v1, CN) });
  return p;
}
/** Sunlight mips in the texel order of the albedo tiles. */
export function sunMips(map: Uint8Array): Uint8Array[] {
  return mipsU8(map).map((s) => { const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0, Y = ((y & -4) << sh) | ((y & 3) << 2), r = y * n; x < n; x++) o[Y | ((x & -4) << 2) | (x & 3)] = s[r + x]; return o; });
}
/** Relit relief planes (rock, canopy, smooth), each followed by its mips so far ground never sparkles. */
export function reliefParts(d: Uint8Array[]): Part[] {
  return d.map((p, i) => { const a = new Uint8Array(349536); let o = 0; for (const m of mipsU8(p, DN, 6)) { a.set(m, o); o += m.length; } return { at: MAP.det[i], a }; });
}
export const lightParts = (L: Uint8Array, occ: Uint8Array): Part[] => [{ at: MAP.lgt[0], a: L }, { at: MAP.lgt[1], a: halfVolume(L, LN) }, { at: MAP.occ, a: occ }];

export function apply(n: { u8: Uint8Array }, parts: Part[]): void { for (const p of parts) n.u8.set(new Uint8Array(p.a.buffer as ArrayBuffer, p.a.byteOffset, p.a.byteLength), p.at); }

/** Sunlight lives in the alpha byte of the albedo texels, so one fetch lights a surface. */
export function applySun(n: { u8: Uint8Array }, sun: Uint8Array[]): void { sun.forEach((s, l) => { const u = n.u8; for (let i = 0, o = MAP.al[l] + 3; i < s.length; i++, o += 4) u[o] = s[i]; }); }
/** What the sky thread needs of the world. */
export const skyPart = (p: Part): boolean => p.at === MAP.cir || p.at === MAP.wisp || p.at === MAP.occ || p.at === MAP.hm[2] || p.at === MAP.maxC || MAP.vol.includes(p.at) || MAP.lgt.includes(p.at);

/** Tone curve, warp weights and empty skies. Constant, so writing them twice is harmless. */
export function constants(n: Native, tone: (x: number) => number): void {
  toneTable(n, MAP.tone, tone); weights(n, MAP.wtab);
  for (const k of MAP.sky) for (let i = 0; i < MIRROR * RN; i++) { n.f32.fill(0, k.rcl / 4 + i * 4, k.rcl / 4 + i * 4 + 3); n.f32[k.rcl / 4 + i * 4 + 3] = 1; }
}
/** Tone curve in 8.8 fixed point, indexed by the top bits of the radiance's own float. `tone` returns 0..255 unrounded. */
export function toneTable(n: Native, at: number, tone: (x: number) => number): void { for (let i = 0; i < 4096; i++) n.u16[(at >> 1) + i] = Math.min(65280, Math.round(tone(2 ** ((i >> 8) - 12) * (1 + ((i & 255) + 0.5) / 256)) * 256)); }
/** Bilinear weights for 16 x 16 sub-texel positions, four copies of each per 16-byte lane pair. */
export function weights(n: Native, at: number): void {
  const s = new Int16Array(n.mem.buffer as ArrayBuffer, at, 256 * 16);
  for (let v = 0; v < 16; v++) for (let u = 0; u < 16; u++) {
    const o = ((v << 4) | u) * 16, w3 = u * v, w2 = (u << 4) - w3, w1 = (v << 4) - w3, w0 = 256 - w1 - w2 - w3;
    for (let k = 0; k < 4; k++) { s[o + k] = w0; s[o + 4 + k] = w1; s[o + 8 + k] = w2; s[o + 12 + k] = w3; }
  }
}
