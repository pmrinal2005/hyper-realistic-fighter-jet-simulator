var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// <define:import.meta.env>
var define_import_meta_env_default;
var init_define_import_meta_env = __esm({
  "<define:import.meta.env>"() {
    define_import_meta_env_default = {};
  }
});

// ../../../home/user/sandbox/src/game/config.ts
var MULTIPLAYER_ENDPOINT, WORLD, N, TEXEL, CL, WEATHERS, DAY_SECONDS, WEATHER_SECONDS;
var init_config = __esm({
  "../../../home/user/sandbox/src/game/config.ts"() {
    "use strict";
    init_define_import_meta_env();
    MULTIPLAYER_ENDPOINT = define_import_meta_env_default.VITE_PATROL_WS ?? "";
    WORLD = 49152;
    N = 2048;
    TEXEL = WORLD / N;
    CL = 256;
    WEATHERS = [
      { name: "Clear Skies", short: "CLEAR", cover: 0.36, dens: 0.75, base: 1900, top: 3e3, cirrus: 0.75, haze: 0.8, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.1, wet: 0, wind: 5 },
      { name: "Towering Cumulus", short: "CUMULUS", cover: 0.51, dens: 1, base: 1500, top: 5e3, cirrus: 0.45, haze: 1.15, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.34, wet: 0, wind: 8 },
      { name: "Misty Overcast", short: "MIST", cover: 0.74, dens: 0.75, base: 1500, top: 2500, cirrus: 0.3, haze: 2.6, mist: 1, rain: 0, snow: 0, storm: 0, turb: 0.08, wet: 0.3, wind: 2 },
      { name: "Rain Squall", short: "RAIN", cover: 0.86, dens: 1.1, base: 1150, top: 3900, cirrus: 0, haze: 3.1, mist: 0.22, rain: 1, snow: 0, storm: 0.1, turb: 0.5, wet: 1, wind: 13 },
      { name: "Thunderstorm", short: "STORM", cover: 0.8, dens: 1.25, base: 1100, top: 7200, cirrus: 0, haze: 2.7, mist: 0.12, rain: 0.85, snow: 0, storm: 1, turb: 1, wet: 1, wind: 19 },
      { name: "Snowfall", short: "SNOW", cover: 0.8, dens: 0.85, base: 1250, top: 3200, cirrus: 0, haze: 3, mist: 0.3, rain: 0, snow: 1, storm: 0, turb: 0.28, wet: 0.15, wind: 7 }
    ];
    DAY_SECONDS = 1500;
    WEATHER_SECONDS = 150;
  }
});

// ../../../home/user/sandbox/src/game/math.ts
function clamp(x, a, b2) {
  return x < a ? a : x > b2 ? b2 : x;
}
function smooth(a, b2, x) {
  let t = (x - a) / (b2 - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}
function wrapW(x) {
  x = x % WORLD;
  return x < 0 ? x + WORLD : x;
}
function ease(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var TAU, DEG;
var init_math = __esm({
  "../../../home/user/sandbox/src/game/math.ts"() {
    "use strict";
    init_define_import_meta_env();
    init_config();
    TAU = Math.PI * 2;
    DEG = Math.PI / 180;
  }
});

// ../../../home/user/sandbox/src/game/hangar.ts
function cleanKit(k, d = DEFAULT_KIT) {
  const q = k ?? {};
  return { jet: idx(q.jet, JETS.length, d.jet), livery: idx(q.livery, LIVERIES.length, d.livery), trim: idx(q.trim, TRIMS.length, d.trim), canopy: idx(q.canopy, CANOPIES.length, d.canopy), burner: idx(q.burner, BURNERS.length, d.burner), spec: idx(q.spec, SPECS.length, d.spec), tail: idx(q.tail, 100, d.tail) };
}
var pair, JETS, LIVERIES, TRIMS, CANOPIES, BURNERS, SPECS, DEFAULT_KIT, idx, sweepAt, SWEEP_MAX, kit, BOT_KITS, lin;
var init_hangar = __esm({
  "../../../home/user/sandbox/src/game/hangar.ts"() {
    "use strict";
    init_define_import_meta_env();
    init_math();
    pair = (...p) => p.flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]]);
    JETS = [
      {
        code: "F-22X",
        name: "VANGUARD",
        role: "Air Superiority Stealth",
        tag: "STEALTH",
        blurb: "Balanced all-rounder. Crisp corner speed, strong supercruise, low heat.",
        perf: [19e3, 256e3, 163e3, 1, 1, 1, 1, 0.43, 9, 1, 1, 0.72, 1, 0.85, 0.86, 4, 520, 5, 1, 6, 7, 0],
        plan: [[0, -9.4], [0.62, -7.6], [1, -5.6], [1.7, -4.2], [1.95, -2.1], [6.75, 2.65], [6.75, 3.9], [2.1, 5.35], [2, 5.6], [4.5, 7.7], [4.5, 9.1], [1.6, 8.4], [1.4, 8.3], [0, 7.7]],
        rails: pair([1, -0.86, 1.2], [3, -0.34, 2.2], [4.3, -0.28, 2.6], [1, -0.86, -2.2]),
        noz: [0.8, 0.02, 8.3],
        tip: [6.72, 0.02, 3.9],
        eye: [0.95, -5.05, 0]
      },
      {
        code: "SU-57X",
        name: "VALKYRIE",
        role: "Super-Maneuverable Dogfighter",
        tag: "DOGFIGHT",
        blurb: "Peak turn rate and post-stall authority. Tightest circle in the sky, runs warmer.",
        perf: [18400, 252e3, 146e3, 1.06, 1.1, 0.94, 1.09, 0.53, 9.6, 1.24, 1.08, 0.72, 1, 1.18, 1.12, 4, 520, 5, 1, 6, 7, 0],
        plan: [[0, -9.9], [0.55, -7.9], [0.95, -5.6], [2.3, -3], [2.6, -1.9], [6.9, 3.2], [6.9, 4.6], [2.7, 5.3], [2.6, 5.8], [4.9, 7.8], [4.9, 9.1], [2.2, 8.4], [2.05, 8.75], [1, 8.75], [0.9, 7.4], [0.4, 8.2], [0, 9.1]],
        rails: pair([3.2, -0.36, 1.9], [4.6, -0.3, 2.9], [0.5, -0.72, 0.4], [0.5, -0.72, 4]),
        noz: [1.52, -0.14, 8.75],
        tip: [6.86, 0, 4.6],
        eye: [0.98, -5.3, 0]
      },
      {
        code: "F-14X",
        name: "VALIANT",
        role: "Heavy Mach Interceptor",
        tag: "INTERCEPT",
        blurb: "Swing wings sweep with Mach. Fastest jet here, six rails, wide turns.",
        perf: [23600, 316e3, 172e3, 0.94, 0.86, 1.02, 1, 0.42, 7.8, 0.88, 0.8, 0.72, 1.08, 1.26, 1.2, 6, 520, 5, 1, 7, 7, 1],
        plan: [[0, -9.7], [0.6, -7.6], [0.86, -5.2], [1.5, -4], [2.7, -1.6], [2.9, -0.5], [8.9, 1.75], [8.9, 2.9], [3.1, 2.7], [2.9, 5.2], [2.7, 6.2], [4.9, 8.1], [4.9, 9.1], [2.6, 8.5], [1.4, 8.5], [1.2, 7.2], [0.6, 8.6], [0, 8.6]],
        rails: pair([2.75, -0.5, 0.6], [0.55, -0.62, -0.8], [0.55, -0.62, 3], [2.75, -0.5, 3.6]),
        noz: [1.95, -0.3, 8.5],
        tip: [8.86, 0.06, 2.8],
        eye: [1, -5.7, 1.55]
      },
      {
        code: "YF-23X",
        name: "PHANTOM",
        role: "Diamond-Wing Stealth Ghost",
        tag: "GHOST",
        blurb: "Lowest signature: locks on it build a third slower. Holds energy up high.",
        perf: [19400, 254e3, 158e3, 0.93, 0.94, 0.93, 0.98, 0.42, 8.8, 0.96, 0.94, 0.62, 0.95, 0.56, 0.65, 4, 520, 5, 1, 6, 7, 0],
        plan: [[0, -10], [0.72, -7.8], [1.05, -5.6], [1.6, -3], [1.95, -2.2], [6.6, 1.75], [6.6, 2.65], [2.4, 6.4], [2.5, 6.1], [4.35, 7.3], [4.35, 8.2], [2.2, 8.3], [1.6, 8.2], [0.9, 7.6], [0, 8.3]],
        rails: pair([0.8, -0.72, 0.4], [3, -0.3, 2], [4.2, -0.24, 2.3], [0.8, -0.72, -3]),
        noz: [1.12, 0.46, 7.3],
        tip: [6.56, 0.02, 2.65],
        eye: [0.93, -5.75, 0]
      },
      {
        code: "EF-20X",
        name: "TYPHOON",
        role: "Canard Delta Agile Striker",
        tag: "AGILE",
        blurb: "Live canards, blistering roll and an explosive climb. Thin skin.",
        perf: [15200, 24e4, 142e3, 0.95, 1.08, 1.02, 0.95, 0.45, 9.4, 1.16, 1.36, 0.74, 0.88, 1, 1, 4, 520, 5, 1, 6, 7, 0],
        plan: [[0, -8.6], [0.5, -6.6], [0.66, -6.25], [2.3, -5.1], [2.3, -4.6], [0.74, -4.9], [0.88, -2.7], [5.75, 3.7], [5.75, 5.3], [1, 5.8], [0.95, 7], [0.85, 8.1], [0, 8]],
        rails: pair([2.6, -0.34, 2.6], [3.9, -0.3, 3.5], [0.62, -0.98, 1.4], [0.62, -0.98, 4.4]),
        noz: [0.47, 0, 8.1],
        tip: [5.72, 0.02, 5.3],
        eye: [1, -4.75, 0]
      },
      {
        code: "FA-35X",
        name: "AEGIS",
        role: "Armored Strike Gunship",
        tag: "GUNSHIP",
        blurb: "Toughest hull, deep magazine, fast-cooling cannon, spare flares. Slower at the top.",
        perf: [21600, 248e3, 15e4, 1.2, 1.3, 1.02, 1.02, 0.42, 8.6, 0.94, 0.92, 0.72, 1.35, 0.94, 0.95, 4, 800, 8.5, 1.8, 9, 6, 0],
        plan: [[0, -8.9], [0.74, -7], [1.1, -5.4], [2, -4.1], [2.2, -1.8], [6.2, 1.7], [6.2, 3.4], [2.2, 4.4], [1.9, 4.9], [4.1, 6.9], [4.1, 8.5], [1.5, 8.1], [1.2, 8.2], [0, 7.4]],
        rails: pair([3.1, -0.74, 1.7], [4.4, -0.66, 2.3], [0.9, -1.22, 0.4], [0.9, -1.22, 3.6]),
        noz: [0.64, 0, 8.15],
        tip: [6.16, 0.02, 3.4],
        eye: [1.16, -4.75, 0]
      }
    ];
    LIVERIES = [
      { name: "TACTICAL GHOST GREY", short: "GHOST GREY", mode: "splinter", c: ["#7d868d", "#5f6870", "#929ba1", "#4e575f"], belly: "#99a2a7", nose: "#525a61", rough: 0.42, f0: 0.06, panel: 0.8, gloss: 0.5 },
      { name: "STEALTH OBSIDIAN", short: "OBSIDIAN", mode: "plain", c: ["#33363b", "#2a2d31", "#3f434a", "#1f2125"], belly: "#2d3035", nose: "#202226", rough: 0.36, f0: 0.13, panel: 0.65, gloss: 0.62 },
      { name: "ARCTIC SPLINTER", short: "ARCTIC", mode: "splinter", c: ["#eef3f6", "#a9cbe2", "#d5e4ee", "#53626f"], belly: "#dfe9ef", nose: "#3f4850", rough: 0.38, f0: 0.06, panel: 0.7, gloss: 0.55 },
      { name: "DESERT OCHRE", short: "DESERT", mode: "soft", c: ["#c9a46d", "#a5603b", "#dcc196", "#4a3f36"], belly: "#cdbb9b", nose: "#4c4137", rough: 0.52, f0: 0.05, panel: 0.9, gloss: 0.34 },
      { name: "NAVAL FLANKER BLUE", short: "FLANKER", mode: "flanker", c: ["#5b94bd", "#2f638f", "#8fb9d4", "#3f5364"], belly: "#a5c4d8", nose: "#3b4853", rough: 0.36, f0: 0.06, panel: 0.75, gloss: 0.6 },
      { name: "CRIMSON AGGRESSOR", short: "CRIMSON", mode: "ace", c: ["#34373c", "#8e1420", "#26282c", "#c22334"], belly: "#3d4046", nose: "#17181a", rough: 0.32, f0: 0.08, panel: 0.7, gloss: 0.7 },
      { name: "FOREST TACTICAL", short: "FOREST", mode: "soft", c: ["#6a6b41", "#2c4a33", "#83805a", "#26292a"], belly: "#7d8574", nose: "#2b2d2c", rough: 0.55, f0: 0.05, panel: 0.9, gloss: 0.3 },
      { name: "CARBON TITANIUM", short: "CARBON", mode: "weave", c: ["#26282b", "#8b8f93", "#1b1c1f", "#b3aca0"], belly: "#2b2d30", nose: "#141516", rough: 0.26, f0: 0.17, panel: 0.6, gloss: 0.8 }
    ];
    TRIMS = [
      { name: "Electric Cyan", hex: "#22d3ee" },
      { name: "Crimson Red", hex: "#f0343f" },
      { name: "Tactical Amber", hex: "#ffae1f" },
      { name: "Emerald Green", hex: "#1fd28a" },
      { name: "Cobalt Blue", hex: "#3f7bff" },
      { name: "Ultraviolet", hex: "#a55cff" },
      { name: "Arctic White", hex: "#f2f7fb" },
      { name: "Coral Orange", hex: "#ff7650" }
    ];
    CANOPIES = [
      { name: "Gold RAM", hex: "#e2ae48", tint: [1.3, 0.93, 0.4], mirror: 0.95, clear: 0.16, shift: 0 },
      { name: "Smoked Obsidian", hex: "#363d47", tint: [0.5, 0.54, 0.62], mirror: 0.7, clear: 0.2, shift: 0 },
      { name: "Stealth Cyan Iridescent", hex: "#36d2dd", tint: [0.42, 1.08, 1.18], mirror: 0.92, clear: 0.2, shift: 1 },
      { name: "Night-Ops Amber", hex: "#e07a26", tint: [1.22, 0.62, 0.2], mirror: 0.6, clear: 0.42, shift: 0 },
      { name: "Clear Crystal Tactical", hex: "#d9eef8", tint: [0.95, 1, 1.04], mirror: 0.4, clear: 0.95, shift: 0 }
    ];
    BURNERS = [
      { name: "Mach Blue-Violet", hex: "#8f7bff", glow: [0.62, 0.5, 1.15], body: [0.42, 0.4, 1], rim: [0.62, 0.28, 0.9], core: [0.86, 0.9, 1], halo: [150, 132, 255] },
      { name: "Incandescent Amber-Gold", hex: "#ffb03a", glow: [1.15, 0.5, 0.14], body: [1, 0.58, 0.16], rim: [1, 0.3, 0.08], core: [1, 0.93, 0.7], halo: [255, 166, 78] },
      { name: "High-Energy Cyan Plasma", hex: "#33e6ff", glow: [0.2, 0.95, 1.15], body: [0.12, 0.8, 1], rim: [0.1, 0.42, 1], core: [0.82, 1, 1], halo: [84, 226, 255] },
      { name: "White-Hot Supercruise", hex: "#fff3de", glow: [1.12, 0.98, 0.84], body: [1, 0.9, 0.78], rim: [1, 0.55, 0.34], core: [1, 1, 1], halo: [255, 232, 204] }
    ];
    SPECS = [
      { name: "BALANCED PATROL", short: "BALANCED", note: "Stock balance", m: {}, a: {} },
      { name: "INTERCEPTOR TUNE", short: "INTERCEPTOR", note: "+10% burner and top Mach, -10% hull", m: { AB: 1.1, CD0: 0.9, WAVE: 0.9, HULL: 0.9 }, a: {} },
      { name: "DOGFIGHTER TUNE", short: "DOGFIGHTER", note: "+12% pitch and roll, faster flares, -6% speed", m: { PITCH: 1.12, ROLL: 1.12, FLRT: 0.55, CD0: 1.13, WAVE: 1.13 }, a: {} },
      { name: "HEAVY ORDNANCE", short: "HEAVY", note: "+2 rails, longer gun bursts, +8% mass", m: { MASS: 1.08, HEAT: 1.6, AMMO: 1.5 }, a: { RAILS: 2 } },
      { name: "STEALTH OPS", short: "STEALTH", note: "-30% heat signature, -1 rail", m: { IR: 0.7, SIG: 0.7 }, a: { RAILS: -1 } }
    ];
    DEFAULT_KIT = { jet: 0, livery: 0, trim: 0, canopy: 0, burner: 0, spec: 0, tail: 7 };
    idx = (v, n, d) => {
      const k = Math.round(Number(v));
      return Number.isFinite(k) && k >= 0 && k < n ? k : d;
    };
    sweepAt = (mach) => {
      const t = clamp((mach - 0.55) / 0.43, 0, 1);
      return t * t * (3 - 2 * t);
    };
    SWEEP_MAX = 0.8;
    kit = (jet, livery, trim, canopy, burner, spec, tail) => ({ jet, livery, trim, canopy, burner, spec, tail });
    BOT_KITS = [kit(1, 3, 2, 3, 1, 0, 31), kit(0, 5, 1, 0, 1, 2, 1), kit(4, 2, 3, 2, 2, 0, 53), kit(1, 4, 5, 0, 0, 2, 74), kit(2, 0, 7, 1, 1, 1, 22), kit(3, 1, 1, 2, 0, 4, 13), kit(5, 6, 6, 3, 3, 3, 45), kit(4, 7, 4, 4, 2, 0, 90)];
    lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  }
});

