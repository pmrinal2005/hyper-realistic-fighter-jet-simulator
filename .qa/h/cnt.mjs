// <define:import.meta.env>
var define_import_meta_env_default = {};

// lib.ts
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize } from "node:v8";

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
function blend(w2, col) {
  let s = 0;
  for (let k = 0, o = col; k < NB; k++, o += BF.SIZE) if (w2[k] > 2e-3) s += w2[k] * BLUT[o];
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
    const t = WEATHERS[this.weather], a = ease(0.42, dt), w2 = this.w;
    w2.cover += (t.cover - w2.cover) * a;
    w2.dens += (t.dens - w2.dens) * a;
    w2.base += (t.base - w2.base) * a;
    w2.top += (t.top - w2.top) * a;
    w2.cirrus += (t.cirrus - w2.cirrus) * a;
    w2.haze += (t.haze - w2.haze) * a;
    w2.mist += (t.mist - w2.mist) * a;
    w2.rain += (t.rain - w2.rain) * a;
    w2.snow += (t.snow - w2.snow) * a;
    w2.storm += (t.storm - w2.storm) * a;
    w2.turb += (t.turb - w2.turb) * a;
    w2.wet += (t.wet - w2.wet) * a;
    w2.wind += (t.wind - w2.wind) * a;
    this.windX = this.clock * 9 % (WORLD / 2);
    this.windZ = this.clock * 4 % (WORLD / 2);
    this.sun = sunState(this.tod);
  }
  /** Sample climate at a position into biome[], temp and humidity. */
  locate(climate, x, z) {
    const u = wrapW(x) / WORLD * CL, v = wrapW(z) / WORLD * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m = CL - 1;
    const a = ((j & m) * CL + (i & m)) * CLW, b2 = ((j & m) * CL + (i + 1 & m)) * CLW, c2 = ((j + 1 & m) * CL + (i & m)) * CLW, d = ((j + 1 & m) * CL + (i + 1 & m)) * CLW;
    let s = 0;
    for (let k = 0; k < NB; k++) {
      const w2 = (climate[a + k] * (1 - fu) + climate[b2 + k] * fu) * (1 - fv) + (climate[c2 + k] * (1 - fu) + climate[d + k] * fu) * fv;
      this.biome[k] = w2;
      s += w2;
    }
    for (let k = 0; k < NB; k++) this.biome[k] /= s || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + NB] * (1 - fu) + climate[b2 + NB] * fu) * (1 - fv) + (climate[c2 + NB] * (1 - fu) + climate[d + NB] * fu) * fv) / 255;
  }
  /** Mie multiplier requested for the sky table. */
  mie() {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }
  fill(p, dt, camY, fwd) {
    const s = this.sky, w2 = this.w, sun = this.sun;
    if (!s) return;
    const lum = (c2) => c2[0] * 0.25 + c2[1] * 0.65 + c2[2] * 0.1;
    const over = smooth(0.62, 0.86, w2.cover), under = 1 - smooth(w2.base + 200, w2.top, camY), oc = over * under;
    const dir = sun.dir, look = Math.max(0, fwd[0] * dir[0] + fwd[1] * dir[1] + fwd[2] * dir[2]);
    const key = 0.2 * (lum(s.sun) * Math.max(0.16, dir[1]) + lum(s.amb));
    const target = clamp(0.37 / Math.pow(key + 4e-4, 0.56) * (1 - 0.26 * Math.pow(look, 6) * (sun.useMoon ? 0 : 1) * (1 - oc)) * (1 + 0.75 * smooth(-0.55, -0.95, fwd[1]) * smooth(0.75, 0.15, dir[1])), 0.3, 15);
    this.exposure += (target - this.exposure) * (dt <= 0 ? 1 : ease(1.5, dt));
    const ex = this.exposure, dim = 1 - 0.38 * oc - 0.2 * w2.storm * under;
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
      p[P.FG + k] = 1 - 0.42 * oc - 0.24 * w2.storm * under + fl * 0.35;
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
    const hz = w2.haze * (0.6 + this.humidity * 0.8);
    p[P.FR] = 52e-7;
    p[P.FR + 1] = 115e-7;
    p[P.FR + 2] = 25e-6;
    p[P.FM] = 9e-6 * hz;
    const vm = blend(bm, BF.MIST) * (1 - 0.6 * Math.min(1, w2.wind / 14)), wm = 42e-5 * w2.mist + 6e-5 * w2.rain + 11e-5 * w2.snow;
    p[P.MI] = wm + vm;
    p[P.MH] = (wm * (230 + 420 * (w2.rain + w2.snow)) + vm * blend(bm, BF.MISTH)) / (wm + vm + 1e-12) || 230;
    p[P.EX] = ex;
    p[P.TM] = this.clock;
    p[P.NI] = smooth(1.5 * DEG, -7 * DEG, sun.el);
    p[P.WE] = w2.wet;
    p[P.WI] = clamp(w2.wind / 18, 0.1, 1);
    p[P.CB] = w2.base;
    p[P.CT] = w2.top;
    p[P.CV] = w2.cover;
    p[P.CD] = 0.0125 * w2.dens;
    p[P.WX] = this.windX;
    p[P.WZ] = this.windZ;
    p[P.CI] = w2.cirrus;
    p[P.ST] = w2.storm;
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

// ../../../home/user/sandbox/src/game/native.gen.ts
var I = { "HM": 0, "AL": 7, "EM": 14, "MT": 21, "DET": 28, "BLM": 31, "BN": 32, "BC": 33, "WAVES": 34, "WISP": 35, "MAXC": 36, "LGT": 37, "BX": 39, "TONE": 40, "WTAB": 41, "BY": 42, "BW": 43, "LUT": 44, "RCL": 45, "MXF": 46, "STEP": 48, "GRX": 49, "LEV": 50, "GLV": 51, "GRZ": 52, "SLOPE": 53, "COSR": 54, "SECR": 55, "FOG": 56, "COLA": 57, "ROWLO": 58, "ROWHI": 59, "ROWT": 60, "DEP": 61, "FLAG": 62, "WI": 63, "WH": 64, "WW": 65, "COL": 66, "WF": 67, "WS": 68, "CT": 69, "CZ": 70, "SK": 71, "EROW": 72, "EFR": 73, "RE": 74, "CLD": 75, "CLZ": 76, "SKY": 77, "POL": 78, "IDP": 79, "TDP": 80, "K": 81, "CS": 82, "RL0": 83, "NR": 84, "RB": 85, "STRIDE": 86, "NL": 87, "POLE": 88, "DS": 89, "NC": 90, "CELA": 91, "CLO": 92, "CHI": 93, "SKYE": 94, "HZE": 95, "GU": 96, "GV": 97, "GQ": 98, "OUT": 99, "VOL": 100, "OCC": 103, "THR": 104, "AMB": 105, "CIR": 106, "GC": 107, "GZ": 108, "GM": 109, "GS": 110, "GJ0": 111, "GNJ": 112, "GR0": 113, "GNR": 114, "GNA": 115, "GAZ": 116, "GSL": 117, "MWAY": 118, "GEN": 119, "TMPC": 120, "RAYS": 121, "BH": 122, "FLT": 123, "PITCH": 122, "W1": 124, "W2": 125, "WY": 126, "LC": 127 };
var F = { "VS": 124, "US": 125, "HMAX": 126, "AZ0": 127, "C0": 128, "HZI": 129, "HZF": 130, "HZT": 131, "DX": 132, "DY": 133, "DZ": 134, "VB": 135, "VF": 144, "VW": 145, "VH": 146, "GDX": 147, "GDY": 148, "GDZ": 149, "GUS": 150, "GVS": 151, "PXS": 152, "PYS": 153, "MWK": 154, "GEX": 155, "IVS": 156, "JB": 124, "JBOX": 172, "JFOC": 177, "JCX": 178, "JCY": 179, "JSUN": 180, "JLOD": 183, "JX": 184 };
var SIMD = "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";
var SCALAR = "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aiAQaioCAJcgBCAHIA0gByANSBsgA2xBAnRqIBBqKgIAlzgCACAMIQkLIAMgDEYNACAJQQJ0IQwgAyAJayEQA0AgACAMaiIVIBggDGoiDyoCACAGIAxqIgkqAgCXIBcgDGoiDioCAJc4AgAgFUEEaiAPQQRqKgIAIAlBBGoqAgCXIA5BBGoqAgCXOAIAIAxBCGohDCAQQX5qIhANAAsLIAAgC2ohACAFQQFqIQUgBiALaiEGIA0gAkcNAAsLC40aAiJ/CH0CQCAEIAJMDQAgBSADTA0AIAUgA2siCEEPakEEdSEJIAQgAmtBD2pBBHUiCkEBaiELAkAgCkEASA0AIARBf2ohDCAFQX9qIQ0gCUEAIAlBAEobIQ4gAkEJaiEPIApBBHRBEGohECAGIRFBACESA0AgACANIAMgEkEEdCADaiITQQNqIhQgAyAUShsiFCANIBRIGyABbEECdGohFSAAIA0gAyATQX1qIhQgAyAUShsiFCANIBRIGyABbEECdGohFiAAIA0gAyATQXdqIhQgAyAUShsiFCANIBRIGyABbEECdGohFyAAIA0gAyATQQlqIhMgAyATShsiEyANIBNIGyABbEECdGohGEF/IRkgESEUIA8hEwNAIBggDCACIBNBemoiGiACIBpKGyIaIAwgGkgbQQJ0IhpqKAIAIRsgGCAMIAIgE0F0aiIcIAIgHEobIhwgDCAcSBtBAnQiHGooAgAhHSAYIAwgAiATQW5qIh4gAiAeShsiHiAMIB5IG0ECdCIeaigCACEfIBUgGmooAgAhICAVIBxqKAIAISEgFSAeaigCACEiIBYgGmooAgAhIyAWIBxqKAIAISQgFiAeaigCACElIBcgGmooAgAhGiAXIBxqKAIAIRwgFyAeaigCACEeIBggDCACIBMgAiATShsiJiAMICZIG0ECdCImaigCACEnIBUgJmooAgAhKCAWICZqKAIAISkgFyAmaigCACEmIBRBADYCDCAUICdB/wFxIBtB/wFxIB1B/wFxIB9B/wFxIChB/wFxICBB/wFxICFB/wFxICJB/wFxIClB/wFxICNB/wFxICRB/wFxICVB/wFxICZB/wFxIBpB/wFxIBxB/wFxIB5B/wFxampqampqampqampqampqs0MAAIBAlDgCACAUICdBEHZB/wFxIBtBEHZB/wFxIB1BEHZB/wFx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";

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
  const b2 = new Bump(65536), lv = (size, n = N, c2 = LEVELS) => Array.from({ length: c2 }, (_, l) => b2.take((n >> l) * (n >> l) * size));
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
    mxf: b2.take(512 * 512 * 4 + 128 * 128 * 2),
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
  const go = (c2) => new WebAssembly.Instance(new WebAssembly.Module(c2), { env: { memory: m } }).exports;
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

// ../../../home/user/sandbox/src/game/cpuCore.ts
var BIAS = 2 * N;
var FB = 14;
var BIN = 300;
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
  const r = mulberry(4021), s = new Float32Array(NS * 5), c2 = Math.cos(GT), n = Math.sin(GT);
  for (let i = 0; i < NS; i++) {
    const g = i % 3 === 0, a = r() * 6.2832;
    let z = g ? (r() + r() + r() - 1.5) * 0.3 : r() * 2 - 1;
    const q = Math.sqrt(1 - z * z), x = q * Math.cos(a);
    let y = q * Math.sin(a);
    if (g) {
      const t = y * c2 - z * n;
      z = y * n + z * c2;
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
function bind(n, c2) {
  const w2 = n.i32, o = c2 >> 2, set = (k, a) => a.forEach((v, i) => {
    w2[o + k + i] = v;
  });
  set(I.HM, MAP.hm);
  set(I.AL, MAP.al);
  set(I.EM, MAP.em);
  set(I.MT, MAP.mt);
  set(I.DET, MAP.det);
  set(I.LGT, MAP.lgt);
  set(I.VOL, MAP.vol);
  w2[o + I.WAVES] = MAP.waves;
  w2[o + I.WISP] = MAP.wisp;
  w2[o + I.MAXC] = MAP.maxC;
  w2[o + I.MXF] = MAP.mxf;
  w2[o + I.CIR] = MAP.cir;
  w2[o + I.OCC] = MAP.occ;
  w2[o + I.TONE] = MAP.tone;
  w2[o + I.WTAB] = MAP.wtab;
  w2[o + I.W1] = MAP.w1;
  w2[o + I.W2] = MAP.w2;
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
    const base = MAP.end + index * STRIP_MEM, b2 = this.room = new Bump(base, base + STRIP_MEM), stack = b2.take(STACK);
    this.n = native(mem, stack + STACK, plain);
    const f = (k) => b2.take(k * 4), g = (k) => b2.take(k * 16), R = 9100;
    const a = this.a = {
      c: b2.take(CTX),
      step: f(1024),
      lev: b2.take(1024),
      glv: b2.take(1024),
      grx: f(R),
      grz: f(R),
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
    const w2 = this.n.i32, S = [[I.STEP, a.step], [I.LEV, a.lev], [I.GLV, a.glv], [I.GRX, a.grx], [I.GRZ, a.grz], [I.SLOPE, a.slope], [I.COSR, a.cosr], [I.SECR, a.secr], [I.FOG, a.fog], [I.COLA, a.cola], [I.TMPC, a.rowT], [I.DEP, a.dep], [I.FLAG, a.flag], [I.WI, a.wi], [I.WH, a.wh], [I.WW, a.ww], [I.WY, a.wy], [I.COL, a.col], [I.WF, a.wf], [I.WS, a.ws], [I.CT, a.ct], [I.CZ, a.cz], [I.SK, a.sk], [I.EROW, a.erow], [I.EFR, a.efr], [I.RE, a.re], [I.SKY, a.sky], [I.CELA, a.cela], [I.CLO, a.clo], [I.CHI, a.chi], [I.SKYE, a.skye], [I.HZE, a.hze], [I.LUT, a.lut], [I.POL, a.pol], [I.IDP, a.idp], [I.TDP, a.tdp], [I.FLT, a.flt], [I.CLD, a.cld], [I.CLZ, a.clz], [I.ROWLO, a.lo], [I.ROWHI, a.hi], [I.BN, a.bn], [I.BC, a.bc], [I.RCL, MAP.sky[0].rcl]];
    for (const [k, v] of S) w2[(a.c >> 2) + k] = v;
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
    const a = h[o + (Y0 | X0)], b2 = h[o + (Y0 | X1)], c2 = h[o + (Y1 | X0)], d = h[o + (Y1 | X1)], y = (a + (b2 - a) * fx + (c2 + (d - c2) * fx - a - (b2 - a) * fx) * fy) * H_SCALE - H_OFF;
    return y < 0 ? 0 : y;
  }
  /** Lit surface colour under the camera: feeds the reflections on aircraft bellies. */
  groundTint(p, out) {
    const l = 4, sh = LOGN - l, m = (1 << sh) - 1, x = Math.floor(p[0] / TEXEL / 16) & m, y = Math.floor(p[2] / TEXEL / 16) & m;
    const v = this.n.i32[(MAP.al[l] >> 2) + ((y & -4) << sh | (y & 3) << 2 | (x & -4) << 2 | x & 3)], wet = this.n.u16[(MAP.hm[l] >> 1) + ((y & -4) << sh | (y & 3) << 3 | (x & -8) << 2 | x & 7)] * H_SCALE < H_OFF, up = Math.max(0.05, p[P.LD + 1]);
    for (let k = 0; k < 3; k++) {
      const li = p[P.LC + k] * up + p[P.AM + k];
      out[k] = wet ? (p[P.DP + k] * 1.6 + 0.012) * li + p[P.AM + k] * 0.09 : SQ[v >>> k * 8 & 255] * li;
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
            let e = U[o2 + 1], c2 = U[o2 + gw], d = U[o2 + gw + 1];
            if (pole) {
              e = a + wrapPi(e - a);
              c2 = a + wrapPi(c2 - a);
              d = a + wrapPi(d - a);
            }
            let l = Math.floor((Math.min(a, e, c2, d) + q.az0) * uS2) - q.c0 - 2, h = Math.floor((Math.max(a, e, c2, d) + q.az0) * uS2) - q.c0 + 3;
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
        let c2 = k * CS + n;
        if (pole) c2 = (c2 % nC + nC) % nC;
        else if (c2 < 0 || c2 >= nC) continue;
        if (i32[lo + c2] < l) l = i32[lo + c2];
        if (i32[hi + c2] > h) h = i32[hi + c2];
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
      const c2 = ((x0 + k) % BINX + BINX) % BINX * BINY;
      f32.fill(0, (this.a.bn >> 2) + c2 * 4, (this.a.bn >> 2) + (c2 + BINY) * 4);
      f32.fill(0, (this.a.bc >> 2) + c2, (this.a.bc >> 2) + c2 + BINY);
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
    const { f32, f64, i32, u8 } = this.n, q = this.lay, p = this.p, a = this.a, g = p[P.GR], CY = p[1], sl = a.slope >> 2, co = a.cosr >> 2, se = a.secr >> 2, { vS } = q, { RT, CS } = this;
    const agl = Math.max(90, CY - this.groundAt(p[0], p[2]));
    for (let k = 0; k < 1024; k++) {
      const d = ((k + 0.5) / 4.6) ** 2, foot = Math.max(d / vS, Math.min(d * d / (agl * vS), d * 0.05) * 0.4), l = Math.log2(foot / TEXEL) + 0.35, t = d * g;
      f32[(a.step >> 2) + k] = Math.max(2.4, d * g * 0.45);
      u8[a.lev + k] = l < 0 ? 0 : l > LEVELS - 1 ? LEVELS - 1 : l | 0;
      u8[a.glv + k] = t < 145 ? 0 : t < 310 ? 1 : 2;
    }
    const mh = p[P.MH], eR = Math.exp(-CY / 8e3), eM = Math.exp(-CY / 1500), eF = Math.exp(-CY / mh);
    for (let b2 = 0; b2 <= FB; b2++) {
      const h = b2 * BIN, d = CY - h, z = Math.abs(d) < 2, r = z ? eR : 8e3 * (Math.exp(-h / 8e3) - eR) / d, m = (z ? eM : 1500 * (Math.exp(-h / 1500) - eM) / d) * p[P.FM] + (z ? eF : mh * (Math.exp(-h / mh) - eF) / d) * p[P.MI];
      for (let c2 = 0; c2 < 3; c2++) f32[(a.fog >> 2) + b2 * 4 + c2] = p[P.FR + c2] * r + m;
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
    const o = a.c >> 2, fo = o + FO, w2 = i32;
    for (let i = 0; i < P.SIZE; i++) f32[fo + i] = p[i];
    f64[a.c + DO >> 3] = p[0] / TEXEL + BIAS;
    f64[(a.c + DO >> 3) + 1] = p[2] / TEXEL + BIAS;
    const hz = skyRow(0.012), hI = Math.min(SE - 2, hz | 0);
    f32[fo + F.VS] = vS;
    f32[fo + F.IVS] = 1 / vS;
    f32[fo + F.US] = q.uS;
    f32[fo + F.HMAX] = this.hMax;
    f32[fo + F.AZ0] = q.az0;
    f32[fo + F.C0] = q.c0;
    f32[fo + F.HZI] = hI;
    f32[fo + F.HZF] = hz - hI;
    f32[fo + F.HZT] = 0.4 * Math.min(1, p[P.MI] * 2500);
    w2[o + I.CS] = CS;
    w2[o + I.RL0] = this.rl0;
    w2[o + I.NR] = this.NR;
    w2[o + I.RB] = q.rB;
    w2[o + I.STRIDE] = q.stride;
    w2[o + I.NL] = this.nL;
    w2[o + I.POLE] = q.pole;
    w2[o + I.DS] = q.ds;
    w2[o + I.NC] = q.nC;
    if (sky) {
      const b2 = MAP.sky[sky.buf];
      w2[o + I.GC] = b2.g;
      w2[o + I.GZ] = b2.z;
      w2[o + I.RCL] = b2.rcl;
      w2[o + I.GJ0] = sky.j0;
      w2[o + I.GNJ] = sky.nj;
      w2[o + I.GR0] = sky.r0;
      w2[o + I.GNR] = sky.nr;
      w2[o + I.GNA] = sky.na;
      f32[fo + F.GEX] = p[P.EX] / sky.ex;
      f32[fo + F.GUS] = sky.ug;
      f32[fo + F.GVS] = sky.vg;
      f32[fo + F.GDX] = wrapD(p[0] - sky.x) + p[P.WX] - sky.wx;
      f32[fo + F.GDY] = p[1] - sky.y;
      f32[fo + F.GDZ] = wrapD(p[2] - sky.z) + p[P.WZ] - sky.wz;
    } else w2[o + I.GC] = 0;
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
        const c2 = this.col, near = sun && Math.abs(wrapPi(wrapPi((c2 + 4 + q.c0) / q.uS) - dA)) < rad + 8 / q.uS, e = Math.min(c1, c2 + (near ? 1 : 8));
        ex.columns(a.c, c2, e);
        if (near) this.disc(c2);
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
        for (let c2 = c0; c2 < c1; c2++) this.texels += Math.max(0, this.n.i32[hi + c2] - this.n.i32[lo + c2] + 1);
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
    const [x, y, w2, h] = this.bin, b2 = new Float32Array(w2 * h * 5), bn = a.bn >> 2, bc = a.bc >> 2;
    for (let i = 0, k = 0; i < w2; i++) {
      const c2 = ((x + i) % BINX + BINX) % BINX * BINY + y;
      for (let r = 0; r < h; r++, k += 5) {
        const s = bn + (c2 + r) * 4;
        b2[k] = f32[s];
        b2[k + 1] = f32[s + 1];
        b2[k + 2] = f32[s + 2];
        b2[k + 3] = f32[s + 3];
        b2[k + 4] = f32[bc + c2 + r];
      }
    }
    return { lay: { ...q, pitch }, blocks: Int32Array.from(this.blocks), cols: L, buf, bins: { x, y, w: w2, h, d: b2 }, ms: this.spent, tx: this.texels };
  }
  /** Sun or moon behind the finished column: disc, limb and a tight aureole, hidden by ridges and cloud. */
  disc(n) {
    const { f32, i32 } = this.n, q = this.lay, a0 = this.a, p = this.p, { CS, rl0 } = this, lx = p[P.DV], ly = p[P.DV + 1], lz = p[P.DV + 2], moon = p[P.MN] > 0, rad = moon ? 95e-4 : 68e-4, reach = moon ? 0.045 : 0.085, sl = a0.slope >> 2, co = a0.cosr >> 2, ct = a0.ct >> 2, { vS } = q, r0 = i32[(a0.lo >> 2) + n], r1 = i32[(a0.hi >> 2) + n];
    if (r1 < r0) return;
    const sA = f32[(a0.cola >> 2) + n * 4], cA = f32[(a0.cola >> 2) + n * 4 + 1], rT = i32[(a0.rowT >> 2) + n], cB = (a0.pol >> 2) + (n + i32[(a0.c >> 2) + I.LC]) * q.stride - q.rB, hl = 1 / Math.sqrt(lx * lx + lz * lz + 1e-9), m = (vmap(ly * hl) + 2) * vS | 0, w2 = Math.ceil(reach * vS), iRS = 1 / CS;
    for (let r = Math.max(rT, r0, m - w2), e = Math.min(r1, m + w2); r <= e; r++) {
      const c2 = f32[co + r], dx = sA * c2, dy = f32[sl + r] * c2, dz = -cA * c2, a = Math.sqrt(Math.max(0, 2 - 2 * (dx * lx + dy * ly + dz * lz)));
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
    const c2 = Math.cos(p[P.SA]), s = -Math.sin(p[P.SA]), sl = Math.sin(LAT2), cl = Math.cos(LAT2);
    for (let i = 0, o = 0; i < NS; i++, o += 5) {
      const a = STARS[o] * c2 - STARS[o + 1] * s, b2 = STARS[o] * s + STARS[o + 1] * c2, z = STARS[o + 2], Y = -b2 * cl + z * sl;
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
      const w2 = STARS[o + 4], kR = 0.78 + 0.22 * w2, kB = 1.06 - 0.3 * w2, n = m > 0.42 ? 2 : 1;
      for (let y = 1 - n; y <= n; y++) for (let x = 1 - n; x <= n; x++) {
        const cu = iu + x, rv = iv + y;
        if (cu < a || cu >= b2 || rv < i32[lo + cu] || rv > i32[hi + cu]) continue;
        const ex = u - cu, ey = v - rv, g = A * Math.exp(-(ex * ex + ey * ey) * (n > 1 ? 1.15 : 2.1)), t = pol + cu * stride + rv, d = i32[t];
        i32[t] = Math.min(255, (d & 255) + g * kR) | Math.min(255, (d >>> 8 & 255) + g * 0.95) << 8 | Math.min(255, (d >>> 16 & 255) + g * kB) << 16;
      }
    }
  }
};

// ../../../home/user/sandbox/src/game/hangar.ts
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

// ../../../home/user/sandbox/src/game/art.ts
function ctx2d(c2) {
  return c2.getContext("2d");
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
    for (let i = 0, c2 = 0; i < s.blocks.length; i += 2) {
      const a = s.blocks[i], w2 = s.blocks[i + 1] - a, m = w2 + 3 >> 2, k = w2 + 7 >> 3;
      u8.set(d.subarray(P0 + (c2 >> 2) * l.ds * 4, P0 + ((c2 >> 2) + m) * l.ds * 4), q.idp + (a >> 2) * l.ds * 4);
      u8.set(d.subarray(P0 + n1 + (c2 >> 2) * l.ds * 16, P0 + n1 + ((c2 >> 2) + m) * l.ds * 16), q.tdp + (a >> 2) * l.ds * 16);
      u8.set(d.subarray(P0 + n1 + n2 + (c2 >> 3) * l.fh, P0 + n1 + n2 + ((c2 >> 3) + k) * l.fh), q.raw + (a >> 3) * l.fh);
      c2 += w2 + 7 & ~7;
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
    const { f32, i32, ex, mem } = this.n, k = this.k = LEVEL[level], w2 = Math.ceil(W * k - 1e-6), h = Math.ceil(H * k - 1e-6), q = this.front, l = q.lay, fo = (q.c >> 2) + FO, gw = this.gw = Math.ceil(w2 / 8) + 1, gh = this.gh = Math.ceil(h / 8) + 1, gs = this.gs = gw + 3 & ~3, dx = wrapD(p[0] - l.x), dy = p[1] - l.y, dz = wrapD(p[2] - l.z);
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
    ex.warp(q.c, gw, gh, gs, w2, h, 0);
    if (this.under) {
      this.to = { at: level ? this.a.low : this.a.out, w: w2, h };
      this.under();
    }
    if (level) ex.grow(this.a.low, w2, h, this.a.out, W, H, this.a.row, level === 2 ? 1 : 0);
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
  sprite(img, a, b2, c2, d, e, f, R, G, B, alpha, add, cell = 0, sx = 0, sy = 0) {
    const at = this.tex.get(img) ?? this.load(img), W = img.width, H = img.height, k = this.k, t = this.to;
    if (at < 0) return;
    this.n.ex.blit(t.at, t.w, t.h, at + (sy * W + sx) * 4, W, cell || W, cell || H, this.a.wt, a * k, b2 * k, c2 * k, d * k, e * k, f * k, R, G, B, Math.min(256, alpha * 256), (add ? 1 : 0) | (cell ? 2 : 0));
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
      const a = v >>> 24, f = (c2) => Math.round(c2 * a / 255);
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
var D = deserialize(readFileSync("/tmp/qa/h/world.bin"));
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

// cnt.ts
var c = strip.a.c >> 2;
var w = strip.n.i32;
for (const reg of [14, 0, 7]) for (const dy of [260, 1200]) {
  const x = D.spawn[reg * 2], z = D.spawn[reg * 2 + 1], y = Math.max(30, D.height[((z / 24 | 0) & 2047) * 2048 + ((x / 24 | 0) & 2047)] / 16 - 420) + dy;
  const go = (yy) => {
    let r2, b3 = 1e9;
    for (let i = 0; i < 4; i++) {
      for (const k of [81, 121, 102, 101]) w[c + k] = 0;
      r2 = pass(cam(x, yy, z, 0.6, -0.08));
      b3 = Math.min(b3, r2.ms);
    }
    return { r: r2, b: b3 };
  };
  const { r, b: b2 } = go(y);
  const n = r.lay.nC, S = w[c + 81], K2 = w[c + 121];
  let rows = 0;
  const s = strip;
  console.log(reg, dy, "ms", b2.toFixed(1), "cols", n, "samples/col", (S / n).toFixed(0), "near", (w[c + 102] / n).toFixed(0), "smooth", (w[c + 101] / n).toFixed(0), "skips", (K2 / n).toFixed(0));
  if (dy === 1200 && reg === 7) console.log("sky only", go(3e4).b.toFixed(1));
}
