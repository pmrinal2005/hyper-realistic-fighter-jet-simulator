// Fixed-step simulation: 6-DOF flight model, ballistics, seekers, damage and
// crash dynamics. State lives in flat typed arrays; the hot path is allocation free.
import { BF, blend } from "./biomes";
import { H_OFF, H_SCALE, N, TEXEL, WORLD } from "./config";
import type { Env } from "./env";
import { Fx, PT } from "./fx";
import { BOT_KITS, cleanKit, DEFAULT_KIT, fullRails, JETS, PF, REF, SWEEP_MAX, sweepAt, sweepK, tune, wingKit, type Kit } from "./hangar";
import { PART, PIVOT_X, PIVOT_Z } from "./jetMesh";
import { clamp, DEG, ease, finite, noise1, qeuler, qinv, qrot, qstep, smooth, wrapD, wrapPi } from "./math";
import { botFly, botThink } from "./ai";

export const MJ = 24;
export const HZ = 60;
export const DT = 1 / HZ;
export const ST = { OFF: 0, FLY: 1, DYING: 2, SKID: 3, DEAD: 4 } as const;
export const KIND = { PLAYER: 0, BOT: 1, WING: 2, REMOTE: 3 } as const;

const G = REF.G, S = REF.S, SPAN = 13.5, PZ = PF.SIZE;
export const NB = 560, BS = 9; // bullets: x y z vx vy vz life owner live-damage
export const NM = 28, MS = 20; // missiles
export const NF = 72, FS = 8; // flares: x y z vx vy vz life owner
export const ND = 72, DS = 20; // debris: x y z vx vy vz q4 om3 part life fire jet(17)
/** Missile fields. */
export const MF = { X: 0, V: 3, Q: 6, AGE: 10, LIVE: 11, OWN: 12, TGT: 13, FL: 14, LOST: 15, P: 16, ID: 19 } as const;

export interface Input {
  mx: number; my: number;
  boost: boolean; brake: boolean; gun: boolean;
  thr: number;
  /** True once the player has moved the mouse or touched the stick. */
  active: boolean;
  topDown: boolean;
  /** Bearing towards the cursor in top-down view. */
  bearing: number;
}
export interface Hooks {
  sound(name: string, x: number, y: number, z: number, gain?: number): void;
  feed(text: string, color?: string): void;
  net(ev: (string | number)[]): void;
  flash(text: string): void;
}

export interface SimWorld { height: Uint16Array; climate: Uint8Array; spawn: Float32Array }

export class Sim {
  readonly st = new Uint8Array(MJ);
  readonly kind = new Uint8Array(MJ);
  readonly team = new Uint8Array(MJ);
  readonly pos = new Float64Array(MJ * 3);
  readonly vel = new Float64Array(MJ * 3);
  readonly q = new Float64Array(MJ * 4);
  readonly om = new Float64Array(MJ * 3);
  readonly ppos = new Float64Array(MJ * 3);
  readonly pq = new Float64Array(MJ * 4);
  /** Interpolated transforms for rendering. */
  readonly rpos = new Float64Array(MJ * 3);
  readonly rq = new Float64Array(MJ * 4);
  // commands: load factor, roll rate, throttle, burner, brake
  readonly cN = new Float32Array(MJ).fill(1);
  readonly cP = new Float32Array(MJ);
  readonly cT = new Float32Array(MJ);
  readonly cAB = new Uint8Array(MJ);
  readonly cB = new Uint8Array(MJ);
  // state
  readonly spool = new Float32Array(MJ);
  readonly ab = new Float32Array(MJ);
  readonly brake = new Float32Array(MJ);
  readonly aoa = new Float32Array(MJ);
  readonly nz = new Float32Array(MJ).fill(1);
  readonly mach = new Float32Array(MJ);
  readonly ias = new Float32Array(MJ);
  readonly tas = new Float32Array(MJ);
  readonly beta = new Float32Array(MJ);
  readonly agl = new Float32Array(MJ);
  readonly hull = new Float32Array(MJ);
  readonly hurtT = new Float32Array(MJ).fill(99);
  readonly dieT = new Float32Array(MJ);
  readonly inv = new Float32Array(MJ);
  readonly hide = new Uint32Array(MJ);
  readonly rollT = new Float32Array(MJ);
  readonly rollDir = new Float32Array(MJ).fill(1);
  readonly surf = new Float32Array(MJ * 5); // stabL stabR flapL flapR rudder
  readonly vap = new Float32Array(MJ);
  readonly pg = new Float32Array(MJ);
  readonly buf = new Float32Array(MJ);
  readonly spin = new Float32Array(MJ * 3);
  // weapons
  readonly ammo = new Int16Array(MJ);
  readonly msl = new Uint8Array(MJ); // bit per rail
  readonly mslT = new Float32Array(MJ);
  readonly flares = new Uint8Array(MJ);
  readonly flrT = new Float32Array(MJ);
  readonly gunT = new Float32Array(MJ).fill(9);
  readonly firing = new Uint8Array(MJ);
  readonly tgt = new Int8Array(MJ).fill(-1);
  readonly lock = new Float32Array(MJ);
  readonly los = new Uint8Array(MJ);
  readonly kills = new Uint16Array(MJ);
  readonly deaths = new Uint16Array(MJ);
  readonly paused = new Uint8Array(MJ);
  /** What each slot flies, the performance block that follows from it, swing-wing position 0..1 and cannon temperature 0..1. */
  readonly kits: Kit[] = Array.from({ length: MJ }, () => ({ ...DEFAULT_KIT }));
  readonly pf = new Float32Array(MJ * PZ);
  readonly sweep = new Float32Array(MJ);
  readonly gunH = new Float32Array(MJ);
  /** The cannon has overheated and is cooling down. */
  readonly jam = new Uint8Array(MJ);
  readonly names: string[] = new Array(MJ).fill("");
  readonly netId = new Int32Array(MJ);
  readonly skill = new Float32Array(MJ);
  // AI scratch: mode, timer, phase, cooldown, aim noise x/y, waypoint x/z, burst, variety
  readonly ai = new Float32Array(MJ * 12);

  readonly bul = new Float32Array(NB * BS);
  readonly mis = new Float64Array(NM * MS);
  readonly flr = new Float32Array(NF * FS);
  readonly deb = new Float64Array(ND * DS);
  private bh = 0;
  private fh = 0;
  private dh = 0;
  private mid = 1;

  readonly inp: Input = { mx: 0, my: 0, boost: false, brake: false, gun: false, thr: 0.72, active: false, topDown: false, bearing: 0 };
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
  private isa = 0;
  private acc = 0;
  private gammaHold = NaN;
  private t3 = new Float64Array(12);
  readonly f = new Float64Array(3);
  readonly u = new Float64Array(3);
  readonly r = new Float64Array(3);
  readonly dustC = new Float32Array([0.4, 0.35, 0.25]);
  readonly nrm = new Float64Array(3);
  /** Set by multiplayer: bots are simulated by the host only. */
  isHost = true;
  online = false;

  constructor(readonly world: SimWorld, readonly env: Env, readonly fx: Fx, readonly hooks: Hooks) {
    for (let i = 0; i < MJ; i++) this.equip(i, DEFAULT_KIT);
    for (let i = 0; i < MJ; i++) { this.q[i * 4 + 3] = 1; this.pq[i * 4 + 3] = 1; this.rq[i * 4 + 3] = 1; }
  }

  // ── terrain ────────────────────────────────────────────────────────────────
  /** Raw surface height; negative values are sea floor. */
  h(x: number, z: number): number {
    const m = N - 1, u = x / TEXEL, v = z / TEXEL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.world.height;
    const r0 = (j & m) * N, r1 = ((j + 1) & m) * N, c0 = i & m, c1 = (i + 1) & m;
    const p = H[r0 + c0], q = H[r1 + c0], s = p + (H[r0 + c1] - p) * a;
    return (s + (q + (H[r1 + c1] - q) * a - s) * b) * H_SCALE - H_OFF;
  }
  ground(x: number, z: number): number { const y = this.h(x, z); return y > 0 ? y : 0; }
  private normal(x: number, z: number): void {
    const e = 14, a = this.ground(x + e, z) - this.ground(x - e, z), b = this.ground(x, z + e) - this.ground(x, z - e), l = 1 / Math.sqrt(a * a + b * b + 4 * e * e);
    this.nrm[0] = -a * l; this.nrm[1] = 2 * e * l; this.nrm[2] = -b * l;
  }
  /** Terrain between two points? 14 samples, wrap-safe because h() wraps. */
  clear(ax: number, ay: number, az: number, dx: number, dy: number, dz: number): boolean {
    for (let k = 1; k < 15; k++) { const t = k / 15; if (ay + dy * t < this.h(ax + dx * t, az + dz * t) + 4) return false; }
    return true;
  }

  /** ISA with the biome's surface temperature offset. */
  air(y: number): void {
    const h = clamp(y, 0, 20000), T = Math.max(216.65, 288.15 - 0.0065 * h) + this.isa * Math.max(0, 1 - h / 11000);
    const pr = h < 11000 ? Math.pow(1 - 2.25577e-5 * h, 5.2559) : 0.22336 * Math.exp((11000 - h) / 6341.6);
    this.rho = (101325 * pr) / (287.05 * T); this.snd = Math.sqrt(401.87 * T);
  }
  windX(y: number): number { return this.env.w.wind * (0.4 + Math.min(1.5, y / 5000)) * Math.cos(0.6 + y * 0.00012); }
  windZ(y: number): number { return this.env.w.wind * (0.4 + Math.min(1.5, y / 5000)) * Math.sin(0.6 + y * 0.00012); }

  /** Gives slot i an aircraft; stores are topped up to what it can carry. */
  equip(i: number, k: Kit): void {
    const kit = (this.kits[i] = cleanKit(k)); this.pf.set(tune(kit), i * PZ); this.rearm(i);
    if (!this.pf[i * PZ + PF.SWEEP]) this.sweep[i] = 0;
  }
  private rearm(i: number): void { this.msl[i] = fullRails(this.pf, i * PZ); this.ammo[i] = this.pf[i * PZ + PF.AMMO]; this.flares[i] = this.pf[i * PZ + PF.FLR]; this.gunH[i] = 0; this.jam[i] = 0; }
  /** Right wingtip in the body frame; a swing wing carries it back. */
  tip(i: number, o: number[] | Float64Array, at = 0): void {
    const t = JETS[this.kits[i].jet].tip, a = SWEEP_MAX * this.sweep[i]; o[at + 1] = t[1]; if (!a) { o[at] = t[0]; o[at + 2] = t[2]; return; }
    const s = Math.sin(a), c = Math.cos(a), x = t[0] - PIVOT_X, z = t[2] - PIVOT_Z; o[at] = PIVOT_X + x * c - z * s; o[at + 2] = PIVOT_Z + x * s + z * c;
  }
  private wt = [0, 0, 0]; private sk = new Float32Array(5);