// ../../../home/user/sandbox/src/game/jetMesh.ts
function station(T, z, out2) {
  let i = 0;
  while (i < T.length - 2 && z > T[i + 1][0]) i++;
  const a = T[Math.max(0, i - 1)], b2 = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], h = c[0] - b2[0], t = clamp((z - b2[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < b2.length; k++) {
    const m0 = (c[k] - a[k]) / Math.max(0.1, c[0] - a[0]) * h, m1 = (d[k] - b2[k]) / Math.max(0.1, d[0] - b2[0]) * h;
    out2[k - 1] = (2 * t3 - 3 * t2 + 1) * b2[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1;
  }
}
function buildJet(type, lod) {
  const B = new Builder(), g = GEO[type], jet = JETS[type], q = lod ? 0.5 : 1, S2 = (n) => Math.max(2, Math.round(n * q)), o = [0, 0, 0, 0, 0, 0], T = g.body, Z0 = T[0][0], Z1 = T[T.length - 1][0];
  const plan = (half2, roll = 0, ref) => (p, m) => {
    const x = p[0] * m, e = atlasX(type, Math.abs(x)) + (roll ? roll * Math.abs((ref ? ref(p[2]) : 0) - p[1]) : 0);
    return [half2 * 0.5 + (Math.sign(x) * Math.min(e, 6.95) + 7) * PX, (p[2] + 10) * PX];
  };
  const both = [1, -1], half = (sd) => sd > 0 ? 0 : 1, out2 = (sd) => sd > 0 ? UP : DN2;
  const shell = (side, bump) => (u, v) => {
    const z = Z0 + (Z1 - Z0) * (u * 0.78 + 0.22 * u * u), a = v * Math.PI, c = Math.cos(a), s = Math.sin(a);
    station(T, z, o);
    const x = o[0] * Math.sign(c) * Math.pow(Math.abs(c), o[4]), r = Math.pow(Math.max(0, s), o[5]);
    return [x, o[3] + ((side > 0 ? o[1] : o[2]) - o[3]) * r + (bump ? bump(x, z, r, side > 0) : 0), z];
  };
  const fuselage = (bump) => {
    for (const sd of both) {
      const f = shell(sd, bump), ref = (z) => {
        station(T, z, o);
        return sd > 0 ? o[1] : o[2];
      };
      B.patch(S2(48), S2(26), f, out2(sd), MAT.SKIN, PART.BODY, plan(half(sd), 0.55, ref));
    }
    B.patch(S2(10), 2, (a, b2) => {
      const t = shell(1, bump)(1, a), w = shell(-1, bump)(1, a);
      return [t[0], t[1] + (w[1] - t[1]) * b2, Z1];
    }, AFT, MAT.INTAKE, PART.BODY, 9);
  };
  const foil = (w, c0, c1, s0, s1, sd) => (u, v) => {
    const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u, p = onFoil(w, s, c), ch = w.r[2] + (w.t[2] - w.r[2]) * s - (w.r[1] + (w.t[1] - w.r[1]) * s);
    const h = 2 * w.k * ch * (c < 0.38 ? Math.sqrt(c / 0.38) * (1 - 0.35 * (1 - c / 0.38)) : 1 - Math.pow((c - 0.38) / 0.62, 1.5)) * (1 - 0.35 * s) * Math.min(1, (1.002 - s) * 14), dx = w.t[0] - w.r[0], dy = w.t[3] - w.r[3], l = Math.hypot(dx, dy) || 1;
    return [p[0] - sd * h * 0.5 * dy / l, p[1] + sd * h * 0.5 * dx / l, p[2]];
  };
  const surface = (w, R, L, nu, nv, fR = 0, fL = 0) => {
    const dx = w.t[0] - w.r[0], dy = w.t[3] - w.r[3];
    for (const sd of both) {
      const h = () => [-sd * dy, sd * dx, 0], uv = plan(half(sd));
      if (!w.f) {
        B.patch(S2(nu), S2(nv), foil(w, 0, 1, 0, 1, sd), h, MAT.SKIN, R, uv, L);
        continue;
      }
      const [a, b2] = w.f;
      B.patch(S2(nu), S2(nv), foil(w, 0, w.c, 0, 1, sd), h, MAT.SKIN, R, uv, L);
      B.patch(S2(3), 1, foil(w, w.c, 1, 0, a - 0.01, sd), h, MAT.SKIN, R, uv, L);
      B.patch(S2(3), 1, foil(w, w.c, 1, b2 + 0.01, 1, sd), h, MAT.SKIN, R, uv, L);
      B.patch(S2(3), S2(6), foil(w, w.c + 6e-3, 1, a, b2, sd), h, MAT.SKIN, fR, uv, fL);
    }
  };
  const fins = (f) => {
    const sn = Math.sin(f.cant), cs = Math.cos(f.cant), sf = (c0, c1, s0, s1, sd) => (u, v) => {
      const s = s0 + (s1 - s0) * v, c = c0 + (c1 - c0) * u, p = onFin(f, s, c), ch = f.r[1] + (f.t[1] - f.r[1]) * s - (f.r[0] + (f.t[0] - f.r[0]) * s), w = f.k * ch * (c < 0.35 ? Math.sqrt(c / 0.35) : 1 - Math.pow((c - 0.35) / 0.65, 1.5)) * (1 - 0.3 * s) * Math.min(1, (1.002 - s) * 12);
      return [p[0] + sd * w * cs, p[1] - sd * w * sn, p[2]];
    };
    for (const sd of both) {
      const h = () => [sd * cs, -sd * sn, 0], uv = (p, m) => [4e-3 + (f.single ? sd > 0 ? 0 : 2 : (sd > 0 ? 0 : 1) + (m < 0 ? 2 : 0)) * 0.185 + clamp(p[2] - f.z, 0, 5) * PX, 0.995 - clamp((p[1] - f.y) / cs, 0, 3) * PX * 2.4], mL = f.single ? -1 : PART.FIN_L, mR = f.single ? -1 : PART.RUD_L, [a, b2] = f.f;
      B.patch(S2(9), S2(7), sf(0, f.c, 0, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, mL);
      B.patch(S2(3), 1, sf(f.c, 1, b2 + 0.01, 1, sd), h, MAT.SKIN, PART.FIN_R, uv, mL);
      B.patch(S2(3), S2(5), sf(f.c + 8e-3, 1, a, b2, sd), h, MAT.SKIN, PART.RUD_R, uv, mR);
    }
  };
  const tube = (R, sx = 0, sy = 0) => {
    const e = [0, 0, 0, 0, 0], a0 = R[0][0], a1 = R[R.length - 1][0];
    return (z, k, v) => {
      station(R, z, e);
      const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), X = e[2] * k * Math.sign(c) * Math.pow(Math.abs(c), e[4]), Y = e[3] * k * Math.sign(s) * Math.pow(Math.abs(s), e[4]), w = 1 - clamp((z - a0) / (a1 - a0), 0, 1);
      return [e[0] + X, e[1] + Y, z + (X * sx + Y * sy) * w * w];
    };
  };
  const middle = (R) => {
    const e = [0, 0, 0, 0, 0];
    return (p) => {
      station(R, p[2], e);
      return [p[0] - e[0], p[1] - e[1], 0];
    };
  };
  const pod = (R, nu, nv, mat = MAT.SKIN, mirror = PART.BODY, part = PART.BODY, sx = 0, sy = 0) => {
    const f = tube(R, sx, sy), a = R[0][0], b2 = R[R.length - 1][0];
    B.patch(S2(nu), S2(nv), (u, v) => f(a + (b2 - a) * u, 1, v), middle(R), mat, part, mat === MAT.SKIN ? plan(1, 0.5) : 9, mirror);
  };
  const intake = (R, sx, sy, mirror = PART.BODY) => {
    const f = tube(R, sx, sy), a = R[0][0], b2 = R[R.length - 1][0];
    B.patch(S2(12), S2(24), (u, v) => f(a + (b2 - a) * u, 1, v), middle(R), MAT.SKIN, PART.BODY, plan(1, 0.5), mirror);
    B.patch(1, S2(24), (u, v) => f(a, 1 - u * 0.09, v), FWD, MAT.METAL, PART.BODY, 9, mirror);
    B.patch(S2(5), S2(24), (u, v) => {
      const p = f(a, 0.91 - u * 0.12, v);
      p[2] += 1.5 * u;
      return p;
    }, (p) => {
      const m = middle(R)(p);
      return [-m[0], -m[1], -0.2];
    }, MAT.INTAKE, PART.BODY, 9, mirror);
    B.patch(2, S2(24), (u, v) => {
      const p = f(a, 0.79 * (1 - u * 0.999), v);
      p[2] += 1.5;
      return p;
    }, FWD, MAT.INTAKE, PART.BODY, 9, mirror);
  };
  const [nx, ny, nz] = jet.noz;
  const round = (z0, z1, r0, r1, saw = 0) => {
    const f = (a0, a1, q0, q1, tooth = 0) => (u, v) => {
      const a = v * Math.PI * 2, r = (q0 + (q1 - q0) * u) * (1 + 0.014 * Math.cos(a * 15) * u);
      return [nx + r * Math.cos(a), ny + r * Math.sin(a), a0 + (a1 - a0) * u + tooth * u * Math.abs(v * 15 % 1 * 2 - 1)];
    };
    const ot = (p) => [p[0] - nx, p[1] - ny, 0], inn = (p) => [nx - p[0], ny - p[1], 0.2], w = (u) => u, N2 = PART.NOZZLE;
    B.patch(S2(4), S2(30), f(z0, z1, r0 * 1.02, r0), ot, MAT.METAL, N2, 9, N2);
    B.patch(S2(5), S2(30), f(z1, nz, r0 * 0.985, r1, saw), ot, MAT.METAL, N2, 9, N2, w);
    B.patch(S2(5), S2(30), f(z1 - 0.3, nz, r0 * 0.78, r1 * 0.97, saw), inn, MAT.INTAKE, N2, 9, N2, w);
    B.patch(3, S2(30), f(z1 - 0.3, z1 - 0.29, r0 * 0.78, 1e-3), AFT, MAT.GLOW, N2, 9, N2);
  };
  const flat = (z0, hw, h0, h1) => {
    const f = (a0, a1, w0, w1, q0, q1) => (u, v) => {
      const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), X = (w0 + (w1 - w0) * u) * Math.sign(c) * Math.pow(Math.abs(c), 0.16), Y = (q0 + (q1 - q0) * u) * Math.sign(s) * Math.pow(Math.abs(s), 0.16);
      return [nx + X, ny + Y, a0 + (a1 - a0) * u - Math.abs(X) / hw * 0.3 * u];
    };
    const ot = (p) => [(p[0] - nx) * 0.6, p[1] - ny, 0], inn = (p) => [nx - p[0], ny - p[1], 0.2], N2 = PART.NOZZLE;
    B.patch(S2(7), S2(28), f(z0, nz + 0.3, hw, hw * 0.94, h0, h1), ot, MAT.METAL, N2, 9, N2);
    B.patch(S2(6), S2(28), f(z0 + 0.5, nz + 0.29, hw * 0.88, hw * 0.88, h0 * 0.72, h1 * 0.86), inn, MAT.INTAKE, N2, 9, N2);
    B.patch(3, S2(28), (u, v) => {
      const p = f(z0 + 0.5, z0 + 0.5, hw * 0.88, hw * 0.88, h0 * 0.72, h0 * 0.72)(0, v);
      return [nx + (p[0] - nx) * (1 - u * 0.999), ny + (p[1] - ny) * (1 - u * 0.999), z0 + 0.52];
    }, AFT, MAT.GLOW, N2, 9, N2);
  };
  const strake = (z0, z1, xe, y = 0.05, th = 0.16) => {
    for (const sd of both) B.patch(S2(12), S2(4), (u, v) => {
      const z = z0 + u * (z1 - z0);
      station(T, z, o);
      const a = o[0] * 0.8, b2 = Math.max(o[0] + 0.02, xe(u));
      return [a + (b2 - a) * v, y + sd * (th * (1 - v) + 8e-3), z];
    }, out2(sd), MAT.SKIN, PART.BODY, plan(half(sd)), PART.BODY);
  };
  const blade = (x, y, z, h, l, w, sweep = 0.4, mirror = -1, mat = MAT.SKIN) => {
    for (const sd of both) B.patch(2, 2, (u, v) => [x + sd * w * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) * (1 - v * 0.3), y + h * v, z + l * u * (1 - v * 0.35) + v * sweep], () => [sd, 0, 0], mat, PART.BODY, mat === MAT.SKIN ? plan(h < 0 ? 1 : 0) : 9, mirror);
  };
  const canopy = (bows) => {
    const [z0, len, hw, ht] = g.glass, f = (u, v, k) => {
      const a = v * Math.PI, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.62);
      station(T, z0 + u * len, o);
      return [hw * w * k * Math.cos(a), o[1] - 0.1 + (0.1 + ht * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.74))), 0.8)) * k * Math.sin(a), z0 + u * len];
    };
    B.patch(S2(24), S2(18), (u, v) => f(u, v, 1), UP, MAT.GLASS, PART.CANOPY, 9);
    for (const b2 of bows) B.patch(1, S2(18), (u, v) => f(b2 - 0.011 + u * 0.022, v, 1.025), UP, MAT.INTAKE, PART.CANOPY, 9);
    for (const e of [0, 1]) B.patch(S2(24), 1, (u, v) => f(0.03 + u * 0.94, e ? 1 - v * 0.075 : v * 0.075, 1.03), (p) => [p[0], 0.4, 0], MAT.INTAKE, PART.CANOPY, 9);
  };
  const bell = (x, c, w) => Math.exp(-(((Math.abs(x) - c) / w) ** 2));
  const spine = (x, z, r, h, a, b2) => (smooth(a, a + 1.6, z) - smooth(b2 - 3, b2, z)) * bell(x, 0, 0.4) * r * h;
  switch (type) {
    case 0:
      fuselage((x, z, r, up) => up ? smooth(-0.5, 3.5, z) * bell(x, nx, 0.6) * r * 0.09 + spine(x, z, r, 0.13, -3.6, 6.5) : -smooth(-0.5, 3.5, z) * bell(x, nx, 0.6) * r * 0.07);
      strake(-5.6, -1.85, (u) => 1 + 0.98 * smooth(0, 1, u) * (0.35 + 0.65 * u));
      intake([[-4.7, 1.5, -0.2, 0.5, 0.5, 0.22], [-3, 1.52, -0.22, 0.5, 0.5, 0.26], [-0.8, 1.45, -0.2, 0.46, 0.46, 0.32]], 0.8, -0.6);
      pod([[4.6, 1.66, 0.04, 0.2, 0.3, 0.5], [6.6, 1.6, 0.05, 0.2, 0.26, 0.5], [8.7, 1.52, 0.06, 0.05, 0.05, 0.7]], 8, 12);
      flat(6.5, 0.56, 0.46, 0.17);
      canopy([]);
      blade(0, 0.98, -1.6, 0.16, 0.34, 0.02);
      blade(0, -0.84, 0.6, -0.16, 0.34, 0.02);
      break;
    case 1:
      fuselage((x, z, r, up) => up ? smooth(-1.4, 2.4, z) * (1 - smooth(5.6, 7.6, z)) * bell(x, nx, 0.72) * r * 0.2 + spine(x, z, r, 0.12, -3.4, 7) : 0);
      strake(-5.5, -1.9, (u) => 0.98 + 1.36 * Math.pow(u, 1.35), 0.09, 0.12);
      intake([[-3.1, 1.5, -0.42, 0.56, 0.46, 0.22], [-1, 1.5, -0.44, 0.6, 0.52, 0.36], [2, 1.5, -0.36, 0.64, 0.6, 0.7], [5, 1.52, -0.22, 0.64, 0.62, 0.95], [7.15, 1.52, -0.14, 0.61, 0.61, 1]], 0.4, -0.75);
      round(7.05, 7.75, 0.6, 0.46);
      canopy([0.62]);
      pod([[4.6, 2.32, 0.1, 0.12, 0.2, 0.6], [6.9, 2.22, 0.1, 0.15, 0.18, 0.6], [8.5, 2.15, 0.1, 0.04, 0.05, 0.8]], 6, 10);
      pod([[-7.9, 0, 0.42, 0.02, 0.02, 1], [-7.7, 0, 0.44, 0.1, 0.12, 1], [-7.35, 0, 0.45, 0.1, 0.1, 1]], 4, 10, MAT.GLASS, -1);
      break;
    case 2:
      fuselage((x, z, r, up) => up ? spine(x, z, r, 0.1, -2.9, 7) : 0);
      pod([[-3.4, 0, 0.02, 1.2, 0.1, 0.3], [-2, 0, 0.03, 2.1, 0.24, 0.3], [0.6, 0, 0.05, 2.72, 0.32, 0.3], [4, 0, 0.05, 2.66, 0.3, 0.3], [7, 0, 0.05, 2.3, 0.16, 0.34], [8.3, 0, 0.06, 1.3, 0.07, 0.5]], 16, 26, MAT.SKIN, -1);
      surface(g.glove, PART.BODY, PART.BODY, 12, 4);
      intake([[-3.6, 1.95, -0.42, 0.5, 0.64, 0.16], [-1.5, 1.95, -0.44, 0.56, 0.66, 0.24], [2, 1.95, -0.4, 0.66, 0.66, 0.6], [5, 1.95, -0.32, 0.7, 0.68, 0.95], [7.2, 1.95, -0.3, 0.64, 0.64, 1]], 0, -0.62);
      round(7.05, 7.6, 0.64, 0.5);
      canopy([0.2, 0.58, 0.63]);
      blade(1.95, -0.92, 5.2, -0.42, 1.7, 0.03, 0.5, PART.BODY);
      pod([[-8.9, 0, -0.42, 0.03, 0.03, 1], [-8.6, 0, -0.5, 0.13, 0.13, 1], [-7.6, 0, -0.66, 0.14, 0.13, 1], [-7.1, 0, -0.66, 0.03, 0.03, 1]], 7, 12, MAT.METAL, -1);
      pod([[1.4, 2.72, 0.09, 0.06, 0.1, 0.8], [2.8, 2.74, 0.09, 0.12, 0.16, 0.8], [5, 2.6, 0.08, 0.05, 0.08, 0.8]], 6, 10);
      break;
    case 3: {
      fuselage((x, z, r, up) => up ? smooth(-2.6, 0.2, z) * (1 - smooth(5.25, 5.75, z)) * bell(x, nx, 0.66) * r * 0.44 : -smooth(-2, 1, z) * (1 - smooth(4, 7.5, z)) * bell(x, 1, 0.8) * r * 0.08);
      strake(-6.2, -2.2, (u) => 1.06 + 0.92 * Math.pow(u, 1.7), 0.045, 0.1);
      intake([[-3.1, 1.5, -0.5, 0.52, 0.3, 0.2], [-1.4, 1.46, -0.46, 0.54, 0.34, 0.28], [1.2, 1.4, -0.34, 0.5, 0.3, 0.4]], 0.6, -0.5);
      const N2 = PART.NOZZLE, w = 0.46;
      B.patch(S2(8), S2(6), (u, v) => [nx + (v * 2 - 1) * (w - 0.05 * u), 0.6 - 0.42 * smooth(0, 1, u) - 0.05 * Math.sin(v * Math.PI), 5.5 + u * 2.7], UP, MAT.METAL, N2, 9, N2);
      for (const sd of both) B.patch(S2(8), 2, (u, v) => [nx + sd * (w - 0.05 * u), 0.6 - 0.42 * smooth(0, 1, u) + v * (0.42 * (1 - smooth(0.1, 0.95, u)) + 0.02), 5.5 + u * 2.7], () => [-sd, 0.1, 0], MAT.INTAKE, N2, 9, N2);
      B.patch(3, 2, (u, v) => [nx + (u * 2 - 1) * w, 0.58 + v * 0.36, 5.6], AFT, MAT.GLOW, N2, 9, N2);
      B.patch(3, 1, (u, v) => [nx + (u * 2 - 1) * (w + 0.06), 0.92 + v * 0.1, 5.62 + 0.24 * Math.abs(u * 2 - 1)], AFT, MAT.METAL, N2, 9, N2);
      canopy([]);
      break;
    }
    case 4:
      fuselage((x, z, r, up) => up ? spine(x, z, r, 0.3, -3.2, 7.2) + smooth(1, 4, z) * bell(x, nx, 0.36) * r * 0.06 : 0);
      intake([[-4.7, 0, -0.92, 0.84, 0.33, 0.3], [-2.6, 0, -0.93, 0.87, 0.4, 0.34], [0, 0, -0.74, 0.84, 0.42, 0.5], [2.2, 0, -0.56, 0.7, 0.34, 0.6]], 0, -0.55, -1);
      blade(0, -1.2, -4.55, 0.55, 1.6, 0.05, 0, -1);
      round(6.85, 7.35, 0.45, 0.36);
      canopy([0.3]);
      pod([[2.7, 5.76, 0.01, 0.02, 0.02, 1], [3.3, 5.76, 0.01, 0.11, 0.11, 1], [5.2, 5.76, 0.01, 0.12, 0.12, 1], [6, 5.76, 0.01, 0.03, 0.03, 1]], 7, 10, MAT.SKIN, PART.WING_L, PART.WING_R);
      blade(0.62, 0.66, -4.1, 0.1, 0.7, 0.03, 0.2, PART.BODY);
      pod([[-7.2, -0.3, 0.33, 0.02, 0.02, 1], [-7, -0.3, 0.38, 0.1, 0.1, 1], [-6.6, -0.32, 0.42, 0.11, 0.1, 1]], 4, 10, MAT.GLASS, -1);
      break;
    default:
      fuselage((x, z, r, up) => up ? spine(x, z, r, 0.1, -3.4, 6) + smooth(1, 4, z) * bell(x, nx, 0.5) * r * 0.06 : -smooth(-2, 0, z) * (1 - smooth(3.5, 6, z)) * bell(x, 0.9, 0.6) * r * 0.06);
      strake(-5.4, -1.7, (u) => 1.1 + 1.06 * smooth(0, 1, u) * (0.4 + 0.6 * u), 0.05, 0.2);
      intake([[-4.7, 1.62, -0.1, 0.48, 0.68, 0.26], [-3, 1.62, -0.12, 0.54, 0.7, 0.3], [-0.6, 1.58, -0.1, 0.54, 0.66, 0.38]], 0.35, -0.3);
      round(6.85, 7.35, 0.6, 0.48, 0.12);
      canopy([0.34]);
      pod([[4.2, 1.72, 0.02, 0.2, 0.32, 0.5], [6.4, 1.6, 0.03, 0.2, 0.28, 0.5], [8.3, 1.5, 0.04, 0.05, 0.05, 0.7]], 8, 12);
      pod([[-7.2, 0.5, -0.5, 0.05, 0.05, 1], [-6.5, 0.52, -0.6, 0.17, 0.16, 1], [-4.6, 0.54, -0.78, 0.2, 0.18, 1], [-3.2, 0.54, -0.92, 0.05, 0.05, 1]], 9, 14, MAT.SKIN, -1);
      pod([[-7.75, 0.5, -0.5, 0.045, 0.045, 1], [-7, 0.5, -0.52, 0.05, 0.05, 1]], 2, 8, MAT.METAL, -1);
      pod([[-7.5, 0, -0.5, 0.05, 0.03, 0.5], [-7.1, 0, -0.62, 0.22, 0.14, 0.45], [-6.4, 0, -0.78, 0.24, 0.12, 0.45], [-6, 0, -0.84, 0.05, 0.03, 0.5]], 7, 12, MAT.GLASS, -1);
      for (const x of [3.1, 4.4]) blade(x, -0.04, x * 0.62 - 1.1, x < 4 ? -0.56 : -0.5, 1.9, 0.05, 0.12, PART.BODY);
  }
  surface(g.wing, PART.WING_R, PART.WING_L, 12, 9, PART.FLAP_R, PART.FLAP_L);
  surface(g.stab, PART.STAB_R, PART.STAB_L, 9, 7);
  if (g.fin) fins(g.fin);
  if (!lod) {
    pod([[Z0 - 0.42, 0, (T[0][2] + T[0][3]) / 2, 8e-3, 8e-3, 1], [Z0 + 0.25, 0, (T[0][2] + T[0][3]) / 2, 0.02, 0.02, 1]], 1, 6, MAT.METAL, -1);
    jet.rails.forEach((r, i) => missile(B, r, PART.MSL + i, 0.8));
  }
  return B.done();
}
function missile(B, c, part, k) {
  const L = 3.1 * k, R = 0.085 * k, rad = (p) => [p[0] - c[0], p[1] - c[1], 0];
  B.patch(8, 10, (u, v) => {
    const a = v * Math.PI * 2, r = u < 0.18 ? R * Math.sqrt(Math.max(0, 1 - (1 - u / 0.18) ** 2)) : R;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] - L / 2 + u * L];
  }, rad, MAT.WHITE, part, 9);
  for (const z of [-0.62, 1.2]) for (let f = 0; f < 4; f++) {
    const a = Math.PI / 4 + f * Math.PI / 2, x = Math.cos(a), y = Math.sin(a), s = z > 0 ? 0.3 : 0.2;
    for (const sd of [1, -1]) B.patch(1, 1, (u, v) => {
      const r = R + v * s * k;
      return [c[0] + x * r - y * sd * 8e-3, c[1] + y * r + x * sd * 8e-3, c[2] + (z + (v * 0.22 + u * (0.34 - v * 0.2))) * k];
    }, () => [-y * sd, x * sd, 0], MAT.METAL, part, 9);
  }
}
function buildMissile() {
  const B = new Builder();
  missile(B, [0, 0, 0], 0, 1);
  return B.done();
}
var PART, PARTS, MAT, GEO, PX, atlasX, PIVOT_X, PIVOT_Z, onFoil, onFin, HINGE, UP, DN2, AFT, FWD, Builder;
var init_jetMesh = __esm({
  "../../../home/user/sandbox/src/game/jetMesh.ts"() {
    "use strict";
    init_define_import_meta_env();
    init_hangar();
    init_math();
    PART = { BODY: 0, STAB_L: 1, STAB_R: 2, FLAP_L: 3, FLAP_R: 4, RUD_L: 5, RUD_R: 6, NOZZLE: 7, WING_L: 8, WING_R: 9, FIN_L: 10, FIN_R: 11, CANOPY: 12, MSL: 13 };
    PARTS = 21;
    MAT = { SKIN: 0, RADOME: 1, GLASS: 2, METAL: 3, INTAKE: 4, GLOW: 5, WHITE: 6 };
    GEO = [
      {
        // F-22X: chined nose, trapezoidal wing, canted tails
        body: [[-9.4, 0.015, -0.06, -0.09, -0.075, 1.2, 1.1], [-8.8, 0.27, 0.1, -0.25, -0.08, 1.18, 1.1], [-7.6, 0.64, 0.38, -0.47, -0.07, 1.12, 1.05], [-6.2, 0.95, 0.63, -0.63, -0.04, 1.02, 0.95], [-4.8, 1.14, 0.82, -0.73, 0, 0.92, 0.85], [-3.4, 1.62, 0.93, -0.78, 0.04, 0.74, 0.7], [-1.8, 2.05, 0.98, -0.82, 0.06, 0.62, 0.62], [0.6, 2.2, 0.95, -0.82, 0.06, 0.57, 0.58], [3, 2.15, 0.85, -0.76, 0.06, 0.57, 0.6], [5.4, 1.95, 0.7, -0.64, 0.05, 0.57, 0.62], [7, 1.75, 0.54, -0.48, 0.04, 0.58, 0.66], [7.6, 1.62, 0.45, -0.4, 0.03, 0.6, 0.7]],
        wing: { r: [1.7, -1.95, 5.4, 0.07], t: [6.75, 2.62, 3.86, -0.03], k: 0.03, c: 0.79, f: [0.08, 0.93] },
        stab: { r: [1.45, 5.35, 8.5, 0.06], t: [4.5, 7.75, 9.1, 0], k: 0.022, c: 1, f: null },
        fin: { x: 1.66, y: 0.48, cant: 0.49, h: 2.65, r: [3.1, 7], t: [5, 6.95], k: 0.036, c: 0.72, f: [0.04, 0.88], z: 2.8 },
        glass: [-7, 3.9, 0.56, 0.62],
        radome: -7.75
      },
      {
        // SU-57X: wide blended lifting body, LEVCONs, separated nacelles, stinger
        body: [[-9.9, 0.015, -0.1, -0.13, -0.115, 0.95, 1.05], [-9.2, 0.23, 0.07, -0.3, -0.11, 0.95, 1.08], [-7.9, 0.54, 0.38, -0.5, -0.1, 0.93, 1.05], [-6.3, 0.82, 0.66, -0.64, -0.07, 0.9, 1], [-4.7, 1.04, 0.84, -0.66, -0.02, 0.9, 0.98], [-3, 1.72, 0.86, -0.48, 0.06, 1.05, 1], [-1.2, 2.5, 0.8, -0.4, 0.1, 1, 0.95], [1.2, 2.75, 0.72, -0.34, 0.1, 0.92, 0.9], [3.6, 2.7, 0.62, -0.3, 0.1, 0.85, 0.9], [5.8, 2.45, 0.5, -0.24, 0.09, 0.8, 0.9], [7.2, 1.9, 0.36, -0.14, 0.08, 0.85, 0.9], [8.1, 0.5, 0.2, -0.02, 0.07, 0.95, 0.95], [9.1, 0.08, 0.12, 0.04, 0.08, 1, 1]],
        wing: { r: [2.3, -2, 5.35, 0.1], t: [6.9, 3.2, 4.6, 0], k: 0.03, c: 0.79, f: [0.1, 0.92] },
        stab: { r: [2.15, 5.7, 8.5, 0.08], t: [4.9, 7.85, 9.1, 0.02], k: 0.022, c: 1, f: null },
        fin: { x: 2.2, y: 0.34, cant: 0.45, h: 2.4, r: [4.1, 7.2], t: [5.9, 7.35], k: 0.04, c: 0.7, f: [0.05, 0.9], z: 3.2 },
        glass: [-7.35, 4.1, 0.54, 0.64],
        radome: -8.3
      },
      {
        // F-14X: slim two-seat pod, deck between box nacelles, swing wings
        body: [[-9.7, 0.015, -0.08, -0.11, -0.095, 1, 1.05], [-8.9, 0.3, 0.14, -0.34, -0.1, 1, 1.03], [-7.6, 0.6, 0.44, -0.58, -0.1, 0.98, 1], [-6, 0.78, 0.68, -0.7, -0.08, 0.95, 1], [-4.2, 0.86, 0.84, -0.72, -0.04, 0.9, 0.98], [-2.2, 0.92, 0.86, -0.6, 0, 0.85, 0.95], [0, 1.02, 0.74, -0.38, 0.04, 0.85, 0.95], [2.4, 1.1, 0.58, -0.22, 0.06, 0.8, 0.95], [5, 1.1, 0.42, -0.14, 0.06, 0.8, 0.95], [7.2, 0.95, 0.28, -0.05, 0.07, 0.8, 0.95], [8.6, 0.6, 0.14, 0.02, 0.07, 0.9, 1]],
        wing: { r: [2.35, -0.75, 2.6, 0.08], t: [8.9, 1.75, 2.9, 0.04], k: 0.034, c: 0.78, f: [0.14, 0.94] },
        stab: { r: [2.1, 6, 8.8, 0.04], t: [4.9, 8.1, 9.15, 0], k: 0.024, c: 1, f: null },
        glove: { r: [0.8, -5, 5.2, 0.12], t: [2.95, -1.3, 3.3, 0.09], k: 0.04, c: 1, f: null },
        fin: { x: 1.95, y: 0.2, cant: 0.09, h: 2.75, r: [4.3, 7.5], t: [6.3, 7.6], k: 0.036, c: 0.72, f: [0.06, 0.9], z: 3.6 },
        glass: [-7.6, 4.9, 0.5, 0.6],
        radome: -8.45
      },
      {
        // YF-23X: long chined nose, diamond wing, V-tail, dorsal troughs
        body: [[-10, 0.015, -0.02, -0.05, -0.035, 1.4, 1.2], [-9.2, 0.33, 0.13, -0.2, -0.03, 1.38, 1.18], [-7.8, 0.74, 0.42, -0.42, -0.02, 1.3, 1.1], [-6, 1.02, 0.76, -0.58, 0, 1.15, 1.02], [-4.2, 1.22, 0.88, -0.62, 0.02, 1.08, 1], [-2.2, 1.62, 0.82, -0.6, 0.04, 1.1, 1], [0, 2.1, 0.74, -0.6, 0.05, 1, 0.92], [2.4, 2.3, 0.66, -0.56, 0.06, 0.95, 0.88], [4.8, 2.3, 0.54, -0.46, 0.06, 0.9, 0.86], [6.8, 2.2, 0.36, -0.28, 0.05, 0.86, 0.86], [8.3, 1.75, 0.12, -0.08, 0.03, 0.86, 0.9]],
        wing: { r: [1.9, -2.3, 6.5, 0.06], t: [6.6, 1.75, 2.65, 0], k: 0.028, c: 0.82, f: [0.1, 0.9] },
        stab: { r: [1.95, 5.1, 8.35, 0.2], t: [4.35, 7.3, 8.25, 2.1], k: 0.034, c: 1, f: null },
        fin: null,
        glass: [-7.75, 4, 0.56, 0.6],
        radome: -8.1
      },
      {
        // EF-20X: close-coupled canards, cropped delta, one tall fin
        body: [[-8.6, 0.015, 0, -0.03, -0.015, 1, 1.05], [-7.9, 0.25, 0.17, -0.24, -0.02, 1, 1.04], [-6.6, 0.52, 0.44, -0.46, -0.02, 0.98, 1.02], [-5.2, 0.7, 0.68, -0.6, 0, 0.95, 1], [-3.8, 0.8, 0.84, -0.7, 0, 0.9, 0.96], [-2, 0.92, 0.9, -0.84, 0, 0.82, 0.9], [0, 1.04, 0.9, -0.88, 0, 0.74, 0.85], [2.4, 1.1, 0.82, -0.82, 0, 0.7, 0.82], [4.8, 1.06, 0.7, -0.7, 0, 0.68, 0.8], [6.6, 0.94, 0.56, -0.56, 0, 0.68, 0.8], [7.2, 0.86, 0.48, -0.48, 0, 0.7, 0.82]],
        wing: { r: [0.9, -2.9, 5.85, 0], t: [5.75, 3.7, 5.3, 0], k: 0.026, c: 0.84, f: [0.06, 0.94] },
        stab: { r: [0.6, -6.3, -4.95, 0.3], t: [2.3, -5.1, -4.6, 0.22], k: 0.03, c: 1, f: null },
        canard: true,
        fin: { x: 0, y: 0.7, cant: 0, h: 2.95, r: [1.9, 6.4], t: [5, 6.75], k: 0.034, c: 0.72, f: [0.08, 0.86], z: 1.85, single: true },
        glass: [-6.55, 3.7, 0.48, 0.62],
        radome: -7.3
      },
      {
        // FA-35X: deep twin-intake body, thick wing, pylons, cannon fairing
        body: [[-8.9, 0.02, -0.04, -0.1, -0.07, 1.1, 1.05], [-8.2, 0.37, 0.17, -0.33, -0.08, 1.1, 1.06], [-7, 0.76, 0.48, -0.62, -0.08, 1.05, 1.02], [-5.6, 1.04, 0.82, -0.86, -0.06, 0.95, 0.94], [-4.2, 1.32, 1.02, -1, -0.02, 0.8, 0.84], [-2.6, 1.88, 1.08, -1.08, 0.02, 0.64, 0.7], [-0.6, 2.2, 1.06, -1.12, 0.04, 0.56, 0.62], [1.8, 2.25, 1, -1.08, 0.04, 0.54, 0.6], [4, 2.1, 0.88, -0.96, 0.04, 0.56, 0.62], [6, 1.8, 0.7, -0.74, 0.03, 0.58, 0.66], [7.2, 1.5, 0.54, -0.52, 0.02, 0.62, 0.7]],
        wing: { r: [1.8, -1.75, 4.35, 0.06], t: [6.2, 1.65, 3.4, 0], k: 0.044, c: 0.78, f: [0.08, 0.93] },
        stab: { r: [1.4, 4.9, 8, 0.04], t: [4.1, 6.9, 8.45, 0], k: 0.03, c: 1, f: null },
        fin: { x: 1.6, y: 0.55, cant: 0.42, h: 2.4, r: [2.9, 6.3], t: [4.9, 6.5], k: 0.042, c: 0.72, f: [0.05, 0.88], z: 2.6 },
        glass: [-6.55, 3.7, 0.58, 0.66],
        radome: -7.1
      }
    ];
    PX = 36.571 / 1024;
    atlasX = (type, x) => type === 2 && x > 2.5 ? 2.5 + (x - 2.5) * 0.7 : x;
    PIVOT_X = 2.75;
    PIVOT_Z = 0.95;
    onFoil = (w, s, c) => {
      const le = w.r[1] + (w.t[1] - w.r[1]) * s, te = w.r[2] + (w.t[2] - w.r[2]) * s;
      return [w.r[0] + (w.t[0] - w.r[0]) * s, w.r[3] + (w.t[3] - w.r[3]) * s, le + (te - le) * c];
    };
    onFin = (f, s, c) => {
      const le = f.r[0] + (f.t[0] - f.r[0]) * s, te = f.r[1] + (f.t[1] - f.r[1]) * s;
      return [f.x + f.h * s * Math.sin(f.cant), f.y + f.h * s * Math.cos(f.cant), le + (te - le) * c];
    };
    HINGE = GEO.map((g, type) => {
      const h = {}, w = g.wing, f = w.f, a = onFoil(w, f[0], w.c), b2 = onFoil(w, f[1], w.c), d = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], s = onFoil(g.stab, 0, 0.5), t = onFoil(g.stab, 1, 0.5);
      h[PART.FLAP_R] = [...a, ...d];
      h[PART.FLAP_L] = [-a[0], a[1], a[2], d[0], -d[1], -d[2]];
      h[PART.STAB_R] = [...s, t[0] - s[0], t[1] - s[1], 0];
      h[PART.STAB_L] = [-s[0], s[1], s[2], t[0] - s[0], s[1] - t[1], 0];
      if (g.fin) {
        const p = onFin(g.fin, g.fin.f[0], g.fin.c), q = onFin(g.fin, g.fin.f[1], g.fin.c), e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        h[PART.RUD_R] = [...p, ...e];
        h[PART.RUD_L] = [-p[0], p[1], p[2], -e[0], e[1], e[2]];
      }
      if (type === 2) {
        h[PART.WING_R] = [PIVOT_X, 0, PIVOT_Z, 0, 1, 0];
        h[PART.WING_L] = [-PIVOT_X, 0, PIVOT_Z, 0, 1, 0];
      }
      if (type < 2) h[PART.NOZZLE] = [0, JETS[type].noz[1], 7, 1, 0, 0];
      return h;
    });
    UP = () => [0, 1, 0];
    DN2 = () => [0, -1, 0];
    AFT = () => [0, 0, 1];
    FWD = () => [0, 0, -1];
    Builder = class {
      p = [];
      n = [];
      u = [];
      t = [];
      tris = [];
      constructor() {
        for (let i = 0; i < PARTS; i++) this.tris.push([]);
      }
      /** Adds a parametric patch with smooth normals. hint = outward direction; mirror = part of the reflected copy, or -1 for none. */
      patch(nu, nv, f, hint, mat, part, uv, mirror = -1, wt) {
        const P2 = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P2.push(f(i / nu, j / nv));
        const N2 = P2.map(() => [0, 0, 0]), T = [];
        let s = 0;
        const face = (a, b2, c) => {
          const A = P2[a], B = P2[b2], C = P2[c], x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = C[0] - A[0], y2 = C[1] - A[1], z2 = C[2] - A[2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
          if (nx * nx + ny * ny + nz * nz < 1e-14) return;
          const h = hint(A);
          s += nx * h[0] + ny * h[1] + nz * h[2];
          for (const k of [a, b2, c]) {
            N2[k][0] += nx;
            N2[k][1] += ny;
            N2[k][2] += nz;
          }
          T.push(a, b2, c);
        };
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const a = j * (nu + 1) + i, b2 = a + 1, c = a + nu + 1, d = c + 1;
          face(a, b2, c);
          face(b2, d, c);
        }
        const sg = s < 0 ? -1 : 1;
        for (const m of mirror >= 0 ? [1, -1] : [1]) {
          const o = this.p.length / 3, pt = m < 0 ? mirror : part;
          for (let k = 0; k < P2.length; k++) {
            const q = P2[k], n = N2[k], l = sg / (Math.hypot(n[0], n[1], n[2]) || 1);
            this.p.push(q[0] * m, q[1], q[2]);
            this.n.push(n[0] * l * m, n[1] * l, n[2] * l);
            const [U, V] = uv === 9 ? [0.9, 0.86] : uv(q, m);
            this.u.push(U, V);
            this.t.push(mat, pt, wt ? wt(k % (nu + 1) / nu) : 0);
          }
          const L = this.tris[pt];
          for (let k = 0; k < T.length; k += 3) if (sg * m > 0) L.push(o + T[k], o + T[k + 1], o + T[k + 2]);
          else L.push(o + T[k], o + T[k + 2], o + T[k + 1]);
        }
      }
      done() {
        const range = new Int32Array(PARTS * 2), idx2 = [];
        for (let i = 0; i < PARTS; i++) {
          range[i * 2] = idx2.length;
          range[i * 2 + 1] = this.tris[i].length;
          for (const k of this.tris[i]) idx2.push(k);
        }
        return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), uv: new Float32Array(this.u), tag: new Float32Array(this.t), idx: new Uint16Array(idx2), nv: this.p.length / 3, range };
      }
    };
  }
});

