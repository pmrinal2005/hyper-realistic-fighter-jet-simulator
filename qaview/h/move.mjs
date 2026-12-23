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
function clamp(x2, a, b3) {
  return x2 < a ? a : x2 > b3 ? b3 : x2;
}
function smooth(a, b3, x2) {
  let t = (x2 - a) / (b3 - a);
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
function wrapW(x2) {
  x2 = x2 % WORLD;
  return x2 < 0 ? x2 + WORLD : x2;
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

// ../../../home/user/sandbox/src/game/atmosphere.ts
var SA = 33;
var SE = 72;
function skyRow(el) {
  const e = clamp(el / (Math.PI / 2), -1, 1);
  const s = e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
  return (s * 0.5 + 0.5) * (SE - 1);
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
  let s = 0;
  for (let k = 0, o = col; k < NB; k++, o += BF.SIZE) if (w[k] > 2e-3) s += w[k] * BLUT[o];
  return s;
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
  locate(climate, x2, z2) {
    const u = wrapW(x2) / WORLD * CL, v2 = wrapW(z2) / WORLD * CL, i = u | 0, j = v2 | 0, fu = u - i, fv = v2 - j, m = CL - 1;
    const a = ((j & m) * CL + (i & m)) * CLW, b3 = ((j & m) * CL + (i + 1 & m)) * CLW, c = ((j + 1 & m) * CL + (i & m)) * CLW, d = ((j + 1 & m) * CL + (i + 1 & m)) * CLW;
    let s = 0;
    for (let k = 0; k < NB; k++) {
      const w = (climate[a + k] * (1 - fu) + climate[b3 + k] * fu) * (1 - fv) + (climate[c + k] * (1 - fu) + climate[d + k] * fu) * fv;
      this.biome[k] = w;
      s += w;
    }
    for (let k = 0; k < NB; k++) this.biome[k] /= s || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + NB] * (1 - fu) + climate[b3 + NB] * fu) * (1 - fv) + (climate[c + NB] * (1 - fu) + climate[d + NB] * fu) * fv) / 255;
  }
  /** Mie multiplier requested for the sky table. */
  mie() {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }
  fill(p2, dt, camY, fwd) {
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
    p2[P.LD] = dir[0];
    p2[P.LD + 1] = dir[1];
    p2[P.LD + 2] = dir[2];
    const fl = this.flash;
    for (let k = 0; k < 3; k++) {
      p2[P.LC + k] = s.sun[k] * ex * (1 - 0.3 * over);
      p2[P.AM + k] = (s.amb[k] * (1 - ds) + g * [0.97, 1, 1.04][k] * ds) * ex * dim * 2.2 + fl * [0.62, 0.68, 0.85][k];
      p2[P.AG + k] = (s.sun[k] * Math.max(0, dir[1]) + s.amb[k]) * 0.16 * ex;
      p2[P.CC + k] = s.cloudSun[k] * ex;
      p2[P.FG + k] = 1 - 0.42 * oc - 0.24 * w.storm * under + fl * 0.35;
      p2[P.FP + k] = this.flashPos[k];
    }
    const bm = this.biome, bounce = blend(bm, BF.BOUNCE), day = smooth(-2 * DEG, 14 * DEG, sun.el) * (1 - oc);
    for (let k = 0; k < 3; k++) {
      p2[P.AM + k] = p2[P.AM + k] * (1 + [-0.04, 0, 0.055][k] * day) + p2[P.AG + k] * bounce;
      p2[P.LC + k] *= 1 + [0.09, 0.02, -0.05][k] * (1 - over);
      p2[P.FG + k] *= 1 + (blend(bm, BF.HR + k) - 1) * 0.9;
    }
    const am = lum(p2.subarray(P.AM, P.AM + 3));
    for (let k = 0; k < 3; k++) p2[P.AM + k] = (p2[P.AM + k] + (am * [1.02, 1, 1.04][k] - p2[P.AM + k]) * 0.46 * day) * (1 + 0.2 * day);
    const hz = w.haze * (0.6 + this.humidity * 0.8);
    p2[P.FR] = 58e-7;
    p2[P.FR + 1] = 129e-7;
    p2[P.FR + 2] = 29e-6;
    p2[P.FM] = 9e-6 * hz;
    const vm = blend(bm, BF.MIST) * (1 - 0.6 * Math.min(1, w.wind / 14)), wm = 42e-5 * w.mist + 6e-5 * w.rain + 11e-5 * w.snow;
    p2[P.MI] = wm + vm;
    p2[P.MH] = (wm * (230 + 420 * (w.rain + w.snow)) + vm * blend(bm, BF.MISTH)) / (wm + vm + 1e-12) || 230;
    p2[P.EX] = ex;
    p2[P.TM] = this.clock;
    p2[P.NI] = smooth(1.5 * DEG, -7 * DEG, sun.el);
    p2[P.WE] = w.wet;
    p2[P.WI] = clamp(w.wind / 18, 0.1, 1);
    p2[P.CB] = w.base;
    p2[P.CT] = w.top;
    p2[P.CV] = w.cover;
    p2[P.CD] = 0.0125 * w.dens;
    p2[P.WX] = this.windX;
    p2[P.WZ] = this.windZ;
    p2[P.CI] = w.cirrus;
    p2[P.ST] = w.storm;
    p2[P.FL] = fl;
    p2[P.SZ] = sun.az;
    const moon = sun.useMoon, dk = moon ? 5.5 : 70;
    for (let k = 0; k < 3; k++) {
      p2[P.DV + k] = dir[k];
      p2[P.DC + k] = s.sun[k] * ex * dk;
    }
    p2[P.MN] = moon ? 1 : 0;
    p2[P.SA] = (this.tod + this.clock * 2e-4) * 15 * DEG % (Math.PI * 2);
    p2[P.OC] = oc;
    p2[P.HH] = blend(bm, BF.SHIM) * smooth(12 * DEG, 40 * DEG, sun.el) * (1 - over) * 1.1;
    p2[P.EM] = p2[P.NI] > 0.03 || this.biome[6] > 0.01 ? 1 : 0;
    const gl = blend(bm, BF.GLOW);
    p2[P.SAT] = 1.09 - 0.05 * over;
    p2[P.AU] = blend(bm, BF.AUR) * smooth(-5 * DEG, -11 * DEG, sun.el) * Math.min(3, ex * 0.24) * 0.5;
    p2[P.AUT] = this.clock;
    p2[P.LVG] = gl * (0.03 + 0.22 * p2[P.NI]) * smooth(9e3, 1500, camY);
    for (let k = 0; k < 3; k++) p2[P.DP + k] = blend(bm, BF.SR + k);
  }
};