  // ── lifecycle ──────────────────────────────────────────────────────────────
  place(i: number, x: number, y: number, z: number, hdg: number, v = 235): void {
    const a = i * 3, b = i * 4;
    this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z;
    qeuler(this.q, b, hdg, 0, 0);
    this.vel[a] = Math.sin(hdg) * v; this.vel[a + 1] = 0; this.vel[a + 2] = -Math.cos(hdg) * v;
    this.om[a] = this.om[a + 1] = this.om[a + 2] = 0;
    this.st[i] = ST.FLY; this.hull[i] = 100; this.hide[i] = 0; this.rearm(i); this.spool[i] = 0.72; this.ab[i] = 0; this.lock[i] = 0; this.tgt[i] = -1;
    this.inv[i] = 2.5; this.dieT[i] = 0; this.rollT[i] = 0; this.hurtT[i] = 99; this.cN[i] = 1; this.cP[i] = 0; this.cT[i] = 0.72; this.brake[i] = 0; this.gunT[i] = 9;
    for (let k = 0; k < 3; k++) this.ppos[a + k] = this.rpos[a + k] = this.pos[a + k];
    for (let k = 0; k < 4; k++) this.pq[b + k] = this.rq[b + k] = this.q[b + k];
    for (let k = 0; k < this.fx.trails.length / (MJ * 2); k++) { const L = this.fx.trails.length / MJ; this.fx.trails[i * L + k] = 0; this.fx.trails[i * L + L / 2 + k] = 0; }
    if (i === 0) { this.gammaHold = NaN; this.gStrain = this.redout = 0; }
  }
  /** Safe spawn near (x, z): clears terrain within a few seconds of flight. */
  spawnAt(i: number, x: number, z: number, hdg: number, agl = 900): void {
    let top = 0;
    for (let k = 0; k <= 12; k++) top = Math.max(top, this.ground(x + Math.sin(hdg) * k * 260, z - Math.cos(hdg) * k * 260));
    this.place(i, x, Math.max(700, top + agl), z, hdg);
  }
  teleport(biome: number): void {
    const s = this.world.spawn, cx = s[biome * 2], cz = s[biome * 2 + 1];
    // stand off a few kilometres from the heart of the region and face it, wherever the view is most open and varied
    let bx = cx, bz = cz, best = 0, bs = -1e9;
    for (let k = 0; k < 16; k++) for (const off of [2600, 3700]) {
      const a = (k / 16) * 6.283, x = cx - Math.sin(a) * off, z = cz + Math.cos(a) * off, h0 = this.ground(x, z); let hi = 0, dev = 0, far = 0, last = h0;
      for (let d = 300; d < 6400; d += 300) { const g = this.ground(x + Math.sin(a) * d, z - Math.cos(a) * d); if (d < 2400) hi = Math.max(hi, g); else far = Math.max(far, g); dev += Math.abs(g - last); last = g; }
      const sc = dev * 0.4 - Math.max(0, hi - h0 - 120) * 1.6 - h0 * 0.35 + Math.min(900, far) * 0.3 - Math.abs(wrapPi(a - this.env.sun.az)) * 45 - (off > 3000 ? 60 : 0);
      if (sc > bs) { bs = sc; best = a; bx = x; bz = z; }
    }
    this.spawnAt(0, bx, bz, best, 480);
  }
  setBots(n: number, skill: number, wingman: boolean): void {
    const names = ["FALCON-1", "CRIMSON-1", "DART-3", "VALKYRIE", "FALCON-2", "CRIMSON-2", "DART-5", "SABRE-9"];
    for (let k = 1; k <= 9; k++) {
      const on = k <= 8 ? k <= n : wingman, w = k === 9;
      this.skill[k] = clamp(skill * 0.4 + 0.12 + (k & 1 ? 0 : 0.16), 0, 1);
      if (!on) { if (this.st[k] !== ST.OFF && this.kind[k] !== KIND.REMOTE) this.st[k] = ST.OFF; continue; }
      if (this.st[k] !== ST.OFF) continue;
      this.kind[k] = w ? KIND.WING : KIND.BOT; this.team[k] = w ? 0 : 1; this.names[k] = w ? "VIPER-2" : names[k - 1]; this.equip(k, w ? wingKit(this.kits[0]) : BOT_KITS[k - 1]); this.kills[k] = this.deaths[k] = 0;
      this.respawnBot(k);
    }
  }
  respawnBot(k: number): void {
    const a = Math.random() * 6.283, d = this.kind[k] === KIND.WING ? 160 : 3800 + Math.random() * 3600, x = this.pos[0] + Math.sin(a) * d, z = this.pos[2] - Math.cos(a) * d;
    this.spawnAt(k, x, z, a + Math.PI + (Math.random() - 0.5) * 1.6, 700 + Math.random() * 1500);
    for (let q = 0; q < 12; q++) this.ai[k * 12 + q] = 0;
    this.ai[k * 12 + 3] = 5 + Math.random() * 6; this.ai[k * 12 + 9] = Math.random();
  }

  // ── stepping ───────────────────────────────────────────────────────────────
  /** Advances by a variable frame time using fixed ticks; returns ticks run. */
  advance(dt: number): number {
    this.acc += Math.min(dt, 0.12);
    let n = 0;
    while (this.acc >= DT) { this.step(); this.acc -= DT; n++; }
    const a = this.acc / DT, p = this.pos, q = this.q, pp = this.ppos, pq = this.pq, r = this.rpos, rq = this.rq;
    for (let i = 0; i < MJ; i++) {
      if (this.st[i] === ST.OFF) continue;
      for (let k = i * 3; k < i * 3 + 3; k++) r[k] = pp[k] + (p[k] - pp[k]) * a;
      const o = i * 4, d = pq[o] * q[o] + pq[o + 1] * q[o + 1] + pq[o + 2] * q[o + 2] + pq[o + 3] * q[o + 3], s = d < 0 ? -1 : 1;
      let l = 0;
      for (let k = o; k < o + 4; k++) { rq[k] = pq[k] + (q[k] * s - pq[k]) * a; l += rq[k] * rq[k]; }
      l = 1 / Math.sqrt(l); for (let k = o; k < o + 4; k++) rq[k] *= l;
    }
    this.alpha = a;
    return n;
  }
  alpha = 0;

  private step(): void {
    const dt = DT;
    this.time += dt; this.tick++;
    this.ppos.set(this.pos); this.pq.set(this.q);
    if (this.tick % 20 === 0) {
      const b = this.env.biome;
      this.isa = blend(b, BF.ISA); for (let c = 0; c < 3; c++) this.dustC[c] = blend(b, BF.DR + c);
    }
    this.calm += dt; this.hitT += dt; this.evadeT += dt; this.killT += dt;
    this.shake *= 1 - 5 * dt;
    this.inbound = 0; this.inboundDist = 1e9;
    if (this.st[0] === ST.FLY) this.pilot(dt);
    for (let i = 1; i < MJ; i++) {
      if (this.st[i] !== ST.FLY || (this.kind[i] !== KIND.BOT && this.kind[i] !== KIND.WING) || !this.isHost) continue;
      if ((this.tick + i * 3) % 6 === 0) botThink(this, i, dt * 6);
      botFly(this, i, dt);
    }
    for (let i = 0; i < MJ; i++) {
      const s = this.st[i];
      if (s === ST.OFF) continue;
      if (s === ST.DEAD) {
        this.dieT[i] -= dt;
        if (this.dieT[i] <= 0 && this.kind[i] !== KIND.REMOTE && (this.isHost || i === 0)) {
          if (i === 0) { const x = this.pos[0], z = this.pos[2]; this.spawnAt(0, x, z, Math.random() * 6.283, 1300); this.hooks.net(["spawn"]); } else this.respawnBot(i);
        }
        continue;
      }
      if (this.kind[i] === KIND.REMOTE || (!this.isHost && i > 0)) { this.remote(i, dt); this.derive(i, dt); this.jetFx(i); continue; }
      this.weapons(i, dt);
      if (s === ST.SKID) this.skid(i, dt); else this.aero(i, dt);
      this.derive(i, dt);
      this.jetFx(i);
      if (s !== ST.SKID) this.collide(i, dt);
    }
    this.bullets(dt); this.missiles(dt); this.flareStep(dt); this.debris(dt);
    this.fx.step(dt, this.windX(1500), this.windZ(1500));
    if (this.st[0] === ST.FLY) this.physiology(dt);
  }

  basis(i: number): void { qrot(this.q, i * 4, 0, 0, -1, this.f); qrot(this.q, i * 4, 0, 1, 0, this.u); qrot(this.q, i * 4, 1, 0, 0, this.r); }