// ../../../home/user/sandbox/src/game/livery.ts
var livery_exports = {};
__export(livery_exports, {
  paintKey: () => paintKey,
  paintLivery: () => paintLivery
});
function noise() {
  if (field) return field;
  const f = new Float32Array(65536), r = mulberry(77);
  for (const [n, a] of [[8, 0.5], [16, 0.3], [32, 0.2]]) {
    const g = Float32Array.from({ length: n * n }, r), k = n / 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = x * k, v = y * k, i = u | 0, j = v | 0, e = u - i, h = v - j, p = e * e * (3 - 2 * e), q = h * h * (3 - 2 * h), A = g[j * n + i], B = g[j * n + (i + 1) % n], C = g[(j + 1) % n * n + i], D = g[(j + 1) % n * n + (i + 1) % n];
      f[y * 256 + x] += a * (A + (B - A) * p + (C + (D - C) * p - A - (B - A) * p) * q);
    }
  }
  return field = f;
}
function paintLivery(kit2, A = 1024) {
  const L = LIVERIES[kit2.livery], G = GEO[kit2.jet], J2 = JETS[kit2.jet], type = kit2.jet, d = new Uint8ClampedArray(A * A * 4), k = A / 1024, sc = S * k, H2 = A / 2, rows2 = Math.floor(706 * k), nf = noise(), C = L.c.map(rgb), belly = rgb(L.belly), nose = rgb(L.nose), rnd = mulberry(100 + kit2.livery * 7 + type), W2 = G.wing, st = G.stab;
  const wide = atlasX(type, W2.t[0]);
  const poly = (p, c, a, q = 1, x0 = 0, x1 = A, y02 = 0, y1 = A) => {
    let l = 1e9, r = -1e9, t = 1e9, b2 = -1e9, ar = 0;
    const n = p.length;
    for (let i = 0; i < n; i += 2) {
      l = Math.min(l, p[i]);
      r = Math.max(r, p[i]);
      t = Math.min(t, p[i + 1]);
      b2 = Math.max(b2, p[i + 1]);
      const j = (i + 2) % n;
      ar += p[i] * p[j + 1] - p[j] * p[i + 1];
    }
    const E = [], sg = ar < 0 ? -1 : 1;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], m = sg / (Math.hypot(dx, dy) || 1);
      E.push(-dy * m, dx * m, (dy * p[i] - dx * p[i + 1]) * m);
    }
    for (let y = Math.max(y02, Math.floor(t)); y <= Math.min(y1 - 1, Math.ceil(b2)); y++) for (let x = Math.max(x0, Math.floor(l)); x <= Math.min(x1 - 1, Math.ceil(r)); x++) {
      let m = 1;
      for (let i = 0; i < E.length; i += 3) {
        const v = E[i] * (x + 0.5) + E[i + 1] * (y + 0.5) + E[i + 2] + 0.5;
        if (v < m) {
          m = v;
          if (m <= 0) break;
        }
      }
      if (m <= 0) continue;
      m *= q;
      const o = (y * A + x) * 4;
      if (c) for (let i = 0; i < 3; i++) d[o + i] += (c[i] - d[o + i]) * m;
      if (a >= 0) d[o + 3] += (a - d[o + 3]) * m;
    }
  };
  const line = (ax, ay, bx, by, w, q, gl = -1, lift = 0) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, h = w / 2 + 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - h)); y <= Math.min(A - 1, Math.ceil(Math.max(ay, by) + h)); y++) {
      let l = Math.min(ax, bx) - h, r = Math.max(ax, bx) + h;
      if (Math.abs(dy) > 1e-6) {
        const s = dx / dy, e = h * Math.sqrt(1 + s * s) + Math.abs(s), c = ax + (y + 0.5 - ay) * s;
        l = Math.max(l, c - e);
        r = Math.min(r, c + e);
      }
      for (let x = Math.max(0, Math.floor(l)); x <= Math.min(A - 1, Math.ceil(r)); x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, t = clamp((px * dx + py * dy) / l2, 0, 1), m = clamp(w / 2 + 0.5 - Math.hypot(px - dx * t, py - dy * t), 0, 1);
        if (m <= 0) continue;
        const o = (y * A + x) * 4, v = 1 - q * m;
        for (let i = 0; i < 3; i++) d[o + i] = d[o + i] * v + lift * m;
        if (gl >= 0) d[o + 3] += (gl - d[o + 3]) * m;
      }
    }
  };
  const X = (x, half = 0) => half * H2 + (Math.sign(x) * atlasX(type, Math.abs(x)) + 7) * sc, Z = (z) => (z + 10) * sc;
  const pw = J2.noz[0], fr = L.panel, soft = L.mode === "soft", ga = 128 + L.gloss * 127;
  const inFoil = (w, xw, ax, z) => {
    const s = (ax - atlasX(type, w.r[0])) / (xw - atlasX(type, w.r[0]));
    if (s < 0 || s > 1.02) return -1;
    const le = w.r[1] + (w.t[1] - w.r[1]) * s, te = w.r[2] + (w.t[2] - w.r[2]) * s, c = (z - le) / (te - le);
    return c < -0.03 || c > 1.03 ? -1 : s * 0.98 + (Math.floor(clamp(c, 0, 0.999) * 100) + 1) * 2;
  };
  for (let y = 0; y < rows2; y++) for (let x = 0, o = y * A * 4; x < A; x++, o += 4) {
    const under = x >= H2, px = ((under ? x - H2 : x) + 0.5) / sc - 7, z = (y + 0.5) / sc - 10, ax = Math.abs(px), wf = inFoil(W2, wide, ax, z);
    let r, g, b2, gl = ga, tone = 1;
    if (under) {
      r = belly[0];
      g = belly[1];
      b2 = belly[2];
    } else {
      let c = C[0];
      const n = at(nf, px * 9 + 40, z * 9 + 90), m = at(nf, px * 11 + 160, z * 7 + 20);
      r = c[0];
      g = c[1];
      b2 = c[2];
      if (soft) {
        const t = smooth(0.47, 0.5, n), e = smooth(0.6, 0.625, m);
        c = C[1];
        r += (c[0] - r) * t;
        g += (c[1] - g) * t;
        b2 += (c[2] - b2) * t;
        c = e > 0.5 ? C[2] : C[3];
        const u = Math.max(e, smooth(0.36, 0.335, m));
        r += (c[0] - r) * u;
        g += (c[1] - g) * u;
        b2 += (c[2] - b2) * u;
      } else if (L.mode === "flanker") {
        const t = smooth(0.5, 0.535, at(nf, px * 5.2 + 30, z * 5.2 + 60)), e = smooth(0.585, 0.62, m);
        c = C[1];
        r += (c[0] - r) * t;
        g += (c[1] - g) * t;
        b2 += (c[2] - b2) * t;
        c = C[2];
        r += (c[0] - r) * e;
        g += (c[1] - g) * e;
        b2 += (c[2] - b2) * e;
      } else if (L.mode === "weave") {
        const u = Math.floor(px / 0.12), v = Math.floor(z / 0.12), up = (u + v & 3) < 2;
        tone *= up ? 1.2 : 0.84;
        gl += up ? 14 : -26;
      }
    }
    const cell = wf >= 0 ? hash(Math.floor(wf % 2 / 0.98 * 6) + 31, Math.floor((Math.floor(wf / 2) - 1) / 21) + (px < 0 ? 50 : 0)) : hash(Math.floor(z * 0.85 + 40), Math.floor(ax * 1.25) + (px < 0 ? 70 : 0) + (under ? 9 : 0));
    tone *= 1 + (cell - 0.5) * 0.11 * fr;
    gl += (cell - 0.5) * 46;
    if (L.mode === "weave" && cell > 0.8 && !under) {
      const c = cell > 0.92 ? C[3] : C[1];
      r = c[0];
      g = c[1];
      b2 = c[2];
      tone = 0.96 + 0.09 * hash(x, 5);
      gl = 236;
    }
    if (wf >= 0) {
      const c = (Math.floor(wf / 2) - 1) / 100;
      if (c < 0.05) {
        tone *= 0.8;
        gl -= 30;
      }
    }
    const n2 = at(nf, px * 46 + 11, z * 3.1 + 130), n3 = at(nf, px * 31 + 70, z * 31 + 15), gr = hash(x, y) - 0.5;
    tone *= 1 + (n2 - 0.5) * 0.2 * fr + (n3 - 0.5) * 0.1 + gr * 0.045;
    gl += (n2 - 0.5) * 60 + gr * 14;
    const soot = smooth(J2.noz[2] - 3.1, J2.noz[2] - 0.2, z) * Math.exp(-(((ax - pw) / 0.75) ** 2)) * (0.62 + n3 * 0.4);
    tone *= 1 - soot * 0.62;
    gl -= soot * 70;
    if (z < G.radome) {
      r = nose[0];
      g = nose[1];
      b2 = nose[2];
      tone = 1 + (n3 - 0.5) * 0.08;
      gl = 128 + 40;
    }
    d[o] = r * tone;
    d[o + 1] = g * tone;
    d[o + 2] = b2 * tone;
    d[o + 3] = clamp(gl, 134, 255);
  }
  if (L.mode === "splinter") for (let i = 0; i < 46; i++) {
    const x = rnd() * 14 - 7, z = rnd() * 19 - 9.6, a = rnd() * 6.283, w = 0.7 + rnd() * 1.7, l = 1.4 + rnd() * 3, c = Math.cos(a), s = Math.sin(a), p = [];
    for (const [u, v] of [[-w, -l * 0.6], [w * (0.2 + rnd() * 0.8), -l * (0.5 + rnd() * 0.5)], [w, l * rnd() * 0.6], [-w * rnd(), l]]) p.push((x + u * c - v * s + 7) * sc, (z + u * s + v * c + 10) * sc);
    poly(p, C[1 + i % 3], -1, 0.94, 0, H2, Math.ceil((G.radome + 10) * sc), rows2);
  }
  if (L.mode === "ace") for (const m of [-1, 1]) {
    const w = (s, c2) => {
      const p = onFoil(W2, s, c2);
      return [X(p[0] * m), Z(p[2])];
    }, c = C[1], e = C[3];
    poly([...w(0.4, -0.05), ...w(1.06, -0.1), ...w(1.06, 1.1), ...w(0.58, 1.05)], c, -1, 0.95);
    poly([...w(0.3, -0.05), ...w(0.345, -0.05), ...w(0.525, 1.05), ...w(0.48, 1.05)], e, -1, 0.95);
    poly([X(0), Z(-3.2), X(0.3 * m), Z(-3.2), X(0.52 * m), Z(1), X(0.3 * m), Z(7.6), X(0), Z(7.6)], c, -1, 0.95);
    poly([X(0), Z(G.radome + 0.1), X(1.4 * m), Z(G.radome + 0.1), X(1.6 * m), Z(G.radome + 0.55), X(0), Z(G.radome + 0.55)], c, -1, 0.95);
    const t = (s, q) => {
      const p = onFoil(st, s, q);
      return [X(p[0] * m), Z(p[2])];
    };
    poly([...t(0.5, -0.05), ...t(1.05, -0.05), ...t(1.05, 1.05), ...t(0.5, 1.05)], c, -1, 0.95);
  }
  for (const hf of [0, 1]) for (const m of [-1, 1]) {
    const w = (f, s, c) => {
      const p = onFoil(f, s, c);
      return [X(p[0] * m, hf), Z(p[2])];
    }, clip = [hf * H2, hf * H2 + H2];
    poly([...w(W2, 0.945, -0.2), ...w(W2, 1.08, -0.3), ...w(W2, 1.08, 1.3), ...w(W2, 0.945, 1.2)], null, 0, 1, clip[0], clip[1]);
    if (!hf) {
      poly([...w(W2, 0.86, -0.02), ...w(W2, 0.9, -0.02), ...w(W2, 0.9, W2.c - 0.03), ...w(W2, 0.86, W2.c - 0.03)], null, 0, 1, clip[0], clip[1]);
      const zi = -4.05;
      poly([X(1.02 * m), Z(zi), X(1.5 * m), Z(zi + 0.62), X(1.5 * m), Z(zi + 0.9), X(1.02 * m), Z(zi + 0.28)], null, 0);
      poly([X(1.02 * m), Z(zi + 0.55), X(1.5 * m), Z(zi + 1.17), X(1.5 * m), Z(zi + 1.3), X(1.02 * m), Z(zi + 0.68)], null, 0);
    }
    if (type === 3) poly([...w(st, 0.8, -0.1), ...w(st, 1.1, -0.2), ...w(st, 1.1, 1.2), ...w(st, 0.8, 1.1)], null, 0, 1, clip[0], clip[1]);
  }
  const joint = 0.5 * fr, big = k > 0.9, seam = (ax, ay, bx, by, q = 1, w = 1.25) => {
    line(ax + 1, ay + 1, bx + 1, by + 1, w * k + 0.2, 0, -1, 9 * q);
    line(ax, ay, bx, by, w * k + 0.35, joint * q, 128);
  };
  for (const hf of [0, 1]) {
    for (let z = G.radome; z < 6.8; z += 1.18 + 0.25 * hash(Math.round(z * 10), type)) {
      const w = z < -5 ? 0.95 : 1.9, v = z < G.radome + 0.1 ? 0 : 0.16;
      line(X(-w, hf), Z(z), X(-0.4, hf), Z(z + v), 1.5 * k, joint, 128);
      line(X(-0.4, hf), Z(z + v), X(0.4, hf), Z(z + v), 1.5 * k, joint, 128);
      line(X(0.4, hf), Z(z + v), X(w, hf), Z(z), 1.5 * k, joint, 128);
    }
    for (const m of [-1, 1]) {
      const p = (f, s, c) => {
        const q = onFoil(f, s, c);
        return [X(q[0] * m, hf), Z(q[2])];
      }, sg = (f, s0, c0, s1, c1, q = 1) => {
        const a = p(f, s0, c0), b2 = p(f, s1, c1);
        seam(a[0], a[1], b2[0], b2[1], q);
      };
      for (const c of [0.05, 0.19, 0.36, 0.56, W2.c]) sg(W2, 0.02, c, 0.98, c, c === W2.c ? 1.5 : 0.8);
      for (const s of [0.16, 0.32, 0.49, 0.66, 0.84]) sg(W2, s, 0.05, s, W2.c, 0.75);
      for (const s of W2.f) sg(W2, s, W2.c, s, 1, 1.5);
      for (const c of [0.12, 0.62]) sg(st, 0.05, c, 0.97, c, 0.7);
      for (const s of [0.36, 0.7]) sg(st, s, 0.05, s, 0.95, 0.6);
      seam(X(0.62 * m, hf), Z(-4.6), X(0.66 * m, hf), Z(6.4), 0.8);
      seam(X(1.24 * m, hf), Z(-3), X(1.3 * m, hf), Z(6.2), 0.7);
      for (let i = 0; i < 15; i++) {
        const x = 0.35 + rnd() * 4.4, z = rnd() * 9 - 3, w = 0.1 + rnd() * 0.26, h = 0.08 + rnd() * 0.2;
        if (z < (x - 1.6) * 0.95 - 1.2 || z > 4.8) continue;
        const a = X((x - w) * m, hf), b2 = X((x + w) * m, hf), c = Z(z), e = Z(z + h * 2);
        for (const [u, v, s, t] of [[a, c, b2, c], [b2, c, b2, e], [b2, e, a, e], [a, e, a, c]]) line(u, v, s, t, 0.9 * k + 0.2, joint * 0.7, 132);
      }
      if (hf) {
        const x0 = X(0.06 * m, 1), x1 = X(0.96 * m, 1);
        for (const z of [-2.2, 2.4]) {
          const n = 4;
          for (let i = 0; i < n; i++) {
            const a = x0 + (x1 - x0) * i / n, b2 = x0 + (x1 - x0) * (i + 1) / n, mid = (a + b2) / 2, u = Z(z), v = Z(z + 0.22);
            line(a, u, mid, v, 1.5 * k, joint * 1.3, 128);
            line(mid, v, b2, u, 1.5 * k, joint * 1.3, 128);
          }
        }
        line(x0, Z(-2.2), x0, Z(2.4), 1.5 * k, joint * 1.3, 128);
        line(x1, Z(-2.2), x1, Z(2.4), 1.5 * k, joint * 1.3, 128);
      } else {
        const a = p(W2, 0.05, 0.3), b2 = p(W2, 0.05, 0.62), c = p(W2, 0.2, 0.36), e = p(W2, 0.2, 0.6);
        for (const [u, v] of [[a, b2], [b2, e], [e, c], [c, a]]) line(u[0], u[1], v[0], v[1], 1.3 * k, 0.4, 130);
        const q = p(W2, 0.56, 0.42), R = 13 * k;
        for (let i = 0; i < 5; i++) {
          const t = i / 5 * 6.283 - 1.571;
          line(q[0], q[1], q[0] + Math.cos(t) * R, q[1] + Math.sin(t) * R, 4.4 * k, 0.42, 132);
        }
        for (const s of [-1, 1]) poly([q[0] + s * 13 * k, q[1] - 4 * k, q[0] + s * 26 * k, q[1] - 4 * k, q[0] + s * 26 * k, q[1] + 4 * k, q[0] + s * 13 * k, q[1] + 4 * k], [40, 44, 48], -1, 0.42);
      }
      if (big) for (const c of [0.36, W2.c]) for (let s = 0.04; s < 0.96; s += 0.021) {
        const q = p(W2, s, c + 0.012);
        line(q[0], q[1], q[0] + 0.01, q[1], 1.1, 0.24);
      }
    }
  }
  const F2 = G.fin, fc = L.mode === "ace" ? C[1] : C[0], f2 = L.mode === "ace" ? C[0] : C[1], y0 = Math.floor(720 * k), num = [Math.floor(kit2.tail / 10), kit2.tail % 10], base = 0.995 * A;
  for (let f = 0; f < 4; f++) {
    const x0 = Math.floor(A * (4e-3 + f * 0.185) - 2 * k), x1 = Math.ceil(A * (4e-3 + f * 0.185) + 5 * sc + 3 * k), u0 = A * (4e-3 + f * 0.185), mirror = f === 0 || f === 3, fx = (z) => u0 + (z - (F2?.z ?? 3)) * sc, fy = (h) => base - h * sc * 2.4;
    for (let y = y0; y < A; y++) for (let x = x0; x < x1; x++) {
      const o = (y * A + x) * 4, u = (x - u0) / sc, h = (base - y) / sc / 2.4, n = at(nf, u * 11 + f * 60, h * 11), v = smooth(0.49, 0.52, L.mode === "splinter" || L.mode === "ace" ? (u * 0.55 - h * 0.6 + 0.35) * 0.5 : n), gr = hash(x, y) - 0.5, st2 = at(nf, u * 3 + 9, h * 44), tn = 1 + (st2 - 0.5) * 0.16 * fr + gr * 0.05 - smooth(0.5, 0, h) * 0.12;
      let q = v;
      if (L.mode === "plain" || L.mode === "weave") q = 0;
      const w = L.mode === "weave" ? (Math.floor(u / 0.12) + Math.floor(h / 0.12) & 3) < 2 ? 1.2 : 0.84 : 1;
      for (let i = 0; i < 3; i++) d[o + i] = (fc[i] + (f2[i] - fc[i]) * q) * tn * w;
      d[o + 3] = clamp(ga + (st2 - 0.5) * 60 + (w - 1) * 90, 134, 255);
    }
    if (!F2) continue;
    const e = (s, c) => {
      const le = F2.r[0] + (F2.t[0] - F2.r[0]) * s, te = F2.r[1] + (F2.t[1] - F2.r[1]) * s;
      return [fx(le + (te - le) * c), fy(F2.h * s)];
    }, clip = [x0, x1, y0, A];
    poly([...e(0.8, -0.2), ...e(1.1, -0.2), ...e(1.1, 1.3), ...e(0.8, 1.3)], null, 0, 1, ...clip);
    poly([...e(0.735, -0.1), ...e(0.765, -0.1), ...e(0.765, 1.1), ...e(0.735, 1.1)], null, 0, 1, ...clip);
    const sm = (s0, c0, s1, c1, q) => {
      const a = e(s0, c0), b2 = e(s1, c1);
      line(a[0], a[1], b2[0], b2[1], 1.6 * k, joint * q, 128);
    };
    sm(0.02, F2.c, 0.9, F2.c, 1.6);
    sm(0.02, 0.1, 0.97, 0.1, 1);
    for (const s of [0.24, 0.5]) sm(s, 0.04, s, 0.98, 0.8);
    const lum = fc[0] * 0.3 + fc[1] * 0.6 + fc[2] * 0.1, ink = lum < 92 ? [186, 192, 198] : [30, 33, 37], cx = e(0.4, 0.46), gw = 0.34 * sc, gh = gw * 2.4 * 1.05;
    num.forEach((n, i) => {
      for (const s of DIGIT[n]) for (let q = 0; q + 3 < s.length; q += 2) {
        const lx = (v) => cx[0] + (mirror ? -1 : 1) * ((i - 0.5) * gw * 1.55 + (v / 4 - 0.5) * gw), ly = (v) => cx[1] + (v / 7 - 0.5) * gh, a = lx(s[q]), b2 = ly(s[q + 1]), c = lx(s[q + 2]), g = ly(s[q + 3]), w = 5.4 * k, dx = c - a, dy = g - b2, m = Math.hypot(dx, dy) || 1, nx = -dy / m * w * 0.5, ny = dx / m * w * 0.5, ex = dx / m * w * 0.4, ey = dy / m * w * 0.4;
        poly([a + nx - ex, b2 + ny - ey, c + nx + ex, g + ny + ey, c - nx + ex, g - ny + ey, a - nx - ex, b2 - ny - ey], ink, 150, 0.9, ...clip);
      }
    });
  }
  return d;
}
var S, rgb, field, at, hash, DIGIT, paintKey;
var init_livery = __esm({
  "../../../home/user/sandbox/src/game/livery.ts"() {
    "use strict";
    init_define_import_meta_env();
    init_hangar();
    init_jetMesh();
    init_math();
    S = 36.571;
    rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    field = null;
    at = (f, x, y) => {
      const i = Math.floor(x), j = Math.floor(y), a = x - i, b2 = y - j, u = i & 255, v = i + 1 & 255, p = (j & 255) << 8, q = (j + 1 & 255) << 8, s = f[p | u] + (f[p | v] - f[p | u]) * a;
      return s + (f[q | u] + (f[q | v] - f[q | u]) * a - s) * b2;
    };
    hash = (a, b2) => {
      let h = Math.imul(a * 374761393 + b2 * 668265263, 1274126177);
      h ^= h >>> 13;
      h = Math.imul(h, 1911520717);
      return ((h ^ h >>> 16) >>> 0) / 4294967296;
    };
    DIGIT = [
      [[1, 0, 3, 0, 4, 1, 4, 6, 3, 7, 1, 7, 0, 6, 0, 1, 1, 0]],
      [[0.9, 1.1, 2, 0, 2, 7], [0.8, 7, 3.2, 7]],
      [[0, 1, 1, 0, 3, 0, 4, 1, 4, 2.6, 0, 7, 4, 7]],
      [[0, 1, 1, 0, 3, 0, 4, 1, 4, 2.7, 3.2, 3.5, 1.6, 3.5], [3.2, 3.5, 4, 4.3, 4, 6, 3, 7, 1, 7, 0, 6]],
      [[3, 7, 3, 0, 0, 4.8, 4, 4.8]],
      [[4, 0, 0, 0, 0, 3, 3, 3, 4, 4, 4, 6, 3, 7, 1, 7, 0, 6]],
      [[3.6, 0.4, 3, 0, 1, 0, 0, 1, 0, 6, 1, 7, 3, 7, 4, 6, 4, 4, 3, 3, 0, 3]],
      [[0, 0, 4, 0, 1.6, 7]],
      [[1, 0, 3, 0, 4, 1, 4, 2.6, 3, 3.4, 1, 3.4, 0, 2.6, 0, 1, 1, 0], [1, 3.4, 0, 4.2, 0, 6, 1, 7, 3, 7, 4, 6, 4, 4.2, 3, 3.4]],
      [[4, 4, 1, 4, 0, 3, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6, 3, 7, 1, 7, 0.4, 6.6]]
    ];
    paintKey = (k) => `${k.jet}.${k.livery}.${k.tail}`;
  }
});

