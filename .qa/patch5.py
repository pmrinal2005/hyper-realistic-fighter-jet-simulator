exec(open('/tmp/qa/patch_sim.py').read().split('# ── livery: only')[0])
f=F('src/game/painter.ts')
a=f.t.index("    const L = this.list, W = this.want; L.length = 0; let k = 0;"); b=f.t.index("    for (const [tag, s] of this.sprites) if (now - s.seen > 500)")
f.t=f.t[:a]+'''    const L = this.list, W = this.want; L.length = 0; let k = 0, worst = 0; const late = now - this.jetT, idle = !this.jetBusy && late >= this.jetGap;
    for (let i = 0; i < n; i++) {
      const o = i * JOB, tag = jobs[o + J.TAG], ok = this.outline(jobs, o, p, foc, VW / 2, VH / 2), s = this.sprites.get(tag), st = look(jobs, o);
      let stale = true, err = 99;
      if (s) {
        s.seen = now; err = ok ? this.fit(s) : 99; const own = tag === 0; s.z = Math.max(0.6, jobs[o + 1] * p[9] + jobs[o + 2] * p[10] + jobs[o + 3] * p[11] - (own ? 6 : 2));
        let d = 0; for (let q = 0; q < st.length; q++) d = Math.max(d, Math.abs(st[q] - s.state[q])); stale = err > (own ? 0.7 : 0.55) || d > 0.05 || now - s.born > 420; if (d > 0.3) err = 99; if (!s.gone) L.push(s);
      }
      if (stale && idle && k < 60) { W.set(jobs.subarray(o, o + JOB), k++ * JOB); this.req.set(tag, { pts: this.at.slice(), state: st }); worst = Math.max(worst, err); }
    }
    // pictures that still fit well can wait a little: the shading worker has better things to do
    if (k && worst < 4 && late < this.jetMs * this.thrift) { k = 0; this.req.clear(); }
'''+f.t[b:]
f.rep("export class Painter {\n","/** What an aircraft looks like besides its attitude; any change makes its picture stale. */\nfunction look(a: Float32Array, o: number): number[] {\n  return [a[o + J.AB], a[o + J.SURF], a[o + J.SURF + 1], a[o + J.SURF + 2], a[o + J.SURF + 3], a[o + J.HIDE], a[o], a[o + J.SWEEP], a[o + J.TYPE] * 100 + a[o + J.TEX], a[o + J.DMG] * 4, a[o + J.CANARD], a[o + J.VEC], a[o + J.REV], (a[o + J.ACC] * 3.1 + a[o + J.ACC + 1] * 5.7 + a[o + J.ACC + 2] * 9.3 + a[o + J.CAN] * 2.3 + a[o + J.CAN + 2] * 4.1 + a[o + J.BURN] * 1.7 + a[o + J.BURN + 2] * 3.7 + a[o + J.MIRROR]) * 10];\n}\n\nexport class Painter {\n  /** Longest wait for a picture that still fits, in multiples of what a batch costs. 0 = none. */\n  thrift = 0;\n",1)
f.save()
f=F('src/game/worker.ts')
f.rep("const pump = (): void => {","let rest = 0; const nap = typeof SharedArrayBuffer !== \"undefined\" ? new Int32Array(new SharedArrayBuffer(4)) : null;\nconst pump = (): void => {")
f.rep("  queued = false; const until = performance.now() + SLICE;","  // step aside while the browser puts the finished frame on screen: on two cores it needs one of them for a moment\n  if (rest > 0) { const ms = Math.min(4, rest); rest = 0; if (nap) Atomics.wait(nap, 0, 0, ms); }\n  queued = false; const until = performance.now() + SLICE;")
f.rep("  if (m.k === \"p\") { pass","  if (m.k === \"h\") rest = (m as unknown as { ms: number }).ms;\n  else if (m.k === \"p\") { pass")
f.save()
f=F('src/game/engine.ts')
f.rep("this.painter.skyGap = this.small ? 460 : 260;","this.painter.skyGap = this.small ? 460 : 260; this.painter.thrift = this.small ? Number(q.get(\"thrift\") ?? 5) : 0; this.hush = this.small ? Number(q.get(\"hush\") ?? 2) : 0;")
f.rep("private idle = false; private room4","private idle = false; private hush = 0; private room4")
f.rep("    this.mixer(); this.stats(); this.frames++;\n","    this.mixer(); this.stats(); this.frames++; if (this.hush) this.pool[0].w.postMessage({ k: \"h\", ms: this.hush });\n")
f.save()
