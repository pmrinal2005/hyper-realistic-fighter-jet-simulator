// <define:import.meta.env>
var define_import_meta_env_default = {};

// bake.ts
import { writeFileSync } from "node:fs";
import { serialize } from "node:v8";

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
  const t2 = new Float32Array(NB * BF.SIZE);
  BIOME.forEach((d2, i) => t2.set([...d2.water, ...d2.haze, d2.mist, d2.mistH, d2.aurora, d2.glow, d2.shimmer, d2.bounce, d2.isa, d2.hum, ...d2.dust], i * BF.SIZE));
  return t2;
})();
function blend(w, col) {
  let s = 0;
  for (let k = 0, o = col; k < NB; k++, o += BF.SIZE) if (w[k] > 2e-3) s += w[k] * BLUT[o];
  return s;
}
var CLW = NB + 2;

// ../../../home/user/sandbox/src/game/config.ts
var MULTIPLAYER_ENDPOINT = define_import_meta_env_default.VITE_PATROL_WS ?? "";
var WORLD = 49152;
var N = 2048;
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
  let t2 = (x - a) / (b2 - a);
  t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2;
  return t2 * t2 * (3 - 2 * t2);
}
function wrapW(x) {
  x = x % WORLD;
  return x < 0 ? x + WORLD : x;
}
function ease(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}
function mulberry(seed2) {
  let a = seed2 >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t2 = a;
    t2 = Math.imul(t2 ^ t2 >>> 15, t2 | 1);
    t2 ^= t2 + Math.imul(t2 ^ t2 >>> 7, t2 | 61);
    return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
  };
}

