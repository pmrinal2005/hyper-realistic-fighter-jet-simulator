// node prof.mjs <port> <label> [sizes] [hz] [region] [extra]
import { launch, open, sleep } from "./lib.mjs";
const [, , port, label, sizes = "1280x720", hz = "-1", reg = "14", extra = ""] = process.argv, HZ = +hz, b = await launch(HZ !== 0);
for (const wh of sizes.split(",")) {
  const mob = wh.endsWith("m"), [w, h] = wh.replace("m", "").split("x").map(Number);
  const p = await open(b, `http://localhost:${port}/?gpu=0&qa=1&seed=20260${extra}`, w, h, { ...(mob ? { mobile: true, dpr: 3 } : {}), hz: HZ > 0 ? HZ : 0 });
  await p.evaluate(([r]) => { const e = window.patrol; e.set({ bots: 4, weather: 1, time: 1, region: r, gcas: false }); e.solo(); }, [+reg]); await sleep(5000);
  const r = await p.evaluate((s) => new Promise((ok) => {
    const e = window.patrol, T = {}, N = {}, wrap = (o, k, name) => { const f = o[k]; if (typeof f !== "function") return; o[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); T[name] = (T[name] ?? 0) + performance.now() - t; N[name] = (N[name] ?? 0) + 1; return r; }; };
    const v = e.viewer; const ex = {}; for (const k of Object.keys(v.n.ex)) ex[k] = v.n.ex[k]; v.n.ex = ex; for (const k of ["grid", "split", "warp", "relief2", "grow", "lay", "blit", "dilate", "spread", "rims", "place", "seam"]) wrap(ex, k, "wasm." + k);
    wrap(v, "render", "viewer.render"); wrap(v, "put", "viewer.put"); wrap(v, "swap", "viewer.swap"); wrap(e.vc, "putImageData", "putImageData"); wrap(e.scene, "under", "scene.under"); wrap(e.scene, "draw", "scene.draw"); wrap(e.hud, "draw", "hud.draw"); wrap(e.panel, "draw", "panel.draw"); wrap(e.map, "draw", "map.draw"); wrap(e.sim, "advance", "sim.advance"); wrap(e.painter, "world", "painter.world"); wrap(e.painter, "clouds", "painter.clouds"); wrap(e.painter, "jets", "painter.jets"); wrap(e, "build", "engine.build"); wrap(e, "put", "engine.put(react)"); wrap(e, "bakes", "engine.bakes"); wrap(e.painter, "gotPass", "painter.gotPass"); wrap(e.painter, "gotJets", "painter.gotJets"); wrap(e, "draw", "engine.draw"); wrap(e.env, "fill", "env.fill"); wrap(e, "measure", "engine.measure"); wrap(e.fx, "tick", "fx.tick"); wrap(e.scene, "decals", "scene.decals"); wrap(e.scene, "cull", "scene.cull"); wrap(e.scene, "sort", "scene.sort"); wrap(e.scene, "precipitation", "scene.precip"); wrap(e.scene, "streaks", "scene.streaks"); wrap(e.scene, "jet", "scene.jet");
    const t0 = performance.now(), f0 = e.frames, f = () => { const z = e.sim; z.inp.active = true; z.hull[0] = 100; const t = performance.now(), k = (t - t0) / 1000, K = e.keys; K.delete("ArrowLeft"); K.delete("ArrowRight"); K.delete("ArrowUp"); K.delete("ArrowDown"); K.add(k % 6 < 3 ? "ArrowLeft" : "ArrowRight"); if (z.agl[0] < 260) K.add("ArrowUp"); else if (z.agl[0] > 420) K.add("ArrowDown"); t - t0 < s * 1000 ? requestAnimationFrame(f) : ok({ T, N, fr: e.frames - f0, ms: t - t0, lvl: e.level, scale: e.scale, div: e.div }); }; requestAnimationFrame(f);
  }), 8);
  console.log(`== ${label} ${wh} frames ${r.fr} in ${(r.ms / 1000).toFixed(1)}s = ${(r.fr / r.ms * 1000).toFixed(1)} fps lvl ${r.lvl} scale ${r.scale.toFixed(2)} div ${r.div} errs ${p.errs.length}`);
  for (const [k, t] of Object.entries(r.T).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(20)} ${(t / r.fr).toFixed(3)} ms/frame   ${(r.N[k] / r.fr).toFixed(2)} calls/frame   ${(t / r.N[k]).toFixed(3)} ms/call`);
  await p.context().close();
}
await b.close();