// jets.ts
init_define_import_meta_env();

// ../../../home/user/sandbox/src/game/raster.ts
init_define_import_meta_env();

// ../../../home/user/sandbox/src/game/atmosphere.ts
init_define_import_meta_env();
init_math();
var RE = 636e4;
var TOP = 64e3;
var BR = [5802e-9, 13558e-9, 331e-7];
var BO = [65e-8, 1881e-9, 85e-9];
var BMS = 3996e-9;
var BME = 444e-8;
var HR = 8e3;
var HM = 1200;
var TH = 32;
var TM = 160;
var MH = 10;
var MS = 36;
var SA = 33;
var SE = 72;
function skyRow(el) {
  const e = clamp(el / (Math.PI / 2), -1, 1);
  const s = e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
  return (s * 0.5 + 0.5) * (SE - 1);
}
function rowElev(i) {
  const s = i / (SE - 1) * 2 - 1;
  return Math.sign(s) * s * s * (Math.PI / 2);
}
var Atmosphere = class {
  od = new Float32Array(TH * TM * 3);
  ms = new Float32Array(MH * MS * 3);
  t3 = new Float64Array(3);
  constructor() {
    for (let a = 0; a < TH; a++) {
      const h = TOP * (a / (TH - 1)) ** 2, r0 = RE + h;
      for (let b2 = 0; b2 < TM; b2++) {
        const mu = -0.25 + 1.25 * b2 / (TM - 1), B = r0 * mu, C = r0 * r0 - (RE + TOP) ** 2;
        const len = -B + Math.sqrt(Math.max(0, B * B - C));
        let r = 0, m = 0, o2 = 0;
        for (let i = 0; i < 40; i++) {
          const q = (i + 0.5) / 40, t = len * q * q, dt = len * 2 * q / 40;
          const y = Math.max(0, Math.sqrt(r0 * r0 + t * t + 2 * r0 * mu * t) - RE);
          r += Math.exp(-y / HR) * dt;
          m += Math.exp(-y / HM) * dt;
          o2 += Math.max(0, 1 - Math.abs(y - 25e3) / 15e3) * dt;
        }
        const k = (a * TM + b2) * 3;
        this.od[k] = r;
        this.od[k + 1] = m;
        this.od[k + 2] = o2;
      }
    }
    const o = new Float64Array(6), nd2 = 26;
    for (let a = 0; a < MH; a++) for (let b2 = 0; b2 < MS; b2++) {
      const h = 20 + 22e3 * (a / (MH - 1)) ** 2, mu = -0.3 + 1.3 * b2 / (MS - 1);
      const L = [0, 0, 0], F2 = [0, 0, 0];
      for (let k = 0; k < nd2; k++) {
        const y = 1 - 2 * (k + 0.5) / nd2, r = Math.sqrt(1 - y * y), ph = k * 2.399963;
        this.iso(h, r * Math.cos(ph), y, mu, o);
        for (let q = 0; q < 3; q++) {
          L[q] += o[q] / nd2;
          F2[q] += o[q + 3] / nd2;
        }
      }
      for (let q = 0; q < 3; q++) this.ms[(a * MS + b2) * 3 + q] = L[q] / (1 - Math.min(0.92, F2[q]));
    }
  }
  iso(h0, vx, vy, mu, out2) {
    out2.fill(0);
    const r0 = RE + h0, B = r0 * vy, disc = B * B - (r0 * r0 - RE * RE);
    const hit = vy < 0 && disc > 0;
    const len = hit ? -B - Math.sqrt(disc) : -B + Math.sqrt(B * B - (r0 * r0 - (RE + TOP) ** 2));
    const sx = Math.sqrt(Math.max(0, 1 - mu * mu));
    const T = [1, 1, 1], t3 = this.t3;
    for (let i = 0; i < 12; i++) {
      const q = (i + 0.5) / 12, t = len * q * q, dt = len * 2 * q / 12;
      const x = vx * t, y = r0 + vy * t, r = Math.sqrt(x * x + y * y), h = Math.max(0, r - RE);
      const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM);
      this.sunT(h, (x * sx + y * mu) / r, 1, t3);
      for (let k = 0; k < 3; k++) {
        const s = BR[k] * eR + BMS * eM, a = Math.exp(-(BR[k] * eR + BME * eM) * dt), d = T[k] * s * (1 - a) / (BR[k] * eR + BME * eM + 1e-12);
        out2[k] += d * t3[k] / (4 * Math.PI);
        out2[k + 3] += d;
        T[k] *= a;
      }
    }
    if (hit) {
      this.sunT(0, mu, 1, t3);
      for (let k = 0; k < 3; k++) out2[k] += T[k] * 0.14 * Math.max(0, mu) * t3[k] / Math.PI;
    }
  }
  /** Transmittance from altitude h towards a source with cosine zenith mu. */
  sunT(h, mu, mie, out2) {
    const a = Math.sqrt(clamp(h / TOP, 0, 1)) * (TH - 1), b2 = clamp((mu + 0.25) / 1.25, 0, 1) * (TM - 1);
    const ia = Math.min(TH - 2, a | 0), ib = Math.min(TM - 2, b2 | 0), fa = a - ia, fb = b2 - ib, od = this.od;
    const i = (ia * TM + ib) * 3, j = i + TM * 3;
    const w0 = (1 - fa) * (1 - fb), w1 = (1 - fa) * fb, w2 = fa * (1 - fb), w3 = fa * fb;
    const r = od[i] * w0 + od[i + 3] * w1 + od[j] * w2 + od[j + 3] * w3;
    const m = (od[i + 1] * w0 + od[i + 4] * w1 + od[j + 1] * w2 + od[j + 4] * w3) * BME * mie;
    const o = od[i + 2] * w0 + od[i + 5] * w1 + od[j + 2] * w2 + od[j + 5] * w3;
    const hz = -Math.sqrt(Math.max(0, 1 - (RE / (RE + h)) ** 2));
    const vis = smooth(-0.016, 6e-3, mu - hz);
    out2[0] = Math.exp(-(BR[0] * r + m + BO[0] * o)) * vis;
    out2[1] = Math.exp(-(BR[1] * r + m + BO[1] * o)) * vis;
    out2[2] = Math.exp(-(BR[2] * r + m + BO[2] * o)) * vis;
  }
  /**
   * Adds the sky radiance of one source into lut[SE][SA][3]. Radiance is scaled
   * so a sunlit white diffuser facing an unattenuated source equals 1.
   */
  addSky(lut, el, alt, mie, gain, flip, tint) {
    const h0 = clamp(alt, 30, 4e4), r0 = RE + h0, sx = Math.cos(el), sy = Math.sin(el);
    const t3 = this.t3, ms = this.ms, S2 = 15, g = 0.78, g2 = g * g;
    const tr = tint ? tint[0] : 1, tg = tint ? tint[1] : 1, tb = tint ? tint[2] : 1;
    for (let e = 0; e < SE; e++) {
      const ph = rowElev(e), cy = Math.sin(ph), cx = Math.cos(ph);
      const B = r0 * cy, disc = B * B - (r0 * r0 - RE * RE), hit = cy < 0 && disc > 0;
      const len = hit ? -B - Math.sqrt(disc) : -B + Math.sqrt(B * B - (r0 * r0 - (RE + TOP) ** 2));
      for (let a = 0; a < SA; a++) {
        const az0 = (a / (SA - 1)) ** 2 * Math.PI, az = flip ? Math.PI - az0 : az0, vx = cx * Math.cos(az);
        const c = vx * sx + cy * sy;
        const pR = 3 / (16 * Math.PI) * (1 + c * c);
        const pM = 3 / (8 * Math.PI) * ((1 - g2) * (1 + c * c) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * c, 1.5)));
        let T0 = 1, T1 = 1, T2 = 1, L0 = 0, L1 = 0, L2 = 0;
        for (let i = 0; i < S2; i++) {
          const q = (i + 0.5) / S2, t = len * q * q, dt = len * 2 * q / S2;
          const x = vx * t, y = r0 + cy * t, z2 = (cx * cx - vx * vx) * t * t, r = Math.sqrt(x * x + y * y + z2), h = r > RE ? r - RE : 0;
          const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM) * mie, oz = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3);
          const mu = (x * sx + y * sy) / r;
          this.sunT(h, mu, mie, t3);
          const fa = Math.min(MH - 1.001, Math.sqrt(Math.max(0, h - 20) / 22e3) * (MH - 1)), fb = clamp((mu + 0.3) / 1.3 * (MS - 1), 0, MS - 1.001);
          const ia = fa | 0, ib = fb | 0, u = fa - ia, v = fb - ib, k = (ia * MS + ib) * 3, k2 = k + MS * 3;
          const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * (1 - v), w3 = u * v;
          const sm = BMS * eM, em = BME * eM;
          for (let ch = 0; ch < 3; ch++) {
            const m = ms[k + ch] * w0 + ms[k + 3 + ch] * w1 + ms[k2 + ch] * w2 + ms[k2 + 3 + ch] * w3;
            const sr = BR[ch] * eR, ex = sr + em + BO[ch] * oz, A = Math.exp(-ex * dt);
            const src = ((sr * pR + sm * pM) * t3[ch] + (sr + sm) * m) * ((1 - A) / (ex + 1e-12));
            if (ch === 0) {
              L0 += T0 * src;
              T0 *= A;
            } else if (ch === 1) {
              L1 += T1 * src;
              T1 *= A;
            } else {
              L2 += T2 * src;
              T2 *= A;
            }
          }
        }
        if (hit) {
          this.sunT(0, Math.max(sy, 0), mie, t3);
          const k = (0.05 * Math.max(0, sy) + 0.02 * smooth(-0.1, 0.2, sy)) / Math.PI;
          L0 += T0 * k * t3[0];
          L1 += T1 * k * t3[1] * 1.25;
          L2 += T2 * k * t3[2] * 1.5;
        }
        const o = (e * SA + a) * 3, G = gain * Math.PI;
        lut[o] += L0 * G * tr;
        lut[o + 1] += L1 * G * tg;
        lut[o + 2] += L2 * G * tb;
      }
    }
  }
};
function skyAmbient(lut, out2) {
  let r = 0, g = 0, b2 = 0, w = 0;
  for (let e = SE >> 1; e < SE; e++) {
    const p0 = rowElev(e), p1 = rowElev(Math.min(SE - 1, e + 1)), k = Math.sin(p0) * Math.cos(p0) * (p1 - p0);
    for (let a = 0; a < SA; a++) {
      const o = (e * SA + a) * 3, q = k * (a + 0.25);
      r += lut[o] * q;
      g += lut[o + 1] * q;
      b2 += lut[o + 2] * q;
      w += q;
    }
  }
  out2[0] = r / w;
  out2[1] = g / w;
  out2[2] = b2 / w;
}
function skySample(lut, daz, el, out2) {
  let a = Math.abs(daz) % (Math.PI * 2);
  if (a > Math.PI) a = Math.PI * 2 - a;
  a = Math.sqrt(a / Math.PI) * (SA - 1);
  const e = skyRow(el), ia = Math.min(SA - 2, a | 0), ie = Math.min(SE - 2, e | 0), fa = a - ia, fe = e - ie;
  const i = (ie * SA + ia) * 3, j = i + SA * 3;
  for (let k = 0; k < 3; k++) {
    const t = lut[i + k] + (lut[i + 3 + k] - lut[i + k]) * fa, u = lut[j + k] + (lut[j + 3 + k] - lut[j + k]) * fa;
    out2[k] = t + (u - t) * fe;
  }
}

