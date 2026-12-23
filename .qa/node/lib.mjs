import puppeteer from "puppeteer-core";
export const launch = (args = []) => puppeteer.launch({ executablePath: "/usr/bin/chromium", headless: "new", protocolTimeout: 240000, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--mute-audio", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", ...args] });
export async function open(b, url, w = 1280, h = 720, o = {}) {
  const p = await b.newPage(); p.errs = []; await p.setViewport({ width: w, height: h, deviceScaleFactor: o.dpr ?? 1, isMobile: !!o.mobile, hasTouch: !!o.mobile });
  p.on("pageerror", (e) => p.errs.push("PAGE " + (e.stack || e.message || e))); p.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) p.errs.push("CONSOLE " + m.text()); });
  if (o.store) await p.evaluateOnNewDocument((s) => { for (const k in s) localStorage.setItem(k, typeof s[k] === "string" ? s[k] : JSON.stringify(s[k])); }, o.store);
  await p.goto(url, { waitUntil: "domcontentloaded" });
  if (o.wait !== false) await p.waitForFunction(() => window.patrol && window.patrol.ui.phase !== "load", { timeout: 180000, polling: 200 });
  return p;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
