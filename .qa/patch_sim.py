import re
root='/home/user/sandbox/'
class F:
    def __init__(s,p): s.p=root+p; s.t=open(s.p).read()
    def rep(s,a,b,n=1):
        assert s.t.count(a)>=1, (s.p, a[:110]); s.t=s.t.replace(a,b,n) if n else s.t.replace(a,b)
    def save(s): open(s.p,'w').write(s.t)

# ── livery: only what lies under the planform is painted, noise is shared by texel pairs
f=F('src/game/livery.ts')
f.rep('''  for (let y = 0; y < rows; y++) for (let x = 0, o = y * A * 4; x < A; x++, o += 4) {
    const under = x >= H, px = ((under ? x - H : x) + 0.5) / sc - 7, z = (y + 0.5) / sc - 10, ax = Math.abs(px), wf = inFoil(W, wide, ax, z); let r: number, g: number, b: number, gl = ga, tone = 1;''',
'''  // widest part of the aircraft on every row; nothing outside is ever looked up
  const span = new Float32Array(rows); { const q = J.plan; for (let y = 0; y < rows; y++) { const z = (y + 0.5) / sc - 10; let m = 0; for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], l = Math.min(a[1], b[1]), h = Math.max(a[1], b[1]); if (z < l - 0.35 || z > h + 0.35) continue; const t = clamp((z - a[1]) / (b[1] - a[1] || 1), 0, 1); m = Math.max(m, a[0] + (b[0] - a[0]) * t); } span[y] = Math.min(7, atlasX(type, m) + 0.95); } }
  let n = 0, m = 0, n2 = 0, n3 = 0;
  for (let y = 0; y < rows; y++) for (let x = 0, o = y * A * 4; x < A; x++, o += 4) {
    const under = x >= H, px = ((under ? x - H : x) + 0.5) / sc - 7, ax = Math.abs(px); if (ax > span[y]) continue; const z = (y + 0.5) / sc - 10, wf = inFoil(W, wide, ax, z); let r: number, g: number, b: number, gl = ga, tone = 1;
    if (!(x & 1) || ax > span[y] - 0.06) { n = at(nf, px * 9 + 40, z * 9 + 90); m = at(nf, px * 11 + 160, z * 7 + 20); n2 = at(nf, px * 46 + 11, z * 3.1 + 130); n3 = at(nf, px * 31 + 70, z * 31 + 15); }''')
f.rep("let c = C[0]; const n = at(nf, px * 9 + 40, z * 9 + 90), m = at(nf, px * 11 + 160, z * 7 + 20); r = c[0];","let c = C[0]; r = c[0];")
f.rep("const n2 = at(nf, px * 46 + 11, z * 3.1 + 130), n3 = at(nf, px * 31 + 70, z * 31 + 15), gr = hash(x, y) - 0.5; tone","const gr = hash(x, y) - 0.5; tone")
f.rep("const soot = smooth(J.noz[2] - 3.1, J.noz[2] - 0.2, z) * Math.exp(-(((ax - pw) / 0.75) ** 2)) * (0.62 + n3 * 0.4); tone *= 1 - soot * 0.62; gl -= soot * 70;","if (z > J.noz[2] - 3.1) { const soot = smooth(J.noz[2] - 3.1, J.noz[2] - 0.2, z) * Math.exp(-(((ax - pw) / 0.75) ** 2)) * (0.62 + n3 * 0.4); tone *= 1 - soot * 0.62; gl -= soot * 70; }")
f.rep("poly(p, C[1 + (i % 3)], -1, 0.94, 0, H, Math.ceil((G.radome + 10) * sc), rows);","if (Math.abs(x) - l > span[clamp(Math.floor((z + 10) * sc), 0, rows - 1)] + 1.2) continue; poly(p, C[1 + (i % 3)], -1, 0.94, 0, H, Math.ceil((G.radome + 10) * sc), rows);")
# polygons: walk only the covered stretch of each row
f.rep('''    for (let y = Math.max(y0, Math.floor(t)); y <= Math.min(y1 - 1, Math.ceil(b)); y++) for (let x = Math.max(x0, Math.floor(l)); x <= Math.min(x1 - 1, Math.ceil(r)); x++) {
      let m = 1; for''','''    for (let y = Math.max(y0, Math.floor(t)); y <= Math.min(y1 - 1, Math.ceil(b)); y++) {
      let xl = Math.max(x0, Math.floor(l)), xr = Math.min(x1 - 1, Math.ceil(r)); for (let i = 0; i < E.length; i += 3) { const e = E[i], w = -(E[i + 1] * (y + 0.5) + E[i + 2] + 0.5); if (e > 1e-6) xl = Math.max(xl, Math.floor(w / e - 0.5)); else if (e < -1e-6) xr = Math.min(xr, Math.ceil(w / e - 0.5)); else if (w > 0) xr = -1; }
      for (let x = xl; x <= xr; x++) {
      let m = 1; for''')
