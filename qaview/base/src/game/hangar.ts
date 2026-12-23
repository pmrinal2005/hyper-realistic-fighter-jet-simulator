// The hangar: six airframes, paint, trim, glass, burners and loadouts. This is
// pure data plus the arithmetic that turns a pilot's choices into flight-model
// numbers, shared by the simulation, the renderers, the menus and the network.
import { clamp } from "./math";

/** Everything a pilot can choose about an aircraft. */
export interface Kit { jet: number; livery: number; trim: number; canopy: number; burner: number; spec: number; /** Two-digit tail number, 0..99. */ tail: number }

/** Columns of the per-aircraft performance block the simulation reads. */
export const PF = { MASS: 0, AB: 1, DRY: 2, CD0: 3, WAVE: 4, IND: 5, CLA: 6, AMAX: 7, GMAX: 8, PITCH: 9, ROLL: 10, LAPSE: 11, HULL: 12, IR: 13, SIG: 14, RAILS: 15, AMMO: 16, HEAT: 17, COOL: 18, FLR: 19, FLRT: 20, SWEEP: 21, SIZE: 22 } as const;

export interface JetDef {
  /** Designation, codename, role, short tag. */
  code: string; name: string; role: string; tag: string; blurb: string;
  /** Mass kg, burner and dry thrust N, zero-lift and wave drag, induced drag, lift slope, alpha limit rad, g limit,
   *  pitch and roll response, thrust lapse exponent, hull, heat signature, lock rate, rails, rounds, burst seconds, cooling, flares, flare reload s, swing wing. */
  perf: number[];
  /** Right half of the planform from nose to tail: x, z in metres. */
  plan: [number, number][];
  /** Rail positions, inner pair first; nozzle centre and exit plane; wingtip; pilot's eyes and the offset of a second seat. */
  rails: number[][]; noz: [number, number, number]; tip: [number, number, number]; eye: [number, number, number];
}

const pair = (...p: number[][]): number[][] => p.flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]]);

