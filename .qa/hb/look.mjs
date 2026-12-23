// <define:import.meta.env>
var define_import_meta_env_default = {};

// lib.ts
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize } from "node:v8";
import { deflateSync } from "node:zlib";

// ../../../home/user/sandbox/src/game/config.ts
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

// ../../../home/user/sandbox/src/game/math.ts
var TAU = Math.PI * 2;
var DEG = Math.PI / 180;
function clamp(x2, a2, b3) {
  return x2 < a2 ? a2 : x2 > b3 ? b3 : x2;
}
function smooth(a2, b3, x2) {
  let t = (x2 - a2) / (b3 - a2);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}
function wrapPi(a2) {
  a2 = a2 % TAU;
  return a2 > Math.PI ? a2 - TAU : a2 < -Math.PI ? a2 + TAU : a2;
}
function wrapD(d) {
  return d - WORLD * Math.round(d / WORLD);
}
function wrapW(x2) {
  x2 = x2 % WORLD;
  return x2 < 0 ? x2 + WORLD : x2;
}
function ease(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}
function mulberry(seed) {
  let a2 = seed >>> 0;
  return () => {
    a2 = a2 + 1831565813 >>> 0;
    let t = a2;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ../../../home/user/sandbox/src/game/atmosphere.ts
var SA = 33;
var SE = 72;
function skyRow(el) {
  const e = clamp(el / (Math.PI / 2), -1, 1);
  const s2 = e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
  return (s2 * 0.5 + 0.5) * (SE - 1);
}

// ../../../home/user/sandbox/src/game/biomes.ts
var NB = 20;
var b = (name, short, climate, cat, sw, at, TMCGL, isa, hum, dust, water, x2 = {}) => ({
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
  ...x2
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
  let s2 = 0;
  for (let k2 = 0, o = col; k2 < NB; k2++, o += BF.SIZE) if (w[k2] > 2e-3) s2 += w[k2] * BLUT[o];
  return s2;
}
var CLW = NB + 2;

// ../../../home/user/sandbox/src/game/worldgen.ts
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

// ../../../home/user/sandbox/src/game/env.ts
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
  const e = useMoon ? moonEl : el, a2 = useMoon ? az + Math.PI : az;
  return { el, az, moonEl, moonI: 0.05 * smooth(-1.2 * DEG, -9 * DEG, el), useMoon, dir: [Math.sin(a2) * Math.cos(e), Math.sin(e), -Math.cos(a2) * Math.cos(e)] };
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
      const k2 = Math.floor(this.clock / WEATHER_SECONDS);
      const seq = [1, 0, 3, 1, 2, 4, 0, 5];
      this.weather = k2 === 0 ? weather0 : seq[(k2 + seed % 8) % 8];
    }
    const t = WEATHERS[this.weather], a2 = ease(0.42, dt), w = this.w;
    w.cover += (t.cover - w.cover) * a2;
    w.dens += (t.dens - w.dens) * a2;
    w.base += (t.base - w.base) * a2;
    w.top += (t.top - w.top) * a2;
    w.cirrus += (t.cirrus - w.cirrus) * a2;
    w.haze += (t.haze - w.haze) * a2;
    w.mist += (t.mist - w.mist) * a2;
    w.rain += (t.rain - w.rain) * a2;
    w.snow += (t.snow - w.snow) * a2;
    w.storm += (t.storm - w.storm) * a2;
    w.turb += (t.turb - w.turb) * a2;
    w.wet += (t.wet - w.wet) * a2;
    w.wind += (t.wind - w.wind) * a2;
    this.windX = this.clock * 9 % (WORLD / 2);
    this.windZ = this.clock * 4 % (WORLD / 2);
    this.sun = sunState(this.tod);
  }
  /** Sample climate at a position into biome[], temp and humidity. */
  locate(climate, x2, z2) {
    const u = wrapW(x2) / WORLD * CL, v = wrapW(z2) / WORLD * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m = CL - 1;
    const a2 = ((j & m) * CL + (i & m)) * CLW, b3 = ((j & m) * CL + (i + 1 & m)) * CLW, c = ((j + 1 & m) * CL + (i & m)) * CLW, d = ((j + 1 & m) * CL + (i + 1 & m)) * CLW;
    let s2 = 0;
    for (let k2 = 0; k2 < NB; k2++) {
      const w = (climate[a2 + k2] * (1 - fu) + climate[b3 + k2] * fu) * (1 - fv) + (climate[c + k2] * (1 - fu) + climate[d + k2] * fu) * fv;
      this.biome[k2] = w;
      s2 += w;
    }
    for (let k2 = 0; k2 < NB; k2++) this.biome[k2] /= s2 || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a2 + NB] * (1 - fu) + climate[b3 + NB] * fu) * (1 - fv) + (climate[c + NB] * (1 - fu) + climate[d + NB] * fu) * fv) / 255;
  }
  /** Mie multiplier requested for the sky table. */
  mie() {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }
  fill(p, dt, camY, fwd) {
    const s2 = this.sky, w = this.w, sun = this.sun;
    if (!s2) return;
    const lum = (c) => c[0] * 0.25 + c[1] * 0.65 + c[2] * 0.1;
    const over = smooth(0.62, 0.86, w.cover), under = 1 - smooth(w.base + 200, w.top, camY), oc = over * under;
    const dir = sun.dir, look = Math.max(0, fwd[0] * dir[0] + fwd[1] * dir[1] + fwd[2] * dir[2]);
    const key = 0.2 * (lum(s2.sun) * Math.max(0.16, dir[1]) + lum(s2.amb));
    const target = clamp(0.37 / Math.pow(key + 4e-4, 0.56) * (1 - 0.26 * Math.pow(look, 6) * (sun.useMoon ? 0 : 1) * (1 - oc)) * (1 + 0.75 * smooth(-0.55, -0.95, fwd[1]) * smooth(0.75, 0.15, dir[1])), 0.3, 15);
    this.exposure += (target - this.exposure) * (dt <= 0 ? 1 : ease(1.5, dt));
    const ex = this.exposure, dim = 1 - 0.38 * oc - 0.2 * w.storm * under;
    const g2 = lum(s2.amb), ds = 0.7 * oc;
    p[P.LD] = dir[0];
    p[P.LD + 1] = dir[1];
    p[P.LD + 2] = dir[2];
    const fl = this.flash;
    for (let k2 = 0; k2 < 3; k2++) {
      p[P.LC + k2] = s2.sun[k2] * ex * (1 - 0.3 * over);
      p[P.AM + k2] = (s2.amb[k2] * (1 - ds) + g2 * [0.97, 1, 1.04][k2] * ds) * ex * dim * 2.2 + fl * [0.62, 0.68, 0.85][k2];
      p[P.AG + k2] = (s2.sun[k2] * Math.max(0, dir[1]) + s2.amb[k2]) * 0.16 * ex;
      p[P.CC + k2] = s2.cloudSun[k2] * ex;
      p[P.FG + k2] = 1 - 0.42 * oc - 0.24 * w.storm * under + fl * 0.35;
      p[P.FP + k2] = this.flashPos[k2];
    }
    const bm = this.biome, bounce = blend(bm, BF.BOUNCE), day = smooth(-2 * DEG, 14 * DEG, sun.el) * (1 - oc);
    for (let k2 = 0; k2 < 3; k2++) {
      p[P.AM + k2] = p[P.AM + k2] * (1 + [-0.04, 0, 0.055][k2] * day) + p[P.AG + k2] * bounce;
      p[P.LC + k2] *= 1 + [0.09, 0.02, -0.05][k2] * (1 - over);
      p[P.FG + k2] *= 1 + (blend(bm, BF.HR + k2) - 1) * 0.9;
    }
    const am = lum(p.subarray(P.AM, P.AM + 3));
    for (let k2 = 0; k2 < 3; k2++) p[P.AM + k2] = (p[P.AM + k2] + (am * [1.02, 1, 1.04][k2] - p[P.AM + k2]) * 0.46 * day) * (1 + 0.2 * day);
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
    for (let k2 = 0; k2 < 3; k2++) {
      p[P.DV + k2] = dir[k2];
      p[P.DC + k2] = s2.sun[k2] * ex * dk;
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
    for (let k2 = 0; k2 < 3; k2++) p[P.DP + k2] = blend(bm, BF.SR + k2);
  }
};

