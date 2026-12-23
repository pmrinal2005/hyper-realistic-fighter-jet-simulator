import { launch, open, sleep } from "./lib.mjs";
const [,, base, w = "1280", h = "720"] = process.argv; const b = await launch(["--js-flags=--no-opt-dummy"].slice(1)); const p = await open(b, `${base}/?gpu=0&qa=1`, +w, +h);
await p.evaluate(() => { const e = window.patrol; e.set({ bots: 4, weather: 1, time: 1 }); e.solo(); }); await sleep(3500);
const top = (pr, n) => { const self = new Map(), dt = pr.timeDeltas, idx = new Map(pr.nodes.map((x) => [x.id, x])); pr.samples.forEach((s, i) => { const f = idx.get(s).callFrame, k = `${f.functionName || "(anon)"}:${f.lineNumber}:${f.columnNumber}`; self.set(k, (self.get(k) ?? 0) + dt[i]); }); const tot = dt.reduce((a, c) => a + c, 0); return [...self].sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / tot * 100).toFixed(1).padStart(5)}%  ${k}`).join("\n"); };
const c = await p.createCDPSession(); await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 }); await c.send("Profiler.start");
const ws = p.workers(), wc = []; for (const x of ws) { const s = x.client; if (s) { await s.send("Profiler.enable"); await s.send("Profiler.setSamplingInterval", { interval: 200 }); await s.send("Profiler.start"); wc.push(s); } }
await p.evaluate(() => { window.__t = setInterval(() => { const e = window.patrol, K = e["keys"], k = performance.now() / 1000; e.sim.inp.active = true; K.delete("ArrowLeft"); K.delete("ArrowRight"); K.add(k % 6 < 3 ? "ArrowLeft" : "ArrowRight"); e.sim.hull[0] = 100; }, 100); });
await sleep(8000); console.log("MAIN\n" + top((await c.send("Profiler.stop")).profile, 26)); for (let i = 0; i < wc.length; i++) console.log(`WORKER ${i}\n` + top((await wc[i].send("Profiler.stop")).profile, 14));
await b.close();