export const JETS: JetDef[] = [
  {
    code: "F-22X", name: "VANGUARD", role: "Air Superiority Stealth", tag: "STEALTH", blurb: "Balanced all-rounder. Crisp corner speed, strong supercruise, low heat.",
    perf: [19000, 256000, 163000, 1, 1, 1, 1, 0.43, 9, 1, 1, 0.72, 1, 0.85, 0.86, 4, 520, 5, 1, 6, 7, 0],
    plan: [[0, -9.4], [0.62, -7.6], [1, -5.6], [1.7, -4.2], [1.95, -2.1], [6.75, 2.65], [6.75, 3.9], [2.1, 5.35], [2, 5.6], [4.5, 7.7], [4.5, 9.1], [1.6, 8.4], [1.4, 8.3], [0, 7.7]],
    rails: pair([1, -0.86, 1.2], [3, -0.34, 2.2], [4.3, -0.28, 2.6], [1, -0.86, -2.2]), noz: [0.8, 0.02, 8.3], tip: [6.72, 0.02, 3.9], eye: [0.95, -5.05, 0],
  },
  {
    code: "SU-57X", name: "VALKYRIE", role: "Super-Maneuverable Dogfighter", tag: "DOGFIGHT", blurb: "Peak turn rate and post-stall authority. Tightest circle in the sky, runs warmer.",
    perf: [18400, 252000, 146000, 1.06, 1.1, 0.94, 1.09, 0.53, 9.6, 1.24, 1.08, 0.72, 1, 1.18, 1.12, 4, 520, 5, 1, 6, 7, 0],
    plan: [[0, -9.9], [0.55, -7.9], [0.95, -5.6], [2.3, -3], [2.6, -1.9], [6.9, 3.2], [6.9, 4.6], [2.7, 5.3], [2.6, 5.8], [4.9, 7.8], [4.9, 9.1], [2.2, 8.4], [2.05, 8.75], [1, 8.75], [0.9, 7.4], [0.4, 8.2], [0, 9.1]],
    rails: pair([3.2, -0.36, 1.9], [4.6, -0.3, 2.9], [0.5, -0.72, 0.4], [0.5, -0.72, 4]), noz: [1.52, -0.14, 8.75], tip: [6.86, 0, 4.6], eye: [0.98, -5.3, 0],
  },
  {
    code: "F-14X", name: "VALIANT", role: "Heavy Mach Interceptor", tag: "INTERCEPT", blurb: "Swing wings sweep with Mach. Fastest jet here, six rails, wide turns.",
    perf: [23600, 316000, 172000, 0.94, 0.86, 1.02, 1, 0.42, 7.8, 0.88, 0.8, 0.72, 1.08, 1.26, 1.2, 6, 520, 5, 1, 7, 7, 1],
    plan: [[0, -9.7], [0.6, -7.6], [0.86, -5.2], [1.5, -4], [2.7, -1.6], [2.9, -0.5], [8.9, 1.75], [8.9, 2.9], [3.1, 2.7], [2.9, 5.2], [2.7, 6.2], [4.9, 8.1], [4.9, 9.1], [2.6, 8.5], [1.4, 8.5], [1.2, 7.2], [0.6, 8.6], [0, 8.6]],
    rails: pair([2.75, -0.5, 0.6], [0.55, -0.62, -0.8], [0.55, -0.62, 3], [2.75, -0.5, 3.6]), noz: [1.95, -0.3, 8.5], tip: [8.86, 0.06, 2.8], eye: [1, -5.7, 1.55],
  },
  {
    code: "YF-23X", name: "PHANTOM", role: "Diamond-Wing Stealth Ghost", tag: "GHOST", blurb: "Lowest signature: locks on it build a third slower. Holds energy up high.",
    perf: [19400, 254000, 158000, 0.93, 0.94, 0.93, 0.98, 0.42, 8.8, 0.96, 0.94, 0.62, 0.95, 0.56, 0.65, 4, 520, 5, 1, 6, 7, 0],
    plan: [[0, -10], [0.72, -7.8], [1.05, -5.6], [1.6, -3], [1.95, -2.2], [6.6, 1.75], [6.6, 2.65], [2.4, 6.4], [2.5, 6.1], [4.35, 7.3], [4.35, 8.2], [2.2, 8.3], [1.6, 8.2], [0.9, 7.6], [0, 8.3]],
    rails: pair([0.8, -0.72, 0.4], [3, -0.3, 2], [4.2, -0.24, 2.3], [0.8, -0.72, -3]), noz: [1.12, 0.46, 7.3], tip: [6.56, 0.02, 2.65], eye: [0.93, -5.75, 0],
  },
  {
    code: "EF-20X", name: "TYPHOON", role: "Canard Delta Agile Striker", tag: "AGILE", blurb: "Live canards, blistering roll and an explosive climb. Thin skin.",
    perf: [15200, 240000, 142000, 0.95, 1.08, 1.02, 0.95, 0.45, 9.4, 1.16, 1.36, 0.74, 0.88, 1, 1, 4, 520, 5, 1, 6, 7, 0],
    plan: [[0, -8.6], [0.5, -6.6], [0.66, -6.25], [2.3, -5.1], [2.3, -4.6], [0.74, -4.9], [0.88, -2.7], [5.75, 3.7], [5.75, 5.3], [1, 5.8], [0.95, 7], [0.85, 8.1], [0, 8]],
    rails: pair([2.6, -0.34, 2.6], [3.9, -0.3, 3.5], [0.62, -0.98, 1.4], [0.62, -0.98, 4.4]), noz: [0.47, 0, 8.1], tip: [5.72, 0.02, 5.3], eye: [1, -4.75, 0],
  },
  {
    code: "FA-35X", name: "AEGIS", role: "Armored Strike Gunship", tag: "GUNSHIP", blurb: "Toughest hull, deep magazine, fast-cooling cannon, spare flares. Slower at the top.",
    perf: [21600, 248000, 150000, 1.2, 1.3, 1.02, 1.02, 0.42, 8.6, 0.94, 0.92, 0.72, 1.35, 0.94, 0.95, 4, 800, 8.5, 1.8, 9, 6, 0],
    plan: [[0, -8.9], [0.74, -7], [1.1, -5.4], [2, -4.1], [2.2, -1.8], [6.2, 1.7], [6.2, 3.4], [2.2, 4.4], [1.9, 4.9], [4.1, 6.9], [4.1, 8.5], [1.5, 8.1], [1.2, 8.2], [0, 7.4]],
    rails: pair([3.1, -0.74, 1.7], [4.4, -0.66, 2.3], [0.9, -1.22, 0.4], [0.9, -1.22, 3.6]), noz: [0.64, 0, 8.15], tip: [6.16, 0.02, 3.4], eye: [1.16, -4.75, 0],
  },
];

