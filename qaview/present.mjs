// How much does it cost the page thread to put a software picture on screen? One synthetic page per variant.
import { launch, sleep } from "./lib.mjs"; import http from "node:http"; import fs from "node:fs";
const srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html", "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" }); r.end("<!doctype html><body style='margin:0;background:#000'></body>"); }).listen(4555);
const W = +(process.argv[2] ?? 1280), H = +(process.argv[3] ?? 720), b = await launch(true);
const variants = { "direct put (main)": { alpha: false }, "screen worker, transfer": { wk: 1 }, "screen worker, desync": { wk: 1, desync: 1 } };
const cpu = () => { const o = {}; for (const pid of fs.readdirSync("/proc").filter((x) => /^\d+$/.test(x))) { let cmd = ""; try { cmd = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8"); } catch { continue; } if (!/chrome-headless/.test(cmd)) continue; const type = /--type=([\w-]+)/.exec(cmd)?.[1] ?? "browser"; try { for (const t of fs.readdirSync(`/proc/${pid}/task`)) { const s = fs.readFileSync(`/proc/${pid}/task/${t}/stat`, "utf8"), n = s.slice(s.indexOf("(") + 1, s.lastIndexOf(")")), f = s.slice(s.lastIndexOf(")") + 2).split(" "), k = `${type}/${n}`; o[k] = (o[k] ?? 0) + (+f[11] + +f[12]) * 10; } } catch {} } return o; };
for (const [name, o] of Object.entries(variants)) {
  const c = await b.newContext({ viewport: { width: W, height: H } }), p = await c.newPage(); await p.goto("http://localhost:4555/"); 
  await p.evaluate(([W, H, o]) => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; document.body.appendChild(cv);
    const px = new Uint8ClampedArray(W * H * 4), u = new Uint32Array(px.buffer), im = new ImageData(px, W, H); for (let i = 0; i < u.length; i++) u[i] = 0xff000000 | (i * 2654435761) >>> 8;
    if (o.wk) {
      const w = new Worker(URL.createObjectURL(new Blob([`let c,x,d;onmessage=e=>{const m=e.data;if(m.cv){c=m.cv;x=c.getContext("2d",{alpha:false,desynchronized:m.d});return}if(c.width!==m.W||c.height!==m.H){c.width=m.W;c.height=m.H}x.putImageData(new ImageData(new Uint8ClampedArray(m.b),m.W,m.H),0,0);postMessage(m.b,[m.b])}`]))), oc = cv.transferControlToOffscreen(), free = []; let out = 0; window.n = 0; window.js = 0; window.drop = 0; w.postMessage({ cv: oc, d: !!o.desync }, [oc]); w.onmessage = (e) => { out--; free.push(e.data); };
      const P = 1000 / 120; let next = performance.now(); const f = () => { const t = performance.now(); if (out < 2) { const b = free.pop() ?? new ArrayBuffer(px.length); new Uint8Array(b).set(px); w.postMessage({ b, W, H }, [b]); out++; window.n++; } else window.drop++; window.js += performance.now() - t; next = Math.max(next + P, performance.now()); setTimeout(() => requestAnimationFrame(f), Math.max(0, next - performance.now() - 0.6)); }; f(); return;
    }
    let x; if (o.bmp || o.off) { x = cv.getContext("bitmaprenderer", { alpha: false }); } else x = cv.getContext("2d", { alpha: o.alpha, desynchronized: !!o.desynchronized, willReadFrequently: !!o.willReadFrequently });
    const oc = o.bmp || o.off ? new OffscreenCanvas(W, H) : null, ox = oc?.getContext("2d", { alpha: false }); window.n = 0; window.js = 0;
    // 120 Hz ticks
    const P = 1000 / 120; let next = performance.now();
    const f = () => { const t = performance.now(); u[(window.n * 977) % u.length] ^= 0xffff;
      if (oc) { ox.putImageData(im, 0, 0); x.transferFromImageBitmap(oc.transferToImageBitmap()); } else if (o.strips) { const h = Math.ceil(H / o.strips); for (let k = 0; k < o.strips; k++) x.putImageData(im, 0, 0, 0, k * h, W, h); } else if (o.cib) { createImageBitmap(im).then((q) => { x.drawImage(q, 0, 0); q.close(); }); } else x.putImageData(im, 0, 0);
      if (o.text || o.hud) { x.fillStyle = "#7fe3ff"; x.font = "14px monospace"; for (let i = 0; i < (o.hud ? 14 : 1); i++) x.fillText("ALT 12" + i, 80 + i * 40, 90 + i * 9); }
      if (o.hud) { x.strokeStyle = "#7fe3ff"; x.lineWidth = 1.5; for (let i = 0; i < 30; i++) { x.beginPath(); x.moveTo(W / 2 - 90, H / 2 + i * 9 - 100); x.lineTo(W / 2 + 90, H / 2 + i * 8 - 100); x.stroke(); } for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(W / 2, H / 2, 30 + i * 12, 0, 6.28); x.stroke(); } }
      window.js += performance.now() - t; window.n++; next = Math.max(next + P, performance.now()); setTimeout(() => requestAnimationFrame(f), Math.max(0, next - performance.now() - 0.6)); }; f();
  }, [W, H, o]); await sleep(700);
  const A = cpu(), n0 = await p.evaluate(() => [window.n, window.js]); await sleep(2600); const B = cpu(), n1 = await p.evaluate(() => [window.n, window.js]), fr = n1[0] - n0[0];
  const D = {}; for (const k in B) { const d = B[k] - (A[k] ?? 0); if (d > 0) D[k] = d / fr; } const tot = Object.values(D).reduce((a, c) => a + c, 0), main = D["renderer/chrome-headless"] ?? 0;
  console.log(`${name.padEnd(36)} fps ${(fr / 2.6).toFixed(0).padStart(4)}  js ${((n1[1] - n0[1]) / fr).toFixed(2)}  main ${main.toFixed(2)}  viz ${(D["gpu-process/VizCompositorTh"] ?? 0).toFixed(2)}  comp ${(D["renderer/Compositor"] ?? 0).toFixed(2)}  worker ${(D["renderer/DedicatedWorker"] ?? 0).toFixed(2)}  total ${tot.toFixed(2)} ms/frame`); await c.close();
}
await b.close(); srv.close();