  // ── player fly-by-wire laws ────────────────────────────────────────────────
  private pilot(dt: number): void {
    const p = this.inp, v = this.vel;
    this.basis(0);
    const f = this.f, u = this.u, r = this.r, V = Math.max(60, this.tas[0]);
    const pitch = Math.asin(clamp(f[1], -1, 1)), bank = Math.atan2(-r[1], u[1]), gamma = Math.asin(clamp(v[1] / V, -1, 1));
    let mx = p.mx, my = p.my;
    this.cT[0] = p.boost ? 1 : p.thr; this.cAB[0] = p.boost ? 1 : 0; this.cB[0] = p.brake ? 1 : 0; this.firing[0] = p.gun ? 1 : 0;
    const agl = this.agl[0];
    if (this.orbit || !p.active) {
      // idle autopilot: level S-turns; pause orbit: steady holding turn
      const safe = Math.max(this.lookAhead(v[0], v[2]) + 420, 900);
      mx = this.orbit ? 0.42 : 0.46 * Math.sin(this.time * 0.21);
      my = clamp((safe - this.pos[1]) * 0.0016 - gamma * 1.4, -0.35, 0.8);
      this.cT[0] = 0.74; this.cAB[0] = 0; this.cB[0] = 0; this.firing[0] = 0; this.gammaHold = NaN;
    } else if (p.topDown) {
      const hdg = Math.atan2(v[0], -v[2]), e = wrapPi(p.bearing - hdg), safe = this.lookAhead(v[0], v[2]) + 230;
      mx = clamp(e * 1.5, -1, 1);
      my = clamp((Math.max(safe, this.altHold) - this.pos[1]) * 0.0022 - gamma * 1.5, -0.4, 1);
    }
    if (!p.topDown) this.altHold = this.pos[1];
    const gm = this.pf[PF.GMAX], cosb = Math.max(0.17, Math.cos(bank)), steep = smooth(0.95, 1.3, Math.abs(pitch));
    // level-turn load factor, plus flight-path hold when the stick is centred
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
    // bank command, blending to pure roll rate near the vertical and holding inverted loops
    const want = mx * 1.44, over = smooth(0.3, 0.75, my) * smooth(1.5, 2.2, Math.abs(bank));
    let roll = clamp((want - bank) * 3.4, -4.1, 4.1) * (1 - steep) * (1 - over) + mx * 3 * Math.max(steep, over);
    if (this.rollT[0] > 0) {
      const t = 1 - this.rollT[0] / 0.92;
      roll = this.rollDir[0] * 6.83 * 1.35 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.7; n = 2.4;
    }
    this.terrainWarning(dt, V, bank);
    if (this.gcasOn > 0) { roll = clamp(-bank * 5, -4.6, 4.6); n = Math.abs(bank) < 0.9 ? gm : 2; this.cAB[0] = 1; this.cT[0] = 1; this.cB[0] = 0; }
    this.cN[0] = clamp(n, -2.8, nMax); this.cP[0] = roll;
    void agl;
  }
  altHold = 1500;

  /** Highest ground over the next few seconds along (vx, vz). */
  lookAhead(vx: number, vz: number, i = 0): number {
    const x = this.pos[i * 3], z = this.pos[i * 3 + 2];
    let h = 0;
    for (let t = 0; t <= 9; t += 0.75) h = Math.max(h, this.ground(x + vx * t, z + vz * t));
    return h;
  }

  /**
   * Lowest clearance on the way out, if a pull of `a` m/s² starts `delay` seconds from now: the jet flies an arc
   * through the real terrain ahead, and past its wing tips. Unlike a constant upward push this holds in steep dives too,
   * where most of the lift only bends the path towards the horizon at first.
   */
  private wayOut(delay: number, a: number, V: number): number {
    const v = this.vel, u = this.u, x = this.pos[0], z = this.pos[2], h = Math.hypot(v[0], v[2]); let hx = v[0], hz = v[2], g = Math.atan2(v[1], h), y = this.pos[1], s = 0, low = 1e9;
    if (h < V * 0.2) { hx += u[0] * V * 0.2; hz += u[2] * V * 0.2; } // straight down, it comes out towards whatever the canopy faces
    const l = 1 / (Math.hypot(hx, hz) || 1); hx *= l; hz *= l;
    for (let t = 0.1; t < 8; t += 0.1) {
      if (t > delay) g = Math.min(1.3, g + ((a - G * Math.cos(g)) / V) * 0.1); s += Math.cos(g) * V * 0.1; y += Math.sin(g) * V * 0.1;
      const X = x + hx * s, Z = z + hz * s, c = y - Math.max(this.ground(X, Z), this.ground(X - hz * 26, Z + hx * 26), this.ground(X + hz * 26, Z - hx * 26)); if (c < low) low = c; if (low < -90) break;
    }
    return low;
  }
  private out = 1e9; private outLate = 1e9; private room = 14;
  /** Drives PULL UP, and Auto-GCAS when it is switched on. */
  private terrainWarning(dt: number, V: number, bank: number): void {
    const x = this.pos[0], y = this.pos[1], z = this.pos[2], vx = this.vel[0], vy = this.vel[1], vz = this.vel[2];
    if (this.tick % 3 === 0) {
      // what the wing can really give at this speed and height, less a margin for the time it takes to build up
      this.air(y); const pf = this.pf, lift = (0.5 * this.rho * V * V * S * REF.CLA * pf[PF.CLA] * (pf[PF.SWEEP] > 0 ? 0.8 : 1) * pf[PF.AMAX]) / pf[PF.MASS], a = Math.min(pf[PF.GMAX] * smooth(60, 130, V) * G, lift) * 0.78, roll = Math.max(0, Math.abs(bank) - 0.5) / 3.4;
      // the faster the ground comes closer, the more room is kept; level flight just above the waves is nobody's business
      const now = this.ground(x, z); let top = now; for (let t = 0.5; t <= 3; t += 0.5) top = Math.max(top, this.ground(x + vx * t, z + vz * t));
      this.room = clamp(16 + Math.max(0, (top - now) / 3 - vy) * 0.4, 16, 90); this.out = this.wayOut(0.4 + roll, a, V); this.outLate = this.wayOut(1.5 + roll, a * 0.85, V);
    }
    this.pullUp = this.outLate < this.room * 0.6 ? Math.min(1, this.pullUp + dt * 8) : Math.max(0, this.pullUp - dt * 4);
    if (!this.gcas) { this.gcasOn = 0; return; }
    if (this.out < this.room) this.gcasOn = 0.4;
    else if (this.gcasOn > 0) {
      // controls are handed back only on a path that stays clear by itself
      let low = 1e9; for (let t = 0.25; t <= 5; t += 0.25) low = Math.min(low, y + vy * t - this.ground(x + vx * t, z + vz * t)); this.gcasOn = low < 110 ? 0.4 : this.gcasOn - dt;
    }
  }

  // ── aerodynamics ───────────────────────────────────────────────────────────
  aero(i: number, dt: number): void {
    const a = i * 3, b = i * 4, p = this.pos, v = this.vel, om = this.om, t = this.t3, dying = this.st[i] === ST.DYING, w = this.env.w;
    const y = p[a + 1], f0 = i * PZ, pf = this.pf, sv = pf[f0 + PF.SWEEP] > 0, sw = sweepK(this.sweep[i], this.sk), mass = pf[f0 + PF.MASS], WT = mass * G, amax = pf[f0 + PF.AMAX], CLA = REF.CLA * pf[f0 + PF.CLA] * (sv ? sw[3] : 1), pk = pf[f0 + PF.PITCH], rk = pf[f0 + PF.ROLL] * (sv ? sw[4] : 1);
    this.air(y);
    const rho = this.rho, snd = this.snd;
    // turbulence: weather, convection inside cloud, ridge rotor close to steep ground
    const cl = this.cloudAt(p[a], y, p[a + 2]), low = smooth(900, 60, this.agl[i]), amp = w.turb * (2.2 + 5.5 * low * 0.5 + 9 * cl) + cl * 3.5 + low * this.rough(i) * 4;
    const tt = this.time * 0.9 + i * 31, gy = amp * (noise1(tt * 1.7, 1 + i) + 0.6 * noise1(tt * 4.3, 5 + i)) + cl * (w.storm * 9 + 2.5) * noise1(tt * 0.35, 9 + i), gx = amp * 0.7 * noise1(tt * 1.3, 3 + i);
    const ax = v[a] - this.windX(y) * 0.35 - gx, ay = v[a + 1] - gy, az = v[a + 2] - this.windZ(y) * 0.35;
    const V = Math.max(12, Math.sqrt(ax * ax + ay * ay + az * az)), iV = 1 / V;
    qinv(this.q, b, ax, ay, az, t);
    const al = Math.atan2(-t[1], Math.max(1, -t[2])), be = Math.asin(clamp(t[0] * iV, -1, 1)), qb = 0.5 * rho * V * V, M = V / snd;
    this.basis(i);
    const f = this.f, u = this.u, r = this.r;

    // engine spool, burner light-off
    const cT = dying ? 0.25 : this.cT[i];
    this.spool[i] += (cT - this.spool[i]) * ease(cT > this.spool[i] ? 1.1 : 1.6, dt);
    const lit = this.cAB[i] && this.spool[i] > 0.86 && !dying;
    this.ab[i] += ((lit ? 1 : 0) - this.ab[i]) * ease(lit ? 4.5 : 7, dt);
    this.brake[i] += ((this.cB[i] ? 1 : 0) - this.brake[i]) * ease(6, dt);

    // attitude loops
    const auth = clamp(qb / 8500, 0.08, 1), cl0 = this.nz[i];
    let aCmd = clamp((this.cN[i] * WT) / (qb * S * CLA), -0.16, amax), pCmd = this.cP[i] * rk * (0.35 + 0.65 * auth);
    if (dying) { aCmd = 0.3; pCmd = 0; }
    const qCmd = clamp((cl0 - u[1]) * G * iV + 4.6 * pk * (aCmd - al), -0.7 * pk, 1.25 * pk);
    om[a] += (qCmd - om[a]) * Math.min(1, 10 * pk * auth * dt);
    om[a + 2] += (-pCmd - om[a + 2]) * Math.min(1, 8.5 * rk * auth * dt);
    om[a + 1] += (r[1] * G * iV - 2.4 * be - om[a + 1]) * Math.min(1, 5 * auth * dt);
    if (dying) for (let k = 0; k < 3; k++) om[a + k] += this.spin[a + k] * dt;
    else if (amp > 1) { om[a + 2] += amp * 0.05 * noise1(tt * 3.1, 7 + i) * dt * 20; }
    qstep(this.q, b, om[a], om[a + 1], om[a + 2], dt);

    // forces
    const aa = Math.abs(al), sg = al < 0 ? -1 : 1;
    let CL = aa < amax + 0.05 ? CLA * al : sg * CLA * (amax + 0.05) * Math.max(0.35, 1 - (aa - amax) * 1.7);
    let ind = REF.IND * pf[f0 + PF.IND] * (sv ? sw[2] : 1);
    if (this.agl[i] < SPAN) { const g = 1 - this.agl[i] / SPAN; CL *= 1 + 0.09 * g; ind *= 1 - 0.4 * g; }
    if (dying) CL *= 0.35;
    const w0 = REF.WAVE * pf[f0 + PF.WAVE] * (sv ? sw[1] : 1), wave = M < 0.88 ? 0 : M < 1.06 ? w0 * smooth(0.88, 1.06, M) : w0 / (1 + (M - 1.06) * 1.5);
    const CD = REF.CD0 * pf[f0 + PF.CD0] * (sv ? sw[0] : 1) + ind * CL * CL + wave + this.brake[i] * 0.085 + (1 - this.hull[i] * 0.01) * 0.012 + Math.abs(be) * 0.25 + (dying ? 0.05 : 0);
    const L = qb * S * CL, D = qb * S * CD, Y = -qb * S * 0.95 * be, dr = Math.pow(rho / 1.225, pf[f0 + PF.LAPSE]);
    const T = dr * (pf[f0 + PF.DRY] * this.spool[i] * (1 - 0.1 * M) * (1 - this.ab[i]) + pf[f0 + PF.AB] * this.ab[i] * (1 + 0.2 * Math.min(2, M * M))) * (this.hull[i] < 30 ? 0.82 : 1);
    const ux = ax * iV, uy = ay * iV, uz = az * iV, d = u[0] * ux + u[1] * uy + u[2] * uz;
    let lx = u[0] - d * ux, ly = u[1] - d * uy, lz = u[2] - d * uz; const ll = 1 / Math.sqrt(lx * lx + ly * ly + lz * lz + 1e-9); lx *= ll; ly *= ll; lz *= ll;
    const Fx1 = L * lx + T * f[0] - D * ux + Y * r[0], Fy = L * ly + T * f[1] - D * uy + Y * r[1], Fz = L * lz + T * f[2] - D * uz + Y * r[2];
    v[a] += (Fx1 / mass) * dt; v[a + 1] += (Fy / mass - G) * dt; v[a + 2] += (Fz / mass) * dt;
    p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
    if (p[a + 1] > 16500) { p[a + 1] = 16500; if (v[a + 1] > 0) v[a + 1] = 0; }
    this.nz[i] = finite((Fx1 * u[0] + Fy * u[1] + Fz * u[2]) / WT, 1); this.aoa[i] = finite(al); this.beta[i] = finite(be);
    if (!Number.isFinite(p[a] + p[a + 1] + p[a + 2] + v[a] + v[a + 1] + v[a + 2] + this.q[b])) this.spawnAt(i, finite(this.ppos[a]), finite(this.ppos[a + 2]), 0, 1200);

    // visible control surfaces
    const e = clamp((qCmd - om[a]) * 0.5 + aCmd * 0.55, -0.42, 0.5), l = clamp((this.cP[i] + om[a + 2]) * 0.09 + this.cP[i] * 0.055, -0.34, 0.34), s = this.surf, k = i * 5, z = ease(16, dt);
    s[k] += (-e - l * 0.6 - s[k]) * z; s[k + 1] += (-e + l * 0.6 - s[k + 1]) * z; s[k + 2] += (l + this.brake[i] * 0.5 + smooth(0.16, 0.36, al) * 0.25 - s[k + 2]) * z; s[k + 3] += (-l + this.brake[i] * 0.5 + smooth(0.16, 0.36, al) * 0.25 - s[k + 3]) * z; s[k + 4] += (clamp(-om[a + 1] * 0.6 - be * 1.5, -0.4, 0.4) - s[k + 4]) * z;
  }