// ../../../home/user/sandbox/src/game/worldgen.ts
var M = 1024;
var CELL = WORLD / M;
var TileNoise = class {
  p = new Uint8Array(1024);
  gx = new Float32Array(256);
  gy = new Float32Array(256);
  constructor(seed2) {
    const r = mulberry(seed2), p = this.p;
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = r() * (i + 1) | 0, t2 = p[i];
      p[i] = p[j];
      p[j] = t2;
    }
    for (let i = 256; i < 1024; i++) p[i] = p[i & 255];
    for (let i = 0; i < 256; i++) {
      const a = i / 256 * Math.PI * 2;
      this.gx[i] = Math.cos(a) * 1.45;
      this.gy[i] = Math.sin(a) * 1.45;
    }
  }
  /** Gradient noise, periodic with integer period `per` in lattice units. */
  n(x, y, per, o) {
    const p = this.p, gx = this.gx, gy = this.gy;
    let x0 = Math.floor(x) | 0, y0 = Math.floor(y) | 0;
    const fx = x - x0, fy = y - y0;
    while (x0 < 0) x0 += per;
    while (x0 >= per) x0 -= per;
    while (y0 < 0) y0 += per;
    while (y0 >= per) y0 -= per;
    const x1 = (x0 + 1 === per ? 0 : x0 + 1) & 255, y1 = (y0 + 1 === per ? 0 : y0 + 1) & 255;
    x0 &= 255;
    y0 &= 255;
    const q = p[o & 255];
    const a = p[p[y0] + q], b2 = p[p[y1] + q];
    const A = p[x0 + a], B = p[x1 + a], C2 = p[x0 + b2], D = p[x1 + b2];
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const n00 = gx[A] * fx + gy[A] * fy, n10 = gx[B] * (fx - 1) + gy[B] * fy;
    const n01 = gx[C2] * fx + gy[C2] * (fy - 1), n11 = gx[D] * (fx - 1) + gy[D] * (fy - 1);
    const t2 = n00 + u * (n10 - n00);
    return t2 + v * (n01 + u * (n11 - n01) - t2);
  }
  fbm(u, v, f2, oct, o) {
    let a = 0.55, s = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.n(u * f2, v * f2, f2, o + i * 13);
      a *= 0.5;
      f2 *= 2;
    }
    return s;
  }
  ridged(u, v, f2, oct, o) {
    let a = 0.5, s = 0, w = 1, nm = 0;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(this.n(u * f2, v * f2, f2, o + i * 17)) * 1.15;
      if (n < 0) n = 0;
      n *= n * w;
      w = n * 2;
      if (w > 1) w = 1;
      s += n * a;
      nm += a;
      a *= 0.5;
      f2 *= 2;
    }
    return s / nm;
  }
  billow(u, v, f2, oct, o) {
    let a = 0.5, s = 0;
    for (let i = 0; i < oct; i++) {
      s += a * Math.abs(this.n(u * f2, v * f2, f2, o + i * 19));
      a *= 0.5;
      f2 *= 2;
    }
    return s;
  }
};
function baseElev(c) {
  if (c < 0.2) return -260 + c / 0.2 * 130;
  if (c < 0.34) return -130 + (c - 0.2) / 0.14 * 96;
  if (c < 0.42) return -34 + (c - 0.34) / 0.08 * 42;
  if (c < 0.55) return 8 + (c - 0.42) / 0.13 * 66;
  return 74 + Math.min(1, (c - 0.55) / 0.45) * 170;
}
function seaTemp(t2) {
  return -20 + 60 * Math.pow(clamp(t2, 0, 1), 0.8);
}
function erode(h, flow, hard, drops, rnd) {
  const m2 = M - 1;
  const bo = [], bw = [];
  let sum = 0;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    const w = 2.4 - Math.hypot(x, y);
    if (w > 0) {
      bo.push(x, y);
      bw.push(w);
      sum += w;
    }
  }
  for (let i = 0; i < bw.length; i++) bw[i] /= sum;
  const nb = bw.length;
  for (let n = 0; n < drops; n++) {
    let x = rnd() * M, y = rnd() * M, dx = 0, dy = 0, sp = 1, wa = 1, sed = 0;
    if (h[((y | 0) & m2) * M + ((x | 0) & m2)] < 0.05) continue;
    for (let s = 0; s < 34; s++) {
      const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy;
      const x0 = ix & m2, x1 = ix + 1 & m2, y0 = (iy & m2) * M, y1 = (iy + 1 & m2) * M;
      const a = h[y0 + x0], b2 = h[y0 + x1], c = h[y1 + x0], d2 = h[y1 + x1];
      const gx = (b2 - a) * (1 - fy) + (d2 - c) * fy, gy = (c - a) * (1 - fx) + (d2 - b2) * fx;
      const old = (a * (1 - fx) + b2 * fx) * (1 - fy) + (c * (1 - fx) + d2 * fx) * fy;
      dx = dx * 0.08 - gx * 0.92;
      dy = dy * 0.08 - gy * 0.92;
      const l = Math.sqrt(dx * dx + dy * dy);
      if (l < 1e-6) break;
      dx /= l;
      dy /= l;
      x += dx;
      y += dy;
      if (x < 0) x += M;
      else if (x >= M) x -= M;
      if (y < 0) y += M;
      else if (y >= M) y -= M;
      const jx = x | 0, jy = y | 0, ex = x - jx, ey = y - jy;
      const u0 = jx & m2, u1 = jx + 1 & m2, v0 = (jy & m2) * M, v1 = (jy + 1 & m2) * M;
      const nw = (h[v0 + u0] * (1 - ex) + h[v0 + u1] * ex) * (1 - ey) + (h[v1 + u0] * (1 - ex) + h[v1 + u1] * ex) * ey;
      const dh = nw - old;
      flow[y0 + x0] += wa;
      const cap = Math.max(-dh * sp * wa * 5, 8e-3);
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.28;
        sed -= dep;
        h[y0 + x0] += dep * (1 - fx) * (1 - fy);
        h[y0 + x1] += dep * fx * (1 - fy);
        h[y1 + x0] += dep * (1 - fx) * fy;
        h[y1 + x1] += dep * fx * fy;
      } else {
        const er = Math.min((cap - sed) * 0.32, -dh) * hard[y0 + x0];
        for (let k = 0; k < nb; k++) h[(iy + bo[k * 2 + 1] & m2) * M + (ix + bo[k * 2] & m2)] -= er * bw[k];
        sed += er;
      }
      sp = Math.sqrt(Math.max(0.01, sp * sp - dh * 4));
      wa *= 0.982;
      if (nw < -0.1) break;
    }
  }
}
var cT = NB;
var cM = NB + 1;
var cC = NB + 2;
var cN = NB + 3;
var cD = NB + 4;
var K = NB + 5;
var RC = N / CL;
var RM = M / CL;
function setup(seed2) {
  const nz = new TileNoise(seed2), rnd = mulberry(seed2 ^ 1540483477);
  const flipX = rnd() < 0.5, flipZ = rnd() < 0.5, ax = new Float64Array(NB), az = new Float64Array(NB);
  for (let k = 0; k < NB; k++) {
    const [i, j] = BIOME[k].at, c = flipX ? 4 - i : i, r = flipZ ? 3 - j : j;
    ax[k] = (c + 0.5 + (rnd() - 0.5) * 0.24) / 5;
    az[k] = (r + 0.5 + (rnd() - 0.5) * 0.24) / 4;
  }
  const cf = new Float32Array(CL * CL * K), act = new Uint8Array(CL * CL * NB), na = new Uint8Array(CL * CL), D = new Float64Array(NB), F2 = new Float64Array(5);
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const u = i / CL, v = j / CL, o = (j * CL + i) * K;
    const wu = u + 0.05 * nz.fbm(u, v, 5, 4, 31) + 0.012 * nz.fbm(u, v, 26, 3, 33), wv = v + 0.05 * nz.fbm(u, v, 5, 4, 36) + 0.012 * nz.fbm(u, v, 26, 3, 38);
    F2.fill(0);
    let s = 0;
    for (let k = 0; k < NB; k++) {
      let dx = wu - ax[k], dz = wv - az[k];
      dx -= Math.round(dx);
      dz -= Math.round(dz);
      const d2 = D[k] = dx * dx * 25 + dz * dz * 16, e = Math.exp(-d2 * 3.6) + 1e-7, t2 = BIOME[k];
      s += e;
      F2[0] += e * t2.T;
      F2[1] += e * t2.M;
      F2[2] += e * t2.C;
      F2[3] += e * t2.G;
      F2[4] += e * t2.L;
    }
    const T = F2[0] / s + 0.05 * nz.fbm(u, v, 9, 4, 41), H = F2[1] / s + 0.07 * nz.fbm(u, v, 10, 4, 46), C2 = F2[2] / s + 0.13 * nz.fbm(u, v, 10, 5, 51), G = F2[3] / s + 0.1 * nz.fbm(u, v, 8, 3, 56), L2 = F2[4] / s + 0.05 * nz.fbm(u, v, 7, 3, 58);
    let ws = 0;
    for (let k = 0; k < NB; k++) {
      const t2 = BIOME[k], a = (T - t2.T) / 0.2, b2 = (H - t2.M) / 0.26, c = (C2 - t2.C) / 0.26, d2 = (G - t2.G) / 0.4, e = (L2 - t2.L) / 0.34;
      const w = Math.exp(-(D[k] * 7.4 + (a * a + b2 * b2 + c * c + d2 * d2 + e * e) * 0.32));
      cf[o + k] = w;
      ws += w;
    }
    for (let k = 0; k < NB; k++) cf[o + k] /= ws;
    cf[o + cT] = T;
    cf[o + cM] = H;
    cf[o + cC] = C2;
    cf[o + cN] = nz.n(u * 24, v * 24, 24, 202);
    cf[o + cD] = seaTemp(T);
  }
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const q = j * CL + i;
    let n = 0;
    for (let k = 0; k < NB; k++) {
      let m2 = 0;
      for (const [a, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m2 = Math.max(m2, cf[((j + b2 & 255) * CL + (i + a & 255)) * K + k]);
      if (m2 > 0.01) act[q * NB + n++] = k;
    }
    na[q] = n;
  }
  return { seed: seed2, nz, ax, az, cf, act, na };
}
function climateAt(cf, u, v, c) {
  const x = u * CL, y = v * CL, ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy;
  const x0 = ix & 255, x1 = ix + 1 & 255, y0 = (iy & 255) * CL, y1 = (iy + 1 & 255) * CL;
  const a = (y0 + x0) * K, b2 = (y0 + x1) * K, d2 = (y1 + x0) * K, e = (y1 + x1) * K;
  const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wd = (1 - fx) * fy, we = fx * fy;
  for (let k = 0; k < K; k++) c[k] = cf[a + k] * wa + cf[b2 + k] * wb + cf[d2 + k] * wd + cf[e + k] * we;
}
function relief(k, nz, U, V, o) {
  switch (k) {
    case 0: {
      const a = nz.fbm(U, V, 12, 5, 60) * 0.6 + 0.5, b2 = nz.ridged(U, V, 9, 5, 66);
      o[0] = 0.17;
      o[1] = 0.9;
      return a * a * 230 + b2 * b2 * 620 - 20;
    }
    case 1: {
      const m2 = smooth(-0.32, 0.25, nz.fbm(U, V, 6, 3, 75)), r = nz.ridged(U, V, 9, 6, 70);
      o[0] = 0.2;
      o[1] = 1;
      return m2 * Math.pow(r, 1.45) * 2900 + (1 - m2) * (30 + nz.fbm(U, V, 16, 3, 78) * 40) + 10;
    }
    case 2: {
      const q = smooth(0.27, 0.42, nz.fbm(U, V, 16, 4, 84));
      o[0] = 0.04;
      o[1] = 0.35;
      return 30 + nz.fbm(U, V, 7, 3, 80) * 60 + q * (150 + 300 * nz.ridged(U, V, 30, 3, 88));
    }
    case 3: {
      const x = (nz.fbm(U, V, 11, 5, 90) * 0.82 + 0.5) * 4.6, f2 = Math.floor(x), r = x - f2;
      o[0] = 0.05;
      o[1] = 0.6;
      return (f2 + smooth(0.66, 0.82, r) + r * 0.08) / 4.6 * 940 - 130;
    }
    case 4: {
      const n = nz.fbm(U, V, 12, 5, 100) + 0.02;
      o[0] = 0.06;
      o[1] = 1;
      return n > 0 ? Math.pow(n, 1.12) * 1250 : n * 190;
    }
    case 5:
      o[0] = 0.2;
      o[1] = 0.6;
      return 20 + nz.fbm(U, V, 8, 4, 110) * 60 + smooth(0.06, 0.105, nz.fbm(U, V, 7, 4, 114)) * (210 + nz.fbm(U, V, 20, 2, 116) * 24) + smooth(0.33, 0.42, nz.fbm(U, V, 26, 3, 118)) * 95;
    case 6:
      o[0] = 0.06;
      o[1] = 0.6;
      return nz.billow(U, V, 12, 6, 120) * 900 - 110 + nz.ridged(U, V, 14, 4, 124) * 230;
    case 7:
      o[0] = 0.14;
      o[1] = 1;
      return Math.pow(nz.ridged(U, V, 9, 6, 130), 1.2) * 2450 - 400;
    case 8: {
      const a = nz.fbm(U, V, 13, 5, 230) * 0.6 + 0.5, b2 = nz.ridged(U, V, 10, 5, 234);
      o[0] = 0.2;
      o[1] = 0.8;
      return a * 230 + Math.pow(b2, 1.7) * 980 - 60;
    }
    case 9: {
      const n = nz.fbm(U, V, 13, 5, 240) + 0.06, q = smooth(0, 0.035, n);
      o[0] = 0.05;
      o[1] = 0.5;
      return q * (95 + n * 520 + nz.ridged(U, V, 24, 3, 244) * 90) - (1 - q) * 60;
    }
    case 10: {
      const r = nz.ridged(U, V, 9, 6, 250), m2 = smooth(-0.35, 0.2, nz.fbm(U, V, 6, 3, 254));
      o[0] = 0.13;
      o[1] = 1;
      return 260 + (0.35 + 0.65 * m2) * Math.pow(r, 1.35) * 3700;
    }
    case 11: {
      const n = nz.fbm(U, V, 14, 4, 260) - 0.07;
      o[0] = 0.04;
      o[1] = 0.8;
      return n > 0 ? Math.pow(n, 1.1) * 620 : n * 95;
    }
    case 12:
      o[0] = 0.22;
      o[1] = 0.7;
      return 30 + (nz.fbm(U, V, 12, 4, 270) + 0.4) * 150 + smooth(0.6, 0.85, nz.ridged(U, V, 8, 4, 274)) * 260;
    case 13: {
      const r = nz.ridged(U, V, 10, 6, 280);
      o[0] = 0.24;
      o[1] = 0.9;
      return Math.pow(r, 3) * 3700 + nz.fbm(U, V, 14, 4, 284) * 130 - 40;
    }
    case 14:
      o[0] = 0.16;
      o[1] = 0.5;
      return 40 + (nz.fbm(U, V, 12, 4, 290) + 0.45) * 150 + Math.pow(nz.ridged(U, V, 9, 4, 294), 2) * 330;
    case 15:
      o[0] = 0.02;
      o[1] = 0.2;
      return -60 + smooth(0.62, 0.95, nz.ridged(U, V, 12, 5, 300)) * 900;
    case 16: {
      const q = nz.billow(U, V, 13, 5, 310);
      o[0] = 0.26;
      o[1] = 0.45;
      return q * 1150 - 170 + nz.ridged(U, V, 10, 4, 314) * 300;
    }
    case 17: {
      const a = nz.fbm(U, V, 12, 5, 320) * 0.6 + 0.5, b2 = nz.ridged(U, V, 9, 5, 324);
      o[0] = 0.22;
      o[1] = 0.9;
      return a * 190 + b2 * b2 * 900 - 50;
    }
    case 18:
      o[0] = 0.1;
      o[1] = 0.8;
      return -40 + (nz.fbm(U, V, 16, 4, 330) + 0.3) * 46;
    default:
      o[0] = 0.02;
      o[1] = 0.8;
      return -40 + smooth(0.3, 0.36, nz.fbm(U, V, 7, 4, 340)) * 200 + nz.fbm(U, V, 12, 3, 344) * 40;
  }
}
function macroRows(S2, j0, j1) {
  const { nz, cf, act, na } = S2, rows = j1 - j0, h = new Float32Array(rows * M), hard = new Float32Array(rows * M), river = new Float32Array(rows * M), c = new Float64Array(K), dc = new Float64Array(K), o = new Float64Array(2);
  for (let j = j0; j < j1; j++) {
    const v = j / M, yc = j / RM, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = (iy + 1 & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b2 = y0 + (ci + 1 & 255) * K, d2 = y1 + ci * K, e = y1 + (ci + 1 & 255) * K, q = (iy & 255) * CL + ci, n = na[q];
      for (let k = 0; k < K; k++) {
        const l = cf[a + k] + (cf[d2 + k] - cf[a + k]) * fy, r = cf[b2 + k] + (cf[e + k] - cf[b2 + k]) * fy;
        c[k] = l;
        dc[k] = (r - l) / RM;
      }
      for (let i = ci * RM, ie = i + RM; i < ie; i++) {
        const u = i / M, id = (j - j0) * M + i, U = u + nz.n(u * 8, v * 8, 8, 3) * 0.012 + nz.n(u * 32, v * 32, 32, 4) * 28e-4, V = v + nz.n(u * 8, v * 8, 8, 5) * 0.012 + nz.n(u * 32, v * 32, 32, 6) * 28e-4, rv = Math.abs(nz.fbm(U, V, 7, 3, 40)) * 1.5;
        let rel = 0, vw = 0, hd = 0, rf = 0;
        for (let t2 = 0; t2 < n; t2++) {
          const k = act[q * NB + t2], w = c[k];
          if (w < 6e-3) continue;
          rel += w * relief(k, nz, U, V, o);
          vw += w * o[0];
          hd += w * o[1];
          rf += w * BIOME[k].river;
        }
        let y = baseElev(c[cC]) + rel;
        const salt = smooth(0.4, 0.62, c[15]);
        if (salt > 0) y += (9 + 95 * smooth(0.5, 0.75, nz.fbm(U, V, 40, 3, 350)) - y) * salt;
        if (y > 0) {
          const rw = 0.75 + 0.5 * (nz.n(u * 12, v * 12, 12, 150) + 0.5), t2 = smooth(0.012, vw + 0.03, rv), fl = 5 + 16 * t2;
          if (y > fl && salt < 1) y = fl + (y - fl) * (t2 + (1 - t2) * Math.max(salt, 1 - rf));
          y -= (1 - smooth(0.011 * rw, 0.022 * rw, rv)) * rf * (1 - salt) * (y + 7);
          river[id] = (1 - smooth(0.02, 0.09, rv)) * rf;
        }
        h[id] = y;
        hard[id] = hd * (1 - salt);
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { h, hard, river };
}
var LF = 6;
var LAKES = { 10: [16, 300, 760], 2: [12, 170, 360], 6: [10, 110, 240], 13: [9, 420, 1e3], 17: [18, 240, 820], 16: [8, 200, 480], 8: [8, 180, 380], 1: [8, 260, 700], 0: [6, 200, 480], 5: [6, 200, 420] };
function carve(S2, h, hard) {
  const { nz, ax, az, cf } = S2, rnd = mulberry(S2.seed ^ 1013904242), lava = [], m1 = M - 1;
  const splat = (x, z, R, H, rc, dep, kind) => {
    const n = Math.ceil(R / CELL), cx = Math.round(x * M), cz = Math.round(z * M), s = rnd() * 9;
    for (let b2 = -n; b2 <= n; b2++) for (let a = -n; a <= n; a++) {
      const X = cx + a & m1, Z = cz + b2 & m1, id = Z * M + X, an = Math.atan2(b2, a), wob = kind === 3 ? 0 : 0.1 * Math.sin(an * 3 + s) + 0.06 * Math.sin(an * 7 + s * 2.3) + 0.1 * nz.n(X / M * 48, Z / M * 48, 48, 160), r = Math.hypot(a, b2) * CELL / (R * (1 + wob));
      if (r >= 1) continue;
      const m2 = smooth(1, 0.72, r);
      if (kind === 2) {
        const ring2 = 1 - Math.abs(r - 0.62) / 0.13, y = ring2 > 0 ? ring2 * 13 - 2.5 + 3 * nz.n(X / M * 60, Z / M * 60, 60, 161) : r < 0.62 ? -7 : -14 - (r - 0.7) * 260;
        h[id] = h[id] * (1 - m2) + y * m2;
      } else if (kind === 3) {
        if (h[id] > -120 && h[id] < 25) h[id] = Math.max(h[id], H * Math.pow(smooth(1, 0.3, r), 1.5) - 9);
      } else {
        const e = (Math.exp(-2.7 * r) - 0.0672) / 0.9328, q = r * R;
        let y = H * e;
        if (q < rc) {
          const rim = H * ((Math.exp(-2.7 * rc / R) - 0.0672) / 0.9328);
          y = rim - dep * smooth(1, 0.35, q / rc);
        }
        h[id] = Math.max(h[id] * (1 - m2 * 0.6), Math.min(h[id], 60) * (1 - m2) + Math.max(h[id] * 0.25, -18) * m2 + y);
        hard[id] *= 0.7;
      }
    }
  };
  splat(ax[4], az[4], 3900, 1350, 620, 380, 0);
  splat(ax[4] + 0.06, az[4] - 0.045, 2500, 760, 330, 170, 0);
  splat(ax[4] - 0.055, az[4] + 0.05, 2100, 560, 260, 120, 0);
  for (const k of [4, 11]) for (let q = 0; q < 6; q++) {
    const a = q * 1.05 + rnd(), d2 = 0.05 + rnd() * 0.035;
    splat(ax[k] + Math.cos(a) * d2 * 1.1, az[k] + Math.sin(a) * d2 * 1.25, 1e3 + rnd() * 900, 0, 0, 0, 2);
  }
  splat(ax[11], az[11], 2100, 0, 0, 0, 2);
  splat(ax[6], az[6], 4600, 1900, 560, 300, 0);
  lava.push(ax[6], az[6], 560);
  splat(ax[6] - 0.055, az[6] + 0.05, 2300, 700, 310, 160, 0);
  lava.push(ax[6] - 0.055, az[6] + 0.05, 310);
  for (let k = 0; k < 9; k++) {
    const x = ax[6] + (rnd() - 0.5) * 0.17, z = az[6] + (rnd() - 0.5) * 0.2, R = 520 + rnd() * 380;
    splat(x, z, R, R * 0.26, R * 0.26, R * 0.1, 1);
    if (rnd() < 0.6) lava.push(x, z, R * 0.2);
  }
  for (const k of [7, 9]) for (let q = 0; q < 56; q++) splat(ax[k] + (rnd() - 0.5) * 0.2, az[k] + (rnd() - 0.5) * 0.24, 140 + rnd() * 110, 70 + rnd() * 120, 0, 0, 3);
  const flow = new Float32Array(M * M);
  for (let i = 0; i < M * M; i++) h[i] /= CELL;
  erode(h, flow, hard, 2e5, rnd);
  for (let i = 0; i < M * M; i++) h[i] *= CELL;
  const lakes = [], lk = new Uint8Array(M * M);
  for (const key of Object.keys(LAKES)) {
    const k = +key, [n, r0, r1] = LAKES[k];
    for (let q = 0, tries = 0; q < n && tries < n * 9 && lakes.length < 250 * LF; tries++) {
      let x = Math.round((ax[k] + (rnd() - 0.5) * 0.17 + 1) * M) & m1, z = Math.round((az[k] + (rnd() - 0.5) * 0.21 + 1) * M) & m1;
      if (cf[((z / RM | 0) * CL + (x / RM | 0)) * K + k] < 0.55) continue;
      for (let t2 = 0; t2 < 26; t2++) {
        let bx = x, bz = z, bh = h[z * M + x];
        for (let b2 = -2; b2 <= 2; b2++) for (let a = -2; a <= 2; a++) {
          const X = x + a & m1, Z = z + b2 & m1;
          if (h[Z * M + X] < bh) {
            bh = h[Z * M + X];
            bx = X;
            bz = Z;
          }
        }
        if (bx === x && bz === z) break;
        x = bx;
        z = bz;
      }
      const lv = h[z * M + x] + 5, R = r0 + (r1 - r0) * rnd() ** 1.5;
      if (lv < 9 || lk[z * M + x]) continue;
      q++;
      const w = Math.ceil(R * 1.7 / CELL), id = lakes.length / LF + 1, ph = rnd() * 9;
      lakes.push(x * CELL, z * CELL, R, lv, k, ph);
      for (let b2 = -w; b2 <= w; b2++) for (let a = -w; a <= w; a++) {
        const X = x + a & m1, Z = z + b2 & m1, i = Z * M + X, an = Math.atan2(b2, a), r = Math.hypot(a, b2) * CELL / (R * (1 + 0.16 * Math.sin(an * 2 + ph) + 0.1 * Math.sin(an * 5 + ph * 2)));
        if (r > 1.45) continue;
        if (r < 1.12) {
          h[i] = lv;
          lk[i] = id;
        } else h[i] += (Math.max(h[i], lv + (r - 1.12) * 90) - h[i]) * smooth(1.5, 1.15, r);
      }
    }
  }
  return { flow, lava: new Float32Array(lava), lakes: new Float32Array(lakes), lk };
}
var enc = (x) => x <= 0 ? 0 : x >= 1 ? 255 : Math.sqrt(x) * 255 + 0.5 | 0;
var DIRS = [1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1];
var hash2 = (x, y, s) => {
  let h = Math.imul(x * 374761393 + y * 668265263 + s * 144665, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1911520717);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
function columns(nz, u, v, f2, r0, r1, soft, seed2) {
  const x = u * f2, y = v * f2, cx = Math.floor(x), cy = Math.floor(y), wob = 1 + 0.3 * nz.n(u * f2 * 2.6 % (f2 * 2), v * f2 * 2.6 % (f2 * 2), 256, seed2);
  let best = 0;
  for (let b2 = -1; b2 <= 1; b2++) for (let a = -1; a <= 1; a++) {
    const X = (cx + a + f2) % f2, Y = (cy + b2 + f2) % f2, p = hash2(X, Y, seed2), q = hash2(X, Y, seed2 + 1), dx = cx + a + 0.2 + 0.6 * p - x, dy = cy + b2 + 0.2 + 0.6 * q - y, r = r0 + (r1 - r0) * hash2(X, Y, seed2 + 2), d2 = Math.sqrt(dx * dx + dy * dy) * wob / r;
    if (d2 < 1) {
      const t2 = smooth(1, 1 - soft, d2) * (0.42 + 0.58 * hash2(X, Y, seed2 + 3));
      if (t2 > best) best = t2;
    }
  }
  return best;
}
var ring = (P2, t2, o) => {
  const n = P2.length, x = (t2 - Math.floor(t2)) * n, i = x | 0, f2 = smooth(0.32, 0.68, x - i), a = P2[i], b2 = P2[(i + 1) % n];
  o[0] = a[0] + (b2[0] - a[0]) * f2;
  o[1] = a[1] + (b2[1] - a[1]) * f2;
  o[2] = a[2] + (b2[2] - a[2]) * f2;
};
var STRATA = [[0.6, 0.15, 0.05], [0.72, 0.52, 0.34], [0.5, 0.13, 0.05], [0.64, 0.31, 0.1], [0.42, 0.1, 0.045], [0.68, 0.24, 0.09], [0.76, 0.6, 0.43]];
var RHYOLITE = [[0.74, 0.5, 0.09], [0.5, 0.12, 0.05], [0.64, 0.36, 0.12], [0.3, 0.56, 0.5], [0.66, 0.4, 0.31], [0.72, 0.6, 0.22], [0.4, 0.17, 0.12]];
var LAKE = { 10: [0.1, 0.52, 0.45], 2: [0.03, 0.22, 0.17], 6: [0.07, 0.44, 0.42], 13: [0.24, 0.6, 0.62], 17: [8e-3, 0.03, 0.06], 16: [0.2, 0.55, 0.6], 8: [0.05, 0.27, 0.18], 1: [0.12, 0.42, 0.62], 0: [0.012, 0.055, 0.085], 5: [0.04, 0.13, 0.12] };
function fineRows(S2, h, C2, river, j0, j1) {
  const { nz, cf, act, na } = S2, { flow, lava, lakes, lk } = C2, m1 = M - 1, mk = N - 1, MG = 56, rows = j1 - j0, FR = rows + MG * 2, F2 = new Float32Array(FR * N), c = new Float64Array(K), dc = new Float64Array(K);
  const ra = new Float32Array(N), rb = new Float32Array(N), rz = new Float32Array(N), rd = new Float32Array(N);
  const row = (j, o) => {
    const r = (j & m1) * M;
    for (let i = 0; i < M; i++) {
      o[i * 2] = h[r + i];
      o[i * 2 + 1] = (h[r + i] + h[r + (i + 1 & m1)]) * 0.5625 - (h[r + (i - 1 & m1)] + h[r + (i + 2 & m1)]) * 0.0625;
    }
  };
  for (let jl = 0; jl < FR; jl++) {
    const j = j0 - MG + jl & mk, jj = j >> 1, v = j / N, yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = (iy + 1 & 255) * CL * K;
    row(jj, ra);
    row(jj + 1, rb);
    row(jj - 1, rz);
    row(jj + 2, rd);
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b2 = y0 + (ci + 1 & 255) * K, d2 = y1 + ci * K, e = y1 + (ci + 1 & 255) * K;
      for (let k = 0; k < K; k++) {
        const l = cf[a + k] + (cf[d2 + k] - cf[a + k]) * fy, r = cf[b2 + k] + (cf[e + k] - cf[b2 + k]) * fy;
        c[k] = l;
        dc[k] = (r - l) / RC;
      }
      const ro0 = c[1] + (c[7] + c[6] + c[10] + c[13]) * 0.9 + (c[3] + c[4] + c[8] + c[14] + c[17]) * 0.6 + (c[0] + c[9]) * 0.42 + c[16] * 0.35 + (c[5] + c[12]) * 0.24 + (c[2] + c[18]) * 0.1;
      const wd = c[2] > 0.02, wp = c[14] > 0.05, wi = c[19] > 0.05, wt = c[18] > 0.05, wr = c[8] > 0.05;
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        const u = i / N;
        let y = j & 1 ? (ra[i] + rb[i]) * 0.5625 - (rz[i] + rd[i]) * 0.0625 : ra[i];
        const lake = lk[jj * M + (i >> 1)];
        if (lake) y = lakes[(lake - 1) * LF + 3];
        else if (y > -30) {
          const sx = ra[i + 2 & mk] - ra[i - 2 & mk], sz = rb[i] - rz[i], sl = Math.min(1.4, Math.sqrt(sx * sx + sz * sz) / 96), land = smooth(1, 14, y);
          if (land > 0) {
            const q = 1 - Math.abs(nz.n(u * 256, v * 256, 256, 170)) * 1.4, q2 = 1 - Math.abs(nz.n(u * 600, v * 600, 600, 171)) * 1.4;
            y += ro0 * (1 - smooth(0.4, 0.62, c[15])) * smooth(3, 60, y) * ((q - 0.55) * (4 + sl * 56) + (q2 - 0.55) * (2.4 + sl * 30));
            if (wd) {
              const wa = nz.n(u * 14, v * 14, 14, 180) * 1.7 + nz.n(u * 40, v * 40, 40, 181) * 0.5, am = 0.3 + 0.95 * smooth(-0.5, 0.5, nz.n(u * 9, v * 9, 9, 182) + 0.3 * nz.n(u * 60, v * 60, 60, 183));
              let p = u * 34 + v * 41 + wa;
              p -= Math.floor(p);
              const d1 = p < 0.76 ? smooth(0, 1, p / 0.76) * 0.45 + p / 0.76 * 0.55 : 1 - (p - 0.76) / 0.24;
              let g = u * 97 + v * 71 + wa * 3.1;
              g -= Math.floor(g);
              const d22 = g < 0.7 ? g / 0.7 : 1 - (g - 0.7) / 0.3;
              y += smooth(0.02, 0.5, c[2]) * land * (1 - smooth(0.25, 0.6, sl)) * am * (d1 * 150 + d22 * 20);
            }
            if (c[3] > 0.02) y += c[3] * Math.min(1, sl * 1.4) * 10 * Math.sin(y * 0.135);
            if (wr && y > 14 && y < 520) {
              const t2 = y / 22, f2 = Math.floor(t2);
              y += ((f2 + smooth(0.5, 0.95, t2 - f2)) * 22 - y) * 0.85 * smooth(0.1, 0.45, c[8]) * smooth(520, 380, y) * (1 - smooth(0.55, 0.9, sl));
            }
            if (wp) y += smooth(0.12, 0.5, c[14]) * columns(nz, u, v, 172, 0.24, 0.42, 0.3, 401) * 660 * smooth(-0.3, 0.02, nz.fbm(u, v, 14, 3, 404)) * smooth(4, 26, y);
            if (wt) {
              const t2 = smooth(0.115, 0.135, nz.fbm(u + nz.n(u * 70, v * 70, 70, 411) * 25e-4, v + nz.n(u * 70, v * 70, 70, 412) * 25e-4, 15, 4, 410));
              y += smooth(0.15, 0.5, c[18]) * t2 * (760 + 130 * nz.n(u * 24, v * 24, 24, 413) + 26 * nz.n(u * 210, v * 210, 210, 414));
            }
          }
          if (y > 0 && y < 12) {
            const s = smooth(0.4, 0.62, c[15]);
            y *= (0.3 + 0.0583 * y) * (1 - s) + s;
          }
        }
        if (wi) {
          const w = smooth(0.1, 0.45, c[19]) * smooth(30, 4, y), t2 = columns(nz, u, v, 62, 0.16, 0.44, 0.09, 421), q = columns(nz, u, v, 210, 0.12, 0.38, 0.25, 431);
          if (w > 0) {
            if (t2 > 0) y += (t2 * 74 + 5 * nz.n(u * 300, v * 300, 300, 425) - y) * w * smooth(0, 0.3, t2);
            else if (q > 0) y += (q * 25 - y) * w * smooth(0, 0.3, q);
          }
        }
        F2[jl * N + i] = y;
        for (let k = 0; k < NB; k++) c[k] += dc[k];
      }
    }
  }
  const A = N / 4, aR = (rows >> 2) + 1, ao5 = new Float32Array(A * aR), ds = [1, 2, 4, 7, 12];
  for (let j = 0; j < aR; j++) for (let i = 0; i < A; i++) {
    const jl = MG + j * 4, y = F2[jl * N + i * 4];
    let oc = 0;
    for (let k = 0; k < 16; k += 2) {
      let mx = 0;
      const X = DIRS[k], Z = DIRS[k + 1], iv = 1 / (4 * TEXEL * (X && Z ? 1.414 : 1));
      for (let q = 0; q < 5; q++) {
        const d2 = ds[q] * 4, s = (F2[(jl + Z * d2) * N + (i * 4 + X * d2 & mk)] - y) * iv / ds[q];
        if (s > mx) mx = s;
      }
      oc += mx / Math.sqrt(1 + mx * mx);
    }
    ao5[j * A + i] = 1 - oc / 8 * 0.95;
  }
  const S22 = rows * N, albedo = new Int32Array(S22), ao = new Uint8Array(S22), emis = new Uint8Array(S22), height = new Uint16Array(S22), t3 = [0, 0, 0];
  let hMax = 0;
  for (let j = j0; j < j1; j++) {
    const v = j / N, jl = j - j0 + MG, r0 = jl * N, rU = r0 - N, rD = r0 + N, mj = (j >> 1) * M, ro = (j - j0) * N, yc = j / RC, iy = yc | 0, fy = yc - iy, y0 = (iy & 255) * CL * K, y1 = (iy + 1 & 255) * CL * K;
    for (let ci = 0; ci < CL; ci++) {
      const a = y0 + ci * K, b2 = y0 + (ci + 1 & 255) * K, d2 = y1 + ci * K, e = y1 + (ci + 1 & 255) * K, cell = (iy & 255) * CL + ci, nk = na[cell];
      for (let k = 0; k < K; k++) {
        const l = cf[a + k] + (cf[d2 + k] - cf[a + k]) * fy, r = cf[b2 + k] + (cf[e + k] - cf[b2 + k]) * fy;
        c[k] = l;
        dc[k] = (r - l) / RC;
      }
      for (let i = ci * RC, ie = i + RC; i < ie; i++) {
        const u = i / N, id = ro + i, y = F2[r0 + i], iL = i - 1 & mk, iR = i + 1 & mk, gx = (F2[r0 + iR] - F2[r0 + iL]) / 48, gz = (F2[rD + i] - F2[rU + i]) / 48, sl = Math.sqrt(gx * gx + gz * gz), cur = (F2[r0 + iR] + F2[r0 + iL] + F2[rD + i] + F2[rU + i]) * 0.25 - y;
        const n1 = nz.n(u * 384, v * 384, 384, 200), n2 = nz.n(u * 88, v * 88, 88, 201), n3 = c[cN], rn = hash2(i, j, 7) - 0.5, mi = mj + (i >> 1), fw = Math.min(1, Math.log(1 + flow[mi]) * 0.22), rvv = river[mi], T = c[cT], lake = lk[mi];
        let r = 0, g = 0, b22 = 0, mt = 0, still = false;
        if (lake) {
          const L2 = LAKE[lakes[(lake - 1) * LF + 4]] ?? LAKE[0], w = 0.9 + n2 * 0.25;
          r = L2[0] * w;
          g = L2[1] * w;
          b22 = L2[2] * w;
          mt = 1;
          still = true;
        } else if (y > 0) {
          for (let q = 0; q < nk; q++) {
            const k = act[cell * NB + q], w = c[k];
            if (w < 4e-3) continue;
            let R = 0, G = 0, B = 0, mm = 0;
            const mix = (x, yy, z, m2, t2) => {
              R += (x - R) * t2;
              G += (yy - G) * t2;
              B += (z - B) * t2;
              mm += (m2 - mm) * t2;
            };
            switch (k) {
              case 0: {
                const fo = smooth(-0.25, 0.08, n2 + n3 * 0.5 + fw * 0.25 + sl * 0.5 - rvv * 0.35 + n1 * 0.25), au = smooth(0.12, 0.42, n1 * 0.6 + n3 + n2 * 0.4 + rn * 0.5), fx = u * 150 + n2 * 0.5, fz = v * 150 + n3 * 0.5, fv = hash2(Math.floor(fx), Math.floor(fz), 3), flat = 1 - smooth(0.06, 0.16, sl);
                R = 0.09 + flat * (fv > 0.62 ? 0.3 : fv * 0.05);
                G = 0.2 + flat * (fv > 0.62 ? 0.1 : fv * 0.05);
                B = 0.035;
                mm = 0.05;
                mix(0.016, 0.082, 0.024, 0.75, fo * (1 - au));
                mix(0.46 + n1 * 0.1, 0.2, 0.018, 0.75, fo * au);
                mix(0.36, 0.35, 0.32, 0.45, smooth(0.6, 0.92, sl + n1 * 0.12));
                break;
              }
              case 1: {
                const rk = smooth(0.62, 1, sl + n1 * 0.2);
                R = 0.24 - 0.09 * rk;
                G = 0.25 - 0.08 * rk;
                B = 0.22 + 0.01 * rk;
                mm = 0.2 + 0.25 * rk;
                break;
              }
              case 2: {
                const cr = clamp(0.5 - cur * 0.08, 0, 1);
                R = 0.6 + cr * 0.12;
                G = 0.325 + cr * 0.12;
                B = 0.095 + cr * 0.075;
                mm = 0.02;
                mix(0.5, 0.2, 0.085, 0.45, smooth(0.5, 0.8, sl + n1 * 0.1));
                break;
              }
              case 3: {
                ring(STRATA, y * 72e-4 + n2 * 0.12 + n3 * 0.15, t3);
                const f2 = y * 0.05 + n1 * 0.2, l = f2 - Math.floor(f2), band = 0.86 + 0.28 * (smooth(0.1, 0.3, l) - smooth(0.55, 0.8, l));
                R = t3[0] * band;
                G = t3[1] * band;
                B = t3[2] * band;
                mm = 0.45;
                const fl = 1 - smooth(0.12, 0.35, sl);
                mix(0.6, 0.25, 0.1, 0.12, fl * 0.6);
                mix(0.13, 0.17, 0.05, 0.6, fl * smooth(-0.05, 0.4, n1 + n2 + rvv * 0.8) * 0.65);
                break;
              }
              case 4: {
                const va = clamp(0.5 + n1 * 0.7 + n2 * 0.5 + rn * 0.5, 0, 1);
                R = 0.014 + va * 0.05;
                G = 0.075 + va * 0.075;
                B = 0.014 + va * 0.018;
                mm = 0.78;
                mix(0.11, 0.09, 0.065, 0.45, smooth(0.85, 1.25, sl + n1 * 0.15));
                break;
              }
              case 5: {
                const va = clamp(0.5 + n2 * 0.7 + n1 * 0.35, 0, 1);
                R = 0.52 + va * 0.16;
                G = 0.33 + va * 0.1;
                B = 0.07 + va * 0.04;
                mm = 0.06;
                mix(0.055, 0.115, 0.024, 0.72, smooth(0.12, 0.34, n1 * 0.7 + rn * 1.1 + rvv * 0.6 + n3 * 0.3 - 0.12) * 0.88);
                mix(0.54, 0.2, 0.075, 0.45, smooth(0.4, 0.72, sl + n1 * 0.1));
                break;
              }
              case 6: {
                const va = clamp(0.5 + n2 + n1 * 0.4, 0, 1);
                R = 0.014 + va * 0.03;
                G = 0.014 + va * 0.029;
                B = 0.019 + va * 0.033;
                mm = 0.42;
                mix(0.16, 0.2, 0.03, 0.2, smooth(0.15, 0.42, n3 + n1 * 0.4) * (1 - smooth(120, 420, y)) * (1 - smooth(0.3, 0.7, sl)) * 0.7);
                mix(0.62, 0.46, 0.05, 0.1, smooth(0.34, 0.5, n2 - n3 * 0.5) * (1 - smooth(0.4, 0.8, sl)) * 0.75);
                mix(0.3, 0.07, 0.035, 0.4, smooth(0.25, 0.5, -n2 + n1 * 0.4) * 0.45);
                break;
              }
              case 7: {
                const gr = 1 - smooth(0.55, 1, sl + n1 * 0.18);
                R = 0.12 + n2 * 0.02;
                G = 0.128 + n2 * 0.02;
                B = 0.145;
                mm = 0.45;
                mix(0.05 + n1 * 0.02, 0.15 + n1 * 0.05, 0.024, 0.14, gr);
                mix(0.014, 0.07, 0.024, 0.75, gr * smooth(0, 0.3, n2 + n1 * 0.4 + 0.1) * (1 - smooth(260, 480, y)) * 0.85);
                break;
              }
              case 8: {
                const st = y / 22, wt2 = st - Math.floor(st), paddy = smooth(0.7, 0.45, wt2) * (1 - smooth(0.3, 0.6, sl)) * smooth(480, 300, y), bl = smooth(-0.12, 0.16, n1 * 0.55 + n2 * 0.7 + n3 * 0.4 + rn * 0.35);
                R = 0.07 + paddy * 0.07;
                G = 0.21 + paddy * 0.14 + n1 * 0.04;
                B = 0.06 + paddy * 0.03;
                mm = 0.1;
                mix(0.02, 0.085, 0.035, 0.75, smooth(0.05, 0.3, -n2 + n1 * 0.4) * 0.8);
                mix(0.86, 0.37 + n1 * 0.12, 0.47 + n1 * 0.12, 0.75, bl * smooth(900, 620, y) * (1 - smooth(0.75, 1.05, sl)) * 0.92);
                mix(0.2, 0.21, 0.2, 0.45, smooth(0.8, 1.15, sl + n1 * 0.15));
                break;
              }
              case 9: {
                const q2 = clamp(0.5 + n2 * 0.8, 0, 1);
                R = 0.52;
                G = 0.45;
                B = 0.2;
                mm = 0.05;
                mix(0.12, 0.185, 0.05, 0.6, smooth(-0.12, 0.18, n1 * 0.6 + n2 + rn * 0.6) * 0.85);
                mix(0.33, 0.34, 0.1, 0.4, smooth(0.2, 0.4, n3 + rn) * 0.5);
                mix(0.82 - q2 * 0.06, 0.71 - q2 * 0.13, 0.52 - q2 * 0.2, 0.42, smooth(0.36, 0.62, sl + n1 * 0.1));
                break;
              }
              case 10: {
                const rk = smooth(0.5, 0.9, sl + n1 * 0.2);
                R = 0.25 - rk * 0.05;
                G = 0.2 - rk * 0.03;
                B = 0.12 + rk * 0.04;
                mm = 0.15 + rk * 0.3;
                mix(0.12, 0.2, 0.05, 0.1, (1 - rk) * smooth(900, 500, y) * 0.8);
                break;
              }
              case 11: {
                const va = clamp(0.5 + n1 + rn * 0.6, 0, 1);
                R = 0.86;
                G = 0.72;
                B = 0.66;
                mm = 0.03;
                mix(0.018 + va * 0.04, 0.1 + va * 0.08, 0.05 + va * 0.03, 0.75, smooth(-0.1, 0.12, n2 + n1 * 0.4 + y * 6e-3));
                mix(0.62, 0.12, 0.3, 0.6, smooth(0.22, 0.36, n1 + rn * 0.4) * 0.5);
                break;
              }
              case 12: {
                const f2 = 128, fx = u * f2 + n3 * 0.4 + n2 * 0.12, fz = v * f2 + n2 * 0.3, cx = Math.floor(fx), cz = Math.floor(fz), hv = hash2(cx, cz, 11), dir = hash2(cx, cz, 12) < 0.5, stripe = 0.5 + 0.5 * Math.sin((dir ? i + j * 0.35 : j - i * 0.35) * 1.9), ed = Math.min(fx - cx, 1 - fx + cx, fz - cz, 1 - fz + cz), flat = 1 - smooth(0.26, 0.46, sl);
                if (hv < 0.56) {
                  R = 0.17 + stripe * 0.2;
                  G = 0.07 + stripe * 0.08;
                  B = 0.4 + stripe * 0.3;
                } else if (hv < 0.8) {
                  R = 0.78;
                  G = 0.52 + stripe * 0.05;
                  B = 0.14;
                } else {
                  R = 0.1 + stripe * 0.16;
                  G = 0.2 + stripe * 0.05;
                  B = 0.045;
                }
                mm = 0.08;
                mix(0.2, 0.23, 0.07, 0.5, ed < 0.055 ? 0.85 : 0);
                mix(0.3, 0.29, 0.1, 0.1, 1 - flat);
                mix(0.018, 0.062, 0.02, 0.75, smooth(0.2, 0.4, n2 + n1 * 0.5 + sl * 0.6 + smooth(160, 360, y) * 0.3 - 0.16));
                mix(0.7, 0.56, 0.36, 0.42, smooth(0.62, 0.9, sl));
                break;
              }
              case 13: {
                const rk = smooth(0.62, 1.02, sl + n1 * 0.16 + smooth(700, 1100, y) * 0.3), be = smooth(-0.12, 0.14, n2 * 0.8 + n1 * 0.5 + rn * 0.35) * smooth(20, 70, y) * smooth(760, 520, y);
                R = 0.42;
                G = 0.34;
                B = 0.13;
                mm = 0.05;
                const am = clamp(0.5 + n1 * 1.2 + rn * 0.6, 0, 1);
                mix(0.6, 0.09 + am * 0.17, 0.018, 0.75, be * 0.95);
                const st = 0.5 + 0.5 * Math.sin(u * 5200 + n1 * 5);
                mix(0.44 + st * 0.07, 0.4 + st * 0.05, 0.38 + st * 0.04, 0.45, rk);
                break;
              }
              case 14: {
                const st = 0.5 + 0.5 * Math.sin((i + j) * 1.3 + n1 * 7), rk = smooth(0.85, 1.5, sl + n1 * 0.2);
                R = 0.018 + clamp(n1 + 0.4, 0, 1) * 0.045;
                G = 0.105 + n1 * 0.05;
                B = 0.02;
                mm = 0.75;
                mix(0.5 + st * 0.1, 0.36 + st * 0.07, 0.24 + st * 0.05, 0.45, rk * 0.94);
                mix(0.05, 0.14, 0.03, 0.7, rk * smooth(0.12, 0.4, n1 + rn * 0.8) * 0.75);
                break;
              }
              case 15: {
                const pan = 1 - smooth(11, 16, y), film = smooth(-0.3, 0.12, n3 * 0.9 + n2 * 0.35 + 0.1), hx = nz.n(u * 1024, v * 1024, 1024, 441), crust = smooth(0.04, 0, Math.abs(hx)) * (1 - film), pink = smooth(0.24, 0.34, nz.fbm(u, v, 34, 3, 443)), amber = smooth(0.32, 0.42, nz.fbm(u, v, 38, 3, 446));
                R = 0.42;
                G = 0.25;
                B = 0.17;
                mm = 0.42;
                mix(0.9 - crust * 0.12, 0.92 - crust * 0.12, 0.95 - crust * 0.08, 0.845 + 0.155 * film, pan);
                mix(0.86, 0.23, 0.36, 1, pan * pink);
                mix(0.82, 0.4, 0.09, 1, pan * amber * (1 - pink));
                break;
              }
              case 16: {
                ring(RHYOLITE, n2 * 0.7 + n3 * 0.5 + y * 21e-4 + n1 * 0.1, t3);
                const er = 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(y * 0.11 + n1 * 9 + n2 * 5));
                R = t3[0] * er;
                G = t3[1] * er;
                B = t3[2] * er;
                mm = 0.12;
                mix(0.34, 0.27, 0.2, 0.2, 0.24 + 0.3 * smooth(0, 0.35, n1 + rn * 0.5));
                mix(0.26 + n1 * 0.08, 0.46 + n1 * 0.08, 0.016, 0.15, smooth(0.05, 0.3, -n2 + n1 * 0.5 + rvv * 0.35) * smooth(520, 260, y) * (1 - smooth(0.5, 0.8, sl)) * 0.95);
                mix(0.026, 0.026, 0.032, 0.03, smooth(46, 14, y) * (1 - smooth(0.12, 0.3, sl)));
                mix(0.09, 0.085, 0.09, 0.45, smooth(0.8, 1.15, sl + n1 * 0.2));
                break;
              }
              case 17: {
                const t2 = clamp(0.5 + n1 * 0.9 + n2 * 0.6 + rn * 0.5, 0, 1);
                if (t2 < 0.4) {
                  R = 0.55;
                  G = 0.035 + t2 * 0.12;
                  B = 0.016;
                } else if (t2 < 0.7) {
                  R = 0.7;
                  G = 0.16 + t2 * 0.12;
                  B = 0.016;
                } else {
                  R = 0.78;
                  G = 0.45;
                  B = 0.035;
                }
                mm = 0.75;
                mix(0.012, 0.062, 0.03, 0.75, smooth(0.02, 0.28, n3 * 0.9 - n2 * 0.5 + n1 * 0.45 + rn * 0.4));
                mix(0.42, 0.33, 0.12, 0.05, smooth(0.1, 0.35, rvv + n1 * 0.2) * 0.4);
                mix(0.27, 0.27, 0.29, 0.45, smooth(0.75, 1.1, sl + n1 * 0.15));
                break;
              }
              case 18: {
                const va = clamp(0.5 + n1 * 0.9 + rn * 0.8, 0, 1), rk = smooth(1, 1.7, sl + n1 * 0.2), st = 0.5 + 0.5 * Math.sin((i - j) * 1.1 + n1 * 6);
                R = 0.01 + va * 0.05;
                G = 0.085 + va * 0.1;
                B = 0.016 + va * 0.014;
                mm = 0.78;
                mix(0.13, 0.17, 0.06, 0.4, smooth(480, 640, y) * 0.8);
                mix(0.56 + st * 0.12, 0.3 + st * 0.12, 0.19 + st * 0.09, 0.45, rk * 0.95);
                mix(0.88, 0.92, 0.95, 0.05, rk * smooth(0.36, 0.44, n2 + rn * 0.05) * 0.95);
                break;
              }
              default: {
                const wall = smooth(0.32, 0.9, sl), dp = smooth(60, 4, y);
                R = 0.88 - wall * (0.52 + dp * 0.24);
                G = 0.93 - wall * (0.26 + dp * 0.16);
                B = 0.98 - wall * 0.04;
                mm = 0.08 + wall * 0.12;
              }
            }
            r += R * w;
            g += G * w;
            b22 += B * w;
            mt += mm * w;
          }
          const salt = c[15] * (1 - smooth(11, 16, y)), jit = 1 + (1 - salt) * (rn * (0.2 + 0.18 * Math.min(1, sl)) + n1 * 0.14), gl = (1 - fw * smooth(0.25, 0.8, sl) * 0.3) * jit * clamp(1 - cur * 0.028, 0.66, 1.28) * (1 + 0.09 * smooth(0.4, 0.9, sl) * Math.sin(y * 0.062 + n2 * 4));
          r *= gl;
          g *= gl;
          b22 *= gl;
          const bc = (1 - smooth(3.5, 9 + n1 * 3, y)) * (1 - smooth(0.2, 0.5, sl)) * (1 - c[1] - c[19] - salt);
          if (bc > 0) {
            const tp = c[4] + c[11], as = c[6] + c[16], de = c[2] + c[9] + c[12] * 0.6;
            r += (clamp(0.42 + tp * 0.44 - as * 0.38 + de * 0.3, 0.03, 0.92) - r) * bc;
            g += (clamp(0.36 + tp * 0.42 - as * 0.33 + de * 0.2, 0.03, 0.88) - g) * bc;
            b22 += (clamp(0.25 + tp * 0.42 - as * 0.2 + de * 0.08, 0.035, 0.8) - b22) * bc;
            mt *= 1 - bc;
          }
          const wt = 1 - 0.45 * (1 - smooth(0.2, 1.6, y)) * (1 - salt);
          r *= wt;
          g *= wt;
          b22 *= wt;
          const tc = c[cD] - 65e-4 * y + n2 * 4 + n1 * 1.6, sn = smooth(0.5, -4, tc) * (1 - smooth(0.86, 1.4, sl + n1 * 0.22 - cur * 0.03)) * (1 - c[19] * smooth(0.3, 0.8, sl)) * (1 - salt);
          if (sn > 0) {
            const ic = clamp((c[1] + c[10] * 0.6) * smooth(0.12, 0.42, -n2 + n1 * 0.4) * (1 - smooth(0.12, 0.6, sl)) + smooth(3, 9, cur) * 0.5, 0, 1) * 0.75;
            r += (0.86 - ic * 0.62 - r) * sn;
            g += (0.9 - ic * 0.3 - g) * sn;
            b22 += (0.96 - ic * 0.06 - b22) * sn;
            mt += (0.1 - mt) * sn;
          }
          still = salt > 0.3 && mt > 0.84;
        } else {
          const ice = smooth(0.2, 0.09, T + n3 * 0.05) * smooth(-90, -20, y) * (1 - c[19] * 0.75), d3 = smooth(-26, -1, y), tp = c[4] + c[11], co = tp * smooth(c[11] > c[4] ? 0.12 : -0.02, 0.3, n1 + n2 * 0.5), br = (0.42 + 0.58 * smooth(0.05, 0.4, tp + c[9] + c[15])) * (1 - (c[6] + c[16]) * 0.7);
          r = (0.26 + 0.44 * d3) * br * (1 - co * (c[11] > c[4] ? -0.2 : 0.6));
          g = (0.26 + 0.4 * d3) * br * (1 - co * (c[11] > c[4] ? 0.62 : 0.3));
          b22 = (0.19 + 0.31 * d3) * br * (1 - co * (c[11] > c[4] ? 0.2 : 0.1));
          const cr = smooth(0.02, 0.06, Math.abs(n2 + n1 * 0.3)) * 0.5 + 0.5;
          r += (0.48 * cr + 0.1 - r) * ice;
          g += (0.68 * cr + 0.12 - g) * ice;
          b22 += (0.82 * cr + 0.12 - b22) * ice;
          mt = ice * 0.8;
          if (c[19] > 0.2) {
            const q = smooth(0.3, 0.42, n1 + n2 * 0.4) * smooth(0.2, 0.5, c[19]) * 0.9;
            r += (0.7 - r) * q;
            g += (0.84 - g) * q;
            b22 += (0.92 - b22) * q;
            mt = Math.max(mt, q * 0.75);
          }
        }
        if (c[6] > 0.25 && !lake) {
          let e2 = 0;
          for (let k = 0; k < lava.length; k += 3) {
            let dx = u - lava[k], dz = v - lava[k + 1];
            dx -= Math.round(dx);
            dz -= Math.round(dz);
            const q = Math.sqrt(dx * dx + dz * dz) * WORLD / lava[k + 2];
            if (q < 0.62) e2 = Math.max(e2, smooth(0.62, 0.3, q + n1 * 0.2));
            else if (q < 10 && lava[k + 2] > 300) e2 = Math.max(e2, smooth(0.042, 0, Math.abs(n2 + n1 * 0.22)) * smooth(10, 1.5, q) * 0.9);
          }
          if (e2 > 0.02 && y > 3) {
            emis[id] = Math.min(255, e2 * 235 * (0.55 + 0.45 * n1 + 0.4));
            r *= 1 - e2 * 0.6;
            g *= 1 - e2 * 0.6;
            b22 *= 1 - e2 * 0.6;
            mt = Math.min(0.6, Math.max(mt, 0.42));
          }
        }
        let oc = 1;
        if (y > 0 && !still) {
          const px = i / 4, pz = (j - j0) / 4, qx = px | 0, qz = pz | 0, fx = px - qx, fz = pz - qz, q0 = qz * A, q1 = q0 + A, x1 = qx + 1 & A - 1, e0 = ao5[q0 + qx] * (1 - fx) + ao5[q0 + x1] * fx, e1 = ao5[q1 + qx] * (1 - fx) + ao5[q1 + x1] * fx, ny = 1 / Math.sqrt(1 + sl * sl);
          oc = clamp((e0 + (e1 - e0) * fz) * clamp(1 - cur * 0.075, 0.5, 1.22) * (0.42 + 0.58 * ny) * (1 - (gx * 0.62 + gz * 0.5) * ny * 0.24), 0.08, 1.2);
          r *= oc;
          g *= oc;
          b22 *= oc;
        }
        ao[id] = oc * 212;
        albedo[id] = enc(r) | enc(g) << 8 | enc(b22) << 16 | clamp(still ? Math.max(217, mt * 255) : Math.min(212, mt * 255), 0, 255) << 24;
        height[id] = clamp(Math.round((y + H_OFF) / H_SCALE), 0, 65535);
        if (y > hMax) hMax = y;
        for (let k = 0; k < K; k++) c[k] += dc[k];
      }
    }
  }
  return { height, albedo, ao, emis, hMax };
}
function finish(S2, w) {
  const { seed: seed2, ax, az, cf } = S2, { height, albedo, ao, emis, hMax } = w, mk = N - 1, rnd = mulberry(seed2 ^ 461845907), c = new Float32Array(K), F2 = (id) => height[id] * H_SCALE - H_OFF, towns = [];
  for (let t2 = 0; t2 < 16e3 && towns.length < 150; t2++) {
    const i = rnd() * N | 0, j = rnd() * N | 0, y = F2(j * N + i);
    if (y < 2.5 || y > 220 || albedo[j * N + i] >>> 24 > 214) continue;
    climateAt(cf, i / N, j / N, c);
    let ok = 0, wr = 0, wg = 0, wb = 0;
    for (let k = 0; k < NB; k++) {
      const b2 = BIOME[k];
      ok += c[k] * b2.town;
      wr += c[k] * b2.wall[0];
      wg += c[k] * b2.wall[1];
      wb += c[k] * b2.wall[2];
    }
    if (rnd() > ok) continue;
    if (Math.abs(F2(j * N + (i + 6 & mk)) - F2(j * N + (i - 6 & mk))) + Math.abs(F2((j + 6 & mk) * N + i) - F2((j - 6 & mk) * N + i)) > 46) continue;
    let near = false, clear = true;
    for (let k = 0; k < 8; k++) if (F2((j + DIRS[k * 2 + 1] * 22 & mk) * N + (i + DIRS[k * 2] * 22 & mk)) < 0) near = true;
    if (!near && rnd() < 0.6 - c[12] * 0.5) continue;
    for (let k = 0; k < towns.length; k += 2) {
      let dx = i * TEXEL - towns[k], dz = j * TEXEL - towns[k + 1];
      dx -= WORLD * Math.round(dx / WORLD);
      dz -= WORLD * Math.round(dz / WORLD);
      if (dx * dx + dz * dz < 1900 * 1900) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    towns.push(i * TEXEL, j * TEXEL);
    const an = rnd() * 3.1416, ca = Math.cos(an), sa = Math.sin(an), cnt = 40 + rnd() * 120, sz = 4 + rnd() * 9, roof = c[9] + c[12] * 0.6;
    for (let k = 0; k < cnt; k++) {
      const gx = Math.round((rnd() + rnd() + rnd() - 1.5) * sz) * 2, gz = Math.round((rnd() + rnd() + rnd() - 1.5) * sz), X = i + Math.round(gx * ca - gz * sa) & mk, Z = j + Math.round(gx * sa + gz * ca) & mk, id = Z * N + X;
      if (F2(id) < 1.5 || albedo[id] >>> 24 > 214) continue;
      emis[id] = Math.max(emis[id], 70 + rnd() * 185);
      const q = rnd() < 0.4 + roof * 0.25, v = 0.92 + rnd() * 0.14;
      albedo[id] = Math.min(255, (q ? 186 : wr) * v) | Math.min(255, (q ? 104 : wg) * v) << 8 | Math.min(255, (q ? 74 : wb) * v) << 16 | 60 << 24;
    }
  }
  const topo = new Uint8ClampedArray(1024 * 1024 * 4);
  for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
    const id = j * 2 * N + i * 2, y = F2(id), o = (j * 1024 + i) * 4, gx = (F2(j * 2 * N + (i * 2 + 2 & mk)) - F2(j * 2 * N + (i * 2 - 2 & mk))) / 96, gz = (F2((j * 2 + 2 & mk) * N + i * 2) - F2((j * 2 - 2 & mk) * N + i * 2)) / 96, gr = Math.sqrt(gx * gx + gz * gz) + 4e-3, coast = 1 - smooth(0.4, 1.5, Math.abs(y) / (gr * 48));
    let r, g, b2;
    if (y > 0) {
      const a = albedo[id], a2 = albedo[id + 1], sh = clamp(0.84 + (gx + gz) * -0.42, 0.45, 1.3), k = y / 100, line = (1 - smooth(0.25, 1.15, Math.abs(k - Math.round(k)) * 100 / (gr * 48))) * (Math.round(k) % 5 === 0 ? 0.4 : 0.17) * smooth(0.02, 0.08, gr), el = Math.min(1, y / 2600);
      r = (((a & 255) + (a2 & 255)) * 0.42 + 12 + el * 26) * sh * (1 - line);
      g = (((a >> 8 & 255) + (a2 >> 8 & 255)) * 0.42 + 14 + el * 26) * sh * (1 - line);
      b2 = (((a >> 16 & 255) + (a2 >> 16 & 255)) * 0.42 + 16 + el * 28) * sh * (1 - line);
    } else {
      const d2 = Math.min(1, Math.sqrt(-y / 260)), ic = (albedo[id] >>> 24 & 255) / 255;
      r = 34 - d2 * 26 + ic * 120;
      g = 122 - d2 * 88 + ic * 80;
      b2 = 146 - d2 * 76 + ic * 70;
    }
    topo[o] = r + (196 - r) * coast * 0.75;
    topo[o + 1] = g + (216 - g) * coast * 0.75;
    topo[o + 2] = b2 + (208 - b2) * coast * 0.75;
    topo[o + 3] = 255;
  }
  const cl = new Uint8Array(CL * CL * CLW), water = new Float32Array(CL * CL * 8), spawn = new Float32Array(NB * 2), best = new Float64Array(NB).fill(-9);
  for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) {
    const q = j * CL + i, o = q * K;
    for (let k = 0; k < NB; k++) cl[q * CLW + k] = cf[o + k] * 255;
    cl[q * CLW + NB] = clamp(cf[o + cT], 0, 1) * 255;
    cl[q * CLW + NB + 1] = clamp(cf[o + cM], 0, 1) * 255;
    for (let k = 0; k < NB; k++) {
      const wk = cf[o + k];
      if (wk < 4e-3) continue;
      const t2 = k * BF.SIZE, a = q * 4, e = 262144 + q * 4;
      for (let n = 0; n < 4; n++) water[a + n] += wk * BLUT[t2 + n];
      water[e] += wk * BLUT[t2 + BF.CALM];
      water[e + 1] += wk * BLUT[t2 + BF.BIO];
      let dx = i / CL - ax[k], dz = j / CL - az[k];
      dx -= Math.round(dx);
      dz -= Math.round(dz);
      const sc = wk - (dx * dx * 25 + dz * dz * 16) * 0.8;
      if (sc > best[k]) {
        best[k] = sc;
        spawn[k * 2] = i / CL * WORLD;
        spawn[k * 2 + 1] = j / CL * WORLD;
      }
    }
  }
  return { seed: seed2, height, albedo, ao, emis, climate: cl, spawn, topo, towns: new Float32Array(towns), hMax, water };
}
var MACRO = M;