f.rep("if (a >= 0) d[o + 3] += (a - d[o + 3]) * m;\n    }","if (a >= 0) d[o + 3] += (a - d[o + 3]) * m;\n    } }")
f.rep("    for (let y = y0; y < A; y++) for (let x = x0; x < x1; x++) {\n      const o = (y * A + x) * 4, u = (x - u0) / sc, h = (base - y) / sc / 2.4, n = at(nf, u * 11 + f * 60, h * 11), v = smooth(0.49, 0.52, L.mode === \"splinter\" || L.mode === \"ace\" ? (u * 0.55 - h * 0.6 + 0.35) * 0.5 : n), gr = hash(x, y) - 0.5, st2 = at(nf, u * 3 + 9, h * 44),",
"    if (!F || (F.single && (f & 1))) continue; let st2 = 0, v = 0; const top = Math.max(y0, Math.floor(base - F.h * 1.06 * sc * 2.4));\n    for (let y = top; y < A; y++) for (let x = x0; x < x1; x++) {\n      const o = (y * A + x) * 4, u = (x - u0) / sc, h = (base - y) / sc / 2.4; if (!(x & 1) || x === x0) { v = smooth(0.49, 0.52, L.mode === \"splinter\" || L.mode === \"ace\" ? (u * 0.55 - h * 0.6 + 0.35) * 0.5 : at(nf, u * 11 + f * 60, h * 11)); st2 = at(nf, u * 3 + 9, h * 44); } const gr = hash(x, y) - 0.5,")
f.rep("    if (!F) continue;\n    const e = (s: number, c: number)","    const e = (s: number, c: number)")
f.rep("const F = G.fin, fc =","const F = G.fin, fc =")
f.save()

# ── hangar: swing-wing factors without allocation
f=F('src/game/hangar.ts')
f.rep("export const sweepK = (s: number): [number, number, number, number, number] => [1 - 0.12 * s, 1 - 0.3 * s, 1 + 0.45 * s, 1.06 - 0.24 * s, 1.05 - 0.2 * s];","export function sweepK(s: number, o: number[] | Float32Array = [0, 0, 0, 0, 0]): ArrayLike<number> { o[0] = 1 - 0.12 * s; o[1] = 1 - 0.3 * s; o[2] = 1 + 0.45 * s; o[3] = 1.06 - 0.24 * s; o[4] = 1.05 - 0.2 * s; return o; }")
f.save()