  /** Coverage-based cloud density proxy; matches the visible deck closely enough for gameplay. */
  cloudAt(x: number, y: number, z: number): number {
    const w = this.env.w;
    if (y < w.base || y > w.top || !this.cloudFn) return 0;
    return this.cloudFn(x, y, z);
  }
  cloudFn: ((x: number, y: number, z: number) => number) | null = null;

  private rough(i: number): number {
    const x = this.pos[i * 3], z = this.pos[i * 3 + 2];
    return Math.min(1, Math.abs(this.ground(x + 260, z) - this.ground(x - 260, z)) / 380 + Math.abs(this.ground(x, z + 260) - this.ground(x, z - 260)) / 380);
  }

  /** Derived air data and vapour intensities. */
  private derive(i: number, dt: number): void {
    const a = i * 3, v = this.vel, V = Math.sqrt(v[a] * v[a] + v[a + 1] * v[a + 1] + v[a + 2] * v[a + 2]);
    this.air(this.pos[a + 1]);
    const m0 = this.mach[i], m1 = V / this.snd;
    this.tas[i] = V; this.mach[i] = m1; this.ias[i] = V * Math.sqrt(this.rho / 1.225); this.agl[i] = this.pos[a + 1] - this.ground(this.pos[a], this.pos[a + 2]);
    if (this.pf[i * PZ + PF.SWEEP] > 0) this.sweep[i] += (sweepAt(m1) - this.sweep[i]) * ease(1.3, dt);
    if ((m0 < 1 && m1 >= 1) || (m0 > 1.001 && m1 <= 1 && false)) { this.hooks.sound("boom", this.pos[a], this.pos[a + 1], this.pos[a + 2]); if (i === 0) this.shake = Math.max(this.shake, 0.7); }
    const hum = this.env.humidity, n = Math.abs(this.nz[i]);
    const vt = clamp((smooth(3.2, 7.5, n) * (0.35 + hum) + smooth(0.2, 0.4, this.aoa[i]) * 0.5) * smooth(8500, 5500, this.pos[a + 1]) * smooth(70, 130, V), 0, 1);
    this.vap[i] += (vt - this.vap[i]) * ease(6, dt);
    this.pg[i] = Math.exp(-(((m1 - 1.0) / 0.017) ** 2)) * (0.3 + hum * 0.8) * smooth(10500, 7000, this.pos[a + 1]);
    const bt = smooth(0.25, 0.42, Math.abs(this.aoa[i])) + 0.4 * Math.exp(-(((m1 - 0.97) / 0.035) ** 2));
    this.buf[i] += (bt - this.buf[i]) * ease(7, dt);
    this.hurtT[i] += dt; if (this.inv[i] > 0) this.inv[i] -= dt;
    if (this.rollT[i] > 0) this.rollT[i] -= dt;
    if (this.st[i] === ST.FLY && this.hurtT[i] > 6 && this.hull[i] < 100) this.hull[i] = Math.min(100, this.hull[i] + 7 * dt);
  }

  private jetFx(i: number): void {
    const a = i * 3, p = this.pos, v = this.vel, fx = this.fx, t = this.t3, near = this.near(i);
    if ((this.tick & 1) === 0) {
      const s = this.vap[i] + (this.rollT[i] > 0 ? 0.55 : 0);
      const w = this.wt; this.tip(i, w); for (let k = 0; k < 2; k++) { qrot(this.q, i * 4, k ? w[0] : -w[0], w[1], w[2], t); fx.trail(i * 2 + k, p[a] + t[0], p[a + 1] + t[1], p[a + 2] + t[2], Math.min(1, s)); }
    }
    if (near > 6500) return;
    const hull = this.hull[i];
    if (hull < 42 && this.st[i] !== ST.SKID) {
      const nz = JETS[this.kits[i].jet].noz; qrot(this.q, i * 4, nz[0], 0.1, nz[2] - 0.6, t);
      if (this.st[i] === ST.DYING || (this.tick & 3) === 0) fx.burn(p[a] + t[0], p[a + 1] + t[1], p[a + 2] + t[2], v[a], v[a + 1], v[a + 2], this.st[i] === ST.DYING ? 1 : hull < 22 ? 0.5 : 0.1, this.st[i] === ST.DYING ? 1.5 : 1);
    }
    // downwash: spray over water, dust or snow over land
    const agl = this.agl[i];
    if (agl < 46 && this.tas[i] > 70 && (this.tick & 1) === 0 && fx.n(1.6) > 0) {
      const k = smooth(46, 9, agl), wat = this.h(p[a], p[a + 2]) < 0;
      for (let s = -1; s <= 1; s += 2) {
        const l = 1 / Math.max(1, Math.sqrt(v[a] * v[a] + v[a + 2] * v[a + 2])), sx = -v[a + 2] * l * s * 5, sz = v[a] * l * s * 5, x = p[a] + sx - v[a] * 0.03, z = p[a + 2] + sz - v[a + 2] * 0.03;
        fx.dust(x, this.ground(x, z), z, v[a] + sx * 6, v[a + 2] + sz * 6, this.dustC, k, wat);
      }
      if (wat && (this.tick & 15) === 0) fx.ring(p[a], 0.4, p[a + 2], 0, 1, 0, 3, 16, 2.6, 1, 0.4 * k);
    }
  }
  /** Distance from aircraft 0, wrap aware. */
  near(i: number): number { const dx = wrapD(this.pos[i * 3] - this.pos[0]), dy = this.pos[i * 3 + 1] - this.pos[1], dz = wrapD(this.pos[i * 3 + 2] - this.pos[2]); return Math.sqrt(dx * dx + dy * dy + dz * dz); }

  private physiology(dt: number): void {
    const n = this.nz[0];
    this.gStrain = clamp(this.gStrain + (n > 6.5 ? (n - 6.2) * 0.19 : -0.75) * dt, 0, 1);
    this.redout = clamp(this.redout + (n < -2.2 ? (-n - 1.8) * 0.6 : -1.1) * dt, 0, 1);
  }

