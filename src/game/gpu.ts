// Raw WebGL2 world renderer, used only when a hardware GPU is present. It reads
// the same baked maps and the same parameter block as the software core, so both
// paths show the same world. Passes: terrain and sea (HDR), half-res volumetric
// cloud, composite with sun, moon and stars, then bloom, shafts, ACES and FXAA.
import { SA, SE } from "./atmosphere";
import { CF, CH, cloudProfile, CN, halfVolume, LN, mipsU16, rangeGrid } from "./bake";
import { H_OFF, H_SCALE, N } from "./config";
import { P, type SkyPack } from "./env";

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
uniform float U[${P.SIZE}];
#define V3(i) vec3(U[i],U[i+1],U[i+2])
#define CAM V3(0)
#define LD V3(${P.LD})
#define LC V3(${P.LC})
#define AM V3(${P.AM})
#define EX U[${P.EX}]
#define TM U[${P.TM}]
const float PI=3.14159265,TX=24.,CURV=1./12742000.,CTILE=24576.;
uniform sampler2D uSky,uT,uN;uniform sampler3D uV,uV1,uL;
vec3 ray(vec2 f){vec2 q=f-.5*vec2(U[${P.W}],U[${P.H}]);return normalize(V3(${P.F})*U[${P.FOC}]+V3(${P.R})*q.x+V3(${P.U})*q.y);}
vec3 sky(vec3 d){float a=abs(atan(d.x,-d.z)-U[${P.SZ}]);a=mod(a,2.*PI);a=a>PI?2.*PI-a:a;float e=asin(clamp(d.y,-1.,1.))/(PI*.5),s=e<0.?-sqrt(-e):sqrt(e);
 vec3 c=texture(uSky,(vec2(sqrt(a/PI)*${SA - 1}.,(s*.5+.5)*${SE - 1}.)+.5)/vec2(${SA}.,${SE}.)).rgb*EX*V3(${P.FG});return max(vec3(0.),mix(vec3(dot(c,vec3(.24,.64,.12))),c,U[${P.SAT}]));}
vec3 fogc(vec3 d){vec3 c=sky(normalize(vec3(d.x,0.012*length(d.xz)+1e-5,d.z)));float l=dot(c,vec3(1./3.));return mix(c,l*vec3(1.,1.01,1.03),.4*min(1.,U[${P.MI}]*2500.));}
float mx(float h,float y0,float y1){return abs(y0-y1)<2.?exp(-y0/h):h*(exp(-y1/h)-exp(-y0/h))/(y0-y1);}
vec3 trans(float y1,float d){float y0=U[1];return exp(-d*(V3(${P.FR})*mx(8000.,y0,y1)+U[${P.FM}]*mx(1500.,y0,y1)+U[${P.MI}]*mx(U[${P.MH}],y0,y1)));}
float dens(vec3 q,bool far){float y=(q.y-U[${P.CB}])/(U[${P.CT}]-U[${P.CB}]);if(y<=0.||y>=1.)return 0.;vec2 w=q.xz+vec2(U[${P.WX}],U[${P.WZ}]);vec3 c=vec3(y,w/CTILE);
 float v=far?textureLod(uV1,c,0.).r:textureLod(uV,c,0.).r;if(!far)v+=(textureLod(uN,(w+q.y*vec2(.9,.6))*.00037,0.).r-.5)*.05+(textureLod(uN,(w-q.y*vec2(.5,.8))*.0011,0.).r-.5)*.028;
 return max(0.,(v-texture(uT,vec2(y,.5)).r)*7.5);}