/** Paint schemes. `c`: main tones, belly, radome. rough and f0 drive the highlight, panel the strength of joints and wear. */
export interface Livery { name: string; short: string; mode: "splinter" | "plain" | "soft" | "flanker" | "ace" | "weave"; c: string[]; belly: string; nose: string; rough: number; f0: number; panel: number; gloss: number }
export const LIVERIES: Livery[] = [
  { name: "TACTICAL GHOST GREY", short: "GHOST GREY", mode: "splinter", c: ["#7d868d", "#5f6870", "#929ba1", "#4e575f"], belly: "#99a2a7", nose: "#525a61", rough: 0.42, f0: 0.06, panel: 0.8, gloss: 0.5 },
  { name: "STEALTH OBSIDIAN", short: "OBSIDIAN", mode: "plain", c: ["#33363b", "#2a2d31", "#3f434a", "#1f2125"], belly: "#2d3035", nose: "#202226", rough: 0.36, f0: 0.13, panel: 0.65, gloss: 0.62 },
  { name: "ARCTIC SPLINTER", short: "ARCTIC", mode: "splinter", c: ["#eef3f6", "#a9cbe2", "#d5e4ee", "#53626f"], belly: "#dfe9ef", nose: "#3f4850", rough: 0.38, f0: 0.06, panel: 0.7, gloss: 0.55 },
  { name: "DESERT OCHRE", short: "DESERT", mode: "soft", c: ["#c9a46d", "#a5603b", "#dcc196", "#4a3f36"], belly: "#cdbb9b", nose: "#4c4137", rough: 0.52, f0: 0.05, panel: 0.9, gloss: 0.34 },
  { name: "NAVAL FLANKER BLUE", short: "FLANKER", mode: "flanker", c: ["#5b94bd", "#2f638f", "#8fb9d4", "#3f5364"], belly: "#a5c4d8", nose: "#3b4853", rough: 0.36, f0: 0.06, panel: 0.75, gloss: 0.6 },
  { name: "CRIMSON AGGRESSOR", short: "CRIMSON", mode: "ace", c: ["#34373c", "#8e1420", "#26282c", "#c22334"], belly: "#3d4046", nose: "#17181a", rough: 0.32, f0: 0.08, panel: 0.7, gloss: 0.7 },
  { name: "FOREST TACTICAL", short: "FOREST", mode: "soft", c: ["#6a6b41", "#2c4a33", "#83805a", "#26292a"], belly: "#7d8574", nose: "#2b2d2c", rough: 0.55, f0: 0.05, panel: 0.9, gloss: 0.3 },
  { name: "CARBON TITANIUM", short: "CARBON", mode: "weave", c: ["#26282b", "#8b8f93", "#1b1c1f", "#b3aca0"], belly: "#2b2d30", nose: "#141516", rough: 0.26, f0: 0.17, panel: 0.6, gloss: 0.8 },
];

