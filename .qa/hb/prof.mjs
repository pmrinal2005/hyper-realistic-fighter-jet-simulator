// <define:import.meta.env>
var define_import_meta_env_default = {};

// lib.ts
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize } from "node:v8";

// ../../repo/src/game/config.ts
var MULTIPLAYER_ENDPOINT = define_import_meta_env_default.VITE_PATROL_WS ?? "";
var WORLD = 49152;
var N = 2048;
var LOGN = 11;
var TEXEL = WORLD / N;
var CL = 256;
var H_OFF = 420;
var H_SCALE = 0.0625;
var WEATHERS = [
  { name: "Clear Skies", short: "CLEAR", cover: 0.36, dens: 0.75, base: 1900, top: 3e3, cirrus: 0.75, haze: 0.8, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.1, wet: 0, wind: 5 },
  { name: "Towering Cumulus", short: "CUMULUS", cover: 0.51, dens: 1, base: 1500, top: 5e3, cirrus: 0.45, haze: 1.15, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.34, wet: 0, wind: 8 },
  { name: "Misty Overcast", short: "MIST", cover: 0.74, dens: 0.75, base: 1500, top: 2500, cirrus: 0.3, haze: 2.6, mist: 1, rain: 0, snow: 0, storm: 0, turb: 0.08, wet: 0.3, wind: 2 },
  { name: "Rain Squall", short: "RAIN", cover: 0.86, dens: 1.1, base: 1150, top: 3900, cirrus: 0, haze: 3.1, mist: 0.22, rain: 1, snow: 0, storm: 0.1, turb: 0.5, wet: 1, wind: 13 },
  { name: "Thunderstorm", short: "STORM", cover: 0.8, dens: 1.25, base: 1100, top: 7200, cirrus: 0, haze: 2.7, mist: 0.12, rain: 0.85, snow: 0, storm: 1, turb: 1, wet: 1, wind: 19 },
  { name: "Snowfall", short: "SNOW", cover: 0.8, dens: 0.85, base: 1250, top: 3200, cirrus: 0, haze: 3, mist: 0.3, rain: 0, snow: 1, storm: 0, turb: 0.28, wet: 0.15, wind: 7 }
];
var DAY_SECONDS = 1500;
var WEATHER_SECONDS = 150;

// ../../repo/src/game/math.ts
var TAU = Math.PI * 2;
var DEG = Math.PI / 180;
function clamp(x, a, b2) {
  return x < a ? a : x > b2 ? b2 : x;
}
function smooth(a, b2, x) {
  let t = (x - a) / (b2 - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}
function wrapPi(a) {
  a = a % TAU;
  return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
}
function wrapD(d) {
  return d - WORLD * Math.round(d / WORLD);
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

// ../../repo/src/game/atmosphere.ts
var SA = 33;
var SE = 72;
function skyRow(el) {
  const e = clamp(el / (Math.PI / 2), -1, 1);
  const s = e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
  return (s * 0.5 + 0.5) * (SE - 1);
}

// ../../repo/src/game/biomes.ts
var NB = 20;
var b = (name, short, climate, cat, sw, at, TMCGL, isa, hum, dust, water, x = {}) => ({
  name,
  short,
  climate,
  cat,
  sw,
  at,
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

// ../../repo/src/game/worldgen.ts
var M = 1024;
var CELL = WORLD / M;
var cM = NB + 1;
var cC = NB + 2;
var cN = NB + 3;
var cD = NB + 4;
var K = NB + 5;
var RC = N / CL;
var RM = M / CL;

// ../../repo/src/game/bake.ts
var LEVELS = 7;
var CF = 512;
var CN = 256;
var CH = 24;
var CTILE = WORLD / 2;
var LN = 128;

// ../../repo/src/game/env.ts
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
function sunState(tod) {
  const H = (tod - 12) * 15 * DEG;
  const el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H));
  const az = Math.atan2(-Math.cos(DEC) * Math.sin(H), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H));
  const moonEl = -el * 0.85 + 7 * DEG, useMoon = el < -1.2 * DEG;
  const e = useMoon ? moonEl : el, a = useMoon ? az + Math.PI : az;
  return { el, az, moonEl, moonI: 0.05 * smooth(-1.2 * DEG, -9 * DEG, el), useMoon, dir: [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] };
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
      p[P.AM + k] = (s.amb[k] * (1 - ds) + g * [0.97, 1, 1.04][k] * ds) * ex * dim * 2.2 + fl * [0.62, 0.68, 0.85][k];
      p[P.AG + k] = (s.sun[k] * Math.max(0, dir[1]) + s.amb[k]) * 0.16 * ex;
      p[P.CC + k] = s.cloudSun[k] * ex;
      p[P.FG + k] = 1 - 0.42 * oc - 0.24 * w.storm * under + fl * 0.35;
      p[P.FP + k] = this.flashPos[k];
    }
    const bm = this.biome, bounce = blend(bm, BF.BOUNCE), day = smooth(-2 * DEG, 14 * DEG, sun.el) * (1 - oc);
    for (let k = 0; k < 3; k++) {
      p[P.AM + k] = p[P.AM + k] * (1 + [-0.04, 0, 0.055][k] * day) + p[P.AG + k] * bounce;
      p[P.LC + k] *= 1 + [0.09, 0.02, -0.05][k] * (1 - over);
      p[P.FG + k] *= 1 + (blend(bm, BF.HR + k) - 1) * 0.9;
    }
    const am = lum(p.subarray(P.AM, P.AM + 3));
    for (let k = 0; k < 3; k++) p[P.AM + k] = (p[P.AM + k] + (am * [1.02, 1, 1.04][k] - p[P.AM + k]) * 0.46 * day) * (1 + 0.2 * day);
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

// ../../repo/src/game/native.gen.ts
var I = { "HM": 0, "AL": 7, "EM": 14, "MT": 21, "DET": 28, "BLM": 31, "BN": 32, "BC": 33, "WAVES": 34, "WISP": 35, "MAXC": 36, "LGT": 37, "BX": 39, "TONE": 40, "WTAB": 41, "BY": 42, "BW": 43, "LUT": 44, "RCL": 45, "DIST": 46, "INVD": 47, "DTEX": 48, "CAMK": 49, "LEV": 50, "SKIP": 51, "KINV": 52, "SLOPE": 53, "COSR": 54, "SECR": 55, "FOG": 56, "COLA": 57, "ROWLO": 58, "ROWHI": 59, "ROWT": 60, "DEP": 61, "FLAG": 62, "WI": 63, "WH": 64, "WW": 65, "COL": 66, "WF": 67, "WS": 68, "CT": 69, "CZ": 70, "SK": 71, "EROW": 72, "EFR": 73, "RE": 74, "CLD": 75, "CLZ": 76, "SKY": 77, "POL": 78, "IDP": 79, "TDP": 80, "K": 81, "CS": 82, "RL0": 83, "NR": 84, "RB": 85, "STRIDE": 86, "NL": 87, "POLE": 88, "DS": 89, "NC": 90, "CELA": 91, "CLO": 92, "CHI": 93, "SKYE": 94, "HZE": 95, "GU": 96, "GV": 97, "GQ": 98, "OUT": 99, "VOL": 100, "OCC": 103, "THR": 104, "AMB": 105, "CIR": 106, "GC": 107, "GZ": 108, "GM": 109, "GS": 110, "GJ0": 111, "GNJ": 112, "GR0": 113, "GNR": 114, "GNA": 115, "GAZ": 116, "GSL": 117, "MWAY": 118, "GEN": 119, "TMPC": 120, "RAYS": 121, "BH": 122, "FLT": 123, "PITCH": 122, "W1": 124, "W2": 125, "WY": 126, "LC": 127 };
var F = { "VS": 124, "US": 125, "HMAX": 126, "AZ0": 127, "C0": 128, "HZI": 129, "HZF": 130, "HZT": 131, "DX": 132, "DY": 133, "DZ": 134, "VB": 135, "VF": 144, "VW": 145, "VH": 146, "GDX": 147, "GDY": 148, "GDZ": 149, "GUS": 150, "GVS": 151, "PXS": 152, "PYS": 153, "MWK": 154, "GEX": 155, "JB": 124, "JBOX": 172, "JFOC": 177, "JCX": 178, "JCY": 179, "JSUN": 180, "JLOD": 183, "JX": 184 };
var SIMD = "AGFzbQEAAAABbQpgA39/fwBgCH99fX9/f39/AGAEf39/fwBgBX9/f39/AGAHf39/f39/fwBgCH9/f39/f39/AGAHf319fX19fwBgE39/f39/f39/fX19fX19f39/f38AYAt/f39/f39/f39/fwBgBX9/e3t7AXsCEgEDZW52Bm1lbW9yeQIBAYCAAQMcGwABAAICAwIDBAIEBQIABgMAAwUCBwIEAggACQQFAXABAQEGCAF/AUGAgAILB9IBFw9fX3N0YWNrX3BvaW50ZXIDAAdjb2x1bW5zAAAFY2VsbHMAAgVzaGFycAADB2ZsYXRtYXAABARncmlkAAUGZGlsYXRlAAYEdHVybgAHBXBsYWNlAAgEc2VhbQAJBHdhcnAACgRncm93AAsJc2t5YmxvY2tzAAwJc2t5ZGlsYXRlAA8GbWlycm9yABAGc3ByZWFkABEFZnJvc3QAEgNsYXkAEwRibGl0ABQFamV0eGYAFQdqZXRmaWxsABYIamV0bGlnaHQAFwhqZXRzaGFkZQAYCtLBBBvoeC4DfwF7AX8BfSB/AnsJfwF7AX8BfQF7AX8FewJ9Cn8BfQF7An8CfAZ9Dn8BfQR/A30BfwF9A3wEfQJ/AXsEfQF/Bn0JfwF7BH0DewF9AXsCfQR/AnsBfQF7BX0GeyOAgICAAEGQBGsiAySAgICAAAJAIAEgAk4NACAA/QkCnAUgAEGYBWoiBCAAQZQFaiIFIAD9XAKQBf1WAgAB/VYCAAL95gEhBkMAAIA/IAAoAsgCIgeylSEIIAAoAswCIQkgACgCmAIhCiAAKAKcAiELIAAoApQCIQwgACgCsAIhDSAAKAK0AiEOIAAoAqwCIQ8gACgC7AEhECAAKALoASERIAAoAuQBIRIgACgC2AIiEyAAKAL8AyIUIAFqbEECdCAAKALUAiIVQQJ0IhZrIhdBBGohGCAAKALkAiIZQQJ0IRogACgCvAIiG0EEaiEcIBlBBHQhHSAAKALAAiIeQRBqIR8gE0ECdCEgIBlBfmohISAAKALQAiIiQX9qISMgACgC3AIiJEF/aiElIAAoAvQBIBZqISYgFSATakF/aiEnIAAoArABIAAqAoQI/ABBkARsaiEoIAD9CQKMCCEpIAD9CQKICCEqIAAoAuACISsgAEHQBGohLCAAQcwEaiEtIABB3ARqIS4gAEHYBGohL0EAIBVrQQJ0ITADQAJAIBAgAUECdCIxaigCACIyIBEgMWooAgAiM0gNAP0MAAAAAAAAAAAAAAAAAAAAACI0IAYgEiABQQR0aiI1QQhqKgIAIjYgNvwAIhZBHyAWQR9IGyIWspP9EyI3ICggFkEEdCI4aiIW/QAEoAQgFv0ABJAEIjn95QH95gEgOf3kASA3IBb9AAQQIBb9AAQAIjn95QH95gEgOf3kASI5/eUBICr95gEgOf3kAf3mASI5IDn9DI/CdT4K1yM/AAAAAAAAAAAiOv3mASI7/R8AIDv9HwGSIDn9HwJDj8L1PZSS/RMiOf3lASAA/QkCsAf95gEgOf3kASA0/esBIjz9HwAgPP0fAZIgPP0fApIiNkOrqqo+lP0gACA2Q5NfrD6U/SABIDZDY8mvPpT9IAIgPP3lASAp/eYBIT0gNSoCACE+IDVBBGoqAgAhPwJAIDMgB20gCWsiFkEAIBZBAEobIhYgIyAyIAdtIAlrQQFqIkAgIyBASBsiQUoNACAIIAGylCI2ICUgNvwAIkAgJSBASBsiQrKTIjb9EyE5IAogFkEDdGohQCAMIBZBBHQiQ2ohRCALIENqIUUgQSAWa0EBaiFDIA8gFiBCICJsaiJBQQR0IkZqIUcgDiBGaiFGIA0gQUEDdGohQSAPIBZBACBCQQFqIkIgQiAkRhsgJSBCICUgQkgbICsbICJsaiIWQQR0IkJqIUggDiBCaiFJIA0gFkEDdGohQkEAIRYDQCBEIBZqIEggFmr9AAQAIEcgFmr9AAQAIjv95QEgOf3mASA7/eQB/QsEACBFIBZqIEkgFmr9AAQAIEYgFmr9AAQAIjv95QEgOf3mASA7/eQB/QsEACBAIEIqAgAgQSoCACJKkyA2lCBKkjgCACBAQQRqIEJBBGoqAgAgQUEEaioCACJKkyA2lCBKkjgCACBBQQhqIUEgQEEIaiFAIEJBCGohQiAWQRBqIRYgQ0F/aiJDDQALCyA9IDz95AEhSyAAKALUASJMIDNBAnQiTWoqAgAhSiAAKwOICiFOIAArA4AKIU8gACoC8AchUCAAKgL8BSFRIAAqAogEIVIgACoChAQhUyAAKgKABCFUIAAqAvgHIVUgACgCxAIhViAAKAKgAiFXIAAoAvgBIUUgACgCpAIhWCAAKAL0ASFZIAAoAtABIUEgACgCzAEhWiAAKALIASFbIAAoApABIVwgACgCxAEhXSAAKALAASFeIAAoArwBIV8gACgCuAEhYEMAACBAITZBgQEhQAJAA0AgQCEWIDYgSpQgU5IgXCBSIDYgP5STQ6uqKjuUQwAAgESS/ABBCXRBgPwDcWogNiA+lCBUkkOrqio7lEMAAIBEkvwAQf8AcUECdGoqAgBfDQEgNkMAAMBDkiI2IFFeDQEgFkF/aiFAIBYNAAsLQQAhYUEAIUcCQCA2QwAAwMOSIjZDAAAgQF0NACBBIDaRQzMzk0CU/AAiFkH/ByAWQf8HSBtBAnRqKAIAIUcLIDMhQAJAIEcgVk4NACAAKAKMASFiIExBBGohY0MAAAAAITZDAACAPyFkQQAhYUEBIWVB/w8hRkELIUlBfyFmIDMhQEEAIWdBACFoQQAhSEMAAAAAIWlDAAAAACFqA0AgaiFrIDYhUSBoIWwgSiFtAkAgZiBbIEdqLQAAIhZGDQBDAACAP0EBIBZ0IkGylSFkQX9BCyAWayJJdEF/cyFGIEFBf2qzQwAAAD+UIWkgACAWQQJ0aigCACFIIBYhZgtDAAAAACE2AkAgSCBOIGm7Im4gXiBHQQJ0IhZqKgIAIkogP5S7oKEgZLsib6IicPwCIkFBAWogRnEiQkF8cSBJdCBCQQN0QRhxciJCIE8gbqEgSiA+lLugIG+iIm78AiJDQQFqIEZxIkRBAnRBYHEgREEHcXIiRHJBAXRqLwEAsyBIIEIgRiBDcSJDQQJ0QWBxIENBB3FyIkNyQQF0ai8BALMicZMgbiBunaG2IkqUIHGSIEggRCBGIEFxIkFBfHEgSXQgQUEDdEEYcXIiQXJBAXRqLwEAsyBIIEEgQ3JBAXRqLwEAsyJykyJzIEqUIHKSIkqTInQgcCBwnaG2lCBKkkMAAIA9lEMAANLDkiJKQwAAAABdImgNACBKITYgZg0AIEohNiBgIBZqKgIAImpDAIC7RGANACBKITYgc4sgcSByk4uSQwAA0kOWQwAA0MGSInFDAAAAAF8NACBxQ5MaWjiUIGpDNIC3upRDZmYGQJJDAACAP5aUIGIgUiBqID+Uk0OWlpY+lEMAAIBHkiI2Q2ZmRkCU/ABBCHRBgP4DcWogaiA+lCBUkkOWlpY+lEMAAIBHkiJxQ2ZmRkCU/ABB/wFxaiwAALJDzczMPpQgYiA2/ABBCHRBgP4DcWogcfwAQf8BcWosAACykpQgSpIhNgsCQAJAAkAgNiBdIBZqIkEqAgCTIF8gFmoqAgAiapQiNiBtYA0AAkAgZ0UNACBhQf8ASg0AAkACQCBRQwAAgD9fDQBDAACAvyBRlUMAAABAkiFRDAELIFFDAACAv2ANAEMAAIC/IFGVQwAAAMCSIVELIFcgYUECdCJCaiBAQX9qIkM2AgAgWCBCaiBRQwAAAECSIFCUIEOykzgCACBhQQFqIWELAkAgbUMAAAAAXw0AIFUgQSoCAJMgapQgbV0NBQtBACFnIEdBA3ENASBaIEdBAXRqLwEAIkFBA0kNAUEAIWcgQUEAIGAgFmoqAgAiSkMAAMNDkiBKIG1DAAAAAF0bIG2UIFOSIFwgUiBKID+Uk0Orqio7lEMAAIBEkvwAQQl0QYD8A3FqIEogPpQgVJJDq6oqO5RDAACARJL8AEH/AHFBAnRqKgIAXiJlGyBHaiFHIG0hSgwCCyBzQwAAAABfQQJBAyB0QwAAAABeGyBziyB0i14bQQR0IGZBAXRyIGwgSkMAAAAAXXJBAXFyIUMgQCAyIEAgMkobIUQCQAJAIGVFDQAgWSBAQQJ0IkJqIUEgYyBCaiFCIGAgFmoqAgAhUQJAA0AgQSBROAIAIEUgQCIWaiBDOgAAIEQgFkYNASAWQQFqIUAgQUEEaiFBIEIqAgAhSiBCQQRqIUIgSiA2XkUNAAsLIBZBAWohQAwBCyBqIGuTIXEgWSBAQQJ0IhZqIUEgYyAWaiFCQwAAgD8gNiBRk5UhciBMIBZqKgIAIUoCQANAIEFDAACAPyBxIEogUZOUIHKUIGuSlTgCACBFIEAiFmogQzoAACBEIBZGDQEgFkEBaiFAIEFBBGohQSBCKgIAIUogQkEEaiFCIEogNl8NAAsLIBZBAWohQAsgQCAySg0DIEwgQEECdGoqAgAhSkEAIWVBASFnDAELQQAhZSBtIUoLIEdBAWoiRyBWSA0ACyA2IG1dDQAgYUH/AEoNAAJAAkAgNkMAAIA/Xw0AQwAAgL8gNpVDAAAAQJIhNgwBCyA2QwAAgL9gDQBDAACAvyA2lUMAAADAkiE2CyBXIGFBAnQiFmogQEF/aiJBNgIAIFggFmogNkMAAABAkiBQlCBBspM4AgAgYUEBaiFhCyAAIGE2AvABQQAhdQJAAkACQCAzIEBOInYNACAsIC0gAP1cAsgE/VYCAAH9VgIAAiF3ID9Dq6oqPZQhUyA+Q6uqKj2UIXMgACoCgAQieEMAAMBHkiF5IAAqAvwFIkpD7FE4P5QhdEMAAIA/IAAqAvQHlSF6IAAqAoAGIXsgACgCzAIhfCAAKgL4BiF9IAArA4gKIXAgACsDgAohbiAAKgLEBCF+IAAqAsAEIX8gACoCvAQhgAEgACoCiAQhgQEgACoChAQhggEgACgC/AEhgwEgACgC+AMhYiAAKAKEAiGEASAAKAKAAiGFASAAKAKQAiGGASAAKAKMAiFfIAAoAnghhwEgACgCdCGIASAAKAJwIYkBIAAoAuABIYoBIAAoApwCIYsBIAAoAogCIVkgACgC+AEhYCAAKALcASFjIAAoAtQBIVogACgC9AEhYUMAAAAAIVIgACoCpAUiNkMzMzNAlEMAAAAAIDZDj8L1PF4b/RMhjAFDAACAPyFpQwAAgD8gSpUhjQEgACoCqAUijgFD7FG4PpQhjwFDAACAPyAAKALIArKVIZABIDZDzcxMQJRDzczMP5L9EyGRAUMoa27OIWRBACFcQf8PIUJBCyFIQX8hRkEAIV5BACF1QQAhSUEAIUxBACFWQwAAAAAhVCA0IZIBIDQhkwEgLiAvIAD9XALUBP1WAgAB/VYCAAIgjgFDmpmZvpRDAACAP5IilAH9E/3mASKVASE5IDMhQwNAIGEgQ0ECdCJEaioCACE2AkAgYCBDai0AACJnQQF2QQdxIhYgRkYNAEF/QQsgFmsiSHRBf3MhQiAWQRd0QYCAgPwDc74haSAAIBZBAnRqIkEoAlQhViBBKAI4IUwgQSgCHCFJIEEoAgAhXCAWIUYLQYCAcCBGdEGAgBBqIhYgcCA2IFOUu6FEAAAAAAAAIEGiRAAAAAAAADhDoL2nIltqIUEgFiBuIDYgc5S7oEQAAAAAAAAgQaJEAAAAAAAAOEOgvaciXWohFgJAAkAgQ0EBaiJmIEBODQAgYSBmQQJ0aioCACA2k4shagwBCyA2QwrXozyUIWoLIEEgRnYhRSAWIEZ2IUcgXyBEaiJoQQA2AgACQAJAIGdBAXFFDQAgXCBHQRN2IhZBAWogQnEiQUECdEHg/wNxIEFBB3FyIkEgRUETdiJlQQFqIEJxImxB/P8AcSBIdCBsQQN0QRhxciJsckEBdGovAQCzInEgXCBsIBYgQnEiFkECdEHg/wFxIBZBB3FyIhZyQQF0ai8BALMiSpMiciBHQf//H3GzQwAAADaUIlGUIEqSIEVB//8fcbNDAAAANpQia5QgXCBBIGUgQnEiZUH8P3EgSHQgZUEDdEEYcXIiZXJBAXRqLwEAsyJQIFwgFiBlckEBdGovAQCzIm2TIlUgUZQgbZJDAACAPyBrkyKWAZSSQwAAgD2UQwAA0sOSIpcBIGlDq6oqu5QgNiB6lCBxIEogbZMiSiBQkpMgUZQgSpIiSiA+lCByIGuUIFUglgGUkiJRID+UkouUIFEgPpQgSiA/lJOLIGogNkOPwnU9lJaUkpRDj8L1vJKVQwAAAD+SIkpDbxKDO18NACCFASBeQQJ0IhZqIJcBjEMK1yM8IJcBQwAAAABdGzgCACCDASAWaiBDNgIAIIQBIBZqIEpDAACAP5Y4AgAgXkEBaiFeIEpD2/l+P2ANAQsgWiBEaioCACJxIDZDK4moM5SSIDaUIIIBkiFKAkAgNiBSXw0AIIEBIDYgP5STIWsgNiA+lCFSIDZDuB6FP5QhckMAAAAAIVECQCBKIAAqArAFIm1gDQAgbSBKkyAAKgLABEOuR+E9l5UhUQsgckMAAEBBkiFQIAAoApQBIhYga0MAAMBHkiAAKgLEBZIgACoCxAQgUZSSQ6uqqjuUQwAAAL+SInL8AEEHdCJlQYABakGA/wBxImwgeSBSkiAAKgLABZIgACoCvAQgUZSSQ6uqqjuUQwAAAL+SIlH8ACJXQQFqQf8AcSJYckEYbGpDAAAAACBKIG2TQwAAwEGUIAAqArQFIG2TlSJtQwAAuEGWIG1DAAAAAF0b/AAiQWotAACzIBYgbCBXQf8AcSJXckEYbGogQWotAACzIm2TIFEgUY+TIlGUIG2SIBYgZUGA/wBxImUgWHJBGGxqIEFqLQAAsyAWIGUgV3JBGGxqIEFqLQAAsyJtkyBRlCBtkiJRkyByIHKPk5QgUZJDg4CAO5RDAACAP5MgACoCuAVDuB4FP5RDj8L1PpJDAACAP5aUQwAAgD+SIJQBlP0TIHf95gEhkwECQCB7QwAAAABfDQAglQEhOQJAIAAqAoAG/AAiQUEBSA0AIFIgeJIhbSAAIRYglQEhOQNAQwAAgD8gSiAWQYgGaioCAJMiUSBRlCBtIBZBhAZqKgIAkyJRIFGUkiBrIBZBjAZqKgIAkyJRIFGUkiAWQZwGaioCAJRDAACAP5KVIlEgUZT9EyAWQZgGaiAWQZQGaiAWQZAGav1cAgD9VgIAAf1WAgAC/eYBIDn95AEhOSAWQRxqIRYgQUF/aiJBDQALCyBQIDZDAABIQpIiUl9FDQELIFAhUgsCQCBKIGSTi0MAAAxCXw0AIIoBQwAAAAAgSkMOdFo7lCJRQwrXT0GWIFFDAAAAAF0bIlH8AEEEdGoiFkEQav0ABAAgFv0ABAAiO/3lASBRIFGPk/0T/eYBIDv95AEhkgEgSiFkCyBJIEVBE3YiFkEBaiBCcSJBQfwPcSBIdCBBQQJ0QQxxciJBIEdBE3YiZUEBaiBCcSJsQQJ0QfA/cSBsQQNxciJsckECdGogSSBBIGUgQnEiZUECdEHwP3EgZUEDcXIiZXJBAnRqIEkgbCAWIEJxIhZB/A9xIEh0IBZBAnRBDHFyIhZyQQJ0aiBJIBYgZXJBAnRq/VwCAP1WAgAB/VYCAAL9VgIAAyA5/Q0ABAEFAgYDBwgMCQ0KDgsPIjv9iQEgR0ELdkH/AXFB//8DbEGAAmr9ESI8/boBQYACIEVBC3ZB/wFxIhZr/RH9tQEgO/2KASA8/boBIBb9Ef21Af2uAf36ASI8/QwAAIA3AACANwAAgDcAAIA3/eYBITsgYyBEaioCACFtQwAAAAAhcgJAAkAgViBFIFRDAIAiRZT8ACIWa0ETdiBCcSJBQQN0QThxIEcgFmpBE3YgQnEiFkEHcXIgQUH4P3EgSHRyIBZBA3RBwP8DcXIiR2otAAAiFkHYAUkNAEMAAIA/IWtDAAAAACFRIBZBqX5qs0Px8PA8lEMAAIA/liJyQwAAAABeRQ0AQQEhQUMAAAAAIVQMAQtBACFBAkAgbSA2lCJrQwCAu0ZgRQ0AQwAAgD8ha0MAAAAAIVEMAQsgiQEgiAEgFkGlAUkbIVcgSkMAgZVHlPwAImVBACBlayJsQQAgZ0EEdiJFQQNGGyBFQQJGGyBbQQVsaiFnIGxBACBFQQFGGyBlIEUbIF1BBWxqIWUgNiB6lCBqIDZDzcxMPZSWQwAAAD+Ul0OamZk+lLxBF3ZB/wFxIUUghwEgiQEgFkE6SSJbGyFsAkACQCBrQwCgDEZgRQ0AQwAAgD8hakMAAAAAIVRDAAAAACFRDAELAkACQCBFQf8ASQ0AIGxBf0EUIEVBgX9qIl1BBSBdQQVJGyJdQQF0a3RBgIDAAGpBA25qIGcgXUETaiJYdkF/QQkgXWsiXXRBf3MimAFxIF10aiBlIFh2IJgBcWotAACzIVEMAQsgZUELdkH/AXEiXSBsIGdBCnYiWEGABGpBgPwPcWoimAEgZUETdiKZAUEBakH/A3EimgFqLQAAbEGAAiBdayKbASCYASCZAUH/A3EimQFqLQAAbGogZ0ELdkH/AXEimAFsIF0gbCBYQYD8D3FqIlggmgFqLQAAbCCbASBYIJkBai0AAGxqQYACIJgBa2xqs0MAAIA3lCFRCyBrQ7oD6biUQwAAgD+SIlBDXylLPJQgUUMAAADDkiJUlCFRAkACQCBFQYIBSQ0AIGxBf0EUIEVB/n5qIl1BBSBdQQVJGyJdQQF0a3RBgIDAAGpBA25qIGdBA3YgXUETaiJYdkF/QQkgXWsiXXRBf3MimAFxIF10aiBlQQN2IFh2IJgBcWotAACzIVUMAQsgZUEOdkH/AXEiXSBsIGdBDXYiWEGABGpBgPwPcWoimAEgZUEWdiKZAUEBakH/A3EimgFqLQAAbEGAAiBdayKbASCYASCZAUH/A3EimQFqLQAAbGogZ0EOdkH/AXEimAFsIF0gbCBYQYD8D3FqIlggmgFqLQAAbCCbASBYIJkBai0AAGxqQYACIJgBa2xqs0MAAIA3lCFVCyBRQwAAgD+SIWogUEMkl/87lCBVQwAAAMOSlCFRCyCHASBXIFsbIVsCQAJAIGtDAABhRWANACBnQQJ0IWwgZUECdCFdAkACQCBFQf0ASQ0AIFtBf0EUIEVBg39qIldBBSBXQQVJGyJXQQF0a3RBgIDAAGpBA25qIGwgV0ETaiJYdkF/QQkgV2sibHRBf3MiV3EgbHRqIF0gWHYgV3FqLQAAsyFQDAELIF1BC3ZB/wFxIlcgWyBsQQp2IlhBgARqQYD8D3FqIpgBIF1BE3YiXUEBakH/A3EimQFqLQAAbEGAAiBXayKaASCYASBdQf8DcSJdai0AAGxqIGxBC3ZB/wFxImxsIFcgWyBYQYD8D3FqIlggmQFqLQAAbCCaASBYIF1qLQAAbGpBgAIgbGtsarNDAACAN5QhUAsgUEMAAADDkiBrQwLQfLaUQ4nSXjySlCBqkiFqDAELIGtDAECcRV8NAAJAAkAgRUGBAUkNACBsQX9BFCBFQf9+aiJdQQUgXUEFSRsiXUEBdGt0QYCAwABqQQNuaiBnQQJ2IF1BE2oibHZBf0EJIF1rIl10QX9zIldxIF10aiBlQQJ2IGx2IFdxai0AALMhUAwBCyBlQQ12Qf8BcSJdIGwgZ0EMdiJXQYAEakGA/A9xaiJYIGVBFXYimAFBAWpB/wNxIpkBai0AAGxBgAIgXWsimgEgWCCYAUH/A3EimAFqLQAAbGogZ0ENdkH/AXEiWGwgXSBsIFdBgPwPcWoibCCZAWotAABsIJoBIGwgmAFqLQAAbGpBgAIgWGtsarNDAACAN5QhUAsga0NvEoM5lEMAAKC/kiBrQ5qri7iUQ1+YzD+SIGtDAKAMRl0bQ5+rLTyUIFBDAAAAw5KUIGqSIWoLAkAga0MAAC9EYA0AIGdBD2whZyBlQQ9sIWUCQAJAIEVB+wBJDQAgW0F/QRQgRUGFf2oiRUEFIEVBBUkbIkVBAXRrdEGAgMAAakEDbmogZyBFQRNqImx2QX9BCSBFayJFdEF/cyJncSBFdGogZSBsdiBncWotAACzIVAMAQsgZUELdkH/AXEiRSBbIGdBCnYibEGABGpBgPwPcWoiXSBlQRN2ImVBAWpB/wNxIldqLQAAbEGAAiBFayJYIF0gZUH/A3EiZWotAABsaiBnQQt2Qf8BcSJnbCBFIFsgbEGA/A9xaiJsIFdqLQAAbCBYIGwgZWotAABsakGAAiBna2xqs0MAAIA3lCFQCyBQQwAAAMOSIGtD/ymGt5RDNIA3PJKUIGqSIWoLQ83MzD0gaiBqQ83MzD1dGyFrCyA8/QyCAYEvggGBL4IBgS+CAYEv/eYBIDv95gH9DAAAAAAAAAAAAAAAAAAAAAAiPSBRQ5qZGT6UQwAAgD+S/SAAIFFD7FE4PZRDAACAP5L9IAEgUUO4HgW+lEMAAIA/kv0gAv3mASBrQ4XrUT+UQ+xROD6S/RMgkwH9DClcjz/Xo3A/7FE4PwAAAAD95gFDAACAPyA7/R8DQw502juUIlGTQwAAAACXQylcDz6U/RP95gEgOf3kAf3mASBrIFGU/RMgkwH95gH95AH95gEhPAJAIH1DAAAAAF8NACBMIEdqLQAAsyJRQ4OAgDuUImtDAAAAAF8NAAJAAkAgFkHRAEkgQXINACBRQ/3GkzuUIWogUUNrms05lCBrIGuUIlGUIVAgUUM9Ctc+lCFRIJEBIZwBDAELIFFDPMiKOpQhUCBRQ61XHzuUIVEgayFqIIwBIZwBCyA9IGr9IAAgUf0gASBQ/SACIJwB/eYBIDz95AEhPAsgkgEgNkM7qri/lP0T/eYB/QwAAKDCAACgwgAAoMIAAKDC/esBIj0gPf1oIpwB/eUBIj39DCQUoT0kFKE9JBShPSQUoT395gH9DAiZZz4ImWc+CJlnPgiZZz795AEgPf3mAf0MOvcxPzr3MT869zE/OvcxP/3kASA9/eYB/QwAAIA/AACAPwAAgD8AAIA//eQBIJwB/fgBQRf9qwH9DAAAgD8AAIA/AACAPwAAgD/9rgH95gEhPUMAAIA/IG2VIVECQAJAIEFFDQAgaCByIFEgcZQibUMAAIA/kiJrIGuUImogapQga0PXo3A/lJRDppvEPJIgOyA7/eYB/R8BQ6LnuzaUkkPsUXg/lpQiayA9/R8BlDgCACCGASBEaiBxjEOmm0Q7lzgCACBiIERqIEo4AgAgPEMAAIA/IGuT/RP95gEhPEEBIXVDAACAPyB/IG2TIkqVInEggAEgUSA+lJMia5QiaiBqlCBxIFEgP5QgfpIiUZQicSBxlJIicUMAAKVDlEMAAABBYA0BIEpDAAAAAF8NASA8IHJDAACAPyBrIIABlCBKIH+UkiBRIH6UkiBrIGuUIEogSpSSIFEgUZSSkZWTIkogSpQiUSBRlCBKQ1K4oEKUlEN56eY/kiBxQ3AL7sOUQwAAoMKXIkr8ACBKIEqPXWsiFkEXdEGAgID8A2q+lCBKIBaykyJKQyQUoT2UQwiZZz6SIEqUQzr3MT+SIEqUQwAAgD+SlCBtjEPsUbg9l5VDAACAQZaU/RMgkwH95gH95AEhPAwBCyCOAUPNzEw9Xw0AIGggjwEgPf0fAZQgUSBxlEMAAIA/kiJKIEqUIlEgUZQgSpRDzcxMPZKUOAIAIIYBIERqIHGMQwrXIzyXOAIAIGIgRGpBADYCAAsgPCBL/eUBID395gEgS/3kASE7AkAgNiB0Xw0AIIsBIEOyIJABlCJK/AAgfGtBBHRqIhb9AAQAITwgFkEQav0ABAAhPSBoIGgqAgBDAACAPyA2IHSTQ3sJbUCUII0BlEMAAIA/liI2IDaUQwAAQEAgNiA2kpOUIjaTlDgCACA8IDv95QEgPSA8/eUBIEogSo+T/RP95gH95AEgNv0T/eYBIDv95AEhOwsgWSBDQQR0aiA7/QsEAAsgZiFDIGYgQEcNAAsgXkUNACBeQQFIDQEgLCAtIAD9XALIBP1WAgAB/VYCAAIhnQEgACoC/AUiSkPsUTg/lCGCASAAKgKABiF4IAAoAswCIYkBIAAoAvQDIV0gACgC8AMhXyAAKwOICiFwIAArA4AKIW4gACoCpAUhngEgACoCxAQheiAAKgK8BCF+IAAqAogEIYABIAAqAoAEIY4BIAAoAvgDIWAgACgCkAIhTCAAKAKMAiFZIAAoAoQCIWMgACgCgAIhWiAAKAKcAiF1IAAoAogCIVsgACgC/AEhVyAAKAKIASFDIAAoAvgBIVggACgC2AEhYiAAKALUASGGASAAKAL0ASGHASAAKgKgBSI2QwAAAD+U/RMgNkOamZk/lP0gAf0MAACARwAAgEcAAIBHAACAR/3kASGfAUMAAIA/IEqVIaABIAAqAqwFIkpDCtejPJQheSBKQ83MzD+UIXsgNkOY3VM+lCGhASA2QwAAQECUIaIBIDZDUrgeP5QhgQFDAACAPyAAKALIArKVIaMBIEpDUrgeP5RDw/Wov5IhjQEgNkMAAIBAlEMAAIBIkiGkASBKQwAAQD+UQ83MzD6SIZAB/QwAAIBHAAAAAAAAAAAAAAAAIDZDMzMTQJRDAACAR5L9IAEhpQEgACoCwAQif0PNzEw9l/0TIaYBID+MIZQBIAAoAuAB/QAEACGnAUEAIUhDAAAAACF9IC4gLyAA/VwC1AT9VgIAAf1WAgACIqgBITn9DAAAAAAAAAAAAAAAAAAAAAAikgEhnAEgkgEhqQFDAAAAACFUQwAAAAAhVQNAIIABIIcBIFcgSEECdCJJaigCACJHQQJ0IkJqKgIAIjYgP5STIWsgNiA+lCCOAZIhUUF/QQsgWCBHai0AAEEBdkEHcSJEayJGdEF/cyFFAkAgNiB9Xw0AIAAoApQBIhYga0MAAMBHkiAAKgLEBZIgACoCxAQgACoCsAUiSiAAKgLABEOuR+E9l5VDAAAAACBKQwAAAABeGyJxlJJDq6qqO5RDAAAAv5IibfwAQQd0ImZBgAFqQYD/AHEiXCBRQwAAwEeSIAAqAsAFkiAAKgK8BCBxlJJDq6qqO5RDAAAAv5IicfwAImhBAWpB/wBxImdyQRhsakMAAAAAIEpDAADAwZQgACoCtAUgSpOVIkpDAAC4QZYgSkMAAAAAXRv8ACJBai0AALMgFiBcIGhB/wBxImhyQRhsaiBBai0AALMiSpMgcSBxj5MicZQgSpIgFiBmQYD/AHEiZiBnckEYbGogQWotAACzIBYgZiBockEYbGogQWotAACzIkqTIHGUIEqSIkqTIG0gbY+TlCBKkkODgIA7lEMAAIA/kyAAKgK4BUO4HgU/lEOPwvU+kkMAAIA/lpRDAACAP5L9EyE7IDZDuB6FP5RDAABAQZIhbQJAAkAgeEMAAAAAXw0AIKgBITkCQCAAKgKABvwAIkFBAUgNACAAIRYgqAEhOQNAQwAAgD8gUSAWQYQGaioCAJMiSiBKlCAWQYgGaioCACJKIEqUkiBrIBZBjAZqKgIAkyJKIEqUkiAWQZwGaioCAJRDAACAP5KVIkogSpT9EyAWQZgGaiAWQZQGaiAWQZAGav1cAgD9VgIAAf1WAgAC/eYBIDn95AEhOSAWQRxqIRYgQUF/aiJBDQALCyBtIDZDAABIQpIifV9FDQELIG0hfQsgOyCdAf3mASGSASBfIGtDq6qqO5RDAOB/RJIiSvwAIkFBCHRBgAJqQYD+A3FBBHQiZmoiXCBRQ6uqqjuUQwDgf0SSIm38ACJoQf8BcUEEdCIWav0ABAAiPCBfIEFBDHRBgOA/cSJnaiJlIGhBAWpB/wFxQQR0IkFq/QAEACBlIBZq/QAEACI9/eUBIG0gbY+T/RMiO/3mASA9/eQBIj395QEgXCBBav0ABAAgPP3lASA7/eYB/eQBIEogSo+T/RMiPP3mASA9/eQBIj1DAAAAAP0gAyGcASBdIGZqImYgFmr9AAQAIpMBIF0gZ2oiXCBBav0ABAAgXCAWav0ABAAid/3lASA7/eYBIHf95AEid/3lASBmIEFq/QAEACCTAf3lASA7/eYB/eQBIDz95gEgd/3kASI7/R8BIJ4BlCFVID0gOf0NDA0ODwwNDg8MDQ4PDA0OD/0MmpmZPvT9VD2WQws9AAAAAP3mASGpASA7/R8AIVQLIFogSWohZiBDIJ8BIGv9E/0M5/upPVK4Hj8AAAAAAAAAAP3mAf3kASI7/fgBIj39GwEiFkEIdEGAAmpBgP4DcUECdGoiQSClASBRQ+f7qT2UIIEBk/0TIFFDUrgeP5T9IAH95AEiPP34ASKTAf0bASJcQQFqQf8BcUECdCJoaiBDID39GwAiZ0EIdEGAAmpBgP4DcUECdGoiZSCTAf0bACJsQQFqQf8BcUECdCJhav1cAgD9VgIAASA8IDz9af3lAf0MAACAQwAAgEMAAIBDAACAQyI9/eYB/fgBIjz9tQEgQSBcQf8BcUECdCJcaiBlIGxB/wFxQQJ0IkFq/VwCAP1WAgAB/QwAAQAAAAEAAAABAAAAAQAAIpMBIDz9sQEid/21Af2uAUEI/a0B/Qz/AP8A/wD/AP8A/wD/AP8AIpUB/U4gOyA7/Wn95QEgPf3mAf34ASI7/bUBIEMgFkEKdEGA+A9xaiIWIGhqIEMgZ0EKdEGA+A9xaiJoIGFq/VwCAP1WAgABIDz9tQEgFiBcaiBoIEFq/VwCAP1WAgABIHf9tQH9rgFBCP2tASCVAf1OIJMBIDv9sQH9tQH9rgFBCP2sASE9IAAgREECdGoiXCgCHCIWQYCAcCBEdEGAgBBqIkEgcCA2IFOUu6FEAAAAAAAAIEGiRAAAAAAAADhDoL2naiBEdiJoQRN2ImdBAWogRXEiZUH8D3EgRnQgZUECdEEMcXIiZSBBIG4gNiBzlLugRAAAAAAAACBBokQAAAAAAAA4Q6C9p2ogRHYibEETdiJBQQFqIEVxIkRBAnRB8D9xIERBA3FyImFyQQJ0aiAWIGUgQSBFcSJBQQJ0QfA/cSBBQQNxciJWckECdGogFiBhIGcgRXEiREH8D3EgRnQgREECdEEMcXIiRXJBAnRqIBYgRSBWckECdGr9XAIA/VYCAAH9VgIAAv1WAgADIDn9DQAEAQUCBgMHCAwJDQoOCw8iO/2JASBsQQt2Qf8BcUH//wNsQYACav0RIjz9ugFBgAIgaEELdkH/AXEiFmv9Ef21ASA7/YoBIDz9ugEgFv0R/bUB/a4B/foBIjsgO/3mASGTASBiIEJqKgIAIXIghgEgQmoqAgAhbf0MAACAPwAAgD8AAIA/AACAPyI8IDwgNiA2lP0T/QynhPAyvTeGNgAAAAAAAAAA/eYB/eQB/ecBITtDAAAAACFKAkAgXCgCVCBEQfg/cSBGdCBEQQN0QThxciBBQQN0QcD/A3FyaiBBQQdxai0AACIWQdsASQ0AIBZBpn9qs0NhCzY8lEMAAIA/liFKCyBmKgIAIWogkwH9DIIBgSeCAYEnggGBJ4IBgSf95gEhkwEgbSBylCFSIHIglAGUIXQgciA+lCFkIFRDhetRv5RDAACAP5IgkAGUIEpDj8J1v5RDAACAP5KUIlBDNIC3OpQiaSA7/QzNzEw/AACAPwAAAAAAAAAA/eYBIncgPf0M/wAAAP8AAAD/AAAA/wAAACKVAf1O/QyA////gP///4D///+A////IowB/a4B/foB/eYBIpEB/R8AIJEB/R8BkpQhbSBpIHcgPUEQ/a0BIJUB/U4gjAH9rgH9+gH95gEiPf0fACA9/R8BkpQhcQJAIDZDAABhRGANACBQIDZDValltZRD09lJOpKUIlAgQyCkASBrQ83MLECUkiJr/AAiQUEIdEGAAmpBgP4DcUECdGoiRCBRQ83MLECUIKIBk0MAAIBIkiJR/AAiRUEBakH/AXFBAnQiRmooAgAgUSBRj5NDAACAQ5T8ACIWbCBEIEVB/wFxQQJ0IkVqKAIAQYACIBZrIkRsakEIdkH/gfwHcSBrIGuPk0MAAIBDlPwAImZsIEMgQUEKdEGA+A9xaiJBIEZqKAIAIBZsIEEgRWooAgAgRGxqQQh2Qf+B/AdxQYACIGZrbGpBCHUiFkH/AXFBgH9qspQgbZIhbSBQIBZBEHZB/wFxQYB/arKUIHGSIXELIJMBIJwB/eUBIGpDO6q4v5RDAACAPyBtIHSUIFKSIHEgZJSSjEOmm0Q8lyJrkyJRQzMzsz6UQwAAgD+SlP0TIKkB/eYB/QwAAKDCAACgwgAAoMIAAKDCInf96wEiPf1oIpUB/fgBQRf9qwH9DAAAgD8AAIA/AACAPwAAgD8ijAH9rgH95gEgPSCVAf3lASI9/QwkFKE9JBShPSQUoT0kFKE9IpUB/eYB/QwImWc+CJlnPgiZZz4ImWc+IpEB/eQBID395gH9DDr3MT869zE/OvcxPzr3MT8iqgH95AEgPf3mASA8/eQB/eYBIJwB/eQBQwAAgD8gSpP9E/3mASE9IEr9EyCTAf3mASGTASBRIFGUIlAgUJQgUUP2KFw/lJRDCtejPJIhUSBKQ83MDL+UQwAAgD+SIVACQAJAAkAgakPNzExAYA0AIEpDAAAAP10NAQsgcSBtkiGWAUMAAAAAIZcBDAELIGpDAACgvpRDAACAP5IilgEglgGUIFRDMzMzv5RDAACAP5KUIHEgbZIilgFDzczMQJQgakOY3VM/lCChAZOSIpcBIJcBQwAAgL+SIJcBIJcBQwAAAABdG4+TIpcBQwAAgECUIo8BQwAAgL+SQwAAQEAgjwGTIJcBQwAAAD9dGyKXAUNmZuY+lEMAAMA/IJcBIJcBlEMAAAA/lJOUQ83MDD+SlCGXAQsgPSCTAf3kASE9IFEgUJQhUAJAIHsgjQEgVEMAAAC/lJIglgFDJJf/O5QgaZUiaZIiUZRDAAAAACBKQwAAAD9dQQFxG0MAAAAAIFFDAAAAAF4bIJcBkiJRQwAAAABfDQAgUUOamVk/lv0T/QwUrkc/zcxMP83MTD8AAAAAID395QH95gEgPf3kASE9C0MAAIA/IFCT/RMgkgEgpgH95gEgOf3kAf3mASA9/eYBIT0CQCBVQwrXIzxfDQAgPSBpQwAAwD+UQzMzs76SQwAAAACXImkgaZQgO/0fAEMAAAA/lJRDzcxMPiBqQ65HYT6UQwAAgD+SlZIgUUMAAIA/lkMAAMA/lJIgVZT9E/0MCtejPFK4Hj8Urkc/AAAAAP3mAf3kASE9CwJAQwAAgD8gfyBSkyJRlSJpIH4gZJMiapQgcZMiZCBklCBpIHogdJMidJQgbZMiZCBklJIgSkNvEoM7lCBUQ5qZGb+UQwAAgD+SIHkgO/0fACA7/R8BkkMAAAC/lEMAAKA/kpRDJ6CJO5KUkiJklSJKQwAAAEFgDQAgUUMAAAAAXw0AID1DAACAPyB0IHqUIGogfpSSIFEgf5SSIHQgdJQgaiBqlJIgUSBRlCJqkiJ0kZWTIlEgUZQiaSBplCBRQ0jhej+UlENYObQ8kiBKQzuquL+UQwAAoMKXIkr8ACBKIEqPXWsiFkEXdEGAgID8A2q+lCBKIBaykyJKQyQUoT2UQwiZZz6SIEqUQzr3MT+SIEqUQwAAgD+SlCBqIHSVIkogSpQgUoxD7FG4PZdDAACAQJSUIGSUlUMAANBBlv0TIJIB/eYB/eQBIT0LID0gS/3lASA2QzuquL+U/RMgpwH95gEgd/3rASI7IDv9aCI9/eUBIjsglQH95gEgkQH95AEgO/3mASCqAf3kASA7/eYBIDz95AEgPf34AUEX/asBIIwB/a4B/eYBIjz95gEgS/3kASE7QwAAAAAhSgJAIDYgggFfDQAgdSBHsiCjAZQiSvwAIIkBa0EEdGoiFv0ABAAiPSA7/eUBIBZBEGr9AAQAID395QEgSiBKj5P9E/3mAf3kASA2IIIBk0N7CW1AlCCgAZRDAACAP5YiNiA2lEMAAEBAIDYgNpKTlCJK/RP95gEgO/3kASE7CwJAIGMgSWoqAgAiNkPb+X4/YA0AIDsgWyBHQQR0av0ABAAiPf3lASA2/RP95gEgPf3kASE7CyBbIEdBBHRqIDv9CwQAIFkgQmogUCA8/R8BlEMAAIA/IEqTlCA2lDgCACBgIEJqQQA2AgAgTCBCaiBrIGuSIjYgUpIgNiBxID6UIG0gP5STlCBykkPNzEw9l5U4AgAgSEEBaiJIIF5HDQAMAgsLIHUNACAAKgKoBUPNzEw9Xw0BCyAA/QkCnAUgBCAFIAD9XAKQBf1WAgAB/VYCAAL95gEhPSA1QQxqKgIAQwAAAEOUIjYgNo+T/RMhSyAAKAKwASA4aiFIIAAoArQBIhYgNvwAIkFB/wBxQeABbGohRCAWIEFBAWpB/wBxQeABbGohRSAAKgKEBCFxIAAqAvAHIWsgACgCiAIhZiAAKAKoAiFBIAAoAvQBIUkgACgC+AMhXCAAKAKQAiFoIAAoAowCIWcgAP0JArAHIZMBQQAhQiADIUMDQCBDID0gSCBBKgIAIjb8ACIWQcYAIBZBxgBIGyJHQZAEbGoiFv0ABJAEIjkgFv0ABBAgFv0ABAAiO/3lASA3/eYBIDv95AEiO/3lASAW/QAEoAQgOf3lASA3/eYB/eQBIDYgR7KT/RP95gEgO/3kAf3mASI5IDkgOv3mASI7/R8AIDv9HwGSIDn9HwJDj8L1PZSS/RMiOf3lASCTAf3mASA5/eQBIDT96wEgRSBCs0OttdY+lCI2/AAiFkEMIBZBDEgbIkdBBHQiFmr9AAQAIjkgRCAWQRBqIkZq/QAEACBEIBZq/QAEACI7/eUBIDYgR7KT/RMiPP3mASA7/eQBIjv95QEgRSBGav0ABAAgOf3lASA8/eYB/eQBIEv95gEgO/3kASI5IDn9DQwNDg8MDQ4PDA0ODwwNDg/95gEgOf3kAf0LBAAgQUEEaiFBIENBEGohQyBCQQFqIkJBIEcNAAsgAyAD/QAE8AP9CwSABCB2DQAgZyBNaiEWIGggTWohQiBcIE1qIUMgZiAzQQR0aiFBIEkgTWohRSAzIUQDQAJAIBYqAgAiSkNvEoM7XQ0AIEIqAgBDF7dROpciUSE2AkAgUUMAAIA/Xw0AQwAAgL8gUZVDAAAAQJIhNgsCQCBAIDZDAAAAQJIga5T8ACJHTA0AIFEgQyoCACBxkyJtIG2SIEkgR0ECdGoqAgCVkiJRQwAAAECSIGuU/ABBfyBRQ2ZmZr9eGyJGIERMDQAgRiBATg0AIEEgQf0ABAAgZiBGIEcgSSBGQQJ0aioCACBFKgIAXhtBBHRq/QAEACBK/RP95gH95AH9CwQADAELIEEgAyA2QwAAAD+UkUMAAPhBlCI2/AAiR0EfIEdBH0gbIkdBBHRqIkZBEGr9AAQAIEb9AAQAIjn95QEgNiBHspP9E/3mASA5/eQBIEr9E/3mASBB/QAEAP3kAf0LBAALIBZBBGohFiBCQQRqIUIgQ0EEaiFDIEFBEGohQSBFQQRqIUUgQCBEQQFqIkRHDQALCyAAID4gPyAzIDIgQCAAKAK4AiJFIAEgFGoiRiATbEECdGogMGoiRyABEIGAgIAAAkAgJyAyTA0AIEcgMkECdCJCaigCACFEIDIhQQJAICcgMkGMAWoiFiAnIBZIGyJDIDJBAWoiFiBDIBZKGyAyayJIQQRJDQAgMiBIQXxxIklqIUEgRSAYIEJqaiEWIET9ESE5IEkhQgNAIBYgOf0LAgAgFkEQaiEWIEJBfGoiQg0ACyBIIElGDQELIEUgGCBBQQJ0amohFgNAIBYgRDYCACAWQQRqIRYgQUEBaiJBIENIDQALCwJAIDMgFUwNACBHIE1qKAIAIUMCQAJAIDMgFSAzQfR+aiIWIBUgFkobIhZBAWoiQSAzIEFKGyAWayJEQQRPDQAgFiFBDAELIBYgREF8cSJHaiFBIEUgFyAWQQJ0amohFiBD/REhOSBHIUIDQCAWIDn9CwIAIBZBEGohFiBCQXxqIkINAAsgRCBHRg0BCyBFIBcgQUECdGpqIRYDQCAWIEM2AgAgFkEEaiEWIEFBAWoiQSAzSA0ACwsgACgC4AMgMWogQDYCACABQQNxDQAgHiBGQQJ1IkggGWwiFkEEdGohRSAbIBZBAnRqIUcCQCAzIBVrQQNqIkZBfHEiFiAVaiAySg0AICYgRkECdEFwcWohQQNAIAogCCAVIBZqIkKylCI2/AAgCWsiQ0EDdGoiREEIaioCACBEKgIAIkqTIDYgNo+TIlGUIEqSITZDAACAPyAMIENBBHRqIkNBHGoqAgAgQyoCDCJKkyBRlCBKkiJRkyFrQwAAAAAhSgJAIEIgQE4iQg0AQwAAgD8gQSoCAJUhSgsgRyAWQXxxaiBKIFGUIDaSIEogNiBKIGuUXhs4AgBDKGtuTiFKAkAgQg0AIEEqAgAhSgsgRSAWQQJ1QQR0aiA0IEr9IAAgUf0gASBrIDaVQwDIr0cgNkNfcIkwXhv9IAL9CwQAIEFBEGohQSAVIBZBBGoiFmogMkwNAAsLIDIgFWtBAnUiQSBGQQJ1IkRIDQACQCBEQSQgREEkShsiFkFcaiJGIERODQAgRSBEQQR0aiFCIEcgREECdGohQwJAIERBJCBEQSRIG0EBcUUNACBHIEZBAnRqIEMqAgA4AgAgRSBGQQR0aiBC/QAEAP0LBAAgFkFdaiFGCyBEQQFGDQAgHiAdIEhsIEZBBHRqaiEWIBsgGiBIbCBGQQJ0amohQCBEIEZrIUQDQCBAIEMqAgA4AgAgFiBC/QAEAP0LBAAgQEEEaiBDKgIAOAIAIBZBEGogQv0ABAD9CwQAIBZBIGohFiBAQQhqIUAgREF+aiJEDQALCyAhIEFMDQAgISBBQSRqIhYgISAWSBshQiAcIBogSGwgQUECdCJEamohFiAfIB0gSGwgQUEEdCJDamohQCBFIENqIUMgRyBEaiFEA0AgFiBEKgIAOAIAIEAgQ/0ABAD9CwQAIBZBBGohFiBAQRBqIUAgQUEBaiJBIEJIDQALCyAXICBqIRcgGCAgaiEYIAFBAWoiASACRw0ACwsgA0GQBGokgICAgAALmRwUAX8FfQp/AX0EfwF7AX0CfwJ9AX8DfQJ7BH8EfQF7An8HewR9An8BfSOAgICAACIIGiAAKgKEBCEJIAAqAsQFIQogACoCiAQhCyAAKgLABSEMIAAqAoAEIQ0gACgCzAIhDiAAKAKMASEPIAAoAqABIRAgACgCnAIhESAAKAKUAiESIAAoAogCIRMgACgCmAIhFCAAKALUASEVIAAoAvQBIRYgACgCyAIhFyAAKALkASAHQQR0akEMaioCAEMAAIBDlCEYIAggACgC0AIiGUEEdEEfakFwcWsiGhoCQAJAIAAoAnwiGw0AQQAhHCAZQQBIDQEgGUEBaiIIQQNxIRsCQCAZQQNJDQAgCEF8cSEZQQAhHCAaIQgDQCAI/QwAAAAAAAAAAAAAAAAAAAAAIh39CwQAIAhBMGogHf0LBAAgCEEgaiAd/QsEACAIQRBqIB39CwQAIAhBwABqIQggGSAcQQRqIhxHDQALIBtFDQILIBogHEEEdGohCANAIAj9DAAAAAAAAAAAAAAAAAAAAAD9CwQAIAhBEGohCCAbQX9qIhsNAAwCCwsCQAJAIBggACgCnAGykyIeQwAAgL9gDQAgHkMAAIBDkiEeDAELIB5DAAB/Q18NACAeQwAAgMOSIR4LIAMgF20gDmsiCEEAIAhBAEobIgggGSAEIBdtIA5rQQJqIhwgGSAcSBsiHEoNAEMAAAAAIB5DAAAAv5IiHiAAKAKsAbJDrkeBv5KWIB5DAAAAAF0bIh4gHo+T/RMhHSAbIAAoAugDIh8gHvwAbEEEdGoiGSAfQQR0aiEgIBdBKGyyISEgDrIhIiAcQQFqISMgGiAIQQR0aiEbQwAAgD8gACoC8AeVISQgH7JDrkeBv5IhJUMAAAC/IAAoAqgBspMhJgNAIBsgGUMAAAAAICYgCLMgIpIgIZQgJJSSIh4gJZYgHkMAAAAAXRsiHvwAQQR0IhxBEGoiH2r9AAQAIicgICAcav0ABAAgGSAcav0ABAAiKP3lASAd/eYBICj95AEiKP3lASAgIB9q/QAEACAn/eUBIB395gH95AEgHiAej5P9E/3mASAo/eQB/QsEACAbQRBqIRsgIyAIQQFqIghHDQALC0EAISkCQCAHQQNxDQAgACgCgAEhKQsCQCADIARKDQAgB0EDdEE4cUHAgIKAAGohIyAY/ABB/wFxQaABbCEqIAAoAoQBISsgF0F/aiEsQwAAgD8gACoC8AeVIS0gC0MAAMBHkiAKkiEuIA1DAADAR5IgDJIhL0MAAIA/IBeylSIw/RMhMUF3ITJDAAAAACEMQwAAAAAhDSADIQgDQCAEICwgCCAXbSIbIBdsIhlqIiBIIR8gGiAbIA5rIjNBBHQiG0EQaiIcav0ABAAgGiAbav0ABAAiNP3lASI1IDAgCCAZa7KUIiH9EyIn/eYBITYgJyASIBxqIgf9AAQAIBIgG2oiGf0ABAAiN/3lASI4/eYBIDf95AEhHSAnIBEgHGr9AAQAIBEgG2r9AAQAIij95QEiOf3mASAo/eQBISgCQAJAICkNACA3/R8DIR4MAQsgCLJDAAAgQpQgLZT8ACIbQZ8BIBtBnwFIGyAqaiEbAkACQCAIIAVIDQAgHf0fAyEeICghJwwBCyATIAhBBHRq/QAEACEnQwAAAAAhHgsgKSAbQQR0aiIcIB39DFyPgr9cj4K/XI+Cv1yPgr/95AEgJyAdIB39DQwNDg8MDQ4PDA0ODwwNDg/95gH95AH9DAAAAAAAAAAAAAAAAAAAAAD96wH9DAAA4EAAAOBAAADgQAAA4ED96gEgHv0gAyAc/QAEAP3kAf0LBAAgKyAbQQJ0aiIbIBsqAgBDAACAP5I4AgAgGSoCDCEeCyAEICAgHxshGyA1IDH95gEhNSA4IDH95gEhOiA5IDH95gEhOCA2IDT95AEhJwJAAkAgHkNkO38/Xw0AIAcqAgxDZDt/P18NACAIIBtKDQEgOkMAAAAA/SADITogG0EBaiEgIB1DAAAAAP0gAyE3IAYgCEECdGohGyATIAhBBHRqIRkDQAJAAkAgCCAFSA0AICggN/3kASEdDAELIBn9AAQAIR0LIBsgECAdICf95AH9DA0AgDkNAIA5DQCAOQ0AgDn96wH9DArXf0EK139BCtd/QQrXf0H96gFBD/2sAf0MAI3//wCN//8Ajf//AI3///2uASId/RsBQQF0ai8BACAjIAhBB3FqLQAAIhxqQYD+A3EgECAd/RsAQQF0ai8BACAcakEIdnIgECAd/RsCQQF0ai8BACAcakEIdEGAgPwHcXI2AgAgG0EEaiEbIBlBEGohGSAnIDX95AEhJyA3IDr95AEhNyAoIDj95AEhKCAgIAhBAWoiCEcNAAsgICEIDAELIAggG0oNACAUIDNBA3RqIhxBDGoqAgAgHEEEaioCACIikyIkIDCUISYgHEEIaioCACAcKgIAIh6TIiUgMJQhGCAbQQFqIQcgFSAIQQJ0IhxqIR8gBiAcaiEbIBYgHGohICATIAhBBHRqIRkgJSAhlCAekiEeICQgIZQgIpIhIQNAAkACQAJAAkAgCCAFTg0AIBn9AAQAITdDAACAPyAd/R8DIiSTIiJDpptEO18NAyAeQ19wiTBeRQ0DIB4gIpUiCkP4UwVBlCAgKgIAlEPwp/rAkiIlQwAAAABdDQMgJUMAAIA/liIlQwAAAABeDQEMAwtDAACAPyAd/R8DIiSTIiJDpptEO18NASAeQ19wiTBeRQ0BIB4gIpUhCkMAAIA/ISUgKCE3CwJAAkAgIUMK16M8Xg0AQwAAgD8gJJMhJCAlISIMAQsCQAJAIAhBAXENACAIIDJBAWpHDQAgDSEKDAELQwAAAAAhDEMAAIA/IAqVIgtDAJDiRmANACAKIA2TITsgC0MAAFxClCE8IB8qAgAgC5QgCZIiDEMv3aQ9lCAuIAIgC5STQxKDwD2UkiENIAxDH4XrPZQgLyALIAGUkkMSg8A9lJIhPUMAAAAAIQwCQEMAAAAAIAtDU09uOZRDWkUXv5IiPkMAAIA/liA+QwAAAABdGyI+QwAAgD9gDQBDAACAPyA+kyALlCAPIA38AEEIdCIcQYACakGA/gNxaiIyID38ACIzQf8BcSI/aiwAACJAsiA9ID2PkyIMIA8gHEGA/gNxaiIcIDNBAWpB/wFxIjNqLAAAIBwgP2osAAAiHGuylCAcspIiQZMgDCAyIDNqLAAAIEBrspSSIA0gDY+TlCBBkpQgC0MAgIlEkpUhDAsgPCA7lCE7AkACQCA+QwAAAABfDQAgPiALQ2XPC7iUQwAAgD+SlCAPIA1DcT2KPpRDAACIQZIiDfwAQQh0IhxBgAJqQYD+A3FqIjIgPUNxPYo+lEMAAPhBkiI9/AAiM0H/AXEiP2osAAAiQLIgPSA9j5MiPSAPIBxBgP4DcWoiHCAzQQFqQf8BcSIzaiwAACAcID9qLAAAIhxrspQgHLKSIj6TID0gMiAzaiwAACBAa7KUkiANIA2Pk5QgPpKUIAySIQwMAQsgC0MAgLtEYA0AIAtDMzOzPpQgC0M+wy66lEMAAIA/kpQgDyANQ2ZmRkCUQwAAQECSIg38AEEIdCIcQYACakGA/gNxaiIyID1DZmZGQJRDAADgQJIiPfwAIjNB/wFxIj9qLAAAIkCyID0gPY+TIj0gDyAcQYD+A3FqIhwgM0EBakH/AXEiM2osAAAgHCA/aiwAACIca7KUIByykiI+kyA9IDIgM2osAAAgQGuylJIgDSANj5OUID6SlCALQwAAlkOSlSAMkiEMCyAMQwAAAAAgC0PgLZA6lENEi+y+kiILQwAAgD+WQySX/zuUIAtDAAAAAF0blCA7IDuUQwAAgD+SlSEMCyAMICGUIgtDj8J1PpRDAACAP5IgJZRDAACAP0MAAIA/ICQgIkMAAEDAlCAklCALlJIiJEMAAIA/lpMgJEMAAAAAXRsiJJQgIpUhIiAIITIgCiENC0MAAIA/ICQgJZST/RMgN/3mASAi/RMgHf3mAf3kASE3DAELICggHSAd/Q0MDQ4PDA0ODwwNDg8MDQ4P/eYBIB395AEhNwsgGyAQIDcgJ/3kAf0MDQCAOQ0AgDkNAIA5DQCAOf3rAf0MCtd/QQrXf0EK139BCtd/Qf3qAUEP/awB/QwAjf//AI3//wCN//8Ajf///a4BIjf9GwFBAXRqLwEAICMgCEEHcWotAAAiHGpBgP4DcSAQIDf9GwBBAXRqLwEAIBxqQQh2ciAQIDf9GwJBAXRqLwEAIBxqQQh0QYCA/AdxcjYCACAfQQRqIR8gG0EEaiEbICBBBGohICAZQRBqIRkgISAmkiEhIB4gGJIhHiAnIDX95AEhJyAdIDr95AEhHSAoIDj95AEhKCAHIAhBAWoiCEcNAAsgByEICyAIIARMDQALCwJAIAAoAvABIhxBAUgNACAAKAKkAiEbIAAoAqACIQgDQAJAIAgoAgAiECADSA0AIBAgBE4NAAJAIBBBAWoiGSAFTg0AIBYgGUECdGoqAgAgFiAQQQJ0aioCAEMUroc/lF0NAQsgBiAQIBkgGyoCACIeQwAAAD9dIiAbQQJ0akGAAkMAAAAAQwAAAD9DAAAAvyAgGyAekkMAAIBDlCIeQwAAgEOWIB5DAAAAAF0b/AAiIGsiHyAGIBlBAnRqKAIAIhlB/4H8B3FsIAYgEEECdGooAgAiEEH/gfwHcSAgbGpBCHZB/4H8B3EgHyAZQYD+A3FsIBBBgP4DcSAgbGpBCHZBgP4DcXI2AgALIAhBBGohCCAbQQRqIRsgHEF/aiIcDQALCwvjDh4CewV9DX8CfQF/AX0BfwF9AX8BfQN/AX0DfwF9AX8BewF/AnsDfQF/AX0BfwF9An8BewN9An8CfQF7AX0CQCABIAJODQAgAP0JApwFIABBmAVqIABBlAVqIAD9XAKQBf1WAgAB/VYCAAL95gEhAyAA/QkC7AhDAACAP/0gAyEEIAAqAtwIIQUgACoC2AghBiAAKgLUCCEHIAAqAtAIIQggACoCzAghCSAAKALQAiEKIAAoAsgCIQsgACgC9AIhDCAAKALwAiENIAAoArACIQ4gACgCtAIhDyAAKAKsAiEQIAAoAqwDIREgACgCsAMhEiAAKAL8AiETIAAoAvgCIRQgACgC1AEhFSAAKALsAiEWIAAoArwDsiEXIAAoAsQDsiEYIAAoAsADIhmyQ65Hgb+SIRogACgCyAMiG7JDrkeBv5IhHCAAKALMAyIdIBlqskMAAAA/lCEeIAAoArABIh8gACoChAj8ACIgQcYAICBBxgBIG0GQBGxqISEgHbIhIiAAKALMAiEjA0ACQCANIAFBAnQiIGooAgAiJCAMICBqIiUoAgBKDQAgFiABQQR0aiIgQQhqKgIAIiYgJvwAIidBHyAnQR9IGyInspP9EyIoICEgJ0EEdCInaiIp/QAEECAp/QAEACIq/eUB/eYBICr95AEgA/3mASErICBBBGoqAgAiJiAJlCAgKgIAIiwgB5SSIS0gLCAJlCAmIAeUkyEuIB8gJ2ohLyAgQQxqKgIAITAgASAKbCAjayExA0AgFSAkIAtsQQJ0aioCACEyIA8gMSAkaiIzQQR0IjRqICsgLyAUICRBAnQiJ2oqAgAiJvwAIiBBxgAgIEHGAEgbIilBkARsaiIg/QAEkAQiKiAg/QAEECAg/QAEACI1/eUBICj95gEgNf3kASI1/eUBICD9AASgBCAq/eUBICj95gH95AEgJiApspP9E/3mASA1/eQBIAP95gEiKv3lASATICdq/QkCAP3mASAq/eQBIiogKv0Mj8J1PgrXIz8AAAAAAAAAAP3mASI1/R8AIDX9HwGSICr9HwJDj8L1PZSS/RMiKv3lASAA/QkCsAf95gEgKv3kAf0MAAAAAAAAAAAAAAAAAAAAAP3rAf0LBAACQAJAIBFFDQBDAAAAACE2QwAAgD8hN0ECIScgMiEmQwAAAAAhOANAAkACQCAmQwAAgD9fDQBDAACAvyAmlUMAAABAkiEmDAELICZDAACAv2ANAEMAAIC/ICaVQwAAAMCSISYLQwAAAAAgJkMAAABAkiAFlCAYkyImIByWICZDAAAAAF0bISwCQAJAIDggMJIgBpQgF5MiJkMAAAAAYA0AICYgIpIhJgwBCyAmICJdDQAgJiAikyEmC0MAAAAAIBogJiAeXhsgJiAmIBpeQQFxGyAmIBkgHUgiKRsiJvwAIiBBAWoiOSAbbCI6IDpBACA5IB1IGyApGyEpICYgILKTITggGyAgbCE5ICwgLI+TISYgLPwAISACQCAnRQ0AAkACQCASIClBAnRqICBBAnQiIGoiKSoCAItDAACAPyAmkyIslCASIDlBAnRqICBqIiBBBGoqAgCLICaUICAqAgCLICyUkiIskyApQQRqKgIAiyAmlJIgOJQgLJIiNiAtlCIsIDYgLpRDAACAP5JDzcxMPZciJpUiOItDAAAAP2ANACA4IDiUQ0ymqr6UQwAAgD+SIDiUITgMAQtD2w/JPyAmICyLIjeWICYgN5dDCOU8HpKVIjsgO5QiOENHCkC8lEMCq1c9kiA4lENbdO69kiA4lENCMEY+kiA4lEOgTaq+kiA4lEOC/n8/kiA7lCI4kyA4IDcgJl4bIjiMIDggLEMAAAAAXRshOAsgNiAIlCAykiAmICaUICwgLJSSkSI3lSEmICdBf2ohJwwBCwsgEiA5ICBqIidBAWoiOUECdGoqAgAhLCASICdBAnRqKgIAITsgEiApICBqIiBBAWoiKUECdGoqAgAhMiASICBBAnRqKgIAITwgECA0aiARICBBBHRq/QAEACIqIBEgOUEEdGr9AAQAIBEgJ0EEdGr9AAQAIjX95QEgJv0TIj395gEgNf3kASI1/eUBIBEgKUEEdGr9AAQAICr95QEgPf3mAf3kASA4/RP95gEgNf3kASIqIAT95gH9CwQAIA4gM0EDdGoiIEEEakMAAIA/ICaTIj5DAAAAACA8QwAAAABeGyAmQwAAAAAgLEMAAAAAXhsgPkMAAAAAIDtDAAAAAF4bkiI+kyAmQwAAAAAgMkMAAAAAXhuSIDiUID6SIiYgJpQgO4siJiAsiyIslyA8iyI4IDKLIjuXlyIyICYgLJYgOCA7lpaTQwAAoECUIDJDX3CJMJKVIiYgJpRDAACAP5KVOAIAICAgNiA3lEMAAIA/ICr9HwOTlDgCAAwBCyAQIDRq/QwAAAAAAAAAAAAAAAAAAIA//QsEACAOIDNBA3RqQgA3AgALICQgJSgCAEghICAkQQFqISQgIA0ACwsgAUEBaiIBIAJHDQALCwuJEgUZfwJ7Bn8IewF/IAAoAoACIQQgACgC/AEhBSAAKAK4AiEGIAAoAuADIQcgACgC7AEhCCAAKALoASEJIAAoAvwDIQogACgC1AIhCwJAIAAoAtgCIgxBAUgNACAMIAFsIQ1BACEOAkAgDEEMSQ0AIAUgBiANQQJ0IgBqa0EQSQ0AIAYgAGohACAFIQ8gDEH8////B3EiDiEQA0AgDyAA/QACAP0LAgAgAEEQaiEAIA9BEGohDyAQQXxqIhANAAsgDCAORg0BCyAOIRECQCAMQQNxIhBFDQAgBiANQQJ0IA5BAnQiD2pqIQAgDiAQaiERIAUgD2ohDwNAIA8gACgCADYCACAAQQRqIQAgD0EEaiEPIBBBf2oiEA0ACwsgDiAMa0F8Sw0AIAYgDUECdCARQQJ0Ig9qaiEAIAwgEWshECAFIA9qIQ8DQCAPIAAoAgA2AgAgD0EEaiAAQQRqKAIANgIAIA9BCGogAEEIaigCADYCACAPQQxqIABBDGooAgA2AgAgAEEQaiEAIA9BEGohDyAQQXxqIhANAAsLAkAgASACTg0AIAwgAWxBAnQiDyALQQJ0IgBrIAZqQQRqIRIgDEEDcSETIAxB/P///wdxIRRBBCAAayEVQQAgAGshFkEAIAxBAnQiF2shGEEAIAYgD2oiGWshGiAZQXxqIRsgGUEEaiEcIAP9ESEdIAP9ECEeIBkhD0EAIR8DQCAEISAgASAKayEAIAFBAWohASAaIBggH2xqIQYCQAJAAkAgCCAAQQJ0IgBqKAIAIgQgByAAaigCAEEDaiIQIAQgEEgbIiEgCSAAaigCACIOSg0AIAxBAUgNAUEAIRACQCAMQQRJDQAgBiAFakEQSQ0AQQAhACAUIQQDQCAFIABqIA8gAGr9AAIA/QsCACAAQRBqIQAgBEF8aiIEDQALIBQhECAMIBRGDQILIBAhBgJAIBNFDQAgEyAQaiEGIBBBAnQhACATIQQDQCAFIABqIA8gAGooAgA2AgAgAEEEaiEAIARBf2oiBA0ACwsgECAMa0F8Sw0BIAZBAnQhACAMIAZrIQYDQCAFIABqIgQgDyAAaiIQKAIANgIAIARBBGogEEEEaigCADYCACAEQQhqIBBBCGooAgA2AgAgBEEMaiAQQQxqKAIANgIAIABBEGohACAGQXxqIgYNAAwCCwsgISALayEiIAEgAkghDQJAIAxBAUgNAEEAIRACQCAMQQRJDQAgBiAgakEQSQ0AQQAhACAUIQQDQCAgIABqIA8gAGr9AAIA/QsCACAAQRBqIQAgBEF8aiIEDQALIBQhECAMIBRGDQELIBAhBgJAIBNFDQAgEyAQaiEGIBBBAnQhACATIQQDQCAgIABqIA8gAGooAgA2AgAgAEEEaiEAIARBf2oiBA0ACwsgECAMa0F8Sw0AIAZBAnQhACAMIAZrIQYDQCAgIABqIgQgDyAAaiIQKAIANgIAIARBBGogEEEEaigCADYCACAEQQhqIBBBCGooAgA2AgAgBEEMaiAQQQxqKAIANgIAIABBEGohACAGQXxqIgYNAAsLIAxBACANGyEjAkACQCAOIAtrIgBBBWoiESAiTA0AIABBAWohJAwBCyAFIBVqIQQgICAWaiEQIA5BAnQhACASICNBAnRqIQYgEiEOA0AgDiAAaiAQIABqIg1BBGr9AAAAIiX9iQEiJkEC/YsBIA39AAAAIif9iQEgDUEIav0AAAAiKP2JAf2OASAEIABq/QAAACIp/YkB/Y4BIAYgAGr9AAAAIir9iQH9jgH9kQEgHv2VAUEG/YwB/Qzu/+7/7v/u/+7/7v/u/+7/Iiv9mAH9DBIAEgASABIAEgASABIAEgAiLP2WASAm/Y4BICX9igEiJUEC/YsBICf9igEgKP2KAf2OASAp/YoB/Y4BICr9igH9jgH9kQEgHv2VAUEG/YwBICv9mAEgLP2WASAl/Y4B/Wb9CwAAIA5BEGohDiAEQRBqIQQgEEEQaiEQIAZBEGohBiARQQRqIhEgIkwNAAsgEUF8aiEkCwJAICQgIk4NAAJAICEgCyAkamsiIUEESQ0AIBkgFyAfbCIAaiIEICBrQRBJDQAgHCAAaiAga0EQSQ0AIBsgAGogIGtBEEkNACAEIAVrQRBJDQBBACAjQQJ0IgRrQRBJDQAgJEECdCEAIA8gBGohBCAkICFBfHEiLWohJCAFIRAgDyEGICAhDiAtIREDQCAGIABqIA4gAGoiDf0AAgAiJkEI/a0B/Qz/AAAA/wAAAP8AAAD/AAAAIiX9TiIoQQL9qwEgDUF8av0AAgBBCP2tASAl/U4gDUEEav0AAgBBCP2tASAl/U79rgEgECAAav0AAgBBCP2tASAl/U79rgEgBCAAav0AAgBBCP2tASAl/U79rgH9sQEgHf21AUEG/awB/Qzu////7v///+7////u/////bgB/QwSAAAAEgAAABIAAAASAAAA/bYBIicgKP2uAf0MAAAAAAAAAAAAAAAAAAAAACIo/bgBICX9tgFBCP2rASAnICYgJf1O/a4BICj9uAEgJf22Af1QICcgJkEQ/a0BICX9Tv2uASAo/bgBICX9tgFBEP2rAf1Q/QsCACAQQRBqIRAgBEEQaiEEIAZBEGohBiAOQRBqIQ4gEUF8aiIRDQALICEgLUYNAQsgJEECdCEAIA8gI0ECdGohBCAPIRAgICEGIAUhDgNAIBAgAGogBiAAaiINKAIAIhFBCHZB/wFxIiFBAnQgDUF9ai0AACANQQVqLQAAaiAOIABqLQABaiAEIABqLQABamsgA2xBBnUiDUFuIA1BbkobIg1BEiANQRJIGyINICFqIiFBACAhQQBKGyIhQf8BICFB/wFIG0EIdCANIBFB/wFxaiIhQQAgIUEAShsiIUH/ASAhQf8BSBtyIA0gEUEQdkH/AXFqIg1BACANQQBKGyINQf8BIA1B/wFIG0EQdHI2AgAgBEEEaiEEIBBBBGohECAGQQRqIQYgDkEEaiEOICRBAWoiJCAiSA0ACwsgBSEEICAhBQwBCyAgIQQLIBIgF2ohEiAPIBdqIQ8gH0EBaiEfIAEgAkcNAAsLC70HBQR/AXsLfwh7AX4CQCABIAJODQAgACgC2AIiBEEHakEDdSIFQQFIDQAgACgC7AMhBiAEQRxsIQcgA0ExbP0QIQggBEECdCEJIARBBXQhCiAFQfD///8HcSELIAAoArgCIgwgBCABbEECdGohDSAFQRBJIQ4DQCAGIAFBA3UgBWwiD2ohEAJAAkAgAiABa0EISA0AIAwgASAEbEECdGohEUEAIQ8gDSESA0AgECAPaiITQQA6AAACQCAEIA9BA3QiAGtBCEgNAP0MAAAAAAAAAAAAAAAAAAAAACIUIBEgAEECdGoiACgAHP0cACIVIBQgACAHaiIDKAAA/RwAIhb9eSAVIBb9d/1x/YkBIBQgACgAAP0cACIXIBQgAygAHP0cACIU/XkgFyAU/Xf9cf2JAf2ZAf0MIgAiACIAIgAiACIAIgAiAP0y/R0AQv///////z+DQgBSDQAgFf2JASEYIBf9iQEhGSAU/YkBIRogFv2JASEbQQAhACASIQMCQANAQQcgAGv9ECIUIBj9lQEgAP0QIhUgGv2VAf2OASAUIBn9lQEgFSAb/ZUB/Y4BIhT9kQEgFP0NAAECAwQFBgcAAQIDBAUGByIV/QwAAAAAAAAAAP///////////ZUBIBQgFP0NAAECAwQFBgcAAQIDBAUGB/0M+f/5//n/+f/5//n/+f/5//2VASIU/Y4BIAP9AAAAIhf9iQH9DDEAMQAxADEAMQAxADEAMQAiFv2VAf2OAf2AASAV/Qz+//7//v/+//3//f/9//3//ZUBIBT9jgEgF/2KASAW/ZUB/Y4B/YAB/ZgBIBX9DPz//P/8//z/+//7//v/+//9lQEgFP2OASADQRBq/QAAACIX/YkBIBb9lQH9jgH9gAH9mAEgFf0M+v/6//r/+v/5//n/+f/5//2VASAU/Y4BIBf9igEgFv2VAf2OAf2AAf2YAf0MAAAAAAAAAAAAAAAAAAAAAP2YASAI/TEiFP0dACAU/R0BhEL///////8/gyEcIABBBksNASADIAlqIQMgAEEBaiEAIBxQDQALCyATIBxQOgAACyASQSBqIRIgD0EBaiIPIAVHDQAMAgsLQQAhAAJAIA4NACALIQADQCAQ/QwAAAAAAAAAAAAAAAAAAAAA/QsAACAQQRBqIRAgAEFwaiIADQALIAshACAFIAtGDQELIAUgAGshAyAGIAAgD2pqIQADQCAAQQA6AAAgAEEBaiEAIANBf2oiAw0ACwsgDSAKaiENIAFBCGoiASACSA0ACwsL1x4bAn0BewF9AXsBfwF9AXsCfQF7A30BewF/AX0CfwV7AX0EfwJ9AXsBfwZ7BH8DewR/GnsFfwR7AkAgAkEBSA0AIAAqAvAHIgUgBZIgACgC1AKyIgaT/RMhByAAKALYArJDrkcBwJIiCP0TIQkgACgC6AIiCrIiC0Ncj4K/kv0TIQwgACoC9AciDSAAKgL8ByIOlCAAKgKACJP9EyEPQwAAAD8gACoClAgiECAQlCAAKgKQCCIRIBGUkiAAKgKYCCISIBKUkpFDCtcjPJKV/RMhEyAAKAK8AiEUIAAqAsAIIRUgACgCiAMhFiAAKAKAAyEXIBL9EyEYIBD9EyEZIBH9EyEaIAX9EyEbIA39EyEcIAAqAqQHIh1DCtejPF8gAUEBSCIeciEfIANBAnQhICABQfz///8HcSEhIAAqAqAFQwAA4D+UISIgACoCxAhDAAAAv5RDAAAAP5IhESAAKgLICEMAAAA/lEMAAAC/kiEjQwAAgD8gBZUiDf0TISQgACgC5AIiJbJD16MAwJL9EyEmIApBA2pBAnWyQ65Hgb+S/RMhJyAd/RMhKCAG/RMhKSAL/RMhKiAO/RMhKyAAKALgAiEsQQAhLSAAKAKEAyIuIS8DQAJAIB4NACAAKgKwCCAjIC1BA3SzkyIFlCAAKgK8CCAVlJL9EyEwIAAqAqwIIAWUIAAqArgIIBWUkv0TITEgACoCqAggBZQgACoCtAggFZSS/RMhMkEAITMgLUEARyE0IC4gLSADbEECdCIKaiE1IBcgCmohNgNAIAD9CQKkCCARIDNBA3SzkiIF/RMgBUMAAABBkv0gASAFQwAAgEGS/SACIAVDAADAQZL9IAMiN/3mASAw/eQBIjj9DAAAAAAAAAAAAAAAAAAAAAAiOf1E/QzbD0lA2w9JQNsPSUDbD0lAIjogAP0JApwIIDf95gEgMv3kASI7/eABIjwgOP3gASI9/eoBIDwgPf3rAf0MCOU8HgjlPB4I5TweCOU8HiI+/eQB/ecBIj8gP/3mASJA/QxHCkC8RwpAvEcKQLxHCkC8IkH95gH9DAKrVz0Cq1c9AqtXPQKrVz0iQv3kASBA/eYB/QxbdO69W3TuvVt07r1bdO69IkP95AEgQP3mAf0MQjBGPkIwRj5CMEY+QjBGPiJE/eQBIED95gH9DKBNqr6gTaq+oE2qvqBNqr4iRf3kASBA/eYB/QyC/n8/gv5/P4L+fz+C/n8/Ikb95AEgP/3mASJA/QzbD8k/2w/JP9sPyT/bD8k/IkcgQP3lASA8ID39Rf1SIkD95QH9TiA4IDn9RSBA/U79UCA7/QwAAACAAAAAgAAAAIAAAACAIkj9Tv1RICv95QEiQCA6/UQgQP0M2w/JwNsPycDbD8nA2w/JwCJJ/eQB/U4gQCA6/UUgQP1O/VAiQP0M2w9JwNsPScDbD0nA2w9JwCJK/UMgQP0M2w/JQNsPyUDbD8lA2w/JQCJL/eQB/U4gQCBK/UYgQP1O/VAhTP0MAACAPwAAgD8AAIA/AACAPyJAIDsgO/3mAf0MX3CJMF9wiTBfcIkwX3CJMP3kASA4IDj95gH95AH94wH95wEiPCAA/QkCoAggN/3mASAx/eQB/eYBIU0CQAJAIAQNACBNITgMAQsgPCA4/eYBIjggGv3mASE3IDwgO/3mASI7IBj95gEhPCA4IBj95gEhOCA7IBr95gEhOwJAIC1FDQAgFiAzQQJ0av0ABAAhOQsgPCA3/eUBIU4gOyA4/eQBIU8gNCEKAkADQCA5IE/95gEgQP3kASI4/QzNzEw9zcxMPc3MTD3NzEw9Ijv9Q/0MzcxMPc3MTD3NzEw9zcxMPf1OIDggO/1GIDj9Tv1QIjj9DAAAAAAAAAAAAAAAAAAAAAAiN/1DIDogOSBO/eYBIjz94AEiPSA4/eABIj/96gEgPSA//esBID795AH95wEiUCBQ/eYBIjsgQf3mASBC/eQBIDv95gEgQ/3kASA7/eYBIET95AEgO/3mASBF/eQBIDv95gEgRv3kASBQ/eYBIjsgRyA7/eUBID0gP/1F/VIiO/3lAf1OIDggN/1GIDv9Tv1QIDwgSP1O/VEgTP3kASE7IDkgGf3mASBN/eQBIDggOP3mASA8IDz95gH95AH94wH95wEhOCAKQQJGDQEgOyAc/eYBIA/95AEhOwJAICxFDQAgO/0MAAAAgAAAAIAAAACAAAAAgCAqIDsgN/1G/VL95AEiOyAq/UYgOyAq/eUB/U4gOyAq/UMgO/1O/VAhOwsgFCAlIDv9DAAAgD4AAIA+AACAPgAAgD4iPf3mASI7IDf9RiA7/U4gJ/3qASI8/fgBIjv9GwBsQQJ0aiAbIDggQP1FIDj9DAAAgL8AAIC/AACAvwAAgL8iP/1D/QwAAADAAAAAwAAAAMAAAADAIEAgOP3gASJQIED9RCA4/U4gUCBA/UX9DAAAgD8AAIA/AACAPwAAgD/9Tv1Q/ecBIlD95QH9TiA4ID/9RiA4/U79UP1OIDggQP1E/QwAAABAAAAAQAAAAEAAAABAIFD95QH9Tv1Q/eYBIAf95AEgPf3mASI4IDf9RiA4/U4gJv3qASI3/fgBIjj9GwBBAnRqIlEgJUECdCJSav1dAgAiPSAUICUgO/0bAWxBAnRqIDj9GwFBAnRqIlMgUmr9XQIAIj/9DQABAgMQERITAAECAwABAgMgFCAlIDv9GwJsQQJ0aiA4/RsCQQJ0aiJUIFJq/V0CACJQ/Q0AAQIDBAUGBxAREhMAAQIDIBQgJSA7/RsDbEECdGogOP0bA0ECdGoiVSBSav1dAgAiO/0NAAECAwQFBgcICQoLEBESEyBAIDcgN/1p/eUBIjj95QEiN/3mASBR/V0CACJWIFP9XQIAIlf9DQQFBgcUFRYXAAECAwABAgMgVP1dAgAiWCA4/Q0EBQYHAAECAwABAgMAAQID/Q0AAQIDBAUGBxAREhMAAQIDIFX9XQIAIln9DQABAgMEBQYHCAkKCxQVFhcgOP3mASBWIFf9DQABAgMQERITAAECAwABAgMgWP0NAAECAwQFBgcQERITAAECAyBZ/Q0AAQIDBAUGBwgJCgsQERITIDf95gH95AEiN/3lASA9ID/9DQQFBgcUFRYXAAECAwABAgMgUCA4/Q0EBQYHAAECAwABAgMAAQID/Q0AAQIDBAUGBxAREhMAAQIDIDv9DQABAgMEBQYHCAkKCxQVFhcgOP3mAf3kASA8IDz9af3lAf3mASA3/eQBIBP96gEiOCA5/eUB/QwzMzM/MzMzPzMzMz8zMzM//eYBIDn95AEgOCAKGyE5IApBAWohCgwACwsgFiAzQQJ0aiA5/QsEACA7IDr9RCA7IEn95AH9TiA7IDr9RSA7/U79UCI5IEr9QyA5IEv95AH9TiA5IEr9RiA5/U79UCFMCyA2IDNBAnQiCmogTCAc/eYBIA/95AEiOSA5IDn9DAAAAAAAAAAAAAAAAAAAAAAiO/1G/U4iOf0fACIFIAz9HwAiECAFIBBdG/0TIDn9HwEiBSAM/R8BIhAgBSAQXRv9IAEgOf0fAiIFIAz9HwIiECAFIBBdG/0gAiA5/R8DIgUgDP0fAyIQIAUgEF0b/SADICwb/QsEACA1IApqIBsgOCBA/UUgOP0MAACAvwAAgL8AAIC/AACAvyI5/UP9DAAAAMAAAADAAAAAwAAAAMAgQCA4/eABIjcgQP1EIDj9TiA3IED9Rf0MAACAPwAAgD8AAIA/AACAPyI8/U79UP3nASI3/eUB/U4gOCA5/UYgOP1O/VD9TiA4IED9RP0MAAAAQAAAAEAAAABAAAAAQCA3/eUB/U79UP3mASAH/eQBIjggO/1GIDj9TiAJ/eoB/QsEACAzQQRqIjMgAUgNAAsgHw0AIC2zQwwCqz6UICKSIQ5BACFSAkAgAUEESQ0AIA79EyFQ/QwAAAAAAQAAAAIAAAADAAAAITcgISFSIC8hCgNAIFAgN/36Af0MGy9dPhsvXT4bL10+Gy9dPv3mAf3kASI4IDj9af3lASI4/QwAAIBAAACAQAAAgEAAAIBA/eYBIjsgOf3kAf0MAABAQAAAQEAAAEBAAABAQCA7/eUBIDj9DAAAAD8AAAA/AAAAPwAAAD8iO/1D/VIiOCAo/eYB/QwAAMA/AADAPwAAwD8AAMA/IDggOP3mASA7/eYB/eUB/eYBIAr9AAIAIj0gKf3kASAk/eYB/Qz2KPy/9ij8v/Yo/L/2KPy//eQBIjggOP3mAf0MpHsXxKR7F8SkexfEpHsXxP3mAf0MAACgwgAAoMIAAKDCAACgwv3pASI7IDv9af1DIDv9+AH9rgEiP0EX/asBIDz9rgH95gEgOyA//foB/eUBIjv9DCQUoT0kFKE9JBShPSQUoT395gH9DAiZZz4ImWc+CJlnPgiZZz795AEgO/3mAf0MOvcxPzr3MT869zE/OvcxP/3kASA7/eYBIED95AH95gEgPf3kASE7AkAgOP0MKVwPvilcD74pXA++KVwPvv1EIDj9DOxRuD3sUbg97FG4PexRuD39Q/1OIjj9GwBBAXFFDQAgCkMAAAAAIDv9HwAiBSAIliAFQwAAAABdGzgCAAsCQCA4/RsBQQFxRQ0AIApBBGpDAAAAACA7/R8BIgUgCJYgBUMAAAAAXRs4AgALAkAgOP0bAkEBcUUNACAKQQhqQwAAAAAgO/0fAiIFIAiWIAVDAAAAAF0bOAIACwJAIDj9GwNBAXFFDQAgCkEMakMAAAAAIDv9HwMiBSAIliAFQwAAAABdGzgCAAsgCkEQaiEKIDf9DAQAAAAEAAAABAAAAAQAAAD9rgEhNyBSQXxqIlINAAsgISFSIAEgIUYNAQsgLyBSQQJ0aiEKA0ACQCAKKgIAIhAgBpIgDZRD9ij8v5IiBUMpXA++Xw0AIAVD7FG4PWANACAKQwAAAAAgDiBSs0MbL10+lJIiEiASj5MiEkMAAIBAlCILQwAAgL+SQwAAQEAgC5MgEkMAAAA/XRsiEiAdlEMAAMA/IBIgEpRDAAAAP5STlCAFIAWUQ6R7F8SUQwAAoMKXIgX8ACAFIAWPXWsiUUEXdEGAgID8A2q+lCAFIFGykyIFQyQUoT2UQwiZZz6SIAWUQzr3MT+SIAWUQwAAgD+SlCAQkiIFIAiWIAVDAAAAAF0bOAIACyAKQQRqIQogASBSQQFqIlJHDQALCyAvICBqIS8gLUEBaiItIAJHDQALCwuEBQMbfwF7AX8CQCABQQFIDQAgAkEBSA0AIAJBf2ohBCABQX9qIQUgA0F/aiEGIAJB8P///wdxIQdBACEIIAJBEEkhCSAAKALsAyIKIQsDQAJAAkAgCCIAQQEgAEEBShtBf2oiDCAFIABBAWoiCCAFIAhIGyINSg0AIAogACACbGohDiADIAIgDGwiAGohDyAGIABqIRBBACERQQEhEgNAQQEhEwJAIBFBASARQQFKGyIAQX9qIhQgEUEBaiIVIAQgFSAESBsiFkoNACASIAQgEiAESBsgAGtBAmpBfHEhFyAQIABqIRggFCAWIABrQQJqIhlBfHEiGmohG0EBIRMgGUEESSEcIA8hHSAMIR4DQAJAAkACQCAcRQ0AIBQhAAwBC/0MAAAAAP///////////////yAT/RwAIR8gFyETIBghAANAIB8gAP1cAAD9iQH9qQH9TiEfIABBBGohACATQXxqIhMNAAsgHyAfIB/9DQgJCgsMDQ4PAAECAwABAgP9TiIfIB8gH/0NBAUGBwABAgMAAQIDAAECA/1O/RsAIRMgGyEAIBkgGkYNAQsDQCATIB0gAGotAABxIRMgACAWSCEgIABBAWohACAgDQALCyAdIAJqIR0gGCACaiEYIB4gDUghACAeQQFqIR4gAA0ACwsgDiARaiATOgAAIBJBAWohEiAVIREgFSACRw0ADAILC0EAIQACQCAJDQAgCyEAIAchEwNAIAD9DAEBAQEBAQEBAQEBAQEBAQH9CwAAIABBEGohACATQXBqIhMNAAsgByEAIAIgB0YNAQsDQCALIABqQQE6AAAgAiAAQQFqIgBHDQALCyALIAJqIQsgCCABRw0ACwsL9RYDOH8GewR/AkAgAkEBSA0AIAFBBEgNACABQQJ0IQUgAUEHdCEGIARBBHQhByABQfwAbCEIIAFB+ABsIQkgAUH0AGwhCiABQfAAbCELIAFB7ABsIQwgAUHoAGwhDSABQeQAbCEOIAFB4ABsIQ8gAUHcAGwhECABQdgAbCERIAFB1ABsIRIgAUHQAGwhEyABQcwAbCEUIAFByABsIRUgAUHEAGwhFiABQQZ0IRcgAUE8bCEYIAFBOGwhGSABQTRsIRogAUEwbCEbIAFBLGwhHCABQShsIR0gAUEkbCEeIAFBBXQhHyABQRxsISAgAUEYbCEhIAFBFGwhIiABQQR0ISMgAUEMbCEkIAFBA3QhJSADIARBDGwiJmohJyADIARBA3QiKGohKSADIARBAnQiKmohK0EAISwgACEtIAMhLiACIS8DQAJAAkAgAiAsayIwQQRIDQAgMEEgIDBBIEgiMRshMiADICxBAnRqITMgACAsIAFsQQJ0aiE0QQAhNUEEITYgJyE3IC0hOCApITkgLiE6ICshOwNAIDUhPCA2ITUgMyA8IARsQQJ0aiI2IDQgPEECdGoiPP0AAAAiPSA8IAVq/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCAlav0AAAAiQCA8ICRq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwAAIDYgKmoiQyA/IEL9DQgJCgsMDQ4PGBkaGxwdHh/9CwAAIDYgKGoiRCA9ID79DQgJCgsYGRobDA0ODxwdHh8iPSBAIEH9DQgJCgsYGRobDA0ODxwdHh8iPv0NAAECAwQFBgcQERITFBUWF/0LAAAgNiAmaiJFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LAABBBCFGAkAgMEEHTA0AIDYgPCAjav0AAAAiPSA8ICJq/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCAhav0AAAAiQCA8ICBq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwAQIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAECBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAECBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LABACQCAwQQxODQBBCCFGDAELIDYgPCAfav0AAAAiPSA8IB5q/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCAdav0AAAAiQCA8IBxq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwAgIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAICBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAICBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LACACQCAwQRBODQBBDCFGDAELIDYgPCAbav0AAAAiPSA8IBpq/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCAZav0AAAAiQCA8IBhq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwAwIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAMCBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAMCBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LADACQCAwQRRODQBBECFGDAELIDYgPCAXav0AAAAiPSA8IBZq/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCAVav0AAAAiQCA8IBRq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwBAIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAQCBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAQCBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LAEACQCAwQRhODQBBFCFGDAELIDYgPCATav0AAAAiPSA8IBJq/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCARav0AAAAiQCA8IBBq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwBQIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAUCBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAUCBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LAFACQCAwQRxODQBBGCFGDAELIDYgPCAPav0AAAAiPSA8IA5q/QAAACI+/Q0AAQIDEBESEwQFBgcUFRYXIj8gPCANav0AAAAiQCA8IAxq/QAAACJB/Q0AAQIDEBESEwQFBgcUFRYXIkL9DQABAgMEBQYHEBESExQVFhf9CwBgIEMgPyBC/Q0ICQoLDA0ODxgZGhscHR4f/QsAYCBEID0gPv0NCAkKCxgZGhsMDQ4PHB0eHyI9IEAgQf0NCAkKCxgZGhsMDQ4PHB0eHyI+/Q0AAQIDBAUGBxAREhMUFRYX/QsAYCBFID0gPv0NCAkKCwwNDg8YGRobHB0eH/0LAGACQCAxRQ0AQRwhRgwBCyA2IDwgC2r9AAAAIj0gPCAKav0AAAAiPv0NAAECAxAREhMEBQYHFBUWFyI/IDwgCWr9AAAAIkAgPCAIav0AAAAiQf0NAAECAxAREhMEBQYHFBUWFyJC/Q0AAQIDBAUGBxAREhMUFRYX/QsAcCBDID8gQv0NCAkKCwwNDg8YGRobHB0eH/0LAHAgRCA9ID79DQgJCgsYGRobDA0ODxwdHh8iPSBAIEH9DQgJCgsYGRobDA0ODxwdHh8iPv0NAAECAwQFBgcQERITFBUWF/0LAHAgRSA9ID79DQgJCgsMDQ4PGBkaGxwdHh/9CwBwQSAhRgsCQCBGIDJODQAgNyBGQQJ0IkVqITYgOCAFIEZsaiE8IDkgRWohQyA6IEVqIUQgOyBFaiFFA0AgRCA8KAIANgIAIEUgPEEEaigCADYCACBDIDxBCGooAgA2AgAgNiA8QQxqKAIANgIAIDZBBGohNiA8IAVqITwgQ0EEaiFDIERBBGohRCBFQQRqIUUgRkEBaiJGIDJIDQALCyA3IAdqITcgOEEQaiE4IDkgB2ohOSA6IAdqITogOyAHaiE7IDVBBGoiNiABTA0ADAILCyAwQQFIDQAgL0EBIC9BAUobIjxBICA8QSBIGyE7QQQhOiAtITIgKyE1IC4hNyApITggJyE5A0AgMiE8IDshRiA1ITYgNyFDIDghRCA5IUUDQCBDIDwoAgA2AgAgNiA8QQRqKAIANgIAIEQgPEEIaigCADYCACBFIDxBDGooAgA2AgAgPCAFaiE8IDZBBGohNiBDQQRqIUMgREEEaiFEIEVBBGohRSBGQX9qIkYNAAsgMkEQaiEyIDUgB2ohNSA3IAdqITcgOCAHaiE4IDkgB2ohOSA6QQRqIjogAUwNAAsLICdBgAFqIScgLSAGaiEtIClBgAFqISkgLkGAAWohLiArQYABaiErIC9BYGohLyAsQSBqIiwgAkgNAAsLC9EDAQ5/AkAgBEEBSA0AIAZBAUgNACABQQJ0IQcgA0ECdCEIIAIgAGshCSADIAFrQQJ0IQpBACELA0AgCSAKIAtsaiEMQQAhDUEAIQ4DQEEAIQ8CQCAFIA1BAnRqIgMoAgQiECADKAIAIhFrIhJBBEgNACAAIA5BAnRqIQMgAiARQQJ0aiEBQQAhDwNAIAEgA/0AAgD9CwIAIANBEGohAyABQRBqIQEgDyITQQRqIQ8gE0EIaiASTA0ACwsCQCAPIBJODQACQAJAIBAgDyARamsiEEEETw0AIA8hEwwBCwJAIAwgEUECdCIBaiAOQQJ0IgNrQRBPDQAgDyETDAELIA8gEEF8cSIUaiETIAAgAyAPQQJ0Ig9qaiEDIAIgDyABamohASAUIQ8DQCABIAP9AAIA/QsCACADQRBqIQMgAUEQaiEBIA9BfGoiDw0ACyAQIBRGDQELIAAgE0ECdCIBIA5BAnRqaiEDIAIgASARQQJ0amohAQNAIAEgAygCADYCACADQQRqIQMgAUEEaiEBIBNBAWoiEyASSA0ACwsgEkEHakF4cSAOaiEOIA1BAmoiDSAGSA0ACyAAIAdqIQAgAiAIaiECIAtBAWoiCyAERw0ACwsL+AIBCX8CQCADQQFIDQBBACEEAkAgA0EISQ0AIAFBAUcNACACQfz///8DcUUNACACQQJ0IQUgACEGIANB/P///wdxIgQhBwNAIAYgBWogBv0AAgD9CwIAIAZBEGohBiAHQXxqIgcNAAsgAyAERg0BCyAEIQgCQCADQQNxIgdFDQAgBCAHaiEIIAFBAnQhBSACQQJ0IQkgACAEIAFsQQJ0aiEGA0AgBiAJaiAGKAIANgIAIAYgBWohBiAHQX9qIgcNAAsLIAQgA2tBfEsNACAIIAFsQQJ0IgcgAkECdCIGaiEFIAEgCEEBamxBAnQiCSAGaiEEIAEgCEECamxBAnQiAiAGaiEKIAEgCEEDamxBAnQiCyAGaiEMIAFBBHQhASADIAhrIQYDQCAAIAVqIAAgB2ooAgA2AgAgACAEaiAAIAlqKAIANgIAIAAgCmogACACaigCADYCACAAIAxqIAAgC2ooAgA2AgAgACABaiEAIAZBfGoiBg0ACwsL8TkWAX8CfQJ/An0HfwN9AX8CewJ9DH8BfQF/AX0Nfxx9An8BfQd/C3sEfwN7CX8CQCACQQJIDQAgAUECSA0AIAAoAugCIgeyIghDAAAAP5QhCSAAKALYAiIKQQdqQQN1IQsgACoC5AghDCAAKgLgCCENIAAoAqQBIQ4gACgC7AMhDyAAKAKEAyEQIAAoAoADIRFBACESQQBBDiAKQXBqIAAoAuACIhNBAEgbIhSyIApBfmqylvwAIBRBAEgbIhSyIRUgCrJDrkcBwJIhFiAHQQF0siEXIAAoAugDIhj9ESEZIAf9ESEaIAggCJIhGyATsiEcIARBAnQhHSAEQQV0IR4gGEECdCEfIAJBfmohICABQX5qISEgACgCuAIiIiAHQQJ0IgJqISNBACACayEKIBRBAnVBAnQhJCAAKAKMAyIlISYDQCAFIBJBA3QiJ0EIaiICIAUgAkgbIihBDGqyISkgEiADbCEqICdBdGqyIStBACECICggJ2tBCEchLCAnIARsQQJ0IS0gJ0EBciAEbEECdCEuICdBAnIgBGxBAnQhLyAnQQNyIARsQQJ0ITAgJ0EEciAEbEECdCExICdBBXIgBGxBAnQhMiAnQQZyIARsQQJ0ITMgJ0EHciAEbEECdCE0ICYhNQNAIAQgAiI2QQN0IjdBCGoiAiAEIAJIGyE4IBAgNiAqaiIBQQJ0IgJqKgIAITkgESACaioCACE6IBAgASADakECdCIBaioCACE7IBAgAkEEaiICaioCACE8IBEgAWoqAgAhPSARIAJqKgIAIT4gECABQQRqIgJqKgIAIT8gESACaioCACFAAkACQAJAIBMNACA6IUEMAQsCQCA+IDqTIAleDQACQCA6ID6TIAlfRQ0AID4gCJIhPgwBCyA+IBuSIT4LAkAgPSA6kyAJXg0AAkAgOiA9kyAJX0UNACA9IAiSIT0MAQsgPSAbkiE9CyA6IAiSIUECQCBAIDqTIAleDQACQCA6IECTIAlfRQ0AIEAgCJIhQAwBCyBAIBuSIUALAkAgQSA+liA9IECWlkMAAAAAYA0AIEAgCJIhQCA9IAiSIT0gPiAIkiE+IEEgCJIhQQsgDSA3QXRqsl8NACANIDhBDGqyYA0AIAwgK18NACAMIClgDQACQCAAKALUArIiQiAVkiAAKgLwByJDlUMAAADAkosiPUMAAIA/Xw0AQwAAgD9DAAAAQCA9k0NvEgM6l5UhPQsgBSAnTA0BIAQgN0wNASAAKgL0ByFEID0gACgCvAIgJGoqAgBDvTeGNZKVQwAAgECXIkUgACoClAggHJSTQwAAQECXIUYgACoCyAhDAAAAP5RDAAAAv5IhRyAAKgLECEMAAAC/lEMAAAA/kiFIIAAqArwIIAAqAsAIIj2UIUkgACoCuAggPZQhSiAAKgK0CCA9lCFLIAAqAoAIIUwgACoCmAghTSAAKgKQCCFOIAAqArAIIU8gACoCpAghUCAAKgKsCCFRIAAqAqAIIVIgACoCqAghUyAAKgKcCCFUICchVQNAICUgVSAEbEECdGohViBJIE8gRyBVs5MiPZSSITwgSiBRID2UkiE/IEsgUyA9lJIhVyA3IVgDQAJAIEUgUCBIIFizkiI9lCA8kiBGIFIgPZQgP5IgHJRDbxKDOpeVIkCUIE2SIj4gPpRDbxKDOpIgQCBUID2UIFeSlCBOkiJAIECUkpGVIjpDAACAP18NAEMAAIC/IDqVQwAAAECSIToLICND2w9JQEPbD8k/ID6LIkEgQIsiOZYgQSA5l0MI5TwekpUiOyA7lCI9Q0cKQLyUQwKrVz2SID2UQ1t07r2SID2UQ0IwRj6SID2UQ6BNqr6SID2UQ4L+fz+SIDuUIj2TID0gOSBBXhsiPZMgPSA+QwAAAABeGyI9jCA9IEBDAAAAAF0bIESUIEyTIBeSIj78ACIUQQJ0aiECIAchAQNAIAIgCmohAiAUIAEgB2siAWogB04NAAsgViBYQQJ0aiACIB9DAAAAACA6IByUQwAAAECSIEOUIEKTIj0gFpYgPUMAAAAAXRsiPfwAIllsaiJaQQRqKAIAIltBCHZB/wFxQRAgPSA9j5NDAACAQZT8ACIBayA+IBSyk0MAAIBBlPwAIhRsIlxsIFooAgAiWkEIdkH/AXFBgAIgAUEEdCBcamsiXWxqIAIgGCBZQQJ0QQRqbGoiAigCACJZQQh2Qf8BcUEQIBRrIAFsIl5saiACQQRqKAIAIgJBCHZB/wFxIAEgFGwiAWxqQYD+A3EgW0H/gfwHcSBcbCBaQf+B/AdxIF1saiBZQf+B/AdxIF5saiACQf+B/AdxIAFsakEIdkH/gfwHcXJBgICAeHI2AgAgWEEBaiJYIDhIDQALIFVBAWoiVSAoTg0CDAALCyA4IDdrIQECQCBBIECTiyA+ID2Ti5dDAABQQWANACA5ID+TiyA8IDuTi5dDAABQQWANACABQQhHDQAgLA0AIAcgPSBAkiA+kiBBkkMAAIA+lPwAaiECA0AgAiAHayICIAdODQALIA8gAkEDdSALbGogPCA5kiA7kiA/kkMAAIA+lPwAQQN1ai0AAEUNACBBQwAAgEeU/AAiAUEQdSECAkAgE0UNACAHIAJqIQIDQCACIAdrIgIgB04NAAsLIA4gAUEIdkHwAXEgOUMAAIBHlPwAIgFBDHZBD3FyQQV0aiIU/QAEACFfICIgAUEQdSAYbEECdGogAkECdGoiAv1dAAD9iQEhYCAU/QAEECFhIAIgH2r9CgAA/YoBIWIgPkMAAIBHlPwAIgFBEHUhAgJAIBNFDQAgByACaiECA0AgAiAHayICIAdODQALCyBfIGD9lQEhXyBhIGL9lQEhYCAOIAFBCHZB8AFxIDxDAACAR5T8ACIBQQx2QQ9xckEFdGoiFP0ABAAgIiABQRB1IBhsQQJ0aiACQQJ0aiIC/V0AAP2JAf2VASFhIBT9AAQQIAIgH2r9CgAA/YoB/ZUBIWIgPUMAAIBHlPwAIgFBEHUhAgJAIBNFDQAgByACaiECA0AgAiAHayICIAdODQALCyBfIGD9jgEhXyBhIGL9jgEhYCAOIAFBCHZB8AFxIDtDAACAR5T8ACIBQQx2QQ9xckEFdGoiFP0ABAAgIiABQRB1IBhsQQJ0aiACQQJ0aiIC/V0AAP2JAf2VASAU/QAEECACIB9q/QoAAP2KAf2VAf2OASFiIEBDAACAR5T8ACIBQRB1IQICQCATRQ0AIAcgAmohAgNAIAIgB2siAiAHTg0ACwsgDiABQQh2QfABcSA/QwAAgEeU/AAiAUEMdkEPcXJBBXRqIhT9AAQQIWMgIiABQRB1IBhsQQJ0aiACQQJ0aiICIB9q/QoAACFkIBT9AAQAIWUgAv1dAAAhZiAlIDdBAnRqIgIgLWoiASBfIGD9DQABAgMEBQYHEBESExQVFhcgXyBg/Q0ICQoLDA0ODxgZGhscHR4f/Y4BQQL9jQEiZyBn/Q0AAQIDBAUGBwABAgMEBQYHIl8gZyBn/Q0ICQoLDA0ODwgJCgsMDQ4PIF/9kQFBA/2MASJf/QwAAAAAAAAAAP//////////ImD9Tv2OAf0MIAAgACAAIAAgACAAIAAgACJh/Y4BImhBBv2MASBoIF9BAf2LASJp/Y4BImhBBv2MAf1m/QwAAAD/AAAA/wAAAP8AAAD/Il/9UP0LAAAgASBoIGn9jgEiaEEG/YwBIGggaf2OAUEG/YwB/WYgX/1Q/QsAECACIC5qIgEgZyBiIGUgZv2JAf2VASBjIGT9igH9lQH9jgEiaf0NAAECAwQFBgcQERITFBUWFyBiIGn9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBAv2NASBn/ZEBQQP9jAEiYv2OASJnIGf9DQABAgMEBQYHAAECAwQFBgciaSBnIGf9DQgJCgsMDQ4PCAkKCwwNDg8gaf2RAUED/YwBImkgYP1O/Y4BIGH9jgEiY0EG/YwBIGMgaUEB/YsBImn9jgEiY0EG/YwB/WYgX/1Q/QsAACABIGMgaf2OASJjQQb9jAEgYyBp/Y4BQQb9jAH9ZiBf/VD9CwAQIAIgL2oiASBnIGL9jgEiZyBn/Q0AAQIDBAUGBwABAgMEBQYHImkgZyBn/Q0ICQoLDA0ODwgJCgsMDQ4PIGn9kQFBA/2MASJpIGD9Tv2OASBh/Y4BImMgaUEB/YsBImn9jgEiZCBp/Y4BImVBBv2MASBlIGn9jgFBBv2MAf1mIF/9UP0LABAgASBjQQb9jAEgZEEG/YwB/WYgX/1Q/QsAACACIDBqIgEgZyBi/Y4BImcgZ/0NAAECAwQFBgcAAQIDBAUGByJpIGcgZ/0NCAkKCwwNDg8ICQoLDA0ODyBp/ZEBQQP9jAEiaSBg/U79jgEgYf2OASJjIGlBAf2LASJp/Y4BImQgaf2OASJlQQb9jAEgZSBp/Y4BQQb9jAH9ZiBf/VD9CwAQIAEgY0EG/YwBIGRBBv2MAf1mIF/9UP0LAAAgAiAxaiIBIGcgYv2OASJnIGf9DQABAgMEBQYHAAECAwQFBgciaSBnIGf9DQgJCgsMDQ4PCAkKCwwNDg8gaf2RAUED/YwBImkgYP1O/Y4BIGH9jgEiYyBpQQH9iwEiaf2OASJkIGn9jgEiZUEG/YwBIGUgaf2OAUEG/YwB/WYgX/1Q/QsAECABIGNBBv2MASBkQQb9jAH9ZiBf/VD9CwAAIAIgMmoiASBnIGL9jgEiZyBn/Q0AAQIDBAUGBwABAgMEBQYHImkgZyBn/Q0ICQoLDA0ODwgJCgsMDQ4PIGn9kQFBA/2MASJpIGD9Tv2OASBh/Y4BImMgaUEB/YsBImn9jgEiZCBp/Y4BImVBBv2MASBlIGn9jgFBBv2MAf1mIF/9UP0LABAgASBjQQb9jAEgZEEG/YwB/WYgX/1Q/QsAACACIDNqIgEgZyBi/Y4BImcgZ/0NAAECAwQFBgcAAQIDBAUGByJpIGcgZ/0NCAkKCwwNDg8ICQoLDA0ODyBp/ZEBQQP9jAEiaSBg/U79jgEgYf2OASJjIGlBAf2LASJp/Y4BImQgaf2OASJlQQb9jAEgZSBp/Y4BQQb9jAH9ZiBf/VD9CwAQIAEgY0EG/YwBIGRBBv2MAf1mIF/9UP0LAAAgAiA0aiICIGcgYv2OASJiIGL9DQABAgMEBQYHAAECAwQFBgciZyBiIGL9DQgJCgsMDQ4PCAkKCwwNDg8gZ/2RAUED/YwBImIgYP1O/Y4BIGH9jgEiYSBiQQH9iwEiYP2OASJiIGD9jgEiZ0EG/YwBIGcgYP2OAUEG/YwB/WYgX/1Q/QsAECACIGFBBv2MASBiQQb9jAH9ZiBf/VD9CwAADAELID9DAACAR5T8ACFYIDtDAACAR5T8ACECIDxDAACAR5T8ACFqIDlDAACAR5T8ACFrIEBDAACAR5T8ACFcID1DAACAR5T8ACEUID5DAACAR5T8ACFsIEFDAACAR5T8ACFtAkACQAJAAkACQCATRQ0AIAFBCEcNASAFICdMDQUgWCACa0EDdSBqIGtrQQN1IgFrQQN1Ilj9Ef0MAAAAAAEAAAACAAAAAwAAACJg/bUBIAIga2tBA3X9Ef2uASFoIFwgFGtBA3UgbCBta0EDdSICa0EDdSJc/REgYP21ASAUIG1rQQN1/RH9rgEhbiBYQQJ0/REhbyBcQQJ0/REhcCAC/REgYP21ASBt/RH9rgEhXyAB/REgYP21ASBr/RH9rgEhYCACQQJ0/REhZyABQQJ0/REhaSA1IQIgJyEBA0AgAiAOIF9BCP2tAf0M8AAAAPAAAADwAAAA8AAAACJj/U4gYEEM/a0B/QwPAAAADwAAAA8AAAAPAAAAImT9Tv1QQQX9qwEiYf0bAGoiFP0ABAAgIiBfQRD9rAEiYiBiIBr9PyAa/U79sQEiYiBgQRD9rAEgGf21Af2uASBiIBr9PyAa/U79sQFBAv2rASJi/RsAaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJlIA4gYf0bAWoiFP0ABAAgIiBi/RsBaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJm/Q0AAQIDBAUGBxAREhMUFRYXIGUgZv0NCAkKCwwNDg8YGRobHB0eH/2OAUEI/Y0BIA4gYf0bAmoiFP0ABAAgIiBi/RsCaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJlIA4gYf0bA2oiFP0ABAAgIiBi/RsDaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJh/Q0AAQIDBAUGBxAREhMUFRYXIGUgYf0NCAkKCwwNDg8YGRobHB0eH/2OAUEI/Y0B/Wb9DAAAAP8AAAD/AAAA/wAAAP8iZf1Q/QsAACACQRBqIA4gXyBn/a4BImJBCP2tASBj/U4gYCBp/a4BImNBDP2tASBk/U79UEEF/asBImH9GwBqIhT9AAQAICIgYkEQ/awBImIgYiAa/T8gGv1O/bEBImIgY0EQ/awBIBn9tQH9rgEgYiAa/T8gGv1O/bEBQQL9qwEiYv0bAGoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYyAOIGH9GwFqIhT9AAQAICIgYv0bAWoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiZP0NAAECAwQFBgcQERITFBUWFyBjIGT9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBCP2NASAOIGH9GwJqIhT9AAQAICIgYv0bAmoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYyAOIGH9GwNqIhT9AAQAICIgYv0bA2oiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYf0NAAECAwQFBgcQERITFBUWFyBjIGH9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBCP2NAf1mIGX9UP0LAAAgAiAdaiECIGkgb/2uASFpIGcgcP2uASFnIGggYP2uASFgIG4gX/2uASFfIAFBAWoiASAoSA0ADAYLCyABQQhGDQEgBSAnTA0EICUgN0ECdGohcSBYIGprQQN1IXIgXCBsa0EDdSFzIAIga2tBA3UhdCAUIG1rQQN1IXUgJyF2DAILIAUgJ0wNAyAlIDdBAnRqIXEgWCBqa0EDdSFyIFwgbGtBA3UhcyACIGtrQQN1IXQgFCBta0EDdSF1ICchdgwCCyAFICdMDQIgWCACa0EDdSBqIGtrQQN1IgFrQQN1Ilj9Ef0MAAAAAAEAAAACAAAAAwAAACJg/bUBIAIga2tBA3X9Ef2uASFoIFwgFGtBA3UgbCBta0EDdSICa0EDdSJc/REgYP21ASAUIG1rQQN1/RH9rgEhbiBYQQJ0/REhbyBcQQJ0/REhcCAC/REgYP21ASBt/RH9rgEhXyAB/REgYP21ASBr/RH9rgEhYCACQQJ0/REhZyABQQJ0/REhaSA1IQIgJyEBA0AgAiAOIF9BCP2tAf0M8AAAAPAAAADwAAAA8AAAACJj/U4gYEEM/a0B/QwPAAAADwAAAA8AAAAPAAAAImT9Tv1QQQX9qwEiYf0bAGoiFP0ABAAgIiBfQRD9rAEgYEEQ/awBIBn9tQH9rgFBAv2rASJi/RsAaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJlIA4gYf0bAWoiFP0ABAAgIiBi/RsBaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJm/Q0AAQIDBAUGBxAREhMUFRYXIGUgZv0NCAkKCwwNDg8YGRobHB0eH/2OAUEI/Y0BIA4gYf0bAmoiFP0ABAAgIiBi/RsCaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJlIA4gYf0bA2oiFP0ABAAgIiBi/RsDaiJY/V0AAP2JAf2VASAU/QAEECBYIB9q/QoAAP2KAf2VAf2OASJh/Q0AAQIDBAUGBxAREhMUFRYXIGUgYf0NCAkKCwwNDg8YGRobHB0eH/2OAUEI/Y0B/Wb9DAAAAP8AAAD/AAAA/wAAAP8iZf1Q/QsAACACQRBqIA4gXyBn/a4BImJBCP2tASBj/U4gYCBp/a4BImNBDP2tASBk/U79UEEF/asBImH9GwBqIhT9AAQAICIgYkEQ/awBIGNBEP2sASAZ/bUB/a4BQQL9qwEiYv0bAGoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYyAOIGH9GwFqIhT9AAQAICIgYv0bAWoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiZP0NAAECAwQFBgcQERITFBUWFyBjIGT9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBCP2NASAOIGH9GwJqIhT9AAQAICIgYv0bAmoiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYyAOIGH9GwNqIhT9AAQAICIgYv0bA2oiWP1dAAD9iQH9lQEgFP0ABBAgWCAfav0KAAD9igH9lQH9jgEiYf0NAAECAwQFBgcQERITFBUWFyBjIGH9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBCP2NAf1mIGX9UP0LAAAgAiAdaiECIGkgb/2uASFpIGcgcP2uASFnIGggYP2uASFgIG4gX/2uASFfIAFBAWoiASAoSA0ADAMLCwNAAkAgBCA3TA0AIHYgJ2siASBybCBqaiABIHRsIGtqIgJrQQN1IXcgASBzbCBsaiABIHVsIG1qIgFrQQN1IXggcSB2IARsQQJ0aiFYIDchWwNAIFggIiACQRB1IBhsQQJ0aiABQRB1QQJ0aiJcKAIEIl1BCHZB/wFxQRAgAkEMdkEPcSIUayABQQx2QQ9xIllsIlpsIFwoAgAiXkEIdkH/AXFBgAIgFEEEdCBaamsiVmxqIFwgH2oiXCgCACJVQQh2Qf8BcSAUQRAgWWtsInlsaiBcKAIEIlxBCHZB/wFxIBQgWWwiFGxqQYD+A3EgXUH/gfwHcSBabCBeQf+B/AdxIFZsaiBVQf+B/AdxIHlsaiBcQf+B/AdxIBRsakEIdkH/gfwHcXJBgICAeHI2AgAgAiB3aiECIAEgeGohASBYQQRqIVggW0EBaiJbIDhIDQALCyB2QQFqInYgKE4NAgwACwsDQAJAIAQgN0wNACB2ICdrIgIgcmwgamogAiB0bCBraiIUa0EDdSF3IAIgc2wgbGogAiB1bCBtaiJYa0EDdSF4IHEgdiAEbEECdGohXCA3IVsDQCAHIFhBEHUiAmohASAjIAJBAnRqIQIDQCACIApqIQIgASAHayIBIAdODQALIFwgAiAfIBRBEHUiXWxqIl5BBGooAgAiVkEIdkH/AXFBECAUQQx2QQ9xIgFrIFhBDHZBD3EiWWwiWmwgXigCACJeQQh2Qf8BcUGAAiABQQR0IFpqayJVbGogAiAYIF1BAnRBBGpsaiICKAIAIl1BCHZB/wFxIAFBECBZa2wieWxqIAJBBGooAgAiAkEIdkH/AXEgASBZbCIBbGpBgP4DcSBWQf+B/AdxIFpsIF5B/4H8B3EgVWxqIF1B/4H8B3EgeWxqIAJB/4H8B3EgAWxqQQh2Qf+B/AdxckGAgIB4cjYCACAUIHdqIRQgWCB4aiFYIFxBBGohXCBbQQFqIlsgOEgNAAsLIHZBAWoidiAoSA0ACwsgNUEgaiE1IDZBAWohAiA2ICFHDQALICYgHmohJiASICBHIQIgEkEBaiESIAINAAsLC7kJAgt/A3sCQCAFQQFIDQAgBkEQaiIIIAFBAnRqIglBfGohCiAEQQJ0IQsgBkEMaiEMIAJBf2ohDSAEQQhIIQ5BACEPA0ACQAJAIAdFDQBBAUF/IA9BAXEbIA9BAXYiAmohBkECIRAMAQsgD0EDbiIGQQF0IA8gBkEDbGsiEEECRnIiAkEBQX8gEBtqIQZBBEEBIBBBAUYbIRALAkAgAUEBSA0AIAAgBiANIAYgDUgbIgZBACAGQQBKGyABbEECdGohBiAAIAIgDSACIA1IGyABbEECdGohAkEAIREgEEF+aiESIAghEANAIAL9AAAAIhMgBv0AAAD9eyEUAkACQAJAIBIOAwABAgELIBMgFP17IRQMAQsgEyATIBT9e/17IRQLIBAgFP0LAAAgEEEQaiEQIAZBEGohBiACQRBqIQIgEUEEaiIRIAFIDQALCyAMIAgoAgA2AgAgCSAKKAIANgIAAkACQCAHRQ0AQQAhBiAODQEgDCECIAMhEANAIBBBEGogAkEEav0AAAAiFCAUIAL9AAAA/Xv9eyITIBQgFCACQQhq/QAAAP17/XsiFP0NCAkKCxgZGhsMDQ4PHB0eH/0LAAAgECATIBT9DQABAgMQERITBAUGBxQVFhf9CwAAIAJBEGohAiAQQSBqIRAgBiIRQQhqIQYgEUEQaiAETA0ADAILCwJAIA5FDQBBACEGDAELQQghECADIQIgDCEGA0AgAkEQaiAGQQRq/QAAACIUIBQgFCAG/QAAAP17/Xv9eyAUIAZBCGr9AAAA/XsiE/0NAAECAxAREhMICQoLGBkaGyIVIBQgFCAT/Xv9eyIU/Q0MDQ4PHB0eHwwNDg8cHR4f/QsAACACIBUgFP0NAAECAwQFBgcUFRYXCAkKC/0LAAAgAkEYaiECIAZBEGohBiAQQQZqIhAgBEwNAAsgEEF4aiEGCwJAIAYgBE4NAAJAIAdFDQAgAyAGQQJ0aiECA0AgAiAIIAZBAXRBfHFqIhBBBEF8IAZBAXEbaigCACIRQQF0Qf6D+A9xIBAoAgAiEEH/gfwHcUEGbGpBA3ZB/4H8B3EgEEEIdkH/AXFBBmwgEUEHdkH+A3FqQQV0QYD+A3FyQYCAgHhyNgIAIAJBBGohAiAEIAZBAWoiBkcNAAwCCwsgAyAGQQJ0aiECA0AgCCAGQQNuIhFBA3RqIRACQAJAAkACQCAGIBFBfWxqDgIBAAILIBAoAgQiEUECdEH8h/AfcSAQKAIAIhBBAnRB/IfwH3FqQQN2Qf+B/AdxIBFBBnZB/IfwH3EgEEEGdkH8h/AfcWpBBXRBgP6DeHFyIRAMAgsgECgCACIRQQh2Qf+B/AdxQQdsIBBBfGooAgAiEEEIdkH/gfwHcWpBBXRBgP6DeHEgEUH/gfwHcUEHbCAQQf+B/AdxakEDdkH/gfwHcXIhEAwBCyAQKAIEIhFBCHZB/4H8B3FBB2wgECgCCCIQQQh2Qf+B/AdxakEFdEGA/oN4cSARQf+B/AdxQQdsIBBB/4H8B3FqQQN2Qf+B/AdxciEQCyACIBBBgICAeHI2AgAgAkEEaiECIAQgBkEBaiIGRw0ACwsgAyALaiEDIA9BAWoiDyAFRw0ACwsL7hgOE38BewF9AXsBfQF7AX0BfwF7AX0BewF/AnsNfyABQQJ0IgRBBGohBSAAKAK4AyEGIAAoArQDIQcgACgCsAMhCCAAKAKsAyEBIAAoAtwDIQkgACgCyAMhCgJAAkAgACgCwAMiCyAAKALMAyIMTiINDQAgBSALTg0BCyAEQQJyIQ4CQCALIAxIDQAgBUEAIAsgBSALSBtrIQUgDkEAIAsgDiALSBtrIQ4LIAJBAnQiDyADQQJ0IhBKDQAgD0EEaiIDIApODQAgBSAKbCERIAogBGwhEiAEQQNyIApsIRMgBEECciAKbCEUIARBAXIgCmwhFQNAIAAgBCAPEI2AgIAAIAAgBSAPEI2AgIAAIAAgBCADIhYQjYCAgAAgACAFIBYQjYCAgAACQAJAIAEgDyASaiIDQQR0av0ABAAiF/0fAyIYIAEgDyARaiICQQR0av0ABAAiGf0fAyIalyABIANBBGoiDEEEdGr9AAQAIhv9HwMiHCABIAJBBGoiHUEEdGr9AAQAIh79HwMiH5eXIBggGpYgHCAflpYiGJNDKVyPPV4NACAXIBn96wEgGyAe/esB/esBIiAgFyAZ/eoBIBsgHv3qAf3qAf3lAf0fASAg/R8BQwrXoz2UQ4/CdTySXg0AAkACQCAYQ/YofD9eDQAgCCADQQJ0aioCACIYIAggAkECdGoqAgAiGpYgCCAMQQJ0aioCACIcIAggHUECdGoqAgAiH5aWIBggGpcgHCAfl5dD7FE4P5ReDQEMAgsgByADQQJ0aioCACAHIAJBAnRqKgIAlyAHIAxBAnRqKgIAIAcgHUECdGoqAgCXl0PNzAy/YA0BCyAIIANBAnQiA2oiISoCACAIIAJBAnRqKgIAlyEYIAggHUECdGoqAgAhGiAIIAxBAnRqKgIAIRwCQCAGIANqKAIAIAlGDQAgISAYOAIAIAcgA2pBgICA/Hs2AgALIBwgGpchGiAZIBf95QEhIv0MAACAPgAAgD4AAIA+AACAPiEgAkAgBiAPIBVqIgJBAnQiA2ooAgAgCUYNACABIAJBBHRqICIgIP3mASAX/eQB/QsEACAIIANqIBg4AgAgByADakGAgID8ezYCAAsgGiAYkyEaIB4gGf3lASEeIBsgF/3lASEjAkAgBiAPIBRqIgJBAnQiA2ooAgAgCUYNACABIAJBBHRqICL9DAAAAD8AAAA/AAAAPwAAAD/95gEgF/3kAf0LBAAgCCADaiAYOAIAIAcgA2pBgICA/Hs2AgALIBpDAACAPpQhHCAeICD95gEhGyAjICD95gEhHgJAIAYgDyATaiICQQJ0IgNqKAIAIAlGDQAgASACQQR0aiAi/QwAAEA/AABAPwAAQD8AAEA//eYBIBf95AH9CwQAIAggA2ogGDgCACAHIANqQYCAgPx7NgIACyAXIB795AEhFyAZIBv95AEhGSAcIBiSIRwCQCAGIA9BAWoiAyASaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAX/QsEACAIIAJqIBw4AgAgByACakGAgID8ezYCAAsgGSAX/eUBISICQCAGIAMgFWoiDEECdCICaigCACAJRg0AIAEgDEEEdGogIiAg/eYBIBf95AH9CwQAIAggAmogHDgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyAUaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAi/QwAAAA/AAAAPwAAAD8AAAA//eYBIBf95AH9CwQAIAggAmogHDgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyATaiICQQJ0IgNqKAIAIAlGDQAgASACQQR0aiAi/QwAAEA/AABAPwAAQD8AAEA//eYBIBf95AH9CwQAIAggA2ogHDgCACAHIANqQYCAgPx7NgIACyAXIB795AEhFyAZIBv95AEhGSAaQwAAAD+UIBiSIRwCQCAGIA9BAmoiAyASaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAX/QsEACAIIAJqIBw4AgAgByACakGAgID8ezYCAAsgGSAX/eUBISICQCAGIAMgFWoiDEECdCICaigCACAJRg0AIAEgDEEEdGogIiAg/eYBIBf95AH9CwQAIAggAmogHDgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyAUaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAi/QwAAAA/AAAAPwAAAD8AAAA//eYBIBf95AH9CwQAIAggAmogHDgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyATaiICQQJ0IgNqKAIAIAlGDQAgASACQQR0aiAi/QwAAEA/AABAPwAAQD8AAEA//eYBIBf95AH9CwQAIAggA2ogHDgCACAHIANqQYCAgPx7NgIACyAXIB795AEhFyAZIBv95AEhGSAaQwAAQD+UIBiSIRgCQCAGIA9BA2oiAyASaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAX/QsEACAIIAJqIBg4AgAgByACakGAgID8ezYCAAsgGSAX/eUBIRkCQCAGIAMgFWoiDEECdCICaigCACAJRg0AIAEgDEEEdGogGSAg/eYBIBf95AH9CwQAIAggAmogGDgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyAUaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiAZ/QwAAAA/AAAAPwAAAD8AAAA//eYBIBf95AH9CwQAIAggAmogGDgCACAHIAJqQYCAgPx7NgIACyAGIAMgE2oiAkECdCIDaigCACAJRg0BIAEgAkEEdGogGf0MAABAPwAAQD8AAEA/AABAP/3mASAX/eQB/QsEACAIIANqIBg4AgAgByADakGAgID8ezYCAAwBCyAAIA4gDxCNgICAACAAIAQgD0ECciIDEI2AgIAAIAAgDiADEI2AgIAAIAAgBSADEI2AgIAAIAAgDiAWEI2AgIAAQQEhJEEAIQMDQCAPIAMgBHIiJUECaiIDIAtBACADIAtOG0EAIA0bayAKbGohJiAlIApsIA9qIScgJUEBciIhIApsIA9qIShBASEdQQAhAwNAAkACQCABICcgA2oiAkEEdGoiKf0ABAAiF/0fAyIYIAEgAyAmaiIMQQR0aiIq/QAEACIb/R8DIhqXIAEgAkECaiIrQQR0aiIs/QAEACIZ/R8DIhwgASAMQQJqIi1BBHRqIi79AAQAIh79HwMiH5eXIBggGpYgHCAflpYiGJNDKVyPPV4NACAXIBv96wEgGSAe/esB/esBIiAgFyAb/eoBIBkgHv3qAf3qAf3lAf0fASAg/R8BQwrXoz2UQ4/CdTySXg0AAkACQCAYQ/YofD9eDQAgCCACQQJ0aioCACIYIAggDEECdGoqAgAiGpYgCCArQQJ0aioCACIcIAggLUECdGoqAgAiH5aWIBggGpcgHCAfl5dD7FE4P5ReRQ0CDAELIAcgAkECdGoqAgAgByAMQQJ0aioCAJcgByArQQJ0aioCACAHIC1BAnRqKgIAl5dDzcwMv2ANAQsCQCAGIAJBAXIiL0ECdCIwaigCACAJRg0AIAEgL0EEdGogGSAX/eUB/QwAAAA/AAAAPwAAAD8AAAA//eYBIBf95AH9CwQAIAggMGogCCArQQJ0IitqKgIAIAggAkECdCIvaioCACIYk0MAAAA/lCAYkjgCACAHIDBqIAcgL2oqAgAgByAraioCAJc4AgALAkAgBiAoIANqIgNBAnQiK2ooAgAgCUYNACABIANBBHRqICr9AAQAICn9AAQAIhf95QH9DAAAAD8AAAA/AAAAPwAAAD/95gEgF/3kAf0LBAAgCCAraiAIIAxBAnQiDGoqAgAgCCACQQJ0IjBqKgIAIhiTQwAAAD+UIBiSOAIAIAcgK2ogByAwaioCACAHIAxqKgIAlzgCAAsgBiADQQFqIgxBAnQiA2ooAgAgCUYNASABIAxBBHRqICr9AAQAICn9AAQA/eQBICz9AAQA/eQBIC79AAQA/eQB/QwAAIA+AACAPgAAgD4AAIA+/eYB/QsEACAIIANqIAggAkECdGoqAgAgCCAtQQJ0aioCAJc4AgAgByADakGAgID8ezYCAAwBCyAAICUgAyAPciIDQQFyIgIQjYCAgAAgACAhIAMQjYCAgAAgACAhIAIQjYCAgAALIB1BAXEhAkECIQNBACEdIAINAAsgJEEBcSECQQIhA0EAISQgAg0ACwsgFiAQSg0BIBYhDyAWQQRqIgMgCkgNAAsLC/YUDQR/CH0BewN9A3sBfwF7AX0BfwF7CX0CfwJ9I4CAgIAAQSBrIgMkgICAgAACQCAAKAK4AyAAKALIAyABbCACaiIEQQJ0aiIFKAIAIAAoAtwDIgZGDQAgBSAGNgIAIAAgACgC5ANBAWo2AuQDIAAgACoChAQiByAAKALQAyABQQR0aiIFKgIAIAAoAtQDIAJBBHRqIgEqAgQiCJQiCSAIIAEqAgCUIgogBSoCBCAIjJQiC0NvEgM9IAMQjoCAgAAgAEHoBGogAEHkBGogAP1cAuAE/VYCAAH9VgIAAkMAAIA/IAMqAggiDJMiDUMAAAA/lP0T/eYBIAMqAgQiDkMfhWs/lP0TIABB3ARqIABB2ARqIAD9XALUBP1WAgAB/VYCAAIiD/3mAf3kAUMxuyc+IAAqAsAEIAqUIAAqArwEIAmUkiAAKgLEBCALlJIiEEOamRk/lEMfhYs/kiIRkSARlJVDUrgeP5JD+aDnPiAQQ6Rwvb+UQxTQxD+SIhCRIBCUlSISQ65HYT2UkiADKgIAlP0TIABB9ARqIABB8ARqIAD9XALsBP1WAgAB/VYCAAIiE/3mAf3kASEUIAMqAgwhEAJAIA1DbxIDO18NACAFKgIIIhEgEfwAIgJBHyACQR9IGyICspP9EyEVIAAoArABIQYgACoChAj8ACEWAkAgACoC0AUiEUMK1yM8Xw0AIA1DAADgQJQgEZQgECAKlCAHkiAAKgLYBZMiESARlCAAKgKABCAQIAmUkiAAKgLUBZMiESARlJIgACoCiAQgECALlJIgACoC3AWTIhEgEZSSQ5e2lDSUQwAAgD+Slf0T/QwAAEA/hetRPwAAgD8AAAAA/eYBIBT95AEhFAsgFCAAQZgFaiAAQZQFaiAA/VwCkAX9VgIAAf1WAgACIAYgFkGQBGxqIAJBBHRqIgL9AAQQIAL9AAQAIhf95QEgFf3mASAX/eQB/eYBIAAqApwFIA2U/RP95gEiF/3lASAAQYAFaiAAQfwEaiAA/VwC+AT9VgIAAf1WAgACIBBD7FE4P5T9E/3mASAQQwrXoz6UIAAqAoQFlCABKgIIlP0T/eQB/Qw7qri/O6q4vzuquL87qri//eYB/QwAAKDCAACgwgAAoMIAAKDC/esBIhX9aCIU/fgBQRf9qwH9DAAAgD8AAIA/AACAPwAAgD/9rgH95gEgFSAU/eUBIhX9DCQUoT0kFKE9JBShPSQUoT395gH9DAiZZz4ImWc+CJlnPgiZZz795AEgFf3mAf0MOvcxPzr3MT869zE/OvcxP/3kASAV/eYB/QwAAIA/AACAPwAAgD8AAIA//eQB/eYBIBf95AEhFAtDAAAAACEYAkAgDUNvEoM7Xw0AIBBDAAAAAF8NAEMAAIA/IBAgCJSVIRgLIBhDrMUnN10hGQJAAkAgDEMK16M8X0UNACAMIRAMAQv9DAAAAAAAAAAAAAAAAAAAAAAhGgJAIAAqAugIIhBDAAAAAF8NACABKgIMIghDAAAAAF0NACAAKALYAyAI/ABBCXRqIgFBgARqIgIgBSoCDEMAAABDlCIR/AAiBUEBakH/AHFBAnQiBmoqAgAgAiAFQf8AcUECdCIFaioCACIbkyARIBGPkyIRlCAbkiARIAEgBmoqAgAgASAFaioCACIbk5QgG5IiEZMgCCAIj5OUIBGSIBCU/RP9DGZmZj8zM3M/KVyPPwAAAAD95gEhGgsCQCAAKgK0ByIcQwrXIzxfDQAgCkMK16M8Xw0AIAlDAACoQZRDAACAPyAKQ4/C9T2SlSIIlCEdIAAqArgHIhBDzcxMPpQhHiAQQ5qZGT6UIR8gEEMK16M+lEMAAIBEkiEgIAhDAACoQZQgC5QhISAAKAKMASEBQQAhAv0MAAAAAAAAAAAAAAAAAAAAACIXIRUDQCABICEgArMiEEN7FC4+lCIiQwAAgD+SIhuUQwAAgESSIghDPQrXPpQiEfwAQQh0IgVBgAJqQYD+A3FqIgYgICAdIBuUkiIbQz0K1z6UIB+SIiP8ACIWQf8BcSIkaiwAACIlsiAjICOPkyIjIAEgBUGA/gNxaiIFIBZBAWpB/wFxIhZqLAAAIAUgJGosAAAiBWuylCAFspIiJpMgIyAGIBZqLAAAICVrspSSIBEgEY+TlCAmkiIRQ2Dl0D2UIBuSIiMgI4+TIicgASARQ4/CdT2UIAhDexSuPpSSIib8AEEIdCIFQYACakGA/gNxaiIGICP8ACIWQQFqQf8BcSIkaiwAACAGIBZB/wFxIhZqLAAAIgZrspQgBrKSICcgASAFQYD+A3FqIgUgJGosAAAgBSAWaiwAACIFa7KUIAWykiIjkyAmICaPk5QgI5JDJJf/O5SLQ2ZmxsCUQwAAgD+SQwAAAACXIiMgI5QgEUPrUTg+lCAbQzMzo0CUkiIRIBGPkyIbIAEgCEOuR2E+lCAekiII/ABBCHQiBUGAAmpBgP4DcWoiBiAR/AAiFkEBakH/AXEiJGosAAAgBiAWQf8BcSIWaiwAACIGa7KUIAaykiAbIAEgBUGA/gNxaiIFICRqLAAAIAUgFmosAAAiBWuylCAFspIiEZMgCCAIj5OUIBGSQ7x0kzuUQ83MDD+SQwAAAACXIBBDvXQTvpRDAACAP5KUlP0TIBcgECAQlEML16M8lEPNzEw9kv0gAEML12M/ICKT/SABIBBDMQisPZRDexSuPpL9IAL95gEgFf3kASEVIAJBAWoiAkEGRw0ACyAVIApDzcwMv5RDAACAP5IgCkMAAKBAlEMAAIA/lpQgHJT9E/3mASAa/eQBIRoLQwAAAAAhEAJAIAAqAsgFIghDCtejPF8NACAKQ4/CdTxfDQAgB0MAUBFGYA0AQwAAFkYgB5MgCpUiEUMAQBxIYA0AQwAAgD8gCkMAABBBlEMAAIA/lkOJ0l47lCARQxe3UbeUQwAAAECSQwAAgD+WlCAIlCAAKAKoAyIBIAAqAogEIBEgC5SSQw502juUQwAAgEeSIhD8AEEIdCICQYACakGA/gNxaiIFIAAqAoAEIBEgCZSSIAAqAsAFIgggCJKSQw502juUQwAAgEeSIgj8ACIGQQFqQf8BcSIWai0AALMgBSAGQf8BcSIGai0AALMiEZMgCCAIj5MiCJQgEZIgCCABIAJBgP4DcWoiASAWai0AALMgASAGai0AALMiEZOUIBGSIgiTIBAgEI+TlCAIkpQiEJP9EyAa/eYBIBAgEkPNzEw9lEMAAAA/kpT9EyAT/eYB/eQBIBBDmpmZPpT9EyAP/eYB/eQBIRoLQwAAgD8gEJMgDJQhECAaIAz9E/3mASAU/eQBIRQLQ6zFJzcgGCAZGyEIAkAgDUNvEgM7Xw0AIAAqArwHIhFDbxIDO18NACANQwAAAABDzcwMPyAKkyIbQwAAgD+WIBtDAAAAAF0blCAOlCARlP0T/QwAAIA/j8J1Ps3MTD0AAAAA/eYBIBT95AEhFAsgACgCrAMgBEEEdGogFCAQ/SAD/QsEACAAKAKwAyAEQQJ0IgFqIAg4AgAgACgCtAMgAWogAyoCEDgCAAsgA0EgaiSAgICAAAuTGBUMfQZ/BH0BewJ9AX8EfQF7A30KfwF9AXsEfQR/AX0BfwF9AnsCfQJ/AX0gACoCtAUhByAAKgKwBSEIAkACQCADiyIJQ6zFJzdfDQAgCCABkyADlSIKIAcgAZMgA5UiC5dDAHAUR5YhDCAKIAuWQwAAAACXIQ0MAQtDAAAAACENQwBwFEdDAAAAACABIAddQQFxG0MAAAAAIAEgCF4bIQwLQwAAgD8hDkMAABDBIQ8CQAJAIAwgDV9FDQBDAAAAACEQQwAAAAAhEUMAAAAAIRJDAAAAACELDAELQwAAAAAhEEMAAAAAIRFDAAAAACESQwAAAAAhCyANQwAAgECSIgogDGANACAAKAKMASETIAAoApQBIRQgACgCkAMhFSAAKAKcAyEWIAAoAqQDIRcgACgCoAMhGCAAKgK8BSIZQwAAEEKUIRogGUMAAPBClCEbIAAqAvgHQwAAIEKSIRwgAEHEBGogAP1cArwE/VYCAAH9DAAAvkIAAL5CAAC+QgAAvkL95gEhHUMAAMBBIAcgCJOVIh5DAAC+QpQgACoCwASUIR8gACgCCCEgQ2ZmZj8gHiAJlCIHlUMoa25OIAdDF7fROF4bIiFDAAACQ5YhIiAAKgKABCIj/RMgACoCiAQiJP0gAf0MAADARwAAwEcAAMBHAADAR/3kASAA/V0CwAX95AEhJUMAABDBIQ9DAACAPyEOQwAAAAAhJkMAAAAAIRJDAAAAACERQwAAAAAhEEMAAIA/ISdDAACAPyEoQX8hKUGABCEqQYABIStBACEsQQAhLUEAIS4DQAJAQQBBAUECIApDAHCURl0iLxsgCkMA4KtFXSIwGyIxIClGDQBBgAQgMXYiKrNDq6oqOJQhJ0GAASAxQQFLIjJ2IiuzQ6uqKjiUISggACAxQQJ0aigCkAMhFSAAQZgBQZQBIDIbaigCACEUIDEhKQsgFiAlIAogApQiB/0TIAogBJQiM/0gAf3kASI0/R8BIjVDq6qqO5T8AEEHdEGA/wBxaiA0/R8AIjZDq6qqO5T8AEH/AHFqLAAAIjFB/wFxITIgDkMAAEC/lEOamZk/kiAKIAWUQwAAOEKXICGWIguUIjcgCyAsGyE4AkACQAJAIDFBf0oNACA4IDJBgH9qs0MAAEBDlEMAAHBCkpcgCpIhCkEAISwMAQsCQCAKIAOUIAGSIgkgHGANACAgRQ0AIAkgCiAKlEMriagzlJIgICAzICSSQ6uqKjyUQwDof0SSIjP8ACIxQQFqIjlBCnRBgOAfcWogOUEEdEEwcWoiOiAHICOSQ6uqKjyUQwDof0SSIgf8ACI5QQN0QcAfcSI7aiA5QQdxQQF0IjxqLwEAsyI9ICAgMUEKdEGA4B9xaiAxQQR0QTBxaiIxIDlBAWoiOUEDdEHAH3EiPmogOUEHcUEBdCI5ai8BALMgMSA7aiA8ai8BALMiP5MgByAHj5MiB5QgP5IiP5MgOiA+aiA5ai8BALMgPZMgB5SSIDMgM4+TlCA/kkMAAIA9lEMAANLDkl0NAgsCQAJAIAkgCJMgHpRDAAAAv5IiM0MAAAAAIDNDAAAAAF4b/AAiMUEWSg0AIDEgMkwNAQsgOCAilyAKkiEKQQAhLAwBC0MAAIA/ICf9EyJAIDT95gH9DAAAAL8AAAC/AAAAvwAAAL/95AEiNCA0/Wn95QEiQf0fACI9IEH9HwEiByA9IAeUIgeTIj+SkyJCIBUgKkF/aiIyIDT9+AEiQf0bASI5cSAqbCI6IDIgQf0bACI7cSI8akEYbGogMWoiPi0AAbOUID0gB5MiPSAVIDogO0EBaiAycSI7akEYbGogMWoiOi0AALOUIEIgPi0AALOUkiA/IBUgOUEBaiAycSAqbCI5IDxqQRhsaiAxaiI8LQAAs5SSIAcgFSA5IDtqQRhsaiAxaiI5LQAAs5SSIkKTID0gOi0AAbOUkiA/IDwtAAGzlJIgByA5LQABs5SSQwAAAAAgMyAxspMgM0MAAAAAXRsiPZQgQpJDg4CAO5QiPyAYIDFBAWpBAnQiOWoqAgAgGCAxQQJ0IjpqKgIAIgeTID2UIAeSIkKTQwAA8ECUIQcCQCAKQwBgakZgDQAgB0NmZua+Xw0AIAdDzcyMP2ANACATIDVDE/LBPZQgCUMep2g9lJIiB/wAQQh0IjtBgAJqQYD+A3FqIjwgNkMT8sE9lCAJQ1Z9rj2UkiJD/AAiPkH/AXEiRGosAAAiRbIgQyBDj5MiQyATIDtBgP4DcWoiOyA+QQFqQf8BcSI+aiwAACA7IERqLAAAIjtrspQgO7KSIkaTIEMgPCA+aiwAACBFa7KUkiAHIAePk5QgRpJDcjNcOZQgP5IhBwJAIApDAIC7RWANACATIDVD4C2QPpQgCUMLtWa+lJJDAACARZIiP/wAQQh0IjtBgAJqQYD+A3FqIjwgNkPgLZA+lCAJQ+AtEL6UkkMAAIBFkiIJ/AAiPkH/AXEiRGosAAAiRbIgCSAJj5MiCSATIDtBgP4DcWoiOyA+QQFqQf8BcSI+aiwAACA7IERqLAAAIjtrspQgO7KSIkOTIAkgPCA+aiwAACBFa7KUkiA/ID+Pk5QgQ5JDgqj7OJQgB5IhBwsgByBCk0MAAPBAlCEHCyAHIA8gByAPXhshDwJAAkAgB0MAAAAAXw0AAkAgLA0AIA0gCiALQ83MDL+UkiIKIAogDV0bIQpBACEtQQEhLAwDC0M9Cpc/IUICQCAHQwAAgD9fDQBDPQqXPyAHQ83MzD6UQ5qZGT+SlSFCQwAAgD8hBwtDAACAPyAoIDaUQwAAAL+SIgkgCY+TIjYgKCA1lEMAAAC/kiI1IDWPkyILIDYgC5QiC5MiP5KTIkMgFCArQX9qIiwgNfwAIjtxICtsIjwgLCAJ/AAiPnEiLWpBGGxqIDFqIkQtAAGzlCA2IAuTIjUgFCA8ID5BAWogLHEiPmpBGGxqIDFqIjwtAACzlCBDIEQtAACzlJIgPyAUIDtBAWogLHEgK2wiLCAtakEYbGogMWoiOy0AALOUkiALIBQgLCA+akEYbGogMWoiMS0AALOUkiIJkyA1IDwtAAGzlJIgPyA7LQABs5SSIAsgMS0AAbOUkiA9lCAJkiELQwAAgD9DAACAPyAKQ8NRobiUQ7ETO0CSQwAAgD8gCkMAUMNGXhsgGZQgN5QgB5QiB0MAAIA/kiAHIAeUIAdD16NwPpRDj8L1PpKUkpUiNZMgDpQhBwJAIDAgL3JBAXFFDQAgDkOPwvU9Xw0AIDMgH5IiM0MAAAAAIDNDAAAAAF4b/AAiMUEWSg0AAkAgGCAxQQJ0aiIsKgIAIjYgLEEEaioCAJNDAAAAACAzIDGykyAzQwAAAABdGyI/lCA2k0MAAIA/IDQgHSBA/eYB/eQBIjQgNP1p/eUBIkH9HwAiNiBB/R8BIjMgNiAzlCIzkyI3kpMiQyAVIDIgNP34ASI0/RsBIixxICpsIi8gMiA0/RsAIjBxIjtqQRhsaiAxaiI8LQABs5QgNiAzkyI2IBUgLyAwQQFqIDJxIjBqQRhsaiAxaiIvLQAAs5QgQyA8LQAAs5SSIDcgFSAsQQFqIDJxICpsIiwgO2pBGGxqIDFqIjItAACzlJIgMyAVICwgMGpBGGxqIDFqIjEtAACzlJIiQ5MgNiAvLQABs5SSIDcgMi0AAbOUkiAzIDEtAAGzlJIgP5QgQ5JDg4CAO5SSQwAA8ECUIjNDAAAAAF8NACALQ5qZmT+UIDNDAACAP5YiCyAblCIzQwAAgD+SIAsgGpQgM5SSlSELDAELIAtDmpmZP5QhCwsgCUP67es6lEMzMzM/kiBClCAHlCAXIDlqKgIAIBcgOmoqAgAiCZMgPZQgCZKUIBKSIRIgByAQkiEQIAcgCpQgEZIhESALIAeUICaSISYCQCA1IA6UIg5DKVwPPWANAEMAAAAAIQ4MBAtBASEsQQAhLQwBCwJAICwNAEEAISwMAQsgLUEDSCEsIC1BAWohLQsgOCAKkiEKCyAuQdABSw0AIC5BAWohLiAKIAxdDQELCyAmQ4OAgDuUIQsLIAYgDzgCECAGIA44AgggBiASOAIEIAYgCzgCACAGIBEgEJVDAAAAACAQQ28SAzteGzgCDAuYCQMRfwF9AXsgBCAAKALIAyIFQX9qIgYgBCAGSBshByADQQEgA0EBShshBiAAKAKwAyEIIAAoAuADIQkgACgCrAMhCgJAIAFBASABQQFKGyILIAIgACgCwANBf2oiACACIABIGyIMTiINDQAgByAGTCIODQAgBSALbCIAQQJ0IAZBAnQiBGogCGpBfGohDyAAQQR0IAZBBHRqIApqQQxqIRAgCCAFIAtBAnRBfGpsIARqaiERIAVBBHQhEiAFQQJ0IRMgByAGayEUIAshFQNAIA8hACAQIQQgESECIBQhAQNAAkAgBCoCAEM9Cnc/Xw0AIAAqAgCLIAIqAgCLl0M9Cnc/lCIWIABBBGoiAyoCAItfDQAgAyAWjDgCAAsgAEEEaiEAIARBEGohBCACQQRqIQIgAUF/aiIBDQALIA8gE2ohDyAQIBJqIRAgESATaiERIBVBAWoiFSAMRw0ACyANDQAgDg0AIAUgDGxBAnQgB0ECdCIAaiAIakF8aiEDIAUgDEF/amwiBEECdCAAaiAIakF8aiEPIARBBHQgB0EEdGogCmpBfGohEEEAIAVBAnRrIRNBACAFQQR0ayEVIAwhEQNAIBFBf2ohESADIQIgDyEAIBAhBCAHIQEDQAJAIAQqAgBDPQp3P18NACAAQQRqKgIAiyACKgIAi5dDPQp3P5QiFiAAKgIAi18NACAAIBaMOAIACyACQXxqIQIgAEF8aiEAIARBcGohBCABQX9qIgEgBkoNAAsgAyATaiEDIA8gE2ohDyAQIBVqIRAgESALSg0ACwsCQCAFQQFIDQAgBUEDcSEBIAUgC0F/amxBBHQhEUEAIQMCQCAFQQRJDQAgCiARaiEPIAVB/P///wdxIRBBACEAQQAhAwNAIAkgAGoiBCAPIABqIgL9AAQA/QsEACAEQRBqIAJBEGr9AAQA/QsEACAEQSBqIAJBIGr9AAQA/QsEACAEQTBqIAJBMGr9AAQA/QsEACAAQcAAaiEAIBAgA0EEaiIDRw0ACyABRQ0BCyAKIBEgA0EEdCIEamohACAJIARqIQQDQCAEIAD9AAQA/QsEACAAQRBqIQAgBEEQaiEEIAFBf2oiAQ0ACwsCQCANDQAgByAGTA0AIAogBSALbCIAQQR0IAZBBHQiFWpqIQ8gCCAAQQJ0IAZBAnRqaiEQIAogBSALQQR0QRBqbCAVamohESAFQQR0IRMgByAGayESIAVBAnQhFCAJIBVqIQkDQCAKIAsgBWxBBHRqIBVqQXBq/QAEACEXIA8hACARIQIgEiEDIAkhBCAQIQEDQCAAQ4/C9T0gASoCAItDAIAixZRDUrgeP5IiFkMAAAA/liAWQ4/C9T1dG/0TIABBEGoiBv0ABAAgF/3kASAE/QAEAP3kASAC/QAEAP3kAf0MAACAPgAAgD4AAIA+AACAPv3mASAA/QAEACIX/eUB/eYBIBf95AH9CwQAIAQgF/0LBAAgAkEQaiECIARBEGohBCABQQRqIQEgBiEAIANBf2oiAw0ACyAPIBNqIQ8gESATaiERIBAgFGohECALQQFqIgsgDEcNAAsLC8sHCAJ/AX0FfwJ9AX8EfQF/BXsjgICAgABBIGsiAySAgICAACAAKAK0ASEEAkAgASACTg0AIAAqAoQEQwAAIEKWIQUgAEHcBGohBiAAQfQEaiEHIABB6ARqIQggASEJA0AgBCAJQeABbGohCiAJskPbD0k9lCILQ9sPyT+SIQxBACENA0ACQAJAIA2zIg4gDpRDveRBPJQiDkMAAIA/Xw0AQwAAgD9DAAAAQCAOk0MK16M8l5UhDwwBCyAOQ28SAzyXIQ8LQwAAgD8gDyAPlEMAAIA/kpGVIRAgCyEOAkAgC0PbD0lAXw0AIAshDgNAIA5D2w/JwJIiDkPbD0lAXg0ACwsgDotDe4HPvpRDg/miP5IgDpQiDosgDpQgDpNDZmZmPpQgDpIgEJQhESAQIA+UIQ8gDCEOAkAgDEPbD0lAXw0AIAwhDgNAIA5D2w/JwJIiDkPbD0lAXg0ACwsgACAFIBEgDyAOi0N7gc++lEOD+aI/kiAOlCIOIA4gDouUk0NmZmY+lCAOkyAQlCIOQ83MTD0gAxCOgICAACAAKgLABCAPlCAAKgK8BCARlJIgACoCxAQgDpSSQ6Rwvb+UQxTQxD+SIQ9DAAAAACEOAkBDAACAPyADKgIIkyIQQ28SAztfDQAgAyoCDEOgokG4lEMAAKDClyIOIA78ACAOIA6PXWsiErKTIg5DJBShPZRDCJlnPpIgDpRDOvcxP5IgDpRDAACAP5IgEkEXdEGAgID8A2q+lCEOCyAKIA1BBHRqIAMqAgRDH4VrP5T9EyAGIAD9XQLUBP1WAgAC/eYBIAMqAgBDJNHLPCAPkSAPlJVDzcxMP5KU/RMgByAA/V0C7AT9VgIAAv3mAf3kASAIIAD9XQLgBP1WAgACIBBDAAAAP5T9E/3mAf3kASAO/RP95gFDAACAPyAOIBCUk/0gA/0LBAAgDUEBaiINQQ5HDQALIAlBAWoiCSACRw0ACwsCQCABDQAgAkGAAUcNACAEQaDeAWohCEEAIQYgBCEKA0AgBCAGQQR0IgdqIgD9AASg3gEhEyAA/QAEACEUQQAhAANAIAogAGoiDSANQeABav0ABAAgE/3kAf0MmpmZPpqZmT6amZk+mpmZPiIV/eYBIA39AAQAIhb9DM3MzD7NzMw+zczMPs3MzD4iF/3mAf3kAf0LBAAgFiETIABB4AFqIgBBoN4BRw0ACyAIIAdqIgAgFCAW/eQBIBX95gEgAP0ABAAgF/3mAf3kAf0LBAAgCkEQaiEKIAZBAWoiBkEORw0ACwsgA0EgaiSAgICAAAuwCAESfwJAIAJBAUgNACADQX9qIQUgA0ECdCEGIANBfmohByADQXpqQQJ2IghBAWoiCUH+////B3EhCiAJQQFxIQsgCUECdEEFciEMQQAhDSADQQZIIQ5BACEPA0AgBCAPIANsQQJ0IglqIhAgACAJaiIRKgIAIBEqAgSXOAIAQQEhCQJAIA4NACAKIRIgDSETAkACQCAIDQBBASEJQQUhEwwBCwNAIAQgE2oiFEEEaiAAIBNqIgn9AAIAIAlBBGr9AAIA/esBIAlBCGr9AAIA/esB/QsCACAUQRRqIAlBEGr9AAIAIAlBFGr9AAIA/esBIAlBGGr9AAIA/esB/QsCACATQSBqIRMgEkF+aiISDQALIAxBfGohCSAMIRMgC0UNAQsgECAJQQJ0IglqIBEgCWoiCUF8av0AAgAgCf0AAgD96wEgCf0AAgT96wH9CwIAIBMhCQsCQCAJIAVODQAgCSETAkAgCSADa0EBcQ0AIBAgCUECdCITaiARIBNqIhNBfGoqAgAgEyoCAJcgESAJQQFqIhNBAnRqKgIAlzgCAAsgByAJRg0AIAUgE2shFCAEIBNBAnQiCWohEyAAIAlqIRIDQCATIA1qIhUgEiANaiIJQXxqKgIAIAkqAgCXIAlBBGoiFioCAJc4AgAgFUEEaiAJKgIAIBYqAgCXIAlBCGoqAgCXOAIAIBNBCGohEyASQQhqIRIgFEF+aiIUDQALCyAQIAVBAnQiCWogESAGakF4aioCACARIAlqKgIAlzgCACANIAZqIQ0gD0EBaiIPIAJHDQALIANBAnQhECADQQFxIQogAkF/aiEOQQAhBiADQQRIIQggASEWQQEhBSAEIQADQCAQIAUgDiAFIA5IG2whDyAQIAYiEUEBIBFBAUobQX9qIgdsIQxBACENAkAgCA0AIAQgD2ohCSAEIAxqIRNBACENIBYhEiAAIRQDQCASIBP9AAIAIBT9AAIA/esBIAn9AAIA/esB/QsCACASQRBqIRIgCUEQaiEJIBRBEGohFCATQRBqIRMgDSIVQQRqIQ0gFUEIaiADTA0ACwsgEUEBaiEGAkAgDSADTg0AIA1BAXIhCQJAIApFDQAgASARIANsQQJ0IhJqIA1BAnQiE2ogBCAHIANsQQJ0aiATaioCACAEIBJqIBNqKgIAlyAEIA4gBiAOIAZIGyADbEECdGogE2oqAgCXOAIAIAkhDQsgAyAJRg0AIAQgD2ohESAEIAxqIQ8gDUECdCEJIAMgDWshEwNAIBYgCWoiEiAPIAlqIhQqAgAgACAJaiINKgIAlyARIAlqIhUqAgCXOAIAIBJBBGogFEEEaioCACANQQRqKgIAlyAVQQRqKgIAlzgCACAJQQhqIQkgE0F+aiITDQALCyAWIBBqIRYgBUEBaiEFIAAgEGohACAGIAJHDQALCwvIFgIifwV7AkAgBCACTA0AIAUgA0wNACAFIANrIghBD2pBBHUhCSAEIAJrQQ9qQQR1IgpBAWohC0EAIQwCQCAKQQBIDQAgBEF/aiENIAVBf2ohDiAJQQAgCUEAShshDyACQQlqIRAgCkEEdEEQaiERIAYhEgNAIAAgDiADIAxBBHQgA2oiE0EDaiIUIAMgFEobIhQgDiAUSBsgAWxBAnRqIRQgACAOIAMgE0F9aiIVIAMgFUobIhUgDiAVSBsgAWxBAnRqIRUgACAOIAMgE0F3aiIWIAMgFkobIhYgDiAWSBsgAWxBAnRqIRYgACAOIAMgE0EJaiITIAMgE0obIhMgDiATSBsgAWxBAnRqIRdBfyEYIBIhGSAQIRMDQCAZ/QwAAAAAAAAAAAAAAAAAAAAAIBcgDSACIBMgAiATShsiGiANIBpIG0ECdCIaaigCACIbQf8BcSAXIA0gAiATQXpqIhwgAiAcShsiHCANIBxIG0ECdCIcaigCACIdQf8BcSAXIA0gAiATQXRqIh4gAiAeShsiHiANIB5IG0ECdCIeaigCACIfQf8BcSAXIA0gAiATQW5qIiAgAiAgShsiICANICBIG0ECdCIgaigCACIhQf8BcSAUIBpqKAIAIiJB/wFxIBQgHGooAgAiI0H/AXEgFCAeaigCACIkQf8BcSAUICBqKAIAIiVB/wFxIBUgGmooAgAiJkH/AXEgFSAcaigCACInQf8BcSAVIB5qKAIAIihB/wFxIBUgIGooAgAiKUH/AXEgFiAaaigCACIaQf8BcSAWIBxqKAIAIhxB/wFxIBYgHmooAgAiHkH/AXEgFiAgaigCACIgQf8BcWpqampqampqampqampqarNDAACAQJT9IAAgG0EIdkH/AXEgHUEIdkH/AXEgH0EIdkH/AXEgIUEIdkH/AXEgIkEIdkH/AXEgI0EIdkH/AXEgJEEIdkH/AXEgJUEIdkH/AXEgJkEIdkH/AXEgJ0EIdkH/AXEgKEEIdkH/AXEgKUEIdkH/AXEgGkEIdkH/AXEgHEEIdkH/AXEgHkEIdkH/AXEgIEEIdkH/AXFqampqampqampqampqamqzQwAAgECU/SABIBtBEHZB/wFxIB1BEHZB/wFxIB9BEHZB/wFxICFBEHZB/wFxICJBEHZB/wFxICNBEHZB/wFxICRBEHZB/wFxICVBEHZB/wFxICZBEHZB/wFxICdBEHZB/wFxIChBEHZB/wFxIClBEHZB/wFxIBpBEHZB/wFxIBxBEHZB/wFxIB5BEHZB/wFxICBBEHZB/wFxampqampqampqampqampqs0MAAIBAlP0gAv0LBAAgGUEQaiEZIBNBEGohEyAKIBhBAWoiGEcNAAsgEiARaiESIAwgD0YhEyAMQQFqIQwgE0UNAAtBACEWIAlBAEgNACAKQQR0QRBqIRogBiEXA0AgBiAWIAtsQQR0aiIV/QAEACEqQX8hEyAXIQ0DQCANIBUgCiATQQJqIhQgCiAUSBtBBHRq/QAEACAq/eQB/QwAAIA+AACAPgAAgD4AAIA+Iiv95gEgDf0ABAAiKv0MAAAAPwAAAD8AAAA/AAAAPyIs/eYB/eQB/QsEACANQRBqIQ0gCiATQQFqIhNHDQALIBcgGmohFyAWIAlHIQ0gFkEBaiEWIA0NAAsgCkEEdEEQaiEWQQAhFyAGIRoDQCAGIBdBBHRqIhX9AAQAISpBfyETIBohDQNAIA0gFSAJIBNBAmoiFCAJIBRIGyALbEEEdGr9AAQAICr95AEgK/3mASAN/QAEACIqICz95gH95AH9CwQAIA0gFmohDSAJIBNBAWoiE0cNAAsgGkEQaiEaIBcgCkchDSAXQQFqIRcgDQ0ACyAKQQR0QRBqIRpBACEWIAYhFwNAIAYgFiALbEEEdGoiFf0ABAAhKkF/IRMgFyENA0AgDSAVIAogE0ECaiIUIAogFEgbQQR0av0ABAAgKv3kASAr/eYBIA39AAQAIiogLP3mAf3kAf0LBAAgDUEQaiENIAogE0EBaiITRw0ACyAXIBpqIRcgFiAJRyENIBZBAWohFiANDQALIApBBHRBEGohFkEAIRcgBiEaA0AgBiAXQQR0aiIV/QAEACEqQX8hEyAaIQ0DQCANIBUgCSATQQJqIhQgCSAUSBsgC2xBBHRq/QAEACAq/eQBICv95gEgDf0ABAAiKiAs/eYB/eQB/QsEACANIBZqIQ0gCSATQQFqIhNHDQALIBpBEGohGiAXIApHIQ0gF0EBaiEXIA0NAAsgCkEEdEEQaiEaQQAhFiAGIRcDQCAGIBYgC2xBBHRqIhX9AAQAISpBfyETIBchDQNAIA0gFSAKIBNBAmoiFCAKIBRIG0EEdGr9AAQAICr95AEgK/3mASAN/QAEACIqICz95gH95AH9CwQAIA1BEGohDSAKIBNBAWoiE0cNAAsgFyAaaiEXIBYgCUchDSAWQQFqIRYgDQ0ACyAKQQR0QRBqIRZBACEXIAYhGgNAIAYgF0EEdGoiFf0ABAAhKkF/IRMgGiENA0AgDSAVIAkgE0ECaiIUIAkgFEgbIAtsQQR0av0ABAAgKv3kASAr/eYBIA39AAQAIiogLP3mAf3kAf0LBAAgDSAWaiENIAkgE0EBaiITRw0ACyAaQRBqIRogFyAKRyENIBdBAWohFyANDQALCyAJQQBMDQAgCkEBSA0AIAdBAXQhJSAAIAMgAWxBAnQgAkECdGpqISggAUECdCEkIAFBBnQhKUEAIQ0gCCEnQQEhEwNAIBMhJgJAIAggDUEEdCITTA0AICdBASAnQQFKGyIUQRAgFEEQSBshIiATIANqISMgBiANIAtsQQR0aiEcQQAhHyAoISEDQEEAIRsCQCAjIB9qIg0gA2siEyAFIA1Bf3NqIhQgEyAUSBsiEyAHTg0AIAcgJSATayATbLKR/ABrIRsLIAQgG2shGSAbIAJqIRYgACANIAFsQQJ0aiEdIB+zQwAAgD2U/RMhLUEAIRdBASEVIAIhFCAhIRoDQCAXQQR0Ig0gAmoiHkEQaiETIBwgFSIXQQR0aiIVIAtBBHQiIGr9AAQAIBX9AAQAIiv95QEgLf3mASAr/eQBISogHCANaiIVICBq/QAEACAV/QAEACIr/eUBIC395gEgK/3kASEsAkACQCANIBtIDQAgEyAZSg0AIB0gHkECdGoiDSAs/fgBIi4gLiAqICz95QH9DAAAgD0AAIA9AACAPQAAgD395gH9+AEiK/2uAf2FAf0MIAAgACAAIAAgACAAIAAgAP2OASIqQQb9jAEgKiArICv9hQEiLkEB/YsBIiv9jgFBBv2MAf1m/QwAAAD/AAAA/wAAAP8AAAD/Iiz9UP0LAAAgDSAqIC5BAv2LASIu/Y4BIipBBv2MASAqICv9jgFBBv2MAf1mICz9UP0LABAgDSAqIC79jgEiKkEG/YwBICogK/2OAUEG/YwB/WYgLP1Q/QsAICANICogLv2OASIqQQb9jAEgKiAr/Y4BQQb9jAH9ZiAs/VD9CwAwDAELIBkgHkwNACATIBkgEyAZSBshFSAqICz95QEhKkEAIQ0gGiETA0ACQCAUIA1qIBZIDQAgEyANskMAAIA9lP0TICr95gEgLP3kASIr/R8BQwAAgDyU/ABBCHQgK/0fAEMAAIA8lPwAciAr/R8CQwAAgDyU/ABBEHRyQYCAgHhyNgIACyATQQRqIRMgFCANQQFqIg1qIBVIDQALCyAUQRBqIRQgGkHAAGohGiAXQQFqIRUgFyAKRw0ACyAhICRqISEgH0EBaiIfICJHDQALCyAoIClqISggJ0FwaiEnICZBAWohEyAmIQ0gJiAJRw0ACwsLuAEBBn8CQCACQQFIDQBBACEEA0ACQCABIARBA3RqIgUoAgQiBkEBSA0AIAAgBSgCAEECdGohBQNAAkAgAygCACIHQRh2IghB/wFGDQAgBSgCACIJQf+B/AdxQYACIAhrIghsQQh2Qf+B/ANxIAdqIAlBgP4DcSAIbEEIdkGA/gNxakGAgIB4ciEHCyAFIAc2AgAgBUEEaiEFIANBBGohAyAGQX9qIgYNAAsLIARBAWoiBCACRw0ACwsLzg8RDX0FfwF9AXsBfwF9An8BfQF/AX0EfwV9An8BewF/AnsGfwJAIAsgCJQgCiAJlJMiE4tDlb/WM10NACARQQFIDQAgCiAGsiIUlCAIIAWyIhWUkkMAAAA/lCAMkiIWIAqLIBSUIAiLIBWUkkMAAAA/lCIXkiIYQwAAAABdDQAgCyAUlCAJIBWUkkMAAAA/lCANkiIZIAuLIBSUIAmLIBWUkiIaQwAAAD+UIhuSIhxDAAAAAF0NACAWIBeTIh0gAbIiHl4NACAZIBuTIhsgArIiH14NACARIA9sQf8BbSEgIBEgDmxB/wFtISEgESAQbEH/AW0hIiAbQwAAAACX/AAiIyAfIBxDAACAP5KW/AAiJE4NAEMAAIA/IBOVIiUgCJQhHyAh/RAgIP0aASAi/RoCIBH9GgMgIP0aBSAi/RoGIBH9GgchJiAdQwAAAACXIRsgHiAYQwAAgD+SliEcIAFBAnQhJ0MAAIA/IBqVISggEkECcSEpICUgCpQhEyASQQFxISogJSALlCIrQwAAAD8gDJMiCpQhGCAAICMgAWxBAnRqISwgJSAJjJQiLUMAAIBHlPwAIi5BAXQhLyArQwAAgEeU/AAiMEEBdCExIC0gCpRDAAAAv5IhHSAUQ1yPgr+SIjJDAACAR5T8ACECIBVDXI+Cv5IiGkMAAIBHlPwAIRJDAACAPyAtlSIzjCE0QwAAgD8gK5UiNYwhNiAtiyEeICuLIRQDQCAYIBMgI7JDAAAAP5IiDCANkyIJlJNDAAAAv5IhCAJAAkACQCAUQ5W/1jNfDQAgHCAIIDaUIgogGiAIkyA1lCIVl5YhCyAbIAogFZaXIQoMAQsgCEMAAAAAXQ0BIBwhCyAbIQogCCAaXg0BCyAdIB8gCZSSIQkCQAJAIB5Dlb/WM18NACALIAkgNJQiFSAyIAmTIDOUIiWXliELIAogFSAllpchCgwBCyAJQwAAAABdDQEgCSAyXg0BCwJAIClFDQBDAACAPyAMIBmTICggKJKUIgwgDJSTIgxDAAAAAF8NASALIAyRIBeUIgwgFpKWIQsgCiAWIAyTlyEKCyAKIAqPXiAK/ABqIhAgASAL/AAiBiABIAZIGyI3Tg0AIC0gELIiCpQgCZJDAACAR5T8ACEGICsgCpQgCJJDAACAR5T8ACEFAkACQCAQQQJqIDdMDQAgECEADAELICwgEEECdGohDwNAAkAgByASIAUgEiAFSBsiDkEAIA5BAEobIg5BCHZB8AFxIAIgBiACIAZIGyIAQQAgAEEAShsiAEEMdkEPcXJBBXRqIjj9AAQAIAMgAEEQdiAEbEECdGogDkEOdkH8/wdxaiIO/V0AAP2JAf2VASA4/QAEECAOIARBAnQiAGr9CgAA/YoB/ZUB/Y4BIjkgByASIDAgBWoiDiASIA5IGyIOQQAgDkEAShsiDkEIdkHwAXEgAiAuIAZqIjggAiA4SBsiOEEAIDhBAEobIjhBDHZBD3FyQQV0aiI6/QAEACADIDhBEHYgBGxBAnRqIA5BDnZB/P8HcWoiDv1dAAD9iQH9lQEgOv0ABBAgDiAAav0KAAD9igH9lQH9jgEiO/0NAAECAwQFBgcQERITFBUWFyA5IDv9DQgJCgsMDQ4PGBkaGxwdHh/9jgFBCP2NASAm/ZUBQQj9jQEiOf1TRQ0AIA/9AgAAITsCQCAqDQD9DAABAAEAAQABAAEAAQABAAEgOSA5/Q0GBwYHBgcGBw4PDg8ODw4PIjxBB/2NASA8/Y4B/ZEBIDv9lQFBCP2NASE7CyAPIDsgOf2OASI5IDn9Zv0dAEKAgID4j4CAgH+ENwAACyAPQQhqIQ8gBiAvaiEGIAUgMWohBSAQQQRqIQ4gEEECaiIAIRAgDiA3TA0ACwsgNyAATA0AIDcgAGshPSAsIABBAnRqIT4DQCASIAUgEiAFSBsiEEEAIBBBAEobIjpBDHZBD3EiACACIAYgAiAGSBsiEEEAIBBBAEobIjdBDHZBD3EiOGwhECAAQRAgOGtsIQ9BgAIhDkGAAiAAQQR0QRAgAGsgOGwiAGprITggAyA3QRB2IARsQQJ0aiA6QQ52Qfz/B3FqIj8oAgQhOiA/KAIAITcgPyAEQQJ0aiJAKAIAIT8gQEEEaigCACFAAkAgKg0AQYACIDpBGHYgD2wgN0EYdiA4bGogP0EYdiAAbGogQEEYdiAQbGpBCHUgEWwiDkEPdSAOQQh1amshDgsgPiA+KAIAIkFB/wFxIA5sQQh1IDpB/wFxIA9sIDdB/wFxIDhsaiA/Qf8BcSAAbGogQEH/AXEgEGxqQQh1ICFsQQh1aiJCQf8BIEJB/wFIGyBBQQh2Qf8BcSAObEEIdSA6QQh2Qf8BcSAPbCA3QQh2Qf8BcSA4bGogP0EIdkH/AXEgAGxqIEBBCHZB/wFxIBBsakEIdSAgbEEIdWoiQkH/ASBCQf8BSBtBCHRyIEFBEHZB/wFxIA5sQQh1IDpBEHZB/wFxIA9sIDdBEHZB/wFxIDhsaiA/QRB2Qf8BcSAAbGogQEEQdkH/AXEgEGxqQQh1ICJsQQh1aiIQQf8BIBBB/wFIG0EQdHJBgICAeHI2AgAgPkEEaiE+IAYgLmohBiAFIDBqIQUgPUF/aiI9DQALCyAsICdqISwgI0EBaiIjICRHDQALCwvfCQsGfQF7BH0LfwN9BX8DewF9A3sCfQJ/AkACQCABQQFODQBDKGtuziEEQyhrbk4hBUMoa27OIQZDKGtuTiEHQyhrbk4hCAwBCyAAKgLYCSEJIAD9XQPQCSEKIAAqAqQIIQsgACoCzAkhDCAAKgLICSENIAAqAsQJIQ4gACgCcCEPIAAoAhAhECAAKAIsIREgACgCKCESIAAoAiQhEyAAKAIgIRQgACgCHCEVIAAoAmQhFiAAKAJgIRcgACgCBCEYIAAoAgAhGSAAKgKoCSIajCEbIAAqAqwJIRxDKGtuziEGQyhrbk4hCEMoa25OIQdDKGtuziEEQyhrbk4hBUEAIR0DQCAWIBAgHWotAAAiHkEwbGohHyAXIB5BBnRqISAgGCAdQQR0IiFq/QAEACEiIBkgIWr9AAQAIiMhJAJAICP9HwMiJUMAAAAAXw0AICUgC5RDAACAP5L9EyAjIBsgGiAj/R8AQwAAAABdG/0TIBz9IAEiJP3lAf3mASAk/eQBISQLIB/9AAQQICIgIv0NBAUGBwQFBgcEBQYHAAECA/3mASAf/QAEACAiICL9DQABAgMAAQIDAAECAwABAgP95gH95AEgH/0ABCAgIiAi/Q0ICQoLCAkKCwgJCgsAAQID/eYB/eQBISYgJCAi/Q0AAQIDAAECAwABAgMAAQIDICD9AAQA/eYBICD9AAQQICQgIv0NBAUGBwQFBgcEBQYHBAUGB/3mAf3kASAg/QAEICAjICL9DQgJCgsICQoLCAkKCwgJCgv95gH95AEgIP0ABDD95AEhJ0MAAIA/ISUCQCADRQ0AICIgCv3mASIo/R8AICj9HwGSICL9HwIiKSAJlJJDzcxMvV8NACApQz0K1z6UICP9HwKSISogJCAi/Qw9Ctc+PQrXPj0K1z49Ctc+/eYB/eQBISRDAAAAACEpQQAhIANAAkAgJCAgs0N7FK4+lEMzM7M+kiIl/RMgCv3mAf3kAf0MAACgQAAAoEAAAKBAAACgQP3mAf0MAAAQQgAACEEAAAAAAAAAAP3kAf34ASIi/QxHAAAAGwAAAAAAAAAAAAAA/TsiI/0bAEEBcQ0AICL9GwAiK0EASA0AICL9GwEiLEEASA0AICogJSAJlJJDAACgQJRDAABKQpL8ACIfQQBIDQAgI/3HAf0bAkEBcQ0AIB9B4wBKDQAgDyAfQRxsICxqQcgAbGogK2otAACzQ4GAgDuUICmSISkLICBBAWoiIEENRw0ACyApQ2O7E8CUQwAAoMKXIiUgJfwAICUgJY9dayIgspMiJUMkFKE9lEMImWc+kiAllEM69zE/kiAllEMAAIA/kiAgQRd0QYCAgPwDar6UISULIBUgIWogJ/0LBAAgFCAhaiAmICX9IAP9CwQAAkACQCAn/R8CIiVDzczMPl8NACACIB52QQFxDQAgEyAdQQJ0IiBqIA4gJZUiKiAn/R8AlCANkiIpOAIAIBIgIGogDCAqICf9HwGUkyIqOAIAIBEgIGpDAACAPyAllTgCACAFICWWIQUgBCAqlyEEIAcgKpYhByAGICmXIQYgCCApliEIDAELIBEgHUECdGpBADYCAAsgHUEBaiIdIAFHDQALCyAAIAU4AsAJIAAgBDgCvAkgACAGOAK4CSAAIAc4ArQJIAAgCDgCsAkL8Q0QAX0JfwF7AX0Bfwd9AX8UfQF/AX0BfwN7An8BewF/AXsgACoCwAkhByAAKAIUIQggACgCLCEJIAAoAighCiAAKAIkIQsgACgCPCEMIAAoAhghDQJAIAYgBGwiBCAGIAVsIg5sIgBBAUgNACAAQX9qQQJ2QQFqIgVBA3EhD0EAIRACQCAAQQ1JDQAgBUH8////B3EiBUECdCEQIAwhAANAIAD9DAAAAAAAAAAAAAAAAAAAAAAiEf0LAAAgAEEwaiAR/QsAACAAQSBqIBH9CwAAIABBEGogEf0LAAAgAEHAAGohACAFQXxqIgUNAAsgD0UNAQsgD0EEdCEFIAwgEEECdGohAANAIAD9DAAAAAAAAAAAAAAAAAAAAAD9CwAAIABBEGohACAFQXBqIgUNAAsLIAdDAOh9R5QhEiAEQQJ0IRMgBEF/arIhFCAOQX9qsiEVIA6yIRYgA7IhFyAEsiEYIAayIRkgArIhGkEAIRsDQAJAIAEgG3ZBAXENACANIBtBA3RqIgAoAgQiBUEBSA0AIAUgACgCACIEaiEPA0ACQCAJIAggBEEBdGoiAC8BAEECdCIFaioCACIHQwAAAABbDQAgCSAAQQJqLwEAQQJ0IgZqKgIAIhxDAAAAAFsNACAJIABBBGovAQBBAnQiAGoqAgAiHUMAAAAAWw0AIAsgAGoqAgAgGpMgGZQiHkMAAAC/kiEfIAsgBmoqAgAgGpMgGZQiIEMAAAC/kiEhAkAgCyAFaioCACAakyAZlCIiQwAAAL+SIiNDAAAAAGANACAhQwAAAABgDQAgH0MAAAAAXQ0BCwJAICMgGF8NACAhIBhfDQAgHyAYXg0BCyAKIABqKgIAIBeTIBmUIiQgCiAFaioCACAXkyAZlCIlkyImICAgIpMiJ5QgCiAGaioCACAXkyAZlCIoICWTIikgHiAikyIqlJMiK0O9N4a1YA0AQwAAAAAgJUMAAAC/kiIsIChDAAAAv5IiLSAkQwAAAL+SIi6WliIvIBaWjSAvQwAAAABdG/wAIgBDAACAvyAsIC0gLpeXIi8gFZaOIC9DAACAv10b/AAiMEoNACAqIBwgEpQgByASlCIvkyIclCEqICcgHSASlCAvkyIdlCExQwAAgD8gK5UhByAmIByUICkgHZSTIRwgBEEDbSEFQwAAAAAhJgJAIC4gLVsNACAeICCTICQgKJOVISYLIDEgKpMhHSAtICxcIQYgJyAplSEgIAcgHJQhHCAFQQFqIQJDAAAAACEoAkAgLCAuWw0AICIgHpMgJSAkk5UhKAsgByAdlCEeICBDAAAAACAGGyElIBxDAABAQJQhJCAMIBMgAGxqITIgHP0T/QwAAAAAAACAPwAAAEAAAEBA/eYBITMgHEMAAIBAlP0TITQgAv0RITUgHCAckiEnA0ACQAJAICwgACI2siIHXyIAIC0gB18iBUcNAEMoa25OIR1DKGtuziEiDAELIAcgLJMgJZQgI5IiHUMoa27OlyEiIB1DKGtuTpYhHQsCQCAFIC4gB18iBkYNACAiIAcgLZMgJpQgIZIiIJchIiAdICCWIR0LAkAgBiAARg0AICIgByAukyAolCAfkiIglyEiIB0gIJYhHQsgHiAHICyTlCAvkkMAAAAAIB0gGJaNIB1DAAAAAF0bIh2PICOTIByUkiEHAkAgHfwAIgVBA2pDAACAvyAiIBSWjiAiQwAAgL9dG/wAIg5KDQAgB/0TIAcgHJL9IAEgByAnkv0gAiAHICSS/SADIREgMiAFQQJ0aiEAA0AgACAA/QAAACAR/fgBQRD9qwEgNf1Q/bkB/QsAACAAQRBqIQAgESA0/eQBIREgBSIGQQRqIQUgBkEHaiAOTA0ACyAR/R8AIQcLAkAgBSAOSg0AAkAgDiAFa0EBaiI3QQRJDQAgBUECdCEQIAf9EyAz/eQBITggBSA3QXxxIjlqIQUgByAcIDmylJIhByAyIQAgOSEDA0ACQCA4/fgBQRD9qwEgNf1QIjogACAQaiIG/QACAP08IhH9GwBBAXFFDQAgBiA6/VoCAAALAkAgEf0bAUEBcUUNACAGQQRqIDr9WgIAAQsCQCAR/RsCQQFxRQ0AIAZBCGogOv1aAgACCwJAIBH9GwNBAXFFDQAgBkEMaiA6/VoCAAMLIABBEGohACA4IDT95AEhOCADQXxqIgMNAAsgNyA5Rg0BCyAyIAVBAnRqIQAgDiAFa0EBaiEFA0ACQCAH/ABBEHQgAnIiBiAAKAIATQ0AIAAgBjYCAAsgAEEEaiEAIAcgHJIhByAFQX9qIgUNAAsLIDIgE2ohMiA2QQFqIQAgNiAwRw0ACwsgBEEDaiIEIA9IDQALCyAbQQFqIhtBFUcNAAsL1QgHBHsCfQh/A30Dewd9A3sCQCABQQFIDQAgAEHwCGogAEHsCGogAP1cAugI/VYCAAH9VgIAAiEEIABBrARqIABBqARqIAD9XAKkBP1WAgAB/VYCAAIhBSAAQaAEaiAAQZwEaiAA/VwCmAT9VgIAAf1WAgACIQYgAEGUBGogAEGQBGogAP1cAowE/VYCAAH9VgIAAiEHIAAqApwJIQggACoCjAkhCSAAKAIMIQogACgCNCELIAAoAjAhDCAAKAJEIQ0gACgCBCEOIAAoAiAhDyAAKAIcIRAgACgCLCERIAAoAiQhACADsiESIAKyIRMDQAJAIBEqAgBDAAAAAFsNACAAKgIAIhQgE10NACAUIBJeDQBDAACAP0MAAIA/IBD9AAQAIhUgFf3mASIW/R8AIBb9HwGSIBb9HwKSkZX9EyAVIBX9DQABAgMAAQIDAAECAwABAgMgB/3mASAVIBX9DQQFBgcEBQYHBAUGBwQFBgcgBv3mAf3kASAVIBX9DQgJCgsICQoLCAkKCwgJCgsgBf3mAf3kAf3mASIXIA/9AAQAIhX95gEiFv0fACAW/R8BkiAW/R8CkoxDj8L1PJciGJMiGSAZlCEaIA79AAQAIhb9HwMhGyAIIRQgCSEcAkAgCi0AACIDRQ0AIANBAnQiAyoCoICCgAAhHCADKgKAgIKAACEUCyAMIA1BAEGACCAV/R8BIh1DAAAAAGAbakMAAAAAQwAAgEAgHYtDAACAP5KVIh4gFf0fApRDAABgQJIiHUPP999AliAdQwAAAABdGyId/ABBB3RqQwAAAAAgHiAV/R8AlEMAAGBAkiIeQ8/330CWIB5DAAAAAF0bIh78AEEEdGoiA/0ABIABIh8gA/0ABBAgA/0ABAAiIP3lASAeIB6Pk/0TIiH95gEgIP3kASIg/eUBIAP9AASQASAf/eUBICH95gH95AEgHSAdj5P9E/3mASAg/eQBIBYgFf0NDA0ODwwNDg8MDQ4PDA0OD/3mASAE/eQB/QsEACALIA1BAEGACCAYIBiS/RMgFf3mASAX/eQBIhX9HwEiGEMAAAAAYBtqQwAAAABDAACAQCAYi0MAAIA/kpUiHSAV/R8ClEMAAGBAkiIYQ8/330CWIBhDAAAAAF0bIhj8AEEHdGpDAAAAACAdIBX9HwCUQwAAYECSIh1Dz/ffQJYgHUMAAAAAXRsiHfwAQQR0aiID/QAEgAEiFSAD/QAEECAD/QAEACIW/eUBIB0gHY+T/RMiF/3mASAW/eQBIhb95QEgA/0ABJABIBX95QEgF/3mAf3kASAYIBiPk/0T/eYBIBb95AEgGiAalCAZlEMAAIA/IByTIBSXIBSTlCAUkiAbQwAAQD+UQwAAgD6SlP0T/eYB/QsEAAsgEUEEaiERIABBBGohACAQQRBqIRAgD0EQaiEPIA5BEGohDiAKQQFqIQogDEEQaiEMIAtBEGohCyABQX9qIgENAAsLC6NMIgR/A30CfwJ9AXsBfQR/AXsBfQR7AX0BfwF9BnsIfwJ9An8BfQF7A30BewZ9BH8CfQF/AX0Bewl/DH0DewR9BXsBfQJ7I4CAgIAAQfADayILJICAgIAAIAAoAnQhDCAAKAJsIQ0gACgCPCEOIAAqAtwJIQ8gACoCwAkhECAAKgLECSERIAsgAEHwB2o2ApQCIAsgACgCJDYCgAIgCyAAKQMoNwKEAiALIAAoAgg2AowCIAsgACgCeCISNgKQAiALIAAoAiA2ApgCIAsgACkDMDcCnAIgCyAAKAJAIhM2AqQCIAsgACgCFDYCqAIgCyAAKAIMNgKsAiALQgA3AsQCIAtBADYCzAIgCyAAKgKoCCIUOAK8AiALIAAqArwIIhU4AsACIAsgAEHEBGogAEHABGogAP1cArwE/VYCAAH9VgIAAiIW/QsE0AIgCyAQQ8B7RUKUQwAAgD8gEZUiF5RDAACAP5e8QRd2IhhBhAEgGEGEAUkbQYF/aiIYIA/8ACIZIBggGUobIhg2ArgCIAtBgAggGHYiGjYCtAIgCyAAIBhBAnRqQcgAaigCACIbNgKwAiALIAD9CQLACCAAQdAEaiAAQcwEaiAA/VwCyAT9VgIAAf1WAgAC/eYBIhz9CwTgAiALIAAqAowJIh04ArADIAsgACgCZCIZ/QAEICIe/QsEgAMgCyAAQbgIaiAAQbQIaiAA/VwCsAj9VgIAAf1WAgACIh/9CwTwAiALIABBiAlqIABBhAlqIAD9XAKACf1WAgAB/VYCAAIiIP0LBJADIAsgAEGYCWogAEGUCWogAP1cApAJ/VYCAAH9VgIAAiIh/QsEoAMgCyAAKgKcCSIiOAK0AyAAKAIAISMgCyAZQcAEajYCvAMgCyAjNgK4AyALIABB6AlqIABB5AlqIAD9XALgCf1WAgAB/VYCAAL9CwTAAyALIABB2AlqIABB1AlqIAD9XALQCf1WAgAB/VYCAAL9CwTQAyAAKgLwCSEkIAsgAP0AAuwJIiX9CwTgAyAAQawEaiAAQagEaiAA/VwCpAT9VgIAAf1WAgACISYgAEGgBGogAEGcBGogAP1cApgE/VYCAAH9VgIAAiEnIABBlARqIABBkARqIAD9XAKMBP1WAgAB/VYCAAIhKCAAQdgIaiAAQdQIaiAA/VwC0Aj9VgIAAf1WAgACISkgAEHMCGogAEHICGogAP1cAsQI/VYCAAH9VgIAAiEqIAtBfzYCIAJAIAZBAUgNACAFQQFIDQBBAkEBIAdBAkYbISsgByAFbCIsQQF0IS0gC0EIciEuIAtBBHIhLyALQRBqQQRyITAgC0G0A2ohMSALQbADaiEyIBRDQmBlPpQhMyAVQ65HYT+UITQgBEEBaiE1IANBAWohNiAUQwAAoECUQ4/C9TySITcgIf0MmpmZP5qZmT+amZk/mpmZP/3mAf0MmpmZPo/C9T3NzEw9AAAAAP3kASE4ICJDMzOzPpRDj8L1PJIhOSACskMAAAA/lCE6IAGyQwAAAD+UITsgIf0MmpmZPpqZmT6amZk+mpmZPv3mAf0MzcxMPs3MTD0K1yM8AAAAAP3kASAU/RP95gEhPEEBIBh0siIPQ1g5NDyUIT0gD0P0/VQ8lCE+IBpBfmqyIT8gJf0fAiFAQwAAgD8gGrOVIUEgJf0fAyFCIAlBAnQhQ0EAIUQDQCAAKAJoIEQgCmogCGxBAnRqIENqIkUgCEECdGohRiA1IERqsiJHQwAAAL+SIUggDiAtIERsQQJ0aiFJIDogR5MgF5QiDyAPlEMAAIA/kiFKIA/9EyAn/eYBICb95AEhSyBEQQFqIAZOIUxBACFNA0ACQAJAIAdBAkYiTkUNACBNQQFqIgEgBU4NACBMDQAgSSBNQQN0aiIYICxBAnQiCWoiGSAJaiIjIAlqIQkCQAJAIBgoAgAiAkUNACAZKAIAIk8gAnIgIygCACJQciAJKAIAIlFyIVJBASFTIA0gAkH//wNxIlRBAXRqQX5qLwEAIQIgT0UNASBQRQ0BIFFFDQFBASFTIAIgDSBUQQF0akF+ai8BAEcNAUEBIVMgAiANIE9B//8DcUEBdGpBfmovAQBHDQFBASFTIAIgDSBQQf//A3FBAXRqQX5qLwEARw0BIAJB//8DcSANIFFB//8DcUEBdGpBfmovAQBB//8DcUchUwwBCyAZKAIAICMoAgByIAkoAgByDQFBASFTQX8hAkEAIVILIBgoAgQiTyBSciAZKAIEIlByICMoAgQiUXIgCSgCBCJUciFSAkACQCBTDQBBASFTIE9FDQEgUEUNASBRRQ0BIFRFDQFBASFTIAIgDSBPQf//A3FBAXRqQX5qLwEARw0BQQEhUyACIA0gUEH//wNxQQF0akF+ai8BAEcNAUEBIVMgAiANIFFB//8DcUEBdGpBfmovAQBHDQEgAiANIFRB//8DcUEBdGpBfmovAQBB//8DcUchUwwBCyBSDQFBASFTCyBSIBkoAggiUCAYKAIIIk9yICMoAggiUXIgCSgCCCJUcnIhUgJAAkAgUw0AQQEhUyBPRQ0BIFBFDQEgUUUNASBURQ0BQQEhUyACIA0gT0H//wNxQQF0akF+ai8BAEcNAUEBIVMgAiANIFBB//8DcUEBdGpBfmovAQBHDQFBASFTIAIgDSBRQf//A3FBAXRqQX5qLwEARw0BIAIgDSBUQf//A3FBAXRqQX5qLwEAQf//A3FHIVMMAQsgUg0BQQEhUwsgUiAZKAIMIk8gGCgCDCIZciAjKAIMIiNyIAkoAgwiCXJyIRgCQAJAAkAgUw0AQQEhUwJAIBlFDQAgT0UNACAjRQ0AIAlFDQBBASFTIAIgDSAZQf//A3FBAXRqQX5qLwEARw0AQQEhUyACIA0gT0H//wNxQQF0akF+ai8BAEcNAEEBIVMgAiANICNB//8DcUEBdGpBfmovAQBHDQAgAiANIAlB//8DcUEBdGpBfmovAQBB//8DcUchUwsgGA0CDAELIBgNAgsgRiBNQQJ0IhhqQgA3AgAgRSAYakEANgIAIEUgAUECdGpBADYCAAwCCyBTDQACQCACQQdxIglBfmoOBAEAAAEACwJAIFFB//8DcUEDbEF9aiIYIAsoAiBGDQAgC0GAAmogC0EgaiAYEJmAgIAAC0MAAIA/QwAAAAAgCyoC1AEiVSBHIAsqAsQBIlaTIg+UIAsqAtABIlcgNiBNarIiWCALKgLAASJZkyIQlJIiEUMAAIA/QwAAAAAgCyoCzAEiWiAPlCALKgLIASJbIBCUkiIPQwAAgD+WIA9DAAAAAF0bIg+TliARQwAAAABdGyIQIAsqAuABIlyUIl0gDyALKgLcASJelCIRkkMAAIA/IA8gEJKTIAsqAtgBIl+UImCSlSIPIBGUIRAgDyBglCERIA8gXZQhXUMAAIA/IEogWCA7kyAXlCIPIA+UkpGV/RMgSyAP/RMgKP3mAf3kAf3mASFhAkACQCALKAIkIhhBAUoiIw0AIBIgGyAaQwAAAAAgCyoC8AEgEZRDAAAAv5IgCyoC9AEgEJSSIAsqAvgBIF2UkiIPID+WIA9DAAAAAF0bIg/8AGxBAnRqQwAAAAAgCyoC5AEgEZRDAAAAv5IgCyoC6AEgEJSSIAsqAuwBIF2UkiJgID+WIGBDAAAAAF0bImD8AEECdGoiGSAaQQJ0aiICQQRqIAIgGf1dAgD9VgIAAv1WAgADICX9DQAEAQUCBgMHCAwJDQoOCw8iJf2JAUGAAiBgIGCPk0MAAIBDlPwAIhlrIBlBEHRy/REiYv26AUGAAiAPIA+Pk0MAAIBDlPwAIhlr/RH9tQEgJf2KASBi/boBIBn9Ef21Af2uAf36Af0MAACANwAAgDcAAIA3AACAN/3mASIl/R8C/ABBAnRqIBIgJf0fAfwAQQJ0aiASICX9HwD8AEECdGr9XAIA/VYCAAH9VgIAAiFjAkACQCAl/R8DImRDiksGvJRDAACAP5IiZUNvEoM7Xg0AIGRDJ6CJu5RD+lxNP5IhZgwBCyBl/RMgHyBj/eUB/eYBIGP95AEhY0MAAAAAIWYLIA8gQZQhZyAVQwrXozxfDQEgPSAPlCIPIA+PkyIPQwAAgD8gD5MgD0MAAAA/XRsgPiBglCIPIA+PkyIPQwAAgD8gD5MgD0MAAAA/XRuSIg8gD5JDzcwMv5IiD0MAAAAAXw0BIGNDAACAPyA0IA9DAACAP5aUk/0T/eYBIWMMAQsgGEEMbCIZQYiBgoAAaiAZQYSBgoAAaiAZ/VwCgIGCgAD9VgIAAf1WAgACIWNDAAAAACFnQwAAAAAhZgtDAACAP0MAAIA/IAv9AARAIBD9EyJo/eYBIAv9AAQwIBH9EyJp/eYB/eQBIAv9AARQIF39EyJq/eYB/eQBIiUgJf3mASJi/R8BQ19wiTCSIGL9HwCSIGL9HwKSkZX9EyAl/eYBImsgYf3mASJi/R8AIGL9HwGSIGL9HwKSjEOPwvU8lyJkkyJgIGCUIg8gD5QgYJQhZSBrIBb95gEiYv0fACBi/R8BkiBi/R8CkiEPIAv9AARwIGj95gEgC/0ABGAgaf3mAf3kASAL/QAEgAEgav3mAf3kASFsAkACQCAYQQJGIgINACAL/QAEoAEgaP3mASAL/QAEkAEgaf3mAf3kASAL/QAEsAEgav3mAf3kASFiAkAgGEUNACAgIWgMAgsCQEMAAAAAIGYgHZIiEUNmZgbAlEOamZk/kiIQQ2ZmZj+WIBBDAAAAAF0bIhBDj8L1PF9FDQAgICFoDAILIBNBAEGAgAQgZCBkkv0TIGv95gEgYf3kASJo/R8BIl1DAAAAAGAbakMAAAAAQwAAAEIgXYtDAACAP5KVImAgaP0fApRDAAD8QZIiXUP6/ntCliBdQwAAAABdGyJd/ABBCnRqQwAAAAAgYCBo/R8AlEMAAPxBkiJgQ/r+e0KWIGBDAAAAAF0bImD8AEEEdGoiGf0ABIAIImggGf0ABBAgGf0ABAAiaf3lASBgIGCPk/0TImr95gEgaf3kASJp/eUBIBn9AASQCCBo/eUBIGr95gH95AEgXSBdj5P9E/3mASBp/eQBIBBDZmZmP5QgZUMAAIA/IBGTICKXICKTlCAikpT9E/3mASBiQwAAgD8gEJP9E/3mAf3kASFiICAhaAwBCyAgIWgCQCBAQwAAAABfDQAgYCBAlP0T/QwzM3M/UrgevwAAAD8AAAAA/eYBICD95AH9DArXIz0K1yM9CtcjPQrXIz396wEhaAsgaCBlQ1K4Hj+UQ+xRuD6SIEKU/RP95gEgE0EAQYCABCBkIGSS/RMga/3mASBh/eQBImL9HwEiYEMAAAAAYBtqQwAAAABDAAAAQiBgi0MAAIA/kpUibSBi/R8ClEMAAPxBkiJgQ/r+e0KWIGBDAAAAAF0bImD8AEEKdGpDAAAAACBtIGL9HwCUQwAA/EGSIm1D+v57QpYgbUMAAAAAXRsibfwAQQR0aiIZ/QAEgAgiYiAZ/QAEECAZ/QAEACJp/eUBIG0gbY+T/RMiav3mASBp/eQBImn95QEgGf0ABJAIIGL95QEgav3mAf3kASBgIGCPk/0T/eYBIGn95AH95gEhYiAkQwrXIz1fDQAgaP0MzcwMP83MDD/NzAw/zcwMP/3mAf0MZmbmPmZm5j5mZuY+ZmbmPv3kAUMAAIA/IGWTICSU/RP95gEgC0GAAmogCygCIP0MAAAAAAAAAAAAAAAAAAAAACAR/SAAIBD9IAEgXf0gAiBhIGwQmoCAgAD95gEgYv3kASFiCwJAIA9DAAAAAF8NACAl/R8DQwrXozxfDQAgD/0TICUgJf0NDA0ODwwNDg8MDQ4PDA0ODyAc/eYBImr95gEhbgJAIGsgFiBh/eUBIiX95gEiaf0fACBp/R8BkiBp/R8CkkMAAIA/ICUgJf3mASJp/R8AIGn9HwGSIGn9HwKSkZUiEJQiEUMAAAA/Xw0AIGj9DM3MTD/NzEw/zcxMP83MTD/95gH9DM3MTD7NzEw+zcxMPs3MTD795AH9DAAAgD8AAIA/AACAPwAAgD8gAhsgav3mASAPQwAAgD6UIBAgJSBh/eYBImH9HwAgYf0fAZIgYf0fApKUQwAAgD+SIl0gXZQiYCBglCBdlEMAAIA/IBhBAnQiGUGAgIKAAGogMSAYGyoCACJdk5QgXZKUQ4/CdT0gGUGggIKAAGogMiAYGyoCACBmkiJdQwAAgD+WIF1Dj8J1PV0bIl0gXZQiYCBglCJglCARIBGUIGBDAACAv5KUQwAAgD+SIhEgEZRDAACAPyBdQwAAgD+SIhEgEZRDAAAAPpQiEZMiXSAPlCARkpQgXSBklCARkpSVQwAAYEGW/RP95gEgYv3kASFiCyBuIGz95AEhbAJAIBgOBAABAQABCyBiQwAAgD8gECAlIB795gEiJf0fACAl/R8BkiAl/R8CkpQiECAQlJNDAAAAAJciECAQlCIQIBCUIhAgEJQiECAQlCIQIBCUQ83MTD4gOSAYG5QgDyAPkkMAAIA/lpT9EyBq/eYB/eQBIWILAkAgFEMK16M8Xw0AAkACQCAjDQAgZ0MAAAA/Xg0BCyBiIDz95AEgYiAYQQNGGyFiDAELIGIgMyBnQwAAAEGUQwAAgMCSQwAAgD+WlEOamZk/IGv9HwGLk5T9EyAh/eYB/eQBIWILIEggVpMhYCBYQwAAAL+SIFmTIVggRSBNQQJ0aiECQQAhGCALKgL4ASFkIAsqAvQBIVYgCyoC8AEhWSALKgLsASFlIAsqAugBIWcgCyoC5AEhbSALKAIkIgFBDGxBgIGCgABqIlNBCGohUANAIBhBAXYhGSAYQQFxISMgYyElAkAgCQ0AAkAgAUEBSg0AIBIgGyAaQwAAAAAgWUMAAIA/IFggI7OSIg8gV5QgYCAZs5IiECBVlJIiESBclCJdIA8gW5QgECBalJIiDyBelCIQkkMAAIA/IBEgD5KTIF+UIhGSlSIPIBGUIhGUQwAAAL+SIFYgDyAQlCIQlJIgZCAPIF2UIl2UkiIPID+WIA9DAAAAAF0bIg/8AGxBAnRqQwAAAAAgbSARlEMAAAC/kiBnIBCUkiBlIF2UkiIQID+WIBBDAAAAAF0bIhD8AEECdGoiUiAaQQJ0aiJPQQRqIE8gUv1dAgD9VgIAAv1WAgADICX9DQAEAQUCBgMHCAwJDQoOCw8iJf2JAUGAAiAQIBCPk0MAAIBDlPwAIlJrIFJBEHRy/REiYf26AUGAAiAPIA+Pk0MAAIBDlPwAIlJr/RH9tQEgJf2KASBh/boBIFL9Ef21Af2uAf36Af0MAACANwAAgDcAAIA3AACAN/3mASJh/R8C/ABBAnRqIBIgYf0fAfwAQQJ0aiASIGH9HwD8AEECdGr9XAIA/VYCAAH9VgIAAiElAkAgYf0fA0OKSwa8lEMAAIA/kiIRQ28SgztfDQAgEf0TIB8gJf3lAf3mASAl/eQBISULIBVDCtejPF8NASA9IA+UIg8gD4+TIg9DAACAPyAPkyAPQwAAAD9dGyA+IBCUIg8gD4+TIg9DAACAPyAPkyAPQwAAAD9dG5IiDyAPkkPNzAy/kiIPQwAAAABfDQEgJUMAAIA/IDQgD0MAAIA/lpST/RP95gEhJQwBCyBQIFNBBGogU/1cAgD9VgIAAf1WAgACISULIAIgI0ECdGogGSAIbEECdGogDCAlIGz95gEgYv3kASAq/eYBICn95AH9DA0AgDkNAIA5DQCAOQ0AgDn96wH9DArXf0EK139BCtd/QQrXf0H96gFBD/2sAf0MAI3//wCN//8Ajf//AI3///2uASIl/RsAQQF0ai8BAEGAAWpBCHYgDCAl/RsBQQF0ai8BAEGAAWpBgP4DcXIgDCAl/RsCQQF0ai8BAEEIdEGAgAJqQYCA/AdxckGAgIB4cjYCACAYQQFqIhhBBEcNAAwCCwtBACFQA0ACQCBQQQFxIE1qIhggBU4NACBQQQF2IiMgRGoiGSAGTg0AIEUgGEECdCIJaiAjIAhsQQJ0aiFRAkACQAJAAkACQAJAAkACQAJAAkACQCBODQAgDiAZICxsQQJ0aiAJaigCACIjDQFBACECDAoLIA4gLSAZbEECdGogGEEDdGoiIygCBCEBICMgLEECdGoiAigCACEJIAJBBGooAgAhUyAjKAIAIiNFDQFBASECIAtBATYCACALICM2AhAgAUUNAwJAIA0gI0H//wNxQQF0akF+ai8BACANIAFB//8DcUEBdGpBfmovAQBGDQBBAiECIC8hUiAwISMMAwsgC0ECNgIADAMLQQEhAiALQQE2AgAgCyAjNgIQDAcLIAFFDQJBASECIAtBEGohIyALIVILIFJBATYCACAjIAE2AgALIAlFDQIgCyEjAkAgDSALLwEQQQF0akF+ai8BACANIAlB//8DcUEBdGpBfmovAQAiAUYNACACQQFGDQIgLyEjIA0gCy8BFEEBdGpBfmovAQAgAUcNAgsgIyAjKAIAQQFqNgIADAILQQAhAiAJDQBBACECIFNFDQQMAgsgCyACQQJ0IiNyQQE2AgAgC0EQaiAjciAJNgIAIAJBAWohAgsgU0UNASACQQFIDQAgCyEjAkAgDSALLwEQQQF0akF+ai8BACANIFNB//8DcUEBdGpBfmovAQBB//8DcSIJRg0AIAJBAUYNASAvISMgDSALLwEUQQF0akF+ai8BACAJRg0AIAJBAkYNASAuISMgDSALLwEYQQF0akF+ai8BACAJRw0BCyAjICMoAgBBAWo2AgAMAQsgCyACQQJ0IiNqQQE2AgAgC0EQaiAjaiBTNgIAIAJBAWohAgtDAACAPyAWQwAAgD8gGCADarJDAAAAP5IiXyA7kyAXlCIPIA+UQwAAgD+SIDogGSAEarJDAAAAP5IiYJMgF5QiECAQlJKRlf0TIBD9EyAn/eYBICb95AEgD/0TICj95gH95AH95gEibv3lASJvIG/95gEiJf0fACAl/R8BkiAl/R8CkpGVIlggbyBu/eYBIiX9HwAgJf0fAZIgJf0fApKUQwAAgD+SIg8gD5QiECAQlCAPlCFWQwAAgD8gWCBvIB795gEiJf0fACAl/R8BkiAl/R8CkpQiDyAPlJNDAAAAAJciDyAPlCIPIA+UIg8gD5QiDyAPlCIPIA+UIWT9DAAAAAAAAAAAAAAAAAAAAAAhbEEAIQEgC0EQaiEjIAshGQNAIBkoAgAhCQJAICMvAQBBA2xBfWoiGCALKAIgRg0AIAtBgAJqIAtBIGogGBCZgICAAAsCQAJAIAsoAiQiGEEFRg0AQwAAgD9DAAAAACALKgLUASBgIAsqAsQBkyIPlCALKgLQASBfIAsqAsABkyIQlJIiEUMAAIA/QwAAAAAgCyoCzAEgD5QgCyoCyAEgEJSSIg9DAACAP5YgD0MAAAAAXRsiD5OWIBFDAAAAAF0bIhAgCyoC4AGUIlUgDyALKgLcAZQiEZJDAACAPyAPIBCSkyALKgLYAZQiEJKVIg8gEZQhESAPIBCUIV0gDyBVlCFVAkACQCAYQQFKIlINACASIBsgGkMAAAAAIAsqAvABIF2UQwAAAL+SIAsqAvQBIBGUkiALKgL4ASBVlJIiDyA/liAPQwAAAABdGyIP/ABsQQJ0akMAAAAAIAsqAuQBIF2UQwAAAL+SIAsqAugBIBGUkiALKgLsASBVlJIiECA/liAQQwAAAABdGyIQ/ABBAnRqIlMgGkECdGoiT0EEaiBPIFP9XQIA/VYCAAL9VgIAAyAl/Q0ABAEFAgYDBwgMCQ0KDgsPIiX9iQFBgAIgECAQj5NDAACAQ5T8ACJTayBTQRB0cv0RImL9ugFBgAIgDyAPj5NDAACAQ5T8ACJTa/0R/bUBICX9igEgYv26ASBT/RH9tQH9rgH9+gH9DAAAgDcAAIA3AACANwAAgDf95gEiJf0fAvwAQQJ0aiASICX9HwH8AEECdGogEiAl/R8A/ABBAnRq/VwCAP1WAgAB/VYCAAIhawJAAkAgJf0fAyJXQ4pLBryUQwAAgD+SIlpDbxKDO14NACBXQyegibuUQ/pcTT+SIV4MAQsgWv0TIB8ga/3lAf3mASBr/eQBIWtDAAAAACFeCyAPIEGUIVsgFUMK16M8Xw0BID0gD5QiDyAPj5MiD0MAAIA/IA+TIA9DAAAAP10bID4gEJQiDyAPj5MiD0MAAIA/IA+TIA9DAAAAP10bkiIPIA+SQ83MDL+SIg9DAAAAAF8NASBrQwAAgD8gNCAPQwAAgD+WlJP9E/3mASFrDAELIBhBDGwiU0GIgYKAAGogU0GEgYKAAGogU/1cAoCBgoAA/VYCAAH9VgIAAiFrQwAAAAAhXkMAAAAAIVsLQwAAgD9DAACAPyAL/QAEQCAR/RMiaP3mASAL/QAEMCBd/RMiaf3mAf3kASAL/QAEUCBV/RMiav3mAf3kASJiIGL95gEiJf0fAUNfcIkwkiAl/R8AkiAl/R8CkpGV/RMgYv3mASJjIG795gEiJf0fACAl/R8BkiAl/R8CkoxDj8L1PJciV5MiECAQlCIPIA+UIBCUIVogYyAW/eYBIiX9HwAgJf0fAZIgJf0fApIhDyAL/QAEcCBo/eYBIAv9AARgIGn95gH95AEgC/0ABIABIGr95gH95AEhYQJAAkAgGEECRiJPDQAgC/0ABKABIGj95gEgC/0ABJABIGn95gH95AEgC/0ABLABIGr95gH95AEhJQJAIBhFDQAgICFoDAILAkBDAAAAACBeIB2SIhFDZmYGwJRDmpmZP5IiEENmZmY/liAQQwAAAABdGyIQQ4/C9TxfRQ0AICAhaAwCCyATQQBBgIAEIFcgV5L9EyBj/eYBIG795AEiaP0fASJdQwAAAABgG2pDAAAAAEMAAABCIF2LQwAAgD+SlSJVIGj9HwKUQwAA/EGSIl1D+v57QpYgXUMAAAAAXRsiXfwAQQp0akMAAAAAIFUgaP0fAJRDAAD8QZIiVUP6/ntCliBVQwAAAABdGyJV/ABBBHRqIlP9AASACCJoIFP9AAQQIFP9AAQAImn95QEgVSBVj5P9EyJq/eYBIGn95AEiaf3lASBT/QAEkAggaP3lASBq/eYB/eQBIF0gXY+T/RP95gEgaf3kASAQQ2ZmZj+UIFpDAACAPyARkyAilyAik5QgIpKU/RP95gEgJUMAAIA/IBCT/RP95gH95AEhJSAgIWgMAQsgICFoAkAgQEMAAAAAXw0AIBAgQJT9E/0MMzNzP1K4Hr8AAAA/AAAAAP3mASAg/eQB/QwK1yM9CtcjPQrXIz0K1yM9/esBIWgLIGggWkNSuB4/lEPsUbg+kiBClP0T/eYBIBNBAEGAgAQgVyBXkv0TIGP95gEgbv3kASIl/R8BIhBDAAAAAGAbakMAAAAAQwAAAEIgEItDAACAP5KVIlwgJf0fApRDAAD8QZIiEEP6/ntCliAQQwAAAABdGyIQ/ABBCnRqQwAAAAAgXCAl/R8AlEMAAPxBkiJcQ/r+e0KWIFxDAAAAAF0bIlz8AEEEdGoiU/0ABIAIIiUgU/0ABBAgU/0ABAAiaf3lASBcIFyPk/0TImr95gEgaf3kASJp/eUBIFP9AASQCCAl/eUBIGr95gH95AEgECAQj5P9E/3mASBp/eQB/eYBISUgJEMK1yM9Xw0AIGj9DM3MDD/NzAw/zcwMP83MDD/95gH9DGZm5j5mZuY+ZmbmPmZm5j795AFDAACAPyBakyAklP0T/eYBIAtBgAJqIAsoAiD9DAAAAAAAAAAAAAAAAAAAAAAgXf0gACAR/SABIFX9IAIgbiBhEJqAgIAA/eYBICX95AEhJQsCQCAPQwAAAABfDQAgYv0fA0MK16M8Xw0AIA/9EyBiICX9DQwNDg8MDQ4PDA0ODwwNDg8gHP3mASJp/eYBIWoCQCBjIG/95gEiYv0fACBi/R8BkiBi/R8CkiBYlCIQQwAAAD9fDQAgaP0MzcxMP83MTD/NzEw/zcxMP/3mAf0MzcxMPs3MTD7NzEw+zcxMPv3kAf0MAACAPwAAgD8AAIA/AACAPyBPGyBp/eYBIA9DAACAPpQgVkMAAIA/IBhBAnQiU0GAgIKAAGogMSAYGyoCACIRk5QgEZKUQ4/CdT0gU0GggIKAAGogMiAYGyoCACBekiIRQwAAgD+WIBFDj8J1PV0bIhEgEZQiXSBdlCJdlCAQIBCUIF1DAACAv5KUQwAAgD+SIhAgEJRDAACAPyARQwAAgD+SIhAgEJRDAAAAPpQiEJMiESAPlCAQkpQgESBXlCAQkpSVQwAAYEGW/RP95gEgJf3kASElCyBqIGH95AEhYQJAIBgOBAABAQABCyAlIGRDzcxMPiA5IBgblCAPIA+SQwAAgD+WlP0TIGn95gH95AEhJQsCQCAUQwrXozxfDQACQAJAIFINACBbQwAAAD9eDQELICUgPP3kASAlIBhBA0YbISUMAQsgJSAzIFtDAAAAQZRDAACAwJJDAACAP5aUQ5qZmT8gY/0fAYuTlP0TICH95gH95AEhJQsgJSBhIGv95gH95AEgCbL9E/3mASElDAELIDcgCbKU/RMgOP3mASElCyAJIAFqIQEgGUEEaiEZICNBBGohIyAlIGz95AEhbCACQX9qIgINAAsgDCBsICr95gFDAACAPyABspX9E/3mASAp/eQB/QwNAIA5DQCAOQ0AgDkNAIA5/esB/QwK139BCtd/QQrXf0EK139B/eoBQQ/9rAH9DACN//8Ajf//AI3//wCN///9rgEiJf0bAEEBdGovAQBBgAFqQQh2IAFBBnQiGEH/ASAYQf8BSBtBGHRBgICAeCBOG3IgDCAl/RsBQQF0ai8BAEGAAWpBgP4DcXIgDCAl/RsCQQF0ai8BAEEIdEGAgAJqQYCA/AdxciECCyBRIAI2AgALIAdBAkcNASBQQQNJIRggUEEBaiFQIBgNAAsLIE0gK2oiTSAFSA0ACyBEICtqIkQgBkgNAAsLIAtB8ANqJICAgIAAC9wEBwN/AX0DfwN9AX8CfQF/IAEgAjYCACAAKAIEIgMgACgCKCACQQF0aiICQQRqLwEAIgRBAnQiBWoqAgAhBiAAKAIAIgcgAkECai8BACIIQQJ0IglqKgIAIQogByAFaioCACELIAMgCWoqAgAhDCAHIAIvAQAiAkECdCINaioCACEOIAEgAyANaioCACIPOAKkASABIA44AqABIAFDAACAPyAGIA+TIgYgCiAOkyIKlCALIA6TIgsgDCAPkyIPlJOVIg4gCpQ4ArQBIAEgDiAPjJQ4ArABIAEgDiALjJQ4AqwBIAEgDiAGlDgCqAEgACgCNCEQIAAoAgwhAyABIAAoAggiByANaioCADgCuAEgASAHIAlqKgIAOAK8ASABIAcgBWoqAgA4AsABIAEgAiAAKAIsai0AADYCBCABIAAoAhggAkEEdCIFav0ABAD9CwQQIAEgACgCGCAIQQR0Igdq/QAEAP0LBCAgASAAKAIYIARBBHQiCWr9AAQA/QsEMCABIAAoAhwgBWr9AAQA/QsEQCABIAAoAhwgB2r9AAQA/QsEUCABIAAoAhwgCWr9AAQA/QsEYCABIAAoAiAgBWr9AAQA/QsEcCABIAAoAiAgB2r9AAQA/QsEgAEgASAAKAIgIAlq/QAEAP0LBJABIAEgAyACQQN0aiIAKgIAIBCyIg6UOALEASABIAMgCEEDdGoiAioCACAOlDgCyAEgASADIARBA3RqIgMqAgAgDpQ4AswBIAEgACoCBCAOlDgC0AEgASACKgIEIA6UOALUASABIAMqAgQgDpQ4AtgBC7IHCgF7AX8CewF/AnsBfQF7A30BewJ9/QwAAAAAAAAAAAAAAAAAAAAAIgUgACgCvAEiBv0ABAAgA/3mASIH/R8AIAf9HwGSIAf9HwKS/SAAIAb9AAQQIAP95gEiB/0fACAH/R8BkiAH/R8Ckv0gASAG/QAEICAD/eYBIgP9HwAgA/0fAZIgA/0fApL9IAIhCEEBIQkgACgCuAEiBiAAKAIoIAFBAXRqIgFBAmovAQBBBHRq/QAEACACIAP9DQQFBgcEBQYHBAUGBwQFBgf95gEgBiABLwEAQQR0av0ABAAgAiAD/Q0AAQIDAAECAwABAgMAAQID/eYB/eQBIAYgAUEEai8BAEEEdGr9AAQAIAIgA/0NCAkKCwgJCgsICQoLCAkKC/3mAf3kASEKIAT9DI/C9Ty28/08lkMLPQAAAAD95gEhCyAAKgLgASEMIAD9AATAASENQyhrbk4hDkMAAAAAIQ8DQCAMIA+UIRBBACEGA0ACQCAKIA0gBkHkgYKAAGogBf1WAgABIAZB6IGCgABqKgIAIBCS/SAC/eQB/eUBIAZB9IGCgABqIAZB8IGCgABqIAZB7IGCgABq/VwCAP1WAgAB/VYCAAIiEf3mASIDIBEgCP3mASIC/eYBIgf9HwAgB/0fAZIgB/0fApIiDyAPlEMAAIA/IAMgA/3mASIH/R8BkyAH/R8AkyAH/R8CkyACIAL95gEiB/0fACAH/R8BkiAH/R8CkiISlJIiE0MAAAAAXw0AIBORIA+SjCASlSIPQwAAAABdDQAgDyAOXg0AIAD9AATQAUMAAIA/IA/9EyAC/eYBIAP95AEgEf3mASIDIAP95gEiAv0fAUNfcIkwkiAC/R8AkiAC/R8CkpGV/RMgA/3mASID/eYBIgL9HwAgAv0fAZIgAv0fApJDAAAAAJciEkPNzEw/lP0TIAD9AARgIgL95gEgA/0fAUPNzMw+lENmZuY+kv0TIAT95gH95AEgBkGAgoKAAGogBkH8gYKAAGogBkH4gYKAAGr9XAIA/VYCAAH9VgIAAv3mASAGQYSCgoAAaioCACITIAMgCP3mASID/R8BQwAAgD+SIAP9HwCSIAP9HwKSIg4gDpQiDiAOlEMAAIA+kpT9EyAE/eYB/eQBIBJDAAAQQZRDhesFwZJDAAAAACASQ3sUbj9eGyATlP0TIAL95gH95AEhCyAPIQ4LIAZBKGoiBkGYAkcNAAsgDEPNzMw9XiAJcSEGQwAAgD8hD0EAIQkgBg0ACyALCwuBBAEAQYCAAgv4A4/CdT2uR2E9AAAAP2Zm5j6PwvU8AAAAAK5HYT0AAAAAzczMPnsUrj4pXI89exSuPjMzMz8AAIA/zczMPgAAAAAAgCCgCIgoqMBA4GDISOhoMLAQkDi4GJjwcNBQ+HjYWAyMLKwEhCSkzEzsbMRE5GQ8vBycNLQUlPx83Fz0dNRUzcxMPs3MTD49Clc+7FE4PRKDQD30/VQ9CtejPEJgZTymm8Q7exSuPXe+nz28dJM9pptEPKabRDz0/VQ8AAAAAAAAAAAAAAAAmpkZP/YoHD/2KBw/AAAAAAAAAAAAAAAAAAAAAArXozyPwvU8zczMQDMzs0AzM7NAAAAAP7geBT8AAAA/zcxMPQAAAACPwnW87FE4vc3M7ECamQlBZmbmQKabRDxCYGU8CtejPAAAAD8AAAAAH4XrvgrXoz1mZmZAzcxMQGZmpkDsUbg9PQrXPY/CdT0AAAAAAAAAAClcj757FK4+mpmJQGZm5j8AABBBWDm0PFg5tDzNzMw8CtejPAAAAADNzMw9w/WoPjMzs0BmZsZAAAAYQc3MTD2mm0Q9CtcjPQrXozwAAAAAAAAAvzMzc79mZiZAzcyMQGZmJkBvEoM8lkOLPOOlmzyPwvU8AAAAAI/C9b2F61G/AAAQQTMzk0AAACBCzcxMPa5H4T0pXI89MzOzPg==";
var SCALAR = "AGFzbQEAAAABdgpgA39/fwBgCH99fX9/f39/AGAEf39/fwBgBX9/f39/AGAHf39/f39/fwBgCH9/f39/f39/AGAHf319fX19fwBgE39/f39/f39/fX19fX19f39/f38AYAt/f39/f39/f39/fwBgD39/f319fX19fX19fX19fQACEgEDZW52Bm1lbW9yeQIBAYCAAQMcGwABAAICAwIDBAIEBQIABgMAAwUCBwIEAggACQQFAXABAQEGCAF/AUGAgAILB9IBFw9fX3N0YWNrX3BvaW50ZXIDAAdjb2x1bW5zAAAFY2VsbHMAAgVzaGFycAADB2ZsYXRtYXAABARncmlkAAUGZGlsYXRlAAYEdHVybgAHBXBsYWNlAAgEc2VhbQAJBHdhcnAACgRncm93AAsJc2t5YmxvY2tzAAwJc2t5ZGlsYXRlAA8GbWlycm9yABAGc3ByZWFkABEFZnJvc3QAEgNsYXkAEwRibGl0ABQFamV0eGYAFQdqZXRmaWxsABYIamV0bGlnaHQAFwhqZXRzaGFkZQAYCpK4BBv5hwEaAX8EfQF/AX0gfwJ9B38PfQ1/BX0CfwJ8An0PfwF9AX8DfAJ/Cn0BfwZ9DH8VfQJ/GX0BfiOAgICAAEGQBGsiAySAgICAAAJAIAEgAk4NACAAKgKcBSIEIAAqApgFlCEFIAQgACoClAWUIQYgBCAAKgKQBZQhB0MAAIA/IAAoAsgCIgiylSEJIAAoAswCIQogACgCmAIhCyAAKAKcAiEMIAAoApQCIQ0gACgCsAIhDiAAKAK0AiEPIAAoAqwCIRAgACgC7AEhESAAKALoASESIAAoAuQBIRMgACgC2AIiFCAAKAL8AyIVIAFqbEECdCAAKALUAiIWQQJ0IhdrIhhBBGohGSAAKALkAiIaQQJ0IRsgACgCvAIiHEEEaiEdIBpBBHQhHiAAKALAAiIfQRBqISAgFEECdCEhIBpBfmohIiAAKALQAiIjQX9qISQgACgC3AIiJUF/aiEmIAAoAvQBIBdqIScgFiAUakF/aiEoIAAoArABIAAqAoQI/ABBkARsaiEpIAAqAowIISogACoCiAghKyAAKALgAiEsQQAgFmtBAnQhLQNAAkAgESABQQJ0Ii5qKAIAIi8gEiAuaigCACIwSA0AQwAAAAAgEyABQQR0aiIxQQhqKgIAIgQgBPwAIhdBHyAXQR9IGyIXspMiBCApIBdBBHQiMmoiFyoCrAQgFyoCnAQiM5OUIDOSIAQgFyoCHCAXKgIMIjOTlCAzkiIzkyArlCAzkpQgByAEIBcqAqAEIBcqApAEIjOTlCAzkiAEIBcqAhAgFyoCACIzk5QgM5IiM5MgK5QgM5KUIjRDj8J1PpQgBiAEIBcqAqQEIBcqApQEIjOTlCAzkiAEIBcqAhQgFyoCBCIzk5QgM5IiM5MgK5QgM5KUIjVDCtcjP5SSIAUgBCAXKgKoBCAXKgKYBCIzk5QgM5IgBCAXKgIYIBcqAggiM5OUIDOSIjOTICuUIDOSlCI2Q4/C9T2UkiIzkyAAKgKwByI3lCAzkiI4ICqUITkgNCAzkyA3lCAzkkMAAAAAlyI6IDUgM5MgN5QgM5JDAAAAAJciO5IgNiAzkyA3lCAzkkMAAAAAlyI8kiIzQ2PJrz6UIDyTICqUIT0gM0OTX6w+lCA7kyAqlCE+IDNDq6qqPpQgOpMgKpQhPyAxKgIAIUAgMUEEaioCACFBAkAgMCAIbSAKayIXQQAgF0EAShsiFyAkIC8gCG0gCmtBAWoiQiAkIEJIGyJDSg0AIAkgAbKUIjMgJiAz/AAiQiAmIEJIGyJEspMhMyALIBdBA3RqIUIgDSAXQQR0IkVqIUYgDCBFaiFHIEMgF2tBAWohSCAQIBcgRCAjbGoiQ0EEdCJFaiFJIA8gRWohSiAOIENBA3RqIUMgECAXQQAgREEBaiJEIEQgJUYbICYgRCAmIERIGyAsGyAjbGoiF0EEdCJEaiFLIA8gRGohTCAOIBdBA3RqIURBACEXA0AgRiAXaiJFIEsgF2oiTSoCDCBJIBdqIk4qAgwiN5MgM5QgN5I4AgwgRSBNKgIAIE4qAgAiN5MgM5QgN5I4AgAgRSBNKgIEIE4qAgQiN5MgM5QgN5I4AgQgRSBNKgIIIE4qAggiN5MgM5QgN5I4AgggTCAXaiJFKgIAITYgSiAXaiJNKgIAITcgRSoCBCFPIE0qAgQhNCBFKgIIIVAgTSoCCCE1IEcgF2oiTiBFKgIMIE0qAgwiUZMgM5QgUZI4AgwgTiA1IFAgNZMgM5SSOAIIIE4gNCBPIDSTIDOUkjgCBCBOIDcgNiA3kyAzlJI4AgAgQiBEKgIAIEMqAgAiN5MgM5QgN5I4AgAgQkEEaiBEQQRqKgIAIENBBGoqAgAiN5MgM5QgN5I4AgAgQ0EIaiFDIEJBCGohQiBEQQhqIUQgF0EQaiEXIEhBf2oiSA0ACwsgOCA5kyFSID0gPJIhUyA+IDuSIT4gPyA6kiE/IAAoAtQBIlQgMEECdCJVaioCACE3IAArA4gKIVYgACsDgAohVyAAKgLwByFYIAAqAvwFITQgACoCiAQhOiAAKgKEBCE8IAAqAoAEITsgACoC+AchWSAAKALEAiFaIAAoAqACIVsgACgC+AEhTiAAKAKkAiFcIAAoAvQBIV0gACgC0AEhQyAAKALMASFeIAAoAsgBIV8gACgCkAEhSyAAKALEASFgIAAoAsABIWEgACgCvAEhYiAAKAK4ASFjQwAAIEAhM0GBASFCAkADQCBCIRcgMyA3lCA8kiBLIDogMyBBlJNDq6oqO5RDAACARJL8AEEJdEGA/ANxaiAzIECUIDuSQ6uqKjuUQwAAgESS/ABB/wBxQQJ0aioCAF8NASAzQwAAwEOSIjMgNF4NASAXQX9qIUIgFw0ACwtBACFkQQAhSAJAIDNDAADAw5IiM0MAACBAXQ0AIEMgM5FDMzOTQJT8ACIXQf8HIBdB/wdIG0ECdGooAgAhSAsgMCFCAkAgSCBaTg0AIAAoAowBIWUgVEEEaiFmQwAAAAAhM0MAAIA/IT1BACFkQQEhZ0H/DyFGQQshSUF/IUogMCFCQQAhaEEAIUxBACFHQwAAAAAhaUMAAAAAIVEDQCBRITUgMyE0IEwhaiA3ITYCQCBKIF8gSGotAAAiF0YNAEMAAIA/QQEgF3QiQ7KVIT1Bf0ELIBdrIkl0QX9zIUYgQ0F/arNDAAAAP5QhaSAAIBdBAnRqKAIAIUcgFyFKC0MAAAAAITMCQCBHIFYgabsiayBhIEhBAnQiF2oqAgAiNyBBlLugoSA9uyJsoiJt/AIiQ0EBaiBGcSJEQXxxIEl0IERBA3RBGHFyIkQgVyBroSA3IECUu6AgbKIia/wCIkVBAWogRnEiTUECdEFgcSBNQQdxciJNckEBdGovAQCzIEcgRCBGIEVxIkVBAnRBYHEgRUEHcXIiRXJBAXRqLwEAsyJPkyBrIGudobYiN5QgT5IgRyBNIEYgQ3EiQ0F8cSBJdCBDQQN0QRhxciJDckEBdGovAQCzIEcgQyBFckEBdGovAQCzIlCTIjggN5QgUJIiN5MiOSBtIG2dobaUIDeSQwAAgD2UQwAA0sOSIjdDAAAAAF0iTA0AIDchMyBKDQAgNyEzIGMgF2oqAgAiUUMAgLtEYA0AIDchMyA4iyBPIFCTi5JDAADSQ5ZDAADQwZIiT0MAAAAAXw0AIE9DkxpaOJQgUUM0gLe6lENmZgZAkkMAAIA/lpQgZSA6IFEgQZSTQ5aWlj6UQwAAgEeSIjNDZmZGQJT8AEEIdEGA/gNxaiBRIECUIDuSQ5aWlj6UQwAAgEeSIk9DZmZGQJT8AEH/AXFqLAAAskPNzMw+lCBlIDP8AEEIdEGA/gNxaiBP/ABB/wFxaiwAALKSlCA3kiEzCwJAAkACQCAzIGAgF2oiQyoCAJMgYiAXaioCACJRlCIzIDZgDQACQCBoRQ0AIGRB/wBKDQACQAJAIDRDAACAP18NAEMAAIC/IDSVQwAAAECSITQMAQsgNEMAAIC/YA0AQwAAgL8gNJVDAAAAwJIhNAsgWyBkQQJ0IkRqIEJBf2oiRTYCACBcIERqIDRDAAAAQJIgWJQgRbKTOAIAIGRBAWohZAsCQCA2QwAAAABfDQAgWSBDKgIAkyBRlCA2XQ0FC0EAIWggSEEDcQ0BIF4gSEEBdGovAQAiQ0EDSQ0BQQAhaCBDQQAgYyAXaioCACI3QwAAw0OSIDcgNkMAAAAAXRsgNpQgPJIgSyA6IDcgQZSTQ6uqKjuUQwAAgESS/ABBCXRBgPwDcWogNyBAlCA7kkOrqio7lEMAAIBEkvwAQf8AcUECdGoqAgBeImcbIEhqIUggNiE3DAILIDhDAAAAAF9BAkEDIDlDAAAAAF4bIDiLIDmLXhtBBHQgSkEBdHIgaiA3QwAAAABdckEBcXIhRSBCIC8gQiAvShshTQJAAkAgZ0UNACBdIEJBAnQiRGohQyBmIERqIUQgYyAXaioCACE0AkADQCBDIDQ4AgAgTiBCIhdqIEU6AAAgTSAXRg0BIBdBAWohQiBDQQRqIUMgRCoCACE3IERBBGohRCA3IDNeRQ0ACwsgF0EBaiFCDAELIFEgNZMhTyBdIEJBAnQiF2ohQyBmIBdqIURDAACAPyAzIDSTlSFQIFQgF2oqAgAhNwJAA0AgQ0MAAIA/IE8gNyA0k5QgUJQgNZKVOAIAIE4gQiIXaiBFOgAAIE0gF0YNASAXQQFqIUIgQ0EEaiFDIEQqAgAhNyBEQQRqIUQgNyAzXw0ACwsgF0EBaiFCCyBCIC9KDQMgVCBCQQJ0aioCACE3QQAhZ0EBIWgMAQtBACFnIDYhNwsgSEEBaiJIIFpIDQALIDMgNl0NACBkQf8ASg0AAkACQCAzQwAAgD9fDQBDAACAvyAzlUMAAABAkiEzDAELIDNDAACAv2ANAEMAAIC/IDOVQwAAAMCSITMLIFsgZEECdCIXaiBCQX9qIkM2AgAgXCAXaiAzQwAAAECSIFiUIEOykzgCACBkQQFqIWQLIAAgZDYC8AFBACFuAkACQAJAIDAgQk4ibw0AIEFDq6oqPZQhcCBAQ6uqKj2UIXEgACoCgAQickMAAMBHkiFzIAAqAvwFIjdD7FE4P5QhdEMAAIA/IAAqAvQHlSF1IAAqAtAEIXYgACoCzAQhdyAAKgLIBCF4IAAqAoAGIXkgACgCzAIheiAAKgL4BiF7IAArA4gKIW0gACsDgAohayAAKgLEBCF8IAAqAsAEIX0gACoCvAQhfiAAKgKIBCF/IAAqAoQEIYABIAAoAvwBIYEBIAAoAvgDIYIBIAAoAoQCIYMBIAAoAoACIYQBIAAoApACIYUBIAAoAowCIV4gACgCeCGGASAAKAJ0IYcBIAAoAnAhiAEgACgC4AEhiQEgACgCnAIhigEgACgCiAIhZSAAKAL4ASFbIAAoAtwBIYsBIAAoAtQBIYwBIAAoAvQBIWJDAAAAACGNASAAKgKkBSIzQzMzM0CUQwAAAAAgM0OPwvU8XhshjgFDAACAPyGPAUMAAIA/IDeVIZABIAAqAqgFIpEBQ+xRuD6UIZIBIDNDzcxMQJRDzczMP5IhkwFDAACAPyAAKALIArKVIZQBQyhrbs4hlQFBACFMQf8PIURBCyFHQX8hRkEAIWZBACFuQQAhSUEAIVxBACFjQwAAAAAhlgFDAAAAACGXAUMAAAAAIZgBQwAAAAAhmQFDAAAAACFpQwAAAAAhWEMAAAAAIVlDAAAAACGaASAAKgLUBCCRAUOamZm+lEMAAIA/kiKbAZQinAEhNCAAKgLYBCCbAZQinQEhNSAAKgLcBCCbAZQingEhNiAwIUUDQCBiIEVBAnQiTWoqAgAhNwJAIFsgRWotAAAiZ0EBdkEHcSIXIEZGDQBBf0ELIBdrIkd0QX9zIUQgF0EXdEGAgID8A3O+IY8BIAAgF0ECdGoiQygCVCFjIEMoAjghXCBDKAIcIUkgQygCACFMIBchRgtBgIBwIEZ0QYCAEGoiFyBtIDcgcJS7oUQAAAAAAAAgQaJEAAAAAAAAOEOgvaciVGohQyAXIGsgNyBxlLugRAAAAAAAACBBokQAAAAAAAA4Q6C9pyJdaiEXAkACQCBFQQFqIkogQk4NACBiIEpBAnRqKgIAIDeTiyE8DAELIDdDCtejPJQhPAsgQyBGdiFOIBcgRnYhSCBeIE1qImhBADYCAAJAAkAgZ0EBcUUNACBMIEhBE3YiF0EBaiBEcSJDQQJ0QeD/A3EgQ0EHcXIiQyBOQRN2IktBAWogRHEiakH8/wBxIEd0IGpBA3RBGHFyImpyQQF0ai8BALMiOiBMIGogFyBEcSIXQQJ0QeD/AXEgF0EHcXIiF3JBAXRqLwEAsyIzkyI7IEhB//8fcbNDAAAANpQiT5QgM5IgTkH//x9xs0MAAAA2lCJQlCBMIEMgSyBEcSJLQfw/cSBHdCBLQQN0QRhxciJLckEBdGovAQCzIjggTCAXIEtyQQF0ai8BALMiUZMiOSBPlCBRkkMAAIA/IFCTIj2UkkMAAIA9lEMAANLDkiKfASCPAUOrqiq7lCA3IHWUIDogMyBRkyIzIDiSkyBPlCAzkiIzIECUIDsgUJQgOSA9lJIiTyBBlJKLlCBPIECUIDMgQZSTiyA8IDdDj8J1PZSWlJKUQ4/C9bySlUMAAAA/kiIzQ28SgztfDQAghAEgZkECdCIXaiCfAYxDCtcjPCCfAUMAAAAAXRs4AgAggQEgF2ogRTYCACCDASAXaiAzQwAAgD+WOAIAIGZBAWohZiAzQ9v5fj9gDQELIIwBIE1qKgIAIqABIDdDK4moM5SSIDeUIIABkiFPAkAgNyCNAV8NACB/IDcgQZSTIVAgNyBAlCE7IDdDuB6FP5QhOkMAAAAAITMCQCBPIAAqArAFIlFgDQAgUSBPkyAAKgLABEOuR+E9l5UhMwsgOkMAAEBBkiE4IAAoApQBIhcgUEMAAMBHkiAAKgLEBZIgACoCxAQgM5SSQ6uqqjuUQwAAAL+SIjr8AEEHdCJLQYABakGA/wBxImogcyA7kiAAKgLABZIgACoCvAQgM5SSQ6uqqjuUQwAAAL+SIjP8ACJkQQFqQf8AcSJackEYbGpDAAAAACBPIFGTQwAAwEGUIAAqArQFIFGTlSJRQwAAuEGWIFFDAAAAAF0b/AAiQ2otAACzIBcgaiBkQf8AcSJkckEYbGogQ2otAACzIlGTIDMgM4+TIjOUIFGSIBcgS0GA/wBxIksgWnJBGGxqIENqLQAAsyAXIEsgZHJBGGxqIENqLQAAsyJRkyAzlCBRkiIzkyA6IDqPk5QgM5JDg4CAO5RDAACAP5MgACoCuAVDuB4FP5RDj8L1PpJDAACAP5aUQwAAgD+SIJsBlCIzQwAAAACUIZoBIDMgdpQhWSAzIHeUIVggMyB4lCFpAkAgeUMAAAAAXw0AIJwBITQgnQEhNSCeASE2AkAgACoCgAb8ACJDQQFIDQAgOyBykiFRIAAhFyCcASE0IJ0BITUgngEhNgNAQwAAgD8gTyAXQYgGaioCAJMiMyAzlCBRIBdBhAZqKgIAkyIzIDOUkiBQIBdBjAZqKgIAkyIzIDOUkiAXQZwGaioCAJRDAACAP5KVIjMgM5QiMyAXQZgGaioCAJQgNpIhNiAzIBdBlAZqKgIAlCA1kiE1IDMgF0GQBmoqAgCUIDSSITQgF0EcaiEXIENBf2oiQw0ACwsgOCA3QwAASEKSIo0BX0UNAQsgOCGNAQsCQCBPIJUBk4tDAAAMQl8NACCJAUMAAAAAIE9DDnRaO5QiM0MK109BliAzQwAAAABdGyIz/ABBBHRqIhdBGGoqAgAgFyoCCCJQkyAzIDOPkyIzlCBQkiGZASAXQRRqKgIAIBcqAgQiUJMgM5QgUJIhmAEgF0EQaioCACAXKgIAIlCTIDOUIFCSIZcBIE8hlQELIEkgTkETdiJqQQFqIERxIhdB/A9xIEd0IBdBAnRBDHFyIkMgSEETdiJLQQFqIERxIhdBAnRB8D9xIBdBA3FyImRyQQJ0aigCACJaQf+B/AdxIEhBC3ZB/wFxIhdsIEkgQyBLIERxIktBAnRB8D9xIEtBA3FyIl9yQQJ0aigCACJgQf+B/AdxQYACIBdrIkNsakEIdkH/gfwDcSBOQQt2Qf8BcSJLbCBJIGQgaiBEcSJqQfwPcSBHdCBqQQJ0QQxxciJqckECdGooAgAiZEH/gfwHcSAXbCBJIGogX3JBAnRqKAIAImpB/4H8B3EgQ2xqQQh2Qf+B/ANxQYACIEtrIl9saiJhQRh2syFRIFpBCHZB/4H8B3EgF2wgYEEIdkH/gfwHcSBDbGpBCHZB/4H8A3EgS2wgZEEIdkH/gfwHcSAXbCBqQQh2Qf+B/AdxIENsakEIdkH/gfwDcSBfbGoiF0EYdrMhOSBhQQh2Qf8BcbMhOiAXQQh2Qf8BcSJLsyE7IIsBIE1qKgIAIZ8BQwAAAAAhoQECQAJAIGMgTiCWAUMAgCJFlPwAIhdrQRN2IERxIkNBA3RBOHEgSCAXakETdiBEcSIXQQdxciBDQfg/cSBHdHIgF0EDdEHA/wNxciJIai0AACIXQdgBSQ0AQwAAgD8hUEMAAAAAITMgF0GpfmqzQ/Hw8DyUQwAAgD+WIqEBQwAAAABeRQ0AQQEhQ0MAAAAAIZYBDAELQQAhQwJAIJ8BIDeUIlBDAIC7RmBFDQBDAACAPyFQQwAAAAAhMwwBCyCIASCHASAXQaUBSRshWiBPQwCBlUeU/AAiakEAIGprImRBACBnQQR2Ik5BA0YbIE5BAkYbIFRBBWxqIWcgZEEAIE5BAUYbIGogThsgXUEFbGohaiA3IHWUIDwgN0PNzEw9lJZDAAAAP5SXQ5qZmT6UvEEXdkH/AXEhTiCGASCIASAXQTpJIl8bIWQCQAJAIFBDAKAMRmBFDQBDAACAPyE8QwAAAAAhlgFDAAAAACEzDAELAkACQCBOQf8ASQ0AIGRBf0EUIE5BgX9qImBBBSBgQQVJGyJgQQF0a3RBgIDAAGpBA25qIGcgYEETaiJhdkF/QQkgYGsiYHRBf3MiVHEgYHRqIGogYXYgVHFqLQAAsyEzDAELIGpBC3ZB/wFxImAgZCBnQQp2ImFBgARqQYD8D3FqIlQgakETdiJdQQFqQf8DcSKiAWotAABsQYACIGBrIqMBIFQgXUH/A3EiXWotAABsaiBnQQt2Qf8BcSJUbCBgIGQgYUGA/A9xaiJhIKIBai0AAGwgowEgYSBdai0AAGxqQYACIFRrbGqzQwAAgDeUITMLIFBDugPpuJRDAACAP5IiOENfKUs8lCAzQwAAAMOSIpYBlCEzAkACQCBOQYIBSQ0AIGRBf0EUIE5B/n5qImBBBSBgQQVJGyJgQQF0a3RBgIDAAGpBA25qIGdBA3YgYEETaiJhdkF/QQkgYGsiYHRBf3MiVHEgYHRqIGpBA3YgYXYgVHFqLQAAsyE9DAELIGpBDnZB/wFxImAgZCBnQQ12ImFBgARqQYD8D3FqIlQgakEWdiJdQQFqQf8DcSKiAWotAABsQYACIGBrIqMBIFQgXUH/A3EiXWotAABsaiBnQQ52Qf8BcSJUbCBgIGQgYUGA/A9xaiJhIKIBai0AAGwgowEgYSBdai0AAGxqQYACIFRrbGqzQwAAgDeUIT0LIDNDAACAP5IhPCA4QySX/zuUID1DAAAAw5KUITMLIIYBIFogXxshWgJAAkAgUEMAAGFFYA0AIGdBAnQhZCBqQQJ0IV8CQAJAIE5B/QBJDQAgWkF/QRQgTkGDf2oiYEEFIGBBBUkbImBBAXRrdEGAgMAAakEDbmogZCBgQRNqImF2QX9BCSBgayJkdEF/cyJgcSBkdGogXyBhdiBgcWotAACzITgMAQsgX0ELdkH/AXEiYCBaIGRBCnYiYUGABGpBgPwPcWoiVCBfQRN2Il9BAWpB/wNxIl1qLQAAbEGAAiBgayKiASBUIF9B/wNxIl9qLQAAbGogZEELdkH/AXEiZGwgYCBaIGFBgPwPcWoiYSBdai0AAGwgogEgYSBfai0AAGxqQYACIGRrbGqzQwAAgDeUITgLIDhDAAAAw5IgUEMC0Hy2lEOJ0l48kpQgPJIhPAwBCyBQQwBAnEVfDQACQAJAIE5BgQFJDQAgZEF/QRQgTkH/fmoiX0EFIF9BBUkbIl9BAXRrdEGAgMAAakEDbmogZ0ECdiBfQRNqImR2QX9BCSBfayJfdEF/cyJgcSBfdGogakECdiBkdiBgcWotAACzITgMAQsgakENdkH/AXEiXyBkIGdBDHYiYEGABGpBgPwPcWoiYSBqQRV2IlRBAWpB/wNxIl1qLQAAbEGAAiBfayKiASBhIFRB/wNxIlRqLQAAbGogZ0ENdkH/AXEiYWwgXyBkIGBBgPwPcWoiZCBdai0AAGwgogEgZCBUai0AAGxqQYACIGFrbGqzQwAAgDeUITgLIFBDbxKDOZRDAACgv5IgUEOaq4u4lENfmMw/kiBQQwCgDEZdG0Ofqy08lCA4QwAAAMOSlCA8kiE8CwJAIFBDAAAvRGANACBnQQ9sIWcgakEPbCFqAkACQCBOQfsASQ0AIFpBf0EUIE5BhX9qIk5BBSBOQQVJGyJOQQF0a3RBgIDAAGpBA25qIGcgTkETaiJkdkF/QQkgTmsiTnRBf3MiZ3EgTnRqIGogZHYgZ3FqLQAAsyE4DAELIGpBC3ZB/wFxIk4gWiBnQQp2ImRBgARqQYD8D3FqIl8gakETdiJqQQFqQf8DcSJgai0AAGxBgAIgTmsiYSBfIGpB/wNxImpqLQAAbGogZ0ELdkH/AXEiZ2wgTiBaIGRBgPwPcWoiZCBgai0AAGwgYSBkIGpqLQAAbGpBgAIgZ2tsarNDAACAN5QhOAsgOEMAAADDkiBQQ/8phreUQzSANzySlCA8kiE8C0PNzMw9IDwgPEPNzMw9XRshUAtDAAAAACE8IFEgUZRDggGBN5QgM0O4HgW+lEMAAIA/kpQgUEOF61E/lEPsUTg+kiI4IFlD7FE4P5RDAACAPyA5Qw502juUIlGTQwAAAACXQylcDz6UIjmUIDaSlCBQIFGUIj0gWZSSlCFQIDsgO5RDggGBN5QgM0PsUTg9lEMAAIA/kpQgOCBYQ9ejcD+UIDmUIDWSlCA9IFiUkpQhUSA6IDqUQ4IBgTeUIDNDmpkZPpRDAACAP5KUIDggaUMpXI8/lCA5lCA0kpQgPSBplJKUITMCQCB7QwAAAABfDQAgXCBIai0AALMiOkODgIA7lCI7QwAAAABfDQACQAJAIBdB0QBJIENyDQAgOkP9xpM7lCE4IDpDa5rNOZQgOyA7lCI6lCE5IDpDPQrXPpQhOiCTASE7IJMBIT0gkwEhpAEMAQsgOkM8yIo6lCE5IDpDrVcfO5QhOiA7ITggjgEhOyCOASE9II4BIaQBCyA4IDuUIDOSITMgOiA9lCBRkiFRIDkgpAGUIFCSIVALIJgBIDdDO6q4v5QiOpRDAACgwpciOyA7jiI4kyI7QyQUoT2UQwiZZz6SIDuUQzr3MT+SIDuUQwAAgD+SIDj8AEEXdEGAgID8A2q+lCE4IJcBIDqUQwAAoMKXIjsgO44iOZMiO0MkFKE9lEMImWc+kiA7lEM69zE/kiA7lEMAAIA/kiA5/ABBF3RBgICA/ANqvpQhOyCZASA6lEMAAKDClyI6IDqOIjmTIjpDJBShPZRDCJlnPpIgOpRDOvcxP5IgOpRDAACAP5IgOfwAQRd0QYCAgPwDar6UITlDAACAPyCfAZUhOgJAAkAgQ0UNACBoIKEBIDogoAGUIj1DAACAP5IiPCA8lCKfASCfAZQgPEPXo3A/lJRDppvEPJIgSyBLbLNDoue7NpSSQ+xReD+WlCI8IDiUOAIAIIUBIE1qIKABjEOmm0Q7lzgCACCCASBNaiBPOAIAQwAAAABDAACAPyA8kyJPlCE8IFAgT5QhUCBRIE+UIVEgMyBPlCEzQQEhbkMAAIA/IH0gPZMiT5UioAEgfiA6IECUkyKfAZQipAEgpAGUIKABIDogQZQgfJIiOpQioAEgoAGUkiKgAUMAAKVDlEMAAABBYA0BIE9DAAAAAF8NASA8IKEBQwAAgD8gnwEgfpQgTyB9lJIgOiB8lJIgnwEgnwGUIE8gT5SSIDogOpSSkZWTIk8gT5QiOiA6lCBPQ1K4oEKUlEN56eY/kiCgAUNwC+7DlEMAAKDClyJP/AAgTyBPj11rIhdBF3RBgICA/ANqvpQgTyAXspMiT0MkFKE9lEMImWc+kiBPlEM69zE/kiBPlEMAAIA/kpQgPYxD7FG4PZeVQwAAgEGWlCJPIJoBlJIhPCBQIE8gWZSSIVAgUSBPIFiUkiFRIDMgTyBplJIhMwwBCyCRAUPNzEw9Xw0AIGggkgEgOiCgAZRDAACAP5IiTyBPlCI6IDqUIE+UQ83MTD2SlCA4lDgCACCFASBNaiCgAYxDCtcjPJc4AgAgggEgTWpBADYCAAsgMyA/kyA7lCA/kiEzIFEgPpMgOJQgPpIhTyBQIFOTIDmUIFOSIVAgPCBSk0MAAIA/lCBSkiFRAkAgNyB0Xw0AIIoBIEWyIJQBlCI6/AAgemtBBHRqIhcqAgAhOyAXQRBqKgIAIT0gFyoCBCE8IBdBFGoqAgAhnwEgFyoCCCE4IBdBGGoqAgAhoAEgFyoCDCE5IBdBHGoqAgAhoQEgaCBoKgIAQwAAgD8gNyB0k0N7CW1AlCCQAZRDAACAP5YiNyA3lEMAAEBAIDcgN5KTlCI3k5Q4AgAgOSBRkyChASA5kyA6IDqPkyI6lJIgN5QgUZIhUSA4IFCTIKABIDiTIDqUkiA3lCBQkiFQIDwgT5MgnwEgPJMgOpSSIDeUIE+SIU8gOyAzkyA9IDuTIDqUkiA3lCAzkiEzCyBlIEVBBHRqIhcgUDgCCCAXIE84AgQgFyAzOAIAIBcgUTgCDAsgSiFFIEogQkcNAAsgZkUNACBmQQFIDQEgACoC/AUiM0PsUTg/lCF/IAAqAtAEIaUBIAAqAswEIaYBIAAqAsgEIacBIAAqAoAGIagBIAAoAswCIYUBIAAoAvQDIWEgACgC8AMhYiAAKwOICiFtIAArA4AKIWsgACoCpAUhqQEgACoCxAQhkAEgACoCvAQhlAEgACoCiAQhkwEgACoCgAQhkgEgACgC+AMhYyAAKAKQAiFUIAAoAowCIV0gACgChAIhXiAAKAKAAiFbIAAoApwCIYYBIAAoAogCIWAgACgC/AEhXCAAKAKIASFFIAAoAvgBIWUgACgC2AEhiwEgACgC1AEhjAEgACgC9AEhggEgACoCwAQinAFDzcxMPZchOUMAAIA/IDOVIaoBIAAqAqwFIjdDCtejPJQhciA3Q83MzD+UIasBIAAqAqAFIjNDmN1TPpQhrAEgM0MAAEBAlCGtASAzQ1K4Hj+UIa4BQwAAgD8gACgCyAKylSGvASA3Q1K4Hj+UQ8P1qL+SIbABIDNDAACAQJRDAACASJIhsQEgN0MAAEA/lEPNzMw+kiGyASAzQwAAAD+UQwAAgEeSIbMBIDNDmpmZP5RDAACAR5IhtAEgM0MzMxNAlEMAAIBHkiG1ASBBjCG2ASAAKALgASIXKgIIIbcBIBcqAgQhuAEgFyoCACG5AUMAAAAAIXlBACFJQwAAAAAhgAFDAAAAACGkAUMAAAAAIXVDAAAAACF8IAAqAtQEIroBITQgACoC2AQiuwEhNSAAKgLcBCK8ASE2QwAAAAAhmAFDAAAAACGZAUMAAAAAIY8BQwAAAAAhe0MAAAAAIZ0BQwAAAAAhngFDAAAAACGOAUMAAAAAIT1DAAAAACF9A0AgkwEgggEgXCBJQQJ0IkpqKAIAIkhBAnQiRGoqAgAiNyBBlJMhTyA3IECUIJIBkiFQQX9BCyBlIEhqLQAAQQF2QQdxIk1rIkZ0QX9zIU4CQCA3IHlfDQAgACgClAEiFyBPQwAAwEeSIAAqAsQFkiAAKgLEBCAAKgKwBSIzIAAqAsAEQ65H4T2XlUMAAAAAIDNDAAAAAF4bIjqUkkOrqqo7lEMAAAC/kiJR/ABBB3QiR0GAAWpBgP8AcSJLIFBDAADAR5IgACoCwAWSIAAqArwEIDqUkkOrqqo7lEMAAAC/kiI6/AAiTEEBakH/AHEiaHJBGGxqQwAAAAAgM0MAAMDBlCAAKgK0BSAzk5UiM0MAALhBliAzQwAAAABdG/wAIkNqLQAAsyAXIEsgTEH/AHEiTHJBGGxqIENqLQAAsyIzkyA6IDqPkyI6lCAzkiAXIEdBgP8AcSJHIGhyQRhsaiBDai0AALMgFyBHIExyQRhsaiBDai0AALMiM5MgOpQgM5IiM5MgUSBRj5OUIDOSQ4OAgDuUQwAAgD+TIAAqArgFQ7geBT+UQ4/C9T6SQwAAgD+WlEMAAIA/kiFRIDdDuB6FP5RDAABAQZIhOgJAAkAgqAFDAAAAAF8NACC6ASE0ILsBITUgvAEhNgJAIAAqAoAG/AAiQ0EBSA0AIAAhFyC6ASE0ILsBITUgvAEhNgNAQwAAgD8gUCAXQYQGaioCAJMiMyAzlCAXQYgGaioCACIzIDOUkiBPIBdBjAZqKgIAkyIzIDOUkiAXQZwGaioCAJRDAACAP5KVIjMgM5QiMyAXQZgGaioCAJQgNpIhNiAzIBdBlAZqKgIAlCA1kiE1IDMgF0GQBmoqAgCUIDSSITQgF0EcaiEXIENBf2oiQw0ACwsgOiA3QwAASEKSInlfRQ0BCyA6IXkLIFFDAAAAAJQhfCBRIKUBlCF1IFEgpgGUIaQBIFEgpwGUIYABIGIgT0Orqqo7lEMA4H9EkiJR/AAiR0EIdEGAAmpBgP4DcUEEdCJnaiJoIFBDq6qqO5RDAOB/RJIiM/wAIktB/wFxQQR0IhdqIkMqAggiOiBiIEdBDHRBgOA/cSJqaiJMIEtBAWpB/wFxQQR0IkdqIksqAgggTCAXaiJMKgIIIjuTIDMgM4+TIjOUIDuSIjuTIGggR2oiaCoCCCA6kyAzlJIgUSBRj5MiUZQgO5IhjwEgQyoCBCI6IEsqAgQgTCoCBCI7kyAzlCA7kiI7kyBoKgIEIDqTIDOUkiBRlCA7kiGZASBDKgIAIjogSyoCACBMKgIAIjuTIDOUIDuSIjuTIGgqAgAgOpMgM5SSIFGUIDuSIZgBIGEgZ2oiZyAXaiJkKgIAIjogYSBqaiJqIEdqIloqAgAgaiAXaiIXKgIAIjuTIDOUIDuSIjuTIGcgR2oiRyoCACA6kyAzlJIgUZQgO5IhPSBDKgIMIjogSyoCDCBMKgIMIjuTIDOUIDuSIjuTIGgqAgwgOpMgM5SSIFGUIDuSIjpDlkMLPZQhjgEgOkP0/VQ9lCGeASA6Q5qZmT6UIZ0BIGQqAgQiOiBaKgIEIBcqAgQiO5MgM5QgO5IiO5MgRyoCBCA6kyAzlJIgUZQgO5IgqQGUIX1DAAAAACF7CyBbIEpqIUwgACBNQQJ0aiJoKAIcIkNBgIBwIE10QYCAEGoiFyBtIDcgcJS7oUQAAAAAAAAgQaJEAAAAAAAAOEOgvadqIE12IktBE3YiZ0EBaiBOcSJHQfwPcSBGdCBHQQJ0QQxxciJHIBcgayA3IHGUu6BEAAAAAAAAIEGiRAAAAAAAADhDoL2naiBNdiIXQRN2Ik1BAWogTnEiakECdEHwP3EgakEDcXIianJBAnRqKAIAImRB/4H8B3EgF0ELdkH/AXEiF2wgQyBHIE0gTnEiTUECdEHwP3EgTUEDcXIiWnJBAnRqKAIAIl9B/4H8B3FBgAIgF2siR2xqQQh2Qf+B/ANxIEtBC3ZB/wFxIktsIEMgaiBnIE5xIk5B/A9xIEZ0IE5BAnRBDHFyImdyQQJ0aigCACJqQf+B/AdxIBdsIEMgZyBackECdGooAgAiQ0H/gfwHcSBHbGpBCHZB/4H8A3FBgAIgS2siZ2xqIlpBGHazIjMgM5QhOiBkQQh2Qf+B/AdxIBdsIF9BCHZB/4H8B3EgR2xqQQh2Qf+B/ANxIEtsIGpBCHZB/4H8B3EgF2wgQ0EIdkH/gfwHcSBHbGpBCHZB/4H8A3EgZ2xqIhdBGHazIjMgM5QhOCBaQQh2Qf8BcbMiMyAzlCGgASAXQQh2Qf8BcbMiMyAzlCGhASBFILMBIE9D5/upPZSSIjP8ACJDQQh0QYACakGA/gNxQQJ0aiJHIFBD5/upPZQgrgGTQwAAgEeSIlH8ACJLQQFqQf8BcUECdCJnaigCACBRIFGPk0MAAIBDlPwAIhdsIEcgS0H/AXFBAnQiS2ooAgBBgAIgF2siR2xqQQh2Qf+B/AdxIDMgM4+TQwAAgEOU/AAiamwgRSBDQQp0QYD4D3FqIkMgZ2ooAgAgF2wgQyBLaigCACBHbGpBCHZB/4H8B3FBgAIgamtsakEIdSEXIEUgtAEgT0NSuB4/lJIiM/wAIkdBCHRBgAJqQYD+A3FBAnRqIksgtQEgUENSuB4/lJIiUfwAImdBAWpB/wFxQQJ0ImpqKAIAIFEgUY+TQwAAgEOU/AAiQ2wgSyBnQf8BcUECdCJnaigCAEGAAiBDayJLbGpBCHZB/4H8B3EgMyAzj5NDAACAQ5T8ACJkbCBFIEdBCnRBgPgPcWoiRyBqaigCACBDbCBHIGdqKAIAIEtsakEIdkH/gfwHcUGAAiBka2xqQQh1IUMgiwEgRGoqAgAhOyCMASBEaioCACFRQwAAgD8gNyA3lCIzQ6eE8DKUQwAAgD+SlSGfAUMAAIA/IDNDvTeGNpRDAACAP5KVIWlDAAAAACEzAkAgaCgCVCBOQfg/cSBGdCBOQQN0QThxciBNQQN0QcD/A3FyaiBNQQdxai0AACJNQdsASQ0AIE1Bpn9qs0NhCzY8lEMAAIA/liEzCyBMKgIAITwgOkOCAYE3lCFYIDhDggGBN5QhWSCgAUOCAYE3lCGgASChAUOCAYE3lCGhASBRIDuUITggOyC2AZQhjQEgOyBAlCGWASA9Q4XrUb+UQwAAgD+SILIBlCAzQ4/Cdb+UQwAAgD+SlCKVAUM0gLc6lCJ0IJ8BQ83MTD+UIjogF0H/AXFBgH9qspQgaSBDQf8BcUGAf2qylJKUIVEgdCA6IBdBEHZB/wFxQYB/arKUIGkgQ0EQdkH/AXFBgH9qspSSlCE6AkAgN0MAAGFEYA0AIJUBIDdDValltZRD09lJOpKUIpUBIEUgsQEgT0PNzCxAlJIiT/wAIkNBCHRBgAJqQYD+A3FBAnRqIk0gUEPNzCxAlCCtAZNDAACASJIiUPwAIk5BAWpB/wFxQQJ0IkZqKAIAIFAgUI+TQwAAgEOU/AAiF2wgTSBOQf8BcUECdCJOaigCAEGAAiAXayJNbGpBCHZB/4H8B3EgTyBPj5NDAACAQ5T8ACJHbCBFIENBCnRBgPgPcWoiQyBGaigCACAXbCBDIE5qKAIAIE1sakEIdkH/gfwHcUGAAiBHa2xqQQh1IhdB/wFxQYB/arKUIFGSIVEglQEgF0EQdkH/AXFBgH9qspQgOpIhOgsgWCCPAZMgPEM7qri/lEMAAIA/IFEgjQGUIDiSIDoglgGUkoxDpptEPJcilQGTIk9DMzOzPpRDAACAP5KUIpcBII4BlEMAAKDClyJQjiJ+/ABBF3RBgICA/ANqvpQgUCB+kyJQQyQUoT2UQwiZZz6SIFCUQzr3MT+SIFCUQwAAgD+SlCCPAZJDAACAPyAzkyJQlCF+IDMgWJQhmgEgoQEgmQGTIJcBIJ4BlEMAAKDClyJYjiKbAfwAQRd0QYCAgPwDar6UIFggmwGTIlhDJBShPZRDCJlnPpIgWJRDOvcxP5IgWJRDAACAP5KUIJkBkiBQlCGbASAzIKEBlCGhASCgASCYAZMglwEgnQGUQwAAoMKXIliOIpcB/ABBF3RBgICA/ANqvpQgWCCXAZMiWEMkFKE9lEMImWc+kiBYlEM69zE/kiBYlEMAAIA/kpQgmAGSIFCUIZcBIDMgoAGUIaABIE8gT5QiWCBYlCBPQ/YoXD+UlEMK16M8kiFPIDNDzcwMv5RDAACAP5IhkQEgWSB7kyB7kiBQlCFzIDMgWZQhdgJAAkACQCA8Q83MTEBgDQAgM0MAAAA/XQ0BCyA6IFGSIXdDAAAAACF4DAELIDxDAACgvpRDAACAP5IiUCBQlCA9QzMzM7+UQwAAgD+SlCA6IFGSIndDzczMQJQgPEOY3VM/lCCsAZOSIlAgUEMAAIC/kiBQIFBDAAAAAF0bj5MiUEMAAIBAlCJYQwAAgL+SQwAAQEAgWJMgUEMAAAA/XRsiUENmZuY+lEMAAMA/IFAgUJRDAAAAP5STlEPNzAw/kpQheAsgfiCaAZIhWSCbASChAZIhWCCXASCgAZIhUCBPIJEBlCGhASBzIHaSIaABAkAgqwEgsAEgPUMAAAC/lJIgd0Mkl/87lCB0lSKXAZIiT5RDAAAAACAzQwAAAD9dQQFxG0MAAAAAIE9DAAAAAF4bIHiSInRDAAAAAF8NACB0Q5qZWT+WIk9DFK5HPyBQk5QgUJIhUCBPQ83MTD8gWJOUIFiSIVggT0PNzEw/IFmTlCBZkiFZIKABIE8goAGUkyGgAQtDAACAPyChAZMiTyCAASA5lCA0kpQgUJQhUCBPIKQBIDmUIDWSlCBYlCFYIE8gdSA5lCA2kpQgWZQhWSBPIHwgOZRDAAAAAJKUIU8CQCB9QwrXIzxfDQAgWSCXAUMAAMA/lEMzM7O+kkMAAAAAlyKXASCXAZQgnwFDAAAAP5SUQ83MTD4gPEOuR2E+lEMAAIA/kpWSIHRDAACAP5ZDAADAP5SSIH2UIjxDFK5HP5SSIVkgWCA8Q1K4Hj+UkiFYIFAgPEMK16M8lJIhUAsgTyCgAZQhPAJAQwAAgD8gnAEgOJMiT5UidCCUASCWAZMioAGUIDqTIpYBIJYBlCB0IJABII0BkyKNAZQgUZMilgEglgGUkiAzQ28SgzuUID1DmpkZv5RDAACAP5IgciCfASBpkkMAAAC/lEMAAKA/kpRDJ6CJO5KUkiJplSIzQwAAAEFgDQAgT0MAAAAAXw0AIDxDAACAPyCNASCQAZQgoAEglAGUkiBPIJwBlJIgjQEgjQGUIKABIKABlJIgTyBPlCKfAZIioAGRlZMiTyBPlCKNASCNAZQgT0NI4Xo/lJRDWDm0PJIgM0M7qri/lEMAAKDClyIz/AAgMyAzj11rIhdBF3RBgICA/ANqvpQgMyAXspMiM0MkFKE9lEMImWc+kiAzlEM69zE/kiAzlEMAAIA/kpQgnwEgoAGVIjMgM5QgOIxD7FG4PZdDAACAQJSUIGmUlUMAANBBliIzIHyUkiE8IFkgMyB1lJIhWSBYIDMgpAGUkiFYIFAgMyCAAZSSIVALIFggPpMgN0M7qri/lCJpILgBlEMAAKDClyIzIDOOIk+TIjNDJBShPZRDCJlnPpIgM5RDOvcxP5IgM5RDAACAP5IgT/wAQRd0QYCAgPwDar6UIliUID6SITMgUCA/kyBpILkBlEMAAKDClyJPIE+OIlCTIk9DJBShPZRDCJlnPpIgT5RDOvcxP5IgT5RDAACAP5IgUPwAQRd0QYCAgPwDar6UlCA/kiFPIFkgU5MgaSC3AZRDAACgwpciUCBQjiJpkyJQQyQUoT2UQwiZZz6SIFCUQzr3MT+SIFCUQwAAgD+SIGn8AEEXdEGAgID8A2q+lJQgU5IhUCA8IFKTIFKSITxDAAAAACFpAkAgNyB/Xw0AIIYBIEiyIK8BlCJp/AAghQFrQQR0aiIXKgIMIlkgPJMgF0EcaioCACBZkyBpIGmPkyJZlJIgNyB/k0N7CW1AlCCqAZRDAACAP5YiNyA3lEMAAEBAIDcgN5KTlCJplCA8kiE8IBcqAggiNyBQkyAXQRhqKgIAIDeTIFmUkiBplCBQkiFQIBcqAgQiNyAzkyAXQRRqKgIAIDeTIFmUkiBplCAzkiEzIBcqAgAiNyBPkyAXQRBqKgIAIDeTIFmUkiBplCBPkiFPCwJAIF4gSmoqAgAiN0Pb+X4/YA0AIDwgYCBIQQR0aiIXKgIMIlmTIDeUIFmSITwgUCAXKgIIIlmTIDeUIFmSIVAgMyAXKgIEIlmTIDeUIFmSITMgTyAXKgIAIlmTIDeUIFmSIU8LIGAgSEEEdGoiFyBQOAIIIBcgMzgCBCAXIE84AgAgFyA8OAIMIF0gRGogoQEgWJRDAACAPyBpk5QgN5Q4AgAgYyBEakEANgIAIFQgRGoglQEglQGSIjMgOJIgMyA6IECUIFEgQZSTlCA7kkPNzEw9l5U4AgAgSUEBaiJJIGZHDQAMAgsLIG4NACAAKgKoBUPNzEw9Xw0BCyAxQQxqKgIAQwAAAEOUIjMgM4+TITUgACoCnAUiNyAAKgKYBZQhOyA3IAAqApQFlCE8IDcgACoCkAWUITggACgCsAEgMmohSiAAKAK0ASIXIDP8ACJDQf8AcUHgAWxqIUYgFyBDQQFqQf8AcUHgAWxqIUcgACoChAQhPSAAKgLwByE5IAAoAogCIUwgACgCqAIhTiAAKAL0ASFLIAAoAvgDIWggACgCkAIhZyAAKAKMAiFqIAAqArAHITZBACFIIAMhQwNAIENDAAAAACBKIE4qAgAiM/wAIhdBxgAgF0HGAEgbIkRBkARsaiIXKgKcBCI3IBcqAhwgFyoCDCI0kyAElCA0kiI0kyAXKgKsBCA3kyAElJIgMyBEspMiM5QgNJKUIDggFyoCkAQiNyAXKgIQIBcqAgAiNJMgBJQgNJIiNJMgFyoCoAQgN5MgBJSSIDOUIDSSlCJPQ4/CdT6UIDwgFyoClAQiNyAXKgIUIBcqAgQiNJMgBJQgNJIiNJMgFyoCpAQgN5MgBJSSIDOUIDSSlCJQQwrXIz+UkiA7IBcqApgEIjcgFyoCGCAXKgIIIjSTIASUIDSSIjSTIBcqAqgEIDeTIASUkiAzlCA0kpQiUUOPwvU9lJIiM5MgNpQgM5IgRyBIs0OttdY+lCI3/AAiF0EMIBdBDEgbIk1BBHQiRWoiFyoCDCI0IEYgRUEQaiJJaiJEKgIMIEYgRWoiRSoCDCI6kyA3IE2ykyI3lCA6kiI6kyBHIElqIk0qAgwgNJMgN5SSIDWUIDqSIjSUIDSSOAIMIEMgUSAzkyA2lCAzkkMAAAAAlyA0lCAXKgIIIlEgRCoCCCBFKgIIIjqTIDeUIDqSIjqTIE0qAgggUZMgN5SSIDWUIDqSkjgCCCBDIFAgM5MgNpQgM5JDAAAAAJcgNJQgFyoCBCJQIEQqAgQgRSoCBCJRkyA3lCBRkiJRkyBNKgIEIFCTIDeUkiA1lCBRkpI4AgQgQyBPIDOTIDaUIDOSQwAAAACXIDSUIBcqAgAiMyBEKgIAIEUqAgAiNJMgN5QgNJIiNJMgTSoCACAzkyA3lJIgNZQgNJKSOAIAIE5BBGohTiBDQRBqIUMgSEEBaiJIQSBHDQALIAMgAykD+AM3A4gEIAMgAykD8AM3A4AEIG8NACBqIFVqIUMgZyBVaiFFIGggVWohTSBMIDBBBHRqIRcgSyBVaiFIIDAhTgNAAkAgQyoCACIEQ28SgztdDQAgRSoCAEMXt1E6lyI3ITMCQCA3QwAAgD9fDQBDAACAvyA3lUMAAABAkiEzCwJAIEIgM0MAAABAkiA5lPwAIkRMDQAgNyBNKgIAID2TIjQgNJIgSyBEQQJ0aioCAJWSIjdDAAAAQJIgOZT8AEF/IDdDZmZmv14bIkYgTkwNACBGIEJODQAgFyAXKgIMIEwgRiBEIEsgRkECdGoqAgAgSCoCAF4bQQR0aiJEKgIMIASUkjgCDCAXIBcqAgggRCoCCCAElJI4AgggFyAXKgIEIEQqAgQgBJSSOAIEIBcgFyoCACBEKgIAIASUkjgCAAwBCyAXIAMgM0MAAAA/lJFDAAD4QZQiM/wAIkRBHyBEQR9IGyJGQQR0aiJEQRxqKgIAIEQqAgwiN5MgMyBGspMiM5QgN5IgBJQgFyoCDJI4AgwgFyBEQRhqKgIAIEQqAggiN5MgM5QgN5IgBJQgFyoCCJI4AgggFyBEQRRqKgIAIEQqAgQiN5MgM5QgN5IgBJQgFyoCBJI4AgQgFyBEQRBqKgIAIEQqAgAiN5MgM5QgN5IgBJQgFyoCAJI4AgALIENBBGohQyBFQQRqIUUgTUEEaiFNIBdBEGohFyBIQQRqIUggQiBOQQFqIk5HDQALCyAAIEAgQSAwIC8gQiAAKAK4AiJNIAEgFWoiSCAUbEECdGogLWoiTiABEIGAgIAAAkAgKCAvTA0AICggL0GMAWoiFyAoIBdIGyFEIE4gL0ECdCIXaigCACFFIE0gGSAXamohFyAvIUMDQCAXIEU2AgAgF0EEaiEXIENBAWoiQyBESA0ACwsCQCAwIBZMDQAgTiBVaigCACFEIE0gGCAWIDBB9H5qIhcgFiAXShsiQ0ECdGpqIRcDQCAXIEQ2AgAgF0EEaiEXIENBAWoiQyAwSA0ACwsgACgC4AMgLmogQjYCACABQQNxDQAgHyBIQQJ1IkcgGmwiF0EEdGohTiAcIBdBAnRqIUgCQCAwIBZrQQNqIkZBfHEiFyAWaiAvSg0AICcgRkECdEFwcWohRANAIAsgCSAWIBdqIkOylCIE/AAgCmsiRUEDdGoiTUEIaioCACBNKgIAIjOTIAQgBI+TIjeUIDOSIQRDAACAPyANIEVBBHRqIkVBHGoqAgAgRSoCDCIzkyA3lCAzkiI3kyE0QwAAAAAhMwJAIEMgQk4iQw0AQwAAgD8gRCoCAJUhMwsgSCAXQXxxaiAzIDeUIASSIDMgBCAzIDSUXhs4AgBDKGtuTiEzAkAgQw0AIEQqAgAhMwsgTiAXQQJ1QQR0aiJDQQA2AgwgQyA0IASVQwDIr0cgBENfcIkwXhs4AgggQyA3OAIEIEMgMzgCACBEQRBqIUQgFiAXQQRqIhdqIC9MDQALCyAvIBZrQQJ1IkQgRkECdSJNSA0AAkAgTUEkIE1BJEobIhdBXGoiRiBNTg0AIE4gTUEEdGohQiBIIE1BAnRqIUUCQCBNQSQgTUEkSBtBAXFFDQAgSCBGQQJ0aiBFKgIAOAIAIEIpAwAhvQEgTiBGQQR0aiJDIEIqAgw4AgwgQyBCKgIIOAIIIEMgvQE3AwAgF0FdaiFGCyBNQQFGDQAgHyAeIEdsIEZBBHRqaiEXIBwgGyBHbCBGQQJ0amohQyBNIEZrIU0DQCBDIEUqAgA4AgAgQikDACG9ASAXIEIqAgw4AgwgFyBCKgIIOAIIIBcgvQE3AwAgQ0EEaiBFKgIAOAIAIEIpAwAhvQEgF0EcaiBCKgIMOAIAIBdBGGogQioCCDgCACAXQRBqIL0BNwMAIBdBIGohFyBDQQhqIUMgTUF+aiJNDQALCyAiIERMDQAgIiBEQSRqIhcgIiAXSBshRSAdIBsgR2wgREECdCJNamohQiAgIB4gR2wgREEEdCJDamohFyBOIENqIUMgSCBNaiFNA0AgQiBNKgIAOAIAIEMpAwAhvQEgFyBDKgIMOAIMIBcgQyoCCDgCCCAXIL0BNwMAIEJBBGohQiAXQRBqIRcgREEBaiJEIEVIDQALCyAYICFqIRggGSAhaiEZIAFBAWoiASACRw0ACwsgA0GQBGokgICAgAALuCAWAX8FfQp/AX0EfwF9AX8BfQJ/An0BfwN9AX8CfQF/AX0DfwV9AX8ZfQF/AX0jgICAgAAiCBogACoChAQhCSAAKgLEBSEKIAAqAogEIQsgACoCwAUhDCAAKgKABCENIAAoAswCIQ4gACgCjAEhDyAAKAKgASEQIAAoApwCIREgACgClAIhEiAAKAKIAiETIAAoApgCIRQgACgC1AEhFSAAKAL0ASEWIAAoAsgCIRcgACgC5AEgB0EEdGpBDGoqAgBDAACAQ5QhGCAIIAAoAtACIhlBBHRBH2pBcHFrIhoaAkACQCAAKAJ8IggNAEEAIRsgGUEASA0BIBlBAWoiHEEDcSEIAkAgGUEDSQ0AIBxBfHEhHEEAIRsgGiEZA0AgGUIANwMIIBlCADcDACAZQThqQgA3AwAgGUEwakIANwMAIBlBKGpCADcDACAZQSBqQgA3AwAgGUEYakIANwMAIBlBEGpCADcDACAZQcAAaiEZIBwgG0EEaiIbRw0ACyAIRQ0CCyAaIBtBBHRqIRkDQCAZQgA3AwggGUIANwMAIBlBEGohGSAIQX9qIggNAAwCCwsCQAJAIBggACgCnAGykyIdQwAAgL9gDQAgHUMAAIBDkiEdDAELIB1DAAB/Q18NACAdQwAAgMOSIR0LIAMgF20gDmsiG0EAIBtBAEobIh4gGSAEIBdtIA5rQQJqIhsgGSAbSBsiGUoNAEMAAAAAIB1DAAAAv5IiHSAAKAKsAbJDrkeBv5KWIB1DAAAAAF0bIh8gH4+TIR0gCCAAKALoAyIbIB/8AGxBBHRqIiAgG0EEdGohISAXQShssiEiIA6yISMgGUEBaiEkIBogHkEEdGohGUMAAIA/IAAqAvAHlSElIBuyQ65Hgb+SISZDAAAAvyAAKAKoAbKTIScDQCAZICBDAAAAACAnIB6zICOSICKUICWUkiIfICaWIB9DAAAAAF0bIh/8AEEEdCIcQRBqIihqIggqAgwiKSAhIBxqIhsqAgwgICAcaiIcKgIMIiqTIB2UICqSIiqTICEgKGoiKCoCDCApkyAdlJIgHyAfj5MiH5QgKpI4AgwgGSAIKgIIIikgGyoCCCAcKgIIIiqTIB2UICqSIiqTICgqAgggKZMgHZSSIB+UICqSOAIIIBkgCCoCBCIpIBsqAgQgHCoCBCIqkyAdlCAqkiIqkyAoKgIEICmTIB2UkiAflCAqkjgCBCAZIAgqAgAiKSAbKgIAIBwqAgAiKpMgHZQgKpIiKpMgKCoCACApkyAdlJIgH5QgKpI4AgAgGUEQaiEZICQgHkEBaiIeRw0ACwtBACErAkAgB0EDcQ0AIAAoAoABISsLAkAgAyAESg0AIAdBA3RBOHFBwICCgABqISBDAACAPyAXspUhLCAY/ABB/wFxQaABbCEtIAAoAoQBIS4gF0F/aiEvQwAAgD8gACoC8AeVITAgC0MAAMBHkiAKkiExIA1DAADAR5IgDJIhMkF3ISRDAAAAACEzQwAAAAAhNCADIRkDQCAEIC8gGSAXbSIIIBdsIh5qIiFIIQcgGiAIIA5rIjVBBHQiCEEQaiIoaiIbKgIMIBogCGoiHCoCDCIfkyIpICwgGSAea7KUIg2UISogGyoCCCAcKgIIIgyTIgsgDZQhNiAbKgIEIBwqAgQiN5MiOCANlCE5IBsqAgAgHCoCACI6kyI7IA2UITwgDSASIChqIhwqAgwgEiAIaiIbKgIMIgqTIj2UIAqSIR0gDSAcKgIIIBsqAggiIpMiPpQgIpIhIiANIBwqAgQgGyoCBCIjkyI/lCAjkiEjIA0gHCoCACAbKgIAIiWTIkCUICWSISUgDSARIChqIigqAgwgESAIaiIIKgIMIkGTIkKUIUMgDSAoKgIIIAgqAggiJpMiRJQgJpIhJiANICgqAgQgCCoCBCInkyJFlCAnkiEnIA0gKCoCACAIKgIAIhiTIkaUIBiSIRgCQCArRQ0AIBmyQwAAIEKUIDCU/AAiCEGfASAIQZ8BSBsgLWohKCAdIQogGCFHICchSCAmIUkCQCAZIAVODQAgEyAZQQR0aiIIKgIIIUkgCCoCBCFIIAgqAgAhR0MAAAAAIQoLICsgKEEEdGoiCCAIKgIMIAqSOAIMIAggCCoCCCAiQ1yPgr+SIEkgHZSSQwAAAACXQwAA4ECWkjgCCCAIIAgqAgQgI0Ncj4K/kiBIIB2UkkMAAAAAl0MAAOBAlpI4AgQgCCAIKgIAICVDXI+Cv5IgRyAdlJJDAAAAAJdDAADgQJaSOAIAIC4gKEECdGoiCCAIKgIAQwAAgD+SOAIAIBsqAgwhCgsgBCAhIAcbIQggKSAslCFHIAsgLJQhSCA4ICyUIUkgOyAslCE7ID4gLJQhPiA/ICyUIT8gQCAslCFAIEIgLJQhQiBEICyUIUQgRSAslCFFIEYgLJQhRiAqIB+SIQsgNiAMkiEfIDkgN5IhKSA8IDqSISogQyBBkiEMAkACQCAKQ2Q7fz9fDQAgHCoCDENkO38/Xw0AIBkgCEoNASAIQQFqISggBiAZQQJ0aiEbIBMgGUEEdGohCEMAAAAAIR0DQAJAAkAgGSAFSA0AIBggJZIhCiAnICOSIQ0gJiAikiE2DAELIAgqAgghNiAIKgIEIQ0gCCoCACEKCyAbIA0gKZJDDQCAOZdDCtd/QZa8QQ91QQF0IBBqQYC0fGovAQAgICAZQQdxai0AACIcakGA/gNxIAogKpJDDQCAOZdDCtd/QZa8QQ91QQF0IBBqQYC0fGovAQAgHGpBCHZyIDYgH5JDDQCAOZdDCtd/QZa8QQ91QQF0IBBqQYC0fGovAQAgHGpBCHRBgID8B3FyNgIAICogO5IhKiAlIECSISUgGCBGkiEYIBtBBGohGyAIQRBqIQggKSBJkiEpICMgP5IhIyAnIEWSIScgHyBIkiEfICIgPpIhIiAmIESSISYgCyBHkiELIB1DAAAAAJIhHSAMIEKSIQwgKCAZQQFqIhlHDQALICghGQwBCyAZIAhKDQAgPSAslCE8IBQgNUEDdGoiG0EMaioCACAbQQRqKgIAIjaTIjcgLJQhQSAbQQhqKgIAIBsqAgAiCpMiOCAslCFDIAhBAWohISAVIBlBAnQiCGohHiAGIAhqIRsgFiAIaiEoIBMgGUEEdGohCCA4IA2UIAqSIQogNyANlCA2kiE4A0ACQAJAAkACQCAZIAVODQAgCCoCCCENIAgqAgQhNiAIKgIAITdDAACAPyAdkyI5Q6abRDtfDQMgCkNfcIkwXkUNAyAKIDmVIj1D+FMFQZQgKCoCAJRD8Kf6wJIiOkMAAAAAXQ0DIDpDAACAP5YiOkMAAAAAXg0BDAMLQwAAgD8gHZMiOUOmm0Q7Xw0BIApDX3CJMF5FDQEgCiA5lSE9QwAAgD8hOiAYITcgJyE2ICYhDQsCQAJAIDhDCtejPF4NAEMAAIA/IB2TIUogOiE5DAELAkACQCAZQQFxDQAgGSAkQQFqRw0AIDQhPQwBC0MAAAAAITNDAACAPyA9lSJKQwCQ4kZgDQAgPSA0kyFLIEpDAABcQpQhTCAeKgIAIEqUIAmSIjNDL92kPZQgMSACIEqUk0MSg8A9lJIhNCAzQx+F6z2UIDIgSiABlJJDEoPAPZSSIU1DAAAAACEzAkBDAAAAACBKQ1NPbjmUQ1pFF7+SIk5DAACAP5YgTkMAAAAAXRsiTkMAAIA/YA0AQwAAgD8gTpMgSpQgDyA0/ABBCHQiHEGAAmpBgP4DcWoiJCBN/AAiB0H/AXEiNWosAAAiT7IgTSBNj5MiMyAPIBxBgP4DcWoiHCAHQQFqQf8BcSIHaiwAACAcIDVqLAAAIhxrspQgHLKSIlCTIDMgJCAHaiwAACBPa7KUkiA0IDSPk5QgUJKUIEpDAICJRJKVITMLIEwgS5QhSwJAAkAgTkMAAAAAXw0AIE4gSkNlzwu4lEMAAIA/kpQgDyA0Q3E9ij6UQwAAiEGSIjT8AEEIdCIcQYACakGA/gNxaiIkIE1DcT2KPpRDAAD4QZIiTfwAIgdB/wFxIjVqLAAAIk+yIE0gTY+TIk0gDyAcQYD+A3FqIhwgB0EBakH/AXEiB2osAAAgHCA1aiwAACIca7KUIByykiJOkyBNICQgB2osAAAgT2uylJIgNCA0j5OUIE6SlCAzkiEzDAELIEpDAIC7RGANACBKQzMzsz6UIEpDPsMuupRDAACAP5KUIA8gNENmZkZAlEMAAEBAkiI0/ABBCHQiHEGAAmpBgP4DcWoiJCBNQ2ZmRkCUQwAA4ECSIk38ACIHQf8BcSI1aiwAACJPsiBNIE2PkyJNIA8gHEGA/gNxaiIcIAdBAWpB/wFxIgdqLAAAIBwgNWosAAAiHGuylCAcspIiTpMgTSAkIAdqLAAAIE9rspSSIDQgNI+TlCBOkpQgSkMAAJZDkpUgM5IhMwsgM0MAAAAAIEpD4C2QOpRDRIvsvpIiSkMAAIA/lkMkl/87lCBKQwAAAABdG5QgSyBLlEMAAIA/kpUhMwsgMyA4lCJKQ4/CdT6UQwAAgD+SIDqUQwAAgD9DAACAPyAdIDlDAABAwJQgHZQgSpSSIkpDAACAP5aTIEpDAAAAAF0bIkqUIDmVITkgGSEkID0hNAtDAACAPyBKIDqUkyI6IA2UIDkgIpSSIQ0gOiA2lCA5ICOUkiE2IDogN5QgOSAllJIhNwwBCyAmIB2UICKSIQ0gJyAdlCAjkiE2IBggHZQgJZIhNwsgGyA2ICmSQw0AgDmXQwrXf0GWvEEPdUEBdCAQakGAtHxqLwEAICAgGUEHcWotAAAiHGpBgP4DcSA3ICqSQw0AgDmXQwrXf0GWvEEPdUEBdCAQakGAtHxqLwEAIBxqQQh2ciANIB+SQw0AgDmXQwrXf0GWvEEPdUEBdCAQakGAtHxqLwEAIBxqQQh0QYCA/AdxcjYCACAqIDuSISogJSBAkiElIBggRpIhGCAeQQRqIR4gG0EEaiEbIChBBGohKCAIQRBqIQggOCBBkiE4IAogQ5IhCiApIEmSISkgIyA/kiEjICcgRZIhJyAfIEiSIR8gIiA+kiEiICYgRJIhJiALIEeSIQsgHSA8kiEdIAwgQpIhDCAhIBlBAWoiGUcNAAsgISEZCyAZIARMDQALCwJAIAAoAvABIhtBAUgNACAAKAKkAiEIIAAoAqACIRkDQAJAIBkoAgAiECADSA0AIBAgBE4NAAJAIBBBAWoiHCAFTg0AIBYgHEECdGoqAgAgFiAQQQJ0aioCAEMUroc/lF0NAQsgBiAQIBwgCCoCACIdQwAAAD9dIigbQQJ0akGAAkMAAAAAQwAAAD9DAAAAvyAoGyAdkkMAAIBDlCIdQwAAgEOWIB1DAAAAAF0b/AAiKGsiHiAGIBxBAnRqKAIAIhxB/4H8B3FsIAYgEEECdGooAgAiEEH/gfwHcSAobGpBCHZB/4H8B3EgHiAcQYD+A3FsIBBBgP4DcSAobGpBCHZBgP4DcXI2AgALIBlBBGohGSAIQQRqIQggG0F/aiIbDQALCwvxERcKfQ1/An0BfwF9AX8BfQF/AX0DfwF9BH8BfQF/B30BfwF9AX8BfQN/BH0Bfw99AkAgASACTg0AIAAqApwFIgMgACoCmAWUIQQgAyAAKgKUBZQhBSADIAAqApAFlCEGIAAqAuwIIQcgACoC3AghCCAAKgLYCCEJIAAqAtQIIQogACoC0AghCyAAKgLMCCEMIAAoAtACIQ0gACgCyAIhDiAAKAL0AiEPIAAoAvACIRAgACgCsAIhESAAKAK0AiESIAAoAqwCIRMgACgCrAMhFCAAKAKwAyEVIAAoAvwCIRYgACgC+AIhFyAAKALUASEYIAAoAuwCIRkgACgCvAOyIRogACgCxAOyIRsgACgCwAMiHLJDrkeBv5IhHSAAKALIAyIeskOuR4G/kiEfIAAoAswDIiAgHGqyQwAAAD+UISEgACgCsAEiIiAAKgKECPwAIiNBxgAgI0HGAEgbQZAEbGohJCAgsiElIAAoAswCISYDQAJAIBAgAUECdCIjaigCACInIA8gI2oiKCgCAEoNACAZIAFBBHRqIilBCGoqAgAiAyAD/AAiI0EfICNBH0gbIiOykyIqICQgI0EEdCIraiIjKgIcICMqAgwiA5OUIAOSQwAAAACUISwgKiAjKgIYICMqAggiA5OUIAOSIASUIS0gKiAjKgIUICMqAgQiA5OUIAOSIAWUIS4gKiAjKgIQICMqAgAiA5OUIAOSIAaUIS8gKUEEaioCACIDIAyUICkqAgAiMCAKlJIhMSAwIAyUIAMgCpSTITIgIiAraiEzIClBDGoqAgAhNCABIA1sICZrITUDQCAYICcgDmxBAnRqKgIAITYgEiA1ICdqIjdBBHQiOGoiKSAsIDMgFyAnQQJ0IitqKgIAIgP8ACIjQcYAICNBxgBIGyI5QZAEbGoiIyoCnAQiMCAjKgIcICMqAgwiOpMgKpQgOpIiOpMgIyoCrAQgMJMgKpSSIAMgObKTIgOUIDqSQwAAAACUIjqTIBYgK2oqAgAiMJQgOpIgLyAjKgKQBCI6ICMqAhAgIyoCACI7kyAqlCA7kiI7kyAjKgKgBCA6kyAqlJIgA5QgO5IgBpQiOpMgMJQgOpIiOkOPwnU+lCAuICMqApQEIjsgIyoCFCAjKgIEIjyTICqUIDySIjyTICMqAqQEIDuTICqUkiADlCA8kiAFlCI7kyAwlCA7kiI7QwrXIz+UkiAtICMqApgEIjwgIyoCGCAjKgIIIj2TICqUID2SIj2TICMqAqgEIDyTICqUkiADlCA9kiAElCIDkyAwlCADkiI8Q4/C9T2UkiIDkyAAKgKwByIwlCADkjgCDCApIDAgPCADk5QgA5JDAAAAAJc4AgggKSAwIDsgA5OUIAOSQwAAAACXOAIEICkgMCA6IAOTlCADkkMAAAAAlzgCAAJAAkAgFEUNAEMAAAAAITpDAACAPyE8QQIhKSA2IQNDAAAAACE7A0ACQAJAIANDAACAP18NAEMAAIC/IAOVQwAAAECSIQMMAQsgA0MAAIC/YA0AQwAAgL8gA5VDAAAAwJIhAwtDAAAAACADQwAAAECSIAiUIBuTIgMgH5YgA0MAAAAAXRshMAJAAkAgOyA0kiAJlCAakyIDQwAAAABgDQAgAyAlkiEDDAELIAMgJV0NACADICWTIQMLQwAAAAAgHSADICFeGyADIAMgHV5BAXEbIAMgHCAgSCIrGyID/AAiI0EBaiI5IB5sIj4gPkEAIDkgIEgbICsbISsgAyAjspMhOyAeICNsITkgMCAwj5MhAyAw/AAhIwJAIClFDQACQAJAIBUgK0ECdGogI0ECdCIjaiIrKgIAi0MAAIA/IAOTIjCUIBUgOUECdGogI2oiI0EEaioCAIsgA5QgIyoCAIsgMJSSIjCTICtBBGoqAgCLIAOUkiA7lCAwkiI6IDGUIjAgOiAylEMAAIA/kkPNzEw9lyIDlSI7i0MAAAA/YA0AIDsgO5RDTKaqvpRDAACAP5IgO5QhOwwBC0PbD8k/IAMgMIsiPJYgAyA8l0MI5TwekpUiPSA9lCI7Q0cKQLyUQwKrVz2SIDuUQ1t07r2SIDuUQ0IwRj6SIDuUQ6BNqr6SIDuUQ4L+fz+SID2UIjuTIDsgPCADXhsiO4wgOyAwQwAAAABdGyE7CyA6IAuUIDaSIAMgA5QgMCAwlJKRIjyVIQMgKUF/aiEpDAELCyAVIDkgI2oiKUEBaiI5QQJ0aioCACEwIBUgKUECdGoqAgAhPSAVICsgI2oiK0EBaiI+QQJ0aioCACE2IBUgK0ECdGoqAgAhPyAUIClBBHRqIiMqAgAhQCAUIDlBBHRqIikqAgAhQSAUICtBBHRqIisqAgAhQiAUID5BBHRqIjkqAgAhQyAjKgIEIUQgKSoCBCFFICsqAgQhRiA5KgIEIUcgIyoCCCFIICkqAgghSSArKgIIIUogOSoCCCFLIBMgOGoiPiArKgIMIkwgKSoCDCAjKgIMIk2TIAOUIE2SIk2TIDkqAgwgTJMgA5SSIDuUIE2SIkxDAACAP5Q4AgwgPiBKIEggSSBIkyADlJIiSJMgSyBKkyADlJIgO5QgSJIgB5Q4AgggPiBGIEQgRSBEkyADlJIiRJMgRyBGkyADlJIgO5QgRJIgB5Q4AgQgPiBCIEAgQSBAkyADlJIiQJMgQyBCkyADlJIgO5QgQJIgB5Q4AgAgESA3QQN0aiIjQQRqQwAAgD8gA5MiQEMAAAAAID9DAAAAAF4bIANDAAAAACAwQwAAAABeGyBAQwAAAAAgPUMAAAAAXhuSIkCTIANDAAAAACA2QwAAAABeG5IgO5QgQJIiAyADlCA9iyIDIDCLIjCXID+LIjsgNosiPZeXIjYgAyAwliA7ID2WlpNDAACgQJQgNkNfcIkwkpUiAyADlEMAAIA/kpU4AgAgIyA6IDyUQwAAgD8gTJOUOAIADAELIBMgOGoiI0KAgICAgICAwD83AwggI0IANwMAIBEgN0EDdGpCADcCAAsgJyAoKAIASCEjICdBAWohJyAjDQALCyABQQFqIgEgAkcNAAsLC4gJARd/IAAoAoACIQQgACgC/AEhBSAAKAK4AiEGIAAoAuADIQcgACgC7AEhCCAAKALoASEJIAAoAvwDIQogACgC1AIhCwJAIAAoAtgCIgxBAUgNACAMQQNxIQ0gDCABbEECdCEOQQAhDwJAIAxBBEkNACAGIA5qIRAgDEH8////B3EhEUEAIQBBACEPA0AgBSAAaiISIBAgAGoiEygCADYCACASQQRqIBNBBGooAgA2AgAgEkEIaiATQQhqKAIANgIAIBJBDGogE0EMaigCADYCACAAQRBqIQAgESAPQQRqIg9HDQALIA1FDQELIAYgDiAPQQJ0IhJqaiEAIAUgEmohEgNAIBIgACgCADYCACAAQQRqIQAgEkEEaiESIA1Bf2oiDQ0ACwsCQCABIAJODQAgDCABbEECdCISIAtBAnQiAGsgBmpBBGohFCAMQQJ0IRUgDEEDcSEWQQAgAGshF0EEIABrIRhBACAMQfz///8HcWshGSAGIBJqIRIDQCAEIRogASAKayEAIAFBAWohAQJAAkAgCCAAQQJ0IgBqKAIAIhMgByAAaigCAEEDaiINIBMgDUgbIhAgCSAAaigCACIPSg0AAkAgDEEBSA0AQQAhAAJAIAxBBEkNAEEAIQRBACEAA0AgBSAAaiITIBIgAGoiDSgCADYCACATQQRqIA1BBGooAgA2AgAgE0EIaiANQQhqKAIANgIAIBNBDGogDUEMaigCADYCACAAQRBqIQAgGSAEQXxqIgRHDQALIBZFDQFBACAEayEACyAAQQJ0IQAgFiETA0AgBSAAaiASIABqKAIANgIAIABBBGohACATQX9qIhMNAAsLIBohBAwBCyAQIAtrIRECQCAMQQFIDQBBACEAAkAgDEEESQ0AQQAhAEEAIQQDQCAaIABqIhMgEiAAaiINKAIANgIAIBNBBGogDUEEaigCADYCACATQQhqIA1BCGooAgA2AgAgE0EMaiANQQxqKAIANgIAIABBEGohACAZIARBfGoiBEcNAAsgFkUNAUEAIARrIQALIABBAnQhACAWIRMDQCAaIABqIBIgAGooAgA2AgAgAEEEaiEAIBNBf2oiEw0ACwsCQCAPIAtrQQFqIBFODQAgGiAXaiETIAUgGGohDSAPQQJ0IQAgFCAMQQAgASACSBtBAnRqIQQgD0F/cyAQaiEGIBQhDwNAIA8gAGogEyAAaiIQQQRqKAIAIhFBCHZB/wFxIg5BAnQgEC0AASAQQQlqLQAAaiANIABqLQABaiAEIABqLQABamsgA2xBBnUiEEFuIBBBbkobIhBBEiAQQRJIGyIQIA5qIg5BACAOQQBKGyIOQf8BIA5B/wFIG0EIdCAQIBFB/wFxaiIOQQAgDkEAShsiDkH/ASAOQf8BSBtyIBAgEUEQdkH/AXFqIhBBACAQQQBKGyIQQf8BIBBB/wFIG0EQdHI2AgAgBEEEaiEEIA9BBGohDyATQQRqIRMgDUEEaiENIAZBf2oiBg0ACwsgBSEEIBohBQsgFCAVaiEUIBIgFWohEiABIAJHDQALCwu6AQEHfwJAIAEgAk4NACAAKALYAkEHakEDdSIEQQFIDQAgACgC7AMhBSAEQfj///8HcSEGIARBB3EhByAEQQhJIQgDQCABQQN1IARsIQlBACEAAkACQCAIDQAgBSAJaiEKQQAhAANAIAogAGpCADcAACAGIABBCGoiAEcNAAsgB0UNAQsgBSAAIAlqaiEAIAchCgNAIABBADoAACAAQQFqIQAgCkF/aiIKDQALCyABQQhqIgEgAkgNAAsLC/YsEAR9AX8JfQF/AX0CfwF9A38BfQF/BX0EfwR9BH8gfQN/AkAgAkEBSA0AIAAqAvAHIgUgBZIgACgC1AKyIgaTIQcgACgC2AKyQ65HAcCSIQggACgC6AIiCbIiCkNcj4K/kiELIAAqAvQHIgwgACoC/AciDZQgACoCgAiTIQ5DAAAAPyAAKgKUCCIPIA+UIAAqApAIIhAgEJSSIAAqApgIIhEgEZSSkUMK1yM8kpUhEiAAKAK8AiETIAAqAsAIIRQgACgCiAMhFSAAKAKAAyEWIAAqAqQHIhdDCtejPF8gAUEBSCIYciEZIANBAnQhGkMAAIA/IAWVIRsgACgC5AIiHLJD16MAwJIhHSAAKgKgBUMAAOA/lCEeIAAqAsQIQwAAAL+UQwAAAD+SIR8gACoCyAhDAAAAP5RDAAAAv5IhICAJQQNqQQJ1skOuR4G/kiEhIAAoAuACISIgACgChAMiIyEkQQAhJQNAAkAgGA0AIAAqArAIICAgJUEDdLOTIiaUIAAqArwIIBSUkiEnIAAqAqwIICaUIAAqArgIIBSUkiEoIAAqAqgIICaUIAAqArQIIBSUkiEpQQAhKiAlQQBHISsgIyAlIANsQQJ0IglqISwgFiAJaiEtA0BD2w9JQCAAKgKcCCIuIB8gKkEDdLOSIiaUICmSIi+LIjAgACoCpAgiMSAmlCAnkiIyiyIzIDAgM18iCRsgMyAwIAkbQwjlPB6SlSIzIDOUIjBDRwpAvJRDAqtXPZIgMJRDW3TuvZIgMJRDQjBGPpIgMJRDoE2qvpIgMJRDgv5/P5IgM5QiMEPbD8k/IDCTIAkbIjCTvEEAIDJDAAAAAF4bIDC8QQAgMkMAAAAAXxtyIC+8QYCAgIB4cXO+IA2TIjBD2w/JwJK8QQAgMEPbD0lAXhsgMLxBACAwQ9sPSUBfG3IiCb4iMEPbD8lAkrxBACAwQ9sPScBdGyAJQQAgMEPbD0nAYBtyviE0Q9sPSUAgLiAmQwAAwEGSIjWUICmSIjaLIjMgMSA1lCAnkiIwiyI3IDMgN18iCRsgNyAzIAkbQwjlPB6SlSI3IDeUIjNDRwpAvJRDAqtXPZIgM5RDW3TuvZIgM5RDQjBGPpIgM5RDoE2qvpIgM5RDgv5/P5IgN5QiM0PbD8k/IDOTIAkbIjOTvEEAIDBDAAAAAF4bIDO8QQAgMEMAAAAAXxtyIDa8QYCAgIB4cXO+IA2TIjND2w/JwJK8QQAgM0PbD0lAXhsgM7xBACAzQ9sPSUBfG3IiCb4iM0PbD8lAkrxBACAzQ9sPScBdGyAJQQAgM0PbD0nAYBtyviE4Q9sPSUAgLiAmQwAAgEGSIjmUICmSIjqLIjcgMSA5lCAnkiIziyI7IDcgO18iCRsgOyA3IAkbQwjlPB6SlSI7IDuUIjdDRwpAvJRDAqtXPZIgN5RDW3TuvZIgN5RDQjBGPpIgN5RDoE2qvpIgN5RDgv5/P5IgO5QiN0PbD8k/IDeTIAkbIjeTvEEAIDNDAAAAAF4bIDe8QQAgM0MAAAAAXxtyIDq8QYCAgIB4cXO+IA2TIjdD2w/JwJK8QQAgN0PbD0lAXhsgN7xBACA3Q9sPSUBfG3IiCb4iN0PbD8lAkrxBACA3Q9sPScBdGyAJQQAgN0PbD0nAYBtyviE8Q9sPSUAgLiAmQwAAAEGSIj2UICmSIjuLIi4gMSA9lCAnkiI3iyIxIC4gMV8iCRsgMSAuIAkbQwjlPB6SlSIxIDGUIi5DRwpAvJRDAqtXPZIgLpRDW3TuvZIgLpRDQjBGPpIgLpRDoE2qvpIgLpRDgv5/P5IgMZQiLkPbD8k/IC6TIAkbIi6TvEEAIDdDAAAAAF4bIC68QQAgN0MAAAAAXxtyIDu8QYCAgIB4cXO+IA2TIi5D2w/JwJK8QQAgLkPbD0lAXhsgLrxBACAuQ9sPSUBfG3IiCb4iLkPbD8lAkrxBACAuQ9sPScBdGyAJQQAgLkPbD0nAYBtyviE+QwAAgD8gLyAvlENfcIkwkiAyIDKUkpGVIjEgACoCoAgiLiAmlCAokpQhP0MAAIA/IDYgNpRDX3CJMJIgMCAwlJKRlSImIC4gNZQgKJKUIUBDAACAPyA6IDqUQ19wiTCSIDMgM5SSkZUiNSAuIDmUICiSlCFBQwAAgD8gOyA7lENfcIkwkiA3IDeUkpGVIjkgLiA9lCAokpQhQgJAAkAgBA0AID8hJiBCITIgQSEwIEAhMwwBCyAxIDKUIjIgEJQhPSAxIC+UIi4gEZQhMSAyIBGUITIgLiAQlCFDIDkgN5QiNyAQlCFEIDkgO5QiLiARlCE7IDcgEZQhOSAuIBCUIUUgNSAzlCIzIBCUIUYgNSA6lCI3IBGUITogMyARlCEzIDcgEJQhNSAmIDCUIjAgEJQhRyAmIDaUIiYgEZQhSCAwIBGUITAgJiAQlCEmAkACQCAlDQBDAAAAACE3QwAAAAAhLkMAAAAAIS9DAAAAACE2DAELIBUgKkECdGoiCSoCDCE2IAkqAgghLyAJKgIEIS4gCSoCACE3CyAxID2TIUkgQyAykiFKIDsgRJMhSyBFIDmSIUwgOiBGkyFGIDUgM5IhTSBIIEeTIUcgJiAwkiFIICshCQJAA0BD2w9JQCA3IEmUIjuLIjJBzZmz6gNBACA3IEqUQwAAgD+SIiZDzcxMPV0bICa8QQAgJkPNzEw9YBtyviImiyIwIDIgMF8iThsgMCAyIE4bQwjlPB6SlSIwIDCUIjJDRwpAvJRDAqtXPZIgMpRDW3TuvZIgMpRDQjBGPpIgMpRDoE2qvpIgMpRDgv5/P5IgMJQiMkPbD8k/IDKTIE4bIjKTvEEAICZDAAAAAF0bIDK8QQAgJkMAAAAAYBtyIDu8QYCAgIB4cXO+IDSSIUND2w9JQCAuIEuUIjGLIjBBzZmz6gNBACAuIEyUQwAAgD+SIjJDzcxMPV0bIDK8QQAgMkPNzEw9YBtyviIyiyIzIDAgM18iThsgMyAwIE4bQwjlPB6SlSIzIDOUIjBDRwpAvJRDAqtXPZIgMJRDW3TuvZIgMJRDQjBGPpIgMJRDoE2qvpIgMJRDgv5/P5IgM5QiMEPbD8k/IDCTIE4bIjCTvEEAIDJDAAAAAF0bIDC8QQAgMkMAAAAAYBtyIDG8QYCAgIB4cXO+ID6SIURD2w9JQCAvIEaUIjWLIjNBzZmz6gNBACAvIE2UQwAAgD+SIjBDzcxMPV0bIDC8QQAgMEPNzEw9YBtyviIwiyI6IDMgOl8iThsgOiAzIE4bQwjlPB6SlSI6IDqUIjNDRwpAvJRDAqtXPZIgM5RDW3TuvZIgM5RDQjBGPpIgM5RDoE2qvpIgM5RDgv5/P5IgOpQiM0PbD8k/IDOTIE4bIjOTvEEAIDBDAAAAAF0bIDO8QQAgMEMAAAAAYBtyIDW8QYCAgIB4cXO+IDySIUVD2w9JQCA2IEeUIjmLIjpBzZmz6gNBACA2IEiUQwAAgD+SIjNDzcxMPV0bIDO8QQAgM0PNzEw9YBtyviIziyI9IDogPV8iThsgPSA6IE4bQwjlPB6SlSI9ID2UIjpDRwpAvJRDAqtXPZIgOpRDW3TuvZIgOpRDQjBGPpIgOpRDoE2qvpIgOpRDgv5/P5IgPZQiOkPbD8k/IDqTIE4bIjqTvEEAIDNDAAAAAF0bIDq8QQAgM0MAAAAAYBtyIDm8QYCAgIB4cXO+IDiSIT0gNyAPlCA/kiAmICaUIDsgO5SSkZUhJiAuIA+UIEKSIDIgMpQgMSAxlJKRlSEyIC8gD5QgQZIgMCAwlCA1IDWUkpGVITAgNiAPlCBAkiAzIDOUIDkgOZSSkZUhMyAJQQJGDQEgQyAMlCAOkiE6IEQgDJQgDpIhOyBFIAyUIA6SITEgPSAMlCAOkiE1AkAgIkUNACA6QwAAAIAgCiA6QwAAAABgG5IiOiAKk7xBACA6IApgGyA6vEEAIDogCl0bcr4hOiA7QwAAAIAgCiA7QwAAAABgG5IiOyAKk7xBACA7IApgGyA7vEEAIDsgCl0bcr4hOyAxQwAAAIAgCiAxQwAAAABgG5IiMSAKk7xBACAxIApgGyAxvEEAIDEgCl0bcr4hMSA1QwAAAIAgCiA1QwAAAABgG5IiNSAKk7xBACA1IApgGyA1vEEAIDUgCl0bcr4hNQsgEyAcICFDAAAAACA6QwAAgD6UIjogOkMAAAAAXRsiOiA6ICFeGyI6/ABsQQJ0aiAdQwAAAAAgBUMAAADAQwAAgD8gJrwiTkEAICaLIjlDAACAP14bQYCAgPwDQQAgOUMAAIA/XxtyvpUiOZO8QQAgJkMAAIC/XRsgTkEAICZDAACAv2AbckEAICZDAACAP18bQwAAAEAgOZO8QQAgJkMAAIA/XhtyvpQgB5JDAACAPpQiJiAmQwAAAABdGyImICYgHV4bIib8AEECdGoiTyAcQQJ0Ik5qIlAqAgBDAACAPyAmICaPkyImkyI5lCBPKgIEICaUIE8qAgAgOZSSIjmTIFAqAgQgJpSSIDogOo+TlCA5kiASliImIDeTQzMzMz+UIDeSICYgCRshNyATIBwgIUMAAAAAIDtDAACAPpQiJiAmQwAAAABdGyImICYgIV4bIib8AGxBAnRqIB1DAAAAACAFQwAAAMBDAACAPyAyvCJPQQAgMosiOkMAAIA/XhtBgICA/ANBACA6QwAAgD9fG3K+lSI6k7xBACAyQwAAgL9dGyBPQQAgMkMAAIC/YBtyQQAgMkMAAIA/XxtDAAAAQCA6k7xBACAyQwAAgD9eG3K+lCAHkkMAAIA+lCIyIDJDAAAAAF0bIjIgMiAdXhsiMvwAQQJ0aiJPIE5qIlAqAgBDAACAPyAyIDKPkyIykyI6lCBPKgIEIDKUIE8qAgAgOpSSIjqTIFAqAgQgMpSSICYgJo+TlCA6kiASliImIC6TQzMzMz+UIC6SICYgCRshLiATIBwgIUMAAAAAIDVDAACAPpQiJiAmQwAAAABdGyImICYgIV4bIib8AGxBAnRqIB1DAAAAACAFQwAAAMBDAACAPyAzvCJPQQAgM4siMkMAAIA/XhtBgICA/ANBACAyQwAAgD9fG3K+lSIyk7xBACAzQwAAgL9dGyBPQQAgM0MAAIC/YBtyQQAgM0MAAIA/XxtDAAAAQCAyk7xBACAzQwAAgD9eG3K+lCAHkkMAAIA+lCIyIDJDAAAAAF0bIjIgMiAdXhsiMvwAQQJ0aiJPIE5qIlAqAgBDAACAPyAyIDKPkyIykyIzlCBPKgIEIDKUIE8qAgAgM5SSIjOTIFAqAgQgMpSSICYgJo+TlCAzkiImIDaTQzMzMz+UIDaSICYgCRshNiATIBwgIUMAAAAAIDFDAACAPpQiJiAmQwAAAABdGyImICYgIV4bIib8AGxBAnRqIB1DAAAAACAFQwAAAMBDAACAPyAwvCJPQQAgMIsiMkMAAIA/XhtBgICA/ANBACAyQwAAgD9fG3K+lSIyk7xBACAwQwAAgL9dGyBPQQAgMEMAAIC/YBtyQQAgMEMAAIA/XxtDAAAAQCAyk7xBACAwQwAAgD9eG3K+lCAHkkMAAIA+lCIyIDJDAAAAAF0bIjIgMiAdXhsiMvwAQQJ0aiJPIE5qIk4qAgBDAACAPyAyIDKPkyIykyIwlCBPKgIEIDKUIE8qAgAgMJSSIjCTIE4qAgQgMpSSICYgJo+TlCAwkiASliImIC+TQzMzMz+UIC+SICYgCRshLyAJQQFqIQkMAAsLIBUgKkECdGoiCSAvOAIIIAkgLjgCBCAJIDc4AgAgCSA2OAIMIEND2w/JwJK8QQAgQ0PbD0lAXhsgQ7xBACBDQ9sPSUBfG3IiCb4iN0PbD8lAkrxBACA3Q9sPScBdGyAJQQAgN0PbD0nAYBtyviE0IERD2w/JwJK8QQAgREPbD0lAXhsgRLxBACBEQ9sPSUBfG3IiCb4iN0PbD8lAkrxBACA3Q9sPScBdGyAJQQAgN0PbD0nAYBtyviE+IEVD2w/JwJK8QQAgRUPbD0lAXhsgRbxBACBFQ9sPSUBfG3IiCb4iN0PbD8lAkrxBACA3Q9sPScBdGyAJQQAgN0PbD0nAYBtyviE8ID1D2w/JwJK8QQAgPUPbD0lAXhsgPbxBACA9Q9sPSUBfG3IiCb4iN0PbD8lAkrxBACA3Q9sPScBdGyAJQQAgN0PbD0nAYBtyviE4CyA0IAyUIA6SITcgPiAMlCAOkiEuIDwgDJQgDpIhLyA4IAyUIA6SITYCQCAiDQBDAAAAACA3IDdDAAAAAF0bIjcgCyA3IAtdGyE3QwAAAAAgLiAuQwAAAABdGyIuIAsgLiALXRshLkMAAAAAIC8gL0MAAAAAXRsiLyALIC8gC10bIS9DAAAAACA2IDZDAAAAAF0bIjYgCyA2IAtdGyE2CyAtICpBAnQiTmoiCSA3OAIAIAkgLjgCBCAJIC84AgggCSA2OAIMICwgTmoiCSAIQwAAAAAgBUMAAADAQwAAgD8gJrwiTkEAICaLIjdDAACAP14bQYCAgPwDQQAgN0MAAIA/XxtyvpUiN5O8QQAgJkMAAIC/XRsgTkEAICZDAACAv2AbckEAICZDAACAP18bQwAAAEAgN5O8QQAgJkMAAIA/XhtyvpQgB5IiJiAmQwAAAABdGyImICYgCF4bOAIAIAkgCEMAAAAAIAVDAAAAwEMAAIA/IDK8Ik5BACAyiyImQwAAgD9eG0GAgID8A0EAICZDAACAP18bcr6VIiaTvEEAIDJDAACAv10bIE5BACAyQwAAgL9gG3JBACAyQwAAgD9fG0MAAABAICaTvEEAIDJDAACAP14bcr6UIAeSIiYgJkMAAAAAXRsiJiAmIAheGzgCBCAJIAhDAAAAACAFQwAAAMBDAACAPyAwvCJOQQAgMIsiJkMAAIA/XhtBgICA/ANBACAmQwAAgD9fG3K+lSImk7xBACAwQwAAgL9dGyBOQQAgMEMAAIC/YBtyQQAgMEMAAIA/XxtDAAAAQCAmk7xBACAwQwAAgD9eG3K+lCAHkiImICZDAAAAAF0bIiYgJiAIXhs4AgggCSAIQwAAAAAgBUMAAADAQwAAgD8gM7wiTkEAIDOLIiZDAACAP14bQYCAgPwDQQAgJkMAAIA/XxtyvpUiJpO8QQAgM0MAAIC/XRsgTkEAIDNDAACAv2AbckEAIDNDAACAP18bQwAAAEAgJpO8QQAgM0MAAIA/XhtyvpQgB5IiJiAmQwAAAABdGyImICYgCF4bOAIMICpBBGoiKiABSA0ACyAZDQAgJbNDDAKrPpQgHpIhN0EAIU4gJCEJA0ACQCAJKgIAIjIgBpIgG5RD9ij8v5IiJkMpXA++Xw0AICZD7FG4PWANACAJQwAAAAAgNyBOs0MbL10+lJIiMCAwj5MiMEMAAIBAlCIzQwAAgL+SQwAAQEAgM5MgMEMAAAA/XRsiMCAXlEMAAMA/IDAgMJRDAAAAP5STlCAmICaUQ6R7F8SUQwAAoMKXIib8ACAmICaPXWsiT0EXdEGAgID8A2q+lCAmIE+ykyImQyQUoT2UQwiZZz6SICaUQzr3MT+SICaUQwAAgD+SlCAykiImIAiWICZDAAAAAF0bOAIACyAJQQRqIQkgASBOQQFqIk5HDQALCyAkIBpqISQgJUEBaiIlIAJHDQALCwuHBAEXfwJAIAFBAUgNACACQQFIDQAgAkF/aiEEIAFBf2ohBSACQfj///8HcSEGIAJBB3EhB0EAIQggAkEISSEJIAAoAuwDIgohCwNAAkACQCAIIgBBASAAQQFKG0F/aiIMIAUgAEEBaiIIIAUgCEgbIg1KDQAgCiAAIAJsaiEOIAMgAiAMbGohD0EAIRADQEEBIRECQCAQQQEgEEEBShsiAEF/aiISIBBBAWoiEyAEIBMgBEgbIhRKDQAgFCAAa0EBaiEVIBRBAnMgAGtBA3EhFkEBIREgFUEDSSEXIA8hGCAMIRkDQAJAAkAgFg0AIBIhAAwBCyAWIRUgEiEAA0AgACIaQQFqIQAgESAYIBpqLQAAcSERIBVBf2oiFQ0ACwsCQCAXDQADQCARIBggAGoiFS0AAHEgFUEBai0AAHEgFUECai0AAHEgFUEDai0AAHEhESAAQQNqIRUgAEEEaiEAIBUgFEgNAAsLIBggAmohGCAZIA1IIQAgGUEBaiEZIAANAAsLIA4gEGogEToAACATIRAgEyACRw0ADAILC0EAIQACQCAJDQBBACEAA0AgCyAAakKBgoSIkKDAgAE3AAAgBiAAQQhqIgBHDQALIAdFDQELIAsgAGohACAHIREDQCAAQQE6AAAgAEEBaiEAIBFBf2oiEQ0ACwsgCyACaiELIAggAUcNAAsLC+8CARR/AkAgAkEBSA0AIAFBBEgNACABQQJ0IQUgAUEHdCEGIARBBHQhByADIARBAnRqIQggAyAEQQN0aiEJIAMgBEEMbGohCkEAIQsgAiEMA0ACQCACIAtMDQAgDEEBIAxBAUobIgRBICAEQSBIGyENQQQhDiAAIQ8gCCEQIAMhESAJIRIgCiETA0AgDyEEIA0hFCAQIRUgESEWIBIhFyATIRgDQCAWIAQoAgA2AgAgFSAEQQRqKAIANgIAIBcgBEEIaigCADYCACAYIARBDGooAgA2AgAgBCAFaiEEIBVBBGohFSAWQQRqIRYgF0EEaiEXIBhBBGohGCAUQX9qIhQNAAsgD0EQaiEPIBAgB2ohECARIAdqIREgEiAHaiESIBMgB2ohEyAOQQRqIg4gAUwNAAsLIAAgBmohACAIQYABaiEIIANBgAFqIQMgCUGAAWohCSAKQYABaiEKIAxBYGohDCALQSBqIgsgAkgNAAsLC80DAwl/AX4CfwJAIARBAUgNACAGQQFIDQAgAUECdCEHIANBAnQhCEEAIQkDQEEAIQpBACELA0BBACEMAkAgBSAKQQJ0aiIDKAIEIg0gAygCACIOayIPQQRIDQAgACALQQJ0aiEDIAIgDkECdGohAUEAIQwDQCADKQIAIRAgASADKQIINwIIIAEgEDcCACADQRBqIQMgAUEQaiEBIAwiEUEEaiEMIBFBCGogD0wNAAsLAkAgDCAPTg0AIAwhEgJAIA9BA3EiEUUNACAAIAtBAnQgDEECdCIBamohAyACIAEgDkECdGpqIQEgDCARaiESA0AgASADKAIANgIAIANBBGohAyABQQRqIQEgEUF/aiIRDQALCyAMIA1rIA5qQXxLDQAgAiAOQQJ0IBJBAnQiAWpqIQMgACALQQJ0IAFqaiEBA0AgAyABKAIANgIAIANBBGogAUEEaigCADYCACADQQhqIAFBCGooAgA2AgAgA0EMaiABQQxqKAIANgIAIANBEGohAyABQRBqIQEgEkEEaiISIA9IDQALCyAPQQdqQXhxIAtqIQsgCkECaiIKIAZIDQALIAAgB2ohACACIAhqIQIgCUEBaiIJIARHDQALCwv5AQELfwJAIANBAUgNACADQQNxIQRBACEFAkAgA0EESQ0AIAJBAnQiBiABQQJ0IgdqIQggAUEDdCIJIAZqIQogAUEMbCILIAZqIQwgAUEEdCENIANB/P///wdxIQ5BACEFIAAhAwNAIAMgBmogAygCADYCACADIAhqIAMgB2ooAgA2AgAgAyAKaiADIAlqKAIANgIAIAMgDGogAyALaigCADYCACADIA1qIQMgDiAFQQRqIgVHDQALIARFDQELIAFBAnQhBiACQQJ0IQcgACAFIAFsQQJ0aiEDA0AgAyAHaiADKAIANgIAIAMgBmohAyAEQX9qIgQNAAsLC64WEgd/BH0DfwV9BX8BfQF/AX0BfwF9An8DfQF/AX0CfwN9E38VfQJAIAJBAkgNACABQQJIDQAgAkF/aiEHIAAoAowDIQggACgC6AMhCSAAKAK4AiEKIAAoAoQDIQsgACgCgAMhDCABQX9qIQ0CQCAAKALgAiIBRQ0AIAAoAugCIgKyIg5DAAAAP5QhDyAAKgLkCCEQIAAqAuAIIRFBAEEOIAAoAtgCIhJBcGogAUEASBsiE7IgEkF+arKW/AAgE0EASBsiFLIhFSASskOuRwHAkiEWIAJBAXSyIRcgDiAOkiEYIAGyIRkgCUECdCEaIAogAkECdCIBaiEKQQAhG0EAIAFrIRMgFEECdUECdCEcA0AgBSAbQQN0Ih1BCGoiASAFIAFIGyIeQQxqsiEfIBsgA2whICAdQXRqsiEhQQAhIgNAIAwgIiAgaiISIANqQQJ0IgFqKgIAISMgDCABQQRqIiRqIRQCQCAMIBJBAnQiEkEEaiIlaioCACImIAwgEmoqAgAiJ5MgD14NAAJAICcgJpMgD19FDQAgJiAOkiEmDAELICYgGJIhJgsgFCoCACEoAkAgIyAnkyAPXg0AAkAgJyAjkyAPX0UNACAjIA6SISMMAQsgIyAYkiEjCyAiQQN0IilBCGohFCAnIA6SISoCQCAoICeTIA9eDQACQCAnICiTIA9fRQ0AICggDpIhKAwBCyAoIBiSISgLIAQgFEghKyALIBJqIRIgCyABaiEBIAsgJWohJSALICRqISQCQCAqICaWICMgKJaWQwAAAABgDQAgKCAOkiEoICMgDpIhIyAmIA6SISYgKiAOkiEqCyAEIBQgKxshLCASKgIAIScgASoCACEtICUqAgAhLiAkKgIAIS8CQAJAAkAgESApQXRqsl8NACARICxBDGqyYA0AIBAgIV8NACAQIB9dDQELIAUgHUwNASAIIClBAnRqITAgL0MAAIBHlPwAIC5DAACAR5T8ACIxa0EDdSEyIChDAACAR5T8ACAmQwAAgEeU/AAiM2tBA3UhNCAtQwAAgEeU/AAgJ0MAAIBHlPwAIjVrQQN1ITYgI0MAAIBHlPwAICpDAACAR5T8ACI3a0EDdSE4IB0hOQNAAkAgBCApTA0AIDkgHWsiASAybCAxaiABIDZsIDVqIhRrQQN1ITogASA0bCAzaiABIDhsIDdqIiRrQQN1ITsgMCA5IARsQQJ0aiElICkhPANAIAIgJEEQdSIBaiESIAogAUECdGohAQNAIAEgE2ohASASIAJrIhIgAk4NAAsgJSABIBogFEEQdSI9bGoiPkEEaigCACI/QQh2Qf8BcUEQIBRBDHZBD3EiEmsgJEEMdkEPcSIrbCJAbCA+KAIAIj5BCHZB/wFxQYACIBJBBHQgQGprIkFsaiABIAkgPUECdEEEamxqIgEoAgAiPUEIdkH/AXEgEkEQICtrbCJCbGogAUEEaigCACIBQQh2Qf8BcSASICtsIhJsakGA/gNxID9B/4H8B3EgQGwgPkH/gfwHcSBBbGogPUH/gfwHcSBCbGogAUH/gfwHcSASbGpBCHZB/4H8B3FyQYCAgHhyNgIAIBQgOmohFCAkIDtqISQgJUEEaiElIDxBAWoiPCAsSA0ACwsgOUEBaiI5IB5IDQAMAgsLAkAgACgC1AKyIkMgFZIgACoC8AciRJVDAAAAwJKLIiNDAACAP18NAEMAAIA/QwAAAEAgI5NDbxIDOpeVISMLIAUgHUwNACAEIClMDQAgACoC9AchRSAjIAAoArwCIBxqKgIAQ703hjWSlUMAAIBAlyJGIAAqApQIIBmUk0MAAEBAlyFHIAAqAsgIQwAAAD+UQwAAAL+SIUggACoCxAhDAAAAv5RDAAAAP5IhSSAAKgK8CCAAKgLACCIjlCFKIAAqArgIICOUIUsgACoCtAggI5QhTCAAKgKACCFNIAAqApgIIU4gACoCkAghTyAAKgKwCCFQIAAqAqQIIVEgACoCrAghUiAAKgKgCCFTIAAqAqgIIVQgACoCnAghVSAdIUEDQCAIIEEgBGxBAnRqIT8gSiBQIEggQbOTIiOUkiEvIEsgUiAjlJIhViBMIFQgI5SSIVcgKSEkA0ACQCBGIFEgSSAks5IiI5QgL5IgRyBTICOUIFaSIBmUQ28SgzqXlSInlCBOkiIoICiUQ28SgzqSICcgVSAjlCBXkpQgT5IiJyAnlJKRlSImQwAAgD9fDQBDAACAvyAmlUMAAABAkiEmCyAKQ9sPSUBD2w/JPyAoiyIqICeLIi2WICogLZdDCOU8HpKVIi4gLpQiI0NHCkC8lEMCq1c9kiAjlENbdO69kiAjlENCMEY+kiAjlEOgTaq+kiAjlEOC/n8/kiAulCIjkyAjIC0gKl4bIiOTICMgKEMAAAAAXhsiI4wgIyAnQwAAAABdGyBFlCBNkyAXkiIo/AAiFEECdGohASACIRIDQCABIBNqIQEgFCASIAJrIhJqIAJODQALID8gJEECdGogASAaQwAAAAAgJiAZlEMAAABAkiBElCBDkyIjIBaWICNDAAAAAF0bIiP8ACIrbGoiQEEEaigCACI8QQh2Qf8BcUEQICMgI4+TQwAAgEGU/AAiEmsgKCAUspNDAACAQZT8ACIUbCIlbCBAKAIAIkBBCHZB/wFxQYACIBJBBHQgJWprIj1saiABIAkgK0ECdEEEamxqIgEoAgAiK0EIdkH/AXFBECAUayASbCI+bGogAUEEaigCACIBQQh2Qf8BcSASIBRsIhJsakGA/gNxIDxB/4H8B3EgJWwgQEH/gfwHcSA9bGogK0H/gfwHcSA+bGogAUH/gfwHcSASbGpBCHZB/4H8B3FyQYCAgHhyNgIAICRBAWoiJCAsSA0ACyBBQQFqIkEgHkgNAAsLICJBAWoiIiANRw0ACyAbQQFqIhsgB0cNAAwCCwtBACE4A0ACQCAFIDhBA3QiO0wNACAFIDtBCGoiAiAFIAJIGyE1IDggA2whN0EAITYDQAJAIAQgNkEDdCI6TA0AIAQgOkEIaiICIAQgAkgbISwgCyA2IDdqIgEgA2pBAnQiAmoqAgBDAACAR5T8ACALIAFBAnQiAWoqAgBDAACAR5T8ACI5a0EDdSEpIAwgAmoqAgBDAACAR5T8ACAMIAFqKgIAQwAAgEeU/AAiHmtBA3UhHSALIAJBBGoiAmoqAgBDAACAR5T8ACALIAFBBGoiAWoqAgBDAACAR5T8ACIwa0EDdSExIAwgAmoqAgBDAACAR5T8ACAMIAFqKgIAQwAAgEeU/AAiMmtBA3UhMyAIIDZBBXRqITQgOyEaA0AgGiA7ayIBIDFsIDBqIAEgKWwgOWoiAmtBA3UhQSABIDNsIDJqIAEgHWwgHmoiAWtBA3UhQiA0IBogBGxBAnRqIRMgOiErA0AgEyAKIAJBEHUgCWxBAnRqIAFBEHVBAnRqIhQoAgQiQEEIdkH/AXFBECACQQx2QQ9xIhJrIAFBDHZBD3EiJGwiJWwgFCgCACI8QQh2Qf8BcUGAAiASQQR0ICVqayI9bGogFCAJQQJ0aiIUKAIAIj5BCHZB/wFxIBJBECAka2wiP2xqIBQoAgQiFEEIdkH/AXEgEiAkbCISbGpBgP4DcSBAQf+B/AdxICVsIDxB/4H8B3EgPWxqID5B/4H8B3EgP2xqIBRB/4H8B3EgEmxqQQh2Qf+B/AdxckGAgIB4cjYCACACIEFqIQIgASBCaiEBIBNBBGohEyArQQFqIisgLEgNAAsgGkEBaiIaIDVIDQALCyA2QQFqIjYgDUcNAAsLIDhBAWoiOCAHRw0ACwsL1wYBDX8CQCAFQQFIDQAgBkEQaiIIIAFBAnRqIglBfGohCiAEQQJ0IQsgAkF/aiEMQQAhDQNAAkACQCAHRQ0AQQFBfyANQQFxGyANQQF2Ig5qIQJBAiEPDAELIA1BA24iAkEBdCANIAJBA2xrIhBBAkZyIg5BAUF/IBAbaiECQQRBASAQQQFGGyEPCwJAIAFBAUgNACAAIAIgDCACIAxIGyICQQAgAkEAShsgAWxBAnRqIQIgACAOIAwgDiAMSBsgAWxBAnRqIQ5BCCAPayERIAEhEiAIIRADQCAQIAIoAgAiE0EIdkH/gfwHcSAPbCAOKAIAIhRBCHZB/4H8B3EgEWxqQQV0QYD+g3hxIBNB/4H8B3EgD2wgFEH/gfwHcSARbGpBA3ZB/4H8B3FyNgIAIBBBBGohECACQQRqIQIgDkEEaiEOIBJBf2oiEg0ACwsgBiAGQRBqKAIANgIMIAkgCigCADYCAAJAIARBAUgNAAJAIAdFDQBBACECIAMhDgNAIA4gCCACQQF0QXxxaiIQQQRBfCACQQFxG2ooAgAiD0EBdEH+g/gPcSAQKAIAIhBB/4H8B3FBBmxqQQN2Qf+B/AdxIBBBCHZB/wFxQQZsIA9BB3ZB/gNxakEFdEGA/gNxckGAgIB4cjYCACAOQQRqIQ4gBCACQQFqIgJHDQAMAgsLQQAhAiADIQ4DQCAIIAJBA24iD0EDdGohEAJAAkACQAJAIAIgD0F9bGoOAgEAAgsgECgCBCIPQQJ0QfyH8B9xIBAoAgAiEEECdEH8h/AfcWpBA3ZB/4H8B3EgD0EGdkH8h/AfcSAQQQZ2QfyH8B9xakEFdEGA/oN4cXIhEAwCCyAQKAIAIg9BCHZB/4H8B3FBB2wgEEF8aigCACIQQQh2Qf+B/AdxakEFdEGA/oN4cSAPQf+B/AdxQQdsIBBB/4H8B3FqQQN2Qf+B/AdxciEQDAELIBAoAgQiD0EIdkH/gfwHcUEHbCAQKAIIIhBBCHZB/4H8B3FqQQV0QYD+g3hxIA9B/4H8B3FBB2wgEEH/gfwHcWpBA3ZB/4H8B3FyIRALIA4gEEGAgIB4cjYCACAOQQRqIQ4gBCACQQFqIgJHDQALCyADIAtqIQMgDUEBaiINIAVHDQALCwvSIAkTfwF9AX8BfQJ/AX0Cfxh9Cn8gAUECdCIEQQRqIQUgACgCuAMhBiAAKAK0AyEHIAAoArADIQggACgCrAMhASAAKALcAyEJIAAoAsgDIQoCQAJAIAAoAsADIgsgACgCzAMiDE4iDQ0AIAUgC04NAQsgBEECciEOAkAgCyAMSA0AIAVBACALIAUgC0gbayEFIA5BACALIA4gC0gbayEOCyACQQJ0Ig8gA0ECdCIQSg0AIA9BBGoiAyAKTg0AIAUgCmwhESAKIARsIRIgBEEDciAKbCETIARBAnIgCmwhFCAEQQFyIApsIRUDQCAAIAQgDxCNgICAACAAIAUgDxCNgICAACAAIAQgAyIWEI2AgIAAIAAgBSAWEI2AgIAAAkACQCABIA8gEmoiA0EEdGoiDCoCDCIXIAEgDyARaiICQQR0aiIYKgIMIhmXIAEgA0EEaiIaQQR0aiIbKgIMIhwgASACQQRqIh1BBHRqIh4qAgwiH5eXIBcgGZYgHCAflpYiIJNDKVyPPV4NACAMKgIEIiEgGCoCBCIilyAbKgIEIiMgHioCBCIkl5ciJSAhICKWICMgJJaWkyAlQwrXoz2UQ4/CdTySXg0AIB4qAgghJiAeKgIAIScgGyoCCCEoIBsqAgAhKSAYKgIIISogGCoCACErIAwqAgghJSAMKgIAISwCQAJAICBD9ih8P14NACAIIANBAnRqKgIAIiAgCCACQQJ0aioCACItliAIIBpBAnRqKgIAIi4gCCAdQQJ0aioCACIvlpYgICAtlyAuIC+Xl0PsUTg/lF4NAQwCCyAHIANBAnRqKgIAIAcgAkECdGoqAgCXIAcgGkECdGoqAgAgByAdQQJ0aioCAJeXQ83MDL9gDQELIAggA0ECdCIDaiIMKgIAIAggAkECdGoqAgCXISAgCCAdQQJ0aioCACEtIAggGkECdGoqAgAhLgJAIAYgA2ooAgAgCUYNACAMICA4AgAgByADakGAgID8ezYCAAsgLiAtlyEtICsgLJMhMCAiICGTITEgKiAlkyEyIBkgF5MhMwJAIAYgDyAVaiICQQJ0IgNqKAIAIAlGDQAgASACQQR0aiICIDBDAACAPpQgLJI4AgAgAiAxQwAAgD6UICGSOAIEIAIgMkMAAIA+lCAlkjgCCCACIDNDAACAPpQgF5I4AgwgCCADaiAgOAIAIAcgA2pBgICA/Hs2AgALIC0gIJMhLSAnICuTIScgKSAskyEpICQgIpMhLiAjICGTIS8gJiAqkyE0ICggJZMhNSAfIBmTIR8gHCAXkyEcAkAgBiAPIBRqIgJBAnQiA2ooAgAgCUYNACABIAJBBHRqIgIgMEMAAAA/lCAskjgCACACIDFDAAAAP5QgIZI4AgQgAiAyQwAAAD+UICWSOAIIIAIgM0MAAAA/lCAXkjgCDCAIIANqICA4AgAgByADakGAgID8ezYCAAsgLUMAAIA+lCE2ICdDAACAPpQhIyApQwAAgD6UISQgLkMAAIA+lCEmIC9DAACAPpQhJyA0QwAAgD6UISggNUMAAIA+lCEpIB9DAACAPpQhLiAcQwAAgD6UIS8CQCAGIA8gE2oiAkECdCIDaigCACAJRg0AIAEgAkEEdGoiAiAwQwAAQD+UICySOAIAIAIgMUMAAEA/lCAhkjgCBCACIDJDAABAP5QgJZI4AgggAiAzQwAAQD+UIBeSOAIMIAggA2ogIDgCACAHIANqQYCAgPx7NgIACyAsICSSIRwgKyAjkiEsICEgJ5IhHyAiICaSISIgJSApkiEhICogKJIhJSAXIC+SIRcgGSAukiEqIDYgIJIhGQJAIAYgD0EBaiIDIBJqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIgwgITgCCCAMIB84AgQgDCAcOAIAIAwgFzgCDCAIIAJqIBk4AgAgByACakGAgID8ezYCAAsgLCAckyErICIgH5MhMCAlICGTITEgKiAXkyEyAkAgBiADIBVqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIgwgK0MAAIA+lCAckjgCACAMIDBDAACAPpQgH5I4AgQgDCAxQwAAgD6UICGSOAIIIAwgMkMAAIA+lCAXkjgCDCAIIAJqIBk4AgAgByACakGAgID8ezYCAAsCQCAGIAMgFGoiDEECdCICaigCACAJRg0AIAEgDEEEdGoiDCArQwAAAD+UIBySOAIAIAwgMEMAAAA/lCAfkjgCBCAMIDFDAAAAP5QgIZI4AgggDCAyQwAAAD+UIBeSOAIMIAggAmogGTgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyATaiICQQJ0IgNqKAIAIAlGDQAgASACQQR0aiICICtDAABAP5QgHJI4AgAgAiAwQwAAQD+UIB+SOAIEIAIgMUMAAEA/lCAhkjgCCCACIDJDAABAP5QgF5I4AgwgCCADaiAZOAIAIAcgA2pBgICA/Hs2AgALIBwgJJIhGSAsICOSISwgHyAnkiEcICIgJpIhIiAhICmSIR8gJSAokiEhIBcgL5IhFyAqIC6SISUgLUMAAAA/lCAgkiEqAkAgBiAPQQJqIgMgEmoiDEECdCICaigCACAJRg0AIAEgDEEEdGoiDCAfOAIIIAwgHDgCBCAMIBk4AgAgDCAXOAIMIAggAmogKjgCACAHIAJqQYCAgPx7NgIACyAsIBmTISsgIiAckyEwICEgH5MhMSAlIBeTITICQCAGIAMgFWoiDEECdCICaigCACAJRg0AIAEgDEEEdGoiDCArQwAAgD6UIBmSOAIAIAwgMEMAAIA+lCAckjgCBCAMIDFDAACAPpQgH5I4AgggDCAyQwAAgD6UIBeSOAIMIAggAmogKjgCACAHIAJqQYCAgPx7NgIACwJAIAYgAyAUaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiIMICtDAAAAP5QgGZI4AgAgDCAwQwAAAD+UIBySOAIEIAwgMUMAAAA/lCAfkjgCCCAMIDJDAAAAP5QgF5I4AgwgCCACaiAqOAIAIAcgAmpBgICA/Hs2AgALAkAgBiADIBNqIgJBAnQiA2ooAgAgCUYNACABIAJBBHRqIgIgK0MAAEA/lCAZkjgCACACIDBDAABAP5QgHJI4AgQgAiAxQwAAQD+UIB+SOAIIIAIgMkMAAEA/lCAXkjgCDCAIIANqICo4AgAgByADakGAgID8ezYCAAsgGSAkkiEZICwgI5IhIyAcICeSIRwgIiAmkiEkIB8gKZIhHyAhICiSISwgFyAvkiEXICUgLpIhJSAtQwAAQD+UICCSISECQCAGIA9BA2oiAyASaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiIMIB84AgggDCAcOAIEIAwgGTgCACAMIBc4AgwgCCACaiAhOAIAIAcgAmpBgICA/Hs2AgALICMgGZMhIiAkIByTISAgLCAfkyEjICUgF5MhJAJAIAYgAyAVaiIMQQJ0IgJqKAIAIAlGDQAgASAMQQR0aiIMICJDAACAPpQgGZI4AgAgDCAgQwAAgD6UIBySOAIEIAwgI0MAAIA+lCAfkjgCCCAMICRDAACAPpQgF5I4AgwgCCACaiAhOAIAIAcgAmpBgICA/Hs2AgALAkAgBiADIBRqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIgwgIkMAAAA/lCAZkjgCACAMICBDAAAAP5QgHJI4AgQgDCAjQwAAAD+UIB+SOAIIIAwgJEMAAAA/lCAXkjgCDCAIIAJqICE4AgAgByACakGAgID8ezYCAAsgBiADIBNqIgJBAnQiA2ooAgAgCUYNASABIAJBBHRqIgIgIkMAAEA/lCAZkjgCACACICBDAABAP5QgHJI4AgQgAiAjQwAAQD+UIB+SOAIIIAIgJEMAAEA/lCAXkjgCDCAIIANqICE4AgAgByADakGAgID8ezYCAAwBCyAAIA4gDxCNgICAACAAIAQgD0ECciIDEI2AgIAAIAAgDiADEI2AgIAAIAAgBSADEI2AgIAAIAAgDiAWEI2AgIAAQQEhN0EAIQMDQCAPIAMgBHIiOEECaiIDIAtBACADIAtOG0EAIA0bayAKbGohOSA4IApsIA9qITogOEEBciIdIApsIA9qITtBASEeQQAhAwNAAkACQCABIDogA2oiAkEEdGoiDCoCDCIXIAEgAyA5aiIYQQR0aiIaKgIMIhyXIAEgAkECaiI8QQR0aiIbKgIMIhkgASAYQQJqIj1BBHRqIj4qAgwiH5eXIBcgHJYgGSAflpYiHJNDKVyPPV4NACAMKgIEIh8gGioCBCIilyAbKgIEIiEgPioCBCIgl5ciIyAfICKWICEgIJaWkyAjQwrXoz2UQ4/CdTySXg0AIAwqAgghIiAMKgIAISAgGyoCCCEjIBsqAgAhJAJAAkAgHEP2KHw/Xg0AIAggAkECdGoqAgAiHCAIIBhBAnRqKgIAIiWWIAggPEECdGoqAgAiLCAIID1BAnRqKgIAIiqWliAcICWXICwgKpeXQ+xROD+UXkUNAgwBCyAHIAJBAnRqKgIAIAcgGEECdGoqAgCXIAcgPEECdGoqAgAgByA9QQJ0aioCAJeXQ83MDL9gDQELAkAgBiACQQFyIj9BAnQiQGooAgAgCUYNACABID9BBHRqIj8gJCAgk0MAAAA/lCAgkjgCACA/ICEgH5NDAAAAP5QgH5I4AgQgPyAjICKTQwAAAD+UICKSOAIIID8gGSAXk0MAAAA/lCAXkjgCDCAIIEBqIAggPEECdCI8aioCACAIIAJBAnQiP2oqAgAiF5NDAAAAP5QgF5I4AgAgByBAaiAHID9qKgIAIAcgPGoqAgCXOAIACwJAIAYgOyADaiIDQQJ0IjxqKAIAIAlGDQAgASADQQR0aiJAIBoqAgwgDCoCDCIXk0MAAAA/lCAXkjgCDCBAIBoqAgggDCoCCCIXk0MAAAA/lCAXkjgCCCBAIBoqAgQgDCoCBCIXk0MAAAA/lCAXkjgCBCBAIBoqAgAgDCoCACIXk0MAAAA/lCAXkjgCACAIIDxqIAggGEECdCIYaioCACAIIAJBAnQiQGoqAgAiF5NDAAAAP5QgF5I4AgAgByA8aiAHIEBqKgIAIAcgGGoqAgCXOAIACyAGIANBAWoiGEECdCIDaigCACAJRg0BIAEgGEEEdGoiGCAaKgIMIAwqAgySIBsqAgySID4qAgySQwAAgD6UOAIMIBggGioCCCAMKgIIkiAbKgIIkiA+KgIIkkMAAIA+lDgCCCAYIBoqAgQgDCoCBJIgGyoCBJIgPioCBJJDAACAPpQ4AgQgGCAaKgIAIAwqAgCSIBsqAgCSID4qAgCSQwAAgD6UOAIAIAggA2ogCCACQQJ0aioCACAIID1BAnRqKgIAlzgCACAHIANqQYCAgPx7NgIADAELIAAgOCADIA9yIgNBAXIiAhCNgICAACAAIB0gAxCNgICAACAAIB0gAhCNgICAAAsgHkEBcSECQQIhA0EAIR4gAg0ACyA3QQFxIQJBAiEDQQAhNyACDQALCyAWIBBKDQEgFiEPIBZBBGoiAyAKSA0ACwsL9hUIBH8WfQF/BH0Bfwt9An8BfSOAgICAAEEgayIDJICAgIAAAkAgACgCuAMgACgCyAMgAWwgAmoiBEECdGoiBSgCACAAKALcAyIGRg0AIAUgBjYCACAAIAAoAuQDQQFqNgLkAyAAIAAqAoQEIgcgACgC0AMgAUEEdGoiBSoCACAAKALUAyACQQR0aiICKgIEIgiUIgkgCCACKgIAlCIKIAUqAgQgCIyUIgtDbxIDPSADEI6AgIAAIAAqAugEQwAAgD8gAyoCCCIMkyINQwAAAD+UIg6UIAMqAgQiD0MfhWs/lCIQIAAqAtwEIhGUkkMxuyc+IAAqAsAEIAqUIAAqArwEIAmUkiAAKgLEBCALlJIiEkOamRk/lEMfhYs/kiITkSATlJVDUrgeP5JD+aDnPiASQ6Rwvb+UQxTQxD+SIhKRIBKUlSIUQ65HYT2UkiADKgIAlCISIAAqAvQEIhWUkiEWIAAqAuQEIA6UIBAgACoC2AQiF5SSIBIgACoC8AQiGJSSIRkgACoC4AQgDpQgECAAKgLUBCIalJIgEiAAKgLsBCIblJIhHCADKgIMIQ4CQCANQ28SAztfDQAgBSoCCCIQIBD8ACIBQR8gAUEfSBsiAbKTIRAgACgCsAEhBiAAKgKECPwAIR0CQCAAKgLQBSISQwrXIzxfDQAgDUMAAOBAlCASlCAOIAqUIAeSIAAqAtgFkyISIBKUIAAqAoAEIA4gCZSSIAAqAtQFkyISIBKUkiAAKgKIBCAOIAuUkiAAKgLcBZMiEiASlJJDl7aUNJRDAACAP5KVIhIgFpIhFiASQ4XrUT+UIBmSIRkgEkMAAEA/lCAckiEcCyAAKgKABSAOQ+xROD+UIhKUIA5DCtejPpQgACoChAWUIAIqAgiUIhOSQzuquL+UQwAAoMKXIh4gHo4iH5MiHkMkFKE9lEMImWc+kiAelEM69zE/kiAelEMAAIA/kiAf/ABBF3RBgICA/ANqvpQgFiAAKgKYBSAGIB1BkARsaiABQQR0aiIBKgIYIAEqAggiHpMgEJQgHpKUIAAqApwFIA2UIh6UIh+TlCAfkiEWIAAqAvwEIBKUIBOSQzuquL+UQwAAoMKXIh8gH44iIJMiH0MkFKE9lEMImWc+kiAflEM69zE/kiAflEMAAIA/kiAg/ABBF3RBgICA/ANqvpQgGSAAKgKUBSABKgIUIAEqAgQiH5MgEJQgH5KUIB6UIh+TlCAfkiEZIAAqAvgEIBKUIBOSQzuquL+UQwAAoMKXIhIgEo4iE5MiEkMkFKE9lEMImWc+kiASlEM69zE/kiASlEMAAIA/kiAT/ABBF3RBgICA/ANqvpQgHCAAKgKQBSABKgIQIAEqAgAiEpMgEJQgEpKUIB6UIhCTlCAQkiEcC0MAAAAAISECQCANQ28SgztfDQAgDkMAAAAAXw0AQwAAgD8gDiAIlJUhIQsgIUOsxSc3XSEiAkACQCAMQwrXozxfRQ0AIAwhDgwBC0MAAAAAISMCQAJAIAAqAugIIg5DAAAAAF8NACACKgIMIghDAAAAAF0NACAAKALYAyAI/ABBCXRqIgFBgARqIgIgBSoCDEMAAABDlCIQ/AAiBUEBakH/AHFBAnQiBmoqAgAgAiAFQf8AcUECdCIFaioCACISkyAQIBCPkyIQlCASkiAQIAEgBmoqAgAgASAFaioCACISk5QgEpIiEJMgCCAIj5OUIBCSIA6UIg5DKVyPP5QhJCAOQzMzcz+UISUgDkNmZmY/lCEjDAELQwAAAAAhJUMAAAAAISQLAkAgACoCtAciJkMK1yM8Xw0AIApDCtejPF8NACAJQwAAqEGUQwAAgD8gCkOPwvU9kpUiCJQhJyAAKgK4ByIOQ83MTD6UISggDkOamRk+lCEpIA5DCtejPpRDAACARJIhKiAIQwAAqEGUIAuUISsgACgCjAEhAUEAIQJDAAAAACEfQwAAAAAhIEMAAAAAISwDQCABICsgArMiDkN7FC4+lCItQwAAgD+SIhKUQwAAgESSIghDPQrXPpQiEPwAQQh0IgVBgAJqQYD+A3FqIgYgKiAnIBKUkiISQz0K1z6UICmSIhP8ACIdQf8BcSIuaiwAACIvsiATIBOPkyITIAEgBUGA/gNxaiIFIB1BAWpB/wFxIh1qLAAAIAUgLmosAAAiBWuylCAFspIiHpMgEyAGIB1qLAAAIC9rspSSIBAgEI+TlCAekiIQQ2Dl0D2UIBKSIhMgE4+TIjAgASAQQ4/CdT2UIAhDexSuPpSSIh78AEEIdCIFQYACakGA/gNxaiIGIBP8ACIdQQFqQf8BcSIuaiwAACAGIB1B/wFxIh1qLAAAIgZrspQgBrKSIDAgASAFQYD+A3FqIgUgLmosAAAgBSAdaiwAACIFa7KUIAWykiITkyAeIB6Pk5QgE5JDJJf/O5SLQ2ZmxsCUQwAAgD+SQwAAAACXIhMgE5QgEEPrUTg+lCASQzMzo0CUkiIQIBCPkyISIAEgCEOuR2E+lCAokiII/ABBCHQiBUGAAmpBgP4DcWoiBiAQ/AAiHUEBakH/AXEiLmosAAAgBiAdQf8BcSIdaiwAACIGa7KUIAaykiASIAEgBUGA/gNxaiIFIC5qLAAAIAUgHWosAAAiBWuylCAFspIiEJMgCCAIj5OUIBCSQ7x0kzuUQ83MDD+SQwAAAACXIA5DvXQTvpRDAACAP5KUlCIIIA5DMQisPZRDexSuPpKUICySISwgCEML12M/IC2TlCAgkiEgIAggDiAOlEML16M8lEPNzEw9kpQgH5IhHyACQQFqIgJBBkcNAAsgLCAKQ83MDL+UQwAAgD+SIApDAACgQJRDAACAP5aUICaUIg6UICSSISQgICAOlCAlkiElIB8gDpQgI5IhIwtDAAAAACEOAkAgACoCyAUiCEMK16M8Xw0AIApDj8J1PF8NACAHQwBQEUZgDQBDAAAWRiAHkyAKlSIQQwBAHEhgDQBDAACAPyAKQwAAEEGUQwAAgD+WQ4nSXjuUIBBDF7dRt5RDAAAAQJJDAACAP5aUIAiUIAAoAqgDIgEgACoCiAQgECALlJJDDnTaO5RDAACAR5IiDvwAQQh0IgJBgAJqQYD+A3FqIgUgACoCgAQgECAJlJIgACoCwAUiCCAIkpJDDnTaO5RDAACAR5IiCPwAIgZBAWpB/wFxIh1qLQAAsyAFIAZB/wFxIgZqLQAAsyIQkyAIIAiPkyIIlCAQkiAIIAEgAkGA/gNxaiIBIB1qLQAAsyABIAZqLQAAsyIQk5QgEJIiCJMgDiAOj5OUIAiSlCIOkyIIICSUIA4gFEPNzEw9lEMAAAA/kpQiECAVlJIgDkOamZk+lCISIBGUkiEkIAggJZQgECAYlJIgEiAXlJIhJSAIICOUIBAgG5SSIBIgGpSSISMLICMgDJQgHJIhHEMAAIA/IA6TIAyUIQ4gJSAMlCAZkiEZICQgDJQgFpIhFgtDrMUnNyAhICIbIQgCQCANQ28SAztfDQAgACoCvAciEENvEgM7Xw0AIA1DAAAAAEPNzAw/IAqTIhJDAACAP5YgEkMAAAAAXRuUIA+UIBCUIhAgHJIhHCAQQ83MTD2UIBaSIRYgEEOPwnU+lCAZkiEZCyAAKAKsAyAEQQR0aiIBIA44AgwgASAWOAIIIAEgGTgCBCABIBw4AgAgACgCsAMgBEECdCIBaiAIOAIAIAAoArQDIAFqIAMqAhA4AgALIANBIGokgICAgAALvhcNDH0Gfwh9AX8JfQp/BX0EfwF9AX8FfQJ/AX0gACoCtAUhByAAKgKwBSEIAkACQCADiyIJQ6zFJzdfDQAgCCABkyADlSIKIAcgAZMgA5UiC5dDAHAUR5YhDCAKIAuWQwAAAACXIQ0MAQtDAAAAACENQwBwFEdDAAAAACABIAddQQFxG0MAAAAAIAEgCF4bIQwLQwAAgD8hDkMAABDBIQ8CQAJAIAwgDV9FDQBDAAAAACEQQwAAAAAhEUMAAAAAIRJDAAAAACELDAELQwAAAAAhEEMAAAAAIRFDAAAAACESQwAAAAAhCyANQwAAgECSIgogDGANACAAKAKMASETIAAoApQBIRQgACgCkAMhFSAAKAKcAyEWIAAoAqQDIRcgACgCoAMhGCAAKgK8BSIZQwAAEEKUIRogGUMAAPBClCEbIAAqAvgHQwAAIEKSIRwgACoCxARDAAC+QpQhHSAAKgK8BEMAAL5ClCEeQwAAwEEgByAIk5UiH0MAAL5ClCAAKgLABJQhICAAKAIIISFDZmZmPyAfIAmUIgeVQyhrbk4gB0MXt9E4XhsiIkMAAAJDliEjIAAqAogEIiRDAADAR5IgACoCxAWSISUgACoCgAQiJkMAAMBHkiAAKgLABZIhJ0MAABDBIQ9DAACAPyEOQwAAAAAhKEMAAAAAIRJDAAAAACERQwAAAAAhEEMAAIA/ISlDAACAPyEqQX8hK0GABCEsQYABIS1BACEuQQAhL0EAITADQAJAQQBBAUECIApDAHCURl0iMRsgCkMA4KtFXSIyGyIzICtGDQBBgAQgM3YiLLNDq6oqOJQhKUGAASAzQQFLIjR2Ii2zQ6uqKjiUISogACAzQQJ0aigCkAMhFSAAQZgBQZQBIDQbaigCACEUIDMhKwsgDkMAAEC/lEOamZk/kiAKIAWUQwAAOEKXICKWIguUIjUgCyAuGyE2IBYgJSAKIASUIgeSIjdDq6qqO5T8AEEHdEGA/wBxaiAnIAogApQiOJIiOUOrqqo7lPwAQf8AcWosAAAiM0H/AXEhNAJAAkACQCAzQX9KDQAgNiA0QYB/arNDAABAQ5RDAABwQpKXIAqSIQpBACEuDAELAkAgCiADlCABkiIJIBxgDQAgIUUNACAJIAogCpRDK4moM5SSICEgByAkkkOrqio8lEMA6H9EkiIH/AAiM0EBaiI6QQp0QYDgH3FqIDpBBHRBMHFqIjsgOCAmkkOrqio8lEMA6H9EkiI4/AAiOkEDdEHAH3EiPGogOkEHcUEBdCI9ai8BALMiPiAhIDNBCnRBgOAfcWogM0EEdEEwcWoiMyA6QQFqIjpBA3RBwB9xIj9qIDpBB3FBAXQiOmovAQCzIDMgPGogPWovAQCzIkCTIDggOI+TIjiUIECSIkCTIDsgP2ogOmovAQCzID6TIDiUkiAHIAePk5QgQJJDAACAPZRDAADSw5JdDQILAkACQCAJIAiTIB+UQwAAAL+SIjhDAAAAACA4QwAAAABeG/wAIjNBFkoNACAzIDRMDQELIDYgI5cgCpIhCkEAIS4MAQtDAACAPyApIDmUQwAAAL+SIj4gPo+TIkEgKSA3lEMAAAC/kiJAIECPkyIHIEEgB5QiB5MiQpKTIkMgFSAsQX9qIjQgQPwAIjpxICxsIjsgNCA+/AAiPHEiPWpBGGxqIDNqIj8tAAGzlCBBIAeTIkEgFSA7IDxBAWogNHEiPGpBGGxqIDNqIjstAACzlCBDID8tAACzlJIgQiAVIDpBAWogNHEgLGwiOiA9akEYbGogM2oiPS0AALOUkiAHIBUgOiA8akEYbGogM2oiOi0AALOUkiJDkyBBIDstAAGzlJIgQiA9LQABs5SSIAcgOi0AAbOUkkMAAAAAIDggM7KTIDhDAAAAAF0bIkGUIEOSQ4OAgDuUIkIgGCAzQQFqQQJ0IjpqKgIAIBggM0ECdCI7aioCACIHkyBBlCAHkiJDk0MAAPBAlCEHAkAgCkMAYGpGYA0AIAdDZmbmvl8NACAHQ83MjD9gDQAgEyA3QxPywT2UIAlDHqdoPZSSIgf8AEEIdCI8QYACakGA/gNxaiI9IDlDE/LBPZQgCUNWfa49lJIiRPwAIj9B/wFxIkVqLAAAIkayIEQgRI+TIkQgEyA8QYD+A3FqIjwgP0EBakH/AXEiP2osAAAgPCBFaiwAACI8a7KUIDyykiJHkyBEID0gP2osAAAgRmuylJIgByAHj5OUIEeSQ3IzXDmUIEKSIQcCQCAKQwCAu0VgDQAgEyA3Q+AtkD6UIAlDC7VmvpSSQwAAgEWSIkL8AEEIdCI8QYACakGA/gNxaiI9IDlD4C2QPpQgCUPgLRC+lJJDAACARZIiCfwAIj9B/wFxIkVqLAAAIkayIAkgCY+TIgkgEyA8QYD+A3FqIjwgP0EBakH/AXEiP2osAAAgPCBFaiwAACI8a7KUIDyykiJEkyAJID0gP2osAAAgRmuylJIgQiBCj5OUIESSQ4Ko+ziUIAeSIQcLIAcgQ5NDAADwQJQhBwsgByAPIAcgD14bIQ8CQAJAIAdDAAAAAF8NAAJAIC4NACANIAogC0PNzAy/lJIiCiAKIA1dGyEKQQAhL0EBIS4MAwtDPQqXPyFDAkAgB0MAAIA/Xw0AQz0Klz8gB0PNzMw+lEOamRk/kpUhQ0MAAIA/IQcLQwAAgD8gKiA5lEMAAAC/kiIJIAmPkyI5ICogN5RDAAAAv5IiNyA3j5MiCyA5IAuUIguTIkKSkyJEIBQgLUF/aiIuIDf8ACI8cSAtbCI9IC4gCfwAIj9xIi9qQRhsaiAzaiJFLQABs5QgOSALkyI3IBQgPSA/QQFqIC5xIj9qQRhsaiAzaiI9LQAAs5QgRCBFLQAAs5SSIEIgFCA8QQFqIC5xIC1sIi4gL2pBGGxqIDNqIjwtAACzlJIgCyAUIC4gP2pBGGxqIDNqIjMtAACzlJIiCZMgNyA9LQABs5SSIEIgPC0AAbOUkiALIDMtAAGzlJIgQZQgCZIhC0MAAIA/QwAAgD8gCkPDUaG4lEOxEztAkkMAAIA/IApDAFDDRl4bIBmUIDWUIAeUIgdDAACAP5IgByAHlCAHQ9ejcD6UQ4/C9T6SlJKVIjeTIA6UIQcCQCAyIDFyQQFxRQ0AIA5Dj8L1PV8NACA4ICCSIjhDAAAAACA4QwAAAABeG/wAIjNBFkoNAAJAIBggM0ECdGoiLioCACI5IC5BBGoqAgCTQwAAAAAgOCAzspMgOEMAAAAAXRsiQpQgOZNDAACAPyA+IB4gKZSSIjkgOY+TIjUgQCAdICmUkiI+ID6PkyI4IDUgOJQiOJMiQJKTIkQgFSA0ID78ACIucSAsbCIxIDQgOfwAIjJxIjxqQRhsaiAzaiI9LQABs5QgNSA4kyI5IBUgMSAyQQFqIDRxIjJqQRhsaiAzaiIxLQAAs5QgRCA9LQAAs5SSIEAgFSAuQQFqIDRxICxsIi4gPGpBGGxqIDNqIjQtAACzlJIgOCAVIC4gMmpBGGxqIDNqIjMtAACzlJIiNZMgOSAxLQABs5SSIEAgNC0AAbOUkiA4IDMtAAGzlJIgQpQgNZJDg4CAO5SSQwAA8ECUIjhDAAAAAF8NACALQ5qZmT+UIDhDAACAP5YiCyAblCI4QwAAgD+SIAsgGpQgOJSSlSELDAELIAtDmpmZP5QhCwsgCUP67es6lEMzMzM/kiBDlCAHlCAXIDpqKgIAIBcgO2oqAgAiCZMgQZQgCZKUIBKSIRIgByAQkiEQIAcgCpQgEZIhESALIAeUICiSISgCQCA3IA6UIg5DKVwPPWANAEMAAAAAIQ4MBAtBASEuQQAhLwwBCwJAIC4NAEEAIS4MAQsgL0EDSCEuIC9BAWohLwsgNiAKkiEKCyAwQdABSw0AIDBBAWohMCAKIAxdDQELCyAoQ4OAgDuUIQsLIAYgDzgCECAGIA44AgggBiASOAIEIAYgCzgCACAGIBEgEJVDAAAAACAQQ28SAzteGzgCDAurCgQSfwF9AX4EfSAEIAAoAsgDIgVBf2oiBiAEIAZIGyEHIANBASADQQFKGyEIIAAoArADIQkgACgC4AMhCiAAKAKsAyELAkAgAUEBIAFBAUobIgwgAiAAKALAA0F/aiIAIAIgAEgbIg1OIg4NACAHIAhMIg8NACAFIAxsIgBBAnQgCEECdCIEaiAJakF8aiEQIABBBHQgCEEEdGogC2pBDGohESAJIAUgDEECdEF8amwgBGpqIRIgBUEEdCETIAVBAnQhFCAHIAhrIRUgDCEWA0AgECEAIBEhBCASIQIgFSEBA0ACQCAEKgIAQz0Kdz9fDQAgACoCAIsgAioCAIuXQz0Kdz+UIhcgAEEEaiIDKgIAi18NACADIBeMOAIACyAAQQRqIQAgBEEQaiEEIAJBBGohAiABQX9qIgENAAsgECAUaiEQIBEgE2ohESASIBRqIRIgFkEBaiIWIA1HDQALIA4NACAPDQAgBSANbEECdCAHQQJ0IgBqIAlqQXxqIQMgBSANQX9qbCIEQQJ0IABqIAlqQXxqIRAgBEEEdCAHQQR0aiALakF8aiERQQAgBUECdGshFEEAIAVBBHRrIRYgDSESA0AgEkF/aiESIAMhAiAQIQAgESEEIAchAQNAAkAgBCoCAEM9Cnc/Xw0AIABBBGoqAgCLIAIqAgCLl0M9Cnc/lCIXIAAqAgCLXw0AIAAgF4w4AgALIAJBfGohAiAAQXxqIQAgBEFwaiEEIAFBf2oiASAISg0ACyADIBRqIQMgECAUaiEQIBEgFmohESASIAxKDQALCwJAIAVBAUgNACALIAUgDEF/amxBBHRqIQMCQAJAIAYNAEEAIQIMAQsgBUEBcSEQIAVB/v///wdxIQFBACECIAohACADIQQDQCAEKQMAIRggACAEKgIMOAIMIAAgBCoCCDgCCCAAIBg3AwAgBEEQaikDACEYIABBGGogBEEYaikDADcDACAAQRBqIBg3AwAgAEEgaiEAIARBIGohBCABIAJBAmoiAkcNAAsgEEUNAQsgAyACQQR0IgRqIgApAwAhGCAKIARqIgQgACoCDDgCDCAEIAAqAgg4AgggBCAYNwMACwJAIA4NACAHIAhMDQAgCyAFIAxsIgBBBHQgCEEEdCIWamohECAJIABBAnQgCEECdGpqIREgCyAFIAxBBHRBEGpsIBZqaiESIAVBBHQhFCAHIAhrIRMgBUECdCEVIAogFmohBwNAIAsgDCAFbEEEdGogFmpBcGoiACoCDCEXIAAqAgghGSAAKgIEIRogACoCACEbIBAhACASIQIgEyEDIAchBCARIQEDQCAAQ4/C9T0gASoCAItDAIAixZRDUrgeP5IiHEMAAAA/liAcQ4/C9T1dGyIcIABBGGoqAgAgGZIgBCoCCJIgAioCCJJDAACAPpQgACoCCCIZk5QgGZI4AgggACAcIABBFGoqAgAgGpIgBCoCBJIgAioCBJJDAACAPpQgACoCBCIak5QgGpI4AgQgACAcIABBEGoiCCoCACAbkiAEKgIAkiACKgIAkkMAAIA+lCAAKgIAIhuTlCAbkjgCACAAIBwgAEEcaioCACAXkiAEKgIMkiACKgIMkkMAAIA+lCAAKgIMIheTlCAXkjgCDCAEIBc4AgwgBCAZOAIIIAQgGjgCBCAEIBs4AgAgAkEQaiECIARBEGohBCABQQRqIQEgCCEAIANBf2oiAw0ACyAQIBRqIRAgEiAUaiESIBEgFWohESAMQQFqIgwgDUcNAAsLC84JCAJ/AX0CfwJ9AX8EfQF/CX0jgICAgABBIGsiAySAgICAACAAKAK0ASEEAkAgASACTg0AIAAqAoQEQwAAIEKWIQUgASEGA0AgBCAGQeABbGohByAGskPbD0k9lCIIQ9sPyT+SIQlBACEKA0ACQAJAIAqzIgsgC5RDveRBPJQiC0MAAIA/Xw0AQwAAgD9DAAAAQCALk0MK16M8l5UhDAwBCyALQ28SAzyXIQwLQwAAgD8gDCAMlEMAAIA/kpGVIQ0gCCELAkAgCEPbD0lAXw0AIAghCwNAIAtD2w/JwJIiC0PbD0lAXg0ACwsgC4tDe4HPvpRDg/miP5IgC5QiC4sgC5QgC5NDZmZmPpQgC5IgDZQhDiANIAyUIQwgCSELAkAgCUPbD0lAXw0AIAkhCwNAIAtD2w/JwJIiC0PbD0lAXg0ACwsgACAFIA4gDCALi0N7gc++lEOD+aI/kiALlCILIAsgC4uUk0NmZmY+lCALkyANlCILQ83MTD0gAxCOgICAACAAKgLABCAMlCAAKgK8BCAOlJIgACoCxAQgC5SSQ6Rwvb+UQxTQxD+SIQxDAAAAACELAkBDAACAPyADKgIIkyINQ28SAztfDQAgAyoCDEOgokG4lEMAAKDClyILIAv8ACALIAuPXWsiD7KTIgtDJBShPZRDCJlnPpIgC5RDOvcxP5IgC5RDAACAP5IgD0EXdEGAgID8A2q+lCELCyAAKgLgBCEQIAAqAuwEIREgACoC1AQhEiAAKgLkBCETIAAqAvAEIRQgACoC2AQhFSAAKgLoBCEWIAAqAvQEIRcgACoC3AQhGCAHIApBBHRqIg9DAACAPyALIA2UkzgCDCAPIBggAyoCBEMfhWs/lCIOlCAXIAMqAgBDJNHLPCAMkSAMlJVDzcxMP5KUIgyUkiAWIA1DAAAAP5QiDZSSIAuUOAIIIA8gDiAVlCAMIBSUkiATIA2UkiALlDgCBCAPIA4gEpQgDCARlJIgECANlJIgC5Q4AgAgCkEBaiIKQQ5HDQALIAZBAWoiBiACRw0ACwsCQCABDQAgAkGAAUcNACAEQaDeAWohAkEAIQcgBCEPA0AgBCAHQQR0IgZqIgAqAqzeASELIAAqAqjeASEMIAAqAqTeASENIAAqAqDeASEOIAAqAgwhEiAAKgIIIRMgACoCBCEUIAAqAgAhFUEAIQoDQCAPIApqIgAgAEHsAWoqAgAgC5JDmpmZPpQgACoCDCIIQ83MzD6UkjgCDCAAIABB6AFqKgIAIAySQ5qZmT6UIAAqAggiCUPNzMw+lJI4AgggACAAQeQBaioCACANkkOamZk+lCAAKgIEIhBDzczMPpSSOAIEIAAgAEHgAWoqAgAgDpJDmpmZPpQgACoCACIRQ83MzD6UkjgCACARIQ4gECENIAkhDCAIIQsgCkHgAWoiCkGg3gFHDQALIAIgBmoiACATIAmSQ5qZmT6UIAAqAghDzczMPpSSOAIIIAAgFCAQkkOamZk+lCAAKgIEQ83MzD6UkjgCBCAAIBUgEZJDmpmZPpQgACoCAEPNzMw+lJI4AgAgACASIAiSQ5qZmT6UIAAqAgxDzczMPpSSOAIMIA9BEGohDyAHQQFqIgdBDkcNAAsLIANBIGokgICAgAALmQgGDH8EfQF/AX0DfwR9AkAgAkEBSA0AIANBf2ohBSAEQQRqIQYgA0ECdCEHIANBfmohCEEAIQkgA0EGSCEKQQAhCwNAIAQgCyADbEECdCIMaiINIAAgDGoiDioCACAOKgIElzgCAEEBIQwCQCAKDQBBBSEPIAkhEANAIAAgEGoiDCoCACERIAxBBGoqAgAhEiAMQRBqKgIAIRMgDEEIaioCACEUIAYgEGoiFSAMQQxqKgIAIhY4AgwgFSATIBQgFpeXOAIIIBUgFiASIBSXlzgCBCAVIBQgESASl5c4AgAgEEEQaiEQIA9BBGoiDyADSA0ACyAPQXxqIQwLAkAgDCAFTg0AIAwhEAJAIAwgA2tBAXENACANIAxBAnQiEGogDiAQaiIQQXxqKgIAIBAqAgCXIA4gDEEBaiIQQQJ0aioCAJc4AgALIAggDEYNACAFIBBrIQ8gBCAQQQJ0IgxqIRAgACAMaiEVA0AgECAJaiIXIBUgCWoiDEF8aioCACAMKgIAlyAMQQRqIhgqAgCXOAIAIBdBBGogDCoCACAYKgIAlyAMQQhqKgIAlzgCACAQQQhqIRAgFUEIaiEVIA9BfmoiDw0ACwsgDSAFQQJ0IgxqIA4gB2pBeGoqAgAgDiAMaioCAJc4AgAgCSAHaiEJIAtBAWoiCyACRw0ACyADQQJ0IQsgA0EBcSEZIAJBf2ohB0EAIQ0gA0EESCEIIAEhAEEBIQUgBCEGA0AgBCALIAUgByAFIAdIG2xqIRcgBCALIA0iDkEBIA5BAUobQX9qIgpsaiEYQQAhCQJAIAgNAEEAIQlBACEMA0AgFyAMaiIVQQRqKgIAIRQgGCAMaiIQKgIEIRIgBiAMaiIPQQRqKgIAIRYgFUEIaioCACERIBAqAgghEyAPQQhqKgIAIRogFSoCACEbIA8qAgAhHCAQKgIAIR0gACAMaiIVIBAqAgw4AgwgFSAbIB0gHJeXOAIAIBUgESATIBqXlzgCCCAVIBQgEiAWl5c4AgQgDEEQaiEMIAkiEEEEaiEJIBBBCGogA0wNAAsLIA5BAWohDQJAIAkgA04NACAJQQFyIQwCQCAZRQ0AIAEgDiADbEECdCIVaiAJQQJ0IhBqIAQgCiADbEECdGogEGoqAgAgBCAVaiAQaioCAJcgBCAHIA0gByANSBsgA2xBAnRqIBBqKgIAlzgCACAMIQkLIAMgDEYNACAJQQJ0IQwgAyAJayEQA0AgACAMaiIVIBggDGoiDyoCACAGIAxqIgkqAgCXIBcgDGoiDioCAJc4AgAgFUEEaiAPQQRqKgIAIAlBBGoqAgCXIA5BBGoqAgCXOAIAIAxBCGohDCAQQX5qIhANAAsLIAAgC2ohACAFQQFqIQUgBiALaiEGIA0gAkcNAAsLC40aAiJ/CH0CQCAEIAJMDQAgBSADTA0AIAUgA2siCEEPakEEdSEJIAQgAmtBD2pBBHUiCkEBaiELAkAgCkEASA0AIARBf2ohDCAFQX9qIQ0gCUEAIAlBAEobIQ4gAkEJaiEPIApBBHRBEGohECAGIRFBACESA0AgACANIAMgEkEEdCADaiITQQNqIhQgAyAUShsiFCANIBRIGyABbEECdGohFSAAIA0gAyATQX1qIhQgAyAUShsiFCANIBRIGyABbEECdGohFiAAIA0gAyATQXdqIhQgAyAUShsiFCANIBRIGyABbEECdGohFyAAIA0gAyATQQlqIhMgAyATShsiEyANIBNIGyABbEECdGohGEF/IRkgESEUIA8hEwNAIBggDCACIBNBemoiGiACIBpKGyIaIAwgGkgbQQJ0IhpqKAIAIRsgGCAMIAIgE0F0aiIcIAIgHEobIhwgDCAcSBtBAnQiHGooAgAhHSAYIAwgAiATQW5qIh4gAiAeShsiHiAMIB5IG0ECdCIeaigCACEfIBUgGmooAgAhICAVIBxqKAIAISEgFSAeaigCACEiIBYgGmooAgAhIyAWIBxqKAIAISQgFiAeaigCACElIBcgGmooAgAhGiAXIBxqKAIAIRwgFyAeaigCACEeIBggDCACIBMgAiATShsiJiAMICZIG0ECdCImaigCACEnIBUgJmooAgAhKCAWICZqKAIAISkgFyAmaigCACEmIBRBADYCDCAUICdB/wFxIBtB/wFxIB1B/wFxIB9B/wFxIChB/wFxICBB/wFxICFB/wFxICJB/wFxIClB/wFxICNB/wFxICRB/wFxICVB/wFxICZB/wFxIBpB/wFxIBxB/wFxIB5B/wFxampqampqampqampqampqs0MAAIBAlDgCACAUICdBEHZB/wFxIBtBEHZB/wFxIB1BEHZB/wFxIB9BEHZB/wFxIChBEHZB/wFxICBBEHZB/wFxICFBEHZB/wFxICJBEHZB/wFxIClBEHZB/wFxICNBEHZB/wFxICRBEHZB/wFxICVBEHZB/wFxICZBEHZB/wFxIBpBEHZB/wFxIBxBEHZB/wFxIB5BEHZB/wFxampqampqampqampqampqs0MAAIBAlDgCCCAUICdBCHZB/wFxIBtBCHZB/wFxIB1BCHZB/wFxIB9BCHZB/wFxIChBCHZB/wFxICBBCHZB/wFxICFBCHZB/wFxICJBCHZB/wFxIClBCHZB/wFxICNBCHZB/wFxICRBCHZB/wFxICVBCHZB/wFxICZBCHZB/wFxIBpBCHZB/wFxIBxBCHZB/wFxIB5BCHZB/wFxampqampqampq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";

// ../../repo/src/game/native.ts
var bytes = (s) => {
  const t = atob(s), b2 = new Uint8Array(t.length);
  for (let i = 0; i < b2.length; i++) b2[i] = t.charCodeAt(i);
  return b2;
};
var SKY_CELLS = 36e4;
var RN = 14;
var MIRROR = 128;
var SKY_BUFS = 3;
var STRIP_MEM = 40 << 20;
var SKY_MEM = 6 << 20;
var STACK = 32768;
var FO = 128;
var DO = 1280;
var CTX = 2048;
var Bump = class {
  constructor(at, end = Infinity) {
    this.at = at;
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
async function nativeAsync(stackTop, pages, plain = false) {
  const m = new WebAssembly.Memory({ initial: pages, maximum: pages });
  for (const [code, simd] of [[SIMD, true], [SCALAR, false]]) {
    if (simd && (plain || !WebAssembly.validate(bytes(SIMD)))) continue;
    try {
      const r = await WebAssembly.instantiate(bytes(code), { env: { memory: m } }), ex = r.instance.exports;
      ex.__stack_pointer.value = stackTop;
      return views(m, ex, simd);
    } catch (e) {
      if (!simd) throw e;
    }
  }
  throw new Error("WebAssembly is not available in this browser");
}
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
function apply(n, parts) {
  for (const p of parts) n.u8.set(new Uint8Array(p.a.buffer, p.a.byteOffset, p.a.byteLength), p.at);
}
function applySun(n, sun) {
  sun.forEach((s, l) => {
    const u = n.u8;
    for (let i = 0, o = MAP.al[l] + 3; i < s.length; i++, o += 4) u[o] = s[i];
  });
}
function constants(n, tone) {
  toneTable(n, MAP.tone, tone);
  weights(n, MAP.wtab);
  for (const k of MAP.sky) for (let i = 0; i < MIRROR * RN; i++) {
    n.f32.fill(0, k.rcl / 4 + i * 4, k.rcl / 4 + i * 4 + 3);
    n.f32[k.rcl / 4 + i * 4 + 3] = 1;
  }
}
function toneTable(n, at, tone) {
  for (let i = 0; i < 4096; i++) n.u16[(at >> 1) + i] = Math.min(65280, Math.round(tone(2 ** ((i >> 8) - 12) * (1 + ((i & 255) + 0.5) / 256)) * 256));
}
function weights(n, at) {
  const s = new Int16Array(n.mem.buffer, at, 256 * 16);
  for (let v = 0; v < 16; v++) for (let u = 0; u < 16; u++) {
    const o = (v << 4 | u) * 16, w3 = u * v, w2 = (u << 4) - w3, w1 = (v << 4) - w3, w0 = 256 - w1 - w2 - w3;
    for (let k = 0; k < 4; k++) {
      s[o + k] = w0;
      s[o + 4 + k] = w1;
      s[o + 8 + k] = w2;
      s[o + 12 + k] = w3;
    }
  }
}

// ../../repo/src/game/cpuCore.ts
var BIAS = 2 * N;
var CURV = 1 / (2 * 6371e3);
var FB = 14;
var BIN = 300;
var KM = 1400;
var TX = 22e5;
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
var MARIA = [-0.35, 0.35, 0.42, 0.3, 0.25, 0.42, 0.3, 0.26, -0.55, -0.1, 0.36, 0.24, 0.45, 0.02, 0.26, 0.22, -0.1, -0.35, 0.3, 0.14];
var vmap = (s) => s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s;
function bind(n, c) {
  const w = n.i32, o = c >> 2, set = (k, a) => a.forEach((v, i) => {
    w[o + k + i] = v;
  });
  set(I.HM, MAP.hm);
  set(I.AL, MAP.al);
  set(I.EM, MAP.em);
  set(I.MT, MAP.mt);
  set(I.DET, MAP.det);
  set(I.LGT, MAP.lgt);
  set(I.VOL, MAP.vol);
  w[o + I.WAVES] = MAP.waves;
  w[o + I.WISP] = MAP.wisp;
  w[o + I.MAXC] = MAP.maxC;
  w[o + I.CIR] = MAP.cir;
  w[o + I.OCC] = MAP.occ;
  w[o + I.TONE] = MAP.tone;
  w[o + I.WTAB] = MAP.wtab;
  w[o + I.W1] = MAP.w1;
  w[o + I.W2] = MAP.w2;
}
function putLut(n, at, l) {
  for (let i = 0, o = at >> 2; i < SE * SA; i++, o += 4) {
    n.f32[o] = l[i * 3];
    n.f32[o + 1] = l[i * 3 + 1];
    n.f32[o + 2] = l[i * 3 + 2];
    n.f32[o + 3] = 0;
  }
}
var BINX = 256;
var BINY = 160;
var BLOCK = 32;
var Strip = class {
  n;
  /** What is left of this worker's memory. */
  room;
  a;
  K = 0;
  grow = 0;
  hMax = 3e3;
  lutOk = false;
  worldOk = false;
  sunOk = false;
  lightOk = false;
  next = null;
  job = null;
  p = new Float64Array(P.SIZE);
  lay = { pitch: 0, x: 0, y: 0, z: 0, uS: 1, vS: 1, c0: 0, nC: 0, rB: 0, stride: 0, ds: 0, fh: 0, pole: 0, az0: 0 };
  CS = 4;
  RT = 0;
  rE = 0;
  rl0 = 0;
  NR = 0;
  nL = 0;
  at = 0;
  col = 0;
  local = 0;
  blocks = [];
  bin = [0, 0, 0, 0];
  su = new Float32Array(NS);
  sv = new Float32Array(NS);
  ns = 0;
  si = new Uint16Array(NS);
  /** Milliseconds of work in the current pass, and the polar texels it covers. */
  spent = 0;
  texels = 0;
  constructor(mem, index, plain = false) {
    const base = MAP.end + index * STRIP_MEM, b2 = this.room = new Bump(base, base + STRIP_MEM), stack = b2.take(STACK);
    this.n = native(mem, stack + STACK, plain);
    const f = (k) => b2.take(k * 4), g = (k) => b2.take(k * 16), R = 9100;
    const a = this.a = {
      c: b2.take(CTX),
      dist: f(KM),
      invD: f(KM),
      dTex: f(KM),
      camK: f(KM),
      lev: b2.take(KM),
      skip: b2.take(KM * 2),
      kInv: f(1024),
      slope: f(R),
      cosr: f(R),
      secr: f(R),
      fog: g(FB + 1),
      cola: g(8400),
      rowT: f(8400),
      dep: f(R),
      flag: b2.take(R),
      wi: f(R),
      wh: f(R),
      ww: f(R),
      wy: f(R),
      col: g(R),
      wf: f(R),
      ws: f(R),
      ct: g(2400),
      cz: f(4800),
      sk: g(2400),
      erow: f(128),
      efr: f(128),
      re: f(32),
      sky: g(TX / 16 + 8e3),
      cela: g(2200),
      clo: f(2200),
      chi: f(2200),
      skye: f(2400),
      hze: f(2400),
      lut: g(SA * SE),
      pol: b2.take(TX * 4),
      idp: b2.take(TX / 4 + 8e4),
      tdp: b2.take(TX + 32e4),
      flt: b2.take(TX / 64 + 2e4),
      cld: g(TX / 16 + 8e3),
      clz: f(TX / 8 + 16e3),
      lo: f(8400),
      hi: f(8400),
      bn: g(BINX * BINY),
      bc: f(BINX * BINY),
      blm: g(BINX * BINY),
      rows: b2.take(TX * 4 + 9e3 * 40)
    };
    constants(this.n, film);
    bind(this.n, a.c);
    const w = this.n.i32, S = [[I.DIST, a.dist], [I.INVD, a.invD], [I.DTEX, a.dTex], [I.CAMK, a.camK], [I.LEV, a.lev], [I.SKIP, a.skip], [I.KINV, a.kInv], [I.SLOPE, a.slope], [I.COSR, a.cosr], [I.SECR, a.secr], [I.FOG, a.fog], [I.COLA, a.cola], [I.TMPC, a.rowT], [I.DEP, a.dep], [I.FLAG, a.flag], [I.WI, a.wi], [I.WH, a.wh], [I.WW, a.ww], [I.WY, a.wy], [I.COL, a.col], [I.WF, a.wf], [I.WS, a.ws], [I.CT, a.ct], [I.CZ, a.cz], [I.SK, a.sk], [I.EROW, a.erow], [I.EFR, a.efr], [I.RE, a.re], [I.SKY, a.sky], [I.CELA, a.cela], [I.CLO, a.clo], [I.CHI, a.chi], [I.SKYE, a.skye], [I.HZE, a.hze], [I.LUT, a.lut], [I.POL, a.pol], [I.IDP, a.idp], [I.TDP, a.tdp], [I.FLT, a.flt], [I.CLD, a.cld], [I.CLZ, a.clz], [I.ROWLO, a.lo], [I.ROWHI, a.hi], [I.BN, a.bn], [I.BC, a.bc], [I.RCL, MAP.sky[0].rcl]];
    for (const [k, v] of S) w[(a.c >> 2) + k] = v;
  }
  /** Copies parts into a private memory; with a shared one the baker has already written them. */
  take(parts) {
    if (parts) apply(this.n, parts);
  }
  worldReady() {
    this.worldOk = true;
    this.hMax = 0;
    for (let i = 0, o = MAP.maxC >> 2; i < 128 * 128; i++) this.hMax = Math.max(this.hMax, this.n.f32[o + i]);
  }
  sunReady() {
    this.sunOk = true;
  }
  lightReady() {
    this.lightOk = true;
  }
  setSky(l) {
    this.next = l;
    this.lutOk = true;
  }
  get ready() {
    return this.worldOk && this.sunOk && this.lightOk;
  }
  get lit() {
    return this.lutOk;
  }
  get busy() {
    return this.job !== null;
  }
  groundAt(x, z) {
    const u = x / TEXEL + BIAS, v = z / TEXEL + BIAS, i = u | 0, j = v | 0, fx = u - i, fy = v - j, m = N - 1, h = this.n.u16, o = MAP.hm[0] >> 1;
    const x0 = i & m, x1 = i + 1 & m, y0 = j & m, y1 = j + 1 & m, X0 = (x0 & -8) << 2 | x0 & 7, X1 = (x1 & -8) << 2 | x1 & 7, Y0 = (y0 & -4) << LOGN | (y0 & 3) << 3, Y1 = (y1 & -4) << LOGN | (y1 & 3) << 3;
    const a = h[o + (Y0 | X0)], b2 = h[o + (Y0 | X1)], c = h[o + (Y1 | X0)], d = h[o + (Y1 | X1)], y = (a + (b2 - a) * fx + (c + (d - c) * fx - a - (b2 - a) * fx) * fy) * H_SCALE - H_OFF;
    return y < 0 ? 0 : y;
  }
  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p, out2) {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x = Math.floor(p[0] / TEXEL / 16) & m, y = Math.floor(p[2] / TEXEL / 16) & m;
    const v = this.n.i32[(MAP.al[l] >> 2) + ((y & -4) << sh | (y & 3) << 2 | (x & -4) << 2 | x & 3)], wet = this.n.u16[(MAP.hm[l] >> 1) + ((y & -4) << sh | (y & 3) << 3 | (x & -8) << 2 | x & 7)] * H_SCALE < H_OFF, up = Math.max(0.05, p[P.LD + 1]);
    for (let k = 0; k < 3; k++) {
      const li = p[P.LC + k] * up + p[P.AM + k];
      out2[k] = wet ? (p[P.DP + k] * 1.6 + 0.012) * li + p[P.AM + k] * 0.09 : SQ[v >>> k * 8 & 255] * li;
    }
  }
  /**
   * Starts a pass. `views` holds the camera bases (right, up, forward, focal) it
   * has to cover while it is on screen: where the camera is predicted to point.
   */
  begin(j) {
    const q = this.lay, p = this.p, { f32, i32 } = this.n, t0 = performance.now(), views2 = j.views, nv = views2.length / 10;
    p.set(j.p);
    this.job = j;
    const W = p[P.W], H = p[P.H], hw = W / 2, hh = H / 2, CS = this.CS = p[P.CS] | 0, lo = this.a.lo >> 2, hi = this.a.hi >> 2;
    if (this.next) {
      putLut(this.n, this.a.lut, this.next);
      this.next = null;
    }
    let cm = 0, pole = 0;
    for (let k = 0; k < nv; k++) {
      const v = views2.subarray(k * 10, k * 10 + 10), f = v[9];
      for (let b2 = 0; b2 <= 4; b2++) for (let i = 0; i <= 4; i++) {
        const X = (i / 4 - 0.5) * W, Y = (0.5 - b2 / 4) * H, dx = v[6] * f + v[0] * X + v[3] * Y, dy = v[7] * f + v[1] * X + v[4] * Y, dz = v[8] * f + v[2] * X + v[5] * Y, h = dx * dx + dz * dz;
        cm = Math.max(cm, h / (h + dy * dy));
      }
      for (let s = -1; s <= 1; s += 2) {
        const d = v[7] * s;
        if (d > 0.02) {
          const sx = hw + f * v[1] * s / d, sy = hh - f * v[4] * s / d;
          if (sx > -28 && sx < W + 28 && sy > -28 && sy < H + 28) pole = s;
        }
      }
    }
    cm = Math.sqrt(cm);
    cm = pole ? Math.max(0.22, cm * 0.84) : cm > 0.97 ? 1 : Math.max(0.2, cm);
    const B = 32, mg = 20, gw = Math.ceil((W + mg * 2) / B) + 1, gh = Math.ceil((H + mg * 2) / B) + 1, U = new Float32Array(gw * gh * nv), V = new Float32Array(gw * gh * nv), snap = (x) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x) * 32) / 32)));
    q.pole = pole;
    q.az0 = pole ? 0 : Math.atan2(views2[6], -views2[8]);
    let u0 = 1e9, u1 = -1e9;
    for (let k = 0, o2 = 0; k < nv; k++) {
      const v = views2.subarray(k * 10, k * 10 + 10), g = v[9];
      for (let b2 = 0; b2 < gh; b2++) for (let i = 0; i < gw; i++, o2++) {
        const X = Math.min(W + mg, i * B - mg) - hw, Y = hh - Math.min(H + mg, b2 * B - mg), dx = v[6] * g + v[0] * X + v[3] * Y, dy = v[7] * g + v[1] * X + v[4] * Y, dz = v[8] * g + v[2] * X + v[5] * Y, h = Math.sqrt(dx * dx + dz * dz) + 1e-6, u = wrapPi(Math.atan2(dx, -dz) - q.az0);
        U[o2] = u;
        V[o2] = vmap(dy / h);
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
      }
    }
    for (let den = p[P.Q], tries = 0; ; tries++, den *= 0.84) {
      const f = p[P.FOC] * den, nA = snap(f * cm * Math.PI * 2 / CS / 2) * 2, uS2 = q.uS = nA * CS / (Math.PI * 2), vS = q.vS = snap(f / CS) * CS, RT = this.RT = Math.min(8990, Math.ceil(4 * vS));
      if (pole) {
        q.nC = nA * CS;
        q.c0 = 0;
      } else {
        q.c0 = Math.floor((q.az0 + u0) * uS2 / CS) * CS - CS;
        q.nC = Math.min(8384, Math.ceil((q.az0 + u1) * uS2) - q.c0 + CS + 5 & ~3);
      }
      const nC2 = q.nC;
      let rMin = RT, rMax = 0;
      if (nC2 <= 8380) {
        i32.fill(1 << 29, lo, lo + nC2);
        i32.fill(-1, hi, hi + nC2);
        for (let k = 0; k < nv; k++) {
          const v = views2.subarray(k * 10, k * 10 + 10), d0 = v[7] * pole, px = d0 > 0.02 ? hw + v[9] * v[1] * pole / d0 : -1e9, py = d0 > 0.02 ? hh - v[9] * v[4] * pole / d0 : -1e9;
          for (let b2 = 0; b2 < gh - 1; b2++) for (let i = 0; i < gw - 1; i++) {
            const o2 = k * gw * gh + b2 * gw + i, a = U[o2];
            let e = U[o2 + 1], c = U[o2 + gw], d = U[o2 + gw + 1];
            if (pole) {
              e = a + wrapPi(e - a);
              c = a + wrapPi(c - a);
              d = a + wrapPi(d - a);
            }
            let l = Math.floor((Math.min(a, e, c, d) + q.az0) * uS2) - q.c0 - 2, h = Math.floor((Math.max(a, e, c, d) + q.az0) * uS2) - q.c0 + 3;
            let r0 = Math.floor((Math.min(V[o2], V[o2 + 1], V[o2 + gw], V[o2 + gw + 1]) + 2) * vS) - 4, r1 = Math.floor((Math.max(V[o2], V[o2 + 1], V[o2 + gw], V[o2 + gw + 1]) + 2) * vS) + 5;
            if (pole) {
              const X = i * B - mg, Y = b2 * B - mg;
              if (px > X - 24 && px < X + B + 24 && py > Y - 24 && py < Y + B + 24) {
                l = 0;
                h = nC2 - 1;
                if (pole < 0) r0 = 0;
                else r1 = RT;
              }
            }
            if (r0 < 0) r0 = 0;
            if (r1 > RT) r1 = RT;
            if (r0 < rMin) rMin = r0;
            if (r1 > rMax) rMax = r1;
            for (let n = l; n <= h; n++) {
              const m = pole ? (n % nC2 + nC2) % nC2 : n;
              if (m < 0 || m >= nC2) continue;
              if (r0 < i32[lo + m]) i32[lo + m] = r0;
              if (r1 > i32[hi + m]) i32[hi + m] = r1;
            }
          }
        }
      }
      q.rB = rMin;
      this.rE = rMax;
      q.stride = rMax - rMin + 12 & ~7;
      if (nC2 <= 8380 && nC2 * q.stride < TX || tries > 8) break;
    }
    q.x = p[0];
    q.y = p[1];
    q.z = p[2];
    q.ds = (q.stride >> 2) + 3;
    q.fh = q.stride + 7 >> 3;
    this.rl0 = Math.floor(q.rB / CS);
    this.NR = Math.ceil(this.rE / CS) + 2 - this.rl0;
    this.nL = pole ? q.nC / CS : Math.ceil(q.nC / CS) + 1;
    this.tables(j.sky);
    const { nC, uS, c0 } = q, { NR, nL, rl0 } = this, clo = this.a.clo >> 2, chi = this.a.chi >> 2, ce = this.a.cela >> 2, ca = this.a.cola >> 2, sz = p[P.SZ], ia = (az) => Math.sqrt(Math.abs(wrapPi(wrapPi(az) - sz)) / Math.PI) * (SA - 1);
    for (let k = 0; k < nL; k++) {
      let l = 1 << 29, h = -1;
      for (let n = -CS; n <= CS; n++) {
        let c = k * CS + n;
        if (pole) c = (c % nC + nC) % nC;
        else if (c < 0 || c >= nC) continue;
        if (i32[lo + c] < l) l = i32[lo + c];
        if (i32[hi + c] > h) h = i32[hi + c];
      }
      const az = (k * CS + c0) / uS, t = (az % 6.283185307 + 6.283185307) % 6.283185307;
      i32[clo + k] = h < 0 ? 0 : Math.max(rl0, Math.floor(l / CS));
      i32[chi + k] = h < 0 ? -1 : Math.min(rl0 + NR - 1, Math.ceil(h / CS) + 1);
      f32[ce + k * 4] = Math.sin(az);
      f32[ce + k * 4 + 1] = Math.cos(az);
      f32[ce + k * 4 + 2] = ia(az);
      f32[ce + k * 4 + 3] = t;
    }
    for (let n = 0; n < nC; n++) {
      const az = (n + c0) / uS;
      f32[ca + n * 4] = Math.sin(az);
      f32[ca + n * 4 + 1] = Math.cos(az);
      f32[ca + n * 4 + 2] = ia(az);
      f32[ca + n * 4 + 3] = (az / 6.283185307 % 1 + 1) % 1;
    }
    const o = this.a.c >> 2, bl = j.bloom, x0 = Math.floor(c0 / uS / 6.283185307 * BINX) - 1, bw = pole ? BINX : Math.min(BINX, Math.ceil(nC / uS / 6.283185307 * BINX) + 3), by = Math.max(0, Math.floor(q.rB * BINY / 4 / q.vS) - 1), bh = Math.min(BINY - by, Math.ceil(this.rE * BINY / 4 / q.vS) - by + 2);
    i32[o + I.BLM] = bl ? this.a.blm : 0;
    if (bl) {
      f32.set(bl.d, this.a.blm >> 2);
      i32[o + I.BX] = (bl.x % BINX + BINX) % BINX;
      i32[o + I.BY] = bl.y;
      i32[o + I.BW] = bl.w;
      i32[o + I.BH] = bl.h;
    }
    this.bin = [x0, by, bw, bh];
    for (let k = 0; k < bw; k++) {
      const c = ((x0 + k) % BINX + BINX) % BINX * BINY;
      f32.fill(0, (this.a.bn >> 2) + c * 4, (this.a.bn >> 2) + (c + BINY) * 4);
      f32.fill(0, (this.a.bc >> 2) + c, (this.a.bc >> 2) + c + BINY);
    }
    this.placeStars();
    this.at = j.i;
    this.col = -1;
    this.local = 0;
    this.blocks.length = 0;
    this.texels = 0;
    this.spent = performance.now() - t0;
  }
  /** Per-pass tables and the native context. */
  tables(sky) {
    const { f32, f64, i32, u8, u16 } = this.n, q = this.lay, p = this.p, a = this.a, g = p[P.GR], CY = p[1], dist = a.dist >> 2, invD = a.invD >> 2, dTex = a.dTex >> 2, camK = a.camK >> 2, kInv = a.kInv >> 2, sl = a.slope >> 2, co = a.cosr >> 2, se = a.secr >> 2, { vS } = q, { RT, CS } = this;
    if (g !== this.grow) {
      this.grow = g;
      let d = 2.5, k = 0;
      while (d < 47e3 && k < KM - 1) {
        f32[dist + k] = d;
        f32[invD + k] = 1 / d;
        f32[dTex + k] = d / TEXEL;
        k++;
        d += Math.max(2.4, d * g * (1 + d * 5e-5));
      }
      this.K = k;
      for (let i = 0, j = 0; i < 1024; i++) {
        const t = (i / 4.6) ** 2;
        while (j < k - 1 && f32[dist + j + 1] < t) j++;
        i32[kInv + i] = Math.max(0, j - 1);
      }
      for (let i = 0, n = 0; i < k; i++) {
        while (n < k - 1 && f32[dist + n + 1] < f32[dist + i] + 370) n++;
        u16[(a.skip >> 1) + i] = Math.max(0, n - i - 1);
      }
    }
    const K2 = this.K, agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < K2; k++) {
      const d = f32[dist + k];
      f32[camK + k] = CY + d * d * CURV;
      const foot = Math.max(d / vS, Math.min(d * d / (agl * vS), d * 0.05) * 0.4, d * g * 0.42), l = Math.log2(foot / TEXEL) + 0.35;
      u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
    }
    const mh = p[P.MH], eR = Math.exp(-CY / 8e3), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b2 = 0; b2 <= FB; b2++) {
      const h = b2 * BIN, d = CY - h, z = Math.abs(d) < 2, r = z ? eR : 8e3 * (Math.exp(-h / 8e3) - eR) / d, m = (z ? eM : 1500 * (Math.exp(-h / 1500) - eM) / d) * p[P.FM] + (z ? eF : mh * (Math.exp(-h / mh) - eF) / d) * p[P.MI];
      for (let c = 0; c < 3; c++) f32[(a.fog >> 2) + b2 * 4 + c] = p[P.FR + c] * r + m;
    }
    for (let r = 0; r <= RT + 1; r++) {
      let v = r / vS - 2;
      v = v > 1.9995 ? 1.9995 : v < -1.9995 ? -1.9995 : v;
      const s = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v, h = Math.sqrt(1 + s * s);
      f32[sl + r] = s;
      f32[se + r] = h;
      f32[co + r] = 1 / h;
    }
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / CS) + 2); i < n; i++) {
      const s = f32[sl + Math.min(RT, i * CS)];
      f32[(a.skye >> 2) + i] = skyRow(Math.atan(s));
      f32[(a.hze >> 2) + i] = p[P.OC] * Math.exp(-Math.abs(s) * 8);
    }
    for (let i = 0; i < 32; i++) {
      const t = i / 31, v = 2 * t * t;
      f32[(a.re >> 2) + i] = skyRow(Math.atan(v > 1 ? 1 / Math.max(5e-4, 2 - v) : v));
    }
    const o = a.c >> 2, fo = o + FO, w = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    f64[a.c + DO >> 3] = p[0] / TEXEL + BIAS;
    f64[(a.c + DO >> 3) + 1] = p[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS;
    f32[fo + F.US] = q.uS;
    f32[fo + F.HMAX] = this.hMax;
    f32[fo + F.AZ0] = q.az0;
    f32[fo + F.C0] = q.c0;
    f32[fo + F.HZI] = hI;
    f32[fo + F.HZF] = hz - hI;
    f32[fo + F.HZT] = 0.4 * Math.min(1, p[P.MI] * 2500);
    w[o + I.K] = K2;
    w[o + I.CS] = CS;
    w[o + I.RL0] = this.rl0;
    w[o + I.NR] = this.NR;
    w[o + I.RB] = q.rB;
    w[o + I.STRIDE] = q.stride;
    w[o + I.NL] = this.nL;
    w[o + I.POLE] = q.pole;
    w[o + I.DS] = q.ds;
    w[o + I.NC] = q.nC;
    if (sky) {
      const b2 = MAP.sky[sky.buf];
      w[o + I.GC] = b2.g;
      w[o + I.GZ] = b2.z;
      w[o + I.RCL] = b2.rcl;
      w[o + I.GJ0] = sky.j0;
      w[o + I.GNJ] = sky.nj;
      w[o + I.GR0] = sky.r0;
      w[o + I.GNR] = sky.nr;
      w[o + I.GNA] = sky.na;
      f32[fo + F.GEX] = p[P.EX] / sky.ex;
      f32[fo + F.GUS] = sky.ug;
      f32[fo + F.GVS] = sky.vg;
      f32[fo + F.GDX] = wrapD(p[0] - sky.x) + p[P.WX] - sky.wx;
      f32[fo + F.GDY] = p[1] - sky.y;
      f32[fo + F.GDZ] = wrapD(p[2] - sky.z) + p[P.WZ] - sky.wz;
    } else w[o + I.GC] = 0;
  }
  /** Advances the pass until `until` (performance.now time); true when our share has just been finished. */
  step(until) {
    const j = this.job;
    if (!j) return false;
    const q = this.lay, a = this.a, ex = this.n.ex, p = this.p, o = a.c >> 2, t0 = performance.now(), dv = p[P.DV + 1], rad = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, dv * dv))), sun = p[P.DC] > 0.01, dA = Math.atan2(p[P.DV], -p[P.DV + 2]);
    let left = true;
    while (left && this.at * BLOCK < q.nC) {
      const c0 = this.at * BLOCK, c1 = Math.min(q.nC, c0 + BLOCK);
      if (this.col < 0) {
        ex.cells(a.c, c0 / this.CS | 0, Math.min(this.nL, Math.ceil(c1 / this.CS) + 1));
        if (q.pole && c1 === q.nC && c0 > 0) ex.cells(a.c, 0, 1);
        this.n.i32[o + I.LC] = this.local - c0;
        this.col = c0;
      }
      while (left && this.col < c1) {
        const c = this.col, near = sun && Math.abs(wrapPi(wrapPi((c + 4 + q.c0) / q.uS) - dA)) < rad + 8 / q.uS, e = Math.min(c1, c + (near ? 1 : 8));
        ex.columns(a.c, c, e);
        if (near) this.disc(c);
        this.col = e;
        left = performance.now() < until;
      }
      if (this.col >= c1) {
        const l = this.local, n = c1 - c0;
        if (this.ns) this.stars(c0, c1);
        if (p[P.SH] > 0) ex.sharp(a.c, l, l + n, Math.round(p[P.SH] * 64));
        ex.flatmap(a.c, l, l + n, 3);
        this.blocks.push(c0, c1);
        this.local += n + 7 & ~7;
        this.at += j.n;
        this.col = -1;
        const lo = a.lo >> 2, hi = a.hi >> 2;
        for (let c = c0; c < c1; c++) this.texels += Math.max(0, this.n.i32[hi + c] - this.n.i32[lo + c] + 1);
      }
    }
    this.spent += performance.now() - t0;
    return this.at * BLOCK >= q.nC;
  }
  /** Packs the finished share for the page, into `buf` if it is big enough. */
  finish(buf) {
    const q = this.lay, a = this.a, { u8, f32 } = this.n, L = this.local, pitch = L + 8, n0 = pitch * q.stride * 4, n1 = (L >> 2) * q.ds * 4, n2 = n1 * 4, n3 = (L >> 3) * q.fh, all = n0 + n1 + n2 + n3;
    this.job = null;
    if (!buf || buf.byteLength < all) buf = new ArrayBuffer(Math.ceil(all * 1.25 / 64) * 64);
    this.n.ex.turn(a.pol, q.stride, L, a.rows, pitch);
    const d = new Uint8Array(buf);
    d.set(u8.subarray(a.rows, a.rows + n0));
    d.set(u8.subarray(a.idp, a.idp + n1), n0);
    d.set(u8.subarray(a.tdp, a.tdp + n2), n0 + n1);
    d.set(u8.subarray(a.flt, a.flt + n3), n0 + n1 + n2);
    const [x, y, w, h] = this.bin, b2 = new Float32Array(w * h * 5), bn = a.bn >> 2, bc = a.bc >> 2;
    for (let i = 0, k = 0; i < w; i++) {
      const c = ((x + i) % BINX + BINX) % BINX * BINY + y;
      for (let r = 0; r < h; r++, k += 5) {
        const s = bn + (c + r) * 4;
        b2[k] = f32[s];
        b2[k + 1] = f32[s + 1];
        b2[k + 2] = f32[s + 2];
        b2[k + 3] = f32[s + 3];
        b2[k + 4] = f32[bc + c + r];
      }
    }
    return { lay: { ...q, pitch }, blocks: Int32Array.from(this.blocks), cols: L, buf, bins: { x, y, w, h, d: b2 }, ms: this.spent, tx: this.texels };
  }
  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  disc(n) {
    const { f32, i32 } = this.n, q = this.lay, a0 = this.a, p = this.p, { CS, rl0 } = this, lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 95e-4 : 68e-4, reach = moon ? 0.045 : 0.085, sl = a0.slope >> 2, co = a0.cosr >> 2, ct = a0.ct >> 2, { vS } = q, r0 = i32[(a0.lo >> 2) + n], r1 = i32[(a0.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(a0.cola >> 2) + n * 4], cA = f32[(a0.cola >> 2) + n * 4 + 1], rT = i32[(a0.rowT >> 2) + n], cB = (a0.pol >> 2) + (n + i32[(a0.c >> 2) + I.LC]) * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = (vmap(ly * hl) + 2) * vS | 0, w = Math.ceil(reach * vS), iRS = 1 / CS;
    for (let r = Math.max(rT, r0, m - w), e = Math.min(r1, m + w); r <= e; r++) {
      const c = f32[co + r], dx = sA * c, dy = f32[sl + r] * c, dz = -cA * c, a = Math.sqrt(Math.max(0, 2 - 2 * (dx * lx + dy * ly + dz * lz)));
      if (a > reach) continue;
      const i = r * iRS | 0, o = ct + (i - rl0) * 4 + 3, T = f32[o] + (f32[o + 4] - f32[o]) * (r * iRS - i);
      if (T < 0.01) continue;
      let k = (rad - a) * vS + 0.5;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const fo = 1 - a / reach;
      let g;
      if (moon) {
        const X = (dz * lx - dx * lz) * hl / -rad, Y = (dy - ly) / rad;
        let t = 1;
        if (k > 0) for (let s = 0; s < 20; s += 4) {
          const ex = X - MARIA[s], ey = Y - MARIA[s + 1];
          t -= MARIA[s + 3] * Math.exp(-(ex * ex + ey * ey) / (MARIA[s + 2] * MARIA[s + 2]));
        }
        g = k * t * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (a / rad) ** 2))) * 0.5 + 0.022 * fo * fo * fo + 0.05 * Math.exp(-Math.max(0, a - rad) * 260);
      } else g = k + 0.05 * Math.exp(-Math.max(0, a - rad) * 210) + 42e-4 * fo * fo * fo;
      g *= T;
      const x = i32[cB + r], R = Math.sqrt(INV[x & 255] + p[P.DC] * g) * 1024, G = Math.sqrt(INV[x >>> 8 & 255] + p[P.DC + 1] * g) * 1024, B2 = Math.sqrt(INV[x >>> 16 & 255] + p[P.DC + 2] * g) * 1024;
      i32[cB + r] = TONE[R > 4095 ? 4095 : R | 0] | TONE[G > 4095 ? 4095 : G | 0] << 8 | TONE[B2 > 4095 ? 4095 : B2 | 0] << 16;
    }
  }
  /** Polar position of every star in this pass. */
  placeStars() {
    const p = this.p, q = this.lay;
    this.ns = 0;
    if (p[P.NI] <= 0.03) return;
    const c = Math.cos(p[P.SA]), s = -Math.sin(p[P.SA]), sl = Math.sin(LAT2), cl = Math.cos(LAT2);
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c - STARS[o + 1] * s, b2 = STARS[o] * s + STARS[o + 1] * c, z = STARS[o + 2], Y = -b2 * cl + z * sl;
      if (Y < 0.012) continue;
      const Z = -b2 * sl - z * cl, az = Math.atan2(a, -Z);
      let u = (q.pole ? az : q.az0 + wrapPi(az - q.az0)) * q.uS - q.c0;
      if (q.pole) u = (u % q.nC + q.nC) % q.nC;
      if (u < 0 || u >= q.nC - 1) continue;
      const k = this.ns++;
      this.su[k] = u;
      this.sv[k] = (vmap(Y / (Math.sqrt(a * a + Z * Z) + 1e-6)) + 2) * q.vS;
      this.si[k] = i;
    }
  }
  /** Splats the stars of columns [a, b) with sub-pixel weights into the sky part of the buffer. */
  stars(a, b2) {
    const { f32, i32 } = this.n, p = this.p, NI = p[P.NI], tm = p[P.TM], { vS, rB, stride } = this.lay, { CS, rl0, NR, nL } = this, lo = this.a.lo >> 2, hi = this.a.hi >> 2, rT = this.a.rowT >> 2, pol = (this.a.pol >> 2) + (this.local - a) * stride - rB, cld = this.a.cld >> 2;
    for (let k = 0; k < this.ns; k++) {
      const u = this.su[k];
      if (u < a || u >= b2 - 1) continue;
      const v = this.sv[k], i = this.si[k], o = i * 5, iu = u | 0, iv = v | 0, V = v / vS - 2, Y = V > 1 ? 1 : Math.min(1, V);
      if (iv < i32[lo + iu] || iv >= i32[hi + iu] || iv <= i32[rT + iu] || iv <= i32[rT + iu + 1]) continue;
      const T = f32[cld + (Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1)) * 4 + 3], m = STARS[o + 3], A = m * T * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + i % 7) + i)) * 330;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y = 1 - n; y <= n; y++) for (let x = 1 - n; x <= n; x++) {
        const cu = iu + x, rv = iv + y;
        if (cu < a || cu >= b2 || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v - rv, g = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), t = pol + cu * stride + rv, d = i32[t];
        i32[t] = Math.min(255, (d & 255) + g * kR) | Math.min(255, (d >>> 8 & 255) + g * 0.95) << 8 | Math.min(255, (d >>> 16 & 255) + g * kB) << 16;
      }
    }
  }
};

// ../../repo/src/game/hangar.ts
var pair = (...p) => p.flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]]);
var JETS = [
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
var kit = (jet, livery, trim, canopy, burner, spec, tail) => ({ jet, livery, trim, canopy, burner, spec, tail });
var BOT_KITS = [kit(1, 3, 2, 3, 1, 0, 31), kit(0, 5, 1, 0, 1, 2, 1), kit(4, 2, 3, 2, 2, 0, 53), kit(1, 4, 5, 0, 0, 2, 74), kit(2, 0, 7, 1, 1, 1, 22), kit(3, 1, 1, 2, 0, 4, 13), kit(5, 6, 6, 3, 3, 3, 45), kit(4, 7, 4, 4, 2, 0, 90)];

// ../../repo/src/game/art.ts
function ctx2d(c) {
  return c.getContext("2d");
}

// ../../repo/src/game/viewer.ts
var TX2 = 23e5;
var PX = 4e6;
var RUNS = 24e3;
var INK = 7e5;
var ICE = 4e4;
var ART = 7 << 20;
var LEVEL = [1, 2 / 3, 1 / 2];
var Viewer = class _Viewer {
  constructor(n, s, a) {
    this.n = n;
    this.front = s[0];
    this.back = s[1];
    this.a = a;
  }
  n;
  a;
  k = 1;
  tex = /* @__PURE__ */ new Map();
  texAt = 0;
  to = { at: 0, w: 0, h: 0 };
  /** Paints effects into the finished world, before it is stretched, frosted and framed by the cockpit. */
  under = null;
  front;
  back;
  gs = 0;
  gw = 0;
  gh = 0;
  img = null;
  px = null;
  nr = 0;
  /** Rectangles that turn to frosted glass, in display pixels: left, top, right, bottom, corner radius. */
  glass = [];
  /** Results of probe(): terrain distance, cloud transmittance and cloud distance. */
  dist = 1e9;
  T = 1;
  cloud = 1e9;
  static async create(plain = false, strips = 1) {
    const b2 = new Bump(65536), stack = b2.take(STACK), wtab = b2.take(8192), side = () => ({ c: b2.take(CTX), pol: b2.take(TX2 * 4 + 4e5), idp: b2.take(TX2 / 4 + 9e4), near: b2.take(TX2 / 4 + 9e4), tdp: b2.take(TX2 + 36e4), raw: b2.take(TX2 / 64 + 3e4), flt: b2.take(TX2 / 64 + 3e4), pitch: 0, lay: null });
    const s = [side(), side()], a = { out: b2.take(PX * 4 + 256), runs: b2.take(RUNS * 8), ink: b2.take(INK * 4), low: b2.take(PX * 2 + 256), row: b2.take(4096 * 4 + 256), gu: b2.take(7e4 * 4), gv: b2.take(7e4 * 4), gq: b2.take(1024 * 4), tmp: b2.take(TX2 / 4 + 9e4), ice: b2.take(ICE * 16), stage: b2.take(strips > 1 ? TX2 * 4 + 4e5 : 64), list: b2.take(4096), art: b2.take(ART), wt: wtab }, n = await nativeAsync(stack + STACK, Math.ceil((b2.at + 65536) / 65536), plain);
    weights(n, wtab);
    for (const q of s) for (const [k, v] of [[I.POL, q.pol], [I.IDP, q.near], [I.TDP, q.tdp], [I.FLT, q.flt], [I.GU, a.gu], [I.GV, a.gv], [I.GQ, a.gq], [I.WTAB, wtab]]) n.i32[(q.c >> 2) + k] = v;
    return new _Viewer(n, s, a);
  }
  /** Inner resolution of the picture as a share of the display's. */
  get scale() {
    return this.k;
  }
  get ready() {
    return this.front.lay !== null;
  }
  /** Where the pass on screen was rendered from. */
  get lay() {
    return this.front.lay;
  }
  /** Forgets the pass on screen: a new world is being loaded. */
  clear() {
    this.front.lay = null;
  }
  /** Files one worker's share of the coming pass. */
  put(s, n = 1) {
    const { u8 } = this.n, q = this.back, l = s.lay, d = new Uint8Array(s.buf), L = s.cols, st = l.stride * 4, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4;
    q.lay = l;
    const { i32, ex } = this.n, P0 = l.pitch * st;
    if (n === 1) {
      u8.set(d.subarray(0, P0), q.pol);
      q.pitch = l.pitch;
    } else {
      q.pitch = l.nC + 8;
      u8.set(d.subarray(0, P0), this.a.stage);
      i32.set(s.blocks, this.a.list >> 2);
      ex.place(this.a.stage, l.pitch, q.pol, q.pitch, l.stride, this.a.list, s.blocks.length);
    }
    for (let i = 0, c = 0; i < s.blocks.length; i += 2) {
      const a = s.blocks[i], w = s.blocks[i + 1] - a, m = w + 3 >> 2, k = w + 7 >> 3;
      u8.set(d.subarray(P0 + (c >> 2) * l.ds * 4, P0 + ((c >> 2) + m) * l.ds * 4), q.idp + (a >> 2) * l.ds * 4);
      u8.set(d.subarray(P0 + n1 + (c >> 2) * l.ds * 16, P0 + n1 + ((c >> 2) + m) * l.ds * 16), q.tdp + (a >> 2) * l.ds * 16);
      u8.set(d.subarray(P0 + n1 + n2 + (c >> 3) * l.fh, P0 + n1 + n2 + ((c >> 3) + k) * l.fh), q.raw + (a >> 3) * l.fh);
      c += w + 7 & ~7;
    }
  }
  /** Shows the pass whose last share has just arrived. */
  swap() {
    const q = this.back, l = q.lay, { i32, f32, ex } = this.n, o = q.c >> 2, fo = o + FO;
    this.back = this.front;
    this.front = q;
    i32[o + I.RB] = l.rB;
    i32[o + I.STRIDE] = l.stride;
    i32[o + I.POLE] = l.pole;
    i32[o + I.DS] = l.ds;
    i32[o + I.NC] = l.nC;
    i32[o + I.PITCH] = q.pitch;
    if (l.pole) ex.seam(q.pol, q.pitch, l.nC, l.stride);
    f32[fo + F.US] = l.uS;
    f32[fo + F.VS] = l.vS;
    f32[fo + F.AZ0] = l.az0;
    f32[fo + F.C0] = l.c0;
    ex.dilate(q.c, l.nC + 7 >> 3, l.fh, q.raw);
    ex.spread(q.idp, q.near, l.nC + 3 >> 2, l.ds, this.a.tmp);
  }
  /**
   * The world as seen from camera `p`, W x H pixels. A level above 0 works on a
   * smaller picture and stretches it smoothly, several times faster than the
   * browser would. The image aliases our memory and is valid until the next call.
   */
  render(p, W, H, level = 0, full = H) {
    const { f32, i32, ex, mem } = this.n, k = this.k = LEVEL[level], w = Math.ceil(W * k - 1e-6), h = Math.ceil(H * k - 1e-6), q = this.front, l = q.lay, fo = (q.c >> 2) + FO, gw = this.gw = Math.ceil(w / 8) + 1, gh = this.gh = Math.ceil(h / 8) + 1, gs = this.gs = gw + 3 & ~3, dx = wrapD(p[0] - l.x), dy = p[1] - l.y, dz = wrapD(p[2] - l.z);
    f32[fo + F.DX] = dx;
    f32[fo + F.DY] = dy;
    f32[fo + F.DZ] = dz;
    for (let i = 0; i < 9; i++) f32[fo + F.VB + i] = p[3 + i];
    f32[fo + F.VF] = p[P.FOC] * k;
    f32[fo + F.VW] = W * k;
    f32[fo + F.VH] = H * k;
    f32[fo + P.TM] = p[P.TM];
    f32[fo + P.HH] = p[P.HH];
    i32[(q.c >> 2) + I.OUT] = level ? this.a.low : this.a.out;
    const d = p[10] * l.pole;
    f32[fo + F.PXS] = d > 0.02 ? (W / 2 + p[P.FOC] * p[4] * l.pole / d) * k : -1e9;
    f32[fo + F.PYS] = d > 0.02 ? (H / 2 - p[P.FOC] * p[7] * l.pole / d) * k : -1e9;
    ex.grid(q.c, gw, gh, gs, dx * dx + dy * dy + dz * dz > 1e-4 ? 1 : 0);
    ex.warp(q.c, gw, gh, gs, w, h, 0);
    if (this.under) {
      this.to = { at: level ? this.a.low : this.a.out, w, h };
      this.under();
    }
    if (level) ex.grow(this.a.low, w, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
    if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g of this.glass) {
      const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full);
      if (((x1 - x0) / 16 + 2) * ((y1 - y0) / 16 + 2) < ICE) ex.frost(this.a.out, W, x0, y0, x1, y1, this.a.ice, Math.min(g[4], x1 - x0 >> 1, y1 - y0 >> 1));
    }
    if (!this.img || this.img.width !== W || this.img.height !== full) {
      this.px = new Uint8ClampedArray(mem.buffer, this.a.out, W * full * 4);
      this.img = new ImageData(this.px, W, full);
    }
    return this.img;
  }
  /** Copies a texture into our memory ahead of its first use, so no frame has to wait for it. */
  load(img) {
    const W = img.width, H = img.height, n = W * H * 4;
    if (this.texAt + n > ART) {
      this.tex.clear();
      this.texAt = 0;
      if (n > ART) return -1;
    }
    const at = this.a.art + this.texAt;
    this.texAt += n + 63 & ~63;
    this.tex.set(img, at);
    const s = ctx2d(img).getImageData(0, 0, W, H).data, o = this.n.u8;
    for (let i = 0; i < n; i += 4) {
      const q = s[i + 3];
      for (let j = 0; j < 3; j++) o[at + i + j] = Math.round(s[i + j] * q / 255);
      o[at + i + 3] = q;
    }
    return at;
  }
  /**
   * Draws `img` (or its square cell of `cell` texels at sx, sy) under the canvas matrix a b c d e f, in display
   * pixels, tinted. Same result as drawImage with a tinted copy, at the inner resolution and many times faster.
   */
  sprite(img, a, b2, c, d, e, f, R, G, B, alpha, add, cell = 0, sx = 0, sy = 0) {
    const at = this.tex.get(img) ?? this.load(img), W = img.width, H = img.height, k = this.k, t = this.to;
    if (at < 0) return;
    this.n.ex.blit(t.at, t.w, t.h, at + (sy * W + sx) * 4, W, cell || W, cell || H, this.a.wt, a * k, b2 * k, c * k, d * k, e * k, f * k, R, G, B, Math.min(256, alpha * 256), (add ? 1 : 0) | (cell ? 2 : 0));
  }
  /**
   * Bakes a painted W x H foreground (straight alpha) into the picture. Below row
   * `top` it simply stays in memory; above, it becomes runs laid over each frame.
   * Null removes it. False if it is too intricate to keep.
   */
  cockpit(d, W = 0, H = 0, top = 0) {
    this.nr = 0;
    if (!d) return true;
    const s = new Uint32Array(d.buffer, d.byteOffset, W * H), { i32, u8 } = this.n, o = this.a.out >> 2;
    let n = 0, k = 0;
    const pre = (v) => {
      const a = v >>> 24, f = (c) => Math.round(c * a / 255);
      return f(v & 255) | f(v >>> 8 & 255) << 8 | f(v >>> 16 & 255) << 16 | a << 24 | 0;
    };
    for (let y = 0; y < top; y++) for (let x = 0, r = y * W; x < W; ) {
      if (s[r + x] >>> 24 < 3) {
        x++;
        continue;
      }
      const x0 = x;
      while (x < W && s[r + x] >>> 24 >= 3) {
        if (k >= INK) return false;
        i32[(this.a.ink >> 2) + k++] = pre(s[r + x++]);
      }
      if (n >= RUNS) return false;
      i32[(this.a.runs >> 2) + n * 2] = r + x0;
      i32[(this.a.runs >> 2) + n++ * 2 + 1] = x - x0;
    }
    for (let i = top * W; i < W * H; i++) {
      const v = pre(s[i]);
      i32[o + i] = (v & 255) + 5 * (1 - (v >>> 24) / 255) | v & 16776960 | 4278190080;
    }
    void u8;
    this.nr = n;
    return true;
  }
  /** Paints rows [top, H) in one colour. */
  blank(W, H, top) {
    this.n.i32.fill(4279044357 | 0, (this.a.out >> 2) + top * W, (this.a.out >> 2) + H * W);
  }
  /** Raw pixels of the last frame, for tests outside a browser. */
  pixels(W, H) {
    return new Uint8Array(this.n.mem.buffer, this.a.out, W * H * 4);
  }
  /** What lies behind display pixel (x, y): fills dist, T and cloud. */
  probe(x, y) {
    const l = this.front.lay;
    if (!l) return;
    const { f32 } = this.n, i = clamp(x * this.k / 8 | 0, 0, this.gw - 1), j = clamp(y * this.k / 8 | 0, 0, this.gh - 1), g = j * this.gs + i, u = f32[(this.a.gu >> 2) + g], v = f32[(this.a.gv >> 2) + g];
    const m = clamp((l.pole ? (u % l.nC + l.nC) % l.nC : u) / 4, 0, (l.nC >> 2) - 1) | 0, r = clamp(v / 4, 0, l.ds - 2) | 0, o = (this.front.tdp >> 2) + (m * l.ds + r) * 4;
    this.dist = f32[o] || 1e9;
    this.T = f32[o + 1];
    this.cloud = f32[o + 2];
  }
  /** How far the view axis has turned past what the pass covers, radians; 0 while it is inside. */
  outside(p) {
    const l = this.front.lay;
    if (!l || l.pole) return 0;
    const u = (l.az0 + wrapPi(Math.atan2(p[9], -p[11]) - l.az0)) * l.uS - l.c0;
    return Math.max(0, -u, u - l.nC) / l.uS;
  }
};

// lib.ts
globalThis.ImageData = class {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
  data;
  width;
  height;
};
var D = deserialize(readFileSync("/tmp/qa/hb/world.bin"));
var strip = new Strip(null, 0, process.env.PLAIN === "1");
strip.take(D.parts);
applySun(strip.n, D.sun);
strip.worldReady();
strip.sunReady();
strip.lightReady();
strip.setSky(D.pack.lut);
var viewer = await Viewer.create(process.env.PLAIN === "1", 1);
function cam(x, y, z, yaw, pitch, roll = 0, W = 1280, H = 720, foc = 0.74, q = 0.9, gr = 0.0145, sh = 0.18) {
  const env = new Env();
  env.setWeather(0, true);
  env.tod = 8.4;
  env.todAuto = false;
  env.sky = D.pack;
  env.tick(0, 8.4, 0, 20260);
  env.locate(D.climate, x, z);
  const p = new Float64Array(P.SIZE), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
  for (let i = 0; i < 3; i++) {
    p[3 + i] = r0[i] * cr + u0[i] * sr;
    p[6 + i] = u0[i] * cr - r0[i] * sr;
    p[9 + i] = f[i];
  }
  p[0] = x;
  p[1] = y;
  p[2] = z;
  p[P.FOC] = foc * W;
  p[P.W] = W;
  p[P.H] = H;
  env.fill(p, 0, y, f);
  p[P.GR] = gr;
  p[P.CS] = W * q > 1300 ? 6 : 4;
  p[P.Q] = q;
  p[P.FAR] = 42e3;
  p[P.SH] = sh;
  return p;
}
function pass(p, views2) {
  const v = views2 ?? Float64Array.from([...p.subarray(3, 12), p[P.FOC]]);
  const t = performance.now();
  strip.begin({ id: 1, p, views: v, sky: null, bloom: null, i: 0, n: 1 });
  while (!strip.step(Infinity)) ;
  const s = strip.finish(null), ms = performance.now() - t;
  viewer.put(s, 1);
  viewer.swap();
  return { ms, tx: s.tx, lay: s.lay };
}

// prof.ts
var out = [];
for (const reg of [14, 6, 0, 4, 7]) for (const dy of [260, 1200]) {
  const x = D.spawn[reg * 2], z = D.spawn[reg * 2 + 1], y = Math.max(30, D.height[((z / 24 | 0) & 2047) * 2048 + ((x / 24 | 0) & 2047)] / 16 - 420) + dy;
  let b2 = 1e9, tx = 0;
  for (let i = 0; i < 7; i++) {
    const r = pass(cam(x + i * 20, y, z, 0.6, -0.08));
    if (i > 1) b2 = Math.min(b2, r.ms);
    tx = r.tx;
  }
  out.push(`${reg}/${dy}: ${b2.toFixed(0)}ms ${(b2 * 1e6 / tx).toFixed(0)}ns/tx`);
}
console.log(out.join("  "));
