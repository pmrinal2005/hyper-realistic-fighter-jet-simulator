// Time of day, weather and exposure. Fills the flat parameter block consumed by
// the CPU core and by the WebGL uniforms.
import { Atmosphere, SA, SE, skyAmbient } from "./atmosphere";
import { BIOME_HUM, CL, DAY_SECONDS, WEATHERS, WEATHER_SECONDS, WORLD, type WeatherDef } from "./config";
import { clamp, DEG, ease, smooth, wrapW } from "./math";

/** Offsets into the frame parameter block. */
export const P = {
  C: 0, R: 3, U: 6, F: 9, FOC: 12, W: 13, H: 14, LD: 15, LC: 18, AM: 21, AG: 24, CC: 27, FR: 30, FM: 33, MI: 34, MH: 35, FG: 36,
  EX: 39, TM: 40, NI: 41, WE: 42, WI: 43, CB: 44, CT: 45, CV: 46, CD: 47, WX: 48, WZ: 49, CI: 50, ST: 51, FL: 52, FP: 53, SZ: 56, DP: 57,
  GR: 60, CS: 61, Q: 62, FAR: 63, NL: 64, LI: 65, EM: 94,
  /** Sun or moon disc: direction, radiance, moon flag. Then star rotation, overcast amount, heat shimmer in pixels. */
  DV: 96, DC: 99, MN: 102, SA: 103, OC: 104, HH: 105,
  /** Sharpening strength, 0..1. */
  SH: 106,
  /** 1 when the camera is over water. */
  OW: 107, SIZE: 108,
} as const;

export interface SkyPack {
  tod: number;
  alt: number;
  mie: number;
  lut: Float32Array;
  sun: number[];
  cloudSun: number[];
  amb: number[];
}

export interface SunState { el: number; az: number; moonEl: number; moonI: number; useMoon: boolean; dir: number[] }

const LAT = 38 * DEG, DEC = 14 * DEG;

export function sunState(tod: number): SunState {
  const H = (tod - 12) * 15 * DEG;
  const el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H));
  const az = Math.atan2(-Math.cos(DEC) * Math.sin(H), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H));
  const moonEl = -el * 0.85 + 7 * DEG, useMoon = el < -1.2 * DEG;
  const e = useMoon ? moonEl : el, a = useMoon ? az + Math.PI : az;
  return { el, az, moonEl, moonI: 0.05 * smooth(-1.2 * DEG, -9 * DEG, el), useMoon, dir: [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] };
}

const MOON_TINT = [0.66, 0.82, 1.05];

export function solveSky(atm: Atmosphere, tod: number, alt: number, mie: number): SkyPack {
  const s = sunState(tod), lut = new Float32Array(SE * SA * 3);
  for (let i = 0; i < lut.length; i += 3) { lut[i] = 0.00055; lut[i + 1] = 0.0009; lut[i + 2] = 0.0019; }
  if (s.el > -19 * DEG) atm.addSky(lut, s.el, alt, mie, 1, false);
  if (s.moonI > 0) atm.addSky(lut, s.moonEl, alt, mie, s.moonI, true, MOON_TINT);
  // Low sun: compensate the per-channel tone curve so haze reads amber, not green.
  const k = smooth(17 * DEG, 3 * DEG, s.el) * smooth(-12 * DEG, -3 * DEG, s.el);
  for (let i = 0; i < lut.length; i += 3) { lut[i] *= 1 + 0.07 * k; lut[i + 1] *= 1 - 0.07 * k; lut[i + 2] *= 1 - 0.03 * k; }
  const sun = [0, 0, 0], cloudSun = [0, 0, 0], amb = [0, 0, 0], e = Math.sin(s.useMoon ? s.moonEl : s.el);
  atm.sunT(50, e, mie, sun); atm.sunT(3200, e, mie * 0.6, cloudSun);
  if (s.useMoon) for (let k = 0; k < 3; k++) { sun[k] *= s.moonI * MOON_TINT[k]; cloudSun[k] *= s.moonI * MOON_TINT[k]; }
  skyAmbient(lut, amb);
  return { tod, alt, mie, lut, sun, cloudSun, amb };
}