/** Squadron colours: tail caps, wingtips, chevrons and the pilot's HUD and map marker. */
export const TRIMS = [
  { name: "Electric Cyan", hex: "#22d3ee" }, { name: "Crimson Red", hex: "#f0343f" }, { name: "Tactical Amber", hex: "#ffae1f" }, { name: "Emerald Green", hex: "#1fd28a" },
  { name: "Cobalt Blue", hex: "#3f7bff" }, { name: "Ultraviolet", hex: "#a55cff" }, { name: "Arctic White", hex: "#f2f7fb" }, { name: "Coral Orange", hex: "#ff7650" },
];

/** Glass: reflection tint, mirror strength, how much of the cockpit shows through, and colour shift towards the rim. */
export const CANOPIES = [
  { name: "Gold RAM", hex: "#e2ae48", tint: [1.3, 0.93, 0.4], mirror: 0.95, clear: 0.16, shift: 0 },
  { name: "Smoked Obsidian", hex: "#363d47", tint: [0.5, 0.54, 0.62], mirror: 0.7, clear: 0.2, shift: 0 },
  { name: "Stealth Cyan Iridescent", hex: "#36d2dd", tint: [0.42, 1.08, 1.18], mirror: 0.92, clear: 0.2, shift: 1 },
  { name: "Night-Ops Amber", hex: "#e07a26", tint: [1.22, 0.62, 0.2], mirror: 0.6, clear: 0.42, shift: 0 },
  { name: "Clear Crystal Tactical", hex: "#d9eef8", tint: [0.95, 1, 1.04], mirror: 0.4, clear: 0.95, shift: 0 },
];

/** Exhaust: glow of the hot section (linear), plume body, rim and shock-diamond colours, and the halo around it (8 bit). */
export const BURNERS = [
  { name: "Mach Blue-Violet", hex: "#8f7bff", glow: [0.62, 0.5, 1.15], body: [0.42, 0.4, 1], rim: [0.62, 0.28, 0.9], core: [0.86, 0.9, 1], halo: [150, 132, 255] },
  { name: "Incandescent Amber-Gold", hex: "#ffb03a", glow: [1.15, 0.5, 0.14], body: [1, 0.58, 0.16], rim: [1, 0.3, 0.08], core: [1, 0.93, 0.7], halo: [255, 166, 78] },
  { name: "High-Energy Cyan Plasma", hex: "#33e6ff", glow: [0.2, 0.95, 1.15], body: [0.12, 0.8, 1], rim: [0.1, 0.42, 1], core: [0.82, 1, 1], halo: [84, 226, 255] },
  { name: "White-Hot Supercruise", hex: "#fff3de", glow: [1.12, 0.98, 0.84], body: [1, 0.9, 0.78], rim: [1, 0.55, 0.34], core: [1, 1, 1], halo: [255, 232, 204] },
];

/** Loadouts. `m` multiplies performance columns, `a` adds to them. */
export const SPECS: { name: string; short: string; note: string; m: Partial<Record<keyof typeof PF, number>>; a: Partial<Record<keyof typeof PF, number>> }[] = [
  { name: "BALANCED PATROL", short: "BALANCED", note: "Stock balance", m: {}, a: {} },
  { name: "INTERCEPTOR TUNE", short: "INTERCEPTOR", note: "+10% burner and top Mach, -10% hull", m: { AB: 1.1, CD0: 0.935, WAVE: 0.935, HULL: 0.9 }, a: {} },
  { name: "DOGFIGHTER TUNE", short: "DOGFIGHTER", note: "+12% pitch and roll, faster flares, -6% speed", m: { PITCH: 1.12, ROLL: 1.12, FLRT: 0.55, CD0: 1.115, WAVE: 1.115 }, a: {} },
  { name: "HEAVY ORDNANCE", short: "HEAVY", note: "+2 rails, longer gun bursts, +8% mass", m: { MASS: 1.08, HEAT: 1.6, AMMO: 1.5 }, a: { RAILS: 2 } },
  { name: "STEALTH OPS", short: "STEALTH", note: "-30% heat signature, -1 rail", m: { IR: 0.7, SIG: 0.7 }, a: { RAILS: -1 } },
];