// ../../../home/user/sandbox/src/game/native.gen.ts
var I = { "HM": 0, "AL": 7, "EM": 14, "MT": 21, "DET": 28, "BLM": 31, "BN": 32, "BC": 33, "WAVES": 34, "WISP": 35, "MAXC": 36, "LGT": 37, "BX": 39, "TONE": 40, "WTAB": 41, "BY": 42, "BW": 43, "LUT": 44, "RCL": 45, "MXF": 46, "STEP": 48, "GRX": 49, "LEV": 50, "GLV": 51, "GRZ": 52, "SLOPE": 53, "COSR": 54, "SECR": 55, "FOG": 56, "COLA": 57, "ROWLO": 58, "ROWHI": 59, "ROWT": 60, "DEP": 61, "FLAG": 62, "WI": 63, "WH": 64, "WW": 65, "COL": 66, "WF": 67, "WS": 68, "CT": 69, "CZ": 70, "SK": 71, "EROW": 72, "EFR": 73, "RE": 74, "CLD": 75, "CLZ": 76, "SKY": 77, "POL": 78, "IDP": 79, "TDP": 80, "K": 81, "CS": 82, "RL0": 83, "NR": 84, "RB": 85, "STRIDE": 86, "NL": 87, "POLE": 88, "DS": 89, "NC": 90, "CELA": 91, "CLO": 92, "CHI": 93, "SKYE": 94, "HZE": 95, "GU": 96, "GV": 97, "GQ": 98, "OUT": 99, "VOL": 100, "OCC": 103, "THR": 104, "AMB": 105, "CIR": 106, "GC": 107, "GZ": 108, "GM": 109, "GS": 110, "GJ0": 111, "GNJ": 112, "GR0": 113, "GNR": 114, "GNA": 115, "GAZ": 116, "GSL": 117, "MWAY": 118, "GEN": 119, "TMPC": 120, "RAYS": 121, "BH": 122, "FLT": 123, "PITCH": 122, "W1": 124, "W2": 125, "WY": 126, "LC": 127 };
var F = { "VS": 124, "US": 125, "HMAX": 126, "AZ0": 127, "C0": 128, "HZI": 129, "HZF": 130, "HZT": 131, "DX": 132, "DY": 133, "DZ": 134, "VB": 135, "VF": 144, "VW": 145, "VH": 146, "GDX": 147, "GDY": 148, "GDZ": 149, "GUS": 150, "GVS": 151, "PXS": 152, "PYS": 153, "MWK": 154, "GEX": 155, "JB": 124, "JBOX": 172, "JFOC": 177, "JCX": 178, "JCY": 179, "JSUN": 180, "JLOD": 183, "JX": 184 };
var SIMD = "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";
var SCALAR = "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";