float lit(vec3 q){float y=(q.y-U[${P.CB}])/(U[${P.CT}]-U[${P.CB}]);return textureLod(uL,vec3(y,(q.xz+vec2(U[${P.WX}],U[${P.WZ}]))/CTILE),0.).r;}
float shade(vec3 p){float hc=p.y<U[${P.CB}]?(U[${P.CB}]-p.y)/max(.11,LD.y):0.;return 1.-min(1.,.48+U[${P.CV}]*.52)*(1.-lit(p+LD*hc));}
`;

const LAND = `${HEAD}
uniform sampler2D uH,uA,uS,uE,uD,uW,uM;uniform float uHm;out vec4 o;
float H(vec2 p,float l){return textureLod(uH,(p/TX+.5)/${N}.,l).r;}
float lodAt(float t){return clamp(log2(max(1.,t/U[${P.FOC}]*2.2/TX*2.))+0.,0.,6.);}
float G(vec3 ro,vec3 rd,float k,float t){vec3 p=ro+rd*t;float d=t*k;return p.y+d*d*CURV-max(0.,H(p.xz,lodAt(t)));}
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
vec3 glow(vec3 p){vec3 c=vec3(0.);int n=int(U[${P.NL}]);for(int i=0;i<n;i++){int k=${P.LI}+i*7;vec3 d=p-V3(k);float e=1./(1.+dot(d,d)*U[k+6]);c+=V3(k+3)*e*e;}return c;}
vec3 bed(vec2 q,float l,out float mt){vec4 a=textureLod(uA,(q/TX+.5)/${N}.,l);mt=a.a*255.;return a.rgb*a.rgb;}
vec3 landc(vec3 p,float d,vec3 rd){
 vec2 tu=p.xz/TX;float l=clamp(log2(max(1.,d/U[${P.FOC}]*1.6/TX/max(.25,abs(rd.y)*1.6))),0.,6.),mt;vec3 al=bed(p.xz,l,mt);float s=textureLod(uS,(tu+.5)/${N}.,l).r*1.7,dl=1.;
 float e=24.,gx=H(p.xz+vec2(e,0.),l)-H(p.xz-vec2(e,0.),l),gz=H(p.xz+vec2(0.,e),l)-H(p.xz-vec2(0.,e),l);vec2 ag=abs(vec2(gx,gz));float g2=dot(ag,ag)/2304.,cl=clamp((g2-.55)*.62,0.,1.),sd=clamp((ag.x-ag.y)/(ag.x+ag.y+1e-3)*1.5+.5,0.,1.);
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
 if(dl<.5)dl=.5/(1.+(.5-dl)*1.8);float w=U[${P.WE}],wk=1.-.3*w;float mv=DT(.625,c2)*max(0.,1.-d*1.1e-4)*.0078;vec3 L=LC*wk*shade(p),c=al*vec3(1.+mv*.15,1.+mv*.045,1.-mv*.13)*(L*s*dl+(AM*wk+glow(p)+L*vec3(1.12,.94,.72)*max(0.,1.-s)*.14)*(.18+.82*dl));
 if(U[${P.EM}]>0.){float m=textureLod(uE,(tu+.5)/${N}.,l).r,ni=U[${P.NI}];if(m>0.)c+=mt>80.?vec3(m,m*m*.42,m*m*m*.1)*(.5+ni)*3.2:m*(ni>.03?ni*2.8:0.)*vec3(1.,.62,.27);}
 return c;}