export const DEFAULT_KIT: Kit = { jet: 0, livery: 0, trim: 0, canopy: 0, burner: 0, spec: 0, tail: 7 };
const idx = (v: unknown, n: number, d: number): number => { const k = Math.round(Number(v)); return Number.isFinite(k) && k >= 0 && k < n ? k : d; };
/** Makes anything (stored settings, network data, old formats) into a valid kit. */
export function cleanKit(k: Partial<Kit> | null | undefined, d: Kit = DEFAULT_KIT): Kit {
  const q = k ?? {}; return { jet: idx(q.jet, JETS.length, d.jet), livery: idx(q.livery, LIVERIES.length, d.livery), trim: idx(q.trim, TRIMS.length, d.trim), canopy: idx(q.canopy, CANOPIES.length, d.canopy), burner: idx(q.burner, BURNERS.length, d.burner), spec: idx(q.spec, SPECS.length, d.spec), tail: idx(q.tail, 100, d.tail) };
}

/** Performance of an airframe with a loadout. */
export function tune(k: Kit): Float32Array {
  const p = Float32Array.from(JETS[k.jet].perf), s = SPECS[k.spec];
  for (const c of Object.keys(s.m) as (keyof typeof PF)[]) p[PF[c]] *= s.m[c]!;
  for (const c of Object.keys(s.a) as (keyof typeof PF)[]) p[PF[c]] += s.a[c]!;
  p[PF.RAILS] = clamp(p[PF.RAILS], 1, 8); p[PF.AMMO] = Math.round(p[PF.AMMO] / 10) * 10; return p;
}
/** Bit per loaded rail when everything is aboard. */
export const fullRails = (p: ArrayLike<number>, o = 0): number => (1 << Math.round(p[o + PF.RAILS])) - 1;

export const REF = { S: 62, CLA: 3.6, CD0: 0.0182, WAVE: 0.0235, IND: 0.185, G: 9.80665 };
/** Swing wings: fully spread below Mach 0.55, fully swept by 0.98. */
export const sweepAt = (mach: number): number => { const t = clamp((mach - 0.55) / 0.43, 0, 1); return t * t * (3 - 2 * t); };
export const SWEEP_MAX = 0.8;
/** Drag, lift and roll of a wing at sweep s, as multipliers on [CD0, WAVE, IND, CLA, ROLL]. */
export function sweepK(s: number, o: number[] | Float32Array = [0, 0, 0, 0, 0]): ArrayLike<number> { o[0] = 1 - 0.12 * s; o[1] = 1 - 0.3 * s; o[2] = 1 + 0.45 * s; o[3] = 1.06 - 0.24 * s; o[4] = 1.05 - 0.2 * s; return o; }

