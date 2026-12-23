// shots.mjs base outprefix "regions" mode
import { launch, open, sleep } from "./lib.mjs";
const [,, base, out, regs="14", mode="orbit", w="1280",h="720", extra=""]=process.argv; const b=await launch(); const p=await open(b,`${base}/?gpu=0&qa=1&seed=20260${extra}`,+w,+h);
console.log("loaded", await p.evaluate(()=>performance.now()|0), await p.evaluate(()=>window.crossOriginIsolated));
for(const r of regs.split(",")){
 await p.evaluate(([r])=>{const e=window.patrol; e.set({weather:0,time:1,region:r,bots:0,gfx:"auto"}); },[+r]);
 if(mode==="fly"){await p.evaluate(([r])=>{const e=window.patrol; if(e.ui.phase!=="fly")e.solo(); e.sim.teleport(r); e.cam.snap(e.sim); e.dirty=14;},[+r]);}
 await sleep(4500); const ff=out+"_"+mode+r+".png";
 if(mode==="orbit") await p.addStyleTag({content:"main,[data-frost],.menu,header{ }"});
 await p.screenshot({path:ff}); console.log(r, await p.evaluate(()=>{const e=window.patrol;return [e.scale,e.level,e.painter.passMs,e.painter.work.tx,e.VW,e.vh,e.painter.viewer?.lay?.uS].map(v=>+(+v).toFixed(2))}));
}
console.log("errs",p.errs.length,p.errs.slice(0,3)); await b.close();