// ../../../home/user/sandbox/src/game/native.ts
var bytes = (s2) => {
  const t = atob(s2), b3 = new Uint8Array(t.length);
  for (let i = 0; i < b3.length; i++) b3[i] = t.charCodeAt(i);
  return b3;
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
  const b3 = new Bump(65536), lv = (size, n = N, c = LEVELS) => Array.from({ length: c }, (_, l) => b3.take((n >> l) * (n >> l) * size));
  const m = {
    hm: lv(2),
    al: lv(4),
    em: lv(1),
    mt: lv(1),
    det: [b3.take(349536), b3.take(349536), b3.take(349536)],
    waves: b3.take(65536 * 4),
    wisp: b3.take(65536),
    cir: b3.take(65536),
    maxC: b3.take(128 * 128 * 4),
    mxf: b3.take(512 * 512 * 4),
    lgt: [b3.take(LN * LN * CH), b3.take(LN * LN * CH / 4)],
    vol: [b3.take(CF * CF * CH), b3.take(CN * CN * CH), b3.take(CN * CN * CH / 4)],
    occ: b3.take(LN * LN),
    tone: b3.take(8192),
    wtab: b3.take(256 * 32),
    w1: b3.take(65536 * 16),
    w2: b3.take(65536 * 16),
    sky: Array.from({ length: SKY_BUFS }, () => ({ g: b3.take(SKY_CELLS * 16), z: b3.take(SKY_CELLS * 4), rcl: b3.take(MIRROR * RN * 16) })),
    end: 0
  };
  m.end = b3.take(0);
  return m;
})();
var memoryPages = (strips, own) => Math.ceil((MAP.end + (own ? 1 : strips) * STRIP_MEM + SKY_MEM + 65536) / 65536);
var views = (m, ex, simd) => {
  const b3 = m.buffer;
  return { mem: m, ex, simd, f32: new Float32Array(b3), f64: new Float64Array(b3), i32: new Int32Array(b3), u16: new Uint16Array(b3), u8: new Uint8Array(b3) };
};
async function nativeAsync(stackTop, pages, plain = false) {
  const m = new WebAssembly.Memory({ initial: pages, maximum: pages });
  for (const [code, simd] of [[SIMD, true], [SCALAR, false]]) {
    if (simd && (plain || !WebAssembly.validate(bytes(SIMD)))) continue;
    try {
      const r2 = await WebAssembly.instantiate(bytes(code), { env: { memory: m } }), ex = r2.instance.exports;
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
    for (let i = 8; i < 400; i++) if (key.every((v, k2) => code[i + k2] === v)) {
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
  sun.forEach((s2, l) => {
    const u = n.u8;
    for (let i = 0, o = MAP.al[l] + 3; i < s2.length; i++, o += 4) u[o] = s2[i];
  });
}
function constants(n, tone) {
  toneTable(n, MAP.tone, tone);
  weights(n, MAP.wtab);
  for (const k2 of MAP.sky) for (let i = 0; i < MIRROR * RN; i++) {
    n.f32.fill(0, k2.rcl / 4 + i * 4, k2.rcl / 4 + i * 4 + 3);
    n.f32[k2.rcl / 4 + i * 4 + 3] = 1;
  }
}
function toneTable(n, at, tone) {
  for (let i = 0; i < 4096; i++) n.u16[(at >> 1) + i] = Math.min(65280, Math.round(tone(2 ** ((i >> 8) - 12) * (1 + ((i & 255) + 0.5) / 256)) * 256));
}
function weights(n, at) {
  const s2 = new Int16Array(n.mem.buffer, at, 256 * 16);
  for (let v = 0; v < 16; v++) for (let u = 0; u < 16; u++) {
    const o = (v << 4 | u) * 16, w3 = u * v, w2 = (u << 4) - w3, w1 = (v << 4) - w3, w0 = 256 - w1 - w2 - w3;
    for (let k2 = 0; k2 < 4; k2++) {
      s2[o + k2] = w0;
      s2[o + 4 + k2] = w1;
      s2[o + 8 + k2] = w2;
      s2[o + 12 + k2] = w3;
    }
  }
}

// ../../../home/user/sandbox/src/game/cpuCore.ts
var BIAS = 2 * N;
var FB = 14;
var BIN = 300;
var TX = 22e5;
var film = (x2) => {
  x2 *= 0.92;
  let y2 = x2 * (2.51 * x2 + 0.03) / (x2 * (2.43 * x2 + 0.59) + 0.14);
  y2 = y2 < 0 ? 0 : y2 > 1 ? 1 : y2;
  return (y2 <= 31308e-7 ? y2 * 12.92 : 1.055 * Math.pow(y2, 1 / 2.4) - 0.055) * 255;
};
var curve = (x2) => Math.round(film(x2));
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
  const r2 = mulberry(4021), s2 = new Float32Array(NS * 5), c = Math.cos(GT), n = Math.sin(GT);
  for (let i = 0; i < NS; i++) {
    const g2 = i % 3 === 0, a2 = r2() * 6.2832;
    let z2 = g2 ? (r2() + r2() + r2() - 1.5) * 0.3 : r2() * 2 - 1;
    const q = Math.sqrt(1 - z2 * z2), x2 = q * Math.cos(a2);
    let y2 = q * Math.sin(a2);
    if (g2) {
      const t = y2 * c - z2 * n;
      z2 = y2 * n + z2 * c;
      y2 = t;
    }
    s2[i * 5] = x2;
    s2[i * 5 + 1] = y2;
    s2[i * 5 + 2] = z2;
    s2[i * 5 + 3] = 0.13 + 0.87 * r2() ** 6;
    s2[i * 5 + 4] = r2();
  }
  return s2;
})();
var MARIA = [-0.35, 0.35, 0.42, 0.3, 0.25, 0.42, 0.3, 0.26, -0.55, -0.1, 0.36, 0.24, 0.45, 0.02, 0.26, 0.22, -0.1, -0.35, 0.3, 0.14];
var vmap = (s2) => s2 > 1 ? 2 - 1 / s2 : s2 < -1 ? -2 - 1 / s2 : s2;
function bind(n, c) {
  const w = n.i32, o = c >> 2, set = (k2, a2) => a2.forEach((v, i) => {
    w[o + k2 + i] = v;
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
  w[o + I.MXF] = MAP.mxf;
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
    const base = MAP.end + index * STRIP_MEM, b3 = this.room = new Bump(base, base + STRIP_MEM), stack = b3.take(STACK);
    this.n = native(mem, stack + STACK, plain);
    const f = (k2) => b3.take(k2 * 4), g2 = (k2) => b3.take(k2 * 16), R = 9100;
    const a2 = this.a = {
      c: b3.take(CTX),
      step: f(1024),
      lev: b3.take(1024),
      glv: b3.take(1024),
      grx: f(R),
      grz: f(R),
      slope: f(R),
      cosr: f(R),
      secr: f(R),
      fog: g2(FB + 1),
      cola: g2(8400),
      rowT: f(8400),
      dep: f(R),
      flag: b3.take(R),
      wi: f(R),
      wh: f(R),
      ww: f(R),
      wy: f(R),
      col: g2(R),
      wf: f(R),
      ws: f(R),
      ct: g2(2400),
      cz: f(4800),
      sk: g2(2400),
      erow: f(128),
      efr: f(128),
      re: f(32),
      sky: g2(TX / 16 + 8e3),
      cela: g2(2200),
      clo: f(2200),
      chi: f(2200),
      skye: f(2400),
      hze: f(2400),
      lut: g2(SA * SE),
      pol: b3.take(TX * 4),
      idp: b3.take(TX / 4 + 8e4),
      tdp: b3.take(TX + 32e4),
      flt: b3.take(TX / 64 + 2e4),
      cld: g2(TX / 16 + 8e3),
      clz: f(TX / 8 + 16e3),
      lo: f(8400),
      hi: f(8400),
      bn: g2(BINX * BINY),
      bc: f(BINX * BINY),
      blm: g2(BINX * BINY),
      rows: b3.take(TX * 4 + 9e3 * 40)
    };
    constants(this.n, film);
    bind(this.n, a2.c);
    const w = this.n.i32, S = [[I.STEP, a2.step], [I.LEV, a2.lev], [I.GLV, a2.glv], [I.GRX, a2.grx], [I.GRZ, a2.grz], [I.SLOPE, a2.slope], [I.COSR, a2.cosr], [I.SECR, a2.secr], [I.FOG, a2.fog], [I.COLA, a2.cola], [I.TMPC, a2.rowT], [I.DEP, a2.dep], [I.FLAG, a2.flag], [I.WI, a2.wi], [I.WH, a2.wh], [I.WW, a2.ww], [I.WY, a2.wy], [I.COL, a2.col], [I.WF, a2.wf], [I.WS, a2.ws], [I.CT, a2.ct], [I.CZ, a2.cz], [I.SK, a2.sk], [I.EROW, a2.erow], [I.EFR, a2.efr], [I.RE, a2.re], [I.SKY, a2.sky], [I.CELA, a2.cela], [I.CLO, a2.clo], [I.CHI, a2.chi], [I.SKYE, a2.skye], [I.HZE, a2.hze], [I.LUT, a2.lut], [I.POL, a2.pol], [I.IDP, a2.idp], [I.TDP, a2.tdp], [I.FLT, a2.flt], [I.CLD, a2.cld], [I.CLZ, a2.clz], [I.ROWLO, a2.lo], [I.ROWHI, a2.hi], [I.BN, a2.bn], [I.BC, a2.bc], [I.RCL, MAP.sky[0].rcl]];
    for (const [k2, v] of S) w[(a2.c >> 2) + k2] = v;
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
  groundAt(x2, z2) {
    const u = x2 / TEXEL + BIAS, v = z2 / TEXEL + BIAS, i = u | 0, j = v | 0, fx = u - i, fy = v - j, m = N - 1, h = this.n.u16, o = MAP.hm[0] >> 1;
    const x0 = i & m, x1 = i + 1 & m, y0 = j & m, y1 = j + 1 & m, X0 = (x0 & -8) << 2 | x0 & 7, X1 = (x1 & -8) << 2 | x1 & 7, Y0 = (y0 & -4) << LOGN | (y0 & 3) << 3, Y1 = (y1 & -4) << LOGN | (y1 & 3) << 3;
    const a2 = h[o + (Y0 | X0)], b3 = h[o + (Y0 | X1)], c = h[o + (Y1 | X0)], d = h[o + (Y1 | X1)], y2 = (a2 + (b3 - a2) * fx + (c + (d - c) * fx - a2 - (b3 - a2) * fx) * fy) * H_SCALE - H_OFF;
    return y2 < 0 ? 0 : y2;
  }
  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p, out) {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x2 = Math.floor(p[0] / TEXEL / 16) & m, y2 = Math.floor(p[2] / TEXEL / 16) & m;
    const v = this.n.i32[(MAP.al[l] >> 2) + ((y2 & -4) << sh | (y2 & 3) << 2 | (x2 & -4) << 2 | x2 & 3)], wet = this.n.u16[(MAP.hm[l] >> 1) + ((y2 & -4) << sh | (y2 & 3) << 3 | (x2 & -8) << 2 | x2 & 7)] * H_SCALE < H_OFF, up = Math.max(0.05, p[P.LD + 1]);
    for (let k2 = 0; k2 < 3; k2++) {
      const li = p[P.LC + k2] * up + p[P.AM + k2];
      out[k2] = wet ? (p[P.DP + k2] * 1.6 + 0.012) * li + p[P.AM + k2] * 0.09 : SQ[v >>> k2 * 8 & 255] * li;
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
    for (let k2 = 0; k2 < nv; k2++) {
      const v = views2.subarray(k2 * 10, k2 * 10 + 10), f = v[9];
      for (let b3 = 0; b3 <= 4; b3++) for (let i = 0; i <= 4; i++) {
        const X = (i / 4 - 0.5) * W, Y = (0.5 - b3 / 4) * H, dx = v[6] * f + v[0] * X + v[3] * Y, dy2 = v[7] * f + v[1] * X + v[4] * Y, dz = v[8] * f + v[2] * X + v[5] * Y, h = dx * dx + dz * dz;
        cm = Math.max(cm, h / (h + dy2 * dy2));
      }
      for (let s2 = -1; s2 <= 1; s2 += 2) {
        const d = v[7] * s2;
        if (d > 0.02) {
          const sx = hw + f * v[1] * s2 / d, sy = hh - f * v[4] * s2 / d;
          if (sx > -28 && sx < W + 28 && sy > -28 && sy < H + 28) pole = s2;
        }
      }
    }
    cm = Math.sqrt(cm);
    cm = pole ? Math.max(0.22, cm * 0.84) : cm > 0.97 ? 1 : Math.max(0.2, cm);
    const B = 32, mg = 20, gw = Math.ceil((W + mg * 2) / B) + 1, gh = Math.ceil((H + mg * 2) / B) + 1, U = new Float32Array(gw * gh * nv), V = new Float32Array(gw * gh * nv), snap = (x2) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x2) * 32) / 32)));
    q.pole = pole;
    q.az0 = pole ? 0 : Math.atan2(views2[6], -views2[8]);
    let u0 = 1e9, u1 = -1e9;
    for (let k2 = 0, o2 = 0; k2 < nv; k2++) {
      const v = views2.subarray(k2 * 10, k2 * 10 + 10), g2 = v[9];
      for (let b3 = 0; b3 < gh; b3++) for (let i = 0; i < gw; i++, o2++) {
        const X = Math.min(W + mg, i * B - mg) - hw, Y = hh - Math.min(H + mg, b3 * B - mg), dx = v[6] * g2 + v[0] * X + v[3] * Y, dy2 = v[7] * g2 + v[1] * X + v[4] * Y, dz = v[8] * g2 + v[2] * X + v[5] * Y, h = Math.sqrt(dx * dx + dz * dz) + 1e-6, u = wrapPi(Math.atan2(dx, -dz) - q.az0);
        U[o2] = u;
        V[o2] = vmap(dy2 / h);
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
        for (let k2 = 0; k2 < nv; k2++) {
          const v = views2.subarray(k2 * 10, k2 * 10 + 10), d0 = v[7] * pole, px = d0 > 0.02 ? hw + v[9] * v[1] * pole / d0 : -1e9, py = d0 > 0.02 ? hh - v[9] * v[4] * pole / d0 : -1e9;
          for (let b3 = 0; b3 < gh - 1; b3++) for (let i = 0; i < gw - 1; i++) {
            const o2 = k2 * gw * gh + b3 * gw + i, a2 = U[o2];
            let e = U[o2 + 1], c = U[o2 + gw], d = U[o2 + gw + 1];
            if (pole) {
              e = a2 + wrapPi(e - a2);
              c = a2 + wrapPi(c - a2);
              d = a2 + wrapPi(d - a2);
            }
            let l = Math.floor((Math.min(a2, e, c, d) + q.az0) * uS2) - q.c0 - 2, h = Math.floor((Math.max(a2, e, c, d) + q.az0) * uS2) - q.c0 + 3;
            let r0 = Math.floor((Math.min(V[o2], V[o2 + 1], V[o2 + gw], V[o2 + gw + 1]) + 2) * vS) - 4, r1 = Math.floor((Math.max(V[o2], V[o2 + 1], V[o2 + gw], V[o2 + gw + 1]) + 2) * vS) + 5;
            if (pole) {
              const X = i * B - mg, Y = b3 * B - mg;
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
    for (let k2 = 0; k2 < nL; k2++) {
      let l = 1 << 29, h = -1;
      for (let n = -CS; n <= CS; n++) {
        let c = k2 * CS + n;
        if (pole) c = (c % nC + nC) % nC;
        else if (c < 0 || c >= nC) continue;
        if (i32[lo + c] < l) l = i32[lo + c];
        if (i32[hi + c] > h) h = i32[hi + c];
      }
      const az = (k2 * CS + c0) / uS, t = (az % 6.283185307 + 6.283185307) % 6.283185307;
      i32[clo + k2] = h < 0 ? 0 : Math.max(rl0, Math.floor(l / CS));
      i32[chi + k2] = h < 0 ? -1 : Math.min(rl0 + NR - 1, Math.ceil(h / CS) + 1);
      f32[ce + k2 * 4] = Math.sin(az);
      f32[ce + k2 * 4 + 1] = Math.cos(az);
      f32[ce + k2 * 4 + 2] = ia(az);
      f32[ce + k2 * 4 + 3] = t;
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
    for (let k2 = 0; k2 < bw; k2++) {
      const c = ((x0 + k2) % BINX + BINX) % BINX * BINY;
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
    const { f32, f64, i32, u8 } = this.n, q = this.lay, p = this.p, a2 = this.a, g2 = p[P.GR], CY = p[1], sl = a2.slope >> 2, co = a2.cosr >> 2, se = a2.secr >> 2, { vS } = q, { RT, CS } = this;
    const agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k2 = 0; k2 < 1024; k2++) {
      const d = ((k2 + 0.5) / 4.6) ** 2, foot = Math.max(d / vS, Math.min(d * d / (agl * vS), d * 0.05) * 0.4), l = Math.log2(foot / TEXEL) + 0.35, t = d * g2;
      f32[(a2.step >> 2) + k2] = Math.max(2.4, d * g2 * 0.45);
      u8[a2.lev + k2] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
      u8[a2.glv + k2] = t < 145 ? 0 : t < 310 ? 1 : 2;
    }
    const mh = p[P.MH], eR = Math.exp(-CY / 8e3), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b3 = 0; b3 <= FB; b3++) {
      const h = b3 * BIN, d = CY - h, z2 = Math.abs(d) < 2, r2 = z2 ? eR : 8e3 * (Math.exp(-h / 8e3) - eR) / d, m = (z2 ? eM : 1500 * (Math.exp(-h / 1500) - eM) / d) * p[P.FM] + (z2 ? eF : mh * (Math.exp(-h / mh) - eF) / d) * p[P.MI];
      for (let c = 0; c < 3; c++) f32[(a2.fog >> 2) + b3 * 4 + c] = p[P.FR + c] * r2 + m;
    }
    for (let r2 = 0; r2 <= RT + 1; r2++) {
      let v = r2 / vS - 2;
      v = v > 1.9995 ? 1.9995 : v < -1.9995 ? -1.9995 : v;
      const s2 = v > 1 ? 1 / (2 - v) : v < -1 ? -1 / (2 + v) : v, h = Math.sqrt(1 + s2 * s2);
      f32[sl + r2] = s2;
      f32[se + r2] = h;
      f32[co + r2] = 1 / h;
    }
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / CS) + 2); i < n; i++) {
      const s2 = f32[sl + Math.min(RT, i * CS)];
      f32[(a2.skye >> 2) + i] = skyRow(Math.atan(s2));
      f32[(a2.hze >> 2) + i] = p[P.OC] * Math.exp(-Math.abs(s2) * 8);
    }
    for (let i = 0; i < 32; i++) {
      const t = i / 31, v = 2 * t * t;
      f32[(a2.re >> 2) + i] = skyRow(Math.atan(v > 1 ? 1 / Math.max(5e-4, 2 - v) : v));
    }
    const o = a2.c >> 2, fo = o + FO, w = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    f64[a2.c + DO >> 3] = p[0] / TEXEL + BIAS;
    f64[(a2.c + DO >> 3) + 1] = p[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS;
    f32[fo + F.US] = q.uS;
    f32[fo + F.HMAX] = this.hMax;
    f32[fo + F.AZ0] = q.az0;
    f32[fo + F.C0] = q.c0;
    f32[fo + F.HZI] = hI;
    f32[fo + F.HZF] = hz - hI;
    f32[fo + F.HZT] = 0.4 * Math.min(1, p[P.MI] * 2500);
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
      const b3 = MAP.sky[sky.buf];
      w[o + I.GC] = b3.g;
      w[o + I.GZ] = b3.z;
      w[o + I.RCL] = b3.rcl;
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
    const q = this.lay, a2 = this.a, ex = this.n.ex, p = this.p, o = a2.c >> 2, t0 = performance.now(), dv = p[P.DV + 1], rad = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, dv * dv))), sun = p[P.DC] > 0.01, dA = Math.atan2(p[P.DV], -p[P.DV + 2]);
    let left = true;
    while (left && this.at * BLOCK < q.nC) {
      const c0 = this.at * BLOCK, c1 = Math.min(q.nC, c0 + BLOCK);
      if (this.col < 0) {
        ex.cells(a2.c, c0 / this.CS | 0, Math.min(this.nL, Math.ceil(c1 / this.CS) + 1));
        if (q.pole && c1 === q.nC && c0 > 0) ex.cells(a2.c, 0, 1);
        this.n.i32[o + I.LC] = this.local - c0;
        this.col = c0;
      }
      while (left && this.col < c1) {
        const c = this.col, near = sun && Math.abs(wrapPi(wrapPi((c + 4 + q.c0) / q.uS) - dA)) < rad + 8 / q.uS, e = Math.min(c1, c + (near ? 1 : 8));
        ex.columns(a2.c, c, e);
        if (near) this.disc(c);
        this.col = e;
        left = performance.now() < until;
      }
      if (this.col >= c1) {
        const l = this.local, n = c1 - c0;
        if (this.ns) this.stars(c0, c1);
        if (p[P.SH] > 0) ex.sharp(a2.c, l, l + n, Math.round(p[P.SH] * 64));
        ex.flatmap(a2.c, l, l + n, 3);
        this.blocks.push(c0, c1);
        this.local += n + 7 & ~7;
        this.at += j.n;
        this.col = -1;
        const lo = a2.lo >> 2, hi = a2.hi >> 2;
        for (let c = c0; c < c1; c++) this.texels += Math.max(0, this.n.i32[hi + c] - this.n.i32[lo + c] + 1);
      }
    }
    this.spent += performance.now() - t0;
    return this.at * BLOCK >= q.nC;
  }
  /** Packs the finished share for the page, into `buf` if it is big enough. */
  finish(buf) {
    const q = this.lay, a2 = this.a, { u8, f32 } = this.n, L = this.local, pitch2 = L + 8, n0 = pitch2 * q.stride * 4, n1 = (L >> 2) * q.ds * 4, n2 = n1 * 4, n3 = (L >> 3) * q.fh, all = n0 + n1 + n2 + n3;
    this.job = null;
    if (!buf || buf.byteLength < all) buf = new ArrayBuffer(Math.ceil(all * 1.25 / 64) * 64);
    this.n.ex.turn(a2.pol, q.stride, L, a2.rows, pitch2);
    const d = new Uint8Array(buf);
    d.set(u8.subarray(a2.rows, a2.rows + n0));
    d.set(u8.subarray(a2.idp, a2.idp + n1), n0);
    d.set(u8.subarray(a2.tdp, a2.tdp + n2), n0 + n1);
    d.set(u8.subarray(a2.flt, a2.flt + n3), n0 + n1 + n2);
    const [x2, y2, w, h] = this.bin, b3 = new Float32Array(w * h * 5), bn = a2.bn >> 2, bc = a2.bc >> 2;
    for (let i = 0, k2 = 0; i < w; i++) {
      const c = ((x2 + i) % BINX + BINX) % BINX * BINY + y2;
      for (let r2 = 0; r2 < h; r2++, k2 += 5) {
        const s2 = bn + (c + r2) * 4;
        b3[k2] = f32[s2];
        b3[k2 + 1] = f32[s2 + 1];
        b3[k2 + 2] = f32[s2 + 2];
        b3[k2 + 3] = f32[s2 + 3];
        b3[k2 + 4] = f32[bc + c + r2];
      }
    }
    return { lay: { ...q, pitch: pitch2 }, blocks: Int32Array.from(this.blocks), cols: L, buf, bins: { x: x2, y: y2, w, h, d: b3 }, ms: this.spent, tx: this.texels };
  }
  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  disc(n) {
    const { f32, i32 } = this.n, q = this.lay, a0 = this.a, p = this.p, { CS, rl0 } = this, lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 95e-4 : 68e-4, reach = moon ? 0.045 : 0.085, sl = a0.slope >> 2, co = a0.cosr >> 2, ct = a0.ct >> 2, { vS } = q, r0 = i32[(a0.lo >> 2) + n], r1 = i32[(a0.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(a0.cola >> 2) + n * 4], cA = f32[(a0.cola >> 2) + n * 4 + 1], rT = i32[(a0.rowT >> 2) + n], cB = (a0.pol >> 2) + (n + i32[(a0.c >> 2) + I.LC]) * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = (vmap(ly * hl) + 2) * vS | 0, w = Math.ceil(reach * vS), iRS = 1 / CS;
    for (let r2 = Math.max(rT, r0, m - w), e = Math.min(r1, m + w); r2 <= e; r2++) {
      const c = f32[co + r2], dx = sA * c, dy2 = f32[sl + r2] * c, dz = -cA * c, a2 = Math.sqrt(Math.max(0, 2 - 2 * (dx * lx + dy2 * ly + dz * lz)));
      if (a2 > reach) continue;
      const i = r2 * iRS | 0, o = ct + (i - rl0) * 4 + 3, T2 = f32[o] + (f32[o + 4] - f32[o]) * (r2 * iRS - i);
      if (T2 < 0.01) continue;
      let k2 = (rad - a2) * vS + 0.5;
      k2 = k2 < 0 ? 0 : k2 > 1 ? 1 : k2;
      const fo = 1 - a2 / reach;
      let g2;
      if (moon) {
        const X = (dz * lx - dx * lz) * hl / -rad, Y = (dy2 - ly) / rad;
        let t = 1;
        if (k2 > 0) for (let s2 = 0; s2 < 20; s2 += 4) {
          const ex = X - MARIA[s2], ey = Y - MARIA[s2 + 1];
          t -= MARIA[s2 + 3] * Math.exp(-(ex * ex + ey * ey) / (MARIA[s2 + 2] * MARIA[s2 + 2]));
        }
        g2 = k2 * t * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (a2 / rad) ** 2))) * 0.5 + 0.022 * fo * fo * fo + 0.05 * Math.exp(-Math.max(0, a2 - rad) * 260);
      } else g2 = k2 + 0.05 * Math.exp(-Math.max(0, a2 - rad) * 210) + 42e-4 * fo * fo * fo;
      g2 *= T2;
      const x2 = i32[cB + r2], R = Math.sqrt(INV[x2 & 255] + p[P.DC] * g2) * 1024, G = Math.sqrt(INV[x2 >>> 8 & 255] + p[P.DC + 1] * g2) * 1024, B2 = Math.sqrt(INV[x2 >>> 16 & 255] + p[P.DC + 2] * g2) * 1024;
      i32[cB + r2] = TONE[R > 4095 ? 4095 : R | 0] | TONE[G > 4095 ? 4095 : G | 0] << 8 | TONE[B2 > 4095 ? 4095 : B2 | 0] << 16;
    }
  }
  /** Polar position of every star in this pass. */
  placeStars() {
    const p = this.p, q = this.lay;
    this.ns = 0;
    if (p[P.NI] <= 0.03) return;
    const c = Math.cos(p[P.SA]), s2 = -Math.sin(p[P.SA]), sl = Math.sin(LAT2), cl = Math.cos(LAT2);
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a2 = STARS[o] * c - STARS[o + 1] * s2, b3 = STARS[o] * s2 + STARS[o + 1] * c, z2 = STARS[o + 2], Y = -b3 * cl + z2 * sl;
      if (Y < 0.012) continue;
      const Z = -b3 * sl - z2 * cl, az = Math.atan2(a2, -Z);
      let u = (q.pole ? az : q.az0 + wrapPi(az - q.az0)) * q.uS - q.c0;
      if (q.pole) u = (u % q.nC + q.nC) % q.nC;
      if (u < 0 || u >= q.nC - 1) continue;
      const k2 = this.ns++;
      this.su[k2] = u;
      this.sv[k2] = (vmap(Y / (Math.sqrt(a2 * a2 + Z * Z) + 1e-6)) + 2) * q.vS;
      this.si[k2] = i;
    }
  }
  /** Splats the stars of columns [a, b) with sub-pixel weights into the sky part of the buffer. */
  stars(a2, b3) {
    const { f32, i32 } = this.n, p = this.p, NI = p[P.NI], tm = p[P.TM], { vS, rB, stride } = this.lay, { CS, rl0, NR, nL } = this, lo = this.a.lo >> 2, hi = this.a.hi >> 2, rT = this.a.rowT >> 2, pol = (this.a.pol >> 2) + (this.local - a2) * stride - rB, cld = this.a.cld >> 2;
    for (let k2 = 0; k2 < this.ns; k2++) {
      const u = this.su[k2];
      if (u < a2 || u >= b3 - 1) continue;
      const v = this.sv[k2], i = this.si[k2], o = i * 5, iu = u | 0, iv = v | 0, V = v / vS - 2, Y = V > 1 ? 1 : Math.min(1, V);
      if (iv < i32[lo + iu] || iv >= i32[hi + iu] || iv <= i32[rT + iu] || iv <= i32[rT + iu + 1]) continue;
      const T2 = f32[cld + (Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1)) * 4 + 3], m = STARS[o + 3], A = m * T2 * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + i % 7) + i)) * 330;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y2 = 1 - n; y2 <= n; y2++) for (let x2 = 1 - n; x2 <= n; x2++) {
        const cu = iu + x2, rv = iv + y2;
        if (cu < a2 || cu >= b3 || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v - rv, g2 = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), t = pol + cu * stride + rv, d = i32[t];
        i32[t] = Math.min(255, (d & 255) + g2 * kR) | Math.min(255, (d >>> 8 & 255) + g2 * 0.95) << 8 | Math.min(255, (d >>> 16 & 255) + g2 * kB) << 16;
      }
    }
  }
};