# ── simulation
f=F('src/game/sim.ts')
f.rep('import { PART, RAILS } from "./jetMesh";','import { BOT_KITS, cleanKit, DEFAULT_KIT, fullRails, JETS, PF, REF, SWEEP_MAX, sweepAt, sweepK, tune, wingKit, type Kit } from "./hangar";\nimport { PART, PIVOT_X, PIVOT_Z } from "./jetMesh";')
f.rep('const G = 9.80665, MASS = 19000, WT = MASS * G, S = 62, CLA = 3.6, SPAN = 13.5;\nexport const AMAX = 0.43;','const G = REF.G, S = REF.S, SPAN = 13.5, PZ = PF.SIZE;')
f.rep("  readonly accent = new Uint8Array(MJ);\n",'''  /** What each slot flies, the performance block that follows from it, swing-wing position 0..1 and cannon temperature 0..1. */
  readonly kits: Kit[] = Array.from({ length: MJ }, () => ({ ...DEFAULT_KIT }));
  readonly pf = new Float32Array(MJ * PZ);
  readonly sweep = new Float32Array(MJ);
  readonly gunH = new Float32Array(MJ);
  /** The cannon has overheated and is cooling down. */
  readonly jam = new Uint8Array(MJ);
''')
f.rep("  constructor(readonly world: SimWorld, readonly env: Env, readonly fx: Fx, readonly hooks: Hooks) {\n","  constructor(readonly world: SimWorld, readonly env: Env, readonly fx: Fx, readonly hooks: Hooks) {\n    for (let i = 0; i < MJ; i++) this.equip(i, DEFAULT_KIT);\n")
f.rep("  // ── lifecycle ──",'''  /** Gives slot i an aircraft; stores are topped up to what it can carry. */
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

  // ── lifecycle ──''')
