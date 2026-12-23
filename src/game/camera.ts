// Camera rigs: top-down, spring-damped chase, cockpit with head lag, a slow
// title orbit and a wreck tracker. Any two blend over about a second.
import { P } from "./env";
import { clamp, ease, noise1, qnlerp, qrot, smooth, wrapD, wrapPi } from "./math";
import { ST, type Sim } from "./sim";

export const VIEW = { TOP: 0, CHASE: 1, COCKPIT: 2, ORBIT: 3, WRECK: 4 } as const;

/** Orientation (xyzw) of a camera looking along f with up hint u. */
function look(fx: number, fy: number, fz: number, ux: number, uy: number, uz: number, q: Float64Array, o: number): void {
  let l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz + 1e-12); fx *= l; fy *= l; fz *= l;
  let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux;
  l = rx * rx + ry * ry + rz * rz;
  if (l < 1e-8) { rx = 1; ry = 0; rz = 0; l = 1; }
  l = 1 / Math.sqrt(l); rx *= l; ry *= l; rz *= l;
  const vx = ry * fz - rz * fy, vy = rz * fx - rx * fz, vz = rx * fy - ry * fx, t = rx + vy - fz;
  let x: number, y: number, z: number, w: number;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (vz + fy) / s; y = (-fx - rz) / s; z = (ry - vx) / s; }
  else if (rx > vy && rx > -fz) { const s = Math.sqrt(1 + rx - vy + fz) * 2; w = (vz + fy) / s; x = s / 4; y = (vx + ry) / s; z = (-fx + rz) / s; }
  else if (vy > -fz) { const s = Math.sqrt(1 + vy - rx + fz) * 2; w = (-fx - rz) / s; x = (vx + ry) / s; y = s / 4; z = (-fy + vz) / s; }
  else { const s = Math.sqrt(1 - fz - rx - vy) * 2; w = (ry - vx) / s; x = (-fx + rz) / s; y = (-fy + vz) / s; z = s / 4; }
  l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  q[o] = x * l; q[o + 1] = y * l; q[o + 2] = z * l; q[o + 3] = w * l;
}

export class Camera {
  /** View chosen by the player. */
  view: number = VIEW.ORBIT;
  /** Set when the camera jumps, so the renderer cannot reuse what it has. */
  cut = true;
  private dead = false;
  /** Rig in use: follows `view` except while the wreck is being tracked. */
  rig: number = VIEW.ORBIT;
  private from: number = VIEW.ORBIT;
  private t = 1;
  private rate = 1;
  readonly pos = new Float64Array(3);
  readonly q = new Float64Array([0, 0, 0, 1]);
  /** Hangar camera: 0 orbit, 1 nose, 2 top, 3 exhaust. */
  show = 0;
  /** Where the aircraft should stand on the page: offset from the centre in focal lengths, and the distance that fits it there. */
  /** Azimuth of the light: the orbit stays on the sunlit side. */
  sun = 0;
  private at = [0, 0, 26]; private want = [0, 0, 26]; private az = 2.4; private el = 0.15;
  stage(x: number, y: number, d: number): void { this.want[0] = x; this.want[1] = y; this.want[2] = d; if (this.cut) for (let i = 0; i < 3; i++) this.at[i] = this.want[i]; }
  private cf = new Float64Array([0, 0, -1]);
  private cu = new Float64Array([0, 1, 0]);
  private dist = 26;
  private headP = 0;
  private headY = 0;
  private zoom = 1;
  private wp = new Float64Array(3);
  private wv = new Float64Array(3);
  private o = new Float64Array(8); // two rigs: offset xyz, focal
  private rq = new Float64Array(8);
  private v = new Float64Array(9);

  set(view: number): void { this.view = view; }
  /** Drops any lag: used after teleports and respawns. */
  snap(sim: Sim): void {
    this.cut = true;
    qrot(sim.q, 0, 0, 0, -1, this.cf); this.cu[0] = 0; this.cu[1] = 1; this.cu[2] = 0; this.t = 1; this.rig = this.from = this.view; this.headP = this.headY = 0;
  }
  /** 0..1 weight of the cockpit in the current blend. */
  get cockpit(): number { const s = this.t * this.t * (3 - 2 * this.t); return (this.rig === VIEW.COCKPIT ? s : 0) + (this.from === VIEW.COCKPIT ? 1 - s : 0); }