// ../../../home/user/sandbox/src/game/cpuCore.ts
init_define_import_meta_env();

// ../../../home/user/sandbox/src/game/bake.ts
init_define_import_meta_env();
init_config();
init_math();

// ../../../home/user/sandbox/src/game/worldgen.ts
init_define_import_meta_env();

// ../../../home/user/sandbox/src/game/biomes.ts
init_define_import_meta_env();
var NB = 20;
var b = (name, short, climate, cat, sw, at2, TMCGL, isa, hum, dust, water, x = {}) => ({
  name,
  short,
  climate,
  cat,
  sw,
  at: at2,
  T: TMCGL[0],
  M: TMCGL[1],
  C: TMCGL[2],
  G: TMCGL[3],
  L: TMCGL[4],
  isa,
  hum,
  dust,
  water,
  haze: [1, 1, 1],
  mist: 0,
  mistH: 230,
  aurora: 0,
  glow: 0,
  shimmer: 0,
  bounce: 0.4,
  river: 1,
  town: 0.5,
  wall: [168, 150, 138],
  ...x
});
var BIOME = [
  b("Emerald & Autumn Temperate Forest", "Temperate Forest", "Cool, wet", "mountain", ["#1f7a3c", "#e39a2d"], [2, 1], [0.5, 0.64, 0.66, 0.5, 0.5], 0, 0.55, [0.3, 0.25, 0.17], [7e-3, 0.036, 0.05, 1.3, 0.25, 0]),
  b("Sapphire Arctic Glaciers & Aurora Tundra", "Arctic Glaciers", "Polar", "exotic", ["#eaf6ff", "#2f8fe0"], [2, 0], [0.07, 0.45, 0.74, 0.6, 0.95], -27, 0.42, [0.88, 0.92, 0.98], [0.014, 0.075, 0.12, 1, 0.45, 0], { haze: [0.97, 1, 1.05], aurora: 1, bounce: 2.1, town: 0 }),
  b("Golden Erg Dunes & Emerald Oasis", "Golden Erg", "Hot desert", "desert", ["#f2b04a", "#138f6a"], [3, 3], [0.94, 0.05, 0.74, 0.1, 0.25], 24, 0.08, [0.78, 0.55, 0.3], [0.01, 0.11, 0.08, 2, 0.7, 0], { haze: [1.05, 1, 0.93], shimmer: 1, bounce: 1.1, river: 0, town: 0.2, wall: [196, 160, 118] }),
  b("Vermilion Red-Rock Canyons & Monument Mesas", "Red-Rock Canyons", "Arid", "desert", ["#d2431f", "#f0c79a"], [2, 3], [0.76, 0.16, 0.8, 0.2, 0.35], 15, 0.16, [0.64, 0.27, 0.13], [0.018, 0.14, 0.12, 2.2, 0.5, 0], { haze: [1.04, 0.99, 0.95], shimmer: 0.45, bounce: 0.9, town: 0.1 }),
  b("Turquoise Tropical Coral Archipelago", "Coral Archipelago", "Tropical sea", "coast", ["#19d3c5", "#0b56b8"], [1, 3], [0.88, 0.92, 0.36, 0.7, 0.1], 13, 0.95, [0.62, 0.56, 0.42], [3e-3, 0.056, 0.13, 0.7, 0.2, 0.25], { haze: [0.98, 1.01, 1.03], bounce: 0.6 }),
  b("Sun-Drenched Golden Savanna & Escarpments", "Golden Savanna", "Hot, seasonal", "desert", ["#e7b13a", "#6f8a2c"], [2, 2], [0.78, 0.4, 0.7, 0.3, 0.3], 14, 0.35, [0.62, 0.42, 0.2], [0.015, 0.075, 0.07, 1.8, 0.55, 0], { haze: [1.03, 1, 0.96], shimmer: 0.45, bounce: 0.7 }),
  b("Obsidian Volcanic Ashlands & Magma Caldera", "Magma Caldera", "Volcanic", "exotic", ["#ff5a1f", "#17171c"], [4, 2], [0.6, 0.3, 0.6, 1, 0.45], 3, 0.36, [0.1, 0.095, 0.1], [3e-3, 0.02, 0.028, 1.5, 0.3, 0], { haze: [1.06, 0.97, 0.92], glow: 1, bounce: 0.25, town: 0 }),
  b("Deep Cobalt Ocean & Emerald Coastal Fjords", "Emerald Fjords", "Cold sea", "coast", ["#0c3f96", "#3f8f45"], [0, 0], [0.3, 0.7, 0.3, 0.75, 0.75], -7, 0.78, [0.46, 0.48, 0.46], [4e-3, 0.026, 0.072, 1.05, 0.35, 0], { aurora: 0.35, bounce: 0.4 }),
  b("Sakura Blossom Highlands & Jade Valleys", "Sakura Highlands", "Mild, misty", "mountain", ["#f7a3bd", "#2f9d6e"], [3, 1], [0.52, 0.72, 0.62, 0.4, 0.42], 2, 0.66, [0.5, 0.36, 0.3], [0.018, 0.12, 0.09, 1.9, 0.6, 0], { haze: [1.05, 0.98, 1.02], mist: 7e-5, mistH: 210, bounce: 0.6, wall: [150, 120, 104] }),
  b("Mediterranean Azure Cliffs & Limestone Coast", "Azure Cliffs", "Warm, dry summer", "coast", ["#1187e0", "#f3dfae"], [0, 2], [0.68, 0.38, 0.46, 0.15, 0.4], 9, 0.52, [0.72, 0.62, 0.45], [2e-3, 0.052, 0.15, 0.8, 0.3, 0.1], { haze: [1, 1, 1.02], bounce: 0.85, town: 1, wall: [206, 176, 150] }),
  b("Himalayan Jade-Lake Roof of the World", "Jade-Lake Himalaya", "High alpine", "mountain", ["#ffffff", "#27c3a2"], [3, 0], [0.3, 0.32, 0.92, 0.6, 0.6], -12, 0.3, [0.8, 0.82, 0.88], [0.04, 0.3, 0.28, 4.5, 0.75, 0], { haze: [0.95, 0.99, 1.07], bounce: 1.3, town: 0 }),
  b("Bioluminescent Twilight Reef & Moonlit Atolls", "Twilight Reef", "Tropical night", "exotic", ["#22e6ff", "#c1257f"], [0, 3], [0.84, 0.86, 0.32, 0.4, 0.15], 12, 0.92, [0.6, 0.52, 0.48], [6e-3, 0.075, 0.135, 0.75, 0.55, 1], { haze: [1, 0.99, 1.05], bounce: 0.6, town: 0.2 }),
  b("Lavender Provence & Sunlit Vineyard Hills", "Lavender Provence", "Warm, gentle", "coast", ["#7c4fd0", "#edc55a"], [1, 2], [0.62, 0.46, 0.6, 0.2, 0.42], 7, 0.46, [0.5, 0.38, 0.24], [6e-3, 0.05, 0.085, 1.2, 0.5, 0], { haze: [1.02, 0.99, 1.03], bounce: 0.6, town: 0.9, wall: [204, 178, 134] }),
  b("Patagonian Granite Spires & Turquoise Lakes", "Granite Spires", "Cold, windy", "mountain", ["#36c6d3", "#d2461c"], [4, 0], [0.34, 0.5, 0.52, 0.85, 0.8], -9, 0.5, [0.55, 0.5, 0.45], [0.05, 0.25, 0.3, 4, 0.55, 0], { haze: [0.98, 1, 1.04], aurora: 0.25, bounce: 0.6, town: 0.1 }),
  b("Zhangjiajie Quartz Pillars & Cloud-Sea Gorge", "Quartz Pillars", "Humid gorge", "mountain", ["#2f8f3a", "#f4dcae"], [4, 1], [0.58, 0.84, 0.68, 0.35, 0.38], 4, 0.88, [0.5, 0.42, 0.32], [0.014, 0.1, 0.075, 1.8, 0.5, 0], { haze: [1.05, 1.01, 0.96], mist: 34e-5, mistH: 150, bounce: 0.6, town: 0.1 }),
  b("Salar Mirror Salt Flats & Flamingo Pink Lagoons", "Mirror Salt Flats", "High desert", "desert", ["#f7fbff", "#f06f9a"], [4, 3], [0.66, 0.1, 0.62, 0.5, 0.55], 6, 0.2, [0.9, 0.9, 0.92], [0.42, 0.13, 0.17, 5, 1, 0], { haze: [1, 0.99, 1.03], shimmer: 0.5, bounce: 1.9, river: 0, town: 0 }),
  b("Icelandic Geothermal Rainbow Highlands", "Rainbow Highlands", "Cold, volcanic", "exotic", ["#d8a51c", "#24b8a8"], [0, 1], [0.27, 0.58, 0.52, 0.95, 0.85], -11, 0.6, [0.3, 0.26, 0.24], [0.045, 0.2, 0.26, 3, 0.4, 0], { aurora: 0.7, bounce: 0.5, town: 0.15 }),
  b("Northern Crimson & Amber Autumn Taiga", "Crimson Taiga", "Cold, wet", "mountain", ["#d7261e", "#f0a51e"], [1, 1], [0.33, 0.66, 0.64, 0.55, 0.7], -6, 0.58, [0.42, 0.26, 0.14], [4e-3, 0.028, 0.07, 1.4, 0.85, 0], { haze: [1.03, 1, 0.98], aurora: 0.4, bounce: 0.5, town: 0.3 }),
  b("Amazonian Emerald Basin & Tepui Plateaus", "Emerald Tepui", "Equatorial", "mountain", ["#0f8b3a", "#d59a6c"], [3, 2], [0.9, 0.96, 0.56, 0.3, 0.05], 11, 0.97, [0.35, 0.3, 0.2], [0.02, 0.06, 0.04, 2.6, 0.75, 0], { haze: [0.99, 1.02, 1], mist: 9e-5, mistH: 190, bounce: 0.4, town: 0 }),
  b("Antarctic Blue-Ice Iceberg Strait", "Iceberg Strait", "Polar sea", "exotic", ["#7fd0ff", "#0a2a5e"], [1, 0], [0.03, 0.5, 0.24, 0.6, 1], -30, 0.55, [0.86, 0.92, 1], [2e-3, 0.02, 0.055, 1, 0.6, 0], { haze: [1.03, 0.98, 1.06], aurora: 0.8, bounce: 1.7, river: 0, town: 0 })
];
if (BIOME.length !== NB) throw new Error("biome table");
var BF = { SR: 0, SG: 1, SB: 2, ABS: 3, CALM: 4, BIO: 5, HR: 6, HG: 7, HB: 8, MIST: 9, MISTH: 10, AUR: 11, GLOW: 12, SHIM: 13, BOUNCE: 14, ISA: 15, HUM: 16, DR: 17, DG: 18, DB: 19, SIZE: 20 };
var BLUT = (() => {
  const t = new Float32Array(NB * BF.SIZE);
  BIOME.forEach((d, i) => t.set([...d.water, ...d.haze, d.mist, d.mistH, d.aurora, d.glow, d.shimmer, d.bounce, d.isa, d.hum, ...d.dust], i * BF.SIZE));
  return t;
})();
function blend(w, col) {
  let s = 0;
  for (let k = 0, o = col; k < NB; k++, o += BF.SIZE) if (w[k] > 2e-3) s += w[k] * BLUT[o];
  return s;
}
var CLW = NB + 2;