export class Env {
  /** Hours, 0..24. */
  tod = 17.9;
  todAuto = true;
  weather = 1;
  weatherAuto = false;
  /** Seconds since the room (or sortie) started; drives waves, wind and auto-cycles. */
  clock = 0;
  w: WeatherDef = { ...WEATHERS[1] };
  sky: SkyPack | null = null;
  sun: SunState = sunState(17.9);
  exposure = 1;
  humidity = 0.5;
  /** Lightning: strength and position. */
  flash = 0;
  flashPos = [0, 6000, 0];
  windX = 0;
  windZ = 0;
  biome = new Float32Array(8);
  temp = 0.5;
  /** 0..1 blend of the camera being inside dense cloud. */
  inCloud = 0;

  setWeather(i: number, snap = false): void {
    this.weather = i;
    if (snap) Object.assign(this.w, WEATHERS[i]);
  }

  /** Advance clocks. Everything is a function of `clock`, so rooms stay in sync. */
  tick(dt: number, tod0: number, weather0: number, seed: number): void {
    this.clock += dt;
    if (this.todAuto) this.tod = (tod0 + (this.clock / DAY_SECONDS) * 24) % 24;
    if (this.weatherAuto) {
      const k = Math.floor(this.clock / WEATHER_SECONDS);
      const seq = [1, 0, 3, 1, 2, 4, 0, 5];
      this.weather = k === 0 ? weather0 : seq[(k + (seed % 8)) % 8];
    }
    const t = WEATHERS[this.weather], a = ease(0.42, dt), w = this.w;
    w.cover += (t.cover - w.cover) * a; w.dens += (t.dens - w.dens) * a; w.base += (t.base - w.base) * a; w.top += (t.top - w.top) * a;
    w.cirrus += (t.cirrus - w.cirrus) * a; w.haze += (t.haze - w.haze) * a; w.mist += (t.mist - w.mist) * a; w.rain += (t.rain - w.rain) * a;
    w.snow += (t.snow - w.snow) * a; w.storm += (t.storm - w.storm) * a; w.turb += (t.turb - w.turb) * a; w.wet += (t.wet - w.wet) * a; w.wind += (t.wind - w.wind) * a;
    this.windX = (this.clock * 9) % (WORLD / 2); this.windZ = (this.clock * 4) % (WORLD / 2);
    this.sun = sunState(this.tod);
  }

  /** Sample climate at a position into biome[], temp and humidity. */
  locate(climate: Uint8Array, x: number, z: number): void {
    const u = (wrapW(x) / WORLD) * CL, v = (wrapW(z) / WORLD) * CL, i = u | 0, j = v | 0, fu = u - i, fv = v - j, m = CL - 1;
    const a = ((j & m) * CL + (i & m)) * 10, b = ((j & m) * CL + ((i + 1) & m)) * 10, c = (((j + 1) & m) * CL + (i & m)) * 10, d = (((j + 1) & m) * CL + ((i + 1) & m)) * 10;
    let h = 0, s = 0;
    for (let k = 0; k < 8; k++) {
      const w = (climate[a + k] * (1 - fu) + climate[b + k] * fu) * (1 - fv) + (climate[c + k] * (1 - fu) + climate[d + k] * fu) * fv;
      this.biome[k] = w; s += w;
    }
    for (let k = 0; k < 8; k++) { this.biome[k] /= s || 1; h += this.biome[k] * BIOME_HUM[k]; }
    this.humidity = clamp(h + this.w.rain * 0.4 + this.w.mist * 0.25, 0, 1);
    this.temp = ((climate[a + 8] * (1 - fu) + climate[b + 8] * fu) * (1 - fv) + (climate[c + 8] * (1 - fu) + climate[d + 8] * fu) * fv) / 255;
  }

  /** Mie multiplier requested for the sky table. */
  mie(): number {
    return this.w.haze * (0.75 + this.humidity * 0.6);
  }

