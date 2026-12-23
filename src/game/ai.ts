// Bot pilots. Decisions run at 10 Hz (staggered), steering at 60 Hz, through the
// same flight model and limits as the player.
import { PF } from "./hangar";
import { clamp, qinv, smooth, wrapD } from "./math";
import { KIND, MF, MJ, MS, NM, ST, type Sim } from "./sim";

export const MODE = { PATROL: 0, ENGAGE: 1, EVADE: 2, EXTEND: 3, VERTICAL: 4, SPLIT: 5, SCISSORS: 6, MASK: 7 } as const;
/** ai[] offsets */
const A = { MODE: 0, T: 1, PH: 2, CD: 3, NX: 4, NY: 5, WX: 6, WZ: 7, BURST: 8, VAR: 9, TGT: 10, FL: 11 };
const d3 = new Float64Array(3), b3 = new Float64Array(3);

/** Interceptors extend and re-attack, aces stay and fight. */
const isAce = (i: number) => i === 2 || i === 4 || i === 6;

export function botThink(s: Sim, i: number, dt: number): void {
  const a = s.ai, o = i * 12, p = s.pos, v = s.vel, sk = s.skill[i], wing = s.kind[i] === KIND.WING;
  a[o + A.T] -= dt; a[o + A.CD] -= dt; a[o + A.BURST] -= dt; a[o + A.FL] -= dt;

  // nearest hostile, with a preference for whoever is already engaged
  let best = -1, bd = wing ? 5200 : 9000;
  for (let j = 0; j < MJ; j++) {
    if (s.st[j] !== ST.FLY || !s.hostile(i, j) || (s.paused[j] && s.hurtT[j] > 3) || (j === 0 && s.orbit && s.calm > 3)) continue;
    const dx = wrapD(p[j * 3] - p[i * 3]), dy = p[j * 3 + 1] - p[i * 3 + 1], dz = wrapD(p[j * 3 + 2] - p[i * 3 + 2]);
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * (j === a[o + A.TGT] ? 0.75 : 1);
    if (d < bd) { bd = d; best = j; }
  }
  a[o + A.TGT] = best;
  a[o + A.NX] += ((Math.random() - 0.5) * 2 - a[o + A.NX]) * 0.3; a[o + A.NY] += ((Math.random() - 0.5) * 2 - a[o + A.NY]) * 0.3;

  // missile inbound?
  let threat = -1, td = 1e9;
  for (let m = 0; m < NM; m++) {
    const q = m * MS;
    if (s.mis[q + MF.LIVE] === 0 || s.mis[q + MF.TGT] !== i || s.mis[q + MF.LOST] === 1 || s.mis[q + MF.FL] >= 0) continue;
    const dx = wrapD(s.mis[q] - p[i * 3]), dy = s.mis[q + 1] - p[i * 3 + 1], dz = wrapD(s.mis[q + 2] - p[i * 3 + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < td) { td = d; threat = m; }
  }
  if (threat >= 0) {
    if (a[o] !== MODE.EVADE) { a[o] = MODE.EVADE; a[o + A.PH] = Math.random() < 0.5 ? -1 : 1; a[o + A.T] = 3; }
    if (td < 1900 && a[o + A.FL] <= 0 && Math.random() < 0.25 + sk * 0.5) { s.dropFlares(i); a[o + A.FL] = 1.4; }
    if (td < 330 && Math.random() < 0.12 + sk * 0.4) s.barrelRoll(i, a[o + A.PH]);
    return;
  }
  if (a[o] === MODE.EVADE && a[o + A.T] > 0) return;
  if (a[o] > MODE.ENGAGE && a[o + A.T] > 0) return;
  if (best < 0) { a[o] = MODE.PATROL; return; }

  const dx = wrapD(p[best * 3] - p[i * 3]), dy = p[best * 3 + 1] - p[i * 3 + 1], dz = wrapD(p[best * 3 + 2] - p[i * 3 + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  a[o] = MODE.ENGAGE;
  // defensive: a hostile sits behind us, close and pointing at us
  for (let j = 0; j < MJ; j++) {
    if (s.st[j] !== ST.FLY || !s.hostile(i, j)) continue;
    const ex = wrapD(p[i * 3] - p[j * 3]), ey = p[i * 3 + 1] - p[j * 3 + 1], ez = wrapD(p[i * 3 + 2] - p[j * 3 + 2]), e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (e > 1300) continue;
    qinv(s.q, i * 4, -ex, -ey, -ez, b3); if (b3[2] / e < 0.55) continue; // not on our tail
    qinv(s.q, j * 4, ex, ey, ez, b3); if (-b3[2] / e < 0.93) continue; // not aiming at us
    const agl = s.agl[i], fast = s.ias[i] > 190, r = Math.random();
    if (isAce(i)) a[o] = agl > 1700 && r < 0.34 ? MODE.SPLIT : fast && r < 0.6 ? MODE.VERTICAL : r < 0.8 ? MODE.SCISSORS : MODE.MASK;
    else a[o] = r < 0.45 ? MODE.EXTEND : r < 0.75 ? MODE.SCISSORS : MODE.MASK;
    a[o + A.T] = a[o] === MODE.SCISSORS ? 5 : a[o] === MODE.EXTEND ? 5 : 3.4; a[o + A.PH] = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < sk * 0.35) s.barrelRoll(i, a[o + A.PH]);
    return;
  }
  // slow and low on energy: unload and accelerate away
  if (s.ias[i] < (s.pf[i * PF.SIZE + PF.AMAX] > 0.5 ? 118 : 135) && s.agl[i] > 350) { a[o] = MODE.EXTEND; a[o + A.T] = isAce(i) ? 2.2 : 4; return; }
  if (!isAce(i) && !wing && d < 260) { a[o] = MODE.EXTEND; a[o + A.T] = 4.5; return; }
  // missile shot
  if (s.lock[i] >= 1 && s.tgt[i] >= 0 && d > 900 && d < 5200 && a[o + A.CD] <= 0) {
    s.fireMissile(i);
    a[o + A.CD] = 19 - sk * 9 + Math.random() * 7;
  }
  void v;
}

export function botFly(s: Sim, i: number, dt: number): void {
  const a = s.ai, o = i * 12, k = i * 3, p = s.pos, v = s.vel, sk = s.skill[i], mode = a[o], t = a[o + A.TGT], wing = s.kind[i] === KIND.WING;
  const V = Math.max(60, s.tas[i]);
  let x = v[k] / V, y = 0, z = v[k + 2] / V, g = 5.2 + sk * 3.2, thr = 0.8, ab = false, brk = false, fire = false;
  a[o + A.PH + 0] = a[o + A.PH] || 1;

  if (mode === MODE.PATROL) {
    if (wing && s.st[0] === ST.FLY) {
      // loose echelon off the leader's right wing
      s.basis(0);
      const r = s.r, f = s.f, tx = wrapD(p[0] + r[0] * 62 - f[0] * 48 - p[k]), ty = p[1] - 8 - p[k + 1], tz = wrapD(p[2] + r[2] * 62 - f[2] * 48 - p[k + 2]), d = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1;
      const w = clamp(d / 500, 0.05, 0.9);
      x = (v[0] / V) * (1 - w) + (tx / d) * w; y = (v[1] / V) * (1 - w) + (ty / d) * w; z = (v[2] / V) * (1 - w) + (tz / d) * w;
      const fwd = tx * f[0] + ty * f[1] + tz * f[2];
      thr = clamp(0.7 + fwd * 0.004 + (s.tas[0] - V) * 0.012, 0.3, 1); ab = fwd > 380; brk = fwd < -90 && V > s.tas[0];
    } else {
      // racetrack around a drifting waypoint
      let wx = wrapD(a[o + A.WX] - p[k]), wz = wrapD(a[o + A.WZ] - p[k + 2]);
      if (wx * wx + wz * wz < 900 * 900 || a[o + A.WX] === 0) { const q = Math.random() * 6.283, d = 2500 + Math.random() * 3500; a[o + A.WX] = p[0] + Math.sin(q) * d; a[o + A.WZ] = p[2] + Math.cos(q) * d; wx = wrapD(a[o + A.WX] - p[k]); wz = wrapD(a[o + A.WZ] - p[k + 2]); }
      const l = 1 / Math.sqrt(wx * wx + wz * wz + 1); x = wx * l; z = wz * l; y = clamp((s.lookAhead(v[k], v[k + 2], i) + 900 + a[o + A.VAR] * 900 - p[k + 1]) * 0.0006, -0.25, 0.35); g = 3; thr = 0.72;
    }
  } else if (mode === MODE.ENGAGE && t >= 0 && s.st[t] === ST.FLY) {
    const q = t * 3, dx = wrapD(p[q] - p[k]), dy = p[q + 1] - p[k + 1], dz = wrapD(p[q + 2] - p[k + 2]), d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1;
    if (d < 1300 && s.solve(i, t)) {
      const e = (1 - sk) * 0.022;
      x = s.aim[0] + a[o + A.NX] * e; y = s.aim[1] + a[o + A.NY] * e; z = s.aim[2] + a[o + A.NX] * e * 0.5;
      qinv(s.q, i * 4, s.aim[0], s.aim[1], s.aim[2], b3);
      // short disciplined bursts
      if (-b3[2] > 0.9985 - (1 - sk) * 0.0012 && d < 950) { if (a[o + A.BURST] < -0.8 - (1 - sk) * 1.3) a[o + A.BURST] = 0.35 + sk * 0.5; fire = a[o + A.BURST] > 0; }
      const vc = -((v[q] - v[k]) * dx + (v[q + 1] - v[k + 1]) * dy + (v[q + 2] - v[k + 2]) * dz) / d;
      brk = d < 420 && vc > 55; thr = d < 500 && vc > 20 ? 0.45 : 0.95; ab = d > 800 || s.ias[i] < 175;
    } else {
      // lead pursuit when far, slightly high to keep energy
      const T = Math.min(5, d / 520); x = (dx + v[q] * T) / d; y = (dy + v[q + 1] * T * 0.6 + d * 0.05) / d; z = (dz + v[q + 2] * T) / d; ab = d > 2200 || s.ias[i] < 190; thr = 0.95;
    }
  } else if (mode === MODE.EVADE) {
    // beam the missile, dive a little, stay out of burner while flares work
    const s2 = a[o + A.PH]; x = -v[k + 2] / V * s2; z = v[k] / V * s2; y = s.agl[i] > 900 ? -0.28 : 0.22; g = 6.5 + sk * 2.4; thr = 0.6; ab = s.ias[i] < 150;
  } else if (mode === MODE.EXTEND) { y = s.agl[i] > 900 ? -0.12 : 0.06; g = 2.5; thr = 1; ab = true; }
  else if (mode === MODE.VERTICAL) { y = a[o + A.T] > 1.2 ? 2.6 : 0.3; if (a[o + A.T] < 1.2) { x = -x; z = -z; } g = 7; thr = 1; ab = true; }
  else if (mode === MODE.SPLIT) { y = s.agl[i] > 900 ? -2.4 : 0.6; if (a[o + A.T] < 1.4) { x = -x; z = -z; y *= 0.3; } g = 7.5; thr = 0.6; }
  else if (mode === MODE.SCISSORS) { const c = Math.sin(a[o + A.T] * 2.1) > 0 ? 1 : -1, X = x, Z = z; x = X * 0.35 - Z * c; z = Z * 0.35 + X * c; y = 0.05; g = 7.2; thr = 0.75; brk = s.ias[i] > 210; }
  else if (mode === MODE.MASK) { y = s.agl[i] > 260 ? -0.42 : 0.02; x += Math.sin(s.time * 0.9 + i) * 0.4; g = 6; thr = 0.95; }

  const l0 = 1 / Math.sqrt(x * x + y * y + z * z + 1e-9); x *= l0; y *= l0; z *= l0;

  // terrain avoidance beats everything
  const vx = v[k], vy = v[k + 1], vz = v[k + 2];
  let need = 0;
  for (let q = 0; q < 4; q++) {
    const T = 1.1 + q * 1.25, gy = s.ground(p[k] + vx * T, p[k + 2] + vz * T), m = p[k + 1] + vy * T - gy;
    if (m < 170) need = Math.max(need, smooth(170, 20, m) * (1.25 - q * 0.16));
  }
  if (need > 0) { y += need * 2.6; g = Math.max(g, 8); const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; if (need > 0.5) { fire = false; brk = false; } }

  // roll to put the lift vector on the goal, then pull
  d3[0] = x; d3[1] = y; d3[2] = z;
  qinv(s.q, i * 4, x, y, z, b3);
  const off = Math.atan2(Math.sqrt(b3[0] * b3[0] + b3[1] * b3[1]), -b3[2]);
  s.basis(i);
  const bank = Math.atan2(-s.r[1], s.u[1]);
  // blend towards wings-level when nearly on target; gravity is part of the lift demand
  const lift = b3[1] + (0.6 / Math.max(0.25, V / 200)) * s.u[1] * 0.12;
  const phi = Math.atan2(b3[0], lift), w = smooth(0.012, 0.09, off);
  let roll = clamp(phi * 3.6, -4, 4) * w - clamp(bank, -1, 1) * (1 - w) * 1.4;
  let n = s.u[1] + off * (V / 9.81) * 2.1 * Math.max(-0.2, Math.cos(phi));
  if (s.rollT[i] > 0) { roll = s.rollDir[i] * 8; n = 2.2; }
  s.cP[i] = roll; s.cN[i] = clamp(n, -1.8, Math.min(g, s.pf[i * PF.SIZE + PF.GMAX] - 0.4) * smooth(70, 135, s.ias[i]) + 0.8);
  s.cT[i] = ab ? 1 : thr; s.cAB[i] = ab ? 1 : 0; s.cB[i] = brk ? 1 : 0; s.firing[i] = fire ? 1 : 0;
  void dt;
}