// ../../../home/user/sandbox/src/game/worldgen.ts
init_config();
init_math();
var M = 1024;
var CELL = WORLD / M;
var cM = NB + 1;
var cC = NB + 2;
var cN = NB + 3;
var cD = NB + 4;
var K = NB + 5;
var RC = N / CL;
var RM = M / CL;

// ../../../home/user/sandbox/src/game/bake.ts
var LEVELS = 7;
var CF = 512;
var CN = 256;
var CH = 24;
var CTILE = WORLD / 2;
var LN = 128;

// ../../../home/user/sandbox/src/game/cpuCore.ts
init_config();

// ../../../home/user/sandbox/src/game/env.ts
init_define_import_meta_env();
init_config();
init_math();
var P = {
  C: 0,
  R: 3,
  U: 6,
  F: 9,
  FOC: 12,
  W: 13,
  H: 14,
  LD: 15,
  LC: 18,
  AM: 21,
  AG: 24,
  CC: 27,
  FR: 30,
  FM: 33,
  MI: 34,
  MH: 35,
  FG: 36,
  EX: 39,
  TM: 40,
  NI: 41,
  WE: 42,
  WI: 43,
  CB: 44,
  CT: 45,
  CV: 46,
  CD: 47,
  WX: 48,
  WZ: 49,
  CI: 50,
  ST: 51,
  FL: 52,
  FP: 53,
  SZ: 56,
  DP: 57,
  GR: 60,
  CS: 61,
  Q: 62,
  FAR: 63,
  NL: 64,
  LI: 65,
  EM: 94,
  /** Sun or moon disc: direction, radiance, moon flag. Then star rotation, overcast amount, heat shimmer in pixels. */
  DV: 96,
  DC: 99,
  MN: 102,
  SA: 103,
  OC: 104,
  HH: 105,
  /** Sharpening strength, 0..1. */
  SH: 106,
  /** 1 when the camera is over water. */
  OW: 107,
  /** Colour saturation, aurora strength and its clock, molten glow on the cloud base. */
  SAT: 108,
  AU: 109,
  AUT: 110,
  LVG: 111,
  SIZE: 112
};
var LAT = 38 * DEG;
var DEC = 14 * DEG;
function sunState(tod2) {
  const H2 = (tod2 - 12) * 15 * DEG;
  const el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H2));
  const az = Math.atan2(-Math.cos(DEC) * Math.sin(H2), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H2));
  const moonEl = -el * 0.85 + 7 * DEG, useMoon = el < -1.2 * DEG;
  const e = useMoon ? moonEl : el, a = useMoon ? az + Math.PI : az;
  return { el, az, moonEl, moonI: 0.05 * smooth(-1.2 * DEG, -9 * DEG, el), useMoon, dir: [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] };
}
var MOON_TINT = [0.66, 0.82, 1.05];
function solveSky(atm, tod2, alt, mie) {
  const s = sunState(tod2), lut = new Float32Array(SE * SA * 3);
  for (let i = 0; i < lut.length; i += 3) {
    lut[i] = 55e-5;
    lut[i + 1] = 9e-4;
    lut[i + 2] = 19e-4;
  }
  if (s.el > -19 * DEG) atm.addSky(lut, s.el, alt, mie, 1, false);
  if (s.moonI > 0) atm.addSky(lut, s.moonEl, alt, mie, s.moonI, true, MOON_TINT);
  const k = smooth(17 * DEG, 3 * DEG, s.el) * smooth(-12 * DEG, -3 * DEG, s.el);
  for (let i = 0; i < lut.length; i += 3) {
    lut[i] *= 1 + 0.07 * k;
    lut[i + 1] *= 1 - 0.07 * k;
    lut[i + 2] *= 1 - 0.03 * k;
  }
  const sun = [0, 0, 0], cloudSun = [0, 0, 0], amb = [0, 0, 0], e = Math.sin(s.useMoon ? s.moonEl : s.el);
  atm.sunT(50, e, mie, sun);
  atm.sunT(3200, e, mie * 0.6, cloudSun);
  if (s.useMoon) for (let k2 = 0; k2 < 3; k2++) {
    sun[k2] *= s.moonI * MOON_TINT[k2];
    cloudSun[k2] *= s.moonI * MOON_TINT[k2];
  }
  skyAmbient(lut, amb);
  return { tod: tod2, alt, mie, lut, sun, cloudSun, amb };
}
var Env = class {
  /** Hours, 0..24. */
  tod = 17.9;
  todAuto = true;
  weather = 1;
  weatherAuto = false;
  /** Seconds since the room (or sortie) started; drives waves, wind and auto-cycles. */
  clock = 0;
  w = { ...WEATHERS[1] };
  sky = null;
  sun = sunState(17.9);
  exposure = 1;
  humidity = 0.5;
  /** Lightning: strength and position. */
  flash = 0;
  flashPos = [0, 6e3, 0];
  windX = 0;
  windZ = 0;
  biome = new Float32Array(NB);
  temp = 0.5;
  /** 0..1 blend of the camera being inside dense cloud. */
  inCloud = 0;
  setWeather(i, snap = false) {
    this.weather = i;
    if (snap) Object.assign(this.w, WEATHERS[i]);
  }
  /** Advance clocks. Everything is a function of `clock`, so rooms stay in sync. */
  tick(dt, tod0, weather0, seed) {
    this.clock += dt;
    if (this.todAuto) this.tod = (tod0 + this.clock / DAY_SECONDS * 24) % 24;
    if (this.weatherAuto) {
      const k = Math.floor(this.clock / WEATHER_SECONDS);
      const seq = [1, 0, 3, 1, 2, 4, 0, 5];
      this.weather = k === 0 ? weather0 : seq[(k + seed % 8) % 8];
    }
    const t = WEATHERS[this.weather], a = ease(0.42, dt), w = this.w;
    w.cover += (t.cover - w.cover) * a;
    w.dens += (t.dens - w.dens) * a;
    w.base += (t.base - w.base) * a;
    w.top += (t.top - w.top) * a;
    w.cirrus += (t.cirrus - w.cirrus) * a;
    w.haze += (t.haze - w.haze) * a;
    w.mist += (t.mist - w.mist) * a;
    w.rain += (t.rain - w.rain) * a;
    w.snow += (t.snow - w.snow) * a;
    w.storm += (t.storm - w.storm) * a;
    w.turb += (t.turb - w.turb) * a;
    w.wet += (t.wet - w.wet) * a;
    w.wind += (t.wind - w.wind) * a;
    this.windX = this.clock * 9 % (WORLD / 2);
    this.windZ = this.clock * 4 % (WORLD / 2);
    this.sun = sunState(this.tod);
  }
  /** Sample climate at a position into biome[], temp and humidity. */
  locate(climate, x, z) {
    const u = wrapW(x) / WORLD * CL, v = wrapW(z) / WORLD * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m = CL - 1;
    const a = ((j & m) * CL + (i & m)) * CLW, b2 = ((j & m) * CL + (i + 1 & m)) * CLW, c = ((j + 1 & m) * CL + (i & m)) * CLW, d = ((j + 1 & m) * CL + (i + 1 & m)) * CLW;
    let s = 0;
    for (let k = 0; k < NB; k++) {
      const w = (climate[a + k] * (1 - fu) + climate[b2 + k] * fu) * (1 - fv) + (climate[c + k] * (1 - fu) + climate[d + k] * fu) * fv;
      this.biome[k] = w;
      s += w;
    }
    for (let k = 0; k < NB; k++) this.biome[k] /= s || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + NB] * (1 - fu) + climate[b2 + NB] * fu) * (1 - fv) + (climate[c + NB] * (1 - fu) + climate[d + NB] * fu) * fv) / 255;
  }
  /** Mie multiplier requested for the sky table. */
  mie() {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }
  fill(p, dt, camY, fwd) {
    const s = this.sky, w = this.w, sun = this.sun;
    if (!s) return;
    const lum = (c) => c[0] * 0.25 + c[1] * 0.65 + c[2] * 0.1;
    const over = smooth(0.62, 0.86, w.cover), under = 1 - smooth(w.base + 200, w.top, camY), oc = over * under;
    const dir = sun.dir, look = Math.max(0, fwd[0] * dir[0] + fwd[1] * dir[1] + fwd[2] * dir[2]);
    const key = 0.2 * (lum(s.sun) * Math.max(0.16, dir[1]) + lum(s.amb));
    const target = clamp(0.37 / Math.pow(key + 4e-4, 0.56) * (1 - 0.26 * Math.pow(look, 6) * (sun.useMoon ? 0 : 1) * (1 - oc)) * (1 + 0.75 * smooth(-0.55, -0.95, fwd[1]) * smooth(0.75, 0.15, dir[1])), 0.3, 15);
    this.exposure += (target - this.exposure) * (dt <= 0 ? 1 : ease(1.5, dt));
    const ex = this.exposure, dim = 1 - 0.38 * oc - 0.2 * w.storm * under;
    const g = lum(s.amb), ds = 0.7 * oc;
    p[P.LD] = dir[0];
    p[P.LD + 1] = dir[1];
    p[P.LD + 2] = dir[2];
    const fl = this.flash;
    for (let k = 0; k < 3; k++) {
      p[P.LC + k] = s.sun[k] * ex * (1 - 0.3 * over);
      p[P.AM + k] = (s.amb[k] * (1 - ds) + g * [0.97, 1, 1.04][k] * ds) * ex * dim * 1.86 + fl * [0.62, 0.68, 0.85][k];
      p[P.AG + k] = (s.sun[k] * Math.max(0, dir[1]) + s.amb[k]) * 0.16 * ex;
      p[P.CC + k] = s.cloudSun[k] * ex;
      p[P.FG + k] = 1 - 0.42 * oc - 0.24 * w.storm * under + fl * 0.35;
      p[P.FP + k] = this.flashPos[k];
    }
    const bm = this.biome, bounce = blend(bm, BF.BOUNCE), day = smooth(-2 * DEG, 14 * DEG, sun.el) * (1 - oc);
    for (let k = 0; k < 3; k++) {
      p[P.AM + k] = p[P.AM + k] * (1 + [-0.1, 0, 0.13][k] * day) + p[P.AG + k] * bounce;
      p[P.LC + k] *= 1 + [0.09, 0.02, -0.05][k] * (1 - over);
      p[P.FG + k] *= 1 + (blend(bm, BF.HR + k) - 1) * 0.9;
    }
    const hz = w.haze * (0.6 + this.humidity * 0.8);
    p[P.FR] = 52e-7;
    p[P.FR + 1] = 115e-7;
    p[P.FR + 2] = 25e-6;
    p[P.FM] = 9e-6 * hz;
    const vm = blend(bm, BF.MIST) * (1 - 0.6 * Math.min(1, w.wind / 14)), wm = 42e-5 * w.mist + 6e-5 * w.rain + 11e-5 * w.snow;
    p[P.MI] = wm + vm;
    p[P.MH] = (wm * (230 + 420 * (w.rain + w.snow)) + vm * blend(bm, BF.MISTH)) / (wm + vm + 1e-12) || 230;
    p[P.EX] = ex;
    p[P.TM] = this.clock;
    p[P.NI] = smooth(1.5 * DEG, -7 * DEG, sun.el);
    p[P.WE] = w.wet;
    p[P.WI] = clamp(w.wind / 18, 0.1, 1);
    p[P.CB] = w.base;
    p[P.CT] = w.top;
    p[P.CV] = w.cover;
    p[P.CD] = 0.0125 * w.dens;
    p[P.WX] = this.windX;
    p[P.WZ] = this.windZ;
    p[P.CI] = w.cirrus;
    p[P.ST] = w.storm;
    p[P.FL] = fl;
    p[P.SZ] = sun.az;
    const moon = sun.useMoon, dk = moon ? 5.5 : 70;
    for (let k = 0; k < 3; k++) {
      p[P.DV + k] = dir[k];
      p[P.DC + k] = s.sun[k] * ex * dk;
    }
    p[P.MN] = moon ? 1 : 0;
    p[P.SA] = (this.tod + this.clock * 2e-4) * 15 * DEG % (Math.PI * 2);
    p[P.OC] = oc;
    p[P.HH] = blend(bm, BF.SHIM) * smooth(12 * DEG, 40 * DEG, sun.el) * (1 - over) * 1.1;
    p[P.EM] = p[P.NI] > 0.03 || this.biome[6] > 0.01 ? 1 : 0;
    const gl = blend(bm, BF.GLOW);
    p[P.SAT] = 1.2 - 0.1 * over;
    p[P.AU] = blend(bm, BF.AUR) * smooth(-5 * DEG, -11 * DEG, sun.el) * Math.min(3, ex * 0.24) * 0.5;
    p[P.AUT] = this.clock;
    p[P.LVG] = gl * (0.03 + 0.22 * p[P.NI]) * smooth(9e3, 1500, camY);
    for (let k = 0; k < 3; k++) p[P.DP + k] = blend(bm, BF.SR + k);
  }
};