// ../../../home/user/sandbox/src/game/bake.ts
var LEVELS = 7;
function mipsU16(src, n = N, levels = LEVELS) {
  const out = [src];
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> l - 1, h = w >> 1, d2 = new Uint16Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b2 = a + w, o = j * h; i < h; i++, a += 2, b2 += 2) d2[o + i] = s[a] + s[a + 1] + s[b2] + s[b2 + 1] + 2 >> 2;
    out.push(d2);
  }
  return out;
}
function mipsU8(src, n = N, levels = LEVELS) {
  const out = [src];
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> l - 1, h = w >> 1, d2 = new Uint8Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b2 = a + w, o = j * h; i < h; i++, a += 2, b2 += 2) d2[o + i] = s[a] + s[a + 1] + s[b2] + s[b2 + 1] + 2 >> 2;
    out.push(d2);
  }
  return out;
}
function mips4x8(src, n = N, levels = LEVELS) {
  const out = [src], M2 = 16711935;
  for (let l = 1; l < levels; l++) {
    const s = out[l - 1], w = n >> l - 1, h = w >> 1, d2 = new Int32Array(h * h);
    for (let j = 0; j < h; j++) for (let i = 0, a = j * 2 * w, b2 = a + w, o = j * h; i < h; i++, a += 2, b2 += 2) {
      const p = s[a], q = s[a + 1], r = s[b2], t2 = s[b2 + 1];
      const rb = (p & M2) + (q & M2) + (r & M2) + (t2 & M2) >>> 2, ga = (p >>> 8 & M2) + (q >>> 8 & M2) + (r >>> 8 & M2) + (t2 >>> 8 & M2) >>> 2;
      d2[o + i] = rb & M2 | (ga & M2) << 8;
    }
    out.push(d2);
  }
  return out;
}
function tileU16(s) {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint16Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = (y & -4) << sh | (y & 3) << 3, r = y * n; x < n; x++) o[Y | (x & -8) << 2 | x & 7] = s[r + x];
  return o;
}
function tileI32(s) {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Int32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = (y & -4) << sh | (y & 3) << 2, r = y * n; x < n; x++) o[Y | (x & -4) << 2 | x & 3] = s[r + x];
  return o;
}
function tileU8(s) {
  const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0, Y = (y & -8) << sh | (y & 7) << 3, r = y * n; x < n; x++) o[Y | (x & -8) << 3 | x & 7] = s[r + x];
  return o;
}
function rangeGrid(h) {
  const G = N >> 2, m2 = N - 1, o = new Uint16Array(G * G * 2 + G * G / 16), top = G * G * 2;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x0 = i * 4, x1 = x0 + 4 & m2, r0 = j * 4 * N, r1 = (j * 4 + 4 & m2) * N, a = h[r0 + x0], b2 = h[r0 + x1], c = h[r1 + x0], d2 = h[r1 + x1];
    let hi = H_OFF / H_SCALE, dev = 0;
    for (let y = 0; y <= 4; y++) for (let x = 0, r = (j * 4 + y & m2) * N; x <= 4; x++) {
      const v = h[r + (x0 + x & m2)], p = ((a * (4 - x) + b2 * x) * (4 - y) + (c * (4 - x) + d2 * x) * y) / 16, e = Math.abs(v - p);
      if (v > hi) hi = v;
      if (e > dev) dev = e;
    }
    const k = (j * G + i) * 2, q = top + (j >> 2) * (G >> 2) + (i >> 2);
    o[k] = hi;
    o[k + 1] = Math.ceil(dev);
    if (hi > o[q]) o[q] = hi;
  }
  return o;
}
function maxGrid(h) {
  const G = 128, st = N / G, a = new Float32Array(G * G), o = new Float32Array(G * G);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j / st | 0) * G + (i / st | 0), v = h[j * N + i];
    if (v > a[k]) a[k] = v;
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    let m2 = 0;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) m2 = Math.max(m2, a[(j + y & 127) * G + (i + x & 127)]);
    o[j * G + i] = Math.max(0, m2 * H_SCALE - H_OFF) + 1;
  }
  return o;
}
var SUNK = 150;
function bakeSun(height, h1, ao, lx, ly, lz) {
  const M2 = N / 2, cell = TEXEL * 2, m2 = M2 - 1;
  const S2 = new Float32Array(M2 * M2);
  ly = Math.max(0.035, ly);
  const ax = Math.abs(lx), az = Math.abs(lz), k = H_SCALE;
  let prev = new Float32Array(M2), cur = new Float32Array(M2);
  const alongX = ax >= az, maj = Math.max(1e-4, alongX ? ax : az), sg = (alongX ? lx : lz) > 0 ? 1 : -1;
  const mn = (alongX ? lz : lx) / maj, drop = ly / maj * cell;
  const f2 = mn - Math.floor(mn), sh = Math.floor(mn), total = Math.round(M2 * 1.35);
  for (let n = 0; n < total; n++) {
    const q = -sg * n % M2 + M2 & m2;
    for (let j = 0; j < M2; j++) {
      const id = alongX ? j * M2 + q : q * M2 + j, h = h1[id] * k;
      let s = h;
      if (n) {
        const a = j + sh & m2, r = prev[a] + (prev[a + 1 & m2] - prev[a]) * f2 - drop;
        if (r > h) s = r;
      }
      cur[j] = s;
      S2[id] = s - h;
    }
    const t2 = prev;
    prev = cur;
    cur = t2;
  }
  const out = new Uint8Array(N * N), mk = N - 1, g = H_SCALE / (2 * TEXEL), soft = 1 / (6 + 26 * ly);
  for (let j = 0; j < N; j++) {
    const up = (j - 1 & mk) * N, dn = (j + 1 & mk) * N, r = j * N, jj = j >> 1, fj = (j & 1) * 0.5, s0 = jj * M2, s1 = (jj + 1 & m2) * M2;
    for (let i = 0; i < N; i++) {
      const id = r + i, gx = (height[r + (i + 1 & mk)] - height[r + (i - 1 & mk)]) * g, gz = (height[dn + i] - height[up + i]) * g;
      const nl = (ly - gx * lx - gz * lz) / Math.sqrt(1 + gx * gx + gz * gz);
      let v = 0;
      if (nl > 0) {
        const ii = i >> 1, fi = (i & 1) * 0.5, i1 = ii + 1 & m2;
        const a = S2[s0 + ii] + (S2[s0 + i1] - S2[s0 + ii]) * fi, b2 = S2[s1 + ii] + (S2[s1 + i1] - S2[s1 + ii]) * fi;
        let t2 = 1 - (a + (b2 - a) * fj) * soft;
        t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2;
        v = nl * t2 * t2 * (3 - 2 * t2);
      }
      v = v * SUNK * 212 / ao[id];
      out[id] = v > 255 ? 255 : v;
    }
  }
  return out;
}
var DN = 512;
function makeDetail() {
  const nz = new TileNoise(77), rnd = mulberry(9), S2 = DN * DN;
  const rock = new Float32Array(S2), can = new Float32Array(S2), sm = new Float32Array(S2);
  const G = 74, px = new Float32Array(G * G), py = new Float32Array(G * G), pr = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) {
    px[i] = rnd();
    py[i] = rnd();
    pr[i] = 0.62 + rnd() * 0.5;
  }
  for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
    const u = i / DN, v = j / DN, o = j * DN + i;
    const wu = u + nz.n(u * 12, v * 12, 12, 9) * 0.012, wv = v + nz.n(u * 12, v * 12, 12, 10) * 0.012;
    rock[o] = nz.ridged(wu, wv, 9, 5, 1) * 3.2 + nz.fbm(u, v, 30, 3, 2) * 1.5 + nz.n(u * 150, v * 150, 150, 6) * 0.22;
    sm[o] = nz.fbm(wu, wv, 10, 5, 3) * 1.5 + nz.n(u * 96, v * 96, 96, 4) * 0.12;
    const gx = u * G, gy = v * G, cx = gx | 0, cy = gy | 0;
    let best = 0;
    for (let b2 = -1; b2 <= 1; b2++) for (let a = -1; a <= 1; a++) {
      const X = (cx + a + G) % G, Y = (cy + b2 + G) % G, q = Y * G + X;
      const dx = cx + a + px[q] - gx, dy = cy + b2 + py[q] - gy, d2 = Math.sqrt(dx * dx + dy * dy) / pr[q];
      if (d2 < 1) {
        const h = Math.sqrt(1 - d2 * d2) * (0.55 + pr[q] * 0.5);
        if (h > best) best = h;
      }
    }
    can[o] = best * 4.4 + nz.n(u * 128, v * 128, 128, 5) * 0.5;
  }
  return [rock, can, sm];
}
function lightDetail(d2, lx, ly, lz) {
  const m2 = DN - 1, y = Math.max(0.42, ly), l = Math.hypot(lx, y, lz), X = lx / l, Y = y / l, Z = lz / l;
  const k = [0.72, 0.56, 0.36];
  return d2.map((h, c) => {
    const s = k[c], out = new Uint8Array(DN * DN);
    for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) {
      const o = j * DN + i;
      const gx = (h[j * DN + (i + 1 & m2)] - h[j * DN + (i - 1 & m2)]) * s, gz = (h[(j + 1 & m2) * DN + i] - h[(j - 1 & m2) * DN + i]) * s;
      let v = (Y - gx * X - gz * Z) / (Math.sqrt(1 + gx * gx + gz * gz) * Y);
      if (c === 1) v *= 0.5 + 0.16 * h[o];
      v = 1 + (v - 1) * 0.85;
      out[o] = clamp(v * 128 | 0, 10, 252);
    }
    return out;
  });
}
var WN = 256;
function makeWaves() {
  const rnd = mulberry(4242), sx = new Float32Array(WN * WN), sz = new Float32Array(WN * WN);
  const T = Math.PI * 2 / WN;
  for (let k = 0; k < 64; k++) {
    const l = 1.5 + 34 * rnd() ** 1.7, a = (rnd() - 0.5) * 2.5 + 0.5, kx = Math.round(Math.cos(a) * l), kz = Math.round(Math.sin(a) * l), kk = Math.hypot(kx, kz);
    if (kk < 1) continue;
    const am = 1 / Math.pow(kk, 0.62), ph = rnd() * 6.283, ax = am * kx / kk, az = am * kz / kk;
    for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
      const p = (kx * i + kz * j) * T + ph, c = Math.cos(p), v = c + 0.35 * Math.cos(2 * p);
      sx[j * WN + i] += ax * v;
      sz[j * WN + i] += az * v;
    }
  }
  let mx = 0;
  for (let i = 0; i < WN * WN; i++) mx = Math.max(mx, Math.abs(sx[i]), Math.abs(sz[i]));
  const o = new Int32Array(WN * WN);
  for (let i = 0; i < WN * WN; i++) o[i] = clamp(128 + sx[i] / mx * 127, 0, 255) << 16 | clamp(128 + sz[i] / mx * 127, 0, 255);
  return o;
}
var CF = 512;
var CN = 256;
var CH = 24;
var CTILE = WORLD / 2;
var LN = 128;
var CGAIN = 7.5;
function makeCloudField(seed2, j0 = 0, j1 = CF) {
  const nz = new TileNoise(seed2 ^ 625341585), rnd = mulberry(seed2 ^ 119);
  const P2 = new Uint8Array(512), V = new Uint8Array(CF * (j1 - j0) * CH);
  for (let i = 0; i < 256; i++) P2[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = rnd() * (i + 1) | 0, t2 = P2[i];
    P2[i] = P2[j];
    P2[j] = t2;
  }
  for (let i = 0; i < 256; i++) P2[256 + i] = P2[i];
  const gr = (h, x, y, z) => {
    const g = h & 15, a = g < 8 ? x : y, b2 = g < 4 ? y : g === 12 || g === 14 ? x : z;
    return (g & 1 ? -a : a) + (g & 2 ? -b2 : b2);
  };
  const n3 = (x, y, z, per, o) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const x0 = X % per, x1 = (X + 1) % per, z0 = Z % per, z1 = (Z + 1) % per, y0 = Y + o & 255, y1 = Y + o + 1 & 255;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const A = P2[P2[x0] + y0], B = P2[P2[x1] + y0], C2 = P2[P2[x0] + y1], D = P2[P2[x1] + y1];
    const a = gr(P2[A + z0], fx, fy, fz), b2 = gr(P2[B + z0], fx - 1, fy, fz), c = gr(P2[C2 + z0], fx, fy - 1, fz), d2 = gr(P2[D + z0], fx - 1, fy - 1, fz);
    const e = gr(P2[A + z1], fx, fy, fz - 1), f2 = gr(P2[B + z1], fx - 1, fy, fz - 1), g = gr(P2[C2 + z1], fx, fy - 1, fz - 1), h = gr(P2[D + z1], fx - 1, fy - 1, fz - 1);
    const p = a + u * (b2 - a), q = c + u * (d2 - c), r = e + u * (f2 - e), s = g + u * (h - g);
    const t2 = p + v * (q - p);
    return t2 + w * (r + v * (s - r) - t2);
  };
  for (let z = j0; z < j1; z++) for (let x = 0; x < CF; x++) {
    const u = x / CF, v = z / CF;
    const wu = u + nz.n(u * 7, v * 7, 7, 5) * 0.02, wv = v + nz.n(u * 7, v * 7, 7, 6) * 0.02;
    const c2 = 0.5 + 0.62 * nz.fbm(wu, wv, 6, 4, 1) + 0.22 * nz.n(u * 3, v * 3, 3, 2);
    for (let y = 0; y < CH; y++) {
      const h = y * 0.105;
      const b2 = Math.abs(n3(u * 16, h * 1.3, v * 16, 16, 0)) * 0.5 + Math.abs(n3(u * 34, h * 2.7, v * 34, 34, 60)) * 0.32 + Math.abs(n3(u * 70, h * 5.2, v * 70, 70, 120)) * 0.2 + Math.abs(n3(u * 142, h * 6.4, v * 142, 142, 180)) * 0.12;
      V[((z - j0) * CF + x) * CH + y] = clamp((c2 - (b2 - 0.225) * 0.62) * 255, 0, 255);
    }
  }
  return V;
}
function cloudProfile(cover, storm, thr2, amb2) {
  for (let l = 0; l < CH; l++) {
    const h = (l + 0.5) / CH;
    let s = smooth(-0.01, 0.075, h) * (1 - 0.6 * Math.pow(h, 1.1)) * smooth(1, 0.84, h);
    if (storm > 0) s = Math.max(s, storm * 0.86 * smooth(0.66, 0.8, h) * smooth(1, 0.93, h), s * (1 + storm * 0.12));
    thr2[l] = 1 - cover * s;
    amb2[l] = (0.34 + 0.66 * Math.pow(h, 0.7)) * (1 - storm * 0.35 * (1 - h));
  }
}
function bakeCloudLight(V, thr2, lx, ly, lz, base, top, sigma) {
  const L2 = new Uint8Array(LN * LN * CH), o1 = new Uint8Array(LN * LN);
  let occ = new Uint8Array(LN * LN);
  const cell = CTILE / CN, dy = (top - base) / CH, st = CN / LN;
  ly = Math.max(0.06, ly);
  const steps = [45, 70, 110, 170, 260, 400, 620, 950], D = new Float32Array(CN * CN * CH);
  for (let c = 0; c < CN * CN; c++) for (let y = 0, i = c * CH; y < CH; y++, i++) {
    const d2 = (V[i] / 255 - thr2[y]) * CGAIN;
    D[i] = d2 <= 0 ? 0 : d2 > 1 ? 1 : d2;
    if (d2 > -0.35) {
      const k = ((c / CN | 0) >> 1) * LN + (c % CN >> 1);
      if (y + 1 > o1[k]) o1[k] = y + 1;
    }
  }
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
    const v = o1[j * LN + i];
    if (v) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const k = (j + y & 127) * LN + (i + x & 127);
      if (v > occ[k]) occ[k] = v;
    }
  }
  for (let k = 0; k < 20; k++) {
    const n = occ.slice();
    let left = false;
    for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) if (occ[j * LN + i] === 0) {
      left = true;
      let hit = false;
      for (let y = -1; y <= 1 && !hit; y++) for (let x = -1; x <= 1; x++) if (occ[(j + y & 127) * LN + (i + x & 127)]) {
        hit = true;
        break;
      }
      if (hit) n[j * LN + i] = 128 + k;
    }
    occ = n;
    if (!left) break;
  }
  for (let i = 0; i < LN * LN; i++) if (occ[i] === 0) occ[i] = 148;
  const mk = CN - 1, off = [];
  let t2 = 0;
  for (const s of steps) {
    t2 += s * 0.5;
    off.push(lx * t2 / cell, ly * t2 / dy, lz * t2 / cell, s);
    t2 += s * 0.5;
  }
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
    const o = (j * LN + i) * CH, X = i * st + 0.5, Z = j * st + 0.5;
    for (let y = 0; y < CH; y++) {
      let tau = 0;
      for (let k = 0; k < off.length; k += 4) {
        const Y = y + off[k + 1];
        if (Y >= CH) break;
        tau += D[((Z + off[k + 2] & mk) * CN + (X + off[k] & mk)) * CH + (Y | 0)] * off[k + 3];
      }
      tau *= sigma;
      L2[o + y] = (0.7 * Math.exp(-tau) + 0.3 * Math.exp(-tau * 0.2)) * 255;
    }
  }
  return { L: L2, occ };
}
function makeCirrus() {
  const nz = new TileNoise(31337), o = new Uint8Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const u = i / 256, v = j / 256, w = nz.fbm(u, v, 4, 3, 7) * 0.09;
    const a = nz.fbm(u + w, v * 1 + w * 0.5, 3, 3, 1), b2 = 1 - Math.abs(nz.n((u + w) * 5 + v * 2, (v + w) * 26, 26, 3)) * 1.6, c = nz.n((u + w) * 9, (v + w * 0.7) * 58, 58, 4);
    o[j * 256 + i] = clamp(smooth(-0.12, 0.55, a) * (0.35 + 0.6 * Math.max(0, b2) + 0.35 * c) * 255, 0, 255);
  }
  return o;
}
function halfVolume(V, n) {
  const h = n >> 1, o = new Uint8Array(h * h * CH);
  for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) {
    const a = (j * 2 * n + i * 2) * CH, b2 = a + CH, c = a + n * CH, d2 = c + CH, q = (j * h + i) * CH;
    for (let y = 0; y < CH; y++) o[q + y] = V[a + y] + V[b2 + y] + V[c + y] + V[d2 + y] + 2 >> 2;
  }
  return o;
}
function makeWisps() {
  const nz = new TileNoise(909), o = new Int8Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const u = i / 256, v = j / 256, a = nz.billow(u + nz.n(u * 5, v * 5, 5, 2) * 0.02, v + nz.n(u * 5, v * 5, 5, 3) * 0.02, 7, 5, 11);
    o[j * 256 + i] = clamp((0.27 - a) * 300 + nz.fbm(u, v, 9, 4, 40) * 95, -127, 127);
  }
  return o;
}