vec3 airsky(vec3 r){vec3 c=sky(r);float cv=U[${P.CV}];if(r.y>.004&&CAM.y<U[${P.CT}]){float t0=max(0.,(U[${P.CB}]-CAM.y)/r.y),t1=(U[${P.CT}]-CAM.y)/r.y,T=1.,S=0.;if(t0<30000.){float dt=min((t1-t0)/7.,900.);for(int i=0;i<7;i++){vec3 q=CAM+r*(t0+dt*(float(i)+.5));float d=min(1.,dens(q,true));if(d>0.){float a=T*(1.-exp(-d*U[${P.CD}]*dt*.7));S+=a*lit(q);T-=a;}}float f=1.-t0/30000.;vec3 cl=V3(${P.CC})*S*.85+AM*.62*(1.-T);c=mix(c,c*T+cl,f);}}return c;}
void main(){
 vec3 ro=CAM,rd=ray(gl_FragCoord.xy);float far=U[${P.FAR}],t=march(ro,rd,far,170);
 if(t<0.){o=vec4(sky(rd),60000.);return;}
 vec3 p=ro+rd*t;float d=t*length(rd.xz),h=H(p.xz,lodAt(t));vec3 c;
 if(h>=0.){
  c=landc(vec3(p.x,h,p.z),t,rd);float w=U[${P.WE}];
  if(w>.05){float x=1.+rd.y;c+=airsky(normalize(vec3(rd.x,abs(rd.y)+.02,rd.z)))*w*.36*(.05+pow(x,5.));}
 }else{
  float dp=-h,mt,wi=U[${P.WI}];vec3 al=bed(p.xz,clamp(log2(max(1.,t/U[${P.FOC}]/TX)),0.,6.),mt);float ice=mt>90.?min(1.,(mt-90.)/90.):0.,wa=(1.-ice*.96)*(.4+wi*.75)*.0014,a1=1./(1.+t*t*4e-6),a2=1./(1.+t*t*2.8e-8),px=t/U[${P.FOC}]/max(.12,-rd.y);
  vec2 n1=textureLod(uW,(p.xz*.62+TM*vec2(2.3,1.2))/256.,log2(max(1.,px*.62*.5))).rg*255.-128.,n2=textureLod(uW,(p.xz*.083+TM*vec2(-.62,.5))/256.,log2(max(1.,px*.083*.5))).rg*255.-128.,n3=textureLod(uW,(p.xz*2.7+TM*vec2(-3.,4.))/256.,log2(max(1.,px*2.7*.5))).rg*255.-128.;
  vec2 n=n1*wa*a1+n2*wa*.8*a2+n3*wa*.5/(1.+t*t*4e-5);float ci=max(.012,-(rd.y+dot(rd.xz,n))),F=(.02+.86*pow(1.-ci,5.))*(1.-ice*.55);
  vec3 T=exp(-vec3(.3,.052,.034)*dp),dv=V3(${P.DP});c=mix(mix(dv,al,T),al,ice);float foam=0.;
  if(dp<3.2&&ice<.5){float e=1.-dp/3.2;foam=e*e*(.55+.45*sin(dp*5.2-TM*1.3+(n.x+n.y)*40.));}float cap=(n.x+n.y)/wa*.0078-(1.32-wi*.62);if(cap>0.&&ice<.5)foam+=cap*1.6*wi;c=mix(c,vec3(.78,.8,.8),clamp(foam,0.,.85));
  float cs=shade(vec3(p.x,0.,p.z)),up=max(.05,LD.y);vec3 li=LC*cs;c*=(li*up+AM+glow(vec3(p.x,0.,p.z)))*(1.-F);
  vec3 hv=LD-rd;vec2 ex=hv.xz/hv.y-n;float s2=.0042+.02*wi*(1.25-a2*.5-a1*.5)+ice*.004,q=dot(ex,ex)/s2;if(q<8.){float hq=dot(hv,hv),hn=hv.y*hv.y/hq,v=1.-dot(LD,hv)/sqrt(hq);c+=li*min(26.,(.022+.98*pow(v,5.))*exp(-q)/(s2*4.*max(.09,-rd.y)*hn*hn));}
  // mirror ray against the real terrain, then cloud and sky
  vec3 r=normalize(vec3(rd.x+2.*ci*n.x,rd.y+2.*ci,rd.z+2.*ci*n.y));r.y=max(r.y,.004);
  if(F>.012){float rt=march(vec3(p.x,.6,p.z),r,min(far,14000.),42);vec3 rc;if(rt>0.){vec3 q2=vec3(p.x,0.,p.z)+r*rt;float m2;vec3 a=bed(q2.xz,2.,m2);float s=textureLod(uS,(q2.xz/TX+.5)/${N}.,2.).r*1.7;rc=a*(LC*s*cs+AM*.85);rc=mix(fogc(r),rc,trans(q2.y,rt));}else rc=airsky(r);c+=rc*F;}
 }
 vec3 T=trans(max(0.,h),t);c=c*T+fogc(rd)*(1.-T);float f=clamp((d-far*.72)/(far*.27),0.,1.);c=mix(c,sky(rd),f*f*(3.-2.*f));o=vec4(c,min(d,59000.));}`;

const CLOUD = `${HEAD}
uniform sampler2D uC;uniform float uK;layout(location=0) out vec4 o;layout(location=1) out vec4 od;
void main(){
 vec3 ro=CAM,rd=ray(gl_FragCoord.xy*uK);float cb=U[${P.CB}],ct=U[${P.CT}],T=1.,S=0.,A=0.,Ds=0.,Dw=0.,t0=0.,t1=0.;
 if(abs(rd.y)>1e-5){float a=(cb-ro.y)/rd.y,b=(ct-ro.y)/rd.y;t0=max(0.,min(a,b));t1=min(38000.,max(a,b));}else if(ro.y>cb&&ro.y<ct)t1=38000.;
 float iy=1./(ct-cb),lim=.9/max(1e-4,abs(rd.y)*iy*${CH}.),t=t0+4.;bool fine=false;int miss=0;
 if(t1>t0)for(int i=0;i<150;i++){if(t>=t1)break;float dt=min(max(42.,t*.03),lim);if(fine)dt*=.42;vec3 q=ro+rd*t;bool far=t>9000.;float d=dens(q,far);
  if(d>0.){if(!fine){fine=true;miss=0;t=max(t0,t-dt*.55);continue;}miss=0;float tk=d>1.?1.18/(1.+(d-1.)*.4):1.18;d=min(d,1.);if(t>25000.)d*=(38000.-t)/13000.;float x=d*U[${P.CD}]*dt,e=1./(1.+x+.48*x*x+.235*x*x*x),w=T*(1.-e),s=lit(q);float d2=t<14000.?min(1.,dens(q+LD*95.,far))*U[${P.CD}]*120.:.7;vec2 am=texture(uT,vec2((q.y-cb)*iy,.5)).rg;
   A+=w*am.g*(.7+.46*s)*tk;S+=w*s*1.2/(1.+d2+.3*d2*d2);Ds+=w*t;Dw+=w;T*=e;if(T<.02){T=0.;break;}}
  else if(fine&&++miss>3)fine=false;t+=dt;}
 float D=Dw>.002?Ds/Dw:59000.,mu=dot(rd,LD),g1=1.5376-1.48*mu,hf=.4524/(g1*sqrt(g1)),g2=1.09+.6*mu,hb=.91/(g2*sqrt(g2)),op=1.-T;
 vec3 c=V3(${P.CC})*S*(.62+.055*hf+.18*hb)+AM*A*.92+V3(${P.AG})*.5*op;
 if(U[${P.FL}]>.01){vec3 f=ro+rd*D-V3(${P.FP});c+=U[${P.FL}]*7.*op/(1.+dot(f,f)/3.61e6)*vec3(.75,.82,1.);}
 float tm=exp(-D*U[${P.FM}]*.32*exp(-ro.y/6000.));vec3 tr=exp(-D*V3(${P.FR})*.72)*tm;vec3 hz=sky(normalize(vec3(rd.x,.02*length(rd.xz)+1e-5,rd.z)));c=c*tr+hz*(1.-tr)*op;
 float ci=U[${P.CI}],al=0.;if(ci>.02&&rd.y>.015&&ro.y<9300.){float q=(9600.-ro.y)/rd.y;if(q<160000.){vec2 x=(ro.xz+rd.xz*q+vec2(U[${P.WX}]*2.,0.))/150./256.;al=texture(uC,x).r*.867*ci*min(1.,(160000.-q)/80000.)*min(1.,rd.y*9.);}}
 o=vec4(c,T);od=vec4(D*.1,al,al*(.5+.05*hf),1.);}`;

const COMP = `${HEAD}
uniform sampler2D uScene,uCl,uCd;out vec4 o;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec3 stars(vec3 d){float a=-U[${P.SA}],L=.66323;vec3 e1=vec3(1.,0.,0.),e3=vec3(0.,sin(L),-cos(L)),e2=vec3(0.,-cos(L),-sin(L)),u=e1*cos(a)+e2*sin(a),v=e2*cos(a)-e1*sin(a);vec3 q=vec3(dot(d,u),dot(d,v),dot(d,e3)),c=vec3(0.);
 vec3 g=q*92.,b=floor(g);for(int i=0;i<8;i++){vec3 k=b+vec3(i&1,(i>>1)&1,(i>>2)&1)-0.;float r=h1(k);if(r>.93){vec3 s=normalize(k+.5+(vec3(h1(k+7.),h1(k+13.),h1(k+29.))-.5)*.7);float x=1.-dot(s,q),m=pow((r-.93)/.07,7.)*2.4+.09;c+=m*exp(-x*2.6e6/(1.+m))*mix(vec3(1.,.86,.7),vec3(.78,.88,1.1),h1(k+3.))*(1.+.2*(1.-d.y)*sin(TM*7.+r*900.));}}
 float gy=q.y*cos(1.05)+q.z*sin(1.05),bb=-q.y*sin(1.05)+q.z*cos(1.05),l=atan(gy,q.x)*40.74;float m=exp(-bb*bb/.04)*(.62+(texture(uN,vec2(l,bb*190.)/256.).r-.5)*.92)-exp(-bb*bb/.003)*max(0.,texture(uN,vec2(l*2.,bb*420.)/256.).r-.38)*1.07;
 return (c*.34+max(0.,m)*.0036*EX*vec3(.9,.95,1.12))*min(1.,d.y*5.);}