f.rep("this.msl[i] = 15; this.ammo[i] = 520; this.flares[i] = 6; this.spool[i] = 0.72;","this.rearm(i); this.spool[i] = 0.72;")
f.rep('''names = ["FALCON-1", "CRIMSON-1", "DART-3", "VALKYRIE", "FALCON-2", "CRIMSON-2", "DART-5", "SABRE-9"], acc = [1, 0, 3, 7, 5, 4, 6, 9];''','''names = ["FALCON-1", "CRIMSON-1", "DART-3", "VALKYRIE", "FALCON-2", "CRIMSON-2", "DART-5", "SABRE-9"];''')
f.rep('''this.names[k] = w ? "VIPER-2" : names[k - 1]; this.accent[k] = w ? 255 : acc[k - 1]; this.kills[k]''','''this.names[k] = w ? "VIPER-2" : names[k - 1]; this.equip(k, w ? wingKit(this.kits[0]) : BOT_KITS[k - 1]); this.kills[k]''')
f.rep("    const cosb = Math.max(0.17, Math.cos(bank)),","    const gm = this.pf[PF.GMAX], cosb = Math.max(0.17, Math.cos(bank)),")
f.rep("n += my > 0 ? my * (9 - Math.max(1, n)) :","n += my > 0 ? my * (gm - Math.max(1, n)) :")
f.rep("const nMax = 9 * smooth(60, 130, V);","const nMax = gm * smooth(60, 130, V);")
f.rep("n = Math.abs(bank) < 0.9 ? 9 : 2; this.cAB[0] = 1;","n = Math.abs(bank) < 0.9 ? gm : 2; this.cAB[0] = 1;")
f.rep("    const y = p[a + 1];\n    this.air(y);","    const y = p[a + 1], f0 = i * PZ, pf = this.pf, sv = pf[f0 + PF.SWEEP] > 0, sw = sweepK(this.sweep[i], this.sk), mass = pf[f0 + PF.MASS], WT = mass * G, amax = pf[f0 + PF.AMAX], CLA = REF.CLA * pf[f0 + PF.CLA] * (sv ? sw[3] : 1), pk = pf[f0 + PF.PITCH], rk = pf[f0 + PF.ROLL] * (sv ? sw[4] : 1);\n    this.air(y);")
f.rep("(qb * S * CLA), -0.16, AMAX), pCmd = this.cP[i] * (0.35 + 0.65 * auth);","(qb * S * CLA), -0.16, amax), pCmd = this.cP[i] * rk * (0.35 + 0.65 * auth);")
f.rep("const qCmd = clamp((cl0 - u[1]) * G * iV + 4.6 * (aCmd - al), -0.7, 1.25);\n    om[a] += (qCmd - om[a]) * Math.min(1, 10 * auth * dt);\n    om[a + 2] += (-pCmd - om[a + 2]) * Math.min(1, 8.5 * auth * dt);","const qCmd = clamp((cl0 - u[1]) * G * iV + 4.6 * pk * (aCmd - al), -0.7 * pk, 1.25 * pk);\n    om[a] += (qCmd - om[a]) * Math.min(1, 10 * pk * auth * dt);\n    om[a + 2] += (-pCmd - om[a + 2]) * Math.min(1, 8.5 * rk * auth * dt);")
f.rep("let CL = aa < AMAX + 0.05 ? CLA * al : sg * CLA * (AMAX + 0.05) * Math.max(0.35, 1 - (aa - AMAX) * 1.7);\n    let ind = 0.185;","let CL = aa < amax + 0.05 ? CLA * al : sg * CLA * (amax + 0.05) * Math.max(0.35, 1 - (aa - amax) * 1.7);\n    let ind = REF.IND * pf[f0 + PF.IND] * (sv ? sw[2] : 1);")
f.rep("const wave = M < 0.88 ? 0 : M < 1.06 ? 0.0235 * smooth(0.88, 1.06, M) : 0.0235 / (1 + (M - 1.06) * 1.5);","const w0 = REF.WAVE * pf[f0 + PF.WAVE] * (sv ? sw[1] : 1), wave = M < 0.88 ? 0 : M < 1.06 ? w0 * smooth(0.88, 1.06, M) : w0 / (1 + (M - 1.06) * 1.5);")
f.rep("const CD = 0.0182 + ind * CL * CL","const CD = REF.CD0 * pf[f0 + PF.CD0] * (sv ? sw[0] : 1) + ind * CL * CL")
f.rep("dr = Math.pow(rho / 1.225, 0.72);\n    const T = dr * (148000 * this.spool[i] * (1 - 0.1 * M) * (1 - this.ab[i]) + 256000 * this.ab[i]","dr = Math.pow(rho / 1.225, pf[f0 + PF.LAPSE]);\n    const T = dr * (pf[f0 + PF.DRY] * this.spool[i] * (1 - 0.1 * M) * (1 - this.ab[i]) + pf[f0 + PF.AB] * this.ab[i]")
f.rep("v[a] += (Fx1 / MASS) * dt; v[a + 1] += (Fy / MASS - G) * dt; v[a + 2] += (Fz / MASS) * dt;","v[a] += (Fx1 / mass) * dt; v[a + 1] += (Fy / mass - G) * dt; v[a + 2] += (Fz / mass) * dt;")
f.rep("    if ((m0 < 1 && m1 >= 1)","    if (this.pf[i * PZ + PF.SWEEP] > 0) this.sweep[i] += (sweepAt(m1) - this.sweep[i]) * ease(1.3, dt);\n    if ((m0 < 1 && m1 >= 1)")
f.rep("for (let k = 0; k < 2; k++) { qrot(this.q, i * 4, k ? 6.7 : -6.7, 0, 4.4, t);","const w = this.wt; this.tip(i, w); for (let k = 0; k < 2; k++) { qrot(this.q, i * 4, k ? w[0] : -w[0], w[1], w[2], t);")
f.rep("qrot(this.q, i * 4, 0.8, 0.1, 7.6, t);","const nz = JETS[this.kits[i].jet].noz; qrot(this.q, i * 4, nz[0], 0.1, nz[2] - 0.6, t);")
f.rep("this.hull[i] -= amt; this.hurtT[i] = 0;","this.hull[i] -= amt / this.pf[i * PZ + PF.HULL]; this.hurtT[i] = 0;")
f.rep('''    if (this.msl[i] !== 15 && this.mslT[i] > 8) { for (let k = 0; k < 4; k++) if''','''    const f0 = i * PZ, pf = this.pf, all = fullRails(pf, f0);
    if (this.msl[i] !== all && this.mslT[i] > 8) { for (let k = 0; k < 8; k++) if ((all >> k) & 1) if''')
