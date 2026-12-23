// shot.mjs <url> <out> [w] [h] [json: {region,weather,time,view,settle,bots,store,setup,q}]
import { launch, open, sleep } from "./lib.mjs";
const [,, url, out, w = "1280", h = "720", js = "{}"] = process.argv, o = JSON.parse(js), b = await launch(), p = await open(b, url, +w, +h, { store: o.store, mobile: o.mobile, dpr: o.dpr });
const list = Array.isArray(o.shots) ? o.shots : [o];
for (let i = 0; i < list.length; i++) { const s = list[i];
  if (s.eval) await p.evaluate(s.eval); await sleep(s.settle ?? 2500); const f = list.length > 1 ? out.replace(/(\.\w+)$/, `_${s.name ?? i}$1`) : out; await p.screenshot({ path: f, type: f.endsWith(".jpg") ? "jpeg" : "png", ...(f.endsWith(".jpg") ? { quality: 82 } : {}) }); }
console.log("errs", p.errs.length, p.errs.slice(0, 4).join("\n").slice(0, 900)); await b.close();