float wz(vec2 p){return texture(uN,(p+.5)/256.).r*255.-128.;}
// folded curtains in six slices, green at the hem, violet at the top; same field as the software core
vec3 aurora(vec3 d){float t=U[${P.AUT}],ih=1./(d.y+.12);vec3 A=vec3(0.);for(int k=0;k<6;k++){float n=float(k),h=1.+n*.17,x=d.x*ih*h*21.+1024.+t*.32,z=d.z*ih*h*21.+1024.,w=wz(vec2(x*.42+t*.15,z*.42))*.06,g=abs(wz(vec2(x+w*1.7,z*.34+w)))*.0078,b=max(0.,1.-g*6.2),r=.55+.0045*wz(vec2(x*5.1+w*3.,z*.22+t*.2)),f=n*.2;A+=vec3(.05+.5*f*f,.85*(1.-f)+.04,.34+.42*f)*b*b*max(0.,r)*(1.-.72*f);}return A*U[${P.AU}]*min(1.,d.y*5.)*(1.-.55*d.y);}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec2 uv=gl_FragCoord.xy/vec2(U[${P.W}],U[${P.H}]);vec4 s=texelFetch(uScene,q,0),c=texture(uCl,uv),e=texture(uCd,uv);vec3 rd=ray(gl_FragCoord.xy),r=s.rgb;float D=e.r*10.;bool isSky=s.a>59500.;
 if(isSky){vec3 sd=V3(${P.DV});float a=sqrt(max(0.,2.-2.*dot(rd,sd))),moon=U[${P.MN}],rad=moon>0.?.0095:.0068,k=clamp((rad-a)*U[${P.FOC}]+.5,0.,1.),fo=max(0.,1.-a/(moon>0.?.045:.085));
  if(U[${P.NI}]>.03&&rd.y>.01)r+=stars(rd)*U[${P.NI}]*(1.-k);
   if(U[${P.AU}]>.01&&rd.y>.02)r+=aurora(rd);
  r=r*(1.-e.g)+V3(${P.CC})*e.b+AM*e.g*.3;
  if(moon>0.){float t=1.;if(k>0.){vec3 x=normalize(cross(sd,vec3(0.,1.,0.)));vec2 m=vec2(dot(rd,x),dot(rd,cross(x,sd)))/rad;t-=.3*exp(-dot(m-vec2(-.35,.35),m-vec2(-.35,.35))/.176)+.26*exp(-dot(m-vec2(.25,.42),m-vec2(.25,.42))/.09)+.24*exp(-dot(m+vec2(.55,.1),m+vec2(.55,.1))/.13)+.2*exp(-dot(m-vec2(.45,.02),m-vec2(.45,.02))/.07);}r+=V3(${P.DC})*(k*t*.5+.022*fo*fo*fo+.05*exp(-max(0.,a-rad)*260.));}
  else r+=V3(${P.DC})*(k+.05*exp(-max(0.,a-rad)*210.)+.0042*fo*fo*fo);
 }
 float w=isSky?1.:clamp((s.a-D)/(D*.12)+.5,0.,1.);r=r*(1.-(1.-c.a)*w)+c.rgb*w;o=vec4(max(r,0.),1.);}`;

const POST = `${HEAD}
uniform sampler2D uHdr,uScene,uCl;out vec4 o;
vec3 b(vec2 uv,float l){vec2 e=exp2(l)*.5/vec2(U[${P.W}],U[${P.H}]);return(textureLod(uHdr,uv+e*vec2(-1.,-1.),l).rgb+textureLod(uHdr,uv+e*vec2(1.,-1.),l).rgb+textureLod(uHdr,uv+e*vec2(-1.,1.),l).rgb+textureLod(uHdr,uv+e*vec2(1.,1.),l).rgb)*.25;}
void main(){vec2 R=vec2(U[${P.W}],U[${P.H}]),uv=gl_FragCoord.xy/R;vec3 c=texture(uHdr,uv).rgb;
 vec3 bl=max(vec3(0.),min(b(uv,2.),6.)-1.1)*.10+max(vec3(0.),min(b(uv,3.),6.)-1.05)*.10+max(vec3(0.),min(b(uv,4.),6.)-1.)*.09+max(vec3(0.),min(b(uv,5.),6.)-1.)*.08;c+=bl;
 vec3 sd=V3(${P.DV});float w=dot(sd,V3(${P.F}));vec3 dc=V3(${P.DC});float m=max(dc.r,max(dc.g,dc.b));
 if(w>.18&&m>.02){vec2 s=vec2(dot(sd,V3(${P.R})),dot(sd,V3(${P.U})))/w*U[${P.FOC}]/R+.5,d=s-uv;d.x*=1.;float ln=length(d*vec2(1.,R.y/R.x)),a=0.;if(ln<1.2){for(int i=0;i<18;i++){float t=(float(i)+.5)/18.;vec2 q=clamp(uv+d*t,vec2(.001),vec2(.999));float k=ln*(1.-t)/.17;if(texture(uScene,q).a>59000.)a+=texture(uCl,q).a/(1.+k*k);}float h=max(0.,1.-ln/.95);c+=a/18.*h*h*min(1.,(w-.18)*4.)*min(1.,m)*(U[${P.MN}]>0.?.02:.16)*(1.-.75*U[${P.OC}])*dc/m;}}
 c*=.92;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c,dot(c,vec3(.299,.587,.114)));}`;

const FXAA = `#version 300 es
precision highp float;uniform sampler2D uI;uniform vec2 uR;out vec4 o;
void main(){vec2 p=1./uR,uv=gl_FragCoord.xy*p;vec4 m=texture(uI,uv);float a=textureOffset(uI,uv,ivec2(-1,-1)).a,b=textureOffset(uI,uv,ivec2(1,-1)).a,c=textureOffset(uI,uv,ivec2(-1,1)).a,d=textureOffset(uI,uv,ivec2(1,1)).a,lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
 if(hi-lo<max(.04,hi*.11)){vec3 n=(textureOffset(uI,uv,ivec2(1,0)).rgb+textureOffset(uI,uv,ivec2(-1,0)).rgb+textureOffset(uI,uv,ivec2(0,1)).rgb+textureOffset(uI,uv,ivec2(0,-1)).rgb)*.25;o=vec4(clamp(m.rgb+(m.rgb-n)*.22,0.,1.),1.);return;}
 vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078),k=1./(min(abs(g.x),abs(g.y))+r);g=clamp(g*k,-8.,8.)*p;vec3 x=.5*(texture(uI,uv+g*(1./3.-.5)).rgb+texture(uI,uv+g*(2./3.-.5)).rgb),y=x*.5+.25*(texture(uI,uv-g*.5).rgb+texture(uI,uv+g*.5).rgb);float l=dot(y,vec3(.299,.587,.114));o=vec4(l<lo||l>hi?x:y,1.);}`;

type Prog = { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> };

export class GpuWorld {
  ready: Promise<void>;
  private ok: () => void = () => {};
  private have = new Set<string>();
  private tex: Record<string, WebGLTexture> = {};
  private prog: Record<string, Prog> = {};
  private fbo: Record<string, WebGLFramebuffer> = {};
  private w = 0; private h = 0; private hm = 3000;
  private u = new Float32Array(P.SIZE);
  private thr = new Float32Array(CH); private amb = new Float32Array(CH); private tp = new Float32Array(CH * 4);

  /** Null when there is no hardware WebGL2: the software core takes over. */
  static create(cv: HTMLCanvasElement, force: boolean): GpuWorld | null {
    try {
      const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !force });
      if (!gl || !gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("OES_texture_float_linear")) return null;
      const dbg = gl.getExtension("WEBGL_debug_renderer_info"), name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
      if (!force && /swiftshader|llvmpipe|software|basic render/i.test(name)) return null;
      if (gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) < CF || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 14) return null;
      return new GpuWorld(gl);
    } catch { return null; }
  }

  private constructor(private gl: WebGL2RenderingContext) {
    this.ready = new Promise((r) => (this.ok = r));
    for (const [k, fs] of Object.entries({ land: LAND, cloud: CLOUD, comp: COMP, post: POST, fxaa: FXAA })) this.prog[k] = this.link(fs);
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  private link(fs: string): Prog {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? "shader"); gl.attachShader(p, x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return { p, u: new Map() };
  }

  private t2(k: string, w: number, h: number, inf: number, f: number, t: number, d: ArrayBufferView | null, mip: boolean, wrap = true): void {
    const gl = this.gl; this.tex[k] ??= gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.texImage2D(gl.TEXTURE_2D, 0, inf, w, h, 0, f, t, d);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const m = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, m);
  }
  /** Volumes are stored layer-first, so s is altitude and t, r are x and z. */
  private t3(k: string, n: number, d: Uint8Array): void {
    const gl = this.gl; this.tex[k] ??= gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, this.tex[k]); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, CH, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
  }

  listen(port: MessagePort): void {
    port.onmessage = (e) => {
      const m = e.data as { k: string; height: Uint16Array; albedo: Int32Array; emis: Uint8Array; cloud: Uint8Array; waves: Int32Array; cir: Uint8Array; wisp: Int8Array; map: Uint8Array; det: Uint8Array[]; L: Uint8Array }, gl = this.gl;
      if (m.k === "world") {
        // quadtree of highest points for the terrain march
        this.tex.uM ??= gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex.uM); const rg = rangeGrid(m.height); let hi = new Float32Array(512 * 512); for (let i = 0; i < hi.length; i++) hi[i] = rg[i * 2] * H_SCALE - H_OFF + 0.05;
        for (let l = 0, n = 512; l < 6; l++, n >>= 1) { gl.texImage2D(gl.TEXTURE_2D, l, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, hi); const h = n >> 1, o = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const k = y * 2 * n + x * 2; o[y * h + x] = Math.max(hi[k], hi[k + 1], hi[k + n], hi[k + n + 1]); } hi = o; }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        this.tex.uH ??= gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex.uH);
        const mips = mipsU16(m.height); let top = 0;
        mips.forEach((a, l) => { const f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { f[i] = a[i] * H_SCALE - H_OFF; if (l === 0 && f[i] > top) top = f[i]; } gl.texImage2D(gl.TEXTURE_2D, l, gl.R32F, N >> l, N >> l, 0, gl.RED, gl.FLOAT, f); });
        this.hm = top + 4;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, mips.length - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        this.t2("uA", N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.albedo.buffer, m.albedo.byteOffset, m.albedo.byteLength), true); this.t2("uE", N, N, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m.emis, true);
        const wv = new Uint8Array(65536 * 2), ws = new Uint8Array(65536); for (let i = 0; i < 65536; i++) { wv[i * 2] = (m.waves[i] >>> 16) & 255; wv[i * 2 + 1] = m.waves[i] & 255; ws[i] = m.wisp[i] + 128; }
        this.t2("uW", 256, 256, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, wv, true); this.t2("uN", 256, 256, gl.R8, gl.RED, gl.UNSIGNED_BYTE, ws, true); this.t2("uC", 256, 256, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m.cir, true);
        this.t3("uV", CF, m.cloud); this.t3("uV1", CN, halfVolume(m.cloud, CF));
      } else if (m.k === "sun") {
        this.t2("uS", N, N, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m.map, true);
        const d = new Uint8Array(512 * 512 * 4); for (let i = 0; i < 512 * 512; i++) { d[i * 4] = m.det[0][i]; d[i * 4 + 1] = m.det[1][i]; d[i * 4 + 2] = m.det[2][i]; }
        this.t2("uD", 512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, true);
      } else this.t3("uL", LN, m.L);
      this.have.add(m.k); if (this.have.size === 3) this.ok();
    };
  }
  sky(s: SkyPack): void { const d = new Float32Array(SA * SE * 4); for (let i = 0; i < SA * SE; i++) { d[i * 4] = s.lut[i * 3]; d[i * 4 + 1] = s.lut[i * 3 + 1]; d[i * 4 + 2] = s.lut[i * 3 + 2]; } this.t2("uSky", SA, SE, this.gl.RGBA16F, this.gl.RGBA, this.gl.FLOAT, d, false, false); }

  private target(k: string, w: number, h: number, inf: number, f: number, t: number, second: boolean): void {
    const gl = this.gl; this.t2(k, w, h, inf, f, t, null, false, false); this.fbo[k] ??= gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[k]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex[k], 0);
    if (second) { this.t2(`${k}2`, w, h, inf, f, t, null, false, false); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.tex[`${k}2`], 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
  }
  private pass(k: string, to: string | null, w: number, h: number, inputs: Record<string, string>, set?: (g: WebGL2RenderingContext, at: (n: string) => WebGLUniformLocation | null) => void): void {
    const gl = this.gl, q = this.prog[k], at = (n: string) => { let l = q.u.get(n); if (l === undefined) { l = gl.getUniformLocation(q.p, n); q.u.set(n, l); } return l; };
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? this.fbo[to] : null); gl.viewport(0, 0, w, h); gl.useProgram(q.p);
    if (k !== "fxaa") gl.uniform1fv(at("U"), this.u);
    let i = 0;
    for (const [n, t] of Object.entries(inputs)) { const l = at(n); if (!l) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(n === "uV" || n === "uV1" || n === "uL" ? gl.TEXTURE_3D : gl.TEXTURE_2D, this.tex[t]); gl.uniform1i(l, i++); }
    set?.(gl, at); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** `k`: share of the display's resolution to shade at; the page stretches the result. */
  draw(p: Float64Array, VW: number, vh: number, time: number, k = 1): void {
    const gl = this.gl, W = Math.max(64, Math.round(p[P.W] * k)), H = Math.max(64, Math.round(p[P.H] * k)), cw = Math.ceil(W / 2), ch = Math.ceil(H / 2), cv = gl.canvas as HTMLCanvasElement; if (!this.tex.uSky || this.have.size < 3 || gl.isContextLost()) return;
    if (this.w !== W || this.h !== H) {
      this.w = W; this.h = H; cv.width = W; cv.height = H;
      this.target("scene", W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, false); this.target("cl", cw, ch, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true); this.target("hdr", W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, false); this.target("ldr", W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, false);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.scene); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.hdr); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    this.u.set(p); this.u[P.W] = W; this.u[P.H] = H; this.u[P.FOC] = (p[P.FOC] * W) / p[P.W];
    cloudProfile(p[P.CV], p[P.ST], this.thr, this.amb); for (let i = 0; i < CH; i++) { this.tp[i * 4] = this.thr[i]; this.tp[i * 4 + 1] = this.amb[i]; }
    this.t2("uT", CH, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, this.tp, false, false);
    const base = { uSky: "uSky", uT: "uT", uN: "uN", uV: "uV", uV1: "uV1", uL: "uL" };
    this.pass("land", "scene", W, H, { ...base, uH: "uH", uM: "uM", uA: "uA", uS: "uS", uE: "uE", uD: "uD", uW: "uW" }, (g, at) => g.uniform1f(at("uHm"), this.hm));
    this.pass("cloud", "cl", cw, ch, { ...base, uC: "uC" }, (g, at) => g.uniform1f(at("uK"), W / cw));
    this.pass("comp", "hdr", W, H, { ...base, uScene: "scene", uCl: "cl", uCd: "cl2" });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.hdr); gl.generateMipmap(gl.TEXTURE_2D);
    this.pass("post", "ldr", W, H, { uSky: "uSky", uHdr: "hdr", uScene: "scene", uCl: "cl" });
    this.pass("fxaa", null, W, H, { uI: "ldr" }, (g, at) => g.uniform2f(at("uR"), W, H));
    void VW; void vh; void time;
  }
}