// ../../../home/user/sandbox/src/game/native.gen.ts
var I = { "HM": 0, "AL": 7, "EM": 14, "MT": 21, "DET": 28, "BLM": 31, "BN": 32, "BC": 33, "WAVES": 34, "WISP": 35, "MAXC": 36, "LGT": 37, "BX": 39, "TONE": 40, "WTAB": 41, "BY": 42, "BW": 43, "LUT": 44, "RCL": 45, "MXF": 46, "GRX": 49, "RAWD": 47, "LEV": 50, "GLV": 51, "GRZ": 52, "SLOPE": 53, "COSR": 54, "SECR": 55, "FOG": 56, "COLA": 57, "ROWLO": 58, "ROWHI": 59, "ROWT": 60, "DEP": 61, "FLAG": 62, "WI": 63, "WH": 64, "WW": 65, "COL": 66, "WF": 67, "WS": 68, "CT": 69, "CZ": 70, "SK": 71, "EROW": 72, "EFR": 73, "RE": 74, "CLD": 75, "CLZ": 76, "SKY": 77, "POL": 78, "IDP": 79, "TDP": 80, "K": 81, "CS": 82, "RL0": 83, "NR": 84, "RB": 85, "STRIDE": 86, "NL": 87, "POLE": 88, "DS": 89, "NC": 90, "CELA": 91, "CLO": 92, "CHI": 93, "SKYE": 94, "HZE": 95, "GU": 96, "GV": 97, "GQ": 98, "OUT": 99, "VOL": 100, "OCC": 103, "THR": 104, "AMB": 105, "CIR": 106, "GC": 107, "GZ": 108, "GM": 109, "GS": 110, "GJ0": 111, "GNJ": 112, "GR0": 113, "GNR": 114, "GNA": 115, "GAZ": 116, "GSL": 117, "MWAY": 118, "GEN": 119, "TMPC": 120, "RAYS": 121, "BH": 122, "FLT": 123, "PITCH": 122, "W1": 124, "W2": 125, "WY": 126, "LC": 127 };
var F = { "VS": 124, "US": 125, "HMAX": 126, "AZ0": 127, "C0": 128, "HZI": 129, "HZF": 130, "HZT": 131, "DX": 132, "DY": 133, "DZ": 134, "VB": 135, "VF": 144, "VW": 145, "VH": 146, "GDX": 147, "GDY": 148, "GDZ": 149, "GUS": 150, "GVS": 151, "PXS": 152, "PYS": 153, "MWK": 154, "GEX": 155, "IVS": 156, "GK": 157, "LYR": 158, "JB": 124, "JBOX": 172, "JFOC": 177, "JCX": 178, "JCY": 179, "JSUN": 180, "JLOD": 183, "JX": 184 };
var SIMD = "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IAcgAmpBgICA/Hs2AgALIB0gGP3lASEcAkAgBiADIBVqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIBwgGf3mASAY/eQB/QsEACAIIAJqICI4AgAgByACakGAgID8ezYCAAsCQCAGIAMgFGoiDEECdCICaigCACAJRg0AIAEgDEEEdGogHP0MAAAAPwAAAD8AAAA/AAAAP/3mASAY/eQB/QsEACAIIAJqICI4AgAgByACakGAgID8ezYCAAsCQCAGIAMgE2oiAkECdCIDaigCACAJRg0AIAEgAkEEdGogHP0MAABAPwAAQD8AAEA/AABAP/3mASAY/eQB/QsEACAIIANqICI4AgAgByADakGAgID8ezYCAAsgGCAb/eQBIRggHSAX/eQBIR0gIUMAAAA/lCAgkiEiAkAgBiAPQQJqIgMgEmoiDEECdCICaigCACAJRg0AIAEgDEEEdGogGP0LBAAgCCACaiAiOAIAIAcgAmpBgICA/Hs2AgALIB0gGP3lASEcAkAgBiADIBVqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIBwgGf3mASAY/eQB/QsEACAIIAJqICI4AgAgByACakGAgID8ezYCAAsCQCAGIAMgFGoiDEECdCICaigCACAJRg0AIAEgDEEEdGogHP0MAAAAPwAAAD8AAAA/AAAAP/3mASAY/eQB/QsEACAIIAJqICI4AgAgByACakGAgID8ezYCAAsCQCAGIAMgE2oiAkECdCIDaigCACAJRg0AIAEgAkEEdGogHP0MAABAPwAAQD8AAEA/AABAP/3mASAY/eQB/QsEACAIIANqICI4AgAgByADakGAgID8ezYCAAsgGCAb/eQBIRggHSAX/eQBIR0gIUMAAEA/lCAgkiEgAkAgBiAPQQNqIgMgEmoiDEECdCICaigCACAJRg0AIAEgDEEEdGogGP0LBAAgCCACaiAgOAIAIAcgAmpBgICA/Hs2AgALIB0gGP3lASEdAkAgBiADIBVqIgxBAnQiAmooAgAgCUYNACABIAxBBHRqIB0gGf3mASAY/eQB/QsEACAIIAJqICA4AgAgByACakGAgID8ezYCAAsCQCAGIAMgFGoiDEECdCICaigCACAJRg0AIAEgDEEEdGogHf0MAAAAPwAAAD8AAAA/AAAAP/3mASAY/eQB/QsEACAIIAJqICA4AgAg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";
var SCALAR = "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EkEEdCADaiITQQNqIhQgAyAUShsiFCANIBRIGyABbEECdGohFSAAIA0gAyATQX1qIhQgAyAUShsiFCANIBRIGyABbEECdGohFiAAIA0gAyATQXdqIhQgAyAUShsiFCANIBRIGyABbEECdGohFyAAIA0gAyATQQlqIhMgAyATShsiEyANIBNIGyABbEECdGohGEF/IRkgESEUIA8hEwNAIBggDCACIBNBemoiGiACIBpKGyIaIAwgGkgbQQJ0IhpqKAIAIRsgGCAMIAIgE0F0aiIcIAIgHEobIhwgDCAcSBtBAnQiHGooAgAhHSAYIAwgAiATQW5qIh4gAiAeShsiHiAMIB5IG0ECdCIeaigCACEfIBUgGmooAgAhICAVIBxqKAIAISEgFSAeaigCACEiIBYgGmooAgAhIyAWIBxqKAIAISQgFiAeaigCACElIBcgGmooAgAhGiAXIBxqKAIAIRwgFyAeaigCACEeIBggDCACIBMgAiATShsiJiAMICZIG0ECdCImaigCACEnIBUgJmooAgAhKCAWICZqKAIAISkgFyAmaigCACEmIBRBADYCDCAUICdB/wFxIBtB/wFxIB1B/wFxIB9B/wFxIChB/wFxICBB/wFxICFB/wFxICJB/wFxIClB/wFxICNB/wFxICRB/wFxICVB/wFxICZB/wFxIBpB/wFxIBxB/wFxIB5B/wFxampqampqampqampqampqs0MAAIBAlDgCACAUICdBEHZB/wFxIBtBEHZB/wFxIB1BEHZB/wFxIB9BEHZB/wFxIChBEHZB/wFxICBBEHZB/wFxICFBEHZB/wFxICJBEHZB/wFxIClBEHZB/wFxICNBEHZB/wFxICRBEHZB/wFxICVBEHZB/wFxICZBEHZB/wFxIBpBEHZB/wFxIBxBEHZB/wFxIB5BEHZB/wFxampqampqampqampqampqs0MAAIBAlDgCCCAUICdBCHZB/wFxIBtBCHZB/wFxIB1BCHZB/wFxIB9BCHZB/wFxIChBCHZB/wFxICBBCHZB/wFxICFBCHZB/wFxICJBCHZB/wFxIClBCHZB/wFxICNBCHZB/wFxICRBCHZB/wFxICVBCHZB/wFxICZBCHZB/wFxIBpBCHZB/wFxIBxBCHZB/wFxIB5BCHZB/wFxampqampqampqampqampqs0MAAIBAlDgCBCAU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";

