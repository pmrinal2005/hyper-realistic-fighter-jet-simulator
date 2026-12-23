import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { Engine, Settings, Ui } from "@/game/engine";
import { BIOME } from "@/game/biomes";
import { JETS, tail2, TRIMS } from "@/game/hangar";
import { Menu } from "./Menu";
import { Biomes, Bots, Clock, Field, Icon, SAFETY, Seg, SKILLS, Weather } from "./ui";

const HINTS: [string, string][] = [["Mouse", "steer"], ["Click", "roll"], ["Hold / Shift", "burner"], ["Right-click / F", "missile"], ["C / Middle", "gun"], ["X", "flares"], ["B", "airbrake"], ["Space", "view"], ["M", "map"], ["Tab", "roster"], ["Esc", "pause"]];

function Pause({ ui, eng }: { ui: Ui; eng: Engine }) {
  const s = ui.set, guest = ui.room !== "" && !ui.crew.some((c) => c.me && c.host);
  useEffect(() => eng.survey(), [eng]);
  return (
    <section className="pause" role="dialog" aria-modal="true" aria-label="Paused" data-frost="0">
      <div className="pause-in">
        <header><h2>Paused</h2><span>{BIOME[ui.here].name}</span>{ui.room ? <button type="button" onClick={() => void eng.copyLink()}><Icon n="copy" s={15} />Room {ui.room}</button> : null}</header>
        {ui.room ? <p className="note">Safe orbit is flying your jet. Others keep flying, and protection starts after 3 seconds out of combat.</p> : null}
        <div className="pause-l"><Biomes value={s.region} here={ui.here} random={false} onPick={(region) => eng.set({ region })} /></div>
        <div className="pause-r">
          <Weather value={s.weather} disabled={guest} onChange={(v) => eng.set({ weather: v })} />
          <Clock value={s.time} disabled={guest} onChange={(v) => eng.set({ time: v })} />
          <Field label="AI squadron"><div className="two"><Bots value={s.bots} disabled={guest} onChange={(v) => eng.set({ bots: v })} /><Seg label="Bot skill" value={s.skill} options={SKILLS} disabled={guest} onChange={(v) => eng.set({ skill: Number(v) })} /></div></Field>
          <div className="two uneven"><Field label="Wingman"><Seg label="Wingman" value={s.wing ? 1 : 0} options={[{ v: 0, t: "Off" }, { v: 1, t: "On" }]} disabled={ui.room !== ""} onChange={(v) => eng.set({ wing: v === 1 })} /></Field><Field label="Flight safety"><Seg label="Flight safety" value={s.gcas ? 1 : 0} options={SAFETY} onChange={(v) => eng.set({ gcas: v === 1 })} /></Field></div>
          <div className="two"><Field label="Audio" note={`${Math.round(s.vol * 100)}%`}><div className="audio"><button type="button" className="icon" aria-pressed={ui.sound} aria-label={ui.sound ? "Mute" : "Turn sound on"} onClick={() => eng.toggleSound()}><Icon n={ui.sound ? "on" : "off"} /></button><input type="range" min={0} max={1} step={0.05} value={s.vol} aria-label="Volume" onChange={(e) => eng.set({ vol: Number(e.target.value) })} /></div></Field><Field label="Graphics" note={`${ui.gpu ? "GPU" : "CPU"} ${ui.res.replace(" x ", "\u00d7")}`}><Seg label="Graphics" value={s.gfx} options={[{ v: "auto", t: "Auto" }, { v: "ultra", t: "Ultra" }, { v: "performance", t: "Perf" }]} onChange={(v) => eng.set({ gfx: v as Settings["gfx"] })} /></Field></div>
        </div>
        <footer><button type="button" className="ghost" onClick={() => eng.title()}>Return to title</button><button type="button" className="launch" autoFocus onClick={() => eng.pause(false)}>Resume flight</button></footer>
      </div>
    </section>
  );
}

function Strip({ ui }: { ui: Ui }) {
  return (
    <div className="strip">
      <div className="count">
        <span>MSL {Array.from({ length: ui.rails }, (_, i) => <i key={i} className={(ui.msl >> i) & 1 ? "on" : ""} />)}</span><span>FLR <b>{ui.flares}</b></span>
        <span className={ui.jam ? "bad" : ""}>GUN <em className="heat"><u style={{ transform: `scaleX(${ui.heat})` }} /></em> <b>{ui.jam ? "HOT" : ui.ammo}</b></span>
        <span className={ui.hull < 35 ? "bad" : ""}>HULL <em><u style={{ transform: `scaleX(${ui.hull / 100})` }} /></em> <b>{ui.hull}</b></span><span><b>{ui.kt}</b> KT</span><span>M <b>{ui.mach.toFixed(2)}</b></span>
      </div>
      <div className="hints">{HINTS.map(([k, t]) => <span key={k}><kbd>{k}</kbd> {t}</span>)}</div>
    </div>
  );
}

function Touch({ eng, cock }: { eng: Engine; cock: boolean }) {
  const hold = (k: "boost" | "gun") => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); eng.hold(k, true); }, onPointerUp: () => eng.hold(k, false), onPointerCancel: () => eng.hold(k, false), onPointerLeave: () => eng.hold(k, false) });
  const tap = (f: () => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); f(); } });
  return (
    <div className={cock ? "touch cock" : "touch"}>
      <button type="button" {...tap(() => eng.cycleView())}>CAM</button><button type="button" {...tap(() => eng.action("flare"))}>FLARE</button>
      <button type="button" {...tap(() => eng.action("roll"))}>ROLL</button><button type="button" className="hot" {...tap(() => eng.action("missile"))}>MISSILE</button>
      <button type="button" {...hold("boost")}>BOOST</button><button type="button" className="hot" {...hold("gun")}>GUN</button>
    </div>
  );
}

