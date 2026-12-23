// <define:import.meta.env>
var define_import_meta_env_default = {};

// ../../../home/user/sandbox/src/game/biomes.ts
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
  let s2 = 0;
  for (let k = 0, o = col; k < NB; k++, o += BF.SIZE) if (w[k] > 2e-3) s2 += w[k] * BLUT[o];
  return s2;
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
function noise1(x, s2) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n) => {
    let t = Math.imul((n | 0) + s2 * 7919, 668265261);
    t = Math.imul(t ^ t >>> 15, 2246822507);
    return ((t ^ t >>> 13) >>> 0) / 4294967296 * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) + (h(i + 1) - h(i)) * u;
}
function qrot(q, qi, x, y, z, out, oi = 0) {
  const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[oi] = x + qw * tx + qy * tz - qz * ty;
  out[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  out[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
function qinv(q, qi, x, y, z, out, oi = 0) {
  const qx = -q[qi], qy = -q[qi + 1], qz = -q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[oi] = x + qw * tx + qy * tz - qz * ty;
  out[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  out[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
function qstep(q, i, wx, wy, wz, dt) {
  const h = dt * 0.5;
  const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3];
  let nx = x + h * (w * wx + y * wz - z * wy);
  let ny = y + h * (w * wy + z * wx - x * wz);
  let nz = z + h * (w * wz + x * wy - y * wx);
  let nw = w + h * (-x * wx - y * wy - z * wz);
  const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  nx *= l;
  ny *= l;
  nz *= l;
  nw *= l;
  q[i] = nx;
  q[i + 1] = ny;
  q[i + 2] = nz;
  q[i + 3] = nw;
}
function qeuler(q, i, hdg, pitch, bank) {
  const a = -hdg * 0.5, b2 = pitch * 0.5, c = -bank * 0.5;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b2), cb = Math.cos(b2), sc = Math.sin(c), cc = Math.cos(c);
  q[i] = ca * sb * cc + sa * cb * sc;
  q[i + 1] = sa * cb * cc - ca * sb * sc;
  q[i + 2] = ca * cb * sc - sa * sb * cc;
  q[i + 3] = ca * cb * cc + sa * sb * sc;
}
function finite(x, d = 0) {
  return Number.isFinite(x) ? x : d;
}

// ../../../home/user/sandbox/src/game/fx.ts
var PS = 18;
var PT = { SMOKE: 0, GLOW: 1, SPARK: 2, FIRE: 3, SPRAY: 4, VAPOR: 5, STAR: 6 };
var MAXP = 2400;
var RS = 12;
var MAXR = 28;
var SS = 10;
var MAXS = 40;
var LS = 9;
var MAXL = 10;
var TL = 44;
var rnd = Math.random;
var Fx = class {
  constructor(jets) {
    this.jets = jets;
    this.trails = new Float32Array(jets * 2 * TL * 4);
    this.trailHead = new Uint8Array(jets * 2);
  }
  jets;
  p = new Float32Array(MAXP * PS);
  rings = new Float32Array(MAXR * RS);
  scars = new Float32Array(MAXS * SS);
  lights = new Float32Array(MAXL * LS);
  trails;
  trailHead;
  /** Particle budget 0.3..1, driven by the frame-time governor. */
  budget = 1;
  time = 0;
  head = 0;
  rh = 0;
  sh = 0;
  carry = 0;
  clear() {
    this.p.fill(0);
    this.rings.fill(0);
    this.scars.fill(0);
    this.lights.fill(0);
    this.trails.fill(0);
  }
  /** Scales a particle count by the budget, dithering the remainder over calls. */
  n(c) {
    const v = c * this.budget + this.carry, i = Math.floor(v);
    this.carry = v - i;
    return i;
  }
  add(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b2, a, drag = 0, buoy = 0) {
    const p = this.p, o = this.head * PS;
    this.head = (this.head + 1) % MAXP;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    p[o + 3] = vx;
    p[o + 4] = vy;
    p[o + 5] = vz;
    p[o + 6] = life;
    p[o + 7] = life;
    p[o + 8] = s0;
    p[o + 9] = s1;
    p[o + 10] = r;
    p[o + 11] = g;
    p[o + 12] = b2;
    p[o + 13] = a;
    p[o + 14] = type;
    p[o + 15] = rnd();
    p[o + 16] = drag;
    p[o + 17] = buoy;
  }
  ring(x, y, z, nx, ny, nz, r, vr, life, type, a) {
    const o = this.rh * RS, q = this.rings;
    this.rh = (this.rh + 1) % MAXR;
    q[o] = x;
    q[o + 1] = y;
    q[o + 2] = z;
    q[o + 3] = nx;
    q[o + 4] = ny;
    q[o + 5] = nz;
    q[o + 6] = r;
    q[o + 7] = vr;
    q[o + 8] = life;
    q[o + 9] = life;
    q[o + 10] = type;
    q[o + 11] = a;
  }
  /** type 0 crater, 1 trench */
  scar(x, y, z, dx, dz, len, wid, type) {
    const o = this.sh * SS, q = this.scars;
    this.sh = (this.sh + 1) % MAXS;
    q[o] = x;
    q[o + 1] = y;
    q[o + 2] = z;
    q[o + 3] = dx;
    q[o + 4] = dz;
    q[o + 5] = len;
    q[o + 6] = wid;
    q[o + 7] = this.time;
    q[o + 8] = type;
    q[o + 9] = 1;
  }
  light(x, y, z, r, g, b2, radius, life) {
    const q = this.lights;
    let k = 0, best = 1e9;
    for (let i = 0; i < MAXL; i++) {
      const v = q[i * LS + 7];
      if (v < best) {
        best = v;
        k = i;
      }
    }
    const o = k * LS;
    q[o] = x;
    q[o + 1] = y;
    q[o + 2] = z;
    q[o + 3] = r;
    q[o + 4] = g;
    q[o + 5] = b2;
    q[o + 6] = radius;
    q[o + 7] = life;
    q[o + 8] = life;
  }
  step(dt, wx, wz) {
    this.time += dt;
    const p = this.p;
    for (let i = 0, o = 0; i < MAXP; i++, o += PS) {
      if (p[o + 6] <= 0) continue;
      p[o + 6] -= dt;
      const d = p[o + 16];
      if (d > 0) {
        const k = 1 / (1 + d * dt), t = p[o + 14] === PT.SPARK ? 0 : 1 - k;
        p[o + 3] = p[o + 3] * k + wx * t;
        p[o + 4] *= k;
        p[o + 5] = p[o + 5] * k + wz * t;
      }
      p[o + 4] += p[o + 17] * dt;
      p[o] += p[o + 3] * dt;
      p[o + 1] += p[o + 4] * dt;
      p[o + 2] += p[o + 5] * dt;
    }
    for (let i = 0, o = 0; i < MAXR; i++, o += RS) if (this.rings[o + 8] > 0) {
      this.rings[o + 8] -= dt;
      this.rings[o + 6] += this.rings[o + 7] * dt;
      this.rings[o + 7] *= 1 - 0.9 * dt;
    }
    for (let i = 0, o = 0; i < MAXL; i++, o += LS) if (this.lights[o + 7] > 0) this.lights[o + 7] -= dt;
  }
  trail(id, x, y, z, s2) {
    const h = this.trailHead[id] = (this.trailHead[id] + 1) % TL, o = (id * TL + h) * 4;
    this.trails[o] = x;
    this.trails[o + 1] = y;
    this.trails[o + 2] = z;
    this.trails[o + 3] = s2;
  }
  // ── composed effects ───────────────────────────────────────────────────────
  sparks(x, y, z, vx, vy, vz, n, spread) {
    for (let i = this.n(n); i > 0; i--) this.add(PT.SPARK, x, y, z, vx + (rnd() - 0.5) * spread, vy + rnd() * spread * 0.6, vz + (rnd() - 0.5) * spread, 0.25 + rnd() * 0.7, 0.16, 0.05, 1, 0.72, 0.3, 1, 0.9, -9.8);
  }
  /** Fuel-air fireball. s = 1 for an aircraft, 0.45 for a warhead. */
  explosion(x, y, z, vx, vy, vz, s2) {
    this.add(PT.GLOW, x, y, z, vx * 0.3, vy * 0.3, vz * 0.3, 0.2, 46 * s2, 95 * s2, 1, 0.93, 0.8, 1);
    this.add(PT.GLOW, x, y, z, vx * 0.3, vy * 0.3 + 4, vz * 0.3, 0.9, 60 * s2, 40 * s2, 1, 0.45, 0.14, 0.7);
    for (let i = this.n(17 * (0.5 + s2 * 0.5)); i > 0; i--) {
      const a = rnd() * 6.283, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), v = (9 + rnd() * 26) * s2;
      this.add(PT.FIRE, x, y, z, vx * 0.35 + Math.cos(a) * q * v, vy * 0.35 + u * v + 4, vz * 0.35 + Math.sin(a) * q * v, 0.65 + rnd() * 0.75, (5 + rnd() * 4) * s2, (13 + rnd() * 10) * s2, 1, 1, 1, 1, 1.6, 5);
    }
    for (let i = this.n(13 * (0.4 + s2 * 0.6)); i > 0; i--) {
      const a = rnd() * 6.283, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), v = (6 + rnd() * 17) * s2, c = 0.035 + rnd() * 0.035;
      this.add(PT.SMOKE, x, y, z, vx * 0.25 + Math.cos(a) * q * v, vy * 0.25 + u * v + 5, vz * 0.25 + Math.sin(a) * q * v, 3.5 + rnd() * 3.5, 9 * s2, (26 + rnd() * 20) * s2, c, c * 0.95, c * 0.9, 0.82, 1.1, 2.4);
    }
    this.sparks(x, y, z, vx * 0.5, vy * 0.5, vz * 0.5, 24 * s2, 190 * s2);
    this.ring(x, y, z, 0, 0, 0, 6 * s2, 340 * s2, 0.42, 0, 0.55);
    this.light(x, y, z, 26 * s2, 12 * s2, 4 * s2, 170 * s2, 0.9);
  }
  groundBlast(x, y, z, c, s2) {
    for (let i = this.n(22 * s2); i > 0; i--) {
      const a = rnd() * 6.283, v = 14 + rnd() * 40, k = 0.75 + rnd() * 0.35;
      this.add(PT.SMOKE, x + Math.cos(a) * 5, y + 2, z + Math.sin(a) * 5, Math.cos(a) * v, 7 + rnd() * 26, Math.sin(a) * v, 2.6 + rnd() * 2.6, 7, 24 + rnd() * 20, c[0] * k, c[1] * k, c[2] * k, 0.72, 1.5, -3);
    }
    this.ring(x, y + 1.5, z, 0, 1, 0, 8, 130, 0.75, 2, 0.5);
    this.scar(x, y, z, 1, 0, 26 * s2, 26 * s2, 0);
  }
  /** Aerated water column with expanding foam rings. */
  waterColumn(x, z, s2, dx = 0, dz = 0) {
    for (let i = this.n(46 * s2); i > 0; i--) {
      const a = rnd() * 6.283, h = rnd(), v = (16 + 44 * h) * Math.sqrt(s2), w = (1 - h * 0.75) * 11;
      this.add(PT.SPRAY, x + Math.cos(a) * 2.5, 1, z + Math.sin(a) * 2.5, Math.cos(a) * w + dx, v, Math.sin(a) * w + dz, 2.6 + h * 2.4, 3.2 * s2, (9 + 11 * rnd()) * s2, 0.9, 0.94, 0.98, 0.85, 0.32, -9.8);
    }
    for (let i = this.n(18 * s2); i > 0; i--) {
      const a = i / 18 * 6.283 + rnd() * 0.3, v = 24 + rnd() * 26;
      this.add(PT.SPRAY, x, 1, z, Math.cos(a) * v + dx, 5 + rnd() * 12, Math.sin(a) * v + dz, 1.4 + rnd() * 1.6, 3.5 * s2, 13 * s2, 0.88, 0.93, 0.98, 0.7, 1.2, -9.8);
    }
    this.ring(x, 0.4, z, 0, 1, 0, 5 * s2, 34, 5.5, 1, 0.9);
    this.ring(x, 0.4, z, 0, 1, 0, 2 * s2, 20, 7, 1, 0.75);
  }
  /** Small strafing geyser or dust puff. */
  impact(x, y, z, water, c) {
    if (water) for (let i = this.n(4); i > 0; i--) this.add(PT.SPRAY, x, 0.5, z, (rnd() - 0.5) * 4, 9 + rnd() * 13, (rnd() - 0.5) * 4, 0.9 + rnd() * 0.6, 0.6, 2.6, 0.92, 0.96, 1, 0.85, 0.4, -9.8);
    else {
      for (let i = this.n(3); i > 0; i--) this.add(PT.SMOKE, x, y + 0.5, z, (rnd() - 0.5) * 8, 4 + rnd() * 9, (rnd() - 0.5) * 8, 0.9 + rnd() * 0.9, 0.9, 5, c[0], c[1], c[2], 0.65, 1.6, -2);
      this.sparks(x, y + 0.4, z, 0, 10, 0, 1.5, 26);
    }
  }
  dust(x, y, z, vx, vz, c, k, water) {
    const a = rnd() * 6.283, v = 5 + rnd() * 9;
    if (water) this.add(PT.SPRAY, x, 0.6, z, vx * 0.12 + Math.cos(a) * v, 5 + rnd() * 9 * k, vz * 0.12 + Math.sin(a) * v, 0.9 + rnd() * 0.8, 1.6, 8 + 6 * k, 0.9, 0.95, 1, 0.5 * k, 1.1, -9.8);
    else this.add(PT.SMOKE, x, y + 1, z, vx * 0.1 + Math.cos(a) * v, 3 + rnd() * 6 * k, vz * 0.1 + Math.sin(a) * v, 1.6 + rnd() * 1.8, 2.6, 13 + 9 * k, c[0], c[1], c[2], 0.42 * k, 1.4, -0.6);
  }
  /** Damage smoke from a burning airframe. fire 0..1 */
  burn(x, y, z, vx, vy, vz, fire, s2 = 1) {
    const c = 0.03 + rnd() * 0.03, j = () => (rnd() - 0.5) * 6;
    if (this.n(1)) this.add(PT.SMOKE, x, y, z, vx * 0.12 + j(), vy * 0.12 + j(), vz * 0.12 + j(), 2.4 + rnd() * 2, 1.7 * s2, (8 + rnd() * 6) * s2, c, c, c, 0.62, 1.8, 1.6);
    if (fire > rnd()) this.add(PT.FIRE, x, y, z, vx * 0.55 + j(), vy * 0.55 + j(), vz * 0.55 + j(), 0.3 + rnd() * 0.28, 1.7 * s2, 3.7 * s2, 1, 1, 1, 0.95, 1.4, 2);
  }
};

// ../../../home/user/sandbox/src/game/hangar.ts
var PF = { MASS: 0, AB: 1, DRY: 2, CD0: 3, WAVE: 4, IND: 5, CLA: 6, AMAX: 7, GMAX: 8, PITCH: 9, ROLL: 10, LAPSE: 11, HULL: 12, IR: 13, SIG: 14, RAILS: 15, AMMO: 16, HEAT: 17, COOL: 18, FLR: 19, FLRT: 20, SWEEP: 21, SIZE: 22 };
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
var LIVERIES = [
  { name: "TACTICAL GHOST GREY", short: "GHOST GREY", mode: "splinter", c: ["#7d868d", "#5f6870", "#929ba1", "#4e575f"], belly: "#99a2a7", nose: "#525a61", rough: 0.42, f0: 0.06, panel: 0.8, gloss: 0.5 },
  { name: "STEALTH OBSIDIAN", short: "OBSIDIAN", mode: "plain", c: ["#33363b", "#2a2d31", "#3f434a", "#1f2125"], belly: "#2d3035", nose: "#202226", rough: 0.36, f0: 0.13, panel: 0.65, gloss: 0.62 },
  { name: "ARCTIC SPLINTER", short: "ARCTIC", mode: "splinter", c: ["#eef3f6", "#a9cbe2", "#d5e4ee", "#53626f"], belly: "#dfe9ef", nose: "#3f4850", rough: 0.38, f0: 0.06, panel: 0.7, gloss: 0.55 },
  { name: "DESERT OCHRE", short: "DESERT", mode: "soft", c: ["#c9a46d", "#a5603b", "#dcc196", "#4a3f36"], belly: "#cdbb9b", nose: "#4c4137", rough: 0.52, f0: 0.05, panel: 0.9, gloss: 0.34 },
  { name: "NAVAL FLANKER BLUE", short: "FLANKER", mode: "flanker", c: ["#5b94bd", "#2f638f", "#8fb9d4", "#3f5364"], belly: "#a5c4d8", nose: "#3b4853", rough: 0.36, f0: 0.06, panel: 0.75, gloss: 0.6 },
  { name: "CRIMSON AGGRESSOR", short: "CRIMSON", mode: "ace", c: ["#34373c", "#8e1420", "#26282c", "#c22334"], belly: "#3d4046", nose: "#17181a", rough: 0.32, f0: 0.08, panel: 0.7, gloss: 0.7 },
  { name: "FOREST TACTICAL", short: "FOREST", mode: "soft", c: ["#6a6b41", "#2c4a33", "#83805a", "#26292a"], belly: "#7d8574", nose: "#2b2d2c", rough: 0.55, f0: 0.05, panel: 0.9, gloss: 0.3 },
  { name: "CARBON TITANIUM", short: "CARBON", mode: "weave", c: ["#26282b", "#8b8f93", "#1b1c1f", "#b3aca0"], belly: "#2b2d30", nose: "#141516", rough: 0.26, f0: 0.17, panel: 0.6, gloss: 0.8 }
];
var TRIMS = [
  { name: "Electric Cyan", hex: "#22d3ee" },
  { name: "Crimson Red", hex: "#f0343f" },
  { name: "Tactical Amber", hex: "#ffae1f" },
  { name: "Emerald Green", hex: "#1fd28a" },
  { name: "Cobalt Blue", hex: "#3f7bff" },
  { name: "Ultraviolet", hex: "#a55cff" },
  { name: "Arctic White", hex: "#f2f7fb" },
  { name: "Coral Orange", hex: "#ff7650" }
];
var CANOPIES = [
  { name: "Gold RAM", hex: "#e2ae48", tint: [1.3, 0.93, 0.4], mirror: 0.95, clear: 0.16, shift: 0 },
  { name: "Smoked Obsidian", hex: "#363d47", tint: [0.5, 0.54, 0.62], mirror: 0.7, clear: 0.2, shift: 0 },
  { name: "Stealth Cyan Iridescent", hex: "#36d2dd", tint: [0.42, 1.08, 1.18], mirror: 0.92, clear: 0.2, shift: 1 },
  { name: "Night-Ops Amber", hex: "#e07a26", tint: [1.22, 0.62, 0.2], mirror: 0.6, clear: 0.42, shift: 0 },
  { name: "Clear Crystal Tactical", hex: "#d9eef8", tint: [0.95, 1, 1.04], mirror: 0.4, clear: 0.95, shift: 0 }
];
var BURNERS = [
  { name: "Mach Blue-Violet", hex: "#8f7bff", glow: [0.62, 0.5, 1.15], body: [0.42, 0.4, 1], rim: [0.62, 0.28, 0.9], core: [0.86, 0.9, 1], halo: [150, 132, 255] },
  { name: "Incandescent Amber-Gold", hex: "#ffb03a", glow: [1.15, 0.5, 0.14], body: [1, 0.58, 0.16], rim: [1, 0.3, 0.08], core: [1, 0.93, 0.7], halo: [255, 166, 78] },
  { name: "High-Energy Cyan Plasma", hex: "#33e6ff", glow: [0.2, 0.95, 1.15], body: [0.12, 0.8, 1], rim: [0.1, 0.42, 1], core: [0.82, 1, 1], halo: [84, 226, 255] },
  { name: "White-Hot Supercruise", hex: "#fff3de", glow: [1.12, 0.98, 0.84], body: [1, 0.9, 0.78], rim: [1, 0.55, 0.34], core: [1, 1, 1], halo: [255, 232, 204] }
];
var SPECS = [
  { name: "BALANCED PATROL", short: "BALANCED", note: "Stock balance", m: {}, a: {} },
  { name: "INTERCEPTOR TUNE", short: "INTERCEPTOR", note: "+10% burner and top Mach, -10% hull", m: { AB: 1.1, CD0: 0.9, WAVE: 0.9, HULL: 0.9 }, a: {} },
  { name: "DOGFIGHTER TUNE", short: "DOGFIGHTER", note: "+12% pitch and roll, faster flares, -6% speed", m: { PITCH: 1.12, ROLL: 1.12, FLRT: 0.55, CD0: 1.13, WAVE: 1.13 }, a: {} },
  { name: "HEAVY ORDNANCE", short: "HEAVY", note: "+2 rails, longer gun bursts, +8% mass", m: { MASS: 1.08, HEAT: 1.6, AMMO: 1.5 }, a: { RAILS: 2 } },
  { name: "STEALTH OPS", short: "STEALTH", note: "-30% heat signature, -1 rail", m: { IR: 0.7, SIG: 0.7 }, a: { RAILS: -1 } }
];
var DEFAULT_KIT = { jet: 0, livery: 0, trim: 0, canopy: 0, burner: 0, spec: 0, tail: 7 };
var idx = (v, n, d) => {
  const k = Math.round(Number(v));
  return Number.isFinite(k) && k >= 0 && k < n ? k : d;
};
function cleanKit(k, d = DEFAULT_KIT) {
  const q = k ?? {};
  return { jet: idx(q.jet, JETS.length, d.jet), livery: idx(q.livery, LIVERIES.length, d.livery), trim: idx(q.trim, TRIMS.length, d.trim), canopy: idx(q.canopy, CANOPIES.length, d.canopy), burner: idx(q.burner, BURNERS.length, d.burner), spec: idx(q.spec, SPECS.length, d.spec), tail: idx(q.tail, 100, d.tail) };
}
function tune(k) {
  const p = Float32Array.from(JETS[k.jet].perf), s2 = SPECS[k.spec];
  for (const c of Object.keys(s2.m)) p[PF[c]] *= s2.m[c];
  for (const c of Object.keys(s2.a)) p[PF[c]] += s2.a[c];
  p[PF.RAILS] = clamp(p[PF.RAILS], 1, 8);
  p[PF.AMMO] = Math.round(p[PF.AMMO] / 10) * 10;
  return p;
}
var fullRails = (p, o = 0) => (1 << Math.round(p[o + PF.RAILS])) - 1;
var REF = { S: 62, CLA: 3.6, CD0: 0.0182, WAVE: 0.0235, IND: 0.185, G: 9.80665 };
var sweepAt = (mach) => {
  const t = clamp((mach - 0.55) / 0.43, 0, 1);
  return t * t * (3 - 2 * t);
};
var SWEEP_MAX = 0.8;
function sweepK(s2, o = [0, 0, 0, 0, 0]) {
  o[0] = 1 - 0.12 * s2;
  o[1] = 1 - 0.3 * s2;
  o[2] = 1 + 0.45 * s2;
  o[3] = 1.06 - 0.24 * s2;
  o[4] = 1.05 - 0.2 * s2;
  return o;
}
function topMach(p) {
  const rho = 0.3639, a = 295.07, W = p[PF.MASS] * REF.G, lapse = Math.pow(rho / 1.225, p[PF.LAPSE]), sw = p[PF.SWEEP] > 0 ? sweepK(1) : [1, 1, 1, 1, 1];
  let m = 1.1;
  for (; m < 3.6; m += 0.01) {
    const q = 0.5 * rho * (a * m) ** 2 * REF.S, cl = W / q, cd = REF.CD0 * p[PF.CD0] * sw[0] + REF.IND * p[PF.IND] * sw[2] * cl * cl + REF.WAVE * p[PF.WAVE] * sw[1] / (1 + (m - 1.06) * 1.5);
    if (lapse * p[PF.AB] * (1 + 0.2 * Math.min(2, m * m)) < q * cd) break;
  }
  return m;
}
function turnRate(p) {
  const n = p[PF.GMAX], cl = REF.CLA * p[PF.CLA] * (p[PF.SWEEP] > 0 ? sweepK(0)[3] : 1) * (p[PF.AMAX] + 0.05), v = Math.sqrt(2 * n * p[PF.MASS] * REF.G / (1.225 * REF.S * cl));
  return REF.G * Math.sqrt(n * n - 1) / v * 57.2958;
}
function gauges(k) {
  const p = tune(k), m = topMach(p), w = turnRate(p), agility = clamp((w - 22) / 18, 0, 1) * 0.55 + clamp((p[PF.PITCH] - 0.7) / 0.75, 0, 1) * 0.2 + clamp((p[PF.ROLL] - 0.6) / 1, 0, 1) * 0.25, ord = clamp(p[PF.RAILS] / 8, 0, 1) * 0.72 + clamp((p[PF.AMMO] - 400) / 800, 0, 1) * 0.28;
  return [
    { label: "TOP SPEED", value: `MACH ${m.toFixed(2)}`, k: clamp((m - 1.4) / 1.7, 0.05, 1) },
    { label: "AGILITY", value: `${w.toFixed(0)}\xB0/S`, k: clamp(agility, 0.05, 1) },
    { label: "ARMOR", value: `${Math.round(p[PF.HULL] * 100)}%`, k: clamp((p[PF.HULL] - 0.55) / 0.85, 0.05, 1) },
    { label: "STEALTH", value: `IR ${Math.round(p[PF.IR] * 100)}%`, k: clamp(1.18 - p[PF.IR] * 0.82, 0.05, 1) },
    { label: "ORDNANCE", value: `${p[PF.RAILS]} AAM \xB7 ${p[PF.AMMO]}`, k: clamp(ord, 0.05, 1) }
  ];
}
var kit = (jet, livery, trim, canopy, burner, spec, tail) => ({ jet, livery, trim, canopy, burner, spec, tail });
var BOT_KITS = [kit(1, 3, 2, 3, 1, 0, 31), kit(0, 5, 1, 0, 1, 2, 1), kit(4, 2, 3, 2, 2, 0, 53), kit(1, 4, 5, 0, 0, 2, 74), kit(2, 0, 7, 1, 1, 1, 22), kit(3, 1, 1, 2, 0, 4, 13), kit(5, 6, 6, 3, 3, 3, 45), kit(4, 7, 4, 4, 2, 0, 90)];
var wingKit = (k) => ({ ...k, tail: (k.tail + 1) % 100, spec: 0 });

// ../../../home/user/sandbox/src/game/jetMesh.ts
var PART = { BODY: 0, STAB_L: 1, STAB_R: 2, FLAP_L: 3, FLAP_R: 4, RUD_L: 5, RUD_R: 6, NOZZLE: 7, WING_L: 8, WING_R: 9, FIN_L: 10, FIN_R: 11, CANOPY: 12, MSL: 13 };
var GEO = [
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
var PX = 36.571 / 1024;
var atlasX = (type, x) => type === 2 && x > 2.5 ? 2.5 + (x - 2.5) * 0.7 : x;
var PIVOT_X = 2.75;
var PIVOT_Z = 0.95;
var onFoil = (w, s2, c) => {
  const le = w.r[1] + (w.t[1] - w.r[1]) * s2, te = w.r[2] + (w.t[2] - w.r[2]) * s2;
  return [w.r[0] + (w.t[0] - w.r[0]) * s2, w.r[3] + (w.t[3] - w.r[3]) * s2, le + (te - le) * c];
};
var onFin = (f, s2, c) => {
  const le = f.r[0] + (f.t[0] - f.r[0]) * s2, te = f.r[1] + (f.t[1] - f.r[1]) * s2;
  return [f.x + f.h * s2 * Math.sin(f.cant), f.y + f.h * s2 * Math.cos(f.cant), le + (te - le) * c];
};
var HINGE = GEO.map((g, type) => {
  const h = {}, w = g.wing, f = w.f, a = onFoil(w, f[0], w.c), b2 = onFoil(w, f[1], w.c), d = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], s2 = onFoil(g.stab, 0, 0.5), t = onFoil(g.stab, 1, 0.5);
  h[PART.FLAP_R] = [...a, ...d];
  h[PART.FLAP_L] = [-a[0], a[1], a[2], d[0], -d[1], -d[2]];
  h[PART.STAB_R] = [...s2, t[0] - s2[0], t[1] - s2[1], 0];
  h[PART.STAB_L] = [-s2[0], s2[1], s2[2], t[0] - s2[0], s2[1] - t[1], 0];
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

// ../../../home/user/sandbox/src/game/ai.ts
var MODE = { PATROL: 0, ENGAGE: 1, EVADE: 2, EXTEND: 3, VERTICAL: 4, SPLIT: 5, SCISSORS: 6, MASK: 7 };
var A = { MODE: 0, T: 1, PH: 2, CD: 3, NX: 4, NY: 5, WX: 6, WZ: 7, BURST: 8, VAR: 9, TGT: 10, FL: 11 };
var d3 = new Float64Array(3);
var b3 = new Float64Array(3);
var isAce = (i) => i === 2 || i === 4 || i === 6;
function botThink(s2, i, dt) {
  const a = s2.ai, o = i * 12, p = s2.pos, v = s2.vel, sk = s2.skill[i], wing = s2.kind[i] === KIND.WING;
  a[o + A.T] -= dt;
  a[o + A.CD] -= dt;
  a[o + A.BURST] -= dt;
  a[o + A.FL] -= dt;
  let best = -1, bd = wing ? 5200 : 9e3;
  for (let j = 0; j < MJ; j++) {
    if (s2.st[j] !== ST.FLY || !s2.hostile(i, j) || s2.paused[j] && s2.hurtT[j] > 3 || j === 0 && s2.orbit && s2.calm > 3) continue;
    const dx2 = wrapD(p[j * 3] - p[i * 3]), dy2 = p[j * 3 + 1] - p[i * 3 + 1], dz2 = wrapD(p[j * 3 + 2] - p[i * 3 + 2]);
    const d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2 + dz2 * dz2) * (j === a[o + A.TGT] ? 0.75 : 1);
    if (d2 < bd) {
      bd = d2;
      best = j;
    }
  }
  a[o + A.TGT] = best;
  a[o + A.NX] += ((Math.random() - 0.5) * 2 - a[o + A.NX]) * 0.3;
  a[o + A.NY] += ((Math.random() - 0.5) * 2 - a[o + A.NY]) * 0.3;
  let threat = -1, td = 1e9;
  for (let m = 0; m < NM; m++) {
    const q = m * MS;
    if (s2.mis[q + MF.LIVE] === 0 || s2.mis[q + MF.TGT] !== i || s2.mis[q + MF.LOST] === 1 || s2.mis[q + MF.FL] >= 0) continue;
    const dx2 = wrapD(s2.mis[q] - p[i * 3]), dy2 = s2.mis[q + 1] - p[i * 3 + 1], dz2 = wrapD(s2.mis[q + 2] - p[i * 3 + 2]), d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2 + dz2 * dz2);
    if (d2 < td) {
      td = d2;
      threat = m;
    }
  }
  if (threat >= 0) {
    if (a[o] !== MODE.EVADE) {
      a[o] = MODE.EVADE;
      a[o + A.PH] = Math.random() < 0.5 ? -1 : 1;
      a[o + A.T] = 3;
    }
    if (td < 1900 && a[o + A.FL] <= 0 && Math.random() < 0.25 + sk * 0.5) {
      s2.dropFlares(i);
      a[o + A.FL] = 1.4;
    }
    if (td < 330 && Math.random() < 0.12 + sk * 0.4) s2.barrelRoll(i, a[o + A.PH]);
    return;
  }
  if (a[o] === MODE.EVADE && a[o + A.T] > 0) return;
  if (a[o] > MODE.ENGAGE && a[o + A.T] > 0) return;
  if (best < 0) {
    a[o] = MODE.PATROL;
    return;
  }
  const dx = wrapD(p[best * 3] - p[i * 3]), dy = p[best * 3 + 1] - p[i * 3 + 1], dz = wrapD(p[best * 3 + 2] - p[i * 3 + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  a[o] = MODE.ENGAGE;
  for (let j = 0; j < MJ; j++) {
    if (s2.st[j] !== ST.FLY || !s2.hostile(i, j)) continue;
    const ex = wrapD(p[i * 3] - p[j * 3]), ey = p[i * 3 + 1] - p[j * 3 + 1], ez = wrapD(p[i * 3 + 2] - p[j * 3 + 2]), e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (e > 1300) continue;
    qinv(s2.q, i * 4, -ex, -ey, -ez, b3);
    if (b3[2] / e < 0.55) continue;
    qinv(s2.q, j * 4, ex, ey, ez, b3);
    if (-b3[2] / e < 0.93) continue;
    const agl = s2.agl[i], fast = s2.ias[i] > 190, r = Math.random();
    if (isAce(i)) a[o] = agl > 1700 && r < 0.34 ? MODE.SPLIT : fast && r < 0.6 ? MODE.VERTICAL : r < 0.8 ? MODE.SCISSORS : MODE.MASK;
    else a[o] = r < 0.45 ? MODE.EXTEND : r < 0.75 ? MODE.SCISSORS : MODE.MASK;
    a[o + A.T] = a[o] === MODE.SCISSORS ? 5 : a[o] === MODE.EXTEND ? 5 : 3.4;
    a[o + A.PH] = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < sk * 0.35) s2.barrelRoll(i, a[o + A.PH]);
    return;
  }
  if (s2.ias[i] < (s2.pf[i * PF.SIZE + PF.AMAX] > 0.5 ? 118 : 135) && s2.agl[i] > 350) {
    a[o] = MODE.EXTEND;
    a[o + A.T] = isAce(i) ? 2.2 : 4;
    return;
  }
  if (!isAce(i) && !wing && d < 260) {
    a[o] = MODE.EXTEND;
    a[o + A.T] = 4.5;
    return;
  }
  if (s2.lock[i] >= 1 && s2.tgt[i] >= 0 && d > 900 && d < 5200 && a[o + A.CD] <= 0) {
    s2.fireMissile(i);
    a[o + A.CD] = 19 - sk * 9 + Math.random() * 7;
  }
  void v;
}
function botFly(s2, i, dt) {
  const a = s2.ai, o = i * 12, k = i * 3, p = s2.pos, v = s2.vel, sk = s2.skill[i], mode = a[o], t = a[o + A.TGT], wing = s2.kind[i] === KIND.WING;
  const V = Math.max(60, s2.tas[i]);
  let x = v[k] / V, y = 0, z = v[k + 2] / V, g = 5.2 + sk * 3.2, thr = 0.8, ab = false, brk = false, fire = false;
  a[o + A.PH + 0] = a[o + A.PH] || 1;
  if (mode === MODE.PATROL) {
    if (wing && s2.st[0] === ST.FLY) {
      s2.basis(0);
      const r = s2.r, f = s2.f, tx = wrapD(p[0] + r[0] * 62 - f[0] * 48 - p[k]), ty = p[1] - 8 - p[k + 1], tz = wrapD(p[2] + r[2] * 62 - f[2] * 48 - p[k + 2]), d = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1;
      const w2 = clamp(d / 500, 0.05, 0.9);
      x = v[0] / V * (1 - w2) + tx / d * w2;
      y = v[1] / V * (1 - w2) + ty / d * w2;
      z = v[2] / V * (1 - w2) + tz / d * w2;
      const fwd = tx * f[0] + ty * f[1] + tz * f[2];
      thr = clamp(0.7 + fwd * 4e-3 + (s2.tas[0] - V) * 0.012, 0.3, 1);
      ab = fwd > 380;
      brk = fwd < -90 && V > s2.tas[0];
    } else {
      let wx = wrapD(a[o + A.WX] - p[k]), wz = wrapD(a[o + A.WZ] - p[k + 2]);
      if (wx * wx + wz * wz < 900 * 900 || a[o + A.WX] === 0) {
        const q = Math.random() * 6.283, d = 2500 + Math.random() * 3500;
        a[o + A.WX] = p[0] + Math.sin(q) * d;
        a[o + A.WZ] = p[2] + Math.cos(q) * d;
        wx = wrapD(a[o + A.WX] - p[k]);
        wz = wrapD(a[o + A.WZ] - p[k + 2]);
      }
      const l = 1 / Math.sqrt(wx * wx + wz * wz + 1);
      x = wx * l;
      z = wz * l;
      y = clamp((s2.lookAhead(v[k], v[k + 2], i) + 900 + a[o + A.VAR] * 900 - p[k + 1]) * 6e-4, -0.25, 0.35);
      g = 3;
      thr = 0.72;
    }
  } else if (mode === MODE.ENGAGE && t >= 0 && s2.st[t] === ST.FLY) {
    const q = t * 3, dx = wrapD(p[q] - p[k]), dy = p[q + 1] - p[k + 1], dz = wrapD(p[q + 2] - p[k + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1;
    if (d < 1300 && s2.solve(i, t)) {
      const e = (1 - sk) * 0.022;
      x = s2.aim[0] + a[o + A.NX] * e;
      y = s2.aim[1] + a[o + A.NY] * e;
      z = s2.aim[2] + a[o + A.NX] * e * 0.5;
      qinv(s2.q, i * 4, s2.aim[0], s2.aim[1], s2.aim[2], b3);
      if (-b3[2] > 0.9985 - (1 - sk) * 12e-4 && d < 950) {
        if (a[o + A.BURST] < -0.8 - (1 - sk) * 1.3) a[o + A.BURST] = 0.35 + sk * 0.5;
        fire = a[o + A.BURST] > 0;
      }
      const vc = -((v[q] - v[k]) * dx + (v[q + 1] - v[k + 1]) * dy + (v[q + 2] - v[k + 2]) * dz) / d;
      brk = d < 420 && vc > 55;
      thr = d < 500 && vc > 20 ? 0.45 : 0.95;
      ab = d > 800 || s2.ias[i] < 175;
    } else {
      const T = Math.min(5, d / 520);
      x = (dx + v[q] * T) / d;
      y = (dy + v[q + 1] * T * 0.6 + d * 0.05) / d;
      z = (dz + v[q + 2] * T) / d;
      ab = d > 2200 || s2.ias[i] < 190;
      thr = 0.95;
    }
  } else if (mode === MODE.EVADE) {
    const s22 = a[o + A.PH];
    x = -v[k + 2] / V * s22;
    z = v[k] / V * s22;
    y = s2.agl[i] > 900 ? -0.28 : 0.22;
    g = 6.5 + sk * 2.4;
    thr = 0.6;
    ab = s2.ias[i] < 150;
  } else if (mode === MODE.EXTEND) {
    y = s2.agl[i] > 900 ? -0.12 : 0.06;
    g = 2.5;
    thr = 1;
    ab = true;
  } else if (mode === MODE.VERTICAL) {
    y = a[o + A.T] > 1.2 ? 2.6 : 0.3;
    if (a[o + A.T] < 1.2) {
      x = -x;
      z = -z;
    }
    g = 7;
    thr = 1;
    ab = true;
  } else if (mode === MODE.SPLIT) {
    y = s2.agl[i] > 900 ? -2.4 : 0.6;
    if (a[o + A.T] < 1.4) {
      x = -x;
      z = -z;
      y *= 0.3;
    }
    g = 7.5;
    thr = 0.6;
  } else if (mode === MODE.SCISSORS) {
    const c = Math.sin(a[o + A.T] * 2.1) > 0 ? 1 : -1, X = x, Z = z;
    x = X * 0.35 - Z * c;
    z = Z * 0.35 + X * c;
    y = 0.05;
    g = 7.2;
    thr = 0.75;
    brk = s2.ias[i] > 210;
  } else if (mode === MODE.MASK) {
    y = s2.agl[i] > 260 ? -0.42 : 0.02;
    x += Math.sin(s2.time * 0.9 + i) * 0.4;
    g = 6;
    thr = 0.95;
  }
  const l0 = 1 / Math.sqrt(x * x + y * y + z * z + 1e-9);
  x *= l0;
  y *= l0;
  z *= l0;
  const vx = v[k], vy = v[k + 1], vz = v[k + 2];
  let need = 0;
  for (let q = 0; q < 4; q++) {
    const T = 1.1 + q * 1.25, gy = s2.ground(p[k] + vx * T, p[k + 2] + vz * T), m = p[k + 1] + vy * T - gy;
    if (m < 170) need = Math.max(need, smooth(170, 20, m) * (1.25 - q * 0.16));
  }
  if (need > 0) {
    y += need * 2.6;
    g = Math.max(g, 8);
    const l = 1 / Math.sqrt(x * x + y * y + z * z);
    x *= l;
    y *= l;
    z *= l;
    if (need > 0.5) {
      fire = false;
      brk = false;
    }
  }
  d3[0] = x;
  d3[1] = y;
  d3[2] = z;
  qinv(s2.q, i * 4, x, y, z, b3);
  const off = Math.atan2(Math.sqrt(b3[0] * b3[0] + b3[1] * b3[1]), -b3[2]);
  s2.basis(i);
  const bank = Math.atan2(-s2.r[1], s2.u[1]);
  const lift = b3[1] + 0.6 / Math.max(0.25, V / 200) * s2.u[1] * 0.12;
  const phi = Math.atan2(b3[0], lift), w = smooth(0.012, 0.09, off);
  let roll = clamp(phi * 3.6, -4, 4) * w - clamp(bank, -1, 1) * (1 - w) * 1.4;
  let n = s2.u[1] + off * (V / 9.81) * 2.1 * Math.max(-0.2, Math.cos(phi));
  if (s2.rollT[i] > 0) {
    roll = s2.rollDir[i] * 8;
    n = 2.2;
  }
  s2.cP[i] = roll;
  s2.cN[i] = clamp(n, -1.8, Math.min(g, s2.pf[i * PF.SIZE + PF.GMAX] - 0.4) * smooth(70, 135, s2.ias[i]) + 0.8);
  s2.cT[i] = ab ? 1 : thr;
  s2.cAB[i] = ab ? 1 : 0;
  s2.cB[i] = brk ? 1 : 0;
  s2.firing[i] = fire ? 1 : 0;
  void dt;
}

// ../../../home/user/sandbox/src/game/sim.ts
var MJ = 24;
var HZ = 60;
var DT = 1 / HZ;
var ST = { OFF: 0, FLY: 1, DYING: 2, SKID: 3, DEAD: 4 };
var KIND = { PLAYER: 0, BOT: 1, WING: 2, REMOTE: 3 };
var G = REF.G;
var S = REF.S;
var SPAN = 13.5;
var PZ = PF.SIZE;
var NB2 = 560;
var BS = 9;
var NM = 28;
var MS = 20;
var NF = 72;
var FS = 8;
var ND = 72;
var DS = 20;
var MF = { X: 0, V: 3, Q: 6, AGE: 10, LIVE: 11, OWN: 12, TGT: 13, FL: 14, LOST: 15, P: 16, ID: 19 };
var Sim = class {
  constructor(world2, env2, fx, hooks) {
    this.world = world2;
    this.env = env2;
    this.fx = fx;
    this.hooks = hooks;
    for (let i = 0; i < MJ; i++) this.equip(i, DEFAULT_KIT);
    for (let i = 0; i < MJ; i++) {
      this.q[i * 4 + 3] = 1;
      this.pq[i * 4 + 3] = 1;
      this.rq[i * 4 + 3] = 1;
    }
  }
  world;
  env;
  fx;
  hooks;
  st = new Uint8Array(MJ);
  kind = new Uint8Array(MJ);
  team = new Uint8Array(MJ);
  pos = new Float64Array(MJ * 3);
  vel = new Float64Array(MJ * 3);
  q = new Float64Array(MJ * 4);
  om = new Float64Array(MJ * 3);
  ppos = new Float64Array(MJ * 3);
  pq = new Float64Array(MJ * 4);
  /** Interpolated transforms for rendering. */
  rpos = new Float64Array(MJ * 3);
  rq = new Float64Array(MJ * 4);
  // commands: load factor, roll rate, throttle, burner, brake
  cN = new Float32Array(MJ).fill(1);
  cP = new Float32Array(MJ);
  cT = new Float32Array(MJ);
  cAB = new Uint8Array(MJ);
  cB = new Uint8Array(MJ);
  // state
  spool = new Float32Array(MJ);
  ab = new Float32Array(MJ);
  brake = new Float32Array(MJ);
  aoa = new Float32Array(MJ);
  nz = new Float32Array(MJ).fill(1);
  mach = new Float32Array(MJ);
  ias = new Float32Array(MJ);
  tas = new Float32Array(MJ);
  beta = new Float32Array(MJ);
  agl = new Float32Array(MJ);
  hull = new Float32Array(MJ);
  hurtT = new Float32Array(MJ).fill(99);
  dieT = new Float32Array(MJ);
  inv = new Float32Array(MJ);
  hide = new Uint32Array(MJ);
  rollT = new Float32Array(MJ);
  rollDir = new Float32Array(MJ).fill(1);
  surf = new Float32Array(MJ * 5);
  // stabL stabR flapL flapR rudder
  vap = new Float32Array(MJ);
  pg = new Float32Array(MJ);
  buf = new Float32Array(MJ);
  spin = new Float32Array(MJ * 3);
  // weapons
  ammo = new Int16Array(MJ);
  msl = new Uint8Array(MJ);
  // bit per rail
  mslT = new Float32Array(MJ);
  flares = new Uint8Array(MJ);
  flrT = new Float32Array(MJ);
  gunT = new Float32Array(MJ).fill(9);
  firing = new Uint8Array(MJ);
  tgt = new Int8Array(MJ).fill(-1);
  lock = new Float32Array(MJ);
  los = new Uint8Array(MJ);
  kills = new Uint16Array(MJ);
  deaths = new Uint16Array(MJ);
  paused = new Uint8Array(MJ);
  /** What each slot flies, the performance block that follows from it, swing-wing position 0..1 and cannon temperature 0..1. */
  kits = Array.from({ length: MJ }, () => ({ ...DEFAULT_KIT }));
  pf = new Float32Array(MJ * PZ);
  sweep = new Float32Array(MJ);
  gunH = new Float32Array(MJ);
  /** The cannon has overheated and is cooling down. */
  jam = new Uint8Array(MJ);
  names = new Array(MJ).fill("");
  netId = new Int32Array(MJ);
  skill = new Float32Array(MJ);
  // AI scratch: mode, timer, phase, cooldown, aim noise x/y, waypoint x/z, burst, variety
  ai = new Float32Array(MJ * 12);
  bul = new Float32Array(NB2 * BS);
  mis = new Float64Array(NM * MS);
  flr = new Float32Array(NF * FS);
  deb = new Float64Array(ND * DS);
  bh = 0;
  fh = 0;
  dh = 0;
  mid = 1;
  inp = { mx: 0, my: 0, boost: false, brake: false, gun: false, thr: 0.72, active: false, topDown: false, bearing: 0 };
  gcas = false;
  gcasOn = 0;
  pullUp = 0;
  /** Seconds since any round, missile or hit involved the player. */
  calm = 99;
  orbit = false;
  autoEject = true;
  time = 0;
  tick = 0;
  shake = 0;
  gStrain = 0;
  redout = 0;
  hitDir = 0;
  hitT = 9;
  evadeT = 9;
  killT = 9;
  /** Incoming missile bearing data for the warning system. */
  inbound = 0;
  inboundDist = 1e9;
  rho = 1.225;
  snd = 340;
  isa = 0;
  acc = 0;
  gammaHold = NaN;
  t3 = new Float64Array(12);
  f = new Float64Array(3);
  u = new Float64Array(3);
  r = new Float64Array(3);
  dustC = new Float32Array([0.4, 0.35, 0.25]);
  nrm = new Float64Array(3);
  /** Set by multiplayer: bots are simulated by the host only. */
  isHost = true;
  online = false;
  // ── terrain ────────────────────────────────────────────────────────────────
  /** Raw surface height; negative values are sea floor. */
  h(x, z) {
    const m = N - 1, u = x / TEXEL, v = z / TEXEL, i = Math.floor(u), j = Math.floor(v), a = u - i, b2 = v - j, H = this.world.height;
    const r0 = (j & m) * N, r1 = (j + 1 & m) * N, c0 = i & m, c1 = i + 1 & m;
    const p = H[r0 + c0], q = H[r1 + c0], s2 = p + (H[r0 + c1] - p) * a;
    return (s2 + (q + (H[r1 + c1] - q) * a - s2) * b2) * H_SCALE - H_OFF;
  }
  ground(x, z) {
    const y = this.h(x, z);
    return y > 0 ? y : 0;
  }
  normal(x, z) {
    const e = 14, a = this.ground(x + e, z) - this.ground(x - e, z), b2 = this.ground(x, z + e) - this.ground(x, z - e), l = 1 / Math.sqrt(a * a + b2 * b2 + 4 * e * e);
    this.nrm[0] = -a * l;
    this.nrm[1] = 2 * e * l;
    this.nrm[2] = -b2 * l;
  }
  /** Terrain between two points? 14 samples, wrap-safe because h() wraps. */
  clear(ax, ay, az, dx, dy, dz) {
    for (let k = 1; k < 15; k++) {
      const t = k / 15;
      if (ay + dy * t < this.h(ax + dx * t, az + dz * t) + 4) return false;
    }
    return true;
  }
  /** ISA with the biome's surface temperature offset. */
  air(y) {
    const h = clamp(y, 0, 2e4), T = Math.max(216.65, 288.15 - 65e-4 * h) + this.isa * Math.max(0, 1 - h / 11e3);
    const pr = h < 11e3 ? Math.pow(1 - 225577e-10 * h, 5.2559) : 0.22336 * Math.exp((11e3 - h) / 6341.6);
    this.rho = 101325 * pr / (287.05 * T);
    this.snd = Math.sqrt(401.87 * T);
  }
  windX(y) {
    return this.env.w.wind * (0.4 + Math.min(1.5, y / 5e3)) * Math.cos(0.6 + y * 12e-5);
  }
  windZ(y) {
    return this.env.w.wind * (0.4 + Math.min(1.5, y / 5e3)) * Math.sin(0.6 + y * 12e-5);
  }
  /** Gives slot i an aircraft; stores are topped up to what it can carry. */
  equip(i, k) {
    const kit2 = this.kits[i] = cleanKit(k);
    this.pf.set(tune(kit2), i * PZ);
    this.rearm(i);
    if (!this.pf[i * PZ + PF.SWEEP]) this.sweep[i] = 0;
  }
  rearm(i) {
    this.msl[i] = fullRails(this.pf, i * PZ);
    this.ammo[i] = this.pf[i * PZ + PF.AMMO];
    this.flares[i] = this.pf[i * PZ + PF.FLR];
    this.gunH[i] = 0;
    this.jam[i] = 0;
  }
  /** Right wingtip in the body frame; a swing wing carries it back. */
  tip(i, o, at2 = 0) {
    const t = JETS[this.kits[i].jet].tip, a = SWEEP_MAX * this.sweep[i];
    o[at2 + 1] = t[1];
    if (!a) {
      o[at2] = t[0];
      o[at2 + 2] = t[2];
      return;
    }
    const s2 = Math.sin(a), c = Math.cos(a), x = t[0] - PIVOT_X, z = t[2] - PIVOT_Z;
    o[at2] = PIVOT_X + x * c - z * s2;
    o[at2 + 2] = PIVOT_Z + x * s2 + z * c;
  }
  wt = [0, 0, 0];
  sk = new Float32Array(5);
  // ── lifecycle ──────────────────────────────────────────────────────────────
  place(i, x, y, z, hdg, v = 235) {
    const a = i * 3, b2 = i * 4;
    this.pos[a] = x;
    this.pos[a + 1] = y;
    this.pos[a + 2] = z;
    qeuler(this.q, b2, hdg, 0, 0);
    this.vel[a] = Math.sin(hdg) * v;
    this.vel[a + 1] = 0;
    this.vel[a + 2] = -Math.cos(hdg) * v;
    this.om[a] = this.om[a + 1] = this.om[a + 2] = 0;
    this.st[i] = ST.FLY;
    this.hull[i] = 100;
    this.hide[i] = 0;
    this.rearm(i);
    this.spool[i] = 0.72;
    this.ab[i] = 0;
    this.lock[i] = 0;
    this.tgt[i] = -1;
    this.inv[i] = 2.5;
    this.dieT[i] = 0;
    this.rollT[i] = 0;
    this.hurtT[i] = 99;
    this.cN[i] = 1;
    this.cP[i] = 0;
    this.cT[i] = 0.72;
    this.brake[i] = 0;
    this.gunT[i] = 9;
    for (let k = 0; k < 3; k++) this.ppos[a + k] = this.rpos[a + k] = this.pos[a + k];
    for (let k = 0; k < 4; k++) this.pq[b2 + k] = this.rq[b2 + k] = this.q[b2 + k];
    for (let k = 0; k < this.fx.trails.length / (MJ * 2); k++) {
      const L = this.fx.trails.length / MJ;
      this.fx.trails[i * L + k] = 0;
      this.fx.trails[i * L + L / 2 + k] = 0;
    }
    if (i === 0) {
      this.gammaHold = NaN;
      this.gStrain = this.redout = 0;
    }
  }
  /** Safe spawn near (x, z): clears terrain within a few seconds of flight. */
  spawnAt(i, x, z, hdg, agl = 900) {
    let top = 0;
    for (let k = 0; k <= 12; k++) top = Math.max(top, this.ground(x + Math.sin(hdg) * k * 260, z - Math.cos(hdg) * k * 260));
    this.place(i, x, Math.max(700, top + agl), z, hdg);
  }
  teleport(biome) {
    const s2 = this.world.spawn, cx = s2[biome * 2], cz = s2[biome * 2 + 1];
    let bx = cx, bz = cz, best = 0, bs = -1e9;
    for (let k = 0; k < 16; k++) for (const off of [2600, 3700]) {
      const a = k / 16 * 6.283, x = cx - Math.sin(a) * off, z = cz + Math.cos(a) * off, h0 = this.ground(x, z);
      let hi = 0, dev = 0, far = 0, last = h0;
      for (let d = 300; d < 6400; d += 300) {
        const g = this.ground(x + Math.sin(a) * d, z - Math.cos(a) * d);
        if (d < 2400) hi = Math.max(hi, g);
        else far = Math.max(far, g);
        dev += Math.abs(g - last);
        last = g;
      }
      const sc = dev * 0.4 - Math.max(0, hi - h0 - 120) * 1.6 - h0 * 0.35 + Math.min(900, far) * 0.3 - Math.abs(wrapPi(a - this.env.sun.az)) * 45 - (off > 3e3 ? 60 : 0);
      if (sc > bs) {
        bs = sc;
        best = a;
        bx = x;
        bz = z;
      }
    }
    this.spawnAt(0, bx, bz, best, 480);
  }
  setBots(n, skill, wingman) {
    const names = ["FALCON-1", "CRIMSON-1", "DART-3", "VALKYRIE", "FALCON-2", "CRIMSON-2", "DART-5", "SABRE-9"];
    for (let k = 1; k <= 9; k++) {
      const on = k <= 8 ? k <= n : wingman, w = k === 9;
      this.skill[k] = clamp(skill * 0.4 + 0.12 + (k & 1 ? 0 : 0.16), 0, 1);
      if (!on) {
        if (this.st[k] !== ST.OFF && this.kind[k] !== KIND.REMOTE) this.st[k] = ST.OFF;
        continue;
      }
      if (this.st[k] !== ST.OFF) continue;
      this.kind[k] = w ? KIND.WING : KIND.BOT;
      this.team[k] = w ? 0 : 1;
      this.names[k] = w ? "VIPER-2" : names[k - 1];
      this.equip(k, w ? wingKit(this.kits[0]) : BOT_KITS[k - 1]);
      this.kills[k] = this.deaths[k] = 0;
      this.respawnBot(k);
    }
  }
  respawnBot(k) {
    const a = Math.random() * 6.283, d = this.kind[k] === KIND.WING ? 160 : 3800 + Math.random() * 3600, x = this.pos[0] + Math.sin(a) * d, z = this.pos[2] - Math.cos(a) * d;
    this.spawnAt(k, x, z, a + Math.PI + (Math.random() - 0.5) * 1.6, 700 + Math.random() * 1500);
    for (let q = 0; q < 12; q++) this.ai[k * 12 + q] = 0;
    this.ai[k * 12 + 3] = 5 + Math.random() * 6;
    this.ai[k * 12 + 9] = Math.random();
  }
  // ── stepping ───────────────────────────────────────────────────────────────
  /** Advances by a variable frame time using fixed ticks; returns ticks run. */
  advance(dt) {
    this.acc += Math.min(dt, 0.12);
    let n = 0;
    while (this.acc >= DT) {
      this.step();
      this.acc -= DT;
      n++;
    }
    const a = this.acc / DT, p = this.pos, q = this.q, pp = this.ppos, pq = this.pq, r = this.rpos, rq = this.rq;
    for (let i = 0; i < MJ; i++) {
      if (this.st[i] === ST.OFF) continue;
      for (let k = i * 3; k < i * 3 + 3; k++) r[k] = pp[k] + (p[k] - pp[k]) * a;
      const o = i * 4, d = pq[o] * q[o] + pq[o + 1] * q[o + 1] + pq[o + 2] * q[o + 2] + pq[o + 3] * q[o + 3], s2 = d < 0 ? -1 : 1;
      let l = 0;
      for (let k = o; k < o + 4; k++) {
        rq[k] = pq[k] + (q[k] * s2 - pq[k]) * a;
        l += rq[k] * rq[k];
      }
      l = 1 / Math.sqrt(l);
      for (let k = o; k < o + 4; k++) rq[k] *= l;
    }
    this.alpha = a;
    return n;
  }
  alpha = 0;
  step() {
    const dt = DT;
    this.time += dt;
    this.tick++;
    this.ppos.set(this.pos);
    this.pq.set(this.q);
    if (this.tick % 20 === 0) {
      const b2 = this.env.biome;
      this.isa = blend(b2, BF.ISA);
      for (let c = 0; c < 3; c++) this.dustC[c] = blend(b2, BF.DR + c);
    }
    this.calm += dt;
    this.hitT += dt;
    this.evadeT += dt;
    this.killT += dt;
    this.shake *= 1 - 5 * dt;
    this.inbound = 0;
    this.inboundDist = 1e9;
    if (this.st[0] === ST.FLY) this.pilot(dt);
    for (let i = 1; i < MJ; i++) {
      if (this.st[i] !== ST.FLY || this.kind[i] !== KIND.BOT && this.kind[i] !== KIND.WING || !this.isHost) continue;
      if ((this.tick + i * 3) % 6 === 0) botThink(this, i, dt * 6);
      botFly(this, i, dt);
    }
    for (let i = 0; i < MJ; i++) {
      const s2 = this.st[i];
      if (s2 === ST.OFF) continue;
      if (s2 === ST.DEAD) {
        this.dieT[i] -= dt;
        if (this.dieT[i] <= 0 && this.kind[i] !== KIND.REMOTE && (this.isHost || i === 0)) {
          if (i === 0) {
            const x = this.pos[0], z = this.pos[2];
            this.spawnAt(0, x, z, Math.random() * 6.283, 1300);
            this.hooks.net(["spawn"]);
          } else this.respawnBot(i);
        }
        continue;
      }
      if (this.kind[i] === KIND.REMOTE || !this.isHost && i > 0) {
        this.remote(i, dt);
        this.derive(i, dt);
        this.jetFx(i);
        continue;
      }
      this.weapons(i, dt);
      if (s2 === ST.SKID) this.skid(i, dt);
      else this.aero(i, dt);
      this.derive(i, dt);
      this.jetFx(i);
      if (s2 !== ST.SKID) this.collide(i, dt);
    }
    this.bullets(dt);
    this.missiles(dt);
    this.flareStep(dt);
    this.debris(dt);
    this.fx.step(dt, this.windX(1500), this.windZ(1500));
    if (this.st[0] === ST.FLY) this.physiology(dt);
  }
  basis(i) {
    qrot(this.q, i * 4, 0, 0, -1, this.f);
    qrot(this.q, i * 4, 0, 1, 0, this.u);
    qrot(this.q, i * 4, 1, 0, 0, this.r);
  }
  // ── player fly-by-wire laws ────────────────────────────────────────────────
  pilot(dt) {
    const p = this.inp, v = this.vel;
    this.basis(0);
    const f = this.f, u = this.u, r = this.r, V = Math.max(60, this.tas[0]);
    const pitch = Math.asin(clamp(f[1], -1, 1)), bank = Math.atan2(-r[1], u[1]), gamma = Math.asin(clamp(v[1] / V, -1, 1));
    let mx = p.mx, my = p.my;
    this.cT[0] = p.boost ? 1 : p.thr;
    this.cAB[0] = p.boost ? 1 : 0;
    this.cB[0] = p.brake ? 1 : 0;
    this.firing[0] = p.gun ? 1 : 0;
    const agl = this.agl[0];
    if (this.orbit || !p.active) {
      const safe = Math.max(this.lookAhead(v[0], v[2]) + 420, 900);
      mx = this.orbit ? 0.42 : 0.46 * Math.sin(this.time * 0.21);
      my = clamp((safe - this.pos[1]) * 16e-4 - gamma * 1.4, -0.35, 0.8);
      this.cT[0] = 0.74;
      this.cAB[0] = 0;
      this.cB[0] = 0;
      this.firing[0] = 0;
      this.gammaHold = NaN;
    } else if (p.topDown) {
      const hdg = Math.atan2(v[0], -v[2]), e = wrapPi(p.bearing - hdg), safe = this.lookAhead(v[0], v[2]) + 230;
      mx = clamp(e * 1.5, -1, 1);
      my = clamp((Math.max(safe, this.altHold) - this.pos[1]) * 22e-4 - gamma * 1.5, -0.4, 1);
    }
    if (!p.topDown) this.altHold = this.pos[1];
    const gm = this.pf[PF.GMAX], cosb = Math.max(0.17, Math.cos(bank)), steep = smooth(0.95, 1.3, Math.abs(pitch));
    let n = Math.min(6.2, Math.cos(pitch) / cosb) * (1 - steep) + steep * Math.cos(pitch);
    if (Math.abs(my) < 0.035) {
      if (Number.isNaN(this.gammaHold)) this.gammaHold = Math.abs(gamma) < 0.16 ? 0 : gamma;
      if (Math.abs(this.gammaHold) < 0.16) this.gammaHold *= 1 - 0.6 * dt;
      n += clamp((this.gammaHold - gamma) * (V / G) * 1.5, -1.6, 2.2) * (Math.abs(bank) < 1.5 ? 1 : 0.3);
    } else {
      this.gammaHold = NaN;
      n += my > 0 ? my * (gm - Math.max(1, n)) : my * (2.4 + Math.min(1.2, n));
    }
    const nMax = gm * smooth(60, 130, V);
    const want = mx * 1.44, over = smooth(0.3, 0.75, my) * smooth(1.5, 2.2, Math.abs(bank));
    let roll = clamp((want - bank) * 3.4, -4.1, 4.1) * (1 - steep) * (1 - over) + mx * 3 * Math.max(steep, over);
    if (this.rollT[0] > 0) {
      const t = 1 - this.rollT[0] / 0.92;
      roll = this.rollDir[0] * 6.83 * 1.35 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.7;
      n = 2.4;
    }
    this.terrainWarning(dt, V, bank);
    if (this.gcasOn > 0) {
      roll = clamp(-bank * 5, -4.6, 4.6);
      n = Math.abs(bank) < 0.9 ? gm : 2;
      this.cAB[0] = 1;
      this.cT[0] = 1;
      this.cB[0] = 0;
    }
    this.cN[0] = clamp(n, -2.8, nMax);
    this.cP[0] = roll;
    void agl;
  }
  altHold = 1500;
  /** Highest ground over the next few seconds along (vx, vz). */
  lookAhead(vx, vz, i = 0) {
    const x = this.pos[i * 3], z = this.pos[i * 3 + 2];
    let h = 0;
    for (let t = 0; t <= 9; t += 0.75) h = Math.max(h, this.ground(x + vx * t, z + vz * t));
    return h;
  }
  /** Predicts the recovery trajectory and drives PULL UP and Auto-GCAS. */
  terrainWarning(dt, V, bank) {
    const x = this.pos[0], y = this.pos[1], z = this.pos[2], vx = this.vel[0], vy = this.vel[1], vz = this.vel[2];
    const roll = Math.max(0, Math.abs(bank) - 0.5) / 3.8;
    let act = 1e9, warn = 1e9;
    for (let t = 0.25; t <= 6.5; t += 0.25) {
      const g = this.ground(x + vx * t, z + vz * t), ta = Math.max(0, t - 0.4 - roll), tw = Math.max(0, t - 1.5 - roll);
      act = Math.min(act, y + vy * t + 0.5 * 62 * ta * ta - g);
      warn = Math.min(warn, y + vy * t + 0.5 * 48 * tw * tw - g);
    }
    void V;
    this.pullUp = warn < 25 ? Math.min(1, this.pullUp + dt * 8) : Math.max(0, this.pullUp - dt * 4);
    if (this.gcas && act < 34) this.gcasOn = 0.45;
    else if (this.gcasOn > 0) this.gcasOn -= dt;
  }
  // ── aerodynamics ───────────────────────────────────────────────────────────
  aero(i, dt) {
    const a = i * 3, b2 = i * 4, p = this.pos, v = this.vel, om = this.om, t = this.t3, dying = this.st[i] === ST.DYING, w = this.env.w;
    const y = p[a + 1], f0 = i * PZ, pf = this.pf, sv = pf[f0 + PF.SWEEP] > 0, sw = sweepK(this.sweep[i], this.sk), mass = pf[f0 + PF.MASS], WT = mass * G, amax = pf[f0 + PF.AMAX], CLA = REF.CLA * pf[f0 + PF.CLA] * (sv ? sw[3] : 1), pk = pf[f0 + PF.PITCH], rk = pf[f0 + PF.ROLL] * (sv ? sw[4] : 1);
    this.air(y);
    const rho = this.rho, snd = this.snd;
    const cl = this.cloudAt(p[a], y, p[a + 2]), low = smooth(900, 60, this.agl[i]), amp = w.turb * (2.2 + 5.5 * low * 0.5 + 9 * cl) + cl * 3.5 + low * this.rough(i) * 4;
    const tt = this.time * 0.9 + i * 31, gy = amp * (noise1(tt * 1.7, 1 + i) + 0.6 * noise1(tt * 4.3, 5 + i)) + cl * (w.storm * 9 + 2.5) * noise1(tt * 0.35, 9 + i), gx = amp * 0.7 * noise1(tt * 1.3, 3 + i);
    const ax = v[a] - this.windX(y) * 0.35 - gx, ay = v[a + 1] - gy, az = v[a + 2] - this.windZ(y) * 0.35;
    const V = Math.max(12, Math.sqrt(ax * ax + ay * ay + az * az)), iV = 1 / V;
    qinv(this.q, b2, ax, ay, az, t);
    const al = Math.atan2(-t[1], Math.max(1, -t[2])), be = Math.asin(clamp(t[0] * iV, -1, 1)), qb = 0.5 * rho * V * V, M = V / snd;
    this.basis(i);
    const f = this.f, u = this.u, r = this.r;
    const cT = dying ? 0.25 : this.cT[i];
    this.spool[i] += (cT - this.spool[i]) * ease(cT > this.spool[i] ? 1.1 : 1.6, dt);
    const lit = this.cAB[i] && this.spool[i] > 0.86 && !dying;
    this.ab[i] += ((lit ? 1 : 0) - this.ab[i]) * ease(lit ? 4.5 : 7, dt);
    this.brake[i] += ((this.cB[i] ? 1 : 0) - this.brake[i]) * ease(6, dt);
    const auth = clamp(qb / 8500, 0.08, 1), cl0 = this.nz[i];
    let aCmd = clamp(this.cN[i] * WT / (qb * S * CLA), -0.16, amax), pCmd = this.cP[i] * rk * (0.35 + 0.65 * auth);
    if (dying) {
      aCmd = 0.3;
      pCmd = 0;
    }
    const qCmd = clamp((cl0 - u[1]) * G * iV + 4.6 * pk * (aCmd - al), -0.7 * pk, 1.25 * pk);
    om[a] += (qCmd - om[a]) * Math.min(1, 10 * pk * auth * dt);
    om[a + 2] += (-pCmd - om[a + 2]) * Math.min(1, 8.5 * rk * auth * dt);
    om[a + 1] += (r[1] * G * iV - 2.4 * be - om[a + 1]) * Math.min(1, 5 * auth * dt);
    if (dying) for (let k2 = 0; k2 < 3; k2++) om[a + k2] += this.spin[a + k2] * dt;
    else if (amp > 1) {
      om[a + 2] += amp * 0.05 * noise1(tt * 3.1, 7 + i) * dt * 20;
    }
    qstep(this.q, b2, om[a], om[a + 1], om[a + 2], dt);
    const aa = Math.abs(al), sg = al < 0 ? -1 : 1;
    let CL2 = aa < amax + 0.05 ? CLA * al : sg * CLA * (amax + 0.05) * Math.max(0.35, 1 - (aa - amax) * 1.7);
    let ind = REF.IND * pf[f0 + PF.IND] * (sv ? sw[2] : 1);
    if (this.agl[i] < SPAN) {
      const g = 1 - this.agl[i] / SPAN;
      CL2 *= 1 + 0.09 * g;
      ind *= 1 - 0.4 * g;
    }
    if (dying) CL2 *= 0.35;
    const w0 = REF.WAVE * pf[f0 + PF.WAVE] * (sv ? sw[1] : 1), wave = M < 0.88 ? 0 : M < 1.06 ? w0 * smooth(0.88, 1.06, M) : w0 / (1 + (M - 1.06) * 1.5);
    const CD = REF.CD0 * pf[f0 + PF.CD0] * (sv ? sw[0] : 1) + ind * CL2 * CL2 + wave + this.brake[i] * 0.085 + (1 - this.hull[i] * 0.01) * 0.012 + Math.abs(be) * 0.25 + (dying ? 0.05 : 0);
    const L = qb * S * CL2, D = qb * S * CD, Y = -qb * S * 0.95 * be, dr = Math.pow(rho / 1.225, pf[f0 + PF.LAPSE]);
    const T = dr * (pf[f0 + PF.DRY] * this.spool[i] * (1 - 0.1 * M) * (1 - this.ab[i]) + pf[f0 + PF.AB] * this.ab[i] * (1 + 0.2 * Math.min(2, M * M))) * (this.hull[i] < 30 ? 0.82 : 1);
    const ux = ax * iV, uy = ay * iV, uz = az * iV, d = u[0] * ux + u[1] * uy + u[2] * uz;
    let lx = u[0] - d * ux, ly = u[1] - d * uy, lz = u[2] - d * uz;
    const ll = 1 / Math.sqrt(lx * lx + ly * ly + lz * lz + 1e-9);
    lx *= ll;
    ly *= ll;
    lz *= ll;
    const Fx1 = L * lx + T * f[0] - D * ux + Y * r[0], Fy = L * ly + T * f[1] - D * uy + Y * r[1], Fz = L * lz + T * f[2] - D * uz + Y * r[2];
    v[a] += Fx1 / mass * dt;
    v[a + 1] += (Fy / mass - G) * dt;
    v[a + 2] += Fz / mass * dt;
    p[a] += v[a] * dt;
    p[a + 1] += v[a + 1] * dt;
    p[a + 2] += v[a + 2] * dt;
    if (p[a + 1] > 16500) {
      p[a + 1] = 16500;
      if (v[a + 1] > 0) v[a + 1] = 0;
    }
    this.nz[i] = finite((Fx1 * u[0] + Fy * u[1] + Fz * u[2]) / WT, 1);
    this.aoa[i] = finite(al);
    this.beta[i] = finite(be);
    if (!Number.isFinite(p[a] + p[a + 1] + p[a + 2] + v[a] + v[a + 1] + v[a + 2] + this.q[b2])) this.spawnAt(i, finite(this.ppos[a]), finite(this.ppos[a + 2]), 0, 1200);
    const e = clamp((qCmd - om[a]) * 0.5 + aCmd * 0.55, -0.42, 0.5), l = clamp((this.cP[i] + om[a + 2]) * 0.09 + this.cP[i] * 0.055, -0.34, 0.34), s2 = this.surf, k = i * 5, z = ease(16, dt);
    s2[k] += (-e - l * 0.6 - s2[k]) * z;
    s2[k + 1] += (-e + l * 0.6 - s2[k + 1]) * z;
    s2[k + 2] += (l + this.brake[i] * 0.5 + smooth(0.16, 0.36, al) * 0.25 - s2[k + 2]) * z;
    s2[k + 3] += (-l + this.brake[i] * 0.5 + smooth(0.16, 0.36, al) * 0.25 - s2[k + 3]) * z;
    s2[k + 4] += (clamp(-om[a + 1] * 0.6 - be * 1.5, -0.4, 0.4) - s2[k + 4]) * z;
  }
  /** Coverage-based cloud density proxy; matches the visible deck closely enough for gameplay. */
  cloudAt(x, y, z) {
    const w = this.env.w;
    if (y < w.base || y > w.top || !this.cloudFn) return 0;
    return this.cloudFn(x, y, z);
  }
  cloudFn = null;
  rough(i) {
    const x = this.pos[i * 3], z = this.pos[i * 3 + 2];
    return Math.min(1, Math.abs(this.ground(x + 260, z) - this.ground(x - 260, z)) / 380 + Math.abs(this.ground(x, z + 260) - this.ground(x, z - 260)) / 380);
  }
  /** Derived air data and vapour intensities. */
  derive(i, dt) {
    const a = i * 3, v = this.vel, V = Math.sqrt(v[a] * v[a] + v[a + 1] * v[a + 1] + v[a + 2] * v[a + 2]);
    this.air(this.pos[a + 1]);
    const m0 = this.mach[i], m1 = V / this.snd;
    this.tas[i] = V;
    this.mach[i] = m1;
    this.ias[i] = V * Math.sqrt(this.rho / 1.225);
    this.agl[i] = this.pos[a + 1] - this.ground(this.pos[a], this.pos[a + 2]);
    if (this.pf[i * PZ + PF.SWEEP] > 0) this.sweep[i] += (sweepAt(m1) - this.sweep[i]) * ease(1.3, dt);
    if (m0 < 1 && m1 >= 1 || m0 > 1.001 && m1 <= 1 && false) {
      this.hooks.sound("boom", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
      if (i === 0) this.shake = Math.max(this.shake, 0.7);
    }
    const hum = this.env.humidity, n = Math.abs(this.nz[i]);
    const vt = clamp((smooth(3.2, 7.5, n) * (0.35 + hum) + smooth(0.2, 0.4, this.aoa[i]) * 0.5) * smooth(8500, 5500, this.pos[a + 1]) * smooth(70, 130, V), 0, 1);
    this.vap[i] += (vt - this.vap[i]) * ease(6, dt);
    this.pg[i] = Math.exp(-(((m1 - 1) / 0.017) ** 2)) * (0.3 + hum * 0.8) * smooth(10500, 7e3, this.pos[a + 1]);
    const bt = smooth(0.25, 0.42, Math.abs(this.aoa[i])) + 0.4 * Math.exp(-(((m1 - 0.97) / 0.035) ** 2));
    this.buf[i] += (bt - this.buf[i]) * ease(7, dt);
    this.hurtT[i] += dt;
    if (this.inv[i] > 0) this.inv[i] -= dt;
    if (this.rollT[i] > 0) this.rollT[i] -= dt;
    if (this.st[i] === ST.FLY && this.hurtT[i] > 6 && this.hull[i] < 100) this.hull[i] = Math.min(100, this.hull[i] + 7 * dt);
  }
  jetFx(i) {
    const a = i * 3, p = this.pos, v = this.vel, fx = this.fx, t = this.t3, near = this.near(i);
    if ((this.tick & 1) === 0) {
      const s2 = this.vap[i] + (this.rollT[i] > 0 ? 0.55 : 0);
      const w = this.wt;
      this.tip(i, w);
      for (let k = 0; k < 2; k++) {
        qrot(this.q, i * 4, k ? w[0] : -w[0], w[1], w[2], t);
        fx.trail(i * 2 + k, p[a] + t[0], p[a + 1] + t[1], p[a + 2] + t[2], Math.min(1, s2));
      }
    }
    if (near > 6500) return;
    const hull = this.hull[i];
    if (hull < 42 && this.st[i] !== ST.SKID) {
      const nz = JETS[this.kits[i].jet].noz;
      qrot(this.q, i * 4, nz[0], 0.1, nz[2] - 0.6, t);
      if (this.st[i] === ST.DYING || (this.tick & 3) === 0) fx.burn(p[a] + t[0], p[a + 1] + t[1], p[a + 2] + t[2], v[a], v[a + 1], v[a + 2], this.st[i] === ST.DYING ? 1 : hull < 22 ? 0.5 : 0.1, this.st[i] === ST.DYING ? 1.5 : 1);
    }
    const agl = this.agl[i];
    if (agl < 46 && this.tas[i] > 70 && (this.tick & 1) === 0 && fx.n(1.6) > 0) {
      const k = smooth(46, 9, agl), wat = this.h(p[a], p[a + 2]) < 0;
      for (let s2 = -1; s2 <= 1; s2 += 2) {
        const l = 1 / Math.max(1, Math.sqrt(v[a] * v[a] + v[a + 2] * v[a + 2])), sx = -v[a + 2] * l * s2 * 5, sz = v[a] * l * s2 * 5, x = p[a] + sx - v[a] * 0.03, z = p[a + 2] + sz - v[a + 2] * 0.03;
        fx.dust(x, this.ground(x, z), z, v[a] + sx * 6, v[a + 2] + sz * 6, this.dustC, k, wat);
      }
      if (wat && (this.tick & 15) === 0) fx.ring(p[a], 0.4, p[a + 2], 0, 1, 0, 3, 16, 2.6, 1, 0.4 * k);
    }
  }
  /** Distance from aircraft 0, wrap aware. */
  near(i) {
    const dx = wrapD(this.pos[i * 3] - this.pos[0]), dy = this.pos[i * 3 + 1] - this.pos[1], dz = wrapD(this.pos[i * 3 + 2] - this.pos[2]);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  physiology(dt) {
    const n = this.nz[0];
    this.gStrain = clamp(this.gStrain + (n > 6.5 ? (n - 6.2) * 0.19 : -0.75) * dt, 0, 1);
    this.redout = clamp(this.redout + (n < -2.2 ? (-n - 1.8) * 0.6 : -1.1) * dt, 0, 1);
  }
  // ── collisions, crash dynamics ─────────────────────────────────────────────
  collide(i, dt) {
    const a = i * 3, p = this.pos, v = this.vel, st = this.st[i];
    if (st === ST.DYING) {
      this.dieT[i] -= dt;
      if (this.dieT[i] <= 0) {
        this.blast(i, 0.95);
        return;
      }
    }
    const raw = this.h(p[a], p[a + 2]), g = raw > 0 ? raw : 0, clr = p[a + 1] - g;
    if (clr < 1.7) {
      const V = Math.max(1, this.tas[i]);
      if (raw <= 0) {
        const ang = Math.asin(clamp(-v[a + 1] / V, 0, 1)) / DEG;
        if (ang < 12 && st === ST.FLY) this.waterSkip(i);
        else this.waterPlunge(i);
      } else {
        this.normal(p[a], p[a + 2]);
        const n = this.nrm, ang = Math.asin(clamp(-(v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2]) / V, 0, 1)) / DEG;
        if (ang < 15 && st === ST.FLY) this.startSkid(i);
        else this.groundImpact(i);
      }
      return;
    }
    if (st === ST.FLY && this.inv[i] <= 0) for (let j = i + 1; j < MJ; j++) {
      if (this.st[j] !== ST.FLY || this.inv[j] > 0) continue;
      const b2 = j * 3, dx = wrapD(p[b2] - p[a]), dy = p[b2 + 1] - p[a + 1], dz = wrapD(p[b2 + 2] - p[a + 2]);
      if (dx * dx + dy * dy + dz * dz < 105) {
        this.fx.explosion(p[a] + dx / 2, p[a + 1] + dy / 2, p[a + 2] + dz / 2, v[a], v[a + 1], v[a + 2], 0.5);
        this.hooks.feed(`${this.label(i)} and ${this.label(j)} collided`);
        this.kill(i, -1, "collision");
        if (this.kind[j] !== KIND.REMOTE) this.kill(j, -1, "collision");
      }
    }
  }
  label(i) {
    return i === 0 ? this.names[0] || "You" : this.names[i];
  }
  /** Structural failure: sheds a wing or engine bay and departs controlled flight. */
  kill(i, by, why) {
    if (this.st[i] !== ST.FLY) return;
    const a = i * 3, s2 = Math.random() < 0.5 ? -1 : 1;
    this.st[i] = ST.DYING;
    this.hull[i] = 0;
    this.dieT[i] = 1.5 + Math.random();
    this.firing[i] = 0;
    this.spin[a] = 1.4 + Math.random() * 1.6;
    this.spin[a + 1] = (Math.random() - 0.5) * 2.4;
    this.spin[a + 2] = s2 * (5 + Math.random() * 5);
    this.hide[i] |= s2 > 0 ? 1 << PART.WING_R | 1 << PART.FLAP_R : 1 << PART.WING_L | 1 << PART.FLAP_L;
    this.chunk(i, s2 > 0 ? PART.WING_R : PART.WING_L, 0.35, 26, true);
    if (Math.random() < 0.6) {
      const j = this.kits[i].jet, F = j === 3 ? s2 > 0 ? PART.STAB_R : PART.STAB_L : j === 4 || s2 > 0 ? PART.FIN_R : PART.FIN_L;
      this.hide[i] |= 1 << F | (j === 3 ? 0 : 1 << (F === PART.FIN_R ? PART.RUD_R : PART.RUD_L));
      this.chunk(i, F, 0.3, 20, false);
    }
    this.fx.explosion(this.pos[a], this.pos[a + 1], this.pos[a + 2], this.vel[a], this.vel[a + 1], this.vel[a + 2], 0.42);
    this.hooks.sound("break", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (this.autoEject || i > 0) this.eject(i);
    this.deaths[i]++;
    if (by >= 0 && by !== i) {
      this.kills[by]++;
      this.hooks.feed(`${this.label(by)} \u25B8 ${this.label(i)}${why === "missile" ? "  missile" : why === "gun" ? "  guns" : ""}`, by === 0 ? "#7dffb0" : i === 0 ? "#ff6b6b" : void 0);
      if (by === 0) {
        this.killT = 0;
        this.hooks.sound("confirm", 0, 0, 0);
      }
    }
    if (i === 0) {
      this.shake = 1.4;
      this.hooks.net(["die", by >= 0 ? this.netId[by] : 0, s2, why]);
    } else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bdie", this.netId[i], by >= 0 ? this.netId[by] : 0, s2, why]);
  }
  /** Announces a detonation: 0 mid-air, 1 ground, 2 water. */
  tell(i, type) {
    if (i === 0) this.hooks.net(["boom", type]);
    else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bboom", this.netId[i], type]);
  }
  /** Replays a detonation reported by the machine that owns the aircraft. */
  netBoom(i, type) {
    if (this.st[i] === ST.OFF || this.st[i] === ST.DEAD) return;
    if (this.st[i] === ST.FLY) this.st[i] = ST.DYING;
    this.normal(this.pos[i * 3], this.pos[i * 3 + 2]);
    if (type === 1) this.groundImpact(i);
    else if (type === 2) this.waterPlunge(i);
    else this.blast(i, 0.95);
  }
  /** Shifts the whole scene by a multiple of the world size, keeping coordinates small on long flights. */
  rebase(dx, dz) {
    const mv = (a, st, live = -1) => {
      for (let o = 0; o < a.length; o += st) {
        if (live >= 0 && a[o + live] <= 0) continue;
        a[o] += dx;
        a[o + 2] += dz;
      }
    };
    mv(this.pos, 3);
    mv(this.ppos, 3);
    mv(this.rpos, 3);
    mv(this.bul, BS, 6);
    mv(this.mis, MS, MF.LIVE);
    mv(this.flr, FS, 6);
    mv(this.deb, DS, 14);
    for (let o = 0; o < this.mis.length; o += MS) {
      this.mis[o + MF.P] += dx;
      this.mis[o + MF.P + 2] += dz;
    }
    const f = this.fx;
    mv(f.p, 18, 6);
    mv(f.rings, 12, 8);
    mv(f.scars, 10, 9);
    mv(f.lights, 9, 7);
    for (let o = 0; o < f.trails.length; o += 4) if (f.trails[o] !== 0 || f.trails[o + 2] !== 0) {
      f.trails[o] += dx;
      f.trails[o + 2] += dz;
    }
  }
  eject(i) {
    const a = i * 3;
    this.hide[i] |= 1 << PART.CANOPY;
    this.basis(i);
    const u = this.u, v = this.vel, p = this.pos;
    this.debrisAdd(p[a], p[a + 1] + 1, p[a + 2], v[a] + u[0] * 16, v[a + 1] + u[1] * 16, v[a + 2] + u[2] * 16, PART.CANOPY, i, 5, 0);
    this.debrisAdd(p[a], p[a + 1] + 1.5, p[a + 2], v[a] * 0.96 + u[0] * 34, v[a + 1] + u[1] * 34 + 6, v[a + 2] * 0.96 + u[2] * 34, 100, i, 13, 0);
  }
  chunk(i, part, inherit, sp, fire) {
    const a = i * 3, v = this.vel, r = () => (Math.random() - 0.5) * 2 * sp;
    this.debrisAdd(this.pos[a], this.pos[a + 1], this.pos[a + 2], v[a] * (1 - inherit * Math.random()) + r(), v[a + 1] + r(), v[a + 2] * (1 - inherit * Math.random()) + r(), part, i, 7, fire ? 1 : 0.3);
  }
  debrisAdd(x, y, z, vx, vy, vz, part, jet, life, fire) {
    const o = this.dh * DS, d = this.deb;
    this.dh = (this.dh + 1) % ND;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = vx;
    d[o + 4] = vy;
    d[o + 5] = vz;
    for (let k = 0; k < 4; k++) d[o + 6 + k] = this.q[jet * 4 + k];
    const w = part === 100 ? 0 : 9;
    d[o + 10] = (Math.random() - 0.5) * w;
    d[o + 11] = (Math.random() - 0.5) * w;
    d[o + 12] = (Math.random() - 0.5) * w * 1.4;
    d[o + 13] = part;
    d[o + 14] = life;
    d[o + 15] = fire;
    d[o + 16] = jet;
    d[o + 17] = life;
  }
  /** Full disintegration along a reflection of the impact velocity. */
  breakup(i, nx, ny, nz, keep) {
    const a = i * 3, v = this.vel, d = v[a] * nx + v[a + 1] * ny + v[a + 2] * nz, e = 1.35;
    const rx = (v[a] - e * d * nx) * keep, ry = (v[a + 1] - e * d * ny) * keep, rz = (v[a + 2] - e * d * nz) * keep, sx = v[a], sy = v[a + 1], sz = v[a + 2];
    v[a] = rx;
    v[a + 1] = ry;
    v[a + 2] = rz;
    const H = this.hide[i];
    for (const part of [PART.WING_L, PART.WING_R, PART.FIN_L, PART.FIN_R, PART.STAB_L, PART.STAB_R, PART.NOZZLE]) if (!(H >> part & 1)) this.chunk(i, part, 0.5, 34, Math.random() < 0.7);
    for (let k = this.fx.n(8); k > 0; k--) this.chunk(i, 101 + k % 3, 0.6, 52, Math.random() < 0.5);
    v[a] = sx;
    v[a + 1] = sy;
    v[a + 2] = sz;
  }
  endLife(i, after) {
    this.st[i] = ST.DEAD;
    this.dieT[i] = after;
    this.vap[i] = 0;
    this.pg[i] = 0;
    this.ab[i] = 0;
    const a = i * 3;
    this.vel[a] = this.vel[a + 1] = this.vel[a + 2] = 0;
  }
  /** Mid-air detonation. */
  blast(i, s2) {
    const a = i * 3, p = this.pos, v = this.vel;
    this.fx.explosion(p[a], p[a + 1], p[a + 2], v[a], v[a + 1], v[a + 2], s2);
    this.breakup(i, 0, 1, 0, 0.7);
    this.hooks.sound("explode", p[a], p[a + 1], p[a + 2]);
    if (this.near(i) < 700) this.shake = Math.max(this.shake, 1.1);
    this.tell(i, 0);
    this.endLife(i, i === 0 ? 2.2 : 6);
  }
  crashed(i, why) {
    if (this.st[i] === ST.FLY || this.st[i] === ST.SKID) {
      this.deaths[i]++;
      this.hooks.feed(`${this.label(i)} ${why}`, i === 0 ? "#ffb02e" : void 0);
    }
  }
  groundImpact(i) {
    const a = i * 3, p = this.pos, v = this.vel, n = this.nrm, g = this.ground(p[a], p[a + 2]);
    this.crashed(i, "hit the ground");
    this.fx.explosion(p[a], g + 5, p[a + 2], v[a] * 0.25, 14, v[a + 2] * 0.25, 1.35);
    this.fx.groundBlast(p[a], g, p[a + 2], this.dustC, 1.1);
    this.breakup(i, n[0], n[1], n[2], 0.55);
    this.hooks.sound("explode", p[a], g, p[a + 2], 1.3);
    if (this.near(i) < 1200) this.shake = Math.max(this.shake, 1.6);
    p[a + 1] = g + 2;
    this.tell(i, 1);
    this.endLife(i, i === 0 ? 3 : 7);
  }
  startSkid(i) {
    const a = i * 3, v = this.vel, n = this.nrm, d = v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2];
    this.crashed(i, "bellied in");
    this.st[i] = ST.SKID;
    this.hull[i] = 0;
    this.dieT[i] = 1.25 + Math.random() * 0.7;
    v[a] -= d * n[0];
    v[a + 1] -= d * n[1];
    v[a + 2] -= d * n[2];
    this.basis(i);
    const s2 = this.r[1] < 0 ? 1 : -1;
    if (Math.abs(this.r[1]) > 0.12) {
      this.hide[i] |= s2 > 0 ? 1 << PART.WING_R | 1 << PART.FLAP_R : 1 << PART.WING_L | 1 << PART.FLAP_L;
      this.chunk(i, s2 > 0 ? PART.WING_R : PART.WING_L, 0.3, 24, true);
    }
    this.spin[a] = 0;
    this.spin[a + 1] = s2 * -1.5;
    this.spin[a + 2] = -s2 * (0.6 + Math.random());
    this.hooks.sound("scrape", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (i === 0) {
      this.shake = 1.3;
      this.hooks.net(["die", 0, s2, "skid"]);
    }
  }
  skid(i, dt) {
    const a = i * 3, p = this.pos, v = this.vel, om = this.om, V = Math.max(1, this.tas[i]);
    this.dieT[i] -= dt;
    const k = Math.max(0, 1 - 52 * dt / V);
    v[a] *= k;
    v[a + 2] *= k;
    v[a + 1] -= G * dt;
    p[a] += v[a] * dt;
    p[a + 1] += v[a + 1] * dt;
    p[a + 2] += v[a + 2] * dt;
    const g = this.ground(p[a], p[a + 2]);
    om[a] += (Math.random() - 0.5) * 9 * dt;
    om[a + 1] += this.spin[a + 1] * dt;
    om[a + 2] += this.spin[a + 2] * dt * 3;
    if (p[a + 1] < g + 1.3) {
      this.normal(p[a], p[a + 2]);
      const n = this.nrm, d = v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2];
      if (d < 0) {
        v[a] -= d * n[0] * 1.3;
        v[a + 1] -= d * n[1] * 1.3;
        v[a + 2] -= d * n[2] * 1.3;
      }
      p[a + 1] = g + 1.3;
      const l = 1 / V;
      this.fx.sparks(p[a], g + 0.5, p[a + 2], v[a] * 0.75, 6, v[a + 2] * 0.75, 6, 42);
      for (let q = this.fx.n(1.5); q > 0; q--) this.fx.dust(p[a], g, p[a + 2], v[a] * 2, v[a + 2] * 2, this.dustC, 1, false);
      if ((this.tick & 3) === 0) this.fx.scar(p[a], g, p[a + 2], v[a] * l, v[a + 2] * l, V * 0.085 + 4, 4.5, 1);
      if (i === 0) this.shake = Math.max(this.shake, 0.55);
    }
    qstep(this.q, i * 4, om[a], om[a + 1], om[a + 2], dt);
    if ((this.tick & 1) === 0) this.fx.burn(p[a], p[a + 1] + 1, p[a + 2], v[a], v[a + 1], v[a + 2], 0.6);
    this.air(p[a + 1]);
    if (this.dieT[i] <= 0 || V < 24 || this.h(p[a], p[a + 2]) < 0) {
      this.st[i] = ST.DYING;
      this.normal(p[a], p[a + 2]);
      this.groundImpact(i);
    }
  }
  waterSkip(i) {
    const a = i * 3, p = this.pos, v = this.vel;
    this.crashed(i, "clipped the water");
    this.fx.waterColumn(p[a], p[a + 2], 0.55, v[a] * 0.3, v[a + 2] * 0.3);
    p[a + 1] = 2.4;
    v[a] *= 0.7;
    v[a + 2] *= 0.7;
    v[a + 1] = Math.abs(v[a + 1]) * 0.3 + 9 + Math.random() * 6;
    this.st[i] = ST.DYING;
    this.hull[i] = 0;
    this.dieT[i] = 2.6;
    const s2 = Math.random() < 0.5 ? -1 : 1;
    this.hide[i] |= s2 > 0 ? 1 << PART.STAB_R : 1 << PART.STAB_L;
    this.chunk(i, s2 > 0 ? PART.STAB_R : PART.STAB_L, 0.4, 18, false);
    this.spin[a] = 2.6;
    this.spin[a + 1] = s2 * 1.5;
    this.spin[a + 2] = s2 * 4.5;
    this.hooks.sound("splash", p[a], 0, p[a + 2], 0.8);
    if (i === 0) {
      this.shake = 1.4;
      this.hooks.net(["die", 0, s2, "skip"]);
    }
  }
  waterPlunge(i) {
    const a = i * 3, p = this.pos, v = this.vel;
    this.crashed(i, "went into the water");
    this.fx.waterColumn(p[a], p[a + 2], 1.45, v[a] * 0.1, v[a + 2] * 0.1);
    this.fx.explosion(p[a], 4, p[a + 2], v[a] * 0.12, 9, v[a + 2] * 0.12, 0.5);
    this.breakup(i, 0, 1, 0, 0.3);
    for (let k = this.fx.n(7); k > 0; k--) this.fx.add(PT.FIRE, p[a] + (Math.random() - 0.5) * 34, 1, p[a + 2] + (Math.random() - 0.5) * 34, 0, 1.5, 0, 1.4 + Math.random() * 1.5, 3, 7, 1, 1, 1, 0.8, 1, 1);
    this.hooks.sound("splash", p[a], 0, p[a + 2], 1.4);
    if (this.near(i) < 1e3) this.shake = Math.max(this.shake, 1.2);
    p[a + 1] = 1.5;
    this.tell(i, 2);
    this.endLife(i, i === 0 ? 3 : 7);
  }
  // ── weapons ────────────────────────────────────────────────────────────────
  damage(i, amt, by, why, x, z) {
    if (this.st[i] !== ST.FLY || this.inv[i] > 0) return;
    if (i === 0 && this.orbit && this.calm > 3) return;
    if (i === 0 || by === 0) this.calm = 0;
    if (this.kind[i] === KIND.REMOTE || !this.isHost && i > 0) {
      if (by === 0 || this.isHost) this.hooks.net(["hit", this.netId[i], Math.round(amt), why, by === 0 ? 0 : this.netId[by]]);
      this.hurtT[i] = 0;
      return;
    }
    this.hull[i] -= amt / this.pf[i * PZ + PF.HULL];
    this.hurtT[i] = 0;
    if (i === 0) {
      this.hitT = 0;
      this.hitDir = Math.atan2(wrapD(x - this.pos[0]), -wrapD(z - this.pos[2]));
      this.shake = Math.max(this.shake, Math.min(1, amt / 22));
      this.hooks.sound("hit", 0, 0, 0);
    }
    if (this.hull[i] <= 0) this.kill(i, by, why);
  }
  /** Closest hostile to the boresight, IR lock progress, trigger and countermeasures. */
  weapons(i, dt) {
    const a = i * 3, p = this.pos;
    this.gunT[i] += dt;
    this.mslT[i] += dt;
    this.flrT[i] += dt;
    if (this.st[i] !== ST.FLY) return;
    const f0 = i * PZ, pf = this.pf, all = fullRails(pf, f0);
    if (this.msl[i] !== all && this.mslT[i] > 8) {
      for (let k = 0; k < 8; k++) if (all >> k & 1) {
        if (!(this.msl[i] >> k & 1)) {
          this.msl[i] |= 1 << k;
          break;
        }
      }
      this.mslT[i] = 0;
      if (i === 0) this.hooks.sound("arm", 0, 0, 0);
    }
    if (this.flares[i] < pf[f0 + PF.FLR] && this.flrT[i] > pf[f0 + PF.FLRT]) {
      this.flares[i]++;
      this.flrT[i] = 0;
    }
    if (this.gunT[i] > 3 && this.ammo[i] < pf[f0 + PF.AMMO]) this.ammo[i] = Math.min(pf[f0 + PF.AMMO], this.ammo[i] + 2);
    const shoot = this.firing[i] === 1 && this.ammo[i] > 0 && !this.jam[i];
    this.gunH[i] = clamp(this.gunH[i] + (shoot ? 1 / pf[f0 + PF.HEAT] : -0.3 * pf[f0 + PF.COOL]) * dt, 0, 1);
    if (this.gunH[i] >= 1 && !this.jam[i]) {
      this.jam[i] = 1;
      if (i === 0) this.hooks.flash("GUN HOT");
    } else if (this.jam[i] && this.gunH[i] < 0.42) this.jam[i] = 0;
    if ((this.tick + i) % 6 === 0) this.seek(i, dt * 6);
    if (shoot) {
      this.basis(i);
      const f = this.f, u = this.u, r = this.r, v = this.vel;
      this.ammo[i]--;
      this.gunT[i] = 0;
      let dx = f[0], dy = f[1], dz = f[2];
      const t = this.tgt[i];
      if (t >= 0 && this.solve(i, t)) {
        const s2 = this.aim, c = dx * s2[0] + dy * s2[1] + dz * s2[2], lim = i === 0 ? 0.9991 : 0.99925;
        if (c > lim) {
          dx = s2[0];
          dy = s2[1];
          dz = s2[2];
        } else if (c > 0.9975) {
          dx += (s2[0] - dx) * 0.4;
          dy += (s2[1] - dy) * 0.4;
          dz += (s2[2] - dz) * 0.4;
        }
      }
      const sp = i === 0 ? 26e-4 : 35e-4 + (1 - this.skill[i]) * 6e-3, x = p[a] + f[0] * 8 + r[0] * 0.95 + u[0] * 0.3, y = p[a + 1] + f[1] * 8 + r[1] * 0.95 + u[1] * 0.3, z = p[a + 2] + f[2] * 8 + r[2] * 0.95 + u[2] * 0.3;
      dx += (Math.random() - 0.5) * sp;
      dy += (Math.random() - 0.5) * sp;
      dz += (Math.random() - 0.5) * sp;
      const o = this.bh * BS, b2 = this.bul;
      this.bh = (this.bh + 1) % NB2;
      b2[o] = x;
      b2[o + 1] = y;
      b2[o + 2] = z;
      b2[o + 3] = v[a] + dx * 1050;
      b2[o + 4] = v[a + 1] + dy * 1050;
      b2[o + 5] = v[a + 2] + dz * 1050;
      b2[o + 6] = 2.1;
      b2[o + 7] = i;
      b2[o + 8] = i === 0 ? 4.6 : 2 + this.skill[i] * 1.7;
      this.fx.add(PT.GLOW, x, y, z, v[a], v[a + 1], v[a + 2], 0.045, 2.6 + Math.random() * 1.6, 1.4, 1, 0.8, 0.45, 0.95);
      if ((this.tick & 3) === 0) this.fx.light(x, y, z, 3, 2, 0.9, 30, 0.06);
      if (i === 0) this.calm = 0;
      if ((this.tick & 7) === 0 && i > 0) this.hooks.sound("gun", x, y, z, 0.7);
    }
  }
  aim = new Float64Array(4);
  /** Lead solution with projectile drag and drop: unit direction in aim[0..2], time in aim[3]. */
  solve(i, t) {
    const a = i * 3, b2 = t * 3, p = this.pos, v = this.vel, dx = wrapD(p[b2] - p[a]), dy = p[b2 + 1] - p[a + 1], dz = wrapD(p[b2 + 2] - p[a + 2]);
    const rx = v[b2] - v[a], ry = v[b2 + 1] - v[a + 1], rz = v[b2 + 2] - v[a + 2];
    let T = Math.sqrt(dx * dx + dy * dy + dz * dz) / 1050, X = 0, Y = 0, Z = 0;
    if (T > 2.2) return false;
    for (let k = 0; k < 4; k++) {
      X = dx + rx * T;
      Y = dy + ry * T + 4.905 * T * T;
      Z = dz + rz * T;
      const R = Math.sqrt(X * X + Y * Y + Z * Z);
      T = (Math.exp(42e-5 * R) - 1) / (42e-5 * 1050 * 1.12);
    }
    const l = 1 / Math.sqrt(X * X + Y * Y + Z * Z);
    this.aim[0] = X * l;
    this.aim[1] = Y * l;
    this.aim[2] = Z * l;
    this.aim[3] = T;
    return true;
  }
  hostile(i, j) {
    return i !== j && !(this.team[i] === 0 && this.team[j] === 0) && !(this.team[i] === 1 && this.team[j] === 1);
  }
  /** Heat seen by a seeker: hot from behind and in burner, cold from the front. */
  heat(j, dx, dy, dz) {
    qrot(this.q, j * 4, 0, 0, -1, this.t3, 6);
    const l = 1 / Math.max(1, Math.sqrt(dx * dx + dy * dy + dz * dz)), c = (this.t3[6] * dx + this.t3[7] * dy + this.t3[8] * dz) * l;
    return (0.28 + 0.72 * smooth(-0.5, 0.75, c)) * (0.6 + this.spool[j] * 0.4 + this.ab[j] * 1.1) * this.pf[j * PZ + PF.IR];
  }
  seek(i, dt) {
    const p = this.pos, a = i * 3;
    qrot(this.q, i * 4, 0, 0, -1, this.t3, 0);
    const fx = this.t3[0], fy = this.t3[1], fz = this.t3[2];
    let best = -1, bs = 0.86, bh = 0;
    for (let j = 0; j < MJ; j++) {
      if (this.st[j] !== ST.FLY || !this.hostile(i, j) || this.inv[j] > 1 || this.paused[j] && this.hurtT[j] > 3) continue;
      const b4 = j * 3, dx2 = wrapD(p[b4] - p[a]), dy2 = p[b4 + 1] - p[a + 1], dz2 = wrapD(p[b4 + 2] - p[a + 2]), d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2 + dz2 * dz2);
      if (d2 > 7600) continue;
      const c2 = (dx2 * fx + dy2 * fy + dz2 * fz) / d2, s2 = c2 - d2 * 12e-6 + (j === this.tgt[i] ? 0.02 : 0);
      if (c2 > 0.86 && s2 > bs) {
        bs = s2;
        best = j;
        bh = this.heat(j, dx2, dy2, dz2);
      }
    }
    if (best !== this.tgt[i]) {
      this.tgt[i] = best;
      this.lock[i] = Math.min(this.lock[i], 0.15);
    }
    if (best < 0) {
      this.lock[i] = Math.max(0, this.lock[i] - dt * 1.4);
      return;
    }
    const b2 = best * 3, dx = wrapD(p[b2] - p[a]), dy = p[b2 + 1] - p[a + 1], dz = wrapD(p[b2 + 2] - p[a + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz), c = (dx * fx + dy * fy + dz * fz) / d;
    const w = this.env.w, wx = 1 - 0.3 * Math.max(w.storm, w.rain) - 0.35 * this.cloudAt(p[a] + dx * 0.5, p[a + 1] + dy * 0.5, p[a + 2] + dz * 0.5);
    this.los[i] = this.clear(p[a], p[a + 1], p[a + 2], dx, dy, dz) ? 1 : 0;
    const reach = 6200 * Math.sqrt(bh) * wx, sig = this.pf[best * PZ + PF.SIG], raw = bh / this.pf[best * PZ + PF.IR];
    if (this.los[i] && c > 0.93 && d < reach && d > 260) this.lock[i] = Math.min(1, this.lock[i] + dt * (0.24 + 0.62 * raw) * sig * (i === 0 ? 1.15 : 0.42 + this.skill[i] * 0.4));
    else this.lock[i] = Math.max(0, this.lock[i] - dt * (this.los[i] ? 0.8 : 2.5));
  }
  fireMissile(i, tgt = this.lock[i] >= 1 ? this.tgt[i] : -1, id = 0) {
    if (this.st[i] !== ST.FLY || !this.msl[i]) return false;
    let k = -1;
    for (let q = 0; q < 8; q++) if (this.msl[i] >> q & 1) {
      k = q;
      break;
    }
    let m = -1;
    for (let q = 0; q < NM; q++) if (this.mis[q * MS + MF.LIVE] === 0) {
      m = q;
      break;
    }
    if (m < 0) return false;
    this.msl[i] &= ~(1 << k);
    this.mslT[i] = Math.min(this.mslT[i], 0);
    const o = m * MS, a = i * 3, r = JETS[this.kits[i].jet].rails[k], M = this.mis, t = this.t3;
    qrot(this.q, i * 4, r[0], r[1], r[2], t);
    this.basis(i);
    for (let q = 0; q < 3; q++) {
      M[o + q] = M[o + MF.P + q] = this.pos[a + q] + t[q];
      M[o + 3 + q] = this.vel[a + q] + this.f[q] * 22 - this.u[q] * 5;
    }
    for (let q = 0; q < 4; q++) M[o + MF.Q + q] = this.q[i * 4 + q];
    M[o + MF.AGE] = 0;
    M[o + MF.LIVE] = 1;
    M[o + MF.OWN] = i;
    M[o + MF.TGT] = tgt;
    M[o + MF.FL] = -1;
    M[o + MF.LOST] = tgt < 0 ? 1 : 0;
    M[o + MF.ID] = id || (this.mid = this.mid % 6e4 + 1);
    this.fx.add(PT.GLOW, M[o], M[o + 1], M[o + 2], this.vel[a], this.vel[a + 1], this.vel[a + 2], 0.18, 5, 12, 1, 0.75, 0.4, 1);
    this.hooks.sound("launch", M[o], M[o + 1], M[o + 2]);
    if (i === 0) {
      this.calm = 0;
      this.hooks.net(["msl", M[o + MF.ID], tgt >= 0 ? this.netId[tgt] : 0]);
    } else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bmsl", this.netId[i], tgt >= 0 ? tgt === 0 ? -1 : this.netId[tgt] : 0]);
    return true;
  }
  dropFlares(i) {
    if (this.st[i] !== ST.FLY || this.flares[i] <= 0) return false;
    this.flares[i]--;
    this.flrT[i] = 0;
    this.basis(i);
    const a = i * 3, v = this.vel, u = this.u, r = this.r, f = this.f;
    for (let k = 0; k < 8; k++) {
      const o = this.fh * FS, s2 = k & 1 ? 1 : -1, q = 16 + (k >> 1) * 7;
      this.fh = (this.fh + 1) % NF;
      for (let c = 0; c < 3; c++) {
        this.flr[o + c] = this.pos[a + c] - f[c] * (5 + k * 1.2);
        this.flr[o + 3 + c] = v[a + c] * 0.93 - u[c] * (16 + Math.random() * 9) + r[c] * s2 * q * 0.75 - f[c] * k * 5;
      }
      this.flr[o + 6] = 3.4 + Math.random() * 0.7;
      this.flr[o + 7] = i;
    }
    this.hooks.sound("flare", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (i === 0) this.hooks.net(["flr"]);
    else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bflr", this.netId[i]]);
    return true;
  }
  barrelRoll(i, dir) {
    if (this.st[i] !== ST.FLY || this.rollT[i] > 0) return;
    this.rollT[i] = 0.92;
    this.rollDir[i] = dir >= 0 ? 1 : -1;
    this.hooks.sound("roll", this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
  }
  bullets(dt) {
    const b2 = this.bul, p = this.pos;
    for (let k = 0, o = 0; k < NB2; k++, o += BS) {
      if (b2[o + 6] <= 0) continue;
      b2[o + 6] -= dt;
      const v = Math.sqrt(b2[o + 3] * b2[o + 3] + b2[o + 4] * b2[o + 4] + b2[o + 5] * b2[o + 5]), d = 1 - 42e-5 * v * dt;
      b2[o + 3] *= d;
      b2[o + 4] = b2[o + 4] * d - G * dt;
      b2[o + 5] *= d;
      const x0 = b2[o], y0 = b2[o + 1], z0 = b2[o + 2], sx = b2[o + 3] * dt, sy = b2[o + 4] * dt, sz = b2[o + 5] * dt;
      b2[o] += sx;
      b2[o + 1] += sy;
      b2[o + 2] += sz;
      const own = b2[o + 7], l2 = sx * sx + sy * sy + sz * sz;
      for (let j = 0; j < MJ; j++) {
        if (this.st[j] !== ST.FLY || !this.hostile(own, j)) continue;
        const a = j * 3, dx = wrapD(p[a] - x0), dy = p[a + 1] - y0, dz = wrapD(p[a + 2] - z0);
        let t = (dx * sx + dy * sy + dz * sz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = dx - sx * t, ey = dy - sy * t, ez = dz - sz * t;
        if (ex * ex + ey * ey + ez * ez < 44) {
          b2[o + 6] = 0;
          this.fx.sparks(p[a] - ex * 0.4, p[a + 1] - ey * 0.4, p[a + 2] - ez * 0.4, this.vel[a] + b2[o + 3] * 0.06, this.vel[a + 1], this.vel[a + 2] + b2[o + 5] * 0.06, 7, 70);
          if (own === 0) this.hooks.sound("ping", 0, 0, 0);
          this.damage(j, b2[o + 8], own, "gun", x0, z0);
          break;
        }
      }
      if (b2[o + 6] > 0 && (k + this.tick) % 2 === 0) {
        const g = this.h(b2[o], b2[o + 2]);
        if (b2[o + 1] < Math.max(0, g)) {
          b2[o + 6] = 0;
          if (this.near(own) < 1e9) this.fx.impact(b2[o], Math.max(0, g), b2[o + 2], g < 0, this.dustC);
        }
      }
    }
  }
  missiles(dt) {
    const M = this.mis, p = this.pos, vj = this.vel;
    for (let k = 0, o = 0; k < NM; k++, o += MS) {
      if (M[o + MF.LIVE] === 0) continue;
      const age = M[o + MF.AGE] += dt, burn = age > 0.12 && age < 3.1;
      M[o + MF.P] = M[o];
      M[o + MF.P + 1] = M[o + 1];
      M[o + MF.P + 2] = M[o + 2];
      let vx = M[o + 3], vy = M[o + 4], vz = M[o + 5], v = Math.sqrt(vx * vx + vy * vy + vz * vz);
      const ux = vx / v, uy = vy / v, uz = vz / v, own = M[o + MF.OWN], tg = M[o + MF.TGT], fl = M[o + MF.FL];
      let lat = 0, d = 1e9;
      if (M[o + MF.LOST] === 0 && tg >= 0) {
        const T = fl >= 0 ? this.flr : p, V = fl >= 0 ? this.flr : vj, a = fl >= 0 ? fl * FS : tg * 3, b2 = fl >= 0 ? a + 3 : a;
        const rx = wrapD(T[a] - M[o]), ry = T[a + 1] - M[o + 1], rz = wrapD(T[a + 2] - M[o + 2]);
        d = Math.sqrt(rx * rx + ry * ry + rz * rz);
        const wx = V[b2] - vx, wy = V[b2 + 1] - vy, wz = V[b2 + 2] - vz, id = 1 / Math.max(1, d), vc = -(rx * wx + ry * wy + rz * wz) * id;
        const ox = (ry * wz - rz * wy) * id * id, oy = (rz * wx - rx * wz) * id * id, oz = (rx * wy - ry * wx) * id * id, K = 4 * Math.max(120, vc);
        let ax = K * (oy * rz - oz * ry) * id, ay = K * (oz * rx - ox * rz) * id + G, az = K * (ox * ry - oy * rx) * id;
        const lim = 34 * G * Math.min(1, (v / 520) ** 2), m = Math.sqrt(ax * ax + ay * ay + az * az);
        if (m > lim) {
          const s2 = lim / m;
          ax *= s2;
          ay *= s2;
          az *= s2;
        }
        lat = Math.min(m, lim);
        if (age > 0.25) {
          vx += ax * dt;
          vy += ay * dt;
          vz += az * dt;
        }
        if ((ux * rx + uy * ry + uz * rz) * id < 0.42 && age > 0.6) M[o + MF.LOST] = 1;
        if (fl >= 0 ? this.flr[a + 6] <= 0 : this.st[tg] !== ST.FLY) {
          if (fl >= 0) {
            M[o + MF.FL] = -1;
            M[o + MF.LOST] = 1;
          } else M[o + MF.LOST] = 1;
        }
        if (fl < 0 && (this.tick + k & 3) === 0) {
          const ht = this.heat(tg, rx, ry, rz) / (d * d);
          for (let q = 0; q < NF; q++) {
            const f = q * FS;
            if (this.flr[f + 6] < 0.4) continue;
            const fx = wrapD(this.flr[f] - M[o]), fy = this.flr[f + 1] - M[o + 1], fz = wrapD(this.flr[f + 2] - M[o + 2]), fd = Math.sqrt(fx * fx + fy * fy + fz * fz);
            if ((ux * fx + uy * fy + uz * fz) / fd < 0.8 || fd > 2600) continue;
            const s2 = 2.1 * Math.min(1, this.flr[f + 6] / 2) / (fd * fd);
            if (s2 > ht && Math.random() < 0.085 * (1 + Math.min(1.5, Math.abs(this.nz[tg]) / 5)) * (this.ab[tg] > 0.4 ? 0.55 : 1.2)) {
              M[o + MF.FL] = q;
              if (tg === 0) {
                this.evadeT = 0;
                this.hooks.flash("DECOYED");
              }
              break;
            }
          }
        }
        if (fl < 0) {
          if (tg === 0) {
            this.inbound++;
            if (d < this.inboundDist) this.inboundDist = d;
            this.calm = 0;
          }
          if (this.rollT[tg] > 0.12 && this.rollT[tg] < 0.8 && d < 430 && d > 25 && vc > 0) {
            M[o + MF.LOST] = 1;
            if (tg === 0) {
              this.evadeT = 0;
              this.hooks.flash("+EVADE");
              this.hooks.sound("evade", 0, 0, 0);
            }
          }
          const pass = vc < 0 && d < 30;
          if (d < 11 || pass) {
            this.damage(tg, d < 13 ? 58 : clamp(58 * (1 - (d - 13) / 22), 10, 58), own, "missile", M[o], M[o + 2]);
            this.burst(o);
            continue;
          }
        } else if (d < 14) {
          this.burst(o);
          continue;
        }
      } else vy -= G * dt * 0.4;
      v = Math.sqrt(vx * vx + vy * vy + vz * vz);
      this.air(M[o + 1]);
      const acc = (burn ? 238 : 0) - 62e-6 * v * v * (this.rho / 1.225) - lat * 0.13, nv = Math.max(60, v + acc * dt) / v;
      vx *= nv;
      vy *= nv;
      vz *= nv;
      M[o + 3] = vx;
      M[o + 4] = vy;
      M[o + 5] = vz;
      M[o] += vx * dt;
      M[o + 1] += vy * dt;
      M[o + 2] += vz * dt;
      qeuler(M, o + MF.Q, Math.atan2(vx, -vz), Math.asin(clamp(vy / Math.max(1, v), -1, 1)), age * 2);
      if (burn && this.fx.n(1.5) > 0) {
        const c = 0.72 + Math.random() * 0.15;
        this.fx.add(PT.SMOKE, M[o] - ux * 3, M[o + 1] - uy * 3, M[o + 2] - uz * 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 4.5 + Math.random() * 2.5, 1.1, 8, c, c, c, 0.5, 0.7, 0.25);
      }
      const g = this.h(M[o], M[o + 2]);
      if (M[o + 1] < Math.max(0, g)) {
        if (g < 0) this.fx.waterColumn(M[o], M[o + 2], 0.4);
        else this.fx.groundBlast(M[o], g, M[o + 2], this.dustC, 0.3);
        this.burst(o);
        continue;
      }
      if (age > 15 || age > 4 && v < 190) this.burst(o);
    }
  }
  burst(o) {
    const M = this.mis;
    M[o + MF.LIVE] = 0;
    this.fx.explosion(M[o], M[o + 1], M[o + 2], M[o + 3] * 0.15, M[o + 4] * 0.15, M[o + 5] * 0.15, 0.42);
    this.hooks.sound("burst", M[o], M[o + 1], M[o + 2]);
  }
  flareStep(dt) {
    const f = this.flr;
    for (let k = 0, o = 0; k < NF; k++, o += FS) {
      if (f[o + 6] <= 0) continue;
      f[o + 6] -= dt;
      const d = 1 / (1 + 0.85 * dt);
      f[o + 3] *= d;
      f[o + 4] = f[o + 4] * d - 7 * dt;
      f[o + 5] *= d;
      f[o] += f[o + 3] * dt;
      f[o + 1] += f[o + 4] * dt;
      f[o + 2] += f[o + 5] * dt;
      if ((this.tick + k & 3) === 0 && this.fx.n(1) > 0) this.fx.add(PT.SMOKE, f[o], f[o + 1], f[o + 2], (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 2.2 + Math.random() * 1.4, 0.8, 6, 0.86, 0.87, 0.9, 0.42, 1, 0.6);
      if (f[o + 1] < this.ground(f[o], f[o + 2])) f[o + 6] = 0;
    }
  }
  debris(dt) {
    const d = this.deb;
    for (let k = 0, o = 0; k < ND; k++, o += DS) {
      if (d[o + 14] <= 0) continue;
      d[o + 14] -= dt;
      const seat = d[o + 13] === 100, age = d[o + 17] - d[o + 14];
      const v = Math.sqrt(d[o + 3] ** 2 + d[o + 4] ** 2 + d[o + 5] ** 2), c = seat ? age > 1.5 ? 0.05 : 16e-4 : 32e-4, k2 = 1 / (1 + c * v * dt);
      d[o + 3] *= k2;
      d[o + 4] = d[o + 4] * k2 - G * dt + (seat && age < 0.42 ? 118 * dt : 0) + (seat && age > 1.5 ? 6.5 * dt : 0);
      d[o + 5] *= k2;
      d[o] += d[o + 3] * dt;
      d[o + 1] += d[o + 4] * dt;
      d[o + 2] += d[o + 5] * dt;
      if (seat) {
        if (age < 0.42) this.fx.add(PT.FIRE, d[o], d[o + 1] - 1, d[o + 2], d[o + 3] * 0.6, d[o + 4] * 0.4 - 20, d[o + 5] * 0.6, 0.25, 0.7, 1.7, 1, 1, 1, 1, 1, 0);
        if (d[o + 1] < this.ground(d[o], d[o + 2])) d[o + 14] = 0;
        continue;
      }
      const g = this.h(d[o], d[o + 2]), gy = Math.max(0, g);
      if (d[o + 1] < gy + 0.6) {
        if (g < 0) {
          this.fx.impact(d[o], 0, d[o + 2], true, this.dustC);
          d[o + 14] = 0;
          continue;
        }
        this.normal(d[o], d[o + 2]);
        const n = this.nrm, q = d[o + 3] * n[0] + d[o + 4] * n[1] + d[o + 5] * n[2];
        if (q < 0) {
          for (let c2 = 0; c2 < 3; c2++) d[o + 3 + c2] = (d[o + 3 + c2] - 1.42 * q * n[c2]) * 0.62;
          for (let c2 = 0; c2 < 3; c2++) d[o + 10 + c2] *= -0.6;
          if (q < -14) this.fx.impact(d[o], gy, d[o + 2], false, this.dustC);
        }
        d[o + 1] = gy + 0.6;
      }
      qstep(d, o + 6, d[o + 10], d[o + 11], d[o + 12], dt);
      if (d[o + 15] > 0 && (this.tick + k & 1) === 0) this.fx.burn(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 15] * Math.max(0, 1 - age / 4), 0.8);
    }
  }
  // ── remote aircraft: dead reckoning with smooth correction ─────────────────
  /** Latest network state per slot: x y z vx vy vz qx qy qz qw age */
  net = new Float64Array(MJ * 11);
  remote(i, dt) {
    const o = i * 11, n = this.net, a = i * 3, b2 = i * 4, p = this.pos, v = this.vel;
    n[o + 10] += dt;
    if (this.st[i] === ST.DYING) {
      this.dieT[i] -= dt;
      if (this.dieT[i] < -6) this.st[i] = ST.OFF;
    }
    const lead = Math.min(0.5, n[o + 10]);
    const tx = n[o] + n[o + 3] * lead, ty = n[o + 1] + n[o + 4] * lead, tz = n[o + 2] + n[o + 5] * lead;
    const ex = wrapD(tx - p[a]), ey = ty - p[a + 1], ez = wrapD(tz - p[a + 2]), e = Math.sqrt(ex * ex + ey * ey + ez * ez), k = e > 400 ? 1 : ease(7, dt);
    p[a] += v[a] * dt + ex * k;
    p[a + 1] += v[a + 1] * dt + ey * k;
    p[a + 2] += v[a + 2] * dt + ez * k;
    if (k === 1) {
      this.ppos[a] = p[a];
      this.ppos[a + 1] = p[a + 1];
      this.ppos[a + 2] = p[a + 2];
    }
    const kv = ease(9, dt);
    for (let c = 0; c < 3; c++) v[a + c] += (n[o + 3 + c] - v[a + c]) * kv;
    const kq = ease(12, dt), dq = this.q[b2] * n[o + 6] + this.q[b2 + 1] * n[o + 7] + this.q[b2 + 2] * n[o + 8] + this.q[b2 + 3] * n[o + 9], s2 = dq < 0 ? -1 : 1;
    let l = 0;
    for (let c = 0; c < 4; c++) {
      this.q[b2 + c] += (n[o + 6 + c] * s2 - this.q[b2 + c]) * kq;
      l += this.q[b2 + c] ** 2;
    }
    l = 1 / Math.sqrt(l || 1);
    for (let c = 0; c < 4; c++) this.q[b2 + c] *= l;
    this.ab[i] += ((this.cAB[i] ? 1 : 0) - this.ab[i]) * ease(6, dt);
    this.brake[i] += ((this.cB[i] ? 1 : 0) - this.brake[i]) * ease(6, dt);
    this.spool[i] = 0.75;
    if (this.firing[i] && this.st[i] === ST.FLY) {
      this.basis(i);
      const q = this.bh * BS, B = this.bul, f = this.f;
      this.bh = (this.bh + 1) % NB2;
      for (let c = 0; c < 3; c++) {
        B[q + c] = p[a + c] + f[c] * 8;
        B[q + 3 + c] = v[a + c] + f[c] * 1050 + (Math.random() - 0.5) * 4;
      }
      B[q + 6] = 1.6;
      B[q + 7] = i;
      B[q + 8] = 0;
      if ((this.tick & 7) === 0) this.hooks.sound("gun", p[a], p[a + 1], p[a + 2], 0.7);
    }
  }
};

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
  locate(climate, x, z) {
    const u = wrapW(x) / WORLD * CL, v = wrapW(z) / WORLD * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m = CL - 1;
    const a = ((j & m) * CL + (i & m)) * CLW, b2 = ((j & m) * CL + (i + 1 & m)) * CLW, c = ((j + 1 & m) * CL + (i & m)) * CLW, d = ((j + 1 & m) * CL + (i + 1 & m)) * CLW;
    let s2 = 0;
    for (let k = 0; k < NB; k++) {
      const w = (climate[a + k] * (1 - fu) + climate[b2 + k] * fu) * (1 - fv) + (climate[c + k] * (1 - fu) + climate[d + k] * fu) * fv;
      this.biome[k] = w;
      s2 += w;
    }
    for (let k = 0; k < NB; k++) this.biome[k] /= s2 || 1;
    this.humidity = clamp(blend(this.biome, BF.HUM) + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + NB] * (1 - fu) + climate[b2 + NB] * fu) * (1 - fv) + (climate[c + NB] * (1 - fu) + climate[d + NB] * fu) * fv) / 255;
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
    const g = lum(s2.amb), ds = 0.7 * oc;
    p[P.LD] = dir[0];
    p[P.LD + 1] = dir[1];
    p[P.LD + 2] = dir[2];
    const fl = this.flash;
    for (let k = 0; k < 3; k++) {
      p[P.LC + k] = s2.sun[k] * ex * (1 - 0.3 * over);
      p[P.AM + k] = (s2.amb[k] * (1 - ds) + g * [0.97, 1, 1.04][k] * ds) * ex * dim * 1.86 + fl * [0.62, 0.68, 0.85][k];
      p[P.AG + k] = (s2.sun[k] * Math.max(0, dir[1]) + s2.amb[k]) * 0.16 * ex;
      p[P.CC + k] = s2.cloudSun[k] * ex;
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
      p[P.DC + k] = s2.sun[k] * ex * dk;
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

// ../../../home/user/sandbox/src/game/livery.ts
var S2 = 36.571;
var rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
var field = null;
function noise() {
  if (field) return field;
  const f = new Float32Array(65536), r = mulberry(77);
  for (const [n, a] of [[8, 0.5], [16, 0.3], [32, 0.2]]) {
    const g = Float32Array.from({ length: n * n }, r), k = n / 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = x * k, v = y * k, i = u | 0, j = v | 0, e = u - i, h = v - j, p = e * e * (3 - 2 * e), q = h * h * (3 - 2 * h), A2 = g[j * n + i], B = g[j * n + (i + 1) % n], C = g[(j + 1) % n * n + i], D = g[(j + 1) % n * n + (i + 1) % n];
      f[y * 256 + x] += a * (A2 + (B - A2) * p + (C + (D - C) * p - A2 - (B - A2) * p) * q);
    }
  }
  return field = f;
}
var at = (f, x, y) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b2 = y - j, u = i & 255, v = i + 1 & 255, p = (j & 255) << 8, q = (j + 1 & 255) << 8, s2 = f[p | u] + (f[p | v] - f[p | u]) * a;
  return s2 + (f[q | u] + (f[q | v] - f[q | u]) * a - s2) * b2;
};
var hash = (a, b2) => {
  let h = Math.imul(a * 374761393 + b2 * 668265263, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1911520717);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
var DIGIT = [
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
function paintLivery(kit2, A2 = 1024) {
  const L = LIVERIES[kit2.livery], G2 = GEO[kit2.jet], J = JETS[kit2.jet], type = kit2.jet, d = new Uint8ClampedArray(A2 * A2 * 4), k = A2 / 1024, sc = S2 * k, H = A2 / 2, rows = Math.floor(706 * k), nf = noise(), C = L.c.map(rgb), belly = rgb(L.belly), nose = rgb(L.nose), rnd2 = mulberry(100 + kit2.livery * 7 + type), W = G2.wing, st = G2.stab;
  const wide = atlasX(type, W.t[0]);
  const poly = (p, c, a, q = 1, x0 = 0, x1 = A2, y02 = 0, y1 = A2) => {
    let l = 1e9, r = -1e9, t = 1e9, b2 = -1e9, ar = 0;
    const n4 = p.length;
    for (let i = 0; i < n4; i += 2) {
      l = Math.min(l, p[i]);
      r = Math.max(r, p[i]);
      t = Math.min(t, p[i + 1]);
      b2 = Math.max(b2, p[i + 1]);
      const j = (i + 2) % n4;
      ar += p[i] * p[j + 1] - p[j] * p[i + 1];
    }
    const E = [], sg = ar < 0 ? -1 : 1;
    for (let i = 0; i < n4; i += 2) {
      const j = (i + 2) % n4, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], m2 = sg / (Math.hypot(dx, dy) || 1);
      E.push(-dy * m2, dx * m2, (dy * p[i] - dx * p[i + 1]) * m2);
    }
    for (let y = Math.max(y02, Math.floor(t)); y <= Math.min(y1 - 1, Math.ceil(b2)); y++) {
      let xl = Math.max(x0, Math.floor(l)), xr = Math.min(x1 - 1, Math.ceil(r));
      for (let i = 0; i < E.length; i += 3) {
        const e = E[i], w = -(E[i + 1] * (y + 0.5) + E[i + 2] + 0.5);
        if (e > 1e-6) xl = Math.max(xl, Math.floor(w / e - 0.5));
        else if (e < -1e-6) xr = Math.min(xr, Math.ceil(w / e - 0.5));
        else if (w > 0) xr = -1;
      }
      for (let x = xl; x <= xr; x++) {
        let m2 = 1;
        for (let i = 0; i < E.length; i += 3) {
          const v = E[i] * (x + 0.5) + E[i + 1] * (y + 0.5) + E[i + 2] + 0.5;
          if (v < m2) {
            m2 = v;
            if (m2 <= 0) break;
          }
        }
        if (m2 <= 0) continue;
        m2 *= q;
        const o = (y * A2 + x) * 4;
        if (c) for (let i = 0; i < 3; i++) d[o + i] += (c[i] - d[o + i]) * m2;
        if (a >= 0) d[o + 3] += (a - d[o + 3]) * m2;
      }
    }
  };
  const line = (ax, ay, bx, by, w, q, gl = -1, lift = 0) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, h = w / 2 + 1;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - h)); y <= Math.min(A2 - 1, Math.ceil(Math.max(ay, by) + h)); y++) {
      let l = Math.min(ax, bx) - h, r = Math.max(ax, bx) + h;
      if (Math.abs(dy) > 1e-6) {
        const s2 = dx / dy, e = h * Math.sqrt(1 + s2 * s2) + Math.abs(s2), c = ax + (y + 0.5 - ay) * s2;
        l = Math.max(l, c - e);
        r = Math.min(r, c + e);
      }
      for (let x = Math.max(0, Math.floor(l)); x <= Math.min(A2 - 1, Math.ceil(r)); x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, t = clamp((px * dx + py * dy) / l2, 0, 1), m2 = clamp(w / 2 + 0.5 - Math.hypot(px - dx * t, py - dy * t), 0, 1);
        if (m2 <= 0) continue;
        const o = (y * A2 + x) * 4, v = 1 - q * m2;
        for (let i = 0; i < 3; i++) d[o + i] = d[o + i] * v + lift * m2;
        if (gl >= 0) d[o + 3] += (gl - d[o + 3]) * m2;
      }
    }
  };
  const X = (x, half = 0) => half * H + (Math.sign(x) * atlasX(type, Math.abs(x)) + 7) * sc, Z = (z) => (z + 10) * sc;
  const pw = J.noz[0], fr = L.panel, soft = L.mode === "soft", ga = 128 + L.gloss * 127;
  const inFoil = (w, xw, ax, z) => {
    const s2 = (ax - atlasX(type, w.r[0])) / (xw - atlasX(type, w.r[0]));
    if (s2 < 0 || s2 > 1.02) return -1;
    const le = w.r[1] + (w.t[1] - w.r[1]) * s2, te = w.r[2] + (w.t[2] - w.r[2]) * s2, c = (z - le) / (te - le);
    return c < -0.03 || c > 1.03 ? -1 : s2 * 0.98 + (Math.floor(clamp(c, 0, 0.999) * 100) + 1) * 2;
  };
  const span = new Float32Array(rows);
  {
    const q = J.plan;
    for (let y = 0; y < rows; y++) {
      const z = (y + 0.5) / sc - 10;
      let m2 = 0;
      for (let i = 0; i + 1 < q.length; i++) {
        const a = q[i], b2 = q[i + 1], l = Math.min(a[1], b2[1]), h = Math.max(a[1], b2[1]);
        if (z < l - 0.35 || z > h + 0.35) continue;
        const t = clamp((z - a[1]) / (b2[1] - a[1] || 1), 0, 1);
        m2 = Math.max(m2, a[0] + (b2[0] - a[0]) * t);
      }
      span[y] = Math.min(7, atlasX(type, m2) + 0.95);
    }
  }
  let n = 0, m = 0, n2 = 0, n3 = 0;
  for (let y = 0; y < rows; y++) for (let x = 0, o = y * A2 * 4; x < A2; x++, o += 4) {
    const under = x >= H, px = ((under ? x - H : x) + 0.5) / sc - 7, ax = Math.abs(px);
    if (ax > span[y]) continue;
    const z = (y + 0.5) / sc - 10, wf = inFoil(W, wide, ax, z);
    let r, g, b2, gl = ga, tone = 1;
    if (!(x & 1) || ax > span[y] - 0.06) {
      n = at(nf, px * 9 + 40, z * 9 + 90);
      m = at(nf, px * 11 + 160, z * 7 + 20);
      n2 = at(nf, px * 46 + 11, z * 3.1 + 130);
      n3 = at(nf, px * 31 + 70, z * 31 + 15);
    }
    if (under) {
      r = belly[0];
      g = belly[1];
      b2 = belly[2];
    } else {
      let c = C[0];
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
    const gr = hash(x, y) - 0.5;
    tone *= 1 + (n2 - 0.5) * 0.2 * fr + (n3 - 0.5) * 0.1 + gr * 0.045;
    gl += (n2 - 0.5) * 60 + gr * 14;
    if (z > J.noz[2] - 3.1) {
      const soot = smooth(J.noz[2] - 3.1, J.noz[2] - 0.2, z) * Math.exp(-(((ax - pw) / 0.75) ** 2)) * (0.62 + n3 * 0.4);
      tone *= 1 - soot * 0.62;
      gl -= soot * 70;
    }
    if (z < G2.radome) {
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
    const x = rnd2() * 14 - 7, z = rnd2() * 19 - 9.6, a = rnd2() * 6.283, w = 0.7 + rnd2() * 1.7, l = 1.4 + rnd2() * 3, c = Math.cos(a), s2 = Math.sin(a), p = [];
    for (const [u, v] of [[-w, -l * 0.6], [w * (0.2 + rnd2() * 0.8), -l * (0.5 + rnd2() * 0.5)], [w, l * rnd2() * 0.6], [-w * rnd2(), l]]) p.push((x + u * c - v * s2 + 7) * sc, (z + u * s2 + v * c + 10) * sc);
    if (Math.abs(x) - l > span[clamp(Math.floor((z + 10) * sc), 0, rows - 1)] + 1.2) continue;
    poly(p, C[1 + i % 3], -1, 0.94, 0, H, Math.ceil((G2.radome + 10) * sc), rows);
  }
  if (L.mode === "ace") for (const m2 of [-1, 1]) {
    const w = (s2, c2) => {
      const p = onFoil(W, s2, c2);
      return [X(p[0] * m2), Z(p[2])];
    }, c = C[1], e = C[3];
    poly([...w(0.4, -0.05), ...w(1.06, -0.1), ...w(1.06, 1.1), ...w(0.58, 1.05)], c, -1, 0.95);
    poly([...w(0.3, -0.05), ...w(0.345, -0.05), ...w(0.525, 1.05), ...w(0.48, 1.05)], e, -1, 0.95);
    poly([X(0), Z(-3.2), X(0.3 * m2), Z(-3.2), X(0.52 * m2), Z(1), X(0.3 * m2), Z(7.6), X(0), Z(7.6)], c, -1, 0.95);
    poly([X(0), Z(G2.radome + 0.1), X(1.4 * m2), Z(G2.radome + 0.1), X(1.6 * m2), Z(G2.radome + 0.55), X(0), Z(G2.radome + 0.55)], c, -1, 0.95);
    const t = (s2, q) => {
      const p = onFoil(st, s2, q);
      return [X(p[0] * m2), Z(p[2])];
    };
    poly([...t(0.5, -0.05), ...t(1.05, -0.05), ...t(1.05, 1.05), ...t(0.5, 1.05)], c, -1, 0.95);
  }
  for (const hf of [0, 1]) for (const m2 of [-1, 1]) {
    const w = (f, s2, c) => {
      const p = onFoil(f, s2, c);
      return [X(p[0] * m2, hf), Z(p[2])];
    }, clip = [hf * H, hf * H + H];
    poly([...w(W, 0.945, -0.2), ...w(W, 1.08, -0.3), ...w(W, 1.08, 1.3), ...w(W, 0.945, 1.2)], null, 0, 1, clip[0], clip[1]);
    if (!hf) {
      poly([...w(W, 0.86, -0.02), ...w(W, 0.9, -0.02), ...w(W, 0.9, W.c - 0.03), ...w(W, 0.86, W.c - 0.03)], null, 0, 1, clip[0], clip[1]);
      const zi = -4.05;
      poly([X(1.02 * m2), Z(zi), X(1.5 * m2), Z(zi + 0.62), X(1.5 * m2), Z(zi + 0.9), X(1.02 * m2), Z(zi + 0.28)], null, 0);
      poly([X(1.02 * m2), Z(zi + 0.55), X(1.5 * m2), Z(zi + 1.17), X(1.5 * m2), Z(zi + 1.3), X(1.02 * m2), Z(zi + 0.68)], null, 0);
    }
    if (type === 3) poly([...w(st, 0.8, -0.1), ...w(st, 1.1, -0.2), ...w(st, 1.1, 1.2), ...w(st, 0.8, 1.1)], null, 0, 1, clip[0], clip[1]);
  }
  const joint = 0.5 * fr, big = k > 0.9, seam = (ax, ay, bx, by, q = 1, w = 1.25) => {
    line(ax + 1, ay + 1, bx + 1, by + 1, w * k + 0.2, 0, -1, 9 * q);
    line(ax, ay, bx, by, w * k + 0.35, joint * q, 128);
  };
  for (const hf of [0, 1]) {
    for (let z = G2.radome; z < 6.8; z += 1.18 + 0.25 * hash(Math.round(z * 10), type)) {
      const w = z < -5 ? 0.95 : 1.9, v = z < G2.radome + 0.1 ? 0 : 0.16;
      line(X(-w, hf), Z(z), X(-0.4, hf), Z(z + v), 1.5 * k, joint, 128);
      line(X(-0.4, hf), Z(z + v), X(0.4, hf), Z(z + v), 1.5 * k, joint, 128);
      line(X(0.4, hf), Z(z + v), X(w, hf), Z(z), 1.5 * k, joint, 128);
    }
    for (const m2 of [-1, 1]) {
      const p = (f, s2, c) => {
        const q = onFoil(f, s2, c);
        return [X(q[0] * m2, hf), Z(q[2])];
      }, sg = (f, s0, c0, s1, c1, q = 1) => {
        const a = p(f, s0, c0), b2 = p(f, s1, c1);
        seam(a[0], a[1], b2[0], b2[1], q);
      };
      for (const c of [0.05, 0.19, 0.36, 0.56, W.c]) sg(W, 0.02, c, 0.98, c, c === W.c ? 1.5 : 0.8);
      for (const s2 of [0.16, 0.32, 0.49, 0.66, 0.84]) sg(W, s2, 0.05, s2, W.c, 0.75);
      for (const s2 of W.f) sg(W, s2, W.c, s2, 1, 1.5);
      for (const c of [0.12, 0.62]) sg(st, 0.05, c, 0.97, c, 0.7);
      for (const s2 of [0.36, 0.7]) sg(st, s2, 0.05, s2, 0.95, 0.6);
      seam(X(0.62 * m2, hf), Z(-4.6), X(0.66 * m2, hf), Z(6.4), 0.8);
      seam(X(1.24 * m2, hf), Z(-3), X(1.3 * m2, hf), Z(6.2), 0.7);
      for (let i = 0; i < 15; i++) {
        const x = 0.35 + rnd2() * 4.4, z = rnd2() * 9 - 3, w = 0.1 + rnd2() * 0.26, h = 0.08 + rnd2() * 0.2;
        if (z < (x - 1.6) * 0.95 - 1.2 || z > 4.8) continue;
        const a = X((x - w) * m2, hf), b2 = X((x + w) * m2, hf), c = Z(z), e = Z(z + h * 2);
        for (const [u, v, s2, t] of [[a, c, b2, c], [b2, c, b2, e], [b2, e, a, e], [a, e, a, c]]) line(u, v, s2, t, 0.9 * k + 0.2, joint * 0.7, 132);
      }
      if (hf) {
        const x0 = X(0.06 * m2, 1), x1 = X(0.96 * m2, 1);
        for (const z of [-2.2, 2.4]) {
          const n4 = 4;
          for (let i = 0; i < n4; i++) {
            const a = x0 + (x1 - x0) * i / n4, b2 = x0 + (x1 - x0) * (i + 1) / n4, mid = (a + b2) / 2, u = Z(z), v = Z(z + 0.22);
            line(a, u, mid, v, 1.5 * k, joint * 1.3, 128);
            line(mid, v, b2, u, 1.5 * k, joint * 1.3, 128);
          }
        }
        line(x0, Z(-2.2), x0, Z(2.4), 1.5 * k, joint * 1.3, 128);
        line(x1, Z(-2.2), x1, Z(2.4), 1.5 * k, joint * 1.3, 128);
      } else {
        const a = p(W, 0.05, 0.3), b2 = p(W, 0.05, 0.62), c = p(W, 0.2, 0.36), e = p(W, 0.2, 0.6);
        for (const [u, v] of [[a, b2], [b2, e], [e, c], [c, a]]) line(u[0], u[1], v[0], v[1], 1.3 * k, 0.4, 130);
        const q = p(W, 0.56, 0.42), R = 13 * k;
        for (let i = 0; i < 5; i++) {
          const t = i / 5 * 6.283 - 1.571;
          line(q[0], q[1], q[0] + Math.cos(t) * R, q[1] + Math.sin(t) * R, 4.4 * k, 0.42, 132);
        }
        for (const s2 of [-1, 1]) poly([q[0] + s2 * 13 * k, q[1] - 4 * k, q[0] + s2 * 26 * k, q[1] - 4 * k, q[0] + s2 * 26 * k, q[1] + 4 * k, q[0] + s2 * 13 * k, q[1] + 4 * k], [40, 44, 48], -1, 0.42);
      }
      if (big) for (const c of [0.36, W.c]) for (let s2 = 0.04; s2 < 0.96; s2 += 0.021) {
        const q = p(W, s2, c + 0.012);
        line(q[0], q[1], q[0] + 0.01, q[1], 1.1, 0.24);
      }
    }
  }
  const F = G2.fin, fc = L.mode === "ace" ? C[1] : C[0], f2 = L.mode === "ace" ? C[0] : C[1], y0 = Math.floor(720 * k), num = [Math.floor(kit2.tail / 10), kit2.tail % 10], base = 0.995 * A2;
  for (let f = 0; f < 4; f++) {
    const x0 = Math.floor(A2 * (4e-3 + f * 0.185) - 2 * k), x1 = Math.ceil(A2 * (4e-3 + f * 0.185) + 5 * sc + 3 * k), u0 = A2 * (4e-3 + f * 0.185), mirror = f === 0 || f === 3, fx = (z) => u0 + (z - (F?.z ?? 3)) * sc, fy = (h) => base - h * sc * 2.4;
    if (!F || F.single && f & 1) continue;
    let st2 = 0, v = 0;
    const top = Math.max(y0, Math.floor(base - F.h * 1.06 * sc * 2.4));
    for (let y = top; y < A2; y++) for (let x = x0; x < x1; x++) {
      const o = (y * A2 + x) * 4, u = (x - u0) / sc, h = (base - y) / sc / 2.4;
      if (!(x & 1) || x === x0) {
        v = smooth(0.49, 0.52, L.mode === "splinter" || L.mode === "ace" ? (u * 0.55 - h * 0.6 + 0.35) * 0.5 : at(nf, u * 11 + f * 60, h * 11));
        st2 = at(nf, u * 3 + 9, h * 44);
      }
      const gr = hash(x, y) - 0.5, tn = 1 + (st2 - 0.5) * 0.16 * fr + gr * 0.05 - smooth(0.5, 0, h) * 0.12;
      let q = v;
      if (L.mode === "plain" || L.mode === "weave") q = 0;
      const w = L.mode === "weave" ? (Math.floor(u / 0.12) + Math.floor(h / 0.12) & 3) < 2 ? 1.2 : 0.84 : 1;
      for (let i = 0; i < 3; i++) d[o + i] = (fc[i] + (f2[i] - fc[i]) * q) * tn * w;
      d[o + 3] = clamp(ga + (st2 - 0.5) * 60 + (w - 1) * 90, 134, 255);
    }
    const e = (s2, c) => {
      const le = F.r[0] + (F.t[0] - F.r[0]) * s2, te = F.r[1] + (F.t[1] - F.r[1]) * s2;
      return [fx(le + (te - le) * c), fy(F.h * s2)];
    }, clip = [x0, x1, y0, A2];
    poly([...e(0.8, -0.2), ...e(1.1, -0.2), ...e(1.1, 1.3), ...e(0.8, 1.3)], null, 0, 1, ...clip);
    poly([...e(0.735, -0.1), ...e(0.765, -0.1), ...e(0.765, 1.1), ...e(0.735, 1.1)], null, 0, 1, ...clip);
    const sm = (s0, c0, s1, c1, q) => {
      const a = e(s0, c0), b2 = e(s1, c1);
      line(a[0], a[1], b2[0], b2[1], 1.6 * k, joint * q, 128);
    };
    sm(0.02, F.c, 0.9, F.c, 1.6);
    sm(0.02, 0.1, 0.97, 0.1, 1);
    for (const s2 of [0.24, 0.5]) sm(s2, 0.04, s2, 0.98, 0.8);
    const lum = fc[0] * 0.3 + fc[1] * 0.6 + fc[2] * 0.1, ink = lum < 92 ? [186, 192, 198] : [30, 33, 37], cx = e(0.4, 0.46), gw = 0.34 * sc, gh = gw * 2.4 * 1.05;
    num.forEach((n4, i) => {
      for (const s2 of DIGIT[n4]) for (let q = 0; q + 3 < s2.length; q += 2) {
        const lx = (v2) => cx[0] + (mirror ? -1 : 1) * ((i - 0.5) * gw * 1.55 + (v2 / 4 - 0.5) * gw), ly = (v2) => cx[1] + (v2 / 7 - 0.5) * gh, a = lx(s2[q]), b2 = ly(s2[q + 1]), c = lx(s2[q + 2]), g = ly(s2[q + 3]), w = 5.4 * k, dx = c - a, dy = g - b2, m2 = Math.hypot(dx, dy) || 1, nx = -dy / m2 * w * 0.5, ny = dx / m2 * w * 0.5, ex = dx / m2 * w * 0.4, ey = dy / m2 * w * 0.4;
        poly([a + nx - ex, b2 + ny - ey, c + nx + ex, g + ny + ey, c - nx + ex, g - ny + ey, a - nx - ex, b2 - ny - ey], ink, 150, 0.9, ...clip);
      }
    });
  }
  return d;
}

// fly.ts
var env = new Env();
env.setWeather(0, true);
env.w.turb = 0;
env.w.wind = 0;
env.biome.fill(0);
env.biome[0] = 1;
var world = { height: new Uint16Array(N * N).fill((420 + 5) * 16), climate: new Uint8Array(CL * CL * CLW), spawn: new Float32Array(40) };
var mk = () => new Sim(world, env, new Fx(24), { sound() {
}, feed() {
}, net() {
}, flash() {
} });
var nan = 0;
var run = (jet, spec) => {
  const kit2 = cleanKit({ jet, spec }), s2 = mk();
  s2.equip(0, kit2);
  const step = (n, f) => {
    for (let i = 0; i < n; i++) {
      f();
      s2.aero(0, DT);
      s2.derive(0, DT);
      if (!Number.isFinite(s2.pos[1] + s2.vel[0] + s2.q[0])) nan++;
    }
  };
  s2.place(0, 0, 11e3, 0, 0, 400);
  let M = 0;
  step(60 * 240, () => {
    s2.cAB[0] = 1;
    s2.cT[0] = 1;
    s2.basis(0);
    const pitch = Math.asin(s2.f[1]);
    s2.cN[0] = Math.max(-1, Math.min(3, 1 + (11e3 - s2.pos[1]) * 2e-3 - s2.vel[1] * 0.03));
    s2.cP[0] = -Math.atan2(-s2.r[1], s2.u[1]) * 2;
    void pitch;
    M = s2.mach[0];
  });
  s2.place(0, 0, 300, 0, 0, 150);
  let best = 0;
  for (const v of [130, 145, 160, 175]) {
    s2.place(0, 0, 1e3, 0, 0, v);
    let w = 0;
    step(100, () => {
      s2.cAB[0] = 1;
      s2.cT[0] = 1;
      s2.cN[0] = s2.pf[PF.GMAX];
      s2.cP[0] = 0;
      const V = s2.tas[0] || v;
      w = Math.max(w, Math.sqrt(Math.max(0, s2.nz[0] ** 2 - 1)) * 9.81 / V);
    });
    best = Math.max(best, w);
  }
  s2.place(0, 0, 3e3, 0, 0, 230);
  let r = 0;
  step(60, () => {
    s2.cN[0] = 1;
    s2.cP[0] = 4.1;
    r = Math.max(r, Math.abs(s2.om[2]));
  });
  s2.place(0, 0, 500, 0, 0, 250);
  s2.ab[0] = 1;
  s2.spool[0] = 1;
  let y0 = s2.pos[1];
  step(60 * 18, () => {
    s2.cAB[0] = 1;
    s2.cT[0] = 1;
    s2.basis(0);
    const p = Math.asin(s2.f[1]);
    s2.cN[0] = Math.max(-1, Math.min(4, Math.cos(p) + (0.9 - p) * 6));
    s2.cP[0] = -Math.atan2(-s2.r[1], s2.u[1]) * 2;
  });
  return { M, turn: best * 57.3, roll: r * 57.3, climb: (s2.pos[1] - y0) / 18 };
};
var lockT = (jet, spec) => {
  const s2 = mk();
  s2.equip(0, cleanKit({ jet, spec }));
  s2.st[1] = ST.FLY;
  s2.kind[1] = 1;
  s2.team[1] = 1;
  s2.skill[1] = 0.6;
  s2.place(0, 0, 3e3, -2500, 0);
  s2.place(1, 0, 3e3, 0, 0);
  s2.inv[0] = s2.inv[1] = 0;
  s2.lock[1] = 0;
  s2.tgt[1] = 0;
  let t = 0;
  while (s2.lock[1] < 1 && t < 30) {
    s2.seek(1, 0.1);
    t += 0.1;
  }
  return t;
};
for (let j = 0; j < 6; j++) {
  const r = run(j, 0), p = tune(cleanKit({ jet: j }));
  console.log(JETS[j].code.padEnd(7), `Mach ${r.M.toFixed(2)} (card ${topMach(p).toFixed(2)})  turn ${r.turn.toFixed(1)}/s (card ${turnRate(p).toFixed(1)})  roll ${r.roll.toFixed(0)}/s  climb ${r.climb.toFixed(0)} m/s  lock ${lockT(j, 0).toFixed(1)}s  rails ${p[PF.RAILS]} hull ${p[PF.HULL].toFixed(2)}`, gauges(cleanKit({ jet: j })).map((g) => g.k.toFixed(2)).join(" "));
}
for (let q = 0; q < 5; q++) {
  const r = run(0, q), p = tune(cleanKit({ jet: 0, spec: q }));
  console.log(SPECS[q].short.padEnd(12), `Mach ${r.M.toFixed(2)}  turn ${r.turn.toFixed(1)}  roll ${r.roll.toFixed(0)}  lock ${lockT(0, q).toFixed(1)}s rails ${p[PF.RAILS]} ammo ${p[PF.AMMO]} burst ${p[PF.HEAT].toFixed(1)}s flare ${p[PF.FLRT].toFixed(1)}s hull ${p[PF.HULL].toFixed(2)} mass ${p[PF.MASS]}`);
}
var s = mk();
s.hooks.feed = () => {
};
s.equip(0, cleanKit({ jet: 2 }));
s.place(0, 0, 2e3, 0, 0);
s.setBots(8, 2, true);
var kills = 0;
for (let i = 0; i < 60 * 300; i++) {
  s.inp.active = false;
  s.advance(DT);
  for (let k = 0; k < 24; k++) if (s.st[k] !== ST.OFF && !Number.isFinite(s.pos[k * 3] + s.pos[k * 3 + 1] + s.vel[k * 3] + s.q[k * 4] + s.hull[k])) nan++;
}
for (let k = 0; k < 24; k++) kills += s.kills[k];
console.log("fight: kills", kills, "NaN", nan, "types", s.kits.slice(1, 9).map((k) => JETS[k.jet].code).join(" "));
for (const A2 of [1024, 512]) {
  let t = 0;
  for (let i = 0; i < 8; i++) {
    const a = performance.now();
    paintLivery(cleanKit({ jet: i % 6, livery: i }), A2);
    t += performance.now() - a;
  }
  console.log("paint", A2, (t / 8).toFixed(0), "ms avg");
}
