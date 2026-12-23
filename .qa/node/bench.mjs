import { launch, open, sleep } from "./lib.mjs";
const [,, base, label, secs = "14"] = process.argv; const b = await launch();
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  const p = await open(b, `${base}/?gpu=0&qa=1&seed=20260`, w, h);
  const load = await p.evaluate(() => performance.now());
  await p.evaluate(() => { const e = window.patrol; e.set({ bots: 4, weather: 1, time: 1 }); e.solo(); });
  await sleep(4000);
  const r = await p.evaluate((s) => new Promise((ok) => { const e = window.patrol, g = [], c = [], q = []; let last = performance.now(), t0 = last; const f = (n) => { const t = performance.now(); g.push(t - last); c.push(e.cost[0]); q.push(e.cost[1]); last = t; e.sim.inp.active = true; e.keys?.clear?.(); const k = (t - t0) / 1000; const K = e["keys"]; if (K) { K.delete("ArrowLeft"); K.delete("ArrowRight"); K.delete("ArrowUp"); K.add(k % 6 < 3 ? "ArrowLeft" : "ArrowRight"); if (k % 5 < 1.5) K.add("ArrowUp"); } if (e.sim.hull) e.sim.hull[0] = 100; t - t0 < s * 1000 ? requestAnimationFrame(f) : ok({ g, c, q, scale: e.scale, level: e.level, passMs: e.painter.passMs, jetMs: e.painter.jetMs, skyMs: e.painter.skyMs, passes: e.painter.passes }); }; requestAnimationFrame(f); }), Number(secs));
  const g = r.g.slice(2).sort((a, b) => a - b), n = g.length, avg = g.reduce((a, b) => a + b, 0) / n, m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`${label} ${h}p fps ${(1000 / avg).toFixed(1)} avg ${avg.toFixed(2)} p95 ${g[(n * 0.95) | 0].toFixed(1)} p99 ${g[(n * 0.99) | 0].toFixed(1)} max ${g[n - 1].toFixed(1)} | sim ${m(r.c).toFixed(2)} draw ${m(r.q).toFixed(2)} | scale ${r.scale.toFixed(2)} lvl ${r.level} pass ${r.passMs.toFixed(0)} jet ${r.jetMs.toFixed(1)} sky ${r.skyMs.toFixed(0)} n ${r.passes} | load ${(load / 1000).toFixed(1)}s | errs ${p.errs.length} ${p.errs.slice(0, 2).join(" ; ").slice(0, 300)}`);
  await p.close();
}
await b.close();