// ../../../home/user/sandbox/src/game/native.ts
var SKY_CELLS = 36e4;
var RN = 14;
var MIRROR = 128;
var SKY_BUFS = 3;
var STRIP_MEM = 40 << 20;
var SKY_MEM = 6 << 20;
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
  const m2 = {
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
  m2.end = b2.take(0);
  return m2;
})();
function worldParts(w, cloud2, waves2, cir2, wisp2) {
  const p = [], v1 = halfVolume(cloud2, CF);
  mipsU16(w.height).forEach((a, l) => p.push({ at: MAP.hm[l], a: tileU16(a) }));
  mips4x8(w.albedo).forEach((a, l) => {
    const m2 = new Uint8Array(a.length);
    for (let i = 0; i < m2.length; i++) m2[i] = a[i] >>> 24;
    p.push({ at: MAP.mt[l], a: tileU8(m2) }, { at: MAP.al[l], a: tileI32(a) });
  });
  mipsU8(w.emis).forEach((a, l) => p.push({ at: MAP.em[l], a: tileU8(a) }));
  p.push({ at: MAP.w1, a: w.water.subarray(0, 262144) }, { at: MAP.w2, a: w.water.subarray(262144) }, { at: MAP.maxC, a: maxGrid(w.height) }, { at: MAP.mxf, a: rangeGrid(w.height) }, { at: MAP.waves, a: waves2 }, { at: MAP.cir, a: cir2 }, { at: MAP.wisp, a: wisp2 }, { at: MAP.vol[0], a: cloud2 }, { at: MAP.vol[1], a: v1 }, { at: MAP.vol[2], a: halfVolume(v1, CN) });
  return p;
}
function sunMips(map) {
  return mipsU8(map).map((s) => {
    const n = Math.sqrt(s.length), sh = Math.log2(n), o = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0, Y = (y & -4) << sh | (y & 3) << 2, r = y * n; x < n; x++) o[Y | (x & -4) << 2 | x & 3] = s[r + x];
    return o;
  });
}
function reliefParts(d2) {
  return d2.map((p, i) => {
    const a = new Uint8Array(349536);
    let o = 0;
    for (const m2 of mipsU8(p, DN, 6)) {
      a.set(m2, o);
      o += m2.length;
    }
    return { at: MAP.det[i], a };
  });
}
var lightParts = (L2, occ) => [{ at: MAP.lgt[0], a: L2 }, { at: MAP.lgt[1], a: halfVolume(L2, LN) }, { at: MAP.occ, a: occ }];