// ../../../home/user/sandbox/src/game/hangar.ts
var pair = (...p) => p.flatMap(([x2, y2, z2]) => [[-x2, y2, z2], [x2, y2, z2]]);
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

// ../../../home/user/sandbox/src/game/art.ts
function ctx2d(c) {
  return c.getContext("2d");
}

// ../../../home/user/sandbox/src/game/viewer.ts
var TX2 = 23e5;
var PX = 4e6;
var RUNS = 24e3;
var INK = 7e5;
var ICE = 4e4;
var ART = 7 << 20;
var LEVEL = [1, 2 / 3, 1 / 2];
var Viewer = class _Viewer {
  constructor(n, s2, a2) {
    this.n = n;
    this.front = s2[0];
    this.back = s2[1];
    this.a = a2;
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
    const b3 = new Bump(65536), stack = b3.take(STACK), wtab = b3.take(8192), side = () => ({ c: b3.take(CTX), pol: b3.take(TX2 * 4 + 4e5), idp: b3.take(TX2 / 4 + 9e4), near: b3.take(TX2 / 4 + 9e4), tdp: b3.take(TX2 + 36e4), raw: b3.take(TX2 / 64 + 3e4), flt: b3.take(TX2 / 64 + 3e4), pitch: 0, lay: null });
    const s2 = [side(), side()], a2 = { out: b3.take(PX * 4 + 256), runs: b3.take(RUNS * 8), ink: b3.take(INK * 4), low: b3.take(PX * 2 + 256), row: b3.take(4096 * 4 + 256), gu: b3.take(7e4 * 4), gv: b3.take(7e4 * 4), gq: b3.take(1024 * 4), tmp: b3.take(TX2 / 4 + 9e4), ice: b3.take(ICE * 16), stage: b3.take(strips > 1 ? TX2 * 4 + 4e5 : 64), list: b3.take(4096), art: b3.take(ART), wt: wtab }, n = await nativeAsync(stack + STACK, Math.ceil((b3.at + 65536) / 65536), plain);
    weights(n, wtab);
    for (const q of s2) for (const [k2, v] of [[I.POL, q.pol], [I.IDP, q.near], [I.TDP, q.tdp], [I.FLT, q.flt], [I.GU, a2.gu], [I.GV, a2.gv], [I.GQ, a2.gq], [I.WTAB, wtab]]) n.i32[(q.c >> 2) + k2] = v;
    return new _Viewer(n, s2, a2);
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
  put(s2, n = 1) {
    const { u8 } = this.n, q = this.back, l = s2.lay, d = new Uint8Array(s2.buf), L = s2.cols, st = l.stride * 4, n1 = (L >> 2) * l.ds * 4, n2 = n1 * 4;
    q.lay = l;
    const { i32, ex } = this.n, P0 = l.pitch * st;
    if (n === 1) {
      u8.set(d.subarray(0, P0), q.pol);
      q.pitch = l.pitch;
    } else {
      q.pitch = l.nC + 8;
      u8.set(d.subarray(0, P0), this.a.stage);
      i32.set(s2.blocks, this.a.list >> 2);
      ex.place(this.a.stage, l.pitch, q.pol, q.pitch, l.stride, this.a.list, s2.blocks.length);
    }
    for (let i = 0, c = 0; i < s2.blocks.length; i += 2) {
      const a2 = s2.blocks[i], w = s2.blocks[i + 1] - a2, m = w + 3 >> 2, k2 = w + 7 >> 3;
      u8.set(d.subarray(P0 + (c >> 2) * l.ds * 4, P0 + ((c >> 2) + m) * l.ds * 4), q.idp + (a2 >> 2) * l.ds * 4);
      u8.set(d.subarray(P0 + n1 + (c >> 2) * l.ds * 16, P0 + n1 + ((c >> 2) + m) * l.ds * 16), q.tdp + (a2 >> 2) * l.ds * 16);
      u8.set(d.subarray(P0 + n1 + n2 + (c >> 3) * l.fh, P0 + n1 + n2 + ((c >> 3) + k2) * l.fh), q.raw + (a2 >> 3) * l.fh);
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
    const { f32, i32, ex, mem } = this.n, k2 = this.k = LEVEL[level], w = Math.ceil(W * k2 - 1e-6), h = Math.ceil(H * k2 - 1e-6), q = this.front, l = q.lay, fo = (q.c >> 2) + FO, gw = this.gw = Math.ceil(w / 8) + 1, gh = this.gh = Math.ceil(h / 8) + 1, gs = this.gs = gw + 3 & ~3, dx = wrapD(p[0] - l.x), dy2 = p[1] - l.y, dz = wrapD(p[2] - l.z);
    f32[fo + F.DX] = dx;
    f32[fo + F.DY] = dy2;
    f32[fo + F.DZ] = dz;
    for (let i = 0; i < 9; i++) f32[fo + F.VB + i] = p[3 + i];
    f32[fo + F.VF] = p[P.FOC] * k2;
    f32[fo + F.VW] = W * k2;
    f32[fo + F.VH] = H * k2;
    f32[fo + P.TM] = p[P.TM];
    f32[fo + P.HH] = p[P.HH];
    i32[(q.c >> 2) + I.OUT] = level ? this.a.low : this.a.out;
    const d = p[10] * l.pole;
    f32[fo + F.PXS] = d > 0.02 ? (W / 2 + p[P.FOC] * p[4] * l.pole / d) * k2 : -1e9;
    f32[fo + F.PYS] = d > 0.02 ? (H / 2 - p[P.FOC] * p[7] * l.pole / d) * k2 : -1e9;
    ex.grid(q.c, gw, gh, gs, dx * dx + dy2 * dy2 + dz * dz > 1e-4 ? 1 : 0);
    ex.warp(q.c, gw, gh, gs, w, h, 0);
    if (this.under) {
      this.to = { at: level ? this.a.low : this.a.out, w, h };
      this.under();
    }
    if (level) ex.grow(this.a.low, w, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
    if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g2 of this.glass) {
      const x0 = clamp(g2[0] | 0, 0, W), y0 = clamp(g2[1] | 0, 0, full), x1 = clamp(g2[2] | 0, 0, W), y1 = clamp(g2[3] | 0, 0, full);
      if (((x1 - x0) / 16 + 2) * ((y1 - y0) / 16 + 2) < ICE) ex.frost(this.a.out, W, x0, y0, x1, y1, this.a.ice, Math.min(g2[4], x1 - x0 >> 1, y1 - y0 >> 1));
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
    const s2 = ctx2d(img).getImageData(0, 0, W, H).data, o = this.n.u8;
    for (let i = 0; i < n; i += 4) {
      const q = s2[i + 3];
      for (let j = 0; j < 3; j++) o[at + i + j] = Math.round(s2[i + j] * q / 255);
      o[at + i + 3] = q;
    }
    return at;
  }
  /**
   * Draws `img` (or its square cell of `cell` texels at sx, sy) under the canvas matrix a b c d e f, in display
   * pixels, tinted. Same result as drawImage with a tinted copy, at the inner resolution and many times faster.
   */
  sprite(img, a2, b3, c, d, e, f, R, G, B, alpha, add, cell = 0, sx = 0, sy = 0) {
    const at = this.tex.get(img) ?? this.load(img), W = img.width, H = img.height, k2 = this.k, t = this.to;
    if (at < 0) return;
    this.n.ex.blit(t.at, t.w, t.h, at + (sy * W + sx) * 4, W, cell || W, cell || H, this.a.wt, a2 * k2, b3 * k2, c * k2, d * k2, e * k2, f * k2, R, G, B, Math.min(256, alpha * 256), (add ? 1 : 0) | (cell ? 2 : 0));
  }
  /**
   * Bakes a painted W x H foreground (straight alpha) into the picture. Below row
   * `top` it simply stays in memory; above, it becomes runs laid over each frame.
   * Null removes it. False if it is too intricate to keep.
   */
  cockpit(d, W = 0, H = 0, top = 0) {
    this.nr = 0;
    if (!d) return true;
    const s2 = new Uint32Array(d.buffer, d.byteOffset, W * H), { i32, u8 } = this.n, o = this.a.out >> 2;
    let n = 0, k2 = 0;
    const pre = (v) => {
      const a2 = v >>> 24, f = (c) => Math.round(c * a2 / 255);
      return f(v & 255) | f(v >>> 8 & 255) << 8 | f(v >>> 16 & 255) << 16 | a2 << 24 | 0;
    };
    for (let y2 = 0; y2 < top; y2++) for (let x2 = 0, r2 = y2 * W; x2 < W; ) {
      if (s2[r2 + x2] >>> 24 < 3) {
        x2++;
        continue;
      }
      const x0 = x2;
      while (x2 < W && s2[r2 + x2] >>> 24 >= 3) {
        if (k2 >= INK) return false;
        i32[(this.a.ink >> 2) + k2++] = pre(s2[r2 + x2++]);
      }
      if (n >= RUNS) return false;
      i32[(this.a.runs >> 2) + n * 2] = r2 + x0;
      i32[(this.a.runs >> 2) + n++ * 2 + 1] = x2 - x0;
    }
    for (let i = top * W; i < W * H; i++) {
      const v = pre(s2[i]);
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
  probe(x2, y2) {
    const l = this.front.lay;
    if (!l) return;
    const { f32 } = this.n, i = clamp(x2 * this.k / 8 | 0, 0, this.gw - 1), j = clamp(y2 * this.k / 8 | 0, 0, this.gh - 1), g2 = j * this.gs + i, u = f32[(this.a.gu >> 2) + g2], v = f32[(this.a.gv >> 2) + g2];
    const m = clamp((l.pole ? (u % l.nC + l.nC) % l.nC : u) / 4, 0, (l.nC >> 2) - 1) | 0, r2 = clamp(v / 4, 0, l.ds - 2) | 0, o = (this.front.tdp >> 2) + (m * l.ds + r2) * 4;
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
var D = deserialize(readFileSync("/tmp/qa/h/world.bin"));
var strip = new Strip(null, 0, process.env.PLAIN === "1");
strip.take(D.parts);
applySun(strip.n, D.sun);
strip.worldReady();
strip.sunReady();
strip.lightReady();
strip.setSky(D.pack.lut);
var viewer = await Viewer.create(process.env.PLAIN === "1", 1);
var T = null;
var fc = (b3) => {
  if (!T) {
    T = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c2 = i;
      for (let k2 = 0; k2 < 8; k2++) c2 = c2 & 1 ? c2 >>> 1 ^ 3988292384 : c2 >>> 1;
      T[i] = c2;
    }
  }
  let c = ~0;
  for (const x2 of b3) c = c >>> 8 ^ T[(c ^ x2) & 255];
  return ~c >>> 0;
};
function png(path, d, W, H, x0 = 0, y0 = 0, w = W, h = H, z2 = 1) {
  const raw = Buffer.alloc((w * z2 * 3 + 1) * h * z2);
  for (let y2 = 0; y2 < h * z2; y2++) {
    const r2 = y2 * (w * z2 * 3 + 1);
    for (let x2 = 0; x2 < w * z2; x2++) {
      const s2 = (((y2 / z2 | 0) + y0) * W + (x2 / z2 | 0) + x0) * 4;
      raw[r2 + 1 + x2 * 3] = d[s2];
      raw[r2 + 2 + x2 * 3] = d[s2 + 1];
      raw[r2 + 3 + x2 * 3] = d[s2 + 2];
    }
  }
  const ch = (t, b3) => {
    const o = Buffer.alloc(b3.length + 12);
    o.writeUInt32BE(b3.length, 0);
    o.write(t, 4, "latin1");
    b3.copy(o, 8);
    o.writeUInt32BE(fc(o.subarray(4, 8 + b3.length)), 8 + b3.length);
    return o;
  };
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(w * z2, 0);
  ih.writeUInt32BE(h * z2, 4);
  ih[8] = 8;
  ih[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ih), ch("IDAT", deflateSync(raw, { level: 3 })), ch("IEND", Buffer.alloc(0))]));
}
function cam(x2, y2, z2, yaw2, pitch2, roll = 0, W = 1280, H = 720, foc = 0.74, q = 0.9, gr = 0.0145, sh = 0.18) {
  const env = new Env();
  env.setWeather(0, true);
  env.tod = 8.4;
  env.todAuto = false;
  env.sky = D.pack;
  env.tick(0, 8.4, 0, 20260);
  env.locate(D.climate, x2, z2);
  const p = new Float64Array(P.SIZE), cy = Math.cos(yaw2), sy = Math.sin(yaw2), cp = Math.cos(pitch2), sp = Math.sin(pitch2), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
  for (let i = 0; i < 3; i++) {
    p[3 + i] = r0[i] * cr + u0[i] * sr;
    p[6 + i] = u0[i] * cr - r0[i] * sr;
    p[9 + i] = f[i];
  }
  p[0] = x2;
  p[1] = y2;
  p[2] = z2;
  p[P.FOC] = foc * W;
  p[P.W] = W;
  p[P.H] = H;
  env.fill(p, 0, y2, f);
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
  const s2 = strip.finish(null), ms = performance.now() - t;
  viewer.put(s2, 1);
  viewer.swap();
  return { ms, tx: s2.tx, lay: s2.lay };
}
function show(p, level = 0) {
  const W = p[P.W], H = p[P.H];
  return viewer.render(p, W, H, level).data;
}

// look.ts
var [, , tag = "a", reg = "14", dy = "260", yaw = "0.6", pitch = "-0.08"] = process.argv;
var k = +reg;
var x = D.spawn[k * 2];
var z = D.spawn[k * 2 + 1];
var hq = (X, Z) => D.height[((Z / 24 | 0) & 2047) * 2048 + ((X / 24 | 0) & 2047)] / 16 - 420;
var y = Math.max(30, hq(x, z)) + +dy;
var a = cam(x, y, z, +yaw, +pitch);
var r = pass(a);
console.log("pass", r.ms.toFixed(0), "ms tx", r.tx);
png(`/tmp/qa/${tag}_still.png`, show(a), 1280, 720);
var b2 = cam(x + 18, y + 1, z - 14, +yaw + 0.01, +pitch);
png(`/tmp/qa/${tag}_moved.png`, show(b2), 1280, 720);
var g = cam(x, y, z, +yaw, +pitch, 0, 1280, 720, 0.74, 1, 16e-4);
var s = pass(g);
console.log("truth", s.ms.toFixed(0));
png(`/tmp/qa/${tag}_truth.png`, show(g), 1280, 720);