// ../../../home/user/sandbox/src/game/native.ts
var bytes = (s) => {
  const t = atob(s), b3 = new Uint8Array(t.length);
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
    mxf: b3.take(512 * 512 * 4 + 128 * 128 * 2),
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
    for (let i = 8; i < 400; i++) if (key.every((v2, k) => code[i + k] === v2)) {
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
  for (const p2 of parts) n.u8.set(new Uint8Array(p2.a.buffer, p2.a.byteOffset, p2.a.byteLength), p2.at);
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
  for (let v2 = 0; v2 < 16; v2++) for (let u = 0; u < 16; u++) {
    const o = (v2 << 4 | u) * 16, w3 = u * v2, w2 = (u << 4) - w3, w1 = (v2 << 4) - w3, w0 = 256 - w1 - w2 - w3;
    for (let k = 0; k < 4; k++) {
      s[o + k] = w0;
      s[o + 4 + k] = w1;
      s[o + 8 + k] = w2;
      s[o + 12 + k] = w3;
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
  for (let v2 = 0, i = 0; v2 < 256; v2++) {
    while (i < 4096 && TONE[i] < v2) i++;
    t[v2] = (i / 1024) ** 2;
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
    let z2 = g ? (r() + r() + r() - 1.5) * 0.3 : r() * 2 - 1;
    const q = Math.sqrt(1 - z2 * z2), x2 = q * Math.cos(a);
    let y2 = q * Math.sin(a);
    if (g) {
      const t = y2 * c - z2 * n;
      z2 = y2 * n + z2 * c;
      y2 = t;
    }
    s[i * 5] = x2;
    s[i * 5 + 1] = y2;
    s[i * 5 + 2] = z2;
    s[i * 5 + 3] = 0.13 + 0.87 * r() ** 6;
    s[i * 5 + 4] = r();
  }
  return s;
})();
var MARIA = [-0.35, 0.35, 0.42, 0.3, 0.25, 0.42, 0.3, 0.26, -0.55, -0.1, 0.36, 0.24, 0.45, 0.02, 0.26, 0.22, -0.1, -0.35, 0.3, 0.14];
var vmap = (s) => s > 1 ? 2 - 1 / s : s < -1 ? -2 - 1 / s : s;
function bind(n, c) {
  const w = n.i32, o = c >> 2, set = (k, a) => a.forEach((v2, i) => {
    w[o + k + i] = v2;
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
    const f = (k) => b3.take(k * 4), g = (k) => b3.take(k * 16), R = 9100;
    const a = this.a = {
      c: b3.take(CTX),
      lev: b3.take(1024),
      glv: b3.take(1024),
      grx: f(R),
      grz: f(R),
      slope: f(R),
      cosr: f(R),
      secr: f(R),
      fog: g(FB + 1),
      cola: g(8400),
      rowT: f(8400),
      dep: f(R),
      flag: b3.take(R),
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
      pol: b3.take(TX * 4),
      idp: b3.take(TX / 4 + 8e4),
      tdp: b3.take(TX + 32e4),
      flt: b3.take(TX / 64 + 2e4),
      cld: g(TX / 16 + 8e3),
      clz: f(TX / 8 + 16e3),
      lo: f(8400),
      hi: f(8400),
      bn: g(BINX * BINY),
      bc: f(BINX * BINY),
      blm: g(BINX * BINY),
      rows: b3.take(TX * 4 + 9e3 * 40)
    };
    constants(this.n, film);
    bind(this.n, a.c);
    const w = this.n.i32, S = [[I.LEV, a.lev], [I.GLV, a.glv], [I.GRX, a.grx], [I.GRZ, a.grz], [I.SLOPE, a.slope], [I.COSR, a.cosr], [I.SECR, a.secr], [I.FOG, a.fog], [I.COLA, a.cola], [I.TMPC, a.rowT], [I.DEP, a.dep], [I.FLAG, a.flag], [I.WI, a.wi], [I.WH, a.wh], [I.WW, a.ww], [I.WY, a.wy], [I.COL, a.col], [I.WF, a.wf], [I.WS, a.ws], [I.CT, a.ct], [I.CZ, a.cz], [I.SK, a.sk], [I.EROW, a.erow], [I.EFR, a.efr], [I.RE, a.re], [I.SKY, a.sky], [I.CELA, a.cela], [I.CLO, a.clo], [I.CHI, a.chi], [I.SKYE, a.skye], [I.HZE, a.hze], [I.LUT, a.lut], [I.POL, a.pol], [I.IDP, a.idp], [I.TDP, a.tdp], [I.FLT, a.flt], [I.CLD, a.cld], [I.CLZ, a.clz], [I.ROWLO, a.lo], [I.ROWHI, a.hi], [I.BN, a.bn], [I.BC, a.bc], [I.RCL, MAP.sky[0].rcl]];
    for (const [k, v2] of S) w[(a.c >> 2) + k] = v2;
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
    const u = x2 / TEXEL + BIAS, v2 = z2 / TEXEL + BIAS, i = u | 0, j = v2 | 0, fx = u - i, fy = v2 - j, m = N - 1, h = this.n.u16, o = MAP.hm[0] >> 1;
    const x0 = i & m, x1 = i + 1 & m, y0 = j & m, y1 = j + 1 & m, X0 = (x0 & -8) << 2 | x0 & 7, X1 = (x1 & -8) << 2 | x1 & 7, Y0 = (y0 & -4) << LOGN | (y0 & 3) << 3, Y1 = (y1 & -4) << LOGN | (y1 & 3) << 3;
    const a = h[o + (Y0 | X0)], b3 = h[o + (Y0 | X1)], c = h[o + (Y1 | X0)], d = h[o + (Y1 | X1)], y2 = (a + (b3 - a) * fx + (c + (d - c) * fx - a - (b3 - a) * fx) * fy) * H_SCALE - H_OFF;
    return y2 < 0 ? 0 : y2;
  }
  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p2, out) {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x2 = Math.floor(p2[0] / TEXEL / 16) & m, y2 = Math.floor(p2[2] / TEXEL / 16) & m;
    const v2 = this.n.i32[(MAP.al[l] >> 2) + ((y2 & -4) << sh | (y2 & 3) << 2 | (x2 & -4) << 2 | x2 & 3)], wet = this.n.u16[(MAP.hm[l] >> 1) + ((y2 & -4) << sh | (y2 & 3) << 3 | (x2 & -8) << 2 | x2 & 7)] * H_SCALE < H_OFF, up = Math.max(0.05, p2[P.LD + 1]);
    for (let k = 0; k < 3; k++) {
      const li = p2[P.LC + k] * up + p2[P.AM + k];
      out[k] = wet ? (p2[P.DP + k] * 1.6 + 0.012) * li + p2[P.AM + k] * 0.09 : SQ[v2 >>> k * 8 & 255] * li;
    }
  }
  /**
   * Starts a pass. `views` holds the camera bases (right, up, forward, focal) it
   * has to cover while it is on screen: where the camera is predicted to point.
   */
  begin(j) {
    const q = this.lay, p2 = this.p, { f32, i32 } = this.n, t0 = performance.now(), views2 = j.views, nv = views2.length / 10;
    p2.set(j.p);
    this.job = j;
    const W = p2[P.W], H = p2[P.H], hw = W / 2, hh = H / 2, CS = this.CS = p2[P.CS] | 0, lo = this.a.lo >> 2, hi = this.a.hi >> 2;
    if (this.next) {
      putLut(this.n, this.a.lut, this.next);
      this.next = null;
    }
    let cm = 0, pole = 0;
    for (let k = 0; k < nv; k++) {
      const v2 = views2.subarray(k * 10, k * 10 + 10), f = v2[9];
      for (let b3 = 0; b3 <= 4; b3++) for (let i = 0; i <= 4; i++) {
        const X = (i / 4 - 0.5) * W, Y = (0.5 - b3 / 4) * H, dx2 = v2[6] * f + v2[0] * X + v2[3] * Y, dy2 = v2[7] * f + v2[1] * X + v2[4] * Y, dz = v2[8] * f + v2[2] * X + v2[5] * Y, h = dx2 * dx2 + dz * dz;
        cm = Math.max(cm, h / (h + dy2 * dy2));
      }
      for (let s = -1; s <= 1; s += 2) {
        const d = v2[7] * s;
        if (d > 0.02) {
          const sx = hw + f * v2[1] * s / d, sy = hh - f * v2[4] * s / d;
          if (sx > -28 && sx < W + 28 && sy > -28 && sy < H + 28) pole = s;
        }
      }
    }
    cm = Math.sqrt(cm);
    cm = pole ? Math.max(0.22, cm * 0.84) : cm > 0.97 ? 1 : Math.max(0.2, cm);
    const B = 32, mg = 20, gw = Math.ceil((W + mg * 2) / B) + 1, gh = Math.ceil((H + mg * 2) / B) + 1, U = new Float32Array(gw * gh * nv), V = new Float32Array(gw * gh * nv), snap = (x2) => Math.max(8, Math.round(2 ** (Math.round(Math.log2(x2) * 32) / 32)));
    q.pole = pole;
    q.az0 = pole ? 0 : Math.atan2(views2[6], -views2[8]);
    let u0 = 1e9, u1 = -1e9;
    for (let k = 0, o2 = 0; k < nv; k++) {
      const v2 = views2.subarray(k * 10, k * 10 + 10), g = v2[9];
      for (let b3 = 0; b3 < gh; b3++) for (let i = 0; i < gw; i++, o2++) {
        const X = Math.min(W + mg, i * B - mg) - hw, Y = hh - Math.min(H + mg, b3 * B - mg), dx2 = v2[6] * g + v2[0] * X + v2[3] * Y, dy2 = v2[7] * g + v2[1] * X + v2[4] * Y, dz = v2[8] * g + v2[2] * X + v2[5] * Y, h = Math.sqrt(dx2 * dx2 + dz * dz) + 1e-6, u = wrapPi(Math.atan2(dx2, -dz) - q.az0);
        U[o2] = u;
        V[o2] = vmap(dy2 / h);
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
      }
    }
    for (let den = p2[P.Q], tries = 0; ; tries++, den *= 0.84) {
      const f = p2[P.FOC] * den, nA = snap(f * cm * Math.PI * 2 / CS / 2) * 2, uS2 = q.uS = nA * CS / (Math.PI * 2), vS = q.vS = snap(f / CS) * CS, RT = this.RT = Math.min(8990, Math.ceil(4 * vS));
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
          const v2 = views2.subarray(k * 10, k * 10 + 10), d0 = v2[7] * pole, px = d0 > 0.02 ? hw + v2[9] * v2[1] * pole / d0 : -1e9, py = d0 > 0.02 ? hh - v2[9] * v2[4] * pole / d0 : -1e9;
          for (let b3 = 0; b3 < gh - 1; b3++) for (let i = 0; i < gw - 1; i++) {
            const o2 = k * gw * gh + b3 * gw + i, a = U[o2];
            let e = U[o2 + 1], c = U[o2 + gw], d = U[o2 + gw + 1];
            if (pole) {
              e = a + wrapPi(e - a);
              c = a + wrapPi(c - a);
              d = a + wrapPi(d - a);
            }
            let l = Math.floor((Math.min(a, e, c, d) + q.az0) * uS2) - q.c0 - 2, h = Math.floor((Math.max(a, e, c, d) + q.az0) * uS2) - q.c0 + 3;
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
    {
      let near = -1;
      for (let n = 0; n < q.nC; n++) {
        if (i32[hi + n] >= i32[lo + n]) {
          near = n;
          continue;
        }
        let k = near;
        if (k < 0) {
          for (let m = n + 1; m < q.nC; m++) if (i32[hi + m] >= i32[lo + m] && i32[hi + m] - i32[lo + m] > 5) {
            k = m;
            break;
          }
        }
        if (k < 0) break;
        const mid = i32[lo + k] + i32[hi + k] >> 1;
        i32[lo + n] = Math.max(q.rB, mid - 2);
        i32[hi + n] = Math.min(this.rE, mid + 2);
      }
    }
    q.x = p2[0];
    q.y = p2[1];
    q.z = p2[2];
    q.ds = (q.stride >> 2) + 3;
    q.fh = q.stride + 7 >> 3;
    this.rl0 = Math.floor(q.rB / CS);
    this.NR = Math.ceil(this.rE / CS) + 2 - this.rl0;
    this.nL = pole ? q.nC / CS : Math.ceil(q.nC / CS) + 1;
    this.tables(j.sky);
    const { nC, uS, c0 } = q, { NR, nL, rl0 } = this, clo = this.a.clo >> 2, chi = this.a.chi >> 2, ce = this.a.cela >> 2, ca = this.a.cola >> 2, sz = p2[P.SZ], ia = (az) => Math.sqrt(Math.abs(wrapPi(wrapPi(az) - sz)) / Math.PI) * (SA - 1);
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
    const { f32, f64, i32, u8 } = this.n, q = this.lay, p2 = this.p, a = this.a, g = p2[P.GR], CY = p2[1], sl = a.slope >> 2, co = a.cosr >> 2, se = a.secr >> 2, { vS } = q, { RT, CS } = this;
    const agl = Math.max(90, CY - this.groundAt(p2[0], p2[2]));
    for (let k = 0; k < 1024; k++) {
      const d = ((k + 0.5) / 4.6) ** 2, foot = Math.max(d / vS, Math.min(d * d / (agl * vS), d * 0.05) * 0.4), l = Math.log2(foot / TEXEL) + 0.35, t = d * g;
      u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
      u8[a.glv + k] = t < 145 ? 0 : t < 310 ? 1 : 2;
    }
    const mh = p2[P.MH], eR = Math.exp(-CY / 8e3), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b3 = 0; b3 <= FB; b3++) {
      const h = b3 * BIN, d = CY - h, z2 = Math.abs(d) < 2, r = z2 ? eR : 8e3 * (Math.exp(-h / 8e3) - eR) / d, m = (z2 ? eM : 1500 * (Math.exp(-h / 1500) - eM) / d) * p2[P.FM] + (z2 ? eF : mh * (Math.exp(-h / mh) - eF) / d) * p2[P.MI];
      for (let c = 0; c < 3; c++) f32[(a.fog >> 2) + b3 * 4 + c] = p2[P.FR + c] * r + m;
    }
    for (let r = 0; r <= RT + 1; r++) {
      let v2 = r / vS - 2;
      v2 = v2 > 1.9995 ? 1.9995 : v2 < -1.9995 ? -1.9995 : v2;
      const s = v2 > 1 ? 1 / (2 - v2) : v2 < -1 ? -1 / (2 + v2) : v2, h = Math.sqrt(1 + s * s);
      f32[sl + r] = s;
      f32[se + r] = h;
      f32[co + r] = 1 / h;
    }
    for (let i = 0, n = Math.min(2399, Math.ceil(RT / CS) + 2); i < n; i++) {
      const s = f32[sl + Math.min(RT, i * CS)];
      f32[(a.skye >> 2) + i] = skyRow(Math.atan(s));
      f32[(a.hze >> 2) + i] = p2[P.OC] * Math.exp(-Math.abs(s) * 8);
    }
    for (let i = 0; i < 32; i++) {
      const t = i / 31, v2 = 2 * t * t;
      f32[(a.re >> 2) + i] = skyRow(Math.atan(v2 > 1 ? 1 / Math.max(5e-4, 2 - v2) : v2));
    }
    const o = a.c >> 2, fo = o + FO, w = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p2[i];
    f64[a.c + DO >> 3] = p2[0] / TEXEL + BIAS;
    f64[(a.c + DO >> 3) + 1] = p2[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS;
    f32[fo + F.IVS] = 1 / vS;
    f32[fo + F.GK] = g * 0.45;
    f32[fo + F.US] = q.uS;
    f32[fo + F.HMAX] = this.hMax;
    f32[fo + F.AZ0] = q.az0;
    f32[fo + F.C0] = q.c0;
    f32[fo + F.HZI] = hI;
    f32[fo + F.HZF] = hz - hI;
    f32[fo + F.HZT] = 0.4 * Math.min(1, p2[P.MI] * 2500);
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
      f32[fo + F.GEX] = p2[P.EX] / sky.ex;
      f32[fo + F.GUS] = sky.ug;
      f32[fo + F.GVS] = sky.vg;
      f32[fo + F.GDX] = wrapD(p2[0] - sky.x) + p2[P.WX] - sky.wx;
      f32[fo + F.GDY] = p2[1] - sky.y;
      f32[fo + F.GDZ] = wrapD(p2[2] - sky.z) + p2[P.WZ] - sky.wz;
    } else w[o + I.GC] = 0;
  }
  /** Advances the pass until `until` (performance.now time); true when our share has just been finished. */
  step(until, held = () => false) {
    const j = this.job;
    if (!j) return false;
    const q = this.lay, a = this.a, ex = this.n.ex, p2 = this.p, o = a.c >> 2, t0 = performance.now(), dv = p2[P.DV + 1], rad = 0.09 / Math.max(0.05, Math.sqrt(1 - Math.min(0.99, dv * dv))), sun = p2[P.DC] > 0.01, dA = Math.atan2(p2[P.DV], -p2[P.DV + 2]);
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
        left = performance.now() < until && !held();
      }
      if (this.col >= c1) {
        const l = this.local, n = c1 - c0;
        if (this.ns) this.stars(c0, c1);
        if (p2[P.SH] > 0) ex.sharp(a.c, l, l + n, Math.round(p2[P.SH] * 64));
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
    const [x2, y2, w, h] = this.bin, b3 = new Float32Array(w * h * 5), bn = a.bn >> 2, bc = a.bc >> 2;
    for (let i = 0, k = 0; i < w; i++) {
      const c = ((x2 + i) % BINX + BINX) % BINX * BINY + y2;
      for (let r = 0; r < h; r++, k += 5) {
        const s = bn + (c + r) * 4;
        b3[k] = f32[s];
        b3[k + 1] = f32[s + 1];
        b3[k + 2] = f32[s + 2];
        b3[k + 3] = f32[s + 3];
        b3[k + 4] = f32[bc + c + r];
      }
    }
    return { lay: { ...q, pitch }, blocks: Int32Array.from(this.blocks), cols: L, buf, bins: { x: x2, y: y2, w, h, d: b3 }, ms: this.spent, tx: this.texels };
  }
  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  disc(n) {
    const { f32, i32 } = this.n, q = this.lay, a0 = this.a, p2 = this.p, { CS, rl0 } = this, lx = p2[P.DV], ly = p2[P.DV + 1], lz = p2[P.DV + 2], moon = p2[P.MN] > 0, rad = moon ? 95e-4 : 68e-4, reach = moon ? 0.045 : 0.085, sl = a0.slope >> 2, co = a0.cosr >> 2, ct = a0.ct >> 2, { vS } = q, r0 = i32[(a0.lo >> 2) + n], r1 = i32[(a0.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(a0.cola >> 2) + n * 4], cA = f32[(a0.cola >> 2) + n * 4 + 1], rT = i32[(a0.rowT >> 2) + n], cB = (a0.pol >> 2) + (n + i32[(a0.c >> 2) + I.LC]) * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = (vmap(ly * hl) + 2) * vS | 0, w = Math.ceil(reach * vS), iRS = 1 / CS;
    for (let r = Math.max(rT, r0, m - w), e = Math.min(r1, m + w); r <= e; r++) {
      const c = f32[co + r], dx2 = sA * c, dy2 = f32[sl + r] * c, dz = -cA * c, a = Math.sqrt(Math.max(0, 2 - 2 * (dx2 * lx + dy2 * ly + dz * lz)));
      if (a > reach) continue;
      const i = r * iRS | 0, o = ct + (i - rl0) * 4 + 3, T3 = f32[o] + (f32[o + 4] - f32[o]) * (r * iRS - i);
      if (T3 < 0.01) continue;
      let k = (rad - a) * vS + 0.5;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const fo = 1 - a / reach;
      let g;
      if (moon) {
        const X = (dz * lx - dx2 * lz) * hl / -rad, Y = (dy2 - ly) / rad;
        let t = 1;
        if (k > 0) for (let s = 0; s < 20; s += 4) {
          const ex = X - MARIA[s], ey = Y - MARIA[s + 1];
          t -= MARIA[s + 3] * Math.exp(-(ex * ex + ey * ey) / (MARIA[s + 2] * MARIA[s + 2]));
        }
        g = k * t * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (a / rad) ** 2))) * 0.5 + 0.022 * fo * fo * fo + 0.05 * Math.exp(-Math.max(0, a - rad) * 260);
      } else g = k + 0.05 * Math.exp(-Math.max(0, a - rad) * 210) + 42e-4 * fo * fo * fo;
      g *= T3;
      const x2 = i32[cB + r], R = Math.sqrt(INV[x2 & 255] + p2[P.DC] * g) * 1024, G = Math.sqrt(INV[x2 >>> 8 & 255] + p2[P.DC + 1] * g) * 1024, B2 = Math.sqrt(INV[x2 >>> 16 & 255] + p2[P.DC + 2] * g) * 1024;
      i32[cB + r] = TONE[R > 4095 ? 4095 : R | 0] | TONE[G > 4095 ? 4095 : G | 0] << 8 | TONE[B2 > 4095 ? 4095 : B2 | 0] << 16;
    }
  }
  /** Polar position of every star in this pass. */
  placeStars() {
    const p2 = this.p, q = this.lay;
    this.ns = 0;
    if (p2[P.NI] <= 0.03) return;
    const c = Math.cos(p2[P.SA]), s = -Math.sin(p2[P.SA]), sl = Math.sin(LAT2), cl = Math.cos(LAT2);
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c - STARS[o + 1] * s, b3 = STARS[o] * s + STARS[o + 1] * c, z2 = STARS[o + 2], Y = -b3 * cl + z2 * sl;
      if (Y < 0.012) continue;
      const Z = -b3 * sl - z2 * cl, az = Math.atan2(a, -Z);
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
  stars(a, b3) {
    const { f32, i32 } = this.n, p2 = this.p, NI = p2[P.NI], tm = p2[P.TM], { vS, rB, stride } = this.lay, { CS, rl0, NR, nL } = this, lo = this.a.lo >> 2, hi = this.a.hi >> 2, rT = this.a.rowT >> 2, pol = (this.a.pol >> 2) + (this.local - a) * stride - rB, cld = this.a.cld >> 2;
    for (let k = 0; k < this.ns; k++) {
      const u = this.su[k];
      if (u < a || u >= b3 - 1) continue;
      const v2 = this.sv[k], i = this.si[k], o = i * 5, iu = u | 0, iv = v2 | 0, V = v2 / vS - 2, Y = V > 1 ? 1 : Math.min(1, V);
      if (iv < i32[lo + iu] || iv >= i32[hi + iu] || iv <= i32[rT + iu] || iv <= i32[rT + iu + 1]) continue;
      const T3 = f32[cld + (Math.min(nL - 1, Math.round(iu / CS)) * NR + clamp(Math.round(iv / CS) - rl0, 0, NR - 1)) * 4 + 3], m = STARS[o + 3], A = m * T3 * NI * Math.min(1, Y * 5) * (1 + 0.22 * (1 - Y) * Math.sin(tm * (5 + i % 7) + i)) * 330;
      if (A < 3) continue;
      const w = STARS[o + 4], kR = 0.78 + 0.22 * w, kB = 1.06 - 0.3 * w, n = m > 0.42 ? 2 : 1;
      for (let y2 = 1 - n; y2 <= n; y2++) for (let x2 = 1 - n; x2 <= n; x2++) {
        const cu = iu + x2, rv = iv + y2;
        if (cu < a || cu >= b3 || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v2 - rv, g = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), t = pol + cu * stride + rv, d = i32[t];
        i32[t] = Math.min(255, (d & 255) + g * kR) | Math.min(255, (d >>> 8 & 255) + g * 0.95) << 8 | Math.min(255, (d >>> 16 & 255) + g * kB) << 16;
      }
    }
  }
};

// ../../../home/user/sandbox/src/game/hangar.ts
var pair = (...p2) => p2.flatMap(([x2, y2, z2]) => [[-x2, y2, z2], [x2, y2, z2]]);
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

// ../../../home/user/sandbox/src/game/ink.ts
var SEGS = 6e3;
var CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.[]km\u03B1\u25B2\u25BC";
var DARK = 658944;
var Ink = class {
  constructor(nat, m) {
    this.nat = nat;
    this.m = m;
    this.top = m.type;
    nat.u8.fill(255, m.mask, m.ext);
    for (let y2 = 0; y2 < 4096; y2++) {
      nat.i32[(m.ext >> 2) + y2 * 2] = 1 << 29;
      nat.i32[(m.ext >> 2) + y2 * 2 + 1] = -1;
    }
    if (typeof document !== "undefined" && document.fonts) document.fonts.addEventListener("loadingdone", () => {
      this.stale = true;
    });
  }
  nat;
  m;
  globalAlpha = 1;
  globalCompositeOperation = "source-over";
  lineWidth = 1;
  font = "12px monospace";
  strokeStyle = "#fff";
  fillStyle = "#fff";
  lineCap = "round";
  lineJoin = "round";
  textAlign = "left";
  textBaseline = "middle";
  p = new Float32Array(SEGS * 4);
  n = 0;
  x = 0;
  y = 0;
  x0 = 0;
  y0 = 0;
  open = false;
  starts = [];
  dash = [];
  out = 0;
  W = 1;
  H = 1;
  colours = /* @__PURE__ */ new Map();
  faces = /* @__PURE__ */ new Map();
  top;
  cv = null;
  stale = false;
  /** Points the pen at the first H rows of a picture W pixels wide. */
  aim(out, W, H) {
    this.out = out;
    this.W = W;
    this.H = H;
    this.globalAlpha = 1;
    this.globalCompositeOperation = "source-over";
    this.dash.length = 0;
    this.beginPath();
    if (this.stale) {
      this.stale = false;
      this.faces.clear();
      this.lastFace = null;
      this.top = this.m.type;
    }
  }
  // ── path ───────────────────────────────────────────────────────────────────
  beginPath() {
    this.n = 0;
    this.open = false;
    this.starts.length = 0;
  }
  moveTo(x2, y2) {
    this.x = this.x0 = x2;
    this.y = this.y0 = y2;
    this.open = true;
    this.starts.push(this.n);
  }
  lineTo(x2, y2) {
    if (!this.open) {
      this.moveTo(x2, y2);
      return;
    }
    if (this.n < SEGS) {
      const o = this.n++ * 4, p2 = this.p;
      p2[o] = this.x;
      p2[o + 1] = this.y;
      p2[o + 2] = x2;
      p2[o + 3] = y2;
    }
    this.x = x2;
    this.y = y2;
  }
  closePath() {
    if (this.open && (this.x !== this.x0 || this.y !== this.y0)) this.lineTo(this.x0, this.y0);
  }
  arc(x2, y2, r, a, b3, ccw = false) {
    this.ellipse(x2, y2, r, r, 0, a, b3, ccw);
  }
  ellipse(x2, y2, rx, ry, rot, a, b3, ccw = false) {
    const T3 = 6.283185307;
    let d = b3 - a;
    if (ccw) {
      d = d <= -T3 ? -T3 : -((a - b3) % T3 + T3) % T3;
    } else d = d >= T3 ? T3 : (d % T3 + T3) % T3;
    const n = Math.min(96, Math.max(3, Math.ceil(Math.abs(d) * Math.sqrt(Math.max(rx, ry, 1)) * 1.25))), c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const t = a + d * i / n, u = Math.cos(t) * rx, v2 = Math.sin(t) * ry;
      this.lineTo(x2 + u * c - v2 * s, y2 + u * s + v2 * c);
    }
  }
  quadraticCurveTo(cx, cy, x2, y2) {
    const ax = this.x, ay = this.y;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, k = 1 - t;
      this.lineTo(ax * k * k + 2 * cx * k * t + x2 * t * t, ay * k * k + 2 * cy * k * t + y2 * t * t);
    }
  }
  rect(x2, y2, w, h) {
    this.moveTo(x2, y2);
    this.lineTo(x2 + w, y2);
    this.lineTo(x2 + w, y2 + h);
    this.lineTo(x2, y2 + h);
    this.closePath();
  }
  setLineDash(d) {
    this.dash = d;
  }
  save() {
  }
  restore() {
  }
  setTransform(..._) {
  }
  clip(..._) {
  }
  colour(s) {
    const k = String(s), had = this.colours.get(k);
    if (had) return had;
    let r = 255, g = 255, b3 = 255, a = 1;
    const h = /^#([0-9a-f]{3,8})$/i.exec(k), f = /^rgba?\(([^)]+)\)/.exec(k);
    if (h) {
      const t = h[1].length < 6 ? h[1].replace(/./g, "$&$&") : h[1], v2 = parseInt(t.slice(0, 6), 16);
      r = v2 >> 16;
      g = v2 >> 8 & 255;
      b3 = v2 & 255;
    } else if (f) {
      const q = f[1].split(/[\s,/]+/).map(Number);
      r = q[0];
      g = q[1];
      b3 = q[2];
      a = q[3] ?? 1;
    }
    const e = (v2) => Math.max(0, Math.min(255, Math.round(v2))), c = { v: e(r) | e(g) << 8 | e(b3) << 16, r: e(r), g: e(g), b: e(b3), a };
    if (this.colours.size > 600) this.colours.clear();
    this.colours.set(k, c);
    return c;
  }
  /** Hands the path over, cut into dashes if asked to; returns its segments. */
  lay() {
    const f = this.nat.f32, at = this.m.seg >> 2, p2 = this.p, D2 = this.dash;
    if (!D2.length) {
      for (let i2 = 0, e = this.n * 4; i2 < e; i2++) f[at + i2] = p2[i2];
      return this.n;
    }
    let n = 0, i = 0, left = D2[0], on = true, lx = NaN, ly = NaN;
    for (let k = 0; k < this.n; k++) {
      const o = k * 4, ax = p2[o], ay = p2[o + 1], dx2 = p2[o + 2] - ax, dy2 = p2[o + 3] - ay, l = Math.hypot(dx2, dy2);
      if (ax !== lx || ay !== ly) {
        i = 0;
        left = D2[0];
        on = true;
      }
      lx = p2[o + 2];
      ly = p2[o + 3];
      for (let t = 0; t < l && n < SEGS; ) {
        const s = Math.min(left, l - t);
        if (on) {
          const q = at + n++ * 4;
          f[q] = ax + dx2 * t / l;
          f[q + 1] = ay + dy2 * t / l;
          f[q + 2] = ax + dx2 * (t + s) / l;
          f[q + 3] = ay + dy2 * (t + s) / l;
        }
        t += s;
        left -= s;
        if (left <= 1e-4) {
          i = (i + 1) % D2.length;
          left = D2[i];
          on = !on;
        }
      }
    }
    return n;
  }
  stroke(..._) {
    const n = this.lay();
    if (!n) return;
    const c = this.colour(this.strokeStyle), m = this.m;
    this.nat.ex.strokes(this.out, this.W, this.H, m.seg, n, m.mask, m.ext, this.lineWidth / 2, c.v, Math.min(1, this.globalAlpha) * c.a, 0, 0, 0, this.globalCompositeOperation === "lighter" ? 1 : 0);
  }
  /** A line `w` wide in one colour over a darker one that is `more` wider: every symbol stays readable over snow. */
  duo(col, w, more) {
    const n = this.lay();
    if (!n) return;
    const c = this.colour(col), m = this.m, a = Math.min(1, this.globalAlpha);
    this.nat.ex.strokes(this.out, this.W, this.H, m.seg, n, m.mask, m.ext, w / 2, c.v, a * c.a, (w + more) / 2, DARK, a * 0.5, 0);
  }
  fill(..._) {
    const c = this.colour(this.fillStyle), m = this.m, p2 = this.p, f = this.nat.f32, at = m.seg >> 2;
    let n = this.n;
    if (!n) return;
    f.set(p2.subarray(0, n * 4), at);
    for (let k = 0; k < this.starts.length; k++) {
      const a = this.starts[k], b3 = this.starts[k + 1] ?? this.n;
      if (b3 <= a || n >= SEGS) continue;
      const o = a * 4, e = b3 * 4 - 2;
      if (p2[o] !== p2[e] || p2[o + 1] !== p2[e + 1]) {
        const q = at + n++ * 4;
        f[q] = p2[e];
        f[q + 1] = p2[e + 1];
        f[q + 2] = p2[o];
        f[q + 3] = p2[o + 1];
      }
    }
    this.nat.ex.fills(this.out, this.W, this.H, m.seg, n, m.acc, c.v, Math.min(1, this.globalAlpha) * c.a, this.globalCompositeOperation === "lighter" ? 1 : 0);
  }
  fillRect(x2, y2, w, h) {
    const n = this.n, q = this.p.slice(0, 16), s = this.starts, x0 = this.x, y0 = this.y;
    this.n = 0;
    this.starts = [];
    this.rect(x2, y2, w, h);
    this.fill();
    this.p.set(q);
    this.n = n;
    this.starts = s;
    this.x = x0;
    this.y = y0;
  }
  // ── lettering ──────────────────────────────────────────────────────────────
  /** Draws letters once into our memory: white, and a dark halo of `edge` pixels. */
  cut(f, s) {
    const cv = this.cv ??= document.createElement("canvas");
    let g = cv.getContext("2d", { willReadFrequently: true });
    g.font = f.font;
    const adv = [...s].map((c) => g.measureText(c).width), w = adv.map((a) => Math.ceil(a) + f.pad * 2), W = w.reduce((a, b3) => a + b3, 0), H = f.h * 2, bytes2 = W * H * 4;
    if (this.top + bytes2 > this.m.typeEnd) {
      this.faces.clear();
      this.top = this.m.type;
      f.g.length = 0;
      f.more.clear();
      this.faces.set(f.font + f.edge, f);
      if (bytes2 > this.m.typeEnd - this.m.type) return;
    }
    if (cv.width < W || cv.height < H) {
      cv.width = Math.max(cv.width, W);
      cv.height = Math.max(cv.height, H);
      g = cv.getContext("2d", { willReadFrequently: true });
    }
    g.clearRect(0, 0, W, H);
    g.font = f.font;
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.lineJoin = "round";
    g.lineWidth = f.edge;
    g.strokeStyle = "rgba(0,16,12,.62)";
    g.fillStyle = "#fff";
    const at = this.top;
    let x2 = 0;
    [...s].forEach((c, i) => {
      g.fillText(c, x2 + f.pad, f.h / 2);
      g.strokeText(c, x2 + f.pad, f.h * 1.5);
      const q = { at: at + x2 * 4, halo: at + (f.h * W + x2) * 4, w: w[i], pitch: W, adv: adv[i] }, k = c.charCodeAt(0);
      if (k < 128) f.g[k] = q;
      else f.more.set(k, q);
      x2 += w[i];
    });
    const d = g.getImageData(0, 0, W, H).data;
    this.nat.u8.set(d, at);
    this.nat.ex.premul(at, W * H);
    this.top = at + bytes2 + 63 & ~63;
  }
  glyph(f, k) {
    const q = k < 128 ? f.g[k] : f.more.get(k);
    if (q || k === 32) return q;
    this.cut(f, String.fromCharCode(k));
    return k < 128 ? f.g[k] : f.more.get(k);
  }
  /** One line of lettering, centred on y, with a dark edge that keeps it readable over snow. */
  word(s, x2, y2, col, edge) {
    const al = Math.round(Math.min(1, this.globalAlpha) * 256), n = s.length;
    if (al < 2) return;
    edge = Math.round(edge * 2) / 2;
    if (this.font !== this.lastFont || edge !== this.lastEdge || !this.lastFace) {
      this.lastFont = this.font;
      this.lastEdge = edge;
      const key = this.font + edge;
      let f2 = this.faces.get(key);
      if (!f2) {
        const px = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 12);
        f2 = { font: this.font, edge, h: Math.ceil(px * 1.5) + 4, pad: Math.ceil(edge / 2) + 1, g: [], more: /* @__PURE__ */ new Map() };
        this.faces.set(key, f2);
        this.cut(f2, CHARS);
      }
      this.lastFace = f2;
    }
    const f = this.lastFace, gap = f.g[48]?.adv ?? 0;
    let w = 0;
    for (let i = 0; i < n; i++) w += this.glyph(f, s.charCodeAt(i))?.adv ?? gap;
    const c = this.colour(col), ex = this.nat.ex, Y = Math.round(y2 - f.h / 2), k = al / 255, r = Math.round(c.r * k), g = Math.round(c.g * k), b3 = Math.round(c.b * k), X0 = this.textAlign === "center" ? x2 - w / 2 : this.textAlign === "right" ? x2 - w : x2, { out, W, H } = this;
    if (X0 > W || X0 + w < 0 || Y > H || Y + f.h < 0) return;
    for (let pass2 = 0; pass2 < 2; pass2++) {
      let X = X0;
      for (let i = 0; i < n; i++) {
        const q = this.glyph(f, s.charCodeAt(i));
        if (q) ex.stamp(out, W, H, pass2 ? q.at : q.halo, q.pitch, q.w, f.h, Math.round(X) - f.pad, Y, pass2 ? r : al, pass2 ? g : al, pass2 ? b3 : al, al);
        X += q?.adv ?? gap;
      }
    }
  }
  lastFont = "";
  lastEdge = -1;
  lastFace = null;
};

