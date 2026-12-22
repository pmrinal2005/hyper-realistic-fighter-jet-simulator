// ─────────────────────────────────────────────────────────────────────────────
// MULTIPLAYER ENDPOINT: the one line to edit before deploying.
//   Render relay ........ "wss://patrol-relay.onrender.com"
//   Supabase Realtime ... "https://<project>.supabase.co|<anon-key>"
//   Empty string ........ use the relay hosted next to the page, if there is one
// Override at runtime with ?ws=wss://host (or ?ws=ws://localhost:8787 for tests).
// ─────────────────────────────────────────────────────────────────────────────
export const MULTIPLAYER_ENDPOINT = process.env.NEXT_PUBLIC_PATROL_WS || "";

/** World tile edge in metres. The world wraps seamlessly on both axes. */
export const WORLD = 49152;
/** Height / albedo map resolution. */
export const N = 2048;
export const LOGN = 11;
export const TEXEL = WORLD / N; // 24 m
/** Climate map resolution. */
export const CL = 256;
/** Heights are stored as uint16: metres = v * H_SCALE - H_OFF. */
export const H_OFF = 420;
export const H_SCALE = 0.0625;

export const BIOMES = [
  "Temperate Forest",
  "Arctic Alpine",
  "Erg Desert",
  "Red-Rock Badlands",
  "Tropical Archipelago",
  "Savanna Highlands",
  "Volcanic Ashlands",
  "Ocean Fjords",
] as const;

/** Offset in deg C from the standard atmosphere at sea level, per biome. */
export const BIOME_ISA = [0, -27, 24, 15, 13, 14, 1, -7];
/** Relative humidity per biome: drives vapour, haze and contrails. */
export const BIOME_HUM = [0.55, 0.42, 0.08, 0.16, 0.95, 0.35, 0.36, 0.78];
/** Dust / snow / ash colour kicked up by low passes and impacts (linear RGB). */
export const BIOME_DUST = [
  [0.3, 0.25, 0.17],
  [0.88, 0.92, 0.98],
  [0.74, 0.55, 0.34],
  [0.6, 0.29, 0.16],
  [0.4, 0.35, 0.24],
  [0.56, 0.43, 0.24],
  [0.13, 0.12, 0.12],
  [0.46, 0.46, 0.44],
];

export interface WeatherDef {
  name: string;
  short: string;
  cover: number;
  dens: number;
  base: number;
  top: number;
  cirrus: number;
  haze: number;
  mist: number;
  rain: number;
  snow: number;
  storm: number;
  turb: number;
  wet: number;
  wind: number;
}

export const WEATHERS: WeatherDef[] = [
  { name: "Clear Skies", short: "CLEAR", cover: 0.36, dens: 0.75, base: 1900, top: 3000, cirrus: 0.75, haze: 0.8, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.1, wet: 0, wind: 5 },
  { name: "Towering Cumulus", short: "CUMULUS", cover: 0.51, dens: 1, base: 1500, top: 5000, cirrus: 0.45, haze: 1.15, mist: 0, rain: 0, snow: 0, storm: 0, turb: 0.34, wet: 0, wind: 8 },
  { name: "Misty Overcast", short: "MIST", cover: 0.74, dens: 0.75, base: 1500, top: 2500, cirrus: 0.3, haze: 2.6, mist: 1, rain: 0, snow: 0, storm: 0, turb: 0.08, wet: 0.3, wind: 2 },
  { name: "Rain Squall", short: "RAIN", cover: 0.86, dens: 1.1, base: 1150, top: 3900, cirrus: 0, haze: 3.1, mist: 0.22, rain: 1, snow: 0, storm: 0.1, turb: 0.5, wet: 1, wind: 13 },
  { name: "Thunderstorm", short: "STORM", cover: 0.8, dens: 1.25, base: 1100, top: 7200, cirrus: 0, haze: 2.7, mist: 0.12, rain: 0.85, snow: 0, storm: 1, turb: 1, wet: 1, wind: 19 },
  { name: "Snowfall", short: "SNOW", cover: 0.8, dens: 0.85, base: 1250, top: 3200, cirrus: 0, haze: 3, mist: 0.3, rain: 0, snow: 1, storm: 0, turb: 0.28, wet: 0.15, wind: 7 },
];

export const TIMES = [
  { name: "Dawn", h: 5.65 },
  { name: "Morning", h: 8.4 },
  { name: "Noon", h: 12.6 },
  { name: "Golden Hour", h: 17.95 },
  { name: "Dusk", h: 18.85 },
  { name: "Midnight", h: 0.4 },
] as const;

/** Real seconds for one full day when the clock is on Auto-Cycle. */
export const DAY_SECONDS = 1500;
/** Real seconds each weather holds when weather is on Auto-Cycle. */
export const WEATHER_SECONDS = 150;

export const ACCENTS = [
  "#ff4757", "#ffb02e", "#37d5ff", "#2fe08c", "#ff7f66", "#ffd84d",
  "#a98bff", "#ff6fcf", "#7cf5ff", "#c6f24e", "#ff9d3c", "#8fb4ff",
];
export const FRIEND = "#5fe3ff";
