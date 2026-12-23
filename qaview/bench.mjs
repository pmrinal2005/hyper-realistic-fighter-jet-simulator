// node bench.mjs <port> <label> [secs] [region] [sizes] [hz|0=60 capped|-1=free]
import { launch, open, sleep } from "./lib.mjs";
const [, , port, label, secs = "10", reg = "14", sizes = "1280x720,1920x1080", hz = "0", extra = ""] = process.argv, HZ = +hz, b = await launch(HZ !== 0);
for (const wh of sizes.split(",")) {
  const mob = wh.endsWith("m"), [w, h] = wh.replace("m", "").split("x").map(Number), t0 = Date.now();
  const p = await open(b, `http://localhost:${port}/?gpu=0&qa=1&seed=20260${extra}`, w, h, { ...(mob ? { mobile: true, dpr: 3 } : {}), hz: HZ > 0 ? HZ : 0 }), load = (Date.now() - t0) / 1000;
  await p.evaluate(([r]) => { const e = window.patrol; e.set({ bots: 4, weather: 1, time: 1, region: r, gcas: false }); e.solo(); }, [+reg]); await sleep(6000);
  const r = await p.evaluate((s) => new Promise((ok) => {
    const e = window.patrol, X = { t: 0, n: -1 }, g = [], c = [], q = [], L = [], S = [], B = [], D = [], fg = []; let lf = -1, ld = performance.now(); let last = performance.now(); const t0 = last, n0 = e.painter.passes, W0 = e.frames;
    const f = () => { const t = performance.now(); g.push(t - last); c.push(e.cost[0]); q.push(e.cost[1]); last = t; const z = e.sim; z.inp.active = true; z.hull[0] = 100;
      // low over the peaks, weaving: hold ~260 m above the ground
      const k = (t - t0) / 1000, K = e.keys; K.delete("ArrowLeft"); K.delete("ArrowRight"); K.delete("ArrowUp"); K.delete("ArrowDown"); K.add(k % 6 < 3 ? "ArrowLeft" : "ArrowRight"); if (z.agl[0] < 260) K.add("ArrowUp"); else if (z.agl[0] > 420) K.add("ArrowDown"); L.push(e.level); S.push(e.scale); B.push(e.cost[2] ?? 0); if (e.painter.passes !== X.n) { X.n = e.painter.passes; X.t += e.painter.work.tx; } D.push(e.div); if (e.frames !== lf) { lf = e.frames; fg.push(t - ld); ld = t; }
      t - t0 < s * 1000 ? requestAnimationFrame(f) : ok({ X, D, fg, g, c, q, L, S, B, fit: e.fit, bz: e.busy, pm: e.painter.passMs, wk: e.painter.work.ms, tx: e.painter.work.tx, n: e.painter.passes - n0, fr: e.frames - W0, T: t - t0, res: e.VW + "x" + e.vh, div: e.div, jm: e.painter.jetMs, sm: e.painter.skyMs, st: z.st[0], agl: z.agl[0] }); };
    requestAnimationFrame(f); }), +secs);
  const g = r.g.slice(2).sort((a, b) => a - b), n = g.length, m = (a) => a.reduce((x, y) => x + y, 0) / a.length, wk = r.c.map((x, i) => x + r.q[i]).sort((a, b) => a - b);
  const F = r.fg.slice(3).sort((a, b) => a - b), fn = F.length;
  console.log(`${label.padEnd(6)} ${wh.padEnd(10)} rAF ${(1000 / m(g)).toFixed(0)} (drawn ${(r.fr / r.T * 1000).toFixed(1)}) p50 ${g[n >> 1].toFixed(1)} p95 ${g[(n * .95) | 0].toFixed(1)} p99 ${g[(n * .99) | 0].toFixed(1)} max ${g[n - 1].toFixed(1)} | drawn-frame p95 ${F[(fn * .95) | 0].toFixed(1)} max ${F[fn - 1].toFixed(1)} | sim ${m(r.c).toFixed(2)} draw ${m(r.q).toFixed(2)} main ${m(wk).toFixed(2)} p95 ${wk[(n * .95) | 0].toFixed(1)} | pass ${r.pm.toFixed(0)}ms work ${r.wk.toFixed(0)}ms ${(r.tx / 1e3).toFixed(0)}k n ${r.n} jet ${r.jm.toFixed(1)} sky ${r.sm.toFixed(0)} | ${(r.X.t / r.T / 1e3).toFixed(2)} Mtx/s | ${r.res} scale ${m(r.S).toFixed(2)} lvl ${m(r.L).toFixed(1)} fit ${r.fit ?? 1} half-rate ${(r.D.filter((d) => d > 1).length / r.D.length * 100).toFixed(0)}% | whole ${m(r.B).toFixed(2)} | load ${load.toFixed(1)}s errs ${p.errs.length} ${p.errs.slice(0, 2)}`);
  if (process.env.SHOT) await p.screenshot({ path: `/tmp/qa/${label}_${wh}.png` });
  await p.context().close();
}
await b.close();