f.rep("if (this.flares[i] < 6 && this.flrT[i] > 7)","if (this.flares[i] < pf[f0 + PF.FLR] && this.flrT[i] > pf[f0 + PF.FLRT])")
f.rep("if (this.gunT[i] > 3 && this.ammo[i] < 520) this.ammo[i] = Math.min(520, this.ammo[i] + 2);","if (this.gunT[i] > 3 && this.ammo[i] < pf[f0 + PF.AMMO]) this.ammo[i] = Math.min(pf[f0 + PF.AMMO], this.ammo[i] + 2);\n    // the barrels heat up under fire; run them too long and they need a moment\n    const shoot = this.firing[i] === 1 && this.ammo[i] > 0 && !this.jam[i]; this.gunH[i] = clamp(this.gunH[i] + (shoot ? 1 / pf[f0 + PF.HEAT] : -0.3 * pf[f0 + PF.COOL]) * dt, 0, 1);\n    if (this.gunH[i] >= 1 && !this.jam[i]) { this.jam[i] = 1; if (i === 0) this.hooks.flash(\"GUN HOT\"); } else if (this.jam[i] && this.gunH[i] < 0.42) this.jam[i] = 0;")
f.rep("    if (this.firing[i] && this.ammo[i] > 0) {\n      this.basis(i);","    if (shoot) {\n      this.basis(i);")
f.rep("return (0.28 + 0.72 * smooth(-0.5, 0.75, c)) * (0.6 + this.spool[j] * 0.4 + this.ab[j] * 1.1);","return (0.28 + 0.72 * smooth(-0.5, 0.75, c)) * (0.6 + this.spool[j] * 0.4 + this.ab[j] * 1.1) * this.pf[j * PZ + PF.IR];")
f.rep("const reach = 6200 * Math.sqrt(bh) * wx;","const reach = 6200 * Math.sqrt(bh) * wx, sig = this.pf[best * PZ + PF.SIG], raw = bh / this.pf[best * PZ + PF.IR];")
f.rep("dt * (0.24 + 0.62 * bh) * (i === 0","dt * (0.24 + 0.62 * raw) * sig * (i === 0")
f.rep("for (let q = 0; q < 4; q++) if ((this.msl[i] >> q) & 1) { k = q; break; }","for (let q = 0; q < 8; q++) if ((this.msl[i] >> q) & 1) { k = q; break; }")
f.rep("r = RAILS[k], M = this.mis","r = JETS[this.kits[i].jet].rails[k], M = this.mis")
f.rep("    if (Math.random() < 0.6) { const F = s > 0 ? PART.FIN_R : PART.FIN_L; this.hide[i] |= (1 << F) | (1 << (s > 0 ? PART.RUD_R : PART.RUD_L)); this.chunk(i, F, 0.3, 20, false); }","    // a V-tail sheds a ruddervator, a single fin goes whole\n    if (Math.random() < 0.6) { const j = this.kits[i].jet, F = j === 3 ? (s > 0 ? PART.STAB_R : PART.STAB_L) : j === 4 || s > 0 ? PART.FIN_R : PART.FIN_L; this.hide[i] |= (1 << F) | (j === 3 ? 0 : 1 << (F === PART.FIN_R ? PART.RUD_R : PART.RUD_L)); this.chunk(i, F, 0.3, 20, false); }")
f.save()

f=F('src/game/ai.ts')
f.rep('import { clamp, qinv, smooth, wrapD } from "./math";','import { PF } from "./hangar";\nimport { clamp, qinv, smooth, wrapD } from "./math";')
f.rep("s.cN[i] = clamp(n, -1.8, g * smooth(70, 135, s.ias[i]) + 0.8);","s.cN[i] = clamp(n, -1.8, Math.min(g, s.pf[i * PF.SIZE + PF.GMAX] - 0.4) * smooth(70, 135, s.ias[i]) + 0.8);")
f.rep("if (s.ias[i] < 135 && s.agl[i] > 350)","if (s.ias[i] < (s.pf[i * PF.SIZE + PF.AMAX] > 0.5 ? 118 : 135) && s.agl[i] > 350)")
f.save()