// ../../../home/user/sandbox/src/game/cpuCore.ts
init_math();

// ../../../home/user/sandbox/src/game/native.ts
init_define_import_meta_env();
init_config();

// ../../../home/user/sandbox/src/game/native.gen.ts
init_define_import_meta_env();
var F = { "VS": 124, "US": 125, "HMAX": 126, "AZ0": 127, "C0": 128, "HZI": 129, "HZF": 130, "HZT": 131, "DX": 132, "DY": 133, "DZ": 134, "VB": 135, "VF": 144, "VW": 145, "VH": 146, "GDX": 147, "GDY": 148, "GDZ": 149, "GUS": 150, "GVS": 151, "PXS": 152, "PYS": 153, "MWK": 154, "GEX": 155, "JB": 124, "JBOX": 172, "JFOC": 177, "JCX": 178, "JCY": 179, "JSUN": 180, "JLOD": 183, "JX": 184 };
var JS = { "POS": 0, "NRM": 1, "UV": 2, "MAT": 3, "PRT": 4, "IDX": 5, "RANGE": 6, "CP": 7, "WN": 8, "SX": 9, "SY": 10, "IZ": 11, "VD": 12, "VS": 13, "ZB": 14, "IB": 15, "ENV": 16, "ENVB": 17, "TEX": 18, "CM": 24, "RM": 25, "OUT": 26, "KEY": 27, "VOX": 28, "TONE": 29, "LIN": 30 };
var SIMD = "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";
var SCALAR = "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";

// ../../../home/user/sandbox/src/game/native.ts
var bytes = (s) => {
  const t = atob(s), b2 = new Uint8Array(t.length);
  for (let i = 0; i < b2.length; i++) b2[i] = t.charCodeAt(i);
  return b2;
};
var SKY_CELLS = 36e4;
var RN = 14;
var MIRROR = 128;
var SKY_BUFS = 3;
var STRIP_MEM = 30 << 20;
var SKY_MEM = 6 << 20;
var STACK = 32768;
var FO = 128;
var CTX = 2048;
var Bump = class {
  constructor(at2, end = Infinity) {
    this.at = at2;
    this.end = end;
  }
  at;
  end;
  take(n) {
    const o = this.at + 63 & ~63;
    this.at = o + Math.ceil(n);
    if (this.at > this.end) throw new Error("renderer memory layout overflow");
    return o;
  }
};
var MAP = (() => {
  const b2 = new Bump(65536), lv = (size, n = N, c = LEVELS) => Array.from({ length: c }, (_, l) => b2.take((n >> l) * (n >> l) * size));
  const m = {
    hm: lv(2),
    al: lv(4),
    em: lv(1),
    mt: lv(1),
    det: [b2.take(349536), b2.take(349536), b2.take(349536)],
    waves: b2.take(65536 * 4),
    wisp: b2.take(65536),
    cir: b2.take(65536),
    maxC: b2.take(128 * 128 * 4),
    lgt: [b2.take(LN * LN * CH), b2.take(LN * LN * CH / 4)],
    vol: [b2.take(CF * CF * CH), b2.take(CN * CN * CH), b2.take(CN * CN * CH / 4)],
    occ: b2.take(LN * LN),
    tone: b2.take(8192),
    wtab: b2.take(256 * 32),
    w1: b2.take(65536 * 16),
    w2: b2.take(65536 * 16),
    sky: Array.from({ length: SKY_BUFS }, () => ({ g: b2.take(SKY_CELLS * 16), z: b2.take(SKY_CELLS * 4), rcl: b2.take(MIRROR * RN * 16) })),
    end: 0
  };
  m.end = b2.take(0);
  return m;
})();
var memoryPages = (strips, own) => Math.ceil((MAP.end + (own ? 1 : strips) * STRIP_MEM + SKY_MEM + 65536) / 65536);
var views = (m, ex, simd) => {
  const b2 = m.buffer;
  return { mem: m, ex, simd, f32: new Float32Array(b2), f64: new Float64Array(b2), i32: new Int32Array(b2), u16: new Uint16Array(b2), u8: new Uint8Array(b2) };
};
function native(mem, stackTop, plain = false, pages = memoryPages(1, true)) {
  let code = bytes(SIMD), simd = !plain && WebAssembly.validate(code);
  if (!simd) code = bytes(SCALAR);
  const m = mem ?? new WebAssembly.Memory({ initial: pages, maximum: pages });
  if (typeof SharedArrayBuffer !== "undefined" && m.buffer instanceof SharedArrayBuffer) {
    const key = [3, 101, 110, 118, 6, 109, 101, 109, 111, 114, 121, 2];
    for (let i = 8; i < 400; i++) if (key.every((v, k) => code[i + k] === v)) {
      code[i + key.length] |= 2;
      break;
    }
  }
  const go = (c) => new WebAssembly.Instance(new WebAssembly.Module(c), { env: { memory: m } }).exports;
  let ex;
  try {
    ex = go(code);
  } catch (e) {
    if (!simd) throw e;
    simd = false;
    return native(mem, stackTop, true, pages);
  }
  ex.__stack_pointer.value = stackTop;
  return views(m, ex, simd);
}
function toneTable(n, at2, tone) {
  for (let i = 0; i < 4096; i++) n.u16[(at2 >> 1) + i] = Math.min(65280, Math.round(tone(2 ** ((i >> 8) - 12) * (1 + ((i & 255) + 0.5) / 256)) * 256));
}

// ../../../home/user/sandbox/src/game/cpuCore.ts
var BIAS = 2 * N;
var CURV = 1 / (2 * 6371e3);
var film = (x) => {
  x *= 0.92;
  let y = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
  y = y < 0 ? 0 : y > 1 ? 1 : y;
  return (y <= 31308e-7 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055) * 255;
};
var curve = (x) => Math.round(film(x));
var TONE = (() => {
  const t = new Uint8Array(4097);
  for (let i = 0; i <= 4096; i++) t[i] = curve((i / 1024) ** 2);
  return t;
})();
var INV = (() => {
  const t = new Float32Array(256);
  for (let v = 0, i = 0; v < 256; v++) {
    while (i < 4096 && TONE[i] < v) i++;
    t[v] = (i / 1024) ** 2;
  }
  return t;
})();
var SQ = (() => {
  const t = new Float32Array(256);
  for (let i = 0; i < 256; i++) t[i] = (i / 255) ** 2;
  return t;
})();
var NS = 1900;
var GT = 1.05;
var LAT2 = 38 * Math.PI / 180;
var STARS = (() => {
  const r = mulberry(4021), s = new Float32Array(NS * 5), c = Math.cos(GT), n = Math.sin(GT);
  for (let i = 0; i < NS; i++) {
    const g = i % 3 === 0, a = r() * 6.2832;
    let z = g ? (r() + r() + r() - 1.5) * 0.3 : r() * 2 - 1;
    const q = Math.sqrt(1 - z * z), x = q * Math.cos(a);
    let y = q * Math.sin(a);
    if (g) {
      const t = y * c - z * n;
      z = y * n + z * c;
      y = t;
    }
    s[i * 5] = x;
    s[i * 5 + 1] = y;
    s[i * 5 + 2] = z;
    s[i * 5 + 3] = 0.13 + 0.87 * r() ** 6;
    s[i * 5 + 4] = r();
  }
  return s;
})();

