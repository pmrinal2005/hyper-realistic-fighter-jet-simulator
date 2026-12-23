// node shots.mjs <port> <prefix> <regions> [time] [weather] [WxH] [extra]
import { launch, open, sleep } from "./lib.mjs";
const [, , port, pre, regs = "14,7,10,6", time = "1", wx = "0", wh = "1280x720", extra = "", gpu = "0"] = process.argv, b = await launch(), [w, h] = wh.split("x").map(Number);
const p = await open(b, `http://localhost:${port}/?gpu=${gpu}&qa=1&seed=20260${extra}`, w, h);
await p.mouse.move(w / 2, h / 2 + 4);
for (const r of regs.split(",").map(Number)) {
  await p.evaluate(([r, t, x]) => { const e = window.patrol; e.set({ weather: x, time: t, region: r, bots: 0 }); if (e.ui.phase !== "fly") e.solo(); e.sim.teleport(r); const s = e.sim, x0 = s.pos[0], z0 = s.pos[2]; s.pos[1] = Math.max(s.pos[1] - 350, s.h(x0, z0) + 300); e.cam.snap(s); e.dirty = 14; s.inp.active = true; }, [r, +time, +wx]);
  await sleep(+(process.env.WAIT ?? 4500)); await p.screenshot({ path: `/tmp/qa/${pre}_${r}.png` });
}
console.log("errs", p.errs.length, p.errs.slice(0, 3)); await b.close();