  private pose(rig: number, k: number, sim: Sim, time: number): void {
    const o = this.o, a = k * 4, b = k * 4, q = sim.rq, v = this.v, V = Math.max(60, sim.tas[0]);
    if (rig === VIEW.TOP) {
      o[a] = (sim.vel[0] / V) * 34; o[a + 1] = 235; o[a + 2] = (sim.vel[2] / V) * 34; o[a + 3] = 0.98;
      look(0, -1, 0, 0, 0, -1, this.rq, b);
    } else if (rig === VIEW.CHASE) {
      const f = this.cf, u = this.cu;
      o[a] = -f[0] * this.dist + u[0] * 4.5; o[a + 1] = -f[1] * this.dist + u[1] * 4.5; o[a + 2] = -f[2] * this.dist + u[2] * 4.5; o[a + 3] = 0.66;
      look(f[0], f[1], f[2], u[0], u[1], u[2], this.rq, b);
    } else if (rig === VIEW.COCKPIT) {
      qrot(q, 0, 0, 1.04, -5.25, v); o[a] = v[0]; o[a + 1] = v[1]; o[a + 2] = v[2]; o[a + 3] = 0.64;
      qrot(q, 0, 0, 0, -1, v, 0); qrot(q, 0, 0, 1, 0, v, 3); qrot(q, 0, 1, 0, 0, v, 6);
      const p = 0.03 + this.headP;
      look(v[0] - v[3] * p + v[6] * this.headY, v[1] - v[4] * p + v[7] * this.headY, v[2] - v[5] * p + v[8] * this.headY, v[3], v[4], v[5], this.rq, b);
    } else if (rig === VIEW.ORBIT) {
      const [ax, ay, d] = this.at, ce = Math.cos(this.el), x = ce * Math.sin(this.az), y = Math.sin(this.el), z = ce * Math.cos(this.az), rx = z / ce, rz = -x / ce, ux = -rz * y, uy = rz * x - rx * z, uz = rx * y;
      // looking past the aircraft puts it into the part of the page that is free; r = right, u = up of a camera aimed straight at it
      o[a] = x * d; o[a + 1] = y * d; o[a + 2] = z * d; o[a + 3] = 0.74; const s = uy < 0 ? -1 : 1; void time;
      look(-x - rx * ax - s * ux * ay, -y - s * uy * ay, -z - rz * ax - s * uz * ay, s * ux, s * uy, s * uz, this.rq, b);
    } else {
      const x = wrapD(this.wp[0] - sim.rpos[0]), y = this.wp[1] - sim.rpos[1], z = wrapD(this.wp[2] - sim.rpos[2]);
      o[a] = x; o[a + 1] = y; o[a + 2] = z; o[a + 3] = 0.78;
      look(-x, -y + 9, -z, 0, 1, 0, this.rq, b);
    }
  }

