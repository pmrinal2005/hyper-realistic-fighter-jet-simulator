import { chromium } from "playwright";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** free: rAF without the 60 Hz cap of a headless browser. */
export const launch = (free = false, extra = []) => chromium.launch({ args: [...(free ? ["--disable-frame-rate-limit", "--disable-gpu-vsync"] : []), "--disable-gpu", "--mute-audio", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", ...extra] });
/** Emulates a display of `hz` on top of an uncapped browser. */
const pacer = (hz) => {
  const real = window.requestAnimationFrame.bind(window), P = 1000 / hz, dead = new Set(); let id = 0, last = -1, queue = [], armed = false; window.__ticks = 0;
  // one tick per refresh, all callbacks of that refresh together, never two ticks for the same refresh
  const arm = () => { if (armed) return; armed = true; const go = () => { const k = Math.max(Math.floor(performance.now() / P) + 1, last + 1), w = k * P - performance.now(); if (w > 0.9) { setTimeout(fire, w - 0.7, k); } else fire(k); }; go(); };
  const fire = (k) => real(() => { while (performance.now() < k * P - 0.05) { /* the last fraction of a millisecond */ } const now = Math.floor(performance.now() / P + 1e-3); last = Math.max(k, now); armed = false; window.__ticks++; const q = queue; queue = []; for (const [me, cb] of q) if (!dead.delete(me)) cb(last * P); });
  window.requestAnimationFrame = (cb) => { queue.push([++id, cb]); arm(); return id; };
  window.cancelAnimationFrame = (k) => dead.add(k);
};
export async function open(b, url, w = 1280, h = 720, o = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: o.dpr ?? 1, isMobile: !!o.mobile, hasTouch: !!o.mobile });
  if (o.hz) await c.addInitScript(pacer, o.hz); if (o.init) await c.addInitScript(o.init, o.arg);
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await c.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push("PAGE " + (e.stack || e))); p.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|ERR_FAILED/.test(m.text() + (m.location()?.url ?? ""))) p.errs.push("CON " + m.text()); });
  await p.goto(url, { waitUntil: "domcontentloaded" });
  if (o.wait !== false) await p.waitForFunction(() => window.patrol && window.patrol.ui.phase !== "load", null, { timeout: 180000, polling: 200 });
  return p;
}
