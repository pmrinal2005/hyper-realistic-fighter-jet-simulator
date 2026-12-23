import re
f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
R("if (z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue; //","if (maxi(maxi(zl, zr), maxi(zu, zd)) - z >= 4) { out[r] = C[r]; continue; } // no sharpening halo on what lies behind\n    if (z - mini(mini(zl, zr), mini(zu, zd)) < 4) continue; //")
open(f,'w').write(s)
f='/home/user/sandbox/src/game/gpu.ts'; s=open(f).read()
i=s.index("float march(vec3 ro,vec3 rd,float far,int n){"); j=s.index("vec3 glow(vec3 p){")
s=s[:i]+'''float G(vec3 ro,vec3 rd,float k,float t){vec3 p=ro+rd*t;float d=t*k;return p.y+d*d*CURV-max(0.,H(p.xz,lodAt(t)));}
// Walks a quadtree of highest points: a block is crossed in one step only when the ray provably clears everything in
// it, and inside the last block every grid line is tested. No spire can be stepped over, at any distance.
float march(vec3 ro,vec3 rd,float far,int n){
 float t=2.,k=length(rd.xz);if(ro.y>uHm){if(rd.y>-2e-4)return -1.;t=max(t,(ro.y-uHm)/-rd.y);}
 vec2 o=ro.xz/TX,v=rd.xz/TX;v=mix(v,vec2(1e-7),lessThan(abs(v),vec2(1e-7)));vec2 iv=1./v,st=step(0.,v),bi=(st*2.-1.)*.004;int l=3;
 for(int i=0;i<n;i++){
  if(t>far)return -1.;vec2 p=o+v*t;float s=float(4<<l);vec2 c=floor(p/s),e=((c+st)*s-p)*iv;float te=t+max(0.,min(e.x,e.y))+.01+t*3e-6,y0=ro.y+rd.y*t,d=t*k;
  if(rd.y>0.&&y0>uHm)return -1.;
  if(min(y0,ro.y+rd.y*te)+d*d*CURV>texelFetch(uM,ivec2(c)&((512>>l)-1),l).r){t=te;l=min(l+1,5);continue;}
  if(l>0){l--;continue;}
  float a=t;if(G(ro,rd,k,a)<0.)return a;
  for(int j=0;j<9;j++){vec2 q=o+v*a,r=(floor(q+bi)+st-q)*iv;float b=min(te,a+max(min(r.x,r.y),.2+a*.0012));
   if(G(ro,rd,k,b)<0.){for(int m=0;m<6;m++){float h=.5*(a+b);if(G(ro,rd,k,h)<0.)b=h;else a=h;}return b;}
   a=b;if(a>=te)break;}
  t=te;l=1;}
 return -1.;}
'''+s[j:]
R("uniform sampler2D uH,uA,uS,uE,uD,uW;","uniform sampler2D uH,uA,uS,uE,uD,uW,uM;")
R("march(ro,rd,far,210)","march(ro,rd,far,170)")
i=s.index("vec2 sk=abs(gx)>abs(gz)"); j=s.index("float w=U[${P.WE}],wk=1.-.3*w;float mv=")
s=s[:i]+'''vec2 ag=abs(vec2(gx,gz));float g2=dot(ag,ag)/2304.,cl=clamp((g2-.55)*.62,0.,1.),sd=clamp((ag.x-ag.y)/(ag.x+ag.y+1e-3)*1.5+.5,0.,1.);
 vec2 q=tu,qx=vec2(tu.y,p.y*.0374),qz=vec2(tu.x+36.,p.y*.0374);bool rk=cl>.5;int ch=mt<58.&&!rk?2:mt<165.||rk?0:1,c2=mt<58.&&!rk?2:0;
 float px=d/U[${P.FOC}];
 // relief in the plane of the surface: from above on flat land, from the side on walls, blended in between
 #define DL(w,m,c) (textureLod(uD,w*m/512.,log2(max(1.,px*m*512./(512.*TX))))[c]*255.-128.)
 #define DT(m,c) (cl<=0.?DL(q,m,c):mix(cl<1.?DL(q,m,c):0.,mix(DL(qz,m,c),DL(qx,m,c),sd),cl))
 float wob=0.;
 if(cl>0.&&d<16000.){wob=DT(1.25,0);float f=cl*min(1.,(16000.-d)*2e-4),bed=DL(vec2((tu.x+tu.y)*.0625,p.y*.0187+wob*.001),5.,1),gr=(sqrt(al.g)-max(sqrt(al.r),sqrt(al.b)))*255.;
  dl+=f*bed*.0022;float fis=d<6000.?1.-min(abs(sd>.5?DL(vec2(tu.y,p.y*.0047),5.,0):DL(vec2(tu.x,p.y*.0047),5.,0))*.075,1.):0.;dl*=1.-f*(fis*fis*.5*min(1.,(6000.-d)*5e-4)+(1.-min(abs(bed+6.)*.06,1.))*.24);
  if(gr>3.){float ms=clamp(.08+wob*.03+bed*.022,0.,1.),a1=sqrt(al.g);vec3 r=vec3(a1*1.13+.055,a1*1.04+.035,a1*.94+.016);al=mix(al,r*r,(1.-ms)*f*min(1.,gr*.05));}}
 dl+=DT(5.,c2)*max(0.,1.-d*1.1e-4)*(.0117+.004*cl)+DT(20.,ch)*max(0.,1.-d*2.6e-4)*(.0121+.0085*cl)+DT(1.25,c2)*smoothstep(3000.,7000.,d)*max(0.,1.-d*4e-5)*.0102+DT(74.,ch)*max(0.,1.-d*(rk?8e-4:1.6e-3))*.0099;
 if(dl<.5)dl=.5/(1.+(.5-dl)*1.8);'''+s[j:]
R("      if (m.k === \"world\") {","      if (m.k === \"world\") {\n        // quadtree of highest points for the terrain march\n        this.tex.uM ??= gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex.uM); const rg = rangeGrid(m.height); let hi = new Float32Array(512 * 512); for (let i = 0; i < hi.length; i++) hi[i] = rg[i * 2] * H_SCALE - H_OFF + 0.05;\n        for (let l = 0, n = 512; l < 6; l++, n >>= 1) { gl.texImage2D(gl.TEXTURE_2D, l, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, hi); const h = n >> 1, o = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const k = y * 2 * n + x * 2; o[y * h + x] = Math.max(hi[k], hi[k + 1], hi[k + n], hi[k + n + 1]); } hi = o; }\n        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);")
R('uH: "uH", uA','uH: "uH", uM: "uM", uA'); R("LN, mipsU16 }","LN, mipsU16, rangeGrid }")
open(f,'w').write(s)
