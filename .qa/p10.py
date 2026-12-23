import re
def E(f,rs):
    s=open(f).read()
    for a,b in rs:
        assert a in s,(f,a[:90]); s=s.replace(a,b)
    open(f,'w').write(s)
S='/home/user/sandbox/src/'
E(S+'components/Game.tsx',[
("function Touch({ eng }: { eng: Engine }) {","function Touch({ eng, cock }: { eng: Engine; cock: boolean }) {"),
('<div className="touch">','<div className={cock ? "touch cock" : "touch"}>'),
("<Touch eng={eng} />","<Touch eng={eng} cock={ui.view === 2} />"),
('          <div className="top">','          {!ui.paused && <div className="top">'),
('onClick={() => eng.pause()}>Pause</button>\n          </div>','onClick={() => eng.pause()}>Pause</button>\n          </div>}'),
])
s=open(S+'index.css').read()
def R(a,b):
    global s
    assert a in s,a; s=s.replace(a,b)
R("@media (pointer: coarse) and (min-width: 721px) { .badge","@media (pointer: coarse) and (min-width: 541px) { .badge")
R("@media (max-width: 720px) {\n","@media (max-width: 720px) and (min-height: 501px), (max-width: 540px) {\n")
R("@media (pointer: coarse) and (max-width: 720px) { .strip { top: 54px; bottom: auto; }","@media (pointer: coarse) and (max-width: 720px) and (min-height: 501px), (pointer: coarse) and (max-width: 540px) { .strip { top: 54px; bottom: auto; }")
R("@media (max-height: 500px) and (min-width: 721px) {","@media (max-height: 500px) and (min-width: 541px) {")
R("/* ── sizes ─","/* in the cockpit they stand above the instruments, not on them */\n.touch.cock { bottom: calc(36% + 8px); grid-template-columns: 64px 64px; gap: 8px; } .p-root .touch.cock button { height: 46px; font-size: 10.5px; }\n\n/* ── sizes ─")
open(S+'index.css','w').write(s)
E(S+'game/hud.ts',[
("view: number; time: number;\n  /** Steering","view: number; time: number; /** Device pixels at each side that belong to touch buttons. */ side: number;\n  /** Steering"),
("dx = Math.min(VW * 0.36, 300 * u), v","dx = Math.min(VW * 0.36, 300 * u, VW / 2 - h.side), v"),
])
E(S+'game/engine.ts',[
("this.hud.draw({ c, sim,","const sideways = this.ui.touch && innerHeight <= 500, upright = innerWidth <= 720 && !sideways;\n      this.hud.draw({ side: sideways ? (this.camPick === VIEW.COCKPIT ? 192 : 206) * dpr : 0, c, sim,"),
("this.ui.touch || innerWidth <= 720 ? (innerWidth <= 720 ? 104 : 42) * dpr : 0","this.ui.touch || upright ? (upright ? 104 : 42) * dpr : 0"),
])
f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
i=s.index("/** Clouds as the sea sees them"); k=s.rindex("}\n",0,i)
s=s[:k]+"""  // the depth that steers the parallax correction has to be smooth: where it jumped from a near cloud to a far one the picture would tear
  float *S = (float*)T; const float w = 0.3f;
#define SOFT(o) { const float z = Z[o]; m += (absf(z) - m) * w; Z[o] = z < 0 ? -m : m; }
  for (int j = a; j < b; j++) { float* q = Z + j * NR; float m = absf(q[lo]); for (int o = j * NR + lo; o < j * NR + hi; o++) SOFT(o) for (int o = j * NR + hi - 1; o >= j * NR + lo; o--) SOFT(o) }
  for (int r = lo; r < hi; r++) S[r] = absf(Z[a * NR + r]);
  for (int j = a; j < b; j++) for (int r = lo; r < hi; r++) { float m = S[r]; const int o = j * NR + r; SOFT(o) S[r] = m; }
  for (int j = b - 1; j >= a; j--) for (int r = lo; r < hi; r++) { float m = S[r]; const int o = j * NR + r; SOFT(o) S[r] = m; }
}
"""+s[i:]
open(f,'w').write(s)