/** Level top speed at 11 km from the same thrust and drag laws the simulation integrates. */
export function topMach(p: Float32Array): number {
  const rho = 0.3639, a = 295.07, W = p[PF.MASS] * REF.G, lapse = Math.pow(rho / 1.225, p[PF.LAPSE]), sw = p[PF.SWEEP] > 0 ? sweepK(1) : [1, 1, 1, 1, 1];
  let m = 1.1; for (; m < 3.6; m += 0.01) { const q = 0.5 * rho * (a * m) ** 2 * REF.S, cl = W / q, cd = REF.CD0 * p[PF.CD0] * sw[0] + REF.IND * p[PF.IND] * sw[2] * cl * cl + (REF.WAVE * p[PF.WAVE] * sw[1]) / (1 + (m - 1.06) * 1.5); if (lapse * p[PF.AB] * (1 + 0.2 * Math.min(2, m * m)) < q * cd) break; }
  return m;
}
/** Best instantaneous turn at sea level, degrees per second. */
export function turnRate(p: Float32Array): number {
  const n = p[PF.GMAX], cl = REF.CLA * p[PF.CLA] * (p[PF.SWEEP] > 0 ? sweepK(0)[3] : 1) * (p[PF.AMAX] + 0.05), v = Math.sqrt((2 * n * p[PF.MASS] * REF.G) / (1.225 * REF.S * cl)); return ((REF.G * Math.sqrt(n * n - 1)) / v) * 57.2958 * 0.92; // the pull takes a moment to build
}
export interface Gauge { label: string; value: string; /** 0..1 */ k: number }
/** The five telemetry bars, computed from the numbers that fly the jet. */
export function gauges(k: Kit): Gauge[] {
  const p = tune(k), m = topMach(p), w = turnRate(p), agility = clamp((w - 22) / 18, 0, 1) * 0.55 + clamp((p[PF.PITCH] - 0.7) / 0.75, 0, 1) * 0.2 + clamp((p[PF.ROLL] - 0.6) / 1, 0, 1) * 0.25, ord = clamp(p[PF.RAILS] / 8, 0, 1) * 0.72 + clamp((p[PF.AMMO] - 400) / 800, 0, 1) * 0.28;
  return [
    { label: "TOP SPEED", value: `MACH ${m.toFixed(2)}`, k: clamp((m - 1.4) / 1.7, 0.05, 1) },
    { label: "AGILITY", value: `${w.toFixed(0)}\u00b0/S`, k: clamp(agility, 0.05, 1) },
    { label: "ARMOR", value: `${Math.round(p[PF.HULL] * 100)}%`, k: clamp((p[PF.HULL] - 0.55) / 0.85, 0.05, 1) },
    { label: "STEALTH", value: `IR ${Math.round(p[PF.IR] * 100)}%`, k: clamp(1.18 - p[PF.IR] * 0.82, 0.05, 1) },
    { label: "ORDNANCE", value: `${p[PF.RAILS]} AAM \u00b7 ${p[PF.AMMO]}`, k: clamp(ord, 0.05, 1) },
  ];
}

const kit = (jet: number, livery: number, trim: number, canopy: number, burner: number, spec: number, tail: number): Kit => ({ jet, livery, trim, canopy, burner, spec, tail });
/** What the bots fly: slots 1 to 8. */
export const BOT_KITS: Kit[] = [kit(1, 3, 2, 3, 1, 0, 31), kit(0, 5, 1, 0, 1, 2, 1), kit(4, 2, 3, 2, 2, 0, 53), kit(1, 4, 5, 0, 0, 2, 74), kit(2, 0, 7, 1, 1, 1, 22), kit(3, 1, 1, 2, 0, 4, 13), kit(5, 6, 6, 3, 3, 3, 45), kit(4, 7, 4, 4, 2, 0, 90)];
/** Same squadron, next tail number. */
export const wingKit = (k: Kit): Kit => ({ ...k, tail: (k.tail + 1) % 100, spec: 0 });

/** Kit fields as they travel: named in JSON messages, positional in compact frames. */
export interface WireKit { aircraftId: number; liveryId: number; accentId: number; canopyId: number; burnerId: number; specId: number; tail: number }
export const toWire = (k: Kit): WireKit => ({ aircraftId: k.jet, liveryId: k.livery, accentId: k.trim, canopyId: k.canopy, burnerId: k.burner, specId: k.spec, tail: k.tail });
/** Reads either form; `accent` is all an older client or relay sends. */
export function fromWire(w: Partial<WireKit> | null | undefined, accent = 0): Kit { return cleanKit(w ? { jet: w.aircraftId, livery: w.liveryId, trim: w.accentId, canopy: w.canopyId, burner: w.burnerId, spec: w.specId, tail: w.tail } : null, { ...DEFAULT_KIT, trim: accent % TRIMS.length }); }

export const lin = (hex: string): [number, number, number] => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
export const kitName = (k: Kit): string => `${JETS[k.jet].code} ${JETS[k.jet].name}`;
export const tail2 = (n: number): string => String(n).padStart(2, "0");