// ../../../home/user/sandbox/src/game/raster.ts
init_hangar();
init_jetMesh();
init_livery();
init_math();
var JOB = 56;
var JC = 48;
var J = { KIND: 0, POS: 1, Q: 4, SURF: 8, NOZ: 13, AB: 14, HIDE: 15, ACC: 16, DMG: 19, SUN: 20, FT: 21, FA: 24, PIV: 27, GLOW: 30, TAG: 33, TYPE: 34, TEX: 35, CAN: 36, RO: 39, BURN: 40, F0: 43, SWEEP: 44, CANARD: 45, NX: 46, NY: 47, VEC: 48, CLEAR: 49, SHIFT: 50, MIRROR: 51, REV: 52 };
var TRIM = TRIMS.map((t) => lin(t.hex));
function dress(a, o, k) {
  const L = LIVERIES[k.livery], c = CANOPIES[k.canopy], b2 = BURNERS[k.burner], n = JETS[k.jet].noz, t = TRIM[k.trim];
  a[o + J.TYPE] = k.jet;
  a[o + J.RO] = L.rough;
  a[o + J.F0] = L.f0;
  a[o + J.CLEAR] = c.clear;
  a[o + J.SHIFT] = c.shift;
  a[o + J.MIRROR] = c.mirror;
  a[o + J.NX] = n[0];
  a[o + J.NY] = n[1];
  for (let i = 0; i < 3; i++) {
    a[o + J.ACC + i] = t[i];
    a[o + J.CAN + i] = c.tint[i];
    a[o + J.BURN + i] = b2.glow[i];
  }
}
var RECT = 6;
var BIG = 1;
var SLOTS = 22;
var ENV = 64;
var VX = 72;
var VY = 28;
var VZ = 100;
var SAMPLES = 24e5;
var AREA = 1e6;
var MEM = 84 << 20;
var MG = 72;
var EB = ENV / 8;
var LAT3 = (() => {
  const r = mulberry(19);
  return Float32Array.from({ length: 256 }, r);
})();
var cellular = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b2 = y - j, u = a * a * (3 - 2 * a), v = b2 * b2 * (3 - 2 * b2), g = (p, q) => LAT3[(q & 15) << 4 | p & 15], s = g(i, j) + (g(i + 1, j) - g(i, j)) * u;
  return s + (g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * u - s) * v;
};
var puff = (x, y) => cellular(x, y) * 0.55 + cellular(x * 2.1 + 5, y * 2.1 + 3) * 0.3 + cellular(x * 4.3 + 1, y * 4.3 + 8) * 0.15;
function voxels(m) {
  const g = new Float32Array(VX * VY * VZ), id = (x, y, z) => {
    const i = Math.floor(x * 5 + VX / 2), j = Math.floor(y * 5 + 8.5), k = Math.floor(z * 5 + 50.5);
    return i < 0 || j < 0 || k < 0 || i >= VX || j >= VY || k >= VZ ? -1 : (k * VY + j) * VX + i;
  };
  for (let t = 0; t < m.idx.length; t += 3) {
    const a = m.idx[t] * 3, b2 = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3, P0 = m.pos, e = Math.max(Math.hypot(P0[b2] - P0[a], P0[b2 + 1] - P0[a + 1], P0[b2 + 2] - P0[a + 2]), Math.hypot(P0[c] - P0[a], P0[c + 1] - P0[a + 1], P0[c + 2] - P0[a + 2])), n = Math.max(1, Math.ceil(e / 0.12));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
      const u = i / n, v = j / n, w = 1 - u - v, q = id(P0[a] * w + P0[b2] * u + P0[c] * v, P0[a + 1] * w + P0[b2 + 1] * u + P0[c + 1] * v, P0[a + 2] * w + P0[b2 + 2] * u + P0[c + 2] * v);
      if (q >= 0) g[q] = 1;
    }
  }
  const o = new Uint8Array(g.length);
  for (let k = 1; k < VZ - 1; k++) for (let j = 1; j < VY - 1; j++) for (let i = 1; i < VX - 1; i++) {
    const q = (k * VY + j) * VX + i;
    o[q] = Math.min(255, (g[q] * 2 + g[q - 1] + g[q + 1] + g[q - VX] + g[q + VX] + g[q - VX * VY] + g[q + VX * VY]) * 44);
  }
  return o;
}
function occlusion(m, vox) {
  const r = mulberry(3), D = [], out2 = new Float32Array(m.nv);
  for (let i = 0; i < 26; i++) {
    const y = 1 - 2 * (i + 0.5) / 26, a = i * 2.399963 + r() * 0.2, s = Math.sqrt(1 - y * y);
    D.push(Math.cos(a) * s, y, Math.sin(a) * s);
  }
  for (let i = 0; i < m.nv; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], nx = m.nrm[i * 3], ny = m.nrm[i * 3 + 1], nz = m.nrm[i * 3 + 2];
    let open = 0, w = 0;
    for (let d = 0; d < D.length; d += 3) {
      const c = D[d] * nx + D[d + 1] * ny + D[d + 2] * nz;
      if (c < 0.08) continue;
      let t = 1;
      for (let k = 0; k < 10; k++) {
        const s = 0.35 + k * 0.32, X = Math.floor((x + nx * 0.4 + D[d] * s) * 5 + VX / 2), Y = Math.floor((y + ny * 0.4 + D[d + 1] * s) * 5 + 8.5), Z = Math.floor((z + nz * 0.4 + D[d + 2] * s) * 5 + 50.5);
        if (X < 0 || Y < 0 || Z < 0 || X >= VX || Y >= VY || Z >= VZ) break;
        t *= 1 - vox[(Z * VY + Y) * VX + X] / 255 * 0.5;
      }
      open += t * c;
      w += c;
    }
    out2[i] = 0.22 + 0.78 * (w > 0 ? open / w : 1);
  }
  return out2;
}
var JetRaster = class {
  rects = new Float32Array(64 * RECT);
  images = [];
  n;
  b;
  c;
  m = /* @__PURE__ */ new Map();
  env;
  envB;
  cm;
  rm;
  out;
  tex = new Array(SLOTS).fill(null);
  lod0 = Array.from({ length: SLOTS }, (_, q) => q < BIG ? 0 : 1);
  blank;
  constructor(plain = false) {
    const b2 = this.b = new Bump(65536, MEM), s = b2.take(STACK);
    this.n = native(null, s + STACK, plain, MEM >> 16);
    const { f32 } = this.n, top = 14e3, g = (k) => b2.take(k * 16), f = (k) => b2.take(k * 4);
    this.c = b2.take(CTX);
    this.env = g(ENV * ENV * 2);
    this.envB = g(128);
    this.cm = g(PARTS * 4);
    this.rm = g(PARTS * 3);
    this.out = f(AREA);
    for (const [k, v] of [[JS.CP, g(top)], [JS.WN, g(top)], [JS.SX, f(top)], [JS.SY, f(top)], [JS.IZ, f(top)], [JS.VD, g(top)], [JS.VS, g(top)], [JS.ENV, this.env], [JS.ENVB, this.envB], [JS.CM, this.cm], [JS.RM, this.rm], [JS.OUT, this.out], [JS.IB, f(SAMPLES + 16)]]) this.set(k, v);
    const tone = b2.take(8192), lin2 = f(256);
    this.set(JS.TONE, tone);
    this.set(JS.LIN, lin2);
    toneTable(this.n, tone, film);
    for (let i = 0; i < 256; i++) {
      const c = i / 255;
      f32[(lin2 >> 2) + i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    const grey = b2.take(4096 * 4);
    this.n.u8.fill(110, grey, grey + 4096 * 4);
    for (let k = grey + 3; k < grey + 4096 * 4; k += 4) this.n.u8[k] = 190;
    this.blank = [grey];
  }
  set(k, v) {
    this.n.i32[(this.c >> 2) + k] = v;
  }
  /** Paints a kit into a slot and builds its mips. */
  texture(slot2, kit2) {
    const l0 = this.lod0[slot2], at2 = this.tex[slot2] ??= Array.from({ length: 6 - l0 }, (_, l) => this.b.take((1024 >> l + l0) ** 2 * 4));
    let w = 1024 >> l0, s = paintLivery(kit2, w);
    for (let l = 0; l < at2.length; l++) {
      this.n.u8.set(s, at2[l]);
      if (l === at2.length - 1) break;
      const h = w >> 1, d = new Uint8Array(h * h * 4);
      for (let y = 0, o = 0; y < h; y++) for (let x = 0, a = y * 2 * w * 4; x < h; x++, a += 8) for (let c = 0; c < 4; c++, o++) d[o] = s[a + c] + s[a + 4 + c] + s[a + w * 4 + c] + s[a + w * 4 + 4 + c] + 2 >> 2;
      s = d;
      w = h;
    }
  }
  /** Builds and uploads an airframe the first time it is seen. kind 2 is the missile. */
  model(kind, type) {
    const id = kind === 2 ? 99 : type * 2 + (kind === 1 ? 1 : 0), had = this.m.get(id);
    if (had) return had;
    const { f32, i32, u8, u16 } = this.n, b2 = this.b, q = kind === 2 ? buildMissile() : buildJet(type, kind === 1 ? 1 : 0), vox = kind === 2 ? null : voxels(q), g = (k) => b2.take(k * 16), f = (k) => b2.take(k * 4);
    const pos = g(q.nv), nrm = g(q.nv), uv = f(q.nv * 2), mat = b2.take(q.nv), prt = b2.take(q.nv), idx2 = b2.take(q.idx.length * 2), key = b2.take(q.idx.length / 3), range = f(PARTS * 2), ao = vox ? occlusion(q, vox) : null, vp = vox ? b2.take(vox.length) : 0;
    if (vox) u8.set(vox, vp);
    for (let i = 0; i < q.nv; i++) {
      for (let k = 0; k < 3; k++) {
        f32[(pos >> 2) + i * 4 + k] = q.pos[i * 3 + k];
        f32[(nrm >> 2) + i * 4 + k] = q.nrm[i * 3 + k];
      }
      f32[(pos >> 2) + i * 4 + 3] = q.tag[i * 3 + 2];
      f32[(nrm >> 2) + i * 4 + 3] = ao ? ao[i] : 0.9;
      u8[mat + i] = q.tag[i * 3];
      u8[prt + i] = q.tag[i * 3 + 1];
    }
    f32.set(q.uv, uv >> 2);
    u16.set(q.idx, idx2 >> 1);
    i32.set(q.range, range >> 2);
    for (let t = 0; t < q.idx.length / 3; t++) {
      const v = q.idx[t * 3] * 3;
      u8[key + t] = q.tag[v + 1] * 8 + q.tag[v];
    }
    const up = { nv: q.nv, slot: [pos, nrm, uv, mat, prt, idx2, range, key], vox: vp };
    this.m.set(id, up);
    return up;
  }
  /** Dual-paraboloid environment: sky and broken cloud above, sunlit ground or sea below. */
  setEnv(lut, p, ground) {
    const e = this.n.f32, o0 = this.env >> 2, c = [0, 0, 0], h = [0, 0, 0], ex = p[P.EX], cv = Math.min(0.85, p[P.CV] * 0.7);
    if (lut.length !== SE * SA * 3) return;
    for (let s = 0; s < 2; s++) for (let j = 0; j < ENV; j++) for (let i = 0; i < ENV; i++) {
      const u = (i + 0.5) / ENV * 2 - 1, v = (j + 0.5) / ENV * 2 - 1, q = Math.min(1, u * u + v * v), y = (1 - q) / (1 + q), k = 2 / (1 + q), x = u * k, z = v * k, az = Math.atan2(x, -z) - p[P.SZ], o = o0 + (s * ENV * ENV + j * ENV + i) * 4;
      skySample(lut, az, 0.015, h);
      if (s === 0) {
        skySample(lut, az, Math.asin(y), c);
        const k0 = 1 / (y + 0.32), t = puff(x * k0 * 2.6 + 9, z * k0 * 2.6 + 5), w = cv * Math.min(1, y * 5) * smooth(0.4, 0.66, t) * (0.7 + 0.6 * t);
        for (let n = 0; n < 3; n++) e[o + n] = c[n] * ex * (1 - w) + (p[P.CC + n] * 0.42 + p[P.AM + n] * 0.45) * w;
      } else {
        const w = Math.min(1, y * 3.2), t = 0.62 + 0.76 * puff(x * 5 / (y + 0.2) + 3, z * 5 / (y + 0.2) + 7);
        for (let n = 0; n < 3; n++) e[o + n] = h[n] * ex * p[P.FG + n] * (1 - w) + ground[n] * t * w;
      }
    }
    for (let s = 0; s < 2; s++) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) {
      let t = 0;
      for (let y = 0; y < EB; y++) for (let x = 0; x < EB; x++) t += e[o0 + (s * ENV * ENV + (j * EB + y) * ENV + i * EB + x) * 4 + n];
      e[(this.envB >> 2) + (s * 64 + j * 8 + i) * 4 + n] = t / (EB * EB);
    }
  }
  /** Part matrices as columns: hinge rotation, wing sweep, body to world and to camera. */
  matrices(p, g, o) {
    const x = g[o + J.Q], y = g[o + J.Q + 1], z = g[o + J.Q + 2], w = g[o + J.Q + 3], f = this.n.f32, cm = this.cm >> 2, rm = this.rm >> 2, hinge = HINGE[g[o + J.TYPE]] ?? HINGE[0], sweep = g[o + J.SWEEP], S2 = J.SURF;
    const b2 = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], ang = [0, g[o + S2], g[o + S2 + 1], g[o + S2 + 2], g[o + S2 + 3], g[o + S2 + 4], g[o + S2 + 4], g[o + J.VEC]];
    if (g[o + J.CANARD] !== 0) ang[1] = ang[2] = g[o + J.CANARD];
    const turn = (m, t, h, a) => {
      const c = Math.cos(a), s2 = Math.sin(a), k = 1 - c, l = 1 / Math.hypot(h[3], h[4], h[5]), u = h[3] * l, v = h[4] * l, e = h[5] * l, r = [k * u * u + c, k * u * v - s2 * e, k * u * e + s2 * v, k * u * v + s2 * e, k * v * v + c, k * v * e - s2 * u, k * u * e - s2 * v, k * v * e + s2 * u, k * e * e + c];
      const q = [h[0] - (r[0] * h[0] + r[1] * h[1] + r[2] * h[2]), h[1] - (r[3] * h[0] + r[4] * h[1] + r[5] * h[2]), h[2] - (r[6] * h[0] + r[7] * h[1] + r[8] * h[2])], n = new Array(9);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j];
      return [n, [t[0] + m[0] * q[0] + m[1] * q[1] + m[2] * q[2], t[1] + m[3] * q[0] + m[4] * q[1] + m[5] * q[2], t[2] + m[6] * q[0] + m[7] * q[1] + m[8] * q[2]]];
    };
    const v0 = [-g[o + J.PIV], -g[o + J.PIV + 1], -g[o + J.PIV + 2]], t02 = [b2[0] * v0[0] + b2[1] * v0[1] + b2[2] * v0[2] + g[o + 1], b2[3] * v0[0] + b2[4] * v0[1] + b2[5] * v0[2] + g[o + 2], b2[6] * v0[0] + b2[7] * v0[1] + b2[8] * v0[2] + g[o + 3]];
    for (let k = 0; k < PARTS; k++) {
      let m = b2, t = t02;
      const side = k === PART.WING_L || k === PART.FLAP_L ? 1 : k === PART.WING_R || k === PART.FLAP_R ? -1 : 0, h = k >= 1 && k <= 7 ? hinge[k] : null;
      if (side && sweep !== 0 && hinge[PART.WING_L]) [m, t] = turn(m, t, hinge[side > 0 ? PART.WING_L : PART.WING_R], sweep * side);
      if (h && Math.abs(ang[k]) > 2e-3) [m, t] = turn(m, t, h, ang[k]);
      for (let i = 0; i < 3; i++) {
        const a = p[3 + i * 3], d = p[4 + i * 3], e = p[5 + i * 3];
        for (let j = 0; j < 3; j++) {
          f[cm + (k * 4 + j) * 4 + i] = a * m[j] + d * m[3 + j] + e * m[6 + j];
          f[rm + (k * 3 + j) * 4 + i] = m[i * 3 + j];
        }
        f[cm + (k * 4 + 3) * 4 + i] = a * t[0] + d * t[1] + e * t[2];
      }
    }
    const s = (this.c >> 2) + FO + F.JSUN, X = p[P.LD], Y = p[P.LD + 1], Z = p[P.LD + 2];
    f[s] = b2[0] * X + b2[3] * Y + b2[6] * Z;
    f[s + 1] = b2[1] * X + b2[4] * Y + b2[7] * Z;
    f[s + 2] = b2[2] * X + b2[5] * Y + b2[8] * Z;
  }
  /** Draws the jobs as seen in a VW x VH viewport, one image each, and returns how many are visible. */
  draw(p, VW, VH, foc, jobs, n) {
    const { f32, i32, ex } = this.n, c = this.c, w4 = c >> 2, fo = w4 + FO;
    let cnt = 0;
    this.images = [];
    for (let i = 0; i < P.LI; i++) f32[fo + i] = p[i];
    f32[fo + F.JFOC] = foc;
    f32[fo + F.JCX] = VW * 0.5;
    f32[fo + F.JCY] = VH * 0.5;
    for (let q = 0; q < n && cnt < 64; q++) {
      const o = q * JOB, kind = jobs[o], type = jobs[o + J.TYPE], m = this.model(kind === 3 ? 0 : kind, type), z = jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11], slot2 = clampSlot(jobs[o + J.TEX]), have = this.tex[slot2], at2 = have ?? this.blank, l0 = have ? this.lod0[slot2] : 4;
      this.matrices(p, jobs, o);
      for (let k = 0; k < JC; k++) f32[fo + F.JB + k] = jobs[o + k];
      const eye = JETS[type].eye;
      f32.set([0, eye[0], eye[1], eye[2], z < 70 ? jobs[o + J.CLEAR] : 0, jobs[o + J.SHIFT], jobs[o + J.MIRROR]], fo + F.JX);
      const S0 = [JS.POS, JS.NRM, JS.UV, JS.MAT, JS.PRT, JS.IDX, JS.RANGE, JS.KEY];
      for (let k = 0; k < 8; k++) i32[w4 + S0[k]] = m.slot[k];
      i32[w4 + JS.VOX] = m.vox;
      for (let l = 0; l < 6; l++) i32[w4 + JS.TEX + l] = at2[Math.min(at2.length - 1, Math.max(0, l - l0))];
      f32[fo + F.JLOD] = l0;
      const hide = jobs[o + J.HIDE], B = fo + F.JBOX;
      ex.jetxf(c, m.nv, hide, kind === 0 && z < 160 ? 1 : 0);
      let x0 = f32[B], x1 = f32[B + 2];
      if (x1 < x0) continue;
      x0 = Math.max(-MG, x0);
      x1 = Math.min(VW + MG, x1);
      const X0 = Math.max(-MG, Math.floor(x0) - 1), X1 = Math.min(VW + MG, Math.ceil(x1) + 2), Y0 = Math.max(-MG, Math.floor(f32[B + 1]) - 1), Y1 = Math.min(VH + MG, Math.ceil(f32[B + 3]) + 2), w = X1 - X0, h = Y1 - Y0;
      if (w <= 0 || h <= 0 || w * h > AREA) continue;
      const S2 = w * h * 4 > SAMPLES ? 1 : 2;
      ex.jetfill(c, hide, X0, Y0, w, h, S2);
      ex.jetlight(c, m.nv, X0 - 130, X1 + 130);
      ex.jetshade(c, VW, VH, X0, Y0, w, h, S2, w, 0, 0);
      const im = new ImageData(w, h);
      im.data.set(this.n.u8.subarray(this.out, this.out + w * h * 4));
      this.images.push(im);
      const t = cnt++ * RECT, R = this.rects;
      R[t] = jobs[o + J.TAG];
      R[t + 1] = w;
      R[t + 2] = h;
      R[t + 3] = X0;
      R[t + 4] = Y0;
      R[t + 5] = f32[B + 4];
    }
    return cnt;
  }
};
var clampSlot = (s) => s >= 0 && s < SLOTS ? s | 0 : 0;

// jets.ts
init_hangar();
init_jetMesh();
import fs from "node:fs";
globalThis.ImageData = class {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }
  width;
  height;
  data;
};
var arg = JSON.parse(process.argv[2] ?? "{}");
var W = arg.w ?? 520;
var H = arg.h ?? 330;
var tod = arg.tod ?? 9.2;
var env = new Env();
env.todAuto = false;
env.setWeather(1, true);
env.tick(0, tod, 1, 1);
env.tod = tod;
env.tick(0, tod, 1, 1);
env.biome.fill(0);
env.biome[0] = 1;
env.sky = solveSky(new Atmosphere(), tod, 1500, env.mie());
var ras = new JetRaster(false);
var rows = arg.rows;
var views2 = arg.views ?? [[2.55, 0.16, 24], [0.62, 0.3, 24], [Math.PI, 1.35, 26], [1.9, -0.22, 24]];
var OW = W * views2.length;
var OH = H * rows.length;
var out = Buffer.alloc(OW * OH * 4);
var slot = 1;
var t0 = performance.now();
var tp = 0;
var td = 0;
var nd = 0;
rows.forEach((r, j) => {
  const kit2 = cleanKit(r.kit), s = r.big === false ? slot++ : 0, t1 = performance.now();
  ras.texture(s, kit2);
  tp += performance.now() - t1;
  if (j === 0) {
    for (const l of [0, 1]) for (let t = 0; t < 6; t++) {
      const m = buildJet(t, l);
      console.log(JETS[t].code, "lod", l, "verts", m.nv, "tris", m.idx.length / 3);
    }
  }
  views2.forEach((v, i) => {
    const [az, el, d] = v, p = new Float64Array(P.SIZE), f = [-Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)], rr = [-f[2], 0, f[0]], l = Math.hypot(rr[0], rr[2]);
    rr[0] /= l;
    rr[2] /= l;
    const u = [rr[1] * f[2] - rr[2] * f[1], rr[2] * f[0] - rr[0] * f[2], rr[0] * f[1] - rr[1] * f[0]];
    p[1] = 1500;
    for (let k = 0; k < 3; k++) {
      p[3 + k] = rr[k];
      p[6 + k] = u[k];
      p[9 + k] = f[k];
    }
    env.fill(p, 0, 1500, f);
    p[P.W] = W;
    p[P.H] = H;
    p[P.FOC] = W * 0.92 * (d > 24.5 ? 1 : 1);
    ras.setEnv(env.sky.lut, p, r.ground ?? [0.06, 0.085, 0.05]);
    const a = new Float32Array(JOB);
    dress(a, 0, kit2);
    a[J.KIND] = r.lod ? 1 : 0;
    a[J.POS] = f[0] * d;
    a[J.POS + 1] = f[1] * d;
    a[J.POS + 2] = f[2] * d + (r.dz ?? 0);
    a[J.Q + 3] = 1;
    a[J.SUN] = 1;
    for (let k = 0; k < 3; k++) a[J.FT + k] = 1;
    a[J.AB] = r.ab ?? 0;
    a[J.NOZ] = 0.16 * (r.ab ?? 0) - 0.05;
    a[J.HIDE] = (~((1 << JETS[kit2.jet].perf[15]) - 1) & 255) << 13;
    a[J.TEX] = s;
    a[J.SWEEP] = kit2.jet === 2 ? SWEEP_MAX * sweepAt(r.mach ?? 0.4) : 0;
    if (kit2.jet === 4) a[J.CANARD] = 0.12;
    if (r.surf) for (let k = 0; k < 5; k++) a[J.SURF + k] = r.surf[k];
    const t2 = performance.now(), n = ras.draw(p, W, H, p[P.FOC], a, 1);
    td += performance.now() - t2;
    nd++;
    const c = [0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = (x - W / 2) / p[P.FOC], Y = (H / 2 - y) / p[P.FOC], dx = f[0] + rr[0] * X + u[0] * Y, dy = f[1] + u[1] * Y, dz = f[2] + rr[2] * X + u[2] * Y, m = Math.hypot(dx, dy, dz);
      if (dy / m > 0) skySample(env.sky.lut, Math.atan2(dx, -dz) - p[P.SZ], Math.asin(dy / m), c);
      else {
        skySample(env.sky.lut, Math.atan2(dx, -dz) - p[P.SZ], 0.01, c);
        const g = Math.min(1, -dy / m * 3);
        for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - g) + [0.03, 0.045, 0.026][k] * g;
      }
      const o = ((j * H + y) * OW + i * W + x) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = film(c[k] * p[P.EX]);
      out[o + 3] = 255;
    }
    if (n) {
      const im = ras.images[0], R = ras.rects, X0 = R[3], Y0 = R[4];
      for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
        const sx = X0 + x, sy = Y0 + y;
        if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
        const o = ((j * H + sy) * OW + i * W + sx) * 4, q = (y * im.width + x) * 4, al = im.data[q + 3] / 255;
        for (let k = 0; k < 3; k++) out[o + k] = out[o + k] * (1 - al) + im.data[q + k] * al;
      }
    }
  });
});
console.log("paint avg", (tp / rows.length).toFixed(1), "ms  draw avg", (td / nd).toFixed(2), "ms total", (performance.now() - t0).toFixed(0));
fs.writeFileSync("/tmp/qa/jets.rgba", out);
fs.writeFileSync("/tmp/qa/jets.txt", `${OW}x${OH}`);
if (arg.atlas) {
  const { paintLivery: paintLivery2 } = await Promise.resolve().then(() => (init_livery(), livery_exports));
  const d = paintLivery2(cleanKit(arg.atlas), 1024), q = Buffer.from(d.buffer);
  fs.writeFileSync("/tmp/qa/atlas.rgba", q);
}