  fill(p: Float64Array, dt: number, camY: number, fwd: ArrayLike<number>): void {
    const s = this.sky, w = this.w, sun = this.sun;
    if (!s) return;
    const lum = (c: ArrayLike<number>) => c[0] * 0.25 + c[1] * 0.65 + c[2] * 0.1;
    const over = smooth(0.62, 0.86, w.cover), under = 1 - smooth(w.base + 200, w.top, camY), oc = over * under;
    const dir = sun.dir, look = Math.max(0, fwd[0] * dir[0] + fwd[1] * dir[1] + fwd[2] * dir[2]);
    const key = 0.2 * (lum(s.sun) * Math.max(0.16, dir[1]) + lum(s.amb));
    // Eye adaptation: closes down when looking into the sun, opens slowly after.
    const target = clamp((0.37 / Math.pow(key + 0.0004, 0.56)) * (1 - 0.26 * Math.pow(look, 6) * (sun.useMoon ? 0 : 1) * (1 - oc)) * (1 + 0.75 * smooth(-0.55, -0.95, fwd[1]) * smooth(0.75, 0.15, dir[1])), 0.3, 15);
    this.exposure += (target - this.exposure) * (dt <= 0 ? 1 : ease(1.5, dt));
    const ex = this.exposure, dim = 1 - 0.38 * oc - 0.2 * w.storm * under;
    const g = lum(s.amb), ds = 0.7 * oc;
    p[P.LD] = dir[0]; p[P.LD + 1] = dir[1]; p[P.LD + 2] = dir[2];
    const fl = this.flash;
    for (let k = 0; k < 3; k++) {
      p[P.LC + k] = s.sun[k] * ex * (1 - 0.3 * over);
      p[P.AM + k] = (s.amb[k] * (1 - ds) + g * [0.97, 1, 1.04][k] * ds) * ex * dim * 1.86 + fl * [0.62, 0.68, 0.85][k];
      p[P.AG + k] = (s.sun[k] * Math.max(0, dir[1]) + s.amb[k]) * 0.16 * ex;
      p[P.CC + k] = s.cloudSun[k] * ex;
      p[P.FG + k] = (1 - 0.42 * oc - 0.24 * w.storm * under) + fl * 0.35;
      p[P.FP + k] = this.flashPos[k];
    }
    // light bounced off bright ground fills the shadows: strongest over snow, then sand
    const bounce = 0.4 + 1.9 * this.biome[1] + 0.7 * this.biome[2];
    for (let k = 0; k < 3; k++) p[P.AM + k] += p[P.AG + k] * bounce;
    const hz = w.haze * (0.6 + this.humidity * 0.8);
    p[P.FR] = 5.2e-6; p[P.FR + 1] = 11.5e-6; p[P.FR + 2] = 25e-6;
    p[P.FM] = 9e-6 * hz; p[P.MI] = 4.2e-4 * w.mist + 0.6e-4 * w.rain + 1.1e-4 * w.snow; p[P.MH] = 230 + 420 * (w.rain + w.snow);
    p[P.EX] = ex; p[P.TM] = this.clock; p[P.NI] = smooth(1.5 * DEG, -7 * DEG, sun.el);
    p[P.WE] = w.wet; p[P.WI] = clamp(w.wind / 18, 0.1, 1);
    p[P.CB] = w.base; p[P.CT] = w.top; p[P.CV] = w.cover; p[P.CD] = 0.0125 * w.dens; p[P.WX] = this.windX; p[P.WZ] = this.windZ;
    p[P.CI] = w.cirrus; p[P.ST] = w.storm; p[P.FL] = fl; p[P.SZ] = sun.az;
    const moon = sun.useMoon, dk = moon ? 5.5 : 70;
    for (let k = 0; k < 3; k++) { p[P.DV + k] = dir[k]; p[P.DC + k] = s.sun[k] * ex * dk; }
    p[P.MN] = moon ? 1 : 0; p[P.SA] = ((this.tod + this.clock * 0.0002) * 15 * DEG) % (Math.PI * 2); p[P.OC] = oc;
    p[P.HH] = (this.biome[2] + this.biome[5] * 0.45 + this.biome[3] * 0.4) * smooth(12 * DEG, 40 * DEG, sun.el) * (1 - over) * 1.1;
    p[P.EM] = p[P.NI] > 0.03 || this.biome[6] > 0.01 ? 1 : 0;
    const tr = this.biome[4], as = this.biome[6], tp = this.biome[0];
    p[P.DP] = 0.0035 + tp * 0.004; p[P.DP + 1] = 0.017 + tr * 0.02 + tp * 0.006 - as * 0.007; p[P.DP + 2] = 0.03 + tr * 0.026 - tp * 0.006 - as * 0.012;
  }
}
