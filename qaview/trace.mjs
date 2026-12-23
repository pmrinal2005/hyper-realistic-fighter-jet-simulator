// node trace.mjs <port> <label> <size> <hz> [extra]
import { launch, open, sleep } from "./lib.mjs"; import fs from "node:fs";
const [, , port, label, wh = "1280x720", hz = "120", extra = ""] = process.argv, HZ = +hz, b = await launch(HZ !== 0);
const mob = wh.endsWith("m"), [w, h] = wh.replace("m", "").split("x").map(Number);
const p = await open(b, `http://localhost:${port}/?gpu=0&qa=1&seed=20260${extra}`, w, h, { ...(mob ? { mobile: true, dpr: 3 } : {}), hz: HZ > 0 ? HZ : 0 });
await p.evaluate(() => { const e = window.patrol; e.set({ bots: 4, weather: 1, time: 1, region: 14, gcas: false }); e.solo(); const f = () => { const z = e.sim; z.inp.active = true; z.hull[0] = 100; const k = performance.now() / 1000, K = e.keys; K.delete("ArrowLeft"); K.delete("ArrowRight"); K.delete("ArrowUp"); K.delete("ArrowDown"); K.add(k % 6 < 3 ? "ArrowLeft" : "ArrowRight"); if (z.agl[0] < 260) K.add("ArrowUp"); else if (z.agl[0] > 420) K.add("ArrowDown"); requestAnimationFrame(f); }; f(); }); await sleep(5000);
await b.startTracing(p, { path: "/tmp/qa/trace.json", categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "cc", "blink", "toplevel", "viz", "v8", "disabled-by-default-v8.gc", "blink.canvas", "cc.debug", "skia", "gpu", "disabled-by-default-skia"] });
const f0 = await p.evaluate(() => window.patrol.frames), t0 = Date.now(); await sleep(3000); const f1 = await p.evaluate(() => window.patrol.frames), T = Date.now() - t0; await b.stopTracing(); await b.close();
const tr = JSON.parse(fs.readFileSync("/tmp/qa/trace.json", "utf8")).traceEvents, names = {}; for (const e of tr) if (e.name === "thread_name") names[e.pid + "/" + e.tid] = e.args.name;
const fr = f1 - f0; console.log(`== ${label} ${wh} ${(fr / T * 1000).toFixed(1)} fps`);
for (const want of ["CrRendererMain", "Compositor", "VizCompositorThread"]) {
  const E = tr.filter((e) => e.ph === "X" && names[e.pid + "/" + e.tid] === want).sort((a, b) => a.ts - b.ts || b.dur - a.dur), self = {}, tot = {}, cnt = {}, st = []; let sum = 0;
  for (const e of E) { while (st.length && st[st.length - 1].end <= e.ts) st.pop(); const up = st[st.length - 1]; if (up) self[up.name] -= e.dur; else sum += e.dur; self[e.name] = (self[e.name] ?? 0) + e.dur; if (!st.some((s) => s.name === e.name)) tot[e.name] = (tot[e.name] ?? 0) + e.dur; cnt[e.name] = (cnt[e.name] ?? 0) + 1; st.push({ name: e.name, end: e.ts + e.dur }); }
  console.log(`-- ${want}: ${(sum / 1000 / fr).toFixed(2)} ms/frame`); for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, want === "CrRendererMain" ? 26 : 10)) console.log(`   ${k.slice(0, 56).padEnd(56)} self ${(v / 1000 / fr).toFixed(3)}  total ${((tot[k] ?? 0) / 1000 / fr).toFixed(3)}  x${(cnt[k] / fr).toFixed(2)}`);
}