// ../../../home/user/sandbox/src/game/viewer.ts
var TX2 = 23e5;
var PX = 4e6;
var RUNS = 24e3;
var INK = 7e5;
var ICE = 4e4;
var RIMS = 3e4;
var ART = 7 << 20;
var TYPE = 6 << 20;
var PICS = 14 << 20;
var MINI = { w: 320, h: 180 };
var LEVEL = [1, 2 / 3, 1 / 2];
var Viewer = class _Viewer {
  constructor(n, s, a) {
    this.n = n;
    this.front = s[0];
    this.back = s[1];
    this.a = a;
    this.ink = new Ink(n, { seg: a.seg, mask: a.mask, ext: a.ext, acc: a.acc, type: a.type, typeEnd: a.type + TYPE });
  }
  n;
  a;
  k = 1;
  s = 1;
  full = 0;
  /** Draws symbols, lettering and lines into the finished picture. */
  ink;
  used = [];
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
  /** Follow outlines in two layers. Off only for comparison. */
  split = true;
  /** Rectangles that turn to frosted glass, in display pixels: left, top, right, bottom, corner radius. */
  glass = [];
  /** Results of probe(): terrain distance, cloud transmittance and cloud distance. */
  dist = 1e9;
  T = 1;
  cloud = 1e9;
  static async create(plain = false, strips = 1) {
    const b3 = new Bump(65536), stack = b3.take(STACK), wtab = b3.take(8192), side = () => ({ c: b3.take(CTX), pol: b3.take(TX2 * 4 + 4e5), idp: b3.take(TX2 / 4 + 9e4), near: b3.take(TX2 / 4 + 9e4), tdp: b3.take(TX2 + 36e4), raw: b3.take(TX2 / 64 + 3e4), flt: b3.take(TX2 / 64 + 3e4), rim: b3.take(RIMS * 12), rims: 0, span: b3.take(TX2 / 32 + 6e4), pitch: 0, lay: null });
    const s = [side(), side()], a = { out: b3.take(PX * 4 + 256), runs: b3.take(RUNS * 8), ink: b3.take(INK * 4), low: b3.take(PX * 2 + 256), row: b3.take(4096 * 4 + 256), gu: b3.take(7e4 * 4), gv: b3.take(7e4 * 4), gq: b3.take(1024 * 4), tmp: b3.take(TX2 / 4 + 9e4), ice: b3.take(ICE * 16), stage: b3.take(strips > 1 ? TX2 * 4 + 4e5 : 64), list: b3.take(4096), art: b3.take(ART), wt: wtab, cells: b3.take(7e4 * 12), n: b3.take(64), seg: b3.take(SEGS * 16), mask: b3.take(PX), ext: b3.take(4096 * 8), acc: b3.take(4096 * 4 + 64), type: b3.take(TYPE), pics: b3.take(PICS), mini: b3.take(MINI.w * MINI.h * 4) }, n = await nativeAsync(stack + STACK, Math.ceil((b3.at + 65536) / 65536), plain);
    weights(n, wtab);
    for (const q of s) for (const [k, v2] of [[I.POL, q.pol], [I.IDP, q.near], [I.RAWD, q.idp], [I.TDP, q.tdp], [I.FLT, q.flt], [I.GU, a.gu], [I.GV, a.gv], [I.GQ, a.gq], [I.WTAB, wtab]]) n.i32[(q.c >> 2) + k] = v2;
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
    if (l.pole) q.rims = 0;
    else {
      ex.rims(q.c, q.rim, RIMS, this.a.n, q.span);
      q.rims = i32[this.a.n >> 2];
    }
  }
  /**
   * The world as seen from camera `p`, W x H pixels. A level above 0 works on a
   * smaller picture and stretches it smoothly, several times faster than the
   * browser would. The image aliases our memory and is valid until the next call.
   */
  render(p2, W, H, level = 0, full = H) {
    const { f32, i32, ex, mem } = this.n, k = this.k = LEVEL[level], w = Math.ceil(W * k - 1e-6), h = Math.ceil(H * k - 1e-6), q = this.front, l = q.lay, fo = (q.c >> 2) + FO, gw = this.gw = Math.ceil(w / 8) + 1, gh = this.gh = Math.ceil(h / 8) + 1, gs = this.gs = gw + 3 & ~3, dx2 = wrapD(p2[0] - l.x), dy2 = p2[1] - l.y, dz = wrapD(p2[2] - l.z);
    f32[fo + F.DX] = dx2;
    f32[fo + F.DY] = dy2;
    f32[fo + F.DZ] = dz;
    for (let i = 0; i < 9; i++) f32[fo + F.VB + i] = p2[3 + i];
    f32[fo + F.VF] = p2[P.FOC] * k;
    f32[fo + F.VW] = W * k;
    f32[fo + F.VH] = H * k;
    f32[fo + P.TM] = p2[P.TM];
    f32[fo + P.HH] = p2[P.HH];
    i32[(q.c >> 2) + I.OUT] = level ? this.a.low : this.a.out;
    const d = p2[10] * l.pole;
    f32[fo + F.PXS] = d > 0.02 ? (W / 2 + p2[P.FOC] * p2[4] * l.pole / d) * k : -1e9;
    f32[fo + F.PYS] = d > 0.02 ? (H / 2 - p2[P.FOC] * p2[7] * l.pole / d) * k : -1e9;
    ex.grid(q.c, gw, gh, gs, dx2 * dx2 + dy2 * dy2 + dz * dz > 1e-4 ? 1 : 0);
    const two = q.rims > 0 && this.split;
    if (two) ex.split(q.c, q.rim, q.rims, this.a.cells, gw, gh);
    ex.warp(q.c, gw, gh, gs, w, h, two ? this.a.cells : 0);
    if (two) ex.relief2(q.c, this.a.cells, gw, gh, w, h, this.a.cells + 7e4 * 8, q.span);
    if (this.under) {
      this.s = k;
      this.to = { at: level ? this.a.low : this.a.out, w, h };
      this.under();
    }
    if (level) ex.grow(this.a.low, w, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
    this.s = 1;
    this.to = { at: this.a.out, w: W, h: H };
    this.full = full;
    this.ink.aim(this.a.out, W, H);
    if (!this.img || this.img.width !== W || this.img.height !== full) {
      this.px = new Uint8ClampedArray(mem.buffer, this.a.out, W * full * 4);
      this.img = new ImageData(this.px, W, full);
    }
    return this.img;
  }
  /** Lays the painted cockpit over the world and turns panels to frosted glass. Instruments may still be drawn on top. */
  finish() {
    const { ex } = this.n, W = this.to.w, full = this.full;
    if (this.nr) ex.lay(this.a.out, this.a.runs, this.nr, this.a.ink);
    for (const g of this.glass) {
      const x0 = clamp(g[0] | 0, 0, W), y0 = clamp(g[1] | 0, 0, full), x1 = clamp(g[2] | 0, 0, W), y1 = clamp(g[3] | 0, 0, full);
      if (((x1 - x0) / 16 + 2) * ((y1 - y0) / 16 + 2) < ICE) ex.frost(this.a.out, W, x0, y0, x1, y1, this.a.ice, Math.min(g[4], x1 - x0 >> 1, y1 - y0 >> 1));
    }
    return this.img;
  }
  /** Files an aircraft picture; null when there is no room. */
  keep(d, w, h) {
    const span = d.length + 3 & ~3, n = span + h * 4 + 63 & ~63, U = this.used;
    let at = this.a.pics, i = 0;
    for (; i < U.length; i++) {
      if (U[i].at - at >= n) break;
      at = U[i].at + U[i].n;
    }
    if (at + n > this.a.pics + PICS) return null;
    const p2 = { at, w, h, n, span: at + span };
    U.splice(i, 0, p2);
    this.n.u8.set(d, at);
    this.n.ex.spans(at, w, h, p2.span);
    return p2;
  }
  free(p2) {
    const i = this.used.indexOf(p2);
    if (i >= 0) this.used.splice(i, 1);
  }
  /** Draws a filed picture under the canvas matrix `m`. */
  picture(p2, m, alpha, light = 1) {
    const t = this.to, c = 255 * light;
    this.n.ex.blit(t.at, t.w, t.h, p2.at, p2.w, p2.w, p2.h, this.a.wt, m[0], m[1], m[2], m[3], m[4], m[5], c, c, c, Math.min(256, alpha * 256), 0, p2.span);
  }
  /** Refreshes the small copy of the view. */
  mini() {
    const { w: W, h: H, at } = this.to, u = this.n.i32, d = this.a.mini >> 2, s = at >> 2;
    for (let y2 = 0; y2 < MINI.h; y2++) for (let x2 = 0, r = s + (y2 * H / MINI.h | 0) * W; x2 < MINI.w; x2++) u[d + y2 * MINI.w + x2] = u[r + (x2 * W / MINI.w | 0)];
  }
  /** A drop at x, y showing the part X Y w h of the small copy upside down. */
  bead(x2, y2, rx, ry, X, Y, w, h, alpha) {
    const t = this.to;
    w |= 0;
    h |= 0;
    if (w < 3 || h < 3) return;
    this.n.ex.blit(t.at, t.w, t.h, this.a.mini + ((Y | 0) * MINI.w + (X | 0)) * 4, MINI.w, w, h, this.a.wt, -2 * rx / w, 0, 0, -2 * ry / h, x2 + rx, y2 + ry, 255, 255, 255, Math.min(256, alpha * 256), 2, 0);
  }
  /** Tints the edges of the view, or all of it. */
  veil(r, g, b3, a, even = false) {
    if (a < 0.02) return;
    const t = this.to;
    this.n.ex.veil(t.at, t.w, t.h, r | g << 8 | b3 << 16, Math.min(1, a), even ? 1 : 0, this.a.acc);
  }
  /** Copies finished opaque pixels into the picture. Below the view they stay until they are replaced. */
  paste(d, x2, y2, w, h) {
    const W = this.to.w, u = this.n.u8;
    for (let r = 0; r < h; r++) u.set(d.subarray(r * w * 4, (r + 1) * w * 4), this.a.out + ((y2 + r) * W + x2) * 4);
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
  sprite(img, a, b3, c, d, e, f, R, G, B, alpha, add, cell = 0, sx = 0, sy = 0) {
    const at = this.tex.get(img) ?? this.load(img), W = img.width, H = img.height, k = this.s, t = this.to;
    if (at < 0) return;
    this.n.ex.blit(t.at, t.w, t.h, at + (sy * W + sx) * 4, W, cell || W, cell || H, this.a.wt, a * k, b3 * k, c * k, d * k, e * k, f * k, R, G, B, Math.min(256, alpha * 256), (add ? 1 : 0) | (cell ? 2 : 0), 0);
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
    const pre = (v2) => {
      const a = v2 >>> 24, f = (c) => Math.round(c * a / 255);
      return f(v2 & 255) | f(v2 >>> 8 & 255) << 8 | f(v2 >>> 16 & 255) << 16 | a << 24 | 0;
    };
    for (let y2 = 0; y2 < top; y2++) for (let x2 = 0, r = y2 * W; x2 < W; ) {
      if (s[r + x2] >>> 24 < 3) {
        x2++;
        continue;
      }
      const x0 = x2;
      while (x2 < W && s[r + x2] >>> 24 >= 3) {
        if (k >= INK) return false;
        i32[(this.a.ink >> 2) + k++] = pre(s[r + x2++]);
      }
      if (n >= RUNS) return false;
      i32[(this.a.runs >> 2) + n * 2] = r + x0;
      i32[(this.a.runs >> 2) + n++ * 2 + 1] = x2 - x0;
    }
    for (let i = top * W; i < W * H; i++) {
      const v2 = pre(s[i]);
      i32[o + i] = (v2 & 255) + 5 * (1 - (v2 >>> 24) / 255) | v2 & 16776960 | 4278190080;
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
    const { f32 } = this.n, i = clamp(x2 * this.k / 8 | 0, 0, this.gw - 1), j = clamp(y2 * this.k / 8 | 0, 0, this.gh - 1), g = j * this.gs + i, u = f32[(this.a.gu >> 2) + g], v2 = f32[(this.a.gv >> 2) + g];
    const m = clamp((l.pole ? (u % l.nC + l.nC) % l.nC : u) / 4, 0, (l.nC >> 2) - 1) | 0, r = clamp(v2 / 4, 0, l.ds - 2) | 0, o = (this.front.tdp >> 2) + (m * l.ds + r) * 4;
    this.dist = f32[o] || 1e9;
    this.T = f32[o + 1];
    this.cloud = f32[o + 2];
  }
  /** How far the view axis has turned past what the pass covers, radians; 0 while it is inside. */
  outside(p2) {
    const l = this.front.lay;
    if (!l || l.pole) return 0;
    const u = (l.az0 + wrapPi(Math.atan2(p2[9], -p2[11]) - l.az0)) * l.uS - l.c0;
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
      for (let k = 0; k < 8; k++) c2 = c2 & 1 ? c2 >>> 1 ^ 3988292384 : c2 >>> 1;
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
    const r = y2 * (w * z2 * 3 + 1);
    for (let x2 = 0; x2 < w * z2; x2++) {
      const s = (((y2 / z2 | 0) + y0) * W + (x2 / z2 | 0) + x0) * 4;
      raw[r + 1 + x2 * 3] = d[s];
      raw[r + 2 + x2 * 3] = d[s + 1];
      raw[r + 3 + x2 * 3] = d[s + 2];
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
function cam(x2, y2, z2, yaw2, pitch, roll = 0, W = 1280, H = 720, foc = 0.74, q = 0.9, gr = 0.0145, sh = 0.18) {
  const env = new Env();
  env.setWeather(0, true);
  env.tod = 8.4;
  env.todAuto = false;
  env.sky = D.pack;
  env.tick(0, 8.4, 0, 20260);
  env.locate(D.climate, x2, z2);
  const p2 = new Float64Array(P.SIZE), cy = Math.cos(yaw2), sy = Math.sin(yaw2), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
  for (let i = 0; i < 3; i++) {
    p2[3 + i] = r0[i] * cr + u0[i] * sr;
    p2[6 + i] = u0[i] * cr - r0[i] * sr;
    p2[9 + i] = f[i];
  }
  p2[0] = x2;
  p2[1] = y2;
  p2[2] = z2;
  p2[P.FOC] = foc * W;
  p2[P.W] = W;
  p2[P.H] = H;
  env.fill(p2, 0, y2, f);
  p2[P.GR] = gr;
  p2[P.CS] = W * q > 1300 ? 6 : 4;
  p2[P.Q] = q;
  p2[P.FAR] = 42e3;
  p2[P.SH] = sh;
  return p2;
}
function pass(p2, views2) {
  const v2 = views2 ?? Float64Array.from([...p2.subarray(3, 12), p2[P.FOC]]);
  const t = performance.now();
  strip.begin({ id: 1, p: p2, views: v2, sky: null, bloom: null, i: 0, n: 1 });
  while (!strip.step(Infinity)) ;
  const s = strip.finish(null), ms = performance.now() - t;
  viewer.put(s, 1);
  viewer.swap();
  return { ms, tx: s.tx, lay: s.lay };
}
function show(p2, level = 0) {
  const W = p2[P.W], H = p2[P.H];
  return viewer.render(p2, W, H, level).data;
}

// move.ts
var reg = +(process.argv[3] ?? 14);
var tag = process.argv[2];
var dy = +(process.argv[4] ?? 260);
var dx = +(process.argv[5] ?? 18);
var x = D.spawn[reg * 2];
var z = D.spawn[reg * 2 + 1];
var y = Math.max(30, D.height[((z / 24 | 0) & 2047) * 2048 + ((x / 24 | 0) & 2047)] / 16 - 420) + dy;
var yaw = +(process.argv[6] ?? 0.6);
var b2 = cam(x + dx, y + 1, z - dx * 0.8, yaw + 0.01, -0.08);
pass(b2);
var T2 = show(b2).slice();
png(`/tmp/qa/${tag}_t.png`, T2, 1280, 720);
var p = pass(cam(x, y, z, yaw, -0.08));
var v = viewer;
var err = (I2) => {
  let s = 0, n = 0;
  for (let i = 0; i < I2.length; i += 4) {
    const e = Math.abs(I2[i] - T2[i]) + Math.abs(I2[i + 1] - T2[i + 1]) + Math.abs(I2[i + 2] - T2[i + 2]);
    s += e / 3;
    if (e > 90) n++;
  }
  return `mae ${(s / (I2.length / 4)).toFixed(2)} bad ${(n / (I2.length / 4) * 100).toFixed(2)}%`;
};
for (const sp of [false, true]) {
  v.split = sp;
  let I2, best = 1e9;
  for (let i = 0; i < 30; i++) {
    const t = performance.now();
    I2 = show(b2);
    best = Math.min(best, performance.now() - t);
  }
  png(`/tmp/qa/${tag}_${sp ? "two" : "one"}.png`, I2, 1280, 720);
  console.log(sp ? "two-layer" : "mesh", best.toFixed(2), "ms", err(I2), "rims", v.front.rims);
}
