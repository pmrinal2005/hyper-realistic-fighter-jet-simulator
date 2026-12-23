import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--disable-gpu"] });
const p = await b.newPage(); await p.goto("data:text/html,<h1>hi</h1>");
console.log(await p.evaluate(() => [navigator.userAgent, navigator.hardwareConcurrency, document.querySelector("h1").textContent]));
await b.close();