function Shell({ eng }: { eng: Engine }) {
  useSyncExternalStore(eng.subscribe, eng.snapshot, eng.snapshot);
  const ui = eng.ui, fly = ui.phase === "fly", k = ui.set.kit;
  return (
    <div className="ui" style={{ "--trim": TRIMS[k.trim].hex } as CSSProperties}>
      <div className="fade" data-on={ui.fade} />
      {ui.phase === "load" && (
        <div className="load"><h1>PATROL</h1><div className="load-bar"><i style={{ transform: `scaleX(${ui.prog})` }} /></div><p role="status">{ui.error || `${ui.msg} · ${Math.round(ui.prog * 100)}%`}</p></div>
      )}
      {ui.phase === "title" && <Menu ui={ui} eng={eng} />}
      {fly && (
        <>
          {!ui.paused && <div className="badge"><i /><b>{ui.set.name || "VIPER-1"}</b><u>{tail2(k.tail)}</u><span>{JETS[k.jet].code}</span></div>}
          {!ui.paused && <div className="top">
            {ui.room ? <button type="button" className="roomy" onClick={() => void eng.copyLink()} title="Copy the room link">{ui.room} · {ui.count}</button> : null}
            {ui.link ? <span className="roomy">{ui.link}</span> : null}
            <button type="button" className="icon" onClick={() => eng.toggleSound()} aria-pressed={ui.sound} aria-label={ui.sound ? "Mute" : "Turn sound on"}><Icon n={ui.sound ? "on" : "off"} /></button>
            <button type="button" onClick={() => eng.pause()}>Pause</button>
          </div>}
          <div className="feed" aria-live="polite">{ui.feed.map((f) => <p key={f.id} style={{ color: f.color }}>{f.text}</p>)}</div>
          {!ui.paused && ui.view !== 2 && <Strip ui={ui} />}
          {!ui.paused && !ui.touch && (
            <div className={ui.view === 2 ? "guns cock" : "guns"}>
              <button type="button" onPointerDown={() => eng.hold("gun", true)} onPointerUp={() => eng.hold("gun", false)} onPointerLeave={() => eng.hold("gun", false)}>Gun</button>
              <button type="button" onClick={() => eng.action("flare")}>Flare</button>
            </div>
          )}
          {!ui.paused && ui.touch && <Touch eng={eng} cock={ui.view === 2} />}
          {ui.roster && (
            <table className="roster">
              <caption>{ui.room ? `Room ${ui.room}` : "Solo patrol"}</caption>
              <thead><tr><th>Callsign</th><th>Type</th><th>Kills</th><th>Losses</th></tr></thead>
              <tbody>{ui.roster.map((r) => <tr key={r.name + r.kind} data-me={r.me}><td><i style={{ background: r.color }} />{r.name}</td><td>{r.kind}</td><td>{r.kills}</td><td>{r.deaths}</td></tr>)}</tbody>
            </table>
          )}
          {ui.paused && <Pause ui={ui} eng={eng} />}
        </>
      )}
    </div>
  );
}

export default function Game() {
  const root = useRef<HTMLDivElement>(null), gl = useRef<HTMLCanvasElement>(null), view = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLCanvasElement>(null), map = useRef<HTMLCanvasElement>(null);
  const [eng, setEng] = useState<Engine | null>(null);
  useEffect(() => {
    let dead = false, made: Engine | null = null;
    // Google Fonts load late and never block the first frame.
    const l = document.createElement("link"); l.rel = "stylesheet"; l.crossOrigin = "anonymous"; l.href = "https://fonts.googleapis.com/css2?family=B612+Mono:wght@400;700&family=Michroma&display=swap"; document.head.appendChild(l);
    void import("@/game/engine").then(({ Engine: E }) => {
      if (dead || !root.current) return;
      let saved: Partial<Settings> = {}; try { saved = (JSON.parse(localStorage.getItem("patrol") ?? "{}") as Partial<Settings> | null) ?? {}; } catch { /* first visit */ }
      made = new E({ root: root.current, gl: gl.current!, view: view.current!, panel: panel.current!, map: map.current! }, saved);
      if (new URLSearchParams(location.search).has("qa")) (window as unknown as { patrol: Engine }).patrol = made;
      setEng(made); void made.boot();
    });
    return () => { dead = true; made?.dispose(); l.remove(); };
  }, []);
  return (
    <main className="p-root" ref={root}>
      <canvas ref={gl} className="p-world" /><canvas ref={panel} className="p-panel" /><canvas ref={view} className="p-view" />
      <MapFrame eng={eng} map={map} />
      {eng ? <Shell eng={eng} /> : <div className="load"><h1>PATROL</h1><div className="load-bar" /><p>Starting engines</p></div>}
      <noscript>Patrol needs JavaScript to fly.</noscript>
    </main>
  );
}

const nosub = () => () => {}, zero = () => 0;
function MapFrame({ eng, map }: { eng: Engine | null; map: React.RefObject<HTMLCanvasElement | null> }) {
  useSyncExternalStore(eng?.subscribe ?? nosub, eng?.snapshot ?? zero, zero);
  const ui = eng?.ui, on = ui?.phase === "fly" && !ui.paused && ui.map;
  return <canvas ref={map} className={ui?.view === 2 ? "p-map cock" : "p-map"} style={{ visibility: on ? "visible" : "hidden" }} onClick={() => eng?.cycleMap()} aria-label="Tactical map, click to change range" />;
}