// ../../../home/user/sandbox/src/game/atmosphere.ts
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
        const mu = -0.25 + 1.25 * b2 / (TM - 1), B = r0 * mu, C2 = r0 * r0 - (RE + TOP) ** 2;
        const len = -B + Math.sqrt(Math.max(0, B * B - C2));
        let r = 0, m2 = 0, o2 = 0;
        for (let i = 0; i < 40; i++) {
          const q = (i + 0.5) / 40, t2 = len * q * q, dt = len * 2 * q / 40;
          const y = Math.max(0, Math.sqrt(r0 * r0 + t2 * t2 + 2 * r0 * mu * t2) - RE);
          r += Math.exp(-y / HR) * dt;
          m2 += Math.exp(-y / HM) * dt;
          o2 += Math.max(0, 1 - Math.abs(y - 25e3) / 15e3) * dt;
        }
        const k = (a * TM + b2) * 3;
        this.od[k] = r;
        this.od[k + 1] = m2;
        this.od[k + 2] = o2;
      }
    }
    const o = new Float64Array(6), nd = 26;
    for (let a = 0; a < MH; a++) for (let b2 = 0; b2 < MS; b2++) {
      const h = 20 + 22e3 * (a / (MH - 1)) ** 2, mu = -0.3 + 1.3 * b2 / (MS - 1);
      const L2 = [0, 0, 0], F2 = [0, 0, 0];
      for (let k = 0; k < nd; k++) {
        const y = 1 - 2 * (k + 0.5) / nd, r = Math.sqrt(1 - y * y), ph = k * 2.399963;
        this.iso(h, r * Math.cos(ph), y, mu, o);
        for (let q = 0; q < 3; q++) {
          L2[q] += o[q] / nd;
          F2[q] += o[q + 3] / nd;
        }
      }
      for (let q = 0; q < 3; q++) this.ms[(a * MS + b2) * 3 + q] = L2[q] / (1 - Math.min(0.92, F2[q]));
    }
  }
  iso(h0, vx, vy, mu, out) {
    out.fill(0);
    const r0 = RE + h0, B = r0 * vy, disc = B * B - (r0 * r0 - RE * RE);
    const hit = vy < 0 && disc > 0;
    const len = hit ? -B - Math.sqrt(disc) : -B + Math.sqrt(B * B - (r0 * r0 - (RE + TOP) ** 2));
    const sx = Math.sqrt(Math.max(0, 1 - mu * mu));
    const T = [1, 1, 1], t3 = this.t3;
    for (let i = 0; i < 12; i++) {
      const q = (i + 0.5) / 12, t2 = len * q * q, dt = len * 2 * q / 12;
      const x = vx * t2, y = r0 + vy * t2, r = Math.sqrt(x * x + y * y), h = Math.max(0, r - RE);
      const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM);
      this.sunT(h, (x * sx + y * mu) / r, 1, t3);
      for (let k = 0; k < 3; k++) {
        const s = BR[k] * eR + BMS * eM, a = Math.exp(-(BR[k] * eR + BME * eM) * dt), d2 = T[k] * s * (1 - a) / (BR[k] * eR + BME * eM + 1e-12);
        out[k] += d2 * t3[k] / (4 * Math.PI);
        out[k + 3] += d2;
        T[k] *= a;
      }
    }
    if (hit) {
      this.sunT(0, mu, 1, t3);
      for (let k = 0; k < 3; k++) out[k] += T[k] * 0.14 * Math.max(0, mu) * t3[k] / Math.PI;
    }
  }
  /** Transmittance from altitude h towards a source with cosine zenith mu. */
  sunT(h, mu, mie, out) {
    const a = Math.sqrt(clamp(h / TOP, 0, 1)) * (TH - 1), b2 = clamp((mu + 0.25) / 1.25, 0, 1) * (TM - 1);
    const ia = Math.min(TH - 2, a | 0), ib = Math.min(TM - 2, b2 | 0), fa = a - ia, fb = b2 - ib, od = this.od;
    const i = (ia * TM + ib) * 3, j = i + TM * 3;
    const w0 = (1 - fa) * (1 - fb), w1 = (1 - fa) * fb, w2 = fa * (1 - fb), w3 = fa * fb;
    const r = od[i] * w0 + od[i + 3] * w1 + od[j] * w2 + od[j + 3] * w3;
    const m2 = (od[i + 1] * w0 + od[i + 4] * w1 + od[j + 1] * w2 + od[j + 4] * w3) * BME * mie;
    const o = od[i + 2] * w0 + od[i + 5] * w1 + od[j + 2] * w2 + od[j + 5] * w3;
    const hz = -Math.sqrt(Math.max(0, 1 - (RE / (RE + h)) ** 2));
    const vis = smooth(-0.016, 6e-3, mu - hz);
    out[0] = Math.exp(-(BR[0] * r + m2 + BO[0] * o)) * vis;
    out[1] = Math.exp(-(BR[1] * r + m2 + BO[1] * o)) * vis;
    out[2] = Math.exp(-(BR[2] * r + m2 + BO[2] * o)) * vis;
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
          const q = (i + 0.5) / S2, t2 = len * q * q, dt = len * 2 * q / S2;
          const x = vx * t2, y = r0 + cy * t2, z2 = (cx * cx - vx * vx) * t2 * t2, r = Math.sqrt(x * x + y * y + z2), h = r > RE ? r - RE : 0;
          const eR = Math.exp(-h / HR), eM = Math.exp(-h / HM) * mie, oz = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3);
          const mu = (x * sx + y * sy) / r;
          this.sunT(h, mu, mie, t3);
          const fa = Math.min(MH - 1.001, Math.sqrt(Math.max(0, h - 20) / 22e3) * (MH - 1)), fb = clamp((mu + 0.3) / 1.3 * (MS - 1), 0, MS - 1.001);
          const ia = fa | 0, ib = fb | 0, u = fa - ia, v = fb - ib, k = (ia * MS + ib) * 3, k2 = k + MS * 3;
          const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * (1 - v), w3 = u * v;
          const sm = BMS * eM, em = BME * eM;
          for (let ch = 0; ch < 3; ch++) {
            const m2 = ms[k + ch] * w0 + ms[k + 3 + ch] * w1 + ms[k2 + ch] * w2 + ms[k2 + 3 + ch] * w3;
            const sr = BR[ch] * eR, ex = sr + em + BO[ch] * oz, A = Math.exp(-ex * dt);
            const src = ((sr * pR + sm * pM) * t3[ch] + (sr + sm) * m2) * ((1 - A) / (ex + 1e-12));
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
function skyAmbient(lut, out) {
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
  out[0] = r / w;
  out[1] = g / w;
  out[2] = b2 / w;
}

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
var MOON_TINT = [0.66, 0.82, 1.05];
function solveSky(atm, tod, alt, mie) {
  const s = sunState(tod), lut = new Float32Array(SE * SA * 3);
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
  const sun2 = [0, 0, 0], cloudSun = [0, 0, 0], amb2 = [0, 0, 0], e = Math.sin(s.useMoon ? s.moonEl : s.el);
  atm.sunT(50, e, mie, sun2);
  atm.sunT(3200, e, mie * 0.6, cloudSun);
  if (s.useMoon) for (let k2 = 0; k2 < 3; k2++) {
    sun2[k2] *= s.moonI * MOON_TINT[k2];
    cloudSun[k2] *= s.moonI * MOON_TINT[k2];
  }
  skyAmbient(lut, amb2);
  return { tod, alt, mie, lut, sun: sun2, cloudSun, amb: amb2 };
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
  tick(dt, tod0, weather0, seed2) {
    this.clock += dt;
    if (this.todAuto) this.tod = (tod0 + this.clock / DAY_SECONDS * 24) % 24;
    if (this.weatherAuto) {
      const k = Math.floor(this.clock / WEATHER_SECONDS);
      const seq = [1, 0, 3, 1, 2, 4, 0, 5];
      this.weather = k === 0 ? weather0 : seq[(k + seed2 % 8) % 8];
    }
    const t2 = WEATHERS[this.weather], a = ease(0.42, dt), w = this.w;
    w.cover += (t2.cover - w.cover) * a;
    w.dens += (t2.dens - w.dens) * a;
    w.base += (t2.base - w.base) * a;
    w.top += (t2.top - w.top) * a;
    w.cirrus += (t2.cirrus - w.cirrus) * a;
    w.haze += (t2.haze - w.haze) * a;
    w.mist += (t2.mist - w.mist) * a;
    w.rain += (t2.rain - w.rain) * a;
    w.snow += (t2.snow - w.snow) * a;
    w.storm += (t2.storm - w.storm) * a;
    w.turb += (t2.turb - w.turb) * a;
    w.wet += (t2.wet - w.wet) * a;
    w.wind += (t2.wind - w.wind) * a;
    this.windX = this.clock * 9 % (WORLD / 2);
    this.windZ = this.clock * 4 % (WORLD / 2);
    this.sun = sunState(this.tod);
  }
  /** Sample climate at a position into biome[], temp and humidity. */
  locate(climate, x, z) {
    const u = wrapW(x) / WORLD * CL, v = wrapW(z) / WORLD * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m2 = CL - 1;
    const a = ((j & m2) * CL + (i & m2)) * CLW, b2 = ((j & m2) * CL + (i + 1 & m2)) * CLW, c = ((j + 1 & m2) * CL + (i & m2)) * CLW, d2 = ((j + 1 & m2) * CL + (i + 1 & m2)) * CLW;
    let s = 0;
    for (let k = 0; k < NB; k++) {
      const w = (climate[a + k] * (1 - fu) + climate[b2 + k] * fu) * (1 - fv) + (climate[c + k] * (1 - fu) + climate[d2 + k] * fu) * fv;
      this.biome[k] = w;
      s += w;
    }
    for (let k = 0; k < NB; k++) this.biome[k] /= s || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + NB] * (1 - fu) + climate[b2 + NB] * fu) * (1 - fv) + (climate[c + NB] * (1 - fu) + climate[d2 + NB] * fu) * fv) / 255;
  }
  /** Mie multiplier requested for the sky table. */
  mie() {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }
  fill(p, dt, camY, fwd) {
    const s = this.sky, w = this.w, sun2 = this.sun;
    if (!s) return;
    const lum = (c) => c[0] * 0.25 + c[1] * 0.65 + c[2] * 0.1;
    const over = smooth(0.62, 0.86, w.cover), under = 1 - smooth(w.base + 200, w.top, camY), oc = over * under;
    const dir = sun2.dir, look = Math.max(0, fwd[0] * dir[0] + fwd[1] * dir[1] + fwd[2] * dir[2]);
    const key = 0.2 * (lum(s.sun) * Math.max(0.16, dir[1]) + lum(s.amb));
    const target = clamp(0.37 / Math.pow(key + 4e-4, 0.56) * (1 - 0.26 * Math.pow(look, 6) * (sun2.useMoon ? 0 : 1) * (1 - oc)) * (1 + 0.75 * smooth(-0.55, -0.95, fwd[1]) * smooth(0.75, 0.15, dir[1])), 0.3, 15);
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
    const bm = this.biome, bounce = blend(bm, BF.BOUNCE), day = smooth(-2 * DEG, 14 * DEG, sun2.el) * (1 - oc);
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
    p[P.NI] = smooth(1.5 * DEG, -7 * DEG, sun2.el);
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
    p[P.SZ] = sun2.az;
    const moon = sun2.useMoon, dk = moon ? 5.5 : 70;
    for (let k = 0; k < 3; k++) {
      p[P.DV + k] = dir[k];
      p[P.DC + k] = s.sun[k] * ex * dk;
    }
    p[P.MN] = moon ? 1 : 0;
    p[P.SA] = (this.tod + this.clock * 2e-4) * 15 * DEG % (Math.PI * 2);
    p[P.OC] = oc;
    p[P.HH] = blend(bm, BF.SHIM) * smooth(12 * DEG, 40 * DEG, sun2.el) * (1 - over) * 1.1;
    p[P.EM] = p[P.NI] > 0.03 || this.biome[6] > 0.01 ? 1 : 0;
    const gl = blend(bm, BF.GLOW);
    p[P.SAT] = 1.2 - 0.1 * over;
    p[P.AU] = blend(bm, BF.AUR) * smooth(-5 * DEG, -11 * DEG, sun2.el) * Math.min(3, ex * 0.24) * 0.5;
    p[P.AUT] = this.clock;
    p[P.LVG] = gl * (0.03 + 0.22 * p[P.NI]) * smooth(9e3, 1500, camY);
    for (let k = 0; k < 3; k++) p[P.DP + k] = blend(bm, BF.SR + k);
  }
};

