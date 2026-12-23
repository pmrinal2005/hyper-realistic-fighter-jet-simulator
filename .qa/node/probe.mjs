import { launch, open, sleep } from "./lib.mjs";
const t0 = Date.now(), b = await launch(); console.log("launched", Date.now() - t0);
const p = await open(b, process.argv[2] ?? "http://localhost:4100/?gpu=0&qa=1", 1280, 720, { wait: false });
for (let i = 0; i < 40; i++) { await sleep(2000); const r = await p.evaluate(() => window.patrol ? [window.patrol.ui.phase, window.patrol.ui.prog, window.patrol.ui.msg, window.patrol.ui.error, crossOriginIsolated, navigator.hardwareConcurrency] : "none").catch((e) => String(e)); console.log(((Date.now() - t0) / 1000).toFixed(1), JSON.stringify(r), p.errs.length); if (r[0] === "title") break; }
console.log(p.errs.slice(0, 5).join("\n").slice(0, 1500)); await b.close();