  update(sim: Sim, dt: number, time: number): void {
    const st = sim.st[0], down = st !== ST.FLY && this.view !== VIEW.ORBIT, want = down ? VIEW.WRECK : this.view, V = Math.max(60, sim.tas[0]);
    if (want !== this.rig) {
      if (want === VIEW.WRECK) for (let i = 0; i < 3; i++) { this.wp[i] = this.pos[i]; this.wv[i] = sim.vel[i] * 0.72; }
      if (this.rig === VIEW.WRECK) this.snap(sim);
      else { this.from = this.rig; this.rig = want; this.t = 0; this.rate = want === VIEW.WRECK ? 1.8 : 1; }
    }
    if (this.t < 1) this.t = Math.min(1, this.t + dt * this.rate);
    // the impact is a film cut to a stand-off camera: sliding there would drag the lens along the ground
    if (st === ST.DEAD && !this.dead && this.view !== VIEW.ORBIT) {
      const x = wrapD(this.pos[0] - sim.pos[0]), z = wrapD(this.pos[2] - sim.pos[2]), h = Math.hypot(x, z), X = h > 4 ? x / h : 0.8, Z = h > 4 ? z / h : 0.6;
      this.wp[0] = sim.pos[0] + X * 105; this.wp[1] = sim.pos[1] + 30; this.wp[2] = sim.pos[2] + Z * 105; this.rig = VIEW.WRECK; this.t = 1; this.cut = true;
    }
    this.dead = st === ST.DEAD;

    // chase springs: aim between the nose and the flight path, partial roll follow
    const f = this.cf, u = this.cu, v = this.v;
    qrot(sim.rq, 0, 0, 0, -1, v, 0); qrot(sim.rq, 0, 0, 1, 0, v, 3);
    const kf = ease(5.4, dt);
    let l = 0;
    for (let i = 0; i < 3; i++) { f[i] += (v[i] * 0.55 + (sim.vel[i] / V) * 0.45 - f[i]) * kf; l += f[i] * f[i]; }
    l = 1 / Math.sqrt(l + 1e-9); for (let i = 0; i < 3; i++) f[i] *= l;
    const steep = smooth(0.74, 0.97, Math.abs(f[1])), w = 0.3 + 0.7 * steep, ku = ease(3.2, dt);
    for (let i = 0; i < 3; i++) u[i] += ((i === 1 ? 1 - w : 0) + v[3 + i] * w - u[i]) * ku;
    l = f[0] * u[0] + f[1] * u[1] + f[2] * u[2];
    let m = 0; for (let i = 0; i < 3; i++) { u[i] -= f[i] * l; m += u[i] * u[i]; }
    m = 1 / Math.sqrt(m + 1e-9); for (let i = 0; i < 3; i++) u[i] *= m;
    this.dist += (24.5 + sim.ab[0] * 5.5 - sim.brake[0] * 4 + V * 0.006 - this.dist) * ease(2.6, dt);
    // helmet: compresses under G, trails the roll
    this.headP += (clamp((sim.nz[0] - 1) * 0.0085, -0.05, 0.075) - this.headP) * ease(5, dt);
    this.headY += (clamp(-sim.om[2] * 0.012, -0.05, 0.05) - this.headY) * ease(5, dt);
    // wreck tracker coasts to a stop above the ground
    if (st === ST.DEAD) {
      // hold a stand-off so the fireball or spray column fills the frame instead of the lens
      const x = wrapD(this.wp[0] - sim.pos[0]), z = wrapD(this.wp[2] - sim.pos[2]), h = Math.hypot(x, z) || 1, k = ease(2.6, dt);
      this.wp[0] += (sim.pos[0] + (x / h) * 105 - this.wp[0]) * k; this.wp[1] += (sim.pos[1] + 30 - this.wp[1]) * k; this.wp[2] += (sim.pos[2] + (z / h) * 105 - this.wp[2]) * k;
    } else { const kd = 1 - ease(0.55, dt); for (let i = 0; i < 3; i++) { this.wv[i] *= kd; this.wp[i] += this.wv[i] * dt; } }
    this.wp[1] = Math.max(this.wp[1], sim.ground(this.wp[0], this.wp[2]) + 14);

    if (this.view === VIEW.ORBIT) {
      const h = Math.atan2(sim.vel[0], -sim.vel[2]), m = this.show, k = ease(2.6, dt); 
      this.az += wrapPi((m === 0 ? Math.PI - this.sun + 1.2 * Math.sin(time * 0.1) : m === 1 ? Math.PI - h - 0.52 : m === 2 ? -h : 0.46 - h) - this.az) * (this.cut ? 1 : m === 0 ? ease(1.3, dt) : k); this.el += ((m === 0 ? 0.15 + 0.09 * Math.sin(time * 0.13) : m === 1 ? 0.1 : m === 2 ? 1.28 : 0.2) - this.el) * k; for (let i = 0; i < 3; i++) this.at[i] += (this.want[i] - this.at[i]) * ease(5, dt);
    }
    this.pose(this.rig, 1, sim, time);
    const s = this.t * this.t * (3 - 2 * this.t), o = this.o;
    let foc = o[7];
    if (this.t < 1) { this.pose(this.from, 0, sim, time); qnlerp(this.rq, 0, this.rq, 4, s, this.q, 0); foc = o[3] + (o[7] - o[3]) * s; } else for (let i = 0; i < 4; i++) this.q[i] = this.rq[4 + i];
    for (let i = 0; i < 3; i++) this.pos[i] = sim.rpos[i] + (this.t < 1 ? o[i] + (o[4 + i] - o[i]) * s : o[4 + i]);
    if (this.rig !== VIEW.COCKPIT || this.t < 1) this.pos[1] = Math.max(this.pos[1], sim.ground(this.pos[0], this.pos[2]) + 3.5);
    // speed and burner widen the lens, a dodge punches it
    const punch = sim.evadeT < 0.7 ? 0.09 * Math.sin((sim.evadeT / 0.7) * Math.PI) : 0;
    this.zoom += (1 - 0.1 * sim.ab[0] - 0.05 * smooth(150, 420, V) - this.zoom) * ease(3.2, dt);
    this.foc = foc * (this.view === VIEW.ORBIT ? 1 : this.zoom - punch);
  }
  foc = 0.66;

  /** Writes position, basis and focal length for a W x H viewport. */
  write(p: Float64Array, W: number, H: number, sim: Sim, time: number, quake: number): void {
    const v = this.v;
    qrot(this.q, 0, 1, 0, 0, v, 0); qrot(this.q, 0, 0, 1, 0, v, 3); qrot(this.q, 0, 0, 0, -1, v, 6);
    const a = 0.021 * Math.min(1.6, sim.shake) + 0.0032 * sim.buf[0] + 0.0011 * sim.ab[0] + quake * 0.003;
    if (a > 1e-4 && this.rig !== VIEW.ORBIT) {
      const x = a * noise1(time * 21, 1), y = a * noise1(time * 24, 2);
      for (let i = 0; i < 3; i++) v[6 + i] += v[i] * x + v[3 + i] * y;
      let l = 1 / Math.sqrt(v[6] * v[6] + v[7] * v[7] + v[8] * v[8]); for (let i = 6; i < 9; i++) v[i] *= l;
      l = v[0] * v[6] + v[1] * v[7] + v[2] * v[8];
      let m = 0; for (let i = 0; i < 3; i++) { v[i] -= v[6 + i] * l; m += v[i] * v[i]; }
      m = 1 / Math.sqrt(m); for (let i = 0; i < 3; i++) v[i] *= m;
      v[3] = v[1] * v[8] - v[2] * v[7]; v[4] = v[2] * v[6] - v[0] * v[8]; v[5] = v[0] * v[7] - v[1] * v[6];
    }
    for (let i = 0; i < 3; i++) { p[i] = this.pos[i]; p[3 + i] = v[i]; p[6 + i] = v[3 + i]; p[9 + i] = v[6 + i]; }
    p[P.FOC] = this.foc * Math.max(W, H * 0.95);
    p[P.W] = W; p[P.H] = H;
  }
}