// bake.ts
var seed = 20260;
var S = setup(seed);
var t = performance.now();
var m = macroRows(S, 0, MACRO);
var C = carve(S, m.h, m.hard);
var f = fineRows(S, m.h, C, m.river, 0, N);
var cloud = makeCloudField(seed, 0, CF);
var det = makeDetail();
var waves = makeWaves();
var cir = makeCirrus();
var wisp = makeWisps();
var W = finish(S, f);
var env = new Env();
env.setWeather(0, true);
env.tod = 8.4;
env.todAuto = false;
env.tick(0, 8.4, 0, seed);
var d = env.sun.dir;
var half = mipsU16(W.height, void 0, 2)[1];
var parts = [...worldParts(W, cloud, waves, cir, wisp), ...reliefParts(lightDetail(det, d[0], d[1], d[2]))];
var sun = sunMips(bakeSun(W.height, half, W.ao, d[0], d[1], d[2]));
var thr = new Float32Array(CH);
var amb = new Float32Array(CH);
cloudProfile(env.w.cover, env.w.storm, thr, amb);
var L = bakeCloudLight(halfVolume(cloud, CF), thr, d[0], d[1], d[2], env.w.base, env.w.top, 0.0125 * env.w.dens);
parts.push(...lightParts(L.L, L.occ));
var pack = solveSky(new Atmosphere(), 8.4, 900, env.mie());
var cp = (a) => ({ at: a.at, a: new Uint8Array(a.a.buffer, a.a.byteOffset, a.a.byteLength).slice() });
writeFileSync("/tmp/qa/h/world.bin", serialize({ parts: parts.map(cp), sun, height: W.height, climate: W.climate, spawn: W.spawn, hMax: W.hMax, pack }));
console.log("baked", performance.now() - t | 0, "ms");
