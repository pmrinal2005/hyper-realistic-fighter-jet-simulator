import { D, cam, pass, show, png, P } from "./lib"; const [,,tag="a",reg="14",dy="260",yaw="0.6",pitch="-0.08"]=process.argv; const k=+reg,x=D.spawn[k*2],z=D.spawn[k*2+1];
const hq=(X:number,Z:number)=>D.height[(((Z/24)|0)&2047)*2048+(((X/24)|0)&2047)]/16-420; const y=Math.max(30,hq(x,z))+ +dy;
const a=cam(x,y,z,+yaw,+pitch); const r=pass(a); console.log("pass",r.ms.toFixed(0),"ms tx",r.tx); png(`/tmp/qa/${tag}_still.png`,show(a),1280,720);
// camera 28 m further on and to the side: what is on screen halfway through a pass's life
const b=cam(x+18,y+1,z-14,+yaw+0.01,+pitch); png(`/tmp/qa/${tag}_moved.png`,show(b),1280,720);
const g=cam(x,y,z,+yaw,+pitch,0,1280,720,0.74,1,0.0016); const s=pass(g); console.log("truth",s.ms.toFixed(0)); png(`/tmp/qa/${tag}_truth.png`,show(g),1280,720);