  // ── collisions, crash dynamics ─────────────────────────────────────────────
  private collide(i: number, dt: number): void {
    const a = i * 3, p = this.pos, v = this.vel, st = this.st[i];
    if (st === ST.DYING) {
      this.dieT[i] -= dt;
      if (this.dieT[i] <= 0) { this.blast(i, 0.95); return; }
    }
    const raw = this.h(p[a], p[a + 2]), g = raw > 0 ? raw : 0, clr = p[a + 1] - g;
    if (clr < 1.7) {
      const V = Math.max(1, this.tas[i]);
      if (raw <= 0) {
        const ang = Math.asin(clamp(-v[a + 1] / V, 0, 1)) / DEG;
        if (ang < 12 && st === ST.FLY) this.waterSkip(i); else this.waterPlunge(i);
      } else {
        this.normal(p[a], p[a + 2]);
        const n = this.nrm, ang = Math.asin(clamp(-(v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2]) / V, 0, 1)) / DEG;
        if (ang < 15 && st === ST.FLY) this.startSkid(i); else this.groundImpact(i);
      }
      return;
    }
    // mid-air
    if (st === ST.FLY && this.inv[i] <= 0) for (let j = i + 1; j < MJ; j++) {
      if (this.st[j] !== ST.FLY || this.inv[j] > 0) continue;
      const b = j * 3, dx = wrapD(p[b] - p[a]), dy = p[b + 1] - p[a + 1], dz = wrapD(p[b + 2] - p[a + 2]);
      if (dx * dx + dy * dy + dz * dz < 105) {
        this.fx.explosion(p[a] + dx / 2, p[a + 1] + dy / 2, p[a + 2] + dz / 2, v[a], v[a + 1], v[a + 2], 0.5);
        this.hooks.feed(`${this.label(i)} and ${this.label(j)} collided`);
        this.kill(i, -1, "collision"); if (this.kind[j] !== KIND.REMOTE) this.kill(j, -1, "collision");
      }
    }
  }
  label(i: number): string { return i === 0 ? this.names[0] || "You" : this.names[i]; }

  /** Structural failure: sheds a wing or engine bay and departs controlled flight. */
  kill(i: number, by: number, why: string): void {
    if (this.st[i] !== ST.FLY) return;
    const a = i * 3, s = Math.random() < 0.5 ? -1 : 1;
    this.st[i] = ST.DYING; this.hull[i] = 0; this.dieT[i] = 1.5 + Math.random(); this.firing[i] = 0;
    this.spin[a] = 1.4 + Math.random() * 1.6; this.spin[a + 1] = (Math.random() - 0.5) * 2.4; this.spin[a + 2] = s * (5 + Math.random() * 5);
    this.hide[i] |= s > 0 ? (1 << PART.WING_R) | (1 << PART.FLAP_R) : (1 << PART.WING_L) | (1 << PART.FLAP_L);
    this.chunk(i, s > 0 ? PART.WING_R : PART.WING_L, 0.35, 26, true);
    // a V-tail sheds a ruddervator, a single fin goes whole
    if (Math.random() < 0.6) { const j = this.kits[i].jet, F = j === 3 ? (s > 0 ? PART.STAB_R : PART.STAB_L) : j === 4 || s > 0 ? PART.FIN_R : PART.FIN_L; this.hide[i] |= (1 << F) | (j === 3 ? 0 : 1 << (F === PART.FIN_R ? PART.RUD_R : PART.RUD_L)); this.chunk(i, F, 0.3, 20, false); }
    this.fx.explosion(this.pos[a], this.pos[a + 1], this.pos[a + 2], this.vel[a], this.vel[a + 1], this.vel[a + 2], 0.42);
    this.hooks.sound("break", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (this.autoEject || i > 0) this.eject(i);
    this.deaths[i]++;
    if (by >= 0 && by !== i) { this.kills[by]++; this.hooks.feed(`${this.label(by)} ▸ ${this.label(i)}${why === "missile" ? "  missile" : why === "gun" ? "  guns" : ""}`, by === 0 ? "#7dffb0" : i === 0 ? "#ff6b6b" : undefined); if (by === 0) { this.killT = 0; this.hooks.sound("confirm", 0, 0, 0); } }
    if (i === 0) { this.shake = 1.4; this.hooks.net(["die", by >= 0 ? this.netId[by] : 0, s, why]); }
    else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bdie", this.netId[i], by >= 0 ? this.netId[by] : 0, s, why]);
  }
  /** Announces a detonation: 0 mid-air, 1 ground, 2 water. */
  private tell(i: number, type: number): void {
    if (i === 0) this.hooks.net(["boom", type]);
    else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bboom", this.netId[i], type]);
  }
  /** Replays a detonation reported by the machine that owns the aircraft. */
  netBoom(i: number, type: number): void {
    if (this.st[i] === ST.OFF || this.st[i] === ST.DEAD) return;
    if (this.st[i] === ST.FLY) this.st[i] = ST.DYING;
    this.normal(this.pos[i * 3], this.pos[i * 3 + 2]);
    if (type === 1) this.groundImpact(i); else if (type === 2) this.waterPlunge(i); else this.blast(i, 0.95);
  }
  /** Shifts the whole scene by a multiple of the world size, keeping coordinates small on long flights. */
  rebase(dx: number, dz: number): void {
    const mv = (a: Float64Array | Float32Array, st: number, live = -1) => { for (let o = 0; o < a.length; o += st) { if (live >= 0 && a[o + live] <= 0) continue; a[o] += dx; a[o + 2] += dz; } };
    mv(this.pos, 3); mv(this.ppos, 3); mv(this.rpos, 3); mv(this.bul, BS, 6); mv(this.mis, MS, MF.LIVE); mv(this.flr, FS, 6); mv(this.deb, DS, 14);
    for (let o = 0; o < this.mis.length; o += MS) { this.mis[o + MF.P] += dx; this.mis[o + MF.P + 2] += dz; }
    const f = this.fx; mv(f.p, 18, 6); mv(f.rings, 12, 8); mv(f.scars, 10, 9); mv(f.lights, 9, 7);
    for (let o = 0; o < f.trails.length; o += 4) if (f.trails[o] !== 0 || f.trails[o + 2] !== 0) { f.trails[o] += dx; f.trails[o + 2] += dz; }
  }

  private eject(i: number): void {
    const a = i * 3;
    this.hide[i] |= 1 << PART.CANOPY;
    this.basis(i);
    const u = this.u, v = this.vel, p = this.pos;
    this.debrisAdd(p[a], p[a + 1] + 1, p[a + 2], v[a] + u[0] * 16, v[a + 1] + u[1] * 16, v[a + 2] + u[2] * 16, PART.CANOPY, i, 5, 0);
    this.debrisAdd(p[a], p[a + 1] + 1.5, p[a + 2], v[a] * 0.96 + u[0] * 34, v[a + 1] + u[1] * 34 + 6, v[a + 2] * 0.96 + u[2] * 34, 100, i, 13, 0);
  }

  private chunk(i: number, part: number, inherit: number, sp: number, fire: boolean): void {
    const a = i * 3, v = this.vel, r = () => (Math.random() - 0.5) * 2 * sp;
    this.debrisAdd(this.pos[a], this.pos[a + 1], this.pos[a + 2], v[a] * (1 - inherit * Math.random()) + r(), v[a + 1] + r(), v[a + 2] * (1 - inherit * Math.random()) + r(), part, i, 7, fire ? 1 : 0.3);
  }
  debrisAdd(x: number, y: number, z: number, vx: number, vy: number, vz: number, part: number, jet: number, life: number, fire: number): void {
    const o = this.dh * DS, d = this.deb;
    this.dh = (this.dh + 1) % ND;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    for (let k = 0; k < 4; k++) d[o + 6 + k] = this.q[jet * 4 + k];
    const w = part === 100 ? 0 : 9;
    d[o + 10] = (Math.random() - 0.5) * w; d[o + 11] = (Math.random() - 0.5) * w; d[o + 12] = (Math.random() - 0.5) * w * 1.4;
    d[o + 13] = part; d[o + 14] = life; d[o + 15] = fire; d[o + 16] = jet; d[o + 17] = life;
  }

  /** Full disintegration along a reflection of the impact velocity. */
  private breakup(i: number, nx: number, ny: number, nz: number, keep: number): void {
    const a = i * 3, v = this.vel, d = v[a] * nx + v[a + 1] * ny + v[a + 2] * nz, e = 1.35;
    const rx = (v[a] - e * d * nx) * keep, ry = (v[a + 1] - e * d * ny) * keep, rz = (v[a + 2] - e * d * nz) * keep, sx = v[a], sy = v[a + 1], sz = v[a + 2];
    v[a] = rx; v[a + 1] = ry; v[a + 2] = rz;
    const H = this.hide[i];
    for (const part of [PART.WING_L, PART.WING_R, PART.FIN_L, PART.FIN_R, PART.STAB_L, PART.STAB_R, PART.NOZZLE]) if (!((H >> part) & 1)) this.chunk(i, part, 0.5, 34, Math.random() < 0.7);
    for (let k = this.fx.n(8); k > 0; k--) this.chunk(i, 101 + (k % 3), 0.6, 52, Math.random() < 0.5);
    v[a] = sx; v[a + 1] = sy; v[a + 2] = sz;
  }

  private endLife(i: number, after: number): void {
    this.st[i] = ST.DEAD; this.dieT[i] = after; this.vap[i] = 0; this.pg[i] = 0; this.ab[i] = 0;
    const a = i * 3;
    this.vel[a] = this.vel[a + 1] = this.vel[a + 2] = 0;
  }
  /** Mid-air detonation. */
  private blast(i: number, s: number): void {
    const a = i * 3, p = this.pos, v = this.vel;
    this.fx.explosion(p[a], p[a + 1], p[a + 2], v[a], v[a + 1], v[a + 2], s);
    this.breakup(i, 0, 1, 0, 0.7);
    this.hooks.sound("explode", p[a], p[a + 1], p[a + 2]);
    if (this.near(i) < 700) this.shake = Math.max(this.shake, 1.1);
    this.tell(i, 0);
    this.endLife(i, i === 0 ? 2.2 : 6);
  }
  private crashed(i: number, why: string): void {
    if (this.st[i] === ST.FLY || this.st[i] === ST.SKID) { this.deaths[i]++; this.hooks.feed(`${this.label(i)} ${why}`, i === 0 ? "#ffb02e" : undefined); }
  }

  groundImpact(i: number): void {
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
  private startSkid(i: number): void {
    const a = i * 3, v = this.vel, n = this.nrm, d = v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2];
    this.crashed(i, "bellied in");
    this.st[i] = ST.SKID; this.hull[i] = 0; this.dieT[i] = 1.25 + Math.random() * 0.7;
    v[a] -= d * n[0]; v[a + 1] -= d * n[1]; v[a + 2] -= d * n[2];
    this.basis(i);
    const s = this.r[1] < 0 ? 1 : -1; // the low wing goes first
    if (Math.abs(this.r[1]) > 0.12) { this.hide[i] |= s > 0 ? (1 << PART.WING_R) | (1 << PART.FLAP_R) : (1 << PART.WING_L) | (1 << PART.FLAP_L); this.chunk(i, s > 0 ? PART.WING_R : PART.WING_L, 0.3, 24, true); }
    this.spin[a] = 0; this.spin[a + 1] = s * -1.5; this.spin[a + 2] = -s * (0.6 + Math.random());
    this.hooks.sound("scrape", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (i === 0) { this.shake = 1.3; this.hooks.net(["die", 0, s, "skid"]); }
  }
  private skid(i: number, dt: number): void {
    const a = i * 3, p = this.pos, v = this.vel, om = this.om, V = Math.max(1, this.tas[i]);
    this.dieT[i] -= dt;
    const k = Math.max(0, 1 - (52 * dt) / V);
    v[a] *= k; v[a + 2] *= k; v[a + 1] -= G * dt;
    p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
    const g = this.ground(p[a], p[a + 2]);
    om[a] += (Math.random() - 0.5) * 9 * dt; om[a + 1] += this.spin[a + 1] * dt; om[a + 2] += this.spin[a + 2] * dt * 3;
    if (p[a + 1] < g + 1.3) {
      // ride the surface with damped bounces
      this.normal(p[a], p[a + 2]);
      const n = this.nrm, d = v[a] * n[0] + v[a + 1] * n[1] + v[a + 2] * n[2];
      if (d < 0) { v[a] -= d * n[0] * 1.3; v[a + 1] -= d * n[1] * 1.3; v[a + 2] -= d * n[2] * 1.3; }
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
    if (this.dieT[i] <= 0 || V < 24 || this.h(p[a], p[a + 2]) < 0) { this.st[i] = ST.DYING; this.normal(p[a], p[a + 2]); this.groundImpact(i); }
  }
  private waterSkip(i: number): void {
    const a = i * 3, p = this.pos, v = this.vel;
    this.crashed(i, "clipped the water");
    this.fx.waterColumn(p[a], p[a + 2], 0.55, v[a] * 0.3, v[a + 2] * 0.3);
    p[a + 1] = 2.4; v[a] *= 0.7; v[a + 2] *= 0.7; v[a + 1] = Math.abs(v[a + 1]) * 0.3 + 9 + Math.random() * 6;
    this.st[i] = ST.DYING; this.hull[i] = 0; this.dieT[i] = 2.6;
    const s = Math.random() < 0.5 ? -1 : 1;
    this.hide[i] |= s > 0 ? 1 << PART.STAB_R : 1 << PART.STAB_L; this.chunk(i, s > 0 ? PART.STAB_R : PART.STAB_L, 0.4, 18, false);
    this.spin[a] = 2.6; this.spin[a + 1] = s * 1.5; this.spin[a + 2] = s * 4.5;
    this.hooks.sound("splash", p[a], 0, p[a + 2], 0.8);
    if (i === 0) { this.shake = 1.4; this.hooks.net(["die", 0, s, "skip"]); }
  }
  waterPlunge(i: number): void {
    const a = i * 3, p = this.pos, v = this.vel;
    this.crashed(i, "went into the water");
    this.fx.waterColumn(p[a], p[a + 2], 1.45, v[a] * 0.1, v[a + 2] * 0.1);
    this.fx.explosion(p[a], 4, p[a + 2], v[a] * 0.12, 9, v[a + 2] * 0.12, 0.5);
    this.breakup(i, 0, 1, 0, 0.3);
    for (let k = this.fx.n(7); k > 0; k--) this.fx.add(PT.FIRE, p[a] + (Math.random() - 0.5) * 34, 1, p[a + 2] + (Math.random() - 0.5) * 34, 0, 1.5, 0, 1.4 + Math.random() * 1.5, 3, 7, 1, 1, 1, 0.8, 1, 1);
    this.hooks.sound("splash", p[a], 0, p[a + 2], 1.4);
    if (this.near(i) < 1000) this.shake = Math.max(this.shake, 1.2);
    p[a + 1] = 1.5;
    this.tell(i, 2);
    this.endLife(i, i === 0 ? 3 : 7);
  }

  // ── weapons ────────────────────────────────────────────────────────────────
  damage(i: number, amt: number, by: number, why: string, x: number, z: number): void {
    if (this.st[i] !== ST.FLY || this.inv[i] > 0) return;
    if (i === 0 && this.orbit && this.calm > 3) return; // paused and out of combat
    if (i === 0 || by === 0) this.calm = 0;
    if (this.kind[i] === KIND.REMOTE || (!this.isHost && i > 0)) { if (by === 0 || this.isHost) this.hooks.net(["hit", this.netId[i], Math.round(amt), why, by === 0 ? 0 : this.netId[by]]); this.hurtT[i] = 0; return; }
    this.hull[i] -= amt / this.pf[i * PZ + PF.HULL]; this.hurtT[i] = 0;
    if (i === 0) { this.hitT = 0; this.hitDir = Math.atan2(wrapD(x - this.pos[0]), -wrapD(z - this.pos[2])); this.shake = Math.max(this.shake, Math.min(1, amt / 22)); this.hooks.sound("hit", 0, 0, 0); }
    if (this.hull[i] <= 0) this.kill(i, by, why);
  }

  /** Closest hostile to the boresight, IR lock progress, trigger and countermeasures. */
  private weapons(i: number, dt: number): void {
    const a = i * 3, p = this.pos;
    this.gunT[i] += dt; this.mslT[i] += dt; this.flrT[i] += dt;
    if (this.st[i] !== ST.FLY) return;
    // auto re-arm
    const f0 = i * PZ, pf = this.pf, all = fullRails(pf, f0);
    if (this.msl[i] !== all && this.mslT[i] > 8) { for (let k = 0; k < 8; k++) if ((all >> k) & 1) if (!((this.msl[i] >> k) & 1)) { this.msl[i] |= 1 << k; break; } this.mslT[i] = 0; if (i === 0) this.hooks.sound("arm", 0, 0, 0); }
    if (this.flares[i] < pf[f0 + PF.FLR] && this.flrT[i] > pf[f0 + PF.FLRT]) { this.flares[i]++; this.flrT[i] = 0; }
    if (this.gunT[i] > 3 && this.ammo[i] < pf[f0 + PF.AMMO]) this.ammo[i] = Math.min(pf[f0 + PF.AMMO], this.ammo[i] + 2);
    // the barrels heat up under fire; run them too long and they need a moment
    const shoot = this.firing[i] === 1 && this.ammo[i] > 0 && !this.jam[i]; this.gunH[i] = clamp(this.gunH[i] + (shoot ? 1 / pf[f0 + PF.HEAT] : -0.3 * pf[f0 + PF.COOL]) * dt, 0, 1);
    if (this.gunH[i] >= 1 && !this.jam[i]) { this.jam[i] = 1; if (i === 0) this.hooks.flash("GUN HOT"); } else if (this.jam[i] && this.gunH[i] < 0.42) this.jam[i] = 0;
    if ((this.tick + i) % 6 === 0) this.seek(i, dt * 6);
    if (shoot) {
      this.basis(i);
      const f = this.f, u = this.u, r = this.r, v = this.vel;
      this.ammo[i]--; this.gunT[i] = 0;
      let dx = f[0], dy = f[1], dz = f[2];
      // gimballed gun: up to 2 deg of help towards the ballistic solution
      const t = this.tgt[i];
      if (t >= 0 && this.solve(i, t)) {
        const s = this.aim, c = dx * s[0] + dy * s[1] + dz * s[2], lim = i === 0 ? 0.9991 : 0.99925;
        if (c > lim) { dx = s[0]; dy = s[1]; dz = s[2]; } else if (c > 0.9975) { dx += (s[0] - dx) * 0.4; dy += (s[1] - dy) * 0.4; dz += (s[2] - dz) * 0.4; }
      }
      const sp = i === 0 ? 0.0026 : 0.0035 + (1 - this.skill[i]) * 0.006, x = p[a] + f[0] * 8 + r[0] * 0.95 + u[0] * 0.3, y = p[a + 1] + f[1] * 8 + r[1] * 0.95 + u[1] * 0.3, z = p[a + 2] + f[2] * 8 + r[2] * 0.95 + u[2] * 0.3;
      dx += (Math.random() - 0.5) * sp; dy += (Math.random() - 0.5) * sp; dz += (Math.random() - 0.5) * sp;
      const o = this.bh * BS, b = this.bul;
      this.bh = (this.bh + 1) % NB;
      b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = v[a] + dx * 1050; b[o + 4] = v[a + 1] + dy * 1050; b[o + 5] = v[a + 2] + dz * 1050; b[o + 6] = 2.1; b[o + 7] = i; b[o + 8] = i === 0 ? 4.6 : 2 + this.skill[i] * 1.7;
      this.fx.add(PT.GLOW, x, y, z, v[a], v[a + 1], v[a + 2], 0.045, 2.6 + Math.random() * 1.6, 1.4, 1, 0.8, 0.45, 0.95);
      if ((this.tick & 3) === 0) this.fx.light(x, y, z, 3, 2, 0.9, 30, 0.06);
      if (i === 0) this.calm = 0;
      if ((this.tick & 7) === 0 && i > 0) this.hooks.sound("gun", x, y, z, 0.7);
    }
  }

  readonly aim = new Float64Array(4);
  /** Lead solution with projectile drag and drop: unit direction in aim[0..2], time in aim[3]. */
  solve(i: number, t: number): boolean {
    const a = i * 3, b = t * 3, p = this.pos, v = this.vel, dx = wrapD(p[b] - p[a]), dy = p[b + 1] - p[a + 1], dz = wrapD(p[b + 2] - p[a + 2]);
    const rx = v[b] - v[a], ry = v[b + 1] - v[a + 1], rz = v[b + 2] - v[a + 2];
    let T = Math.sqrt(dx * dx + dy * dy + dz * dz) / 1050, X = 0, Y = 0, Z = 0;
    if (T > 2.2) return false;
    for (let k = 0; k < 4; k++) {
      X = dx + rx * T; Y = dy + ry * T + 4.905 * T * T; Z = dz + rz * T;
      const R = Math.sqrt(X * X + Y * Y + Z * Z);
      T = (Math.exp(0.00042 * R) - 1) / (0.00042 * 1050 * 1.12) ;
    }
    const l = 1 / Math.sqrt(X * X + Y * Y + Z * Z);
    this.aim[0] = X * l; this.aim[1] = Y * l; this.aim[2] = Z * l; this.aim[3] = T;
    return true;
  }

  hostile(i: number, j: number): boolean { return i !== j && !(this.team[i] === 0 && this.team[j] === 0) && !(this.team[i] === 1 && this.team[j] === 1); }

  /** Heat seen by a seeker: hot from behind and in burner, cold from the front. */
  heat(j: number, dx: number, dy: number, dz: number): number {
    qrot(this.q, j * 4, 0, 0, -1, this.t3, 6);
    const l = 1 / Math.max(1, Math.sqrt(dx * dx + dy * dy + dz * dz)), c = (this.t3[6] * dx + this.t3[7] * dy + this.t3[8] * dz) * l;
    return (0.28 + 0.72 * smooth(-0.5, 0.75, c)) * (0.6 + this.spool[j] * 0.4 + this.ab[j] * 1.1) * this.pf[j * PZ + PF.IR];
  }

  private seek(i: number, dt: number): void {
    const p = this.pos, a = i * 3;
    qrot(this.q, i * 4, 0, 0, -1, this.t3, 0);
    const fx = this.t3[0], fy = this.t3[1], fz = this.t3[2];
    let best = -1, bs = 0.86, bh = 0;
    for (let j = 0; j < MJ; j++) {
      if (this.st[j] !== ST.FLY || !this.hostile(i, j) || this.inv[j] > 1 || (this.paused[j] && this.hurtT[j] > 3)) continue;
      const b = j * 3, dx = wrapD(p[b] - p[a]), dy = p[b + 1] - p[a + 1], dz = wrapD(p[b + 2] - p[a + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > 7600) continue;
      const c = (dx * fx + dy * fy + dz * fz) / d, s = c - d * 1.2e-5 + (j === this.tgt[i] ? 0.02 : 0);
      if (c > 0.86 && s > bs) { bs = s; best = j; bh = this.heat(j, dx, dy, dz); }
    }
    if (best !== this.tgt[i]) { this.tgt[i] = best; this.lock[i] = Math.min(this.lock[i], 0.15); }
    if (best < 0) { this.lock[i] = Math.max(0, this.lock[i] - dt * 1.4); return; }
    const b = best * 3, dx = wrapD(p[b] - p[a]), dy = p[b + 1] - p[a + 1], dz = wrapD(p[b + 2] - p[a + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz), c = (dx * fx + dy * fy + dz * fz) / d;
    const w = this.env.w, wx = 1 - 0.3 * Math.max(w.storm, w.rain) - 0.35 * this.cloudAt(p[a] + dx * 0.5, p[a + 1] + dy * 0.5, p[a + 2] + dz * 0.5);
    this.los[i] = this.clear(p[a], p[a + 1], p[a + 2], dx, dy, dz) ? 1 : 0;
    const reach = 6200 * Math.sqrt(bh) * wx, sig = this.pf[best * PZ + PF.SIG], raw = bh / this.pf[best * PZ + PF.IR];
    if (this.los[i] && c > 0.93 && d < reach && d > 260) this.lock[i] = Math.min(1, this.lock[i] + dt * (0.24 + 0.62 * raw) * sig * (i === 0 ? 1.15 : 0.42 + this.skill[i] * 0.4));
    else this.lock[i] = Math.max(0, this.lock[i] - dt * (this.los[i] ? 0.8 : 2.5));
  }

  fireMissile(i: number, tgt = this.lock[i] >= 1 ? this.tgt[i] : -1, id = 0): boolean {
    if (this.st[i] !== ST.FLY || !this.msl[i]) return false;
    let k = -1;
    for (let q = 0; q < 8; q++) if ((this.msl[i] >> q) & 1) { k = q; break; }
    let m = -1;
    for (let q = 0; q < NM; q++) if (this.mis[q * MS + MF.LIVE] === 0) { m = q; break; }
    if (m < 0) return false;
    this.msl[i] &= ~(1 << k); this.mslT[i] = Math.min(this.mslT[i], 0);
    const o = m * MS, a = i * 3, r = JETS[this.kits[i].jet].rails[k], M = this.mis, t = this.t3;
    qrot(this.q, i * 4, r[0], r[1], r[2], t); this.basis(i);
    for (let q = 0; q < 3; q++) { M[o + q] = M[o + MF.P + q] = this.pos[a + q] + t[q]; M[o + 3 + q] = this.vel[a + q] + this.f[q] * 22 - this.u[q] * 5; }
    for (let q = 0; q < 4; q++) M[o + MF.Q + q] = this.q[i * 4 + q];
    M[o + MF.AGE] = 0; M[o + MF.LIVE] = 1; M[o + MF.OWN] = i; M[o + MF.TGT] = tgt; M[o + MF.FL] = -1; M[o + MF.LOST] = tgt < 0 ? 1 : 0; M[o + MF.ID] = id || (this.mid = (this.mid % 60000) + 1);
    this.fx.add(PT.GLOW, M[o], M[o + 1], M[o + 2], this.vel[a], this.vel[a + 1], this.vel[a + 2], 0.18, 5, 12, 1, 0.75, 0.4, 1);
    this.hooks.sound("launch", M[o], M[o + 1], M[o + 2]);
    if (i === 0) { this.calm = 0; this.hooks.net(["msl", M[o + MF.ID], tgt >= 0 ? this.netId[tgt] : 0]); } else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bmsl", this.netId[i], tgt >= 0 ? (tgt === 0 ? -1 : this.netId[tgt]) : 0]);
    return true;
  }

  dropFlares(i: number): boolean {
    if (this.st[i] !== ST.FLY || this.flares[i] <= 0) return false;
    this.flares[i]--; this.flrT[i] = 0;
    this.basis(i);
    const a = i * 3, v = this.vel, u = this.u, r = this.r, f = this.f;
    for (let k = 0; k < 8; k++) {
      const o = this.fh * FS, s = k & 1 ? 1 : -1, q = 16 + (k >> 1) * 7;
      this.fh = (this.fh + 1) % NF;
      for (let c = 0; c < 3; c++) {
        this.flr[o + c] = this.pos[a + c] - f[c] * (5 + k * 1.2);
        this.flr[o + 3 + c] = v[a + c] * 0.93 - u[c] * (16 + Math.random() * 9) + r[c] * s * q * 0.75 - f[c] * k * 5;
      }
      this.flr[o + 6] = 3.4 + Math.random() * 0.7; this.flr[o + 7] = i;
    }
    this.hooks.sound("flare", this.pos[a], this.pos[a + 1], this.pos[a + 2]);
    if (i === 0) this.hooks.net(["flr"]); else if (this.isHost && this.online && this.kind[i] === KIND.BOT) this.hooks.net(["bflr", this.netId[i]]);
    return true;
  }
  barrelRoll(i: number, dir: number): void {
    if (this.st[i] !== ST.FLY || this.rollT[i] > 0) return;
    this.rollT[i] = 0.92; this.rollDir[i] = dir >= 0 ? 1 : -1;
    this.hooks.sound("roll", this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
  }

  private bullets(dt: number): void {
    const b = this.bul, p = this.pos;
    for (let k = 0, o = 0; k < NB; k++, o += BS) {
      if (b[o + 6] <= 0) continue;
      b[o + 6] -= dt;
      const v = Math.sqrt(b[o + 3] * b[o + 3] + b[o + 4] * b[o + 4] + b[o + 5] * b[o + 5]), d = 1 - 0.00042 * v * dt;
      b[o + 3] *= d; b[o + 4] = b[o + 4] * d - G * dt; b[o + 5] *= d;
      const x0 = b[o], y0 = b[o + 1], z0 = b[o + 2], sx = b[o + 3] * dt, sy = b[o + 4] * dt, sz = b[o + 5] * dt;
      b[o] += sx; b[o + 1] += sy; b[o + 2] += sz;
      const own = b[o + 7], l2 = sx * sx + sy * sy + sz * sz;
      for (let j = 0; j < MJ; j++) {
        if (this.st[j] !== ST.FLY || !this.hostile(own, j)) continue;
        const a = j * 3, dx = wrapD(p[a] - x0), dy = p[a + 1] - y0, dz = wrapD(p[a + 2] - z0);
        let t = (dx * sx + dy * sy + dz * sz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = dx - sx * t, ey = dy - sy * t, ez = dz - sz * t;
        if (ex * ex + ey * ey + ez * ez < 44) {
          b[o + 6] = 0;
          this.fx.sparks(p[a] - ex * 0.4, p[a + 1] - ey * 0.4, p[a + 2] - ez * 0.4, this.vel[a] + b[o + 3] * 0.06, this.vel[a + 1], this.vel[a + 2] + b[o + 5] * 0.06, 7, 70);
          if (own === 0) this.hooks.sound("ping", 0, 0, 0);
          this.damage(j, b[o + 8], own, "gun", x0, z0);
          break;
        }
      }
      if (b[o + 6] > 0 && (k + this.tick) % 2 === 0) {
        const g = this.h(b[o], b[o + 2]);
        if (b[o + 1] < Math.max(0, g)) { b[o + 6] = 0; if (this.near(own) < 1e9) this.fx.impact(b[o], Math.max(0, g), b[o + 2], g < 0, this.dustC); }
      }
    }
  }

  private missiles(dt: number): void {
    const M = this.mis, p = this.pos, vj = this.vel;
    for (let k = 0, o = 0; k < NM; k++, o += MS) {
      if (M[o + MF.LIVE] === 0) continue;
      const age = (M[o + MF.AGE] += dt), burn = age > 0.12 && age < 3.1;
      M[o + MF.P] = M[o]; M[o + MF.P + 1] = M[o + 1]; M[o + MF.P + 2] = M[o + 2];
      let vx = M[o + 3], vy = M[o + 4], vz = M[o + 5], v = Math.sqrt(vx * vx + vy * vy + vz * vz);
      const ux = vx / v, uy = vy / v, uz = vz / v, own = M[o + MF.OWN], tg = M[o + MF.TGT], fl = M[o + MF.FL];
      let lat = 0, d = 1e9;
      if (M[o + MF.LOST] === 0 && tg >= 0) {
        const T = fl >= 0 ? this.flr : p, V = fl >= 0 ? this.flr : vj, a = fl >= 0 ? fl * FS : tg * 3, b = fl >= 0 ? a + 3 : a;
        const rx = wrapD(T[a] - M[o]), ry = T[a + 1] - M[o + 1], rz = wrapD(T[a + 2] - M[o + 2]);
        d = Math.sqrt(rx * rx + ry * ry + rz * rz);
        const wx = V[b] - vx, wy = V[b + 1] - vy, wz = V[b + 2] - vz, id = 1 / Math.max(1, d), vc = -(rx * wx + ry * wy + rz * wz) * id;
        // proportional navigation: a = N * Vc * (LOS rate x LOS unit)
        const ox = (ry * wz - rz * wy) * id * id, oy = (rz * wx - rx * wz) * id * id, oz = (rx * wy - ry * wx) * id * id, K = 4 * Math.max(120, vc);
        let ax = K * (oy * rz - oz * ry) * id, ay = K * (oz * rx - ox * rz) * id + G, az = K * (ox * ry - oy * rx) * id;
        const lim = 34 * G * Math.min(1, (v / 520) ** 2), m = Math.sqrt(ax * ax + ay * ay + az * az);
        if (m > lim) { const s = lim / m; ax *= s; ay *= s; az *= s; }
        lat = Math.min(m, lim);
        if (age > 0.25) { vx += ax * dt; vy += ay * dt; vz += az * dt; }
        // gimbal limit, dead target, burnt-out decoy
        if ((ux * rx + uy * ry + uz * rz) * id < 0.42 && age > 0.6) M[o + MF.LOST] = 1;
        if (fl >= 0 ? this.flr[a + 6] <= 0 : this.st[tg] !== ST.FLY) { if (fl >= 0) { M[o + MF.FL] = -1; M[o + MF.LOST] = 1; } else M[o + MF.LOST] = 1; }
        // competing heat sources
        if (fl < 0 && ((this.tick + k) & 3) === 0) {
          const ht = this.heat(tg, rx, ry, rz) / (d * d);
          for (let q = 0; q < NF; q++) {
            const f = q * FS;
            if (this.flr[f + 6] < 0.4) continue;
            const fx = wrapD(this.flr[f] - M[o]), fy = this.flr[f + 1] - M[o + 1], fz = wrapD(this.flr[f + 2] - M[o + 2]), fd = Math.sqrt(fx * fx + fy * fy + fz * fz);
            if ((ux * fx + uy * fy + uz * fz) / fd < 0.8 || fd > 2600) continue;
            const s = (2.1 * Math.min(1, this.flr[f + 6] / 2)) / (fd * fd);
            if (s > ht && Math.random() < 0.085 * (1 + Math.min(1.5, Math.abs(this.nz[tg]) / 5)) * (this.ab[tg] > 0.4 ? 0.55 : 1.2)) { M[o + MF.FL] = q; if (tg === 0) { this.evadeT = 0; this.hooks.flash("DECOYED"); } break; }
          }
        }
        if (fl < 0) {
          if (tg === 0) { this.inbound++; if (d < this.inboundDist) this.inboundDist = d; this.calm = 0; }
          // timed barrel roll defeats the end game
          if (this.rollT[tg] > 0.12 && this.rollT[tg] < 0.8 && d < 430 && d > 25 && vc > 0) {
            M[o + MF.LOST] = 1;
            if (tg === 0) { this.evadeT = 0; this.hooks.flash("+EVADE"); this.hooks.sound("evade", 0, 0, 0); }
          }
          const pass = vc < 0 && d < 30;
          if (d < 11 || pass) { this.damage(tg, d < 13 ? 58 : clamp(58 * (1 - (d - 13) / 22), 10, 58), own, "missile", M[o], M[o + 2]); this.burst(o); continue; }
        } else if (d < 14) { this.burst(o); continue; }
      } else vy -= G * dt * 0.4;
      // motor, parasitic drag and energy bled by manoeuvre
      v = Math.sqrt(vx * vx + vy * vy + vz * vz);
      this.air(M[o + 1]);
      const acc = (burn ? 238 : 0) - 0.000062 * v * v * (this.rho / 1.225) - lat * 0.13, nv = Math.max(60, v + acc * dt) / v;
      vx *= nv; vy *= nv; vz *= nv;
      M[o + 3] = vx; M[o + 4] = vy; M[o + 5] = vz; M[o] += vx * dt; M[o + 1] += vy * dt; M[o + 2] += vz * dt;
      qeuler(M, o + MF.Q, Math.atan2(vx, -vz), Math.asin(clamp(vy / Math.max(1, v), -1, 1)), age * 2);
      if (burn && this.fx.n(1.5) > 0) {
        const c = 0.72 + Math.random() * 0.15;
        this.fx.add(PT.SMOKE, M[o] - ux * 3, M[o + 1] - uy * 3, M[o + 2] - uz * 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 4.5 + Math.random() * 2.5, 1.1, 8, c, c, c, 0.5, 0.7, 0.25);
      }
      const g = this.h(M[o], M[o + 2]);
      if (M[o + 1] < Math.max(0, g)) { if (g < 0) this.fx.waterColumn(M[o], M[o + 2], 0.4); else this.fx.groundBlast(M[o], g, M[o + 2], this.dustC, 0.3); this.burst(o); continue; }
      if (age > 15 || (age > 4 && v < 190)) this.burst(o);
    }
  }
  private burst(o: number): void {
    const M = this.mis;
    M[o + MF.LIVE] = 0;
    this.fx.explosion(M[o], M[o + 1], M[o + 2], M[o + 3] * 0.15, M[o + 4] * 0.15, M[o + 5] * 0.15, 0.42);
    this.hooks.sound("burst", M[o], M[o + 1], M[o + 2]);
  }

  private flareStep(dt: number): void {
    const f = this.flr;
    for (let k = 0, o = 0; k < NF; k++, o += FS) {
      if (f[o + 6] <= 0) continue;
      f[o + 6] -= dt;
      const d = 1 / (1 + 0.85 * dt);
      f[o + 3] *= d; f[o + 4] = f[o + 4] * d - 7 * dt; f[o + 5] *= d;
      f[o] += f[o + 3] * dt; f[o + 1] += f[o + 4] * dt; f[o + 2] += f[o + 5] * dt;
      if (((this.tick + k) & 3) === 0 && this.fx.n(1) > 0) this.fx.add(PT.SMOKE, f[o], f[o + 1], f[o + 2], (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 2.2 + Math.random() * 1.4, 0.8, 6, 0.86, 0.87, 0.9, 0.42, 1, 0.6);
      if (f[o + 1] < this.ground(f[o], f[o + 2])) f[o + 6] = 0;
    }
  }

  private debris(dt: number): void {
    const d = this.deb;
    for (let k = 0, o = 0; k < ND; k++, o += DS) {
      if (d[o + 14] <= 0) continue;
      d[o + 14] -= dt;
      const seat = d[o + 13] === 100, age = d[o + 17] - d[o + 14];
      const v = Math.sqrt(d[o + 3] ** 2 + d[o + 4] ** 2 + d[o + 5] ** 2), c = seat ? (age > 1.5 ? 0.05 : 0.0016) : 0.0032, k2 = 1 / (1 + c * v * dt);
      d[o + 3] *= k2; d[o + 4] = d[o + 4] * k2 - G * dt + (seat && age < 0.42 ? 118 * dt : 0) + (seat && age > 1.5 ? 6.5 * dt : 0); d[o + 5] *= k2;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (seat) { if (age < 0.42) this.fx.add(PT.FIRE, d[o], d[o + 1] - 1, d[o + 2], d[o + 3] * 0.6, d[o + 4] * 0.4 - 20, d[o + 5] * 0.6, 0.25, 0.7, 1.7, 1, 1, 1, 1, 1, 0); if (d[o + 1] < this.ground(d[o], d[o + 2])) d[o + 14] = 0; continue; }
      const g = this.h(d[o], d[o + 2]), gy = Math.max(0, g);
      if (d[o + 1] < gy + 0.6) {
        if (g < 0) { this.fx.impact(d[o], 0, d[o + 2], true, this.dustC); d[o + 14] = 0; continue; }
        this.normal(d[o], d[o + 2]);
        const n = this.nrm, q = d[o + 3] * n[0] + d[o + 4] * n[1] + d[o + 5] * n[2];
        if (q < 0) { for (let c2 = 0; c2 < 3; c2++) d[o + 3 + c2] = (d[o + 3 + c2] - 1.42 * q * n[c2]) * 0.62; for (let c2 = 0; c2 < 3; c2++) d[o + 10 + c2] *= -0.6; if (q < -14) this.fx.impact(d[o], gy, d[o + 2], false, this.dustC); }
        d[o + 1] = gy + 0.6;
      }
      qstep(d as Float64Array, o + 6, d[o + 10], d[o + 11], d[o + 12], dt);
      if (d[o + 15] > 0 && ((this.tick + k) & 1) === 0) this.fx.burn(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 15] * Math.max(0, 1 - age / 4), 0.8);
    }
  }

  // ── remote aircraft: dead reckoning with smooth correction ─────────────────
  /** Latest network state per slot: x y z vx vy vz qx qy qz qw age */
  readonly net = new Float64Array(MJ * 11);
  private remote(i: number, dt: number): void {
    const o = i * 11, n = this.net, a = i * 3, b = i * 4, p = this.pos, v = this.vel;
    n[o + 10] += dt;
    if (this.st[i] === ST.DYING) { this.dieT[i] -= dt; if (this.dieT[i] < -6) this.st[i] = ST.OFF; }
    const lead = Math.min(0.5, n[o + 10]);
    // blend towards the extrapolated state; snap when far off (respawn, seam)
    const tx = n[o] + n[o + 3] * lead, ty = n[o + 1] + n[o + 4] * lead, tz = n[o + 2] + n[o + 5] * lead;
    const ex = wrapD(tx - p[a]), ey = ty - p[a + 1], ez = wrapD(tz - p[a + 2]), e = Math.sqrt(ex * ex + ey * ey + ez * ez), k = e > 400 ? 1 : ease(7, dt);
    p[a] += v[a] * dt + ex * k; p[a + 1] += v[a + 1] * dt + ey * k; p[a + 2] += v[a + 2] * dt + ez * k;
    if (k === 1) { this.ppos[a] = p[a]; this.ppos[a + 1] = p[a + 1]; this.ppos[a + 2] = p[a + 2]; }
    const kv = ease(9, dt);
    for (let c = 0; c < 3; c++) v[a + c] += (n[o + 3 + c] - v[a + c]) * kv;
    const kq = ease(12, dt), dq = this.q[b] * n[o + 6] + this.q[b + 1] * n[o + 7] + this.q[b + 2] * n[o + 8] + this.q[b + 3] * n[o + 9], s = dq < 0 ? -1 : 1;
    let l = 0;
    for (let c = 0; c < 4; c++) { this.q[b + c] += (n[o + 6 + c] * s - this.q[b + c]) * kq; l += this.q[b + c] ** 2; }
    l = 1 / Math.sqrt(l || 1); for (let c = 0; c < 4; c++) this.q[b + c] *= l;
    this.ab[i] += ((this.cAB[i] ? 1 : 0) - this.ab[i]) * ease(6, dt); this.brake[i] += ((this.cB[i] ? 1 : 0) - this.brake[i]) * ease(6, dt); this.spool[i] = 0.75;
    if (this.firing[i] && this.st[i] === ST.FLY) {
      // cosmetic tracers; the shooter's client owns hit detection
      this.basis(i);
      const q = this.bh * BS, B = this.bul, f = this.f;
      this.bh = (this.bh + 1) % NB;
      for (let c = 0; c < 3; c++) { B[q + c] = p[a + c] + f[c] * 8; B[q + 3 + c] = v[a + c] + f[c] * 1050 + (Math.random() - 0.5) * 4; }
      B[q + 6] = 1.6; B[q + 7] = i; B[q + 8] = 0;
      if ((this.tick & 7) === 0) this.hooks.sound("gun", p[a], p[a + 1], p[a + 2], 0.7);
    }
  }
}

export { WORLD };
