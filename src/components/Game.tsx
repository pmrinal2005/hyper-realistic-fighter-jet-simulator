"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Engine, Settings, Ui } from "@/game/engine";
import { BIOMES, TIMES, WEATHERS } from "@/game/config";

const SKILLS = ["Rookie", "Veteran", "Ace"];
const HINTS: [string, string][] = [["Mouse", "steer"], ["Click", "roll"], ["Hold / Shift", "burner"], ["Right-click / F", "missile"], ["C / Middle", "gun"], ["X", "flares"], ["B", "airbrake"], ["Space", "view"], ["M", "map"], ["Tab", "roster"], ["Esc", "pause"]];

function Pick({ label, value, options, onChange }: { label: string; value: number; options: { v: number; t: string }[]; onChange: (v: number) => void }) {
  return (
    <label className="p-pick">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </label>
  );
}
function Seg({ label, value, options, onChange }: { label: string; value: number | string; options: { v: number | string; t: string }[]; onChange: (v: number | string) => void }) {
  return (
    <div className="p-seg" role="group" aria-label={label}>
      <span>{label}</span>
      <div>{options.map((o) => <button key={o.v} type="button" aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.t}</button>)}</div>
    </div>
  );
}
const regionOpts = BIOMES.map((t, v) => ({ v, t }));
const weatherOpts = [...WEATHERS.map((w, v) => ({ v, t: w.name })), { v: -1, t: "Auto-cycle" }];
const timeOpts = [...TIMES.map((w, v) => ({ v, t: w.name })), { v: -1, t: "Auto-cycle" }];
const botOpts = Array.from({ length: 9 }, (_, v) => ({ v, t: v ? String(v) : "None (free flight)" }));
const skillOpts = SKILLS.map((t, v) => ({ v, t }));
const crashOpts = [{ v: 0, t: "Realistic crash" }, { v: 1, t: "Auto-GCAS" }];

function Environment({ ui, eng }: { ui: Ui; eng: Engine }) {
  const s = ui.set, set = (p: Partial<Settings>) => eng.set(p);
  return (
    <>
      <Pick label="Region" value={s.region} options={regionOpts} onChange={(v) => set({ region: v })} />
      <Pick label="Weather" value={s.weather} options={weatherOpts} onChange={(v) => set({ weather: v })} />
      <Pick label="Time of day" value={s.time} options={timeOpts} onChange={(v) => set({ time: v })} />
      <Pick label="Enemy bots" value={s.bots} options={botOpts} onChange={(v) => set({ bots: v })} />
    </>
  );
}
function Combat({ ui, eng }: { ui: Ui; eng: Engine }) {
  return (
    <>
      <Seg label="Bot skill" value={ui.set.skill} options={skillOpts} onChange={(v) => eng.set({ skill: Number(v) })} />
      <Seg label="Flight safety" value={ui.set.gcas ? 1 : 0} options={crashOpts} onChange={(v) => eng.set({ gcas: v === 1 })} />
    </>
  );
}

function Title({ ui, eng }: { ui: Ui; eng: Engine }) {
  const [code, setCode] = useState(() => (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().slice(0, 5));
  const clean = (v: string, n: number) => v.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, n), busy = ui.link !== "";
  return (
    <section className="p-title" aria-label="Main menu">
      <div className="p-title-in">
        <h1>PATROL</h1>
        <p className="p-lede">Twin-engine air combat across eight climates in one unbroken world.</p>
        <button type="button" className="p-go" onClick={() => eng.solo()} disabled={busy}>Solo patrol</button>
        <div className="p-rooms">
          <button type="button" onClick={() => void eng.room(true, "")} disabled={busy}>Create room</button>
          <form onSubmit={(e) => { e.preventDefault(); if (code.length >= 4) void eng.room(false, code); }}>
            <input aria-label="Room code" placeholder="CODE" value={code} maxLength={5} autoComplete="off" spellCheck={false} onChange={(e) => setCode(clean(e.target.value, 5).replace("-", ""))} />
            <button type="submit" disabled={busy || code.length < 4}>Join room</button>
          </form>
        </div>
        {(ui.error || busy) && <p className={ui.error ? "p-note bad" : "p-note"} role="status">{ui.error || `${ui.link}…`}</p>}
        <div className="p-grid">
          <Environment ui={ui} eng={eng} />
          <Combat ui={ui} eng={eng} />
          <label className="p-pick"><span>Callsign</span><input value={ui.set.name} placeholder="VIPER-1" maxLength={12} autoComplete="off" spellCheck={false} onChange={(e) => eng.set({ name: clean(e.target.value, 12) })} /></label>
          <Seg label="Wingman (solo)" value={ui.set.wing ? 1 : 0} options={[{ v: 0, t: "Off" }, { v: 1, t: "On" }]} onChange={(v) => eng.set({ wing: v === 1 })} />
        </div>
        <div className="p-foot">
          <button type="button" onClick={() => eng.toggleSound()} aria-pressed={ui.sound}>{ui.sound ? "Sound on" : "Sound off"}</button>
          <button type="button" onClick={() => void eng.reseed(1 + Math.floor(Math.random() * 99999))} disabled={busy} title="Generate a different world">World {ui.seed} · new world</button>
        </div>
      </div>
    </section>
  );
}

function Pause({ ui, eng }: { ui: Ui; eng: Engine }) {
  const s = ui.set;
  return (
    <section className="p-pause" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="p-card">
        <header>
          <h2>Paused</h2>
          {ui.room ? <button type="button" onClick={() => void eng.copyLink()}>Copy room {ui.room}</button> : null}
        </header>
        {ui.room ? <p className="p-note">Safe orbit is flying your jet. Others keep flying, and protection starts after 3 seconds out of combat.</p> : null}
        <button type="button" className="p-go" autoFocus onClick={() => eng.pause(false)}>Resume flight</button>
        <h3>Environment</h3>
        <div className="p-grid"><Environment ui={ui} eng={eng} /></div>
        <h3>Flight and combat</h3>
        <div className="p-grid">
          <Combat ui={ui} eng={eng} />
          {!ui.room && <Seg label="Wingman" value={s.wing ? 1 : 0} options={[{ v: 0, t: "Off" }, { v: 1, t: "On" }]} onChange={(v) => eng.set({ wing: v === 1 })} />}
        </div>
        <h3>Audio and graphics</h3>
        <div className="p-grid">
          <Seg label="Sound" value={ui.sound ? 1 : 0} options={[{ v: 0, t: "Off" }, { v: 1, t: "On" }]} onChange={(v) => eng.toggleSound(v === 1)} />
          <label className="p-pick"><span>Volume {Math.round(s.vol * 100)}%</span><input type="range" min={0} max={1} step={0.05} value={s.vol} onChange={(e) => eng.set({ vol: Number(e.target.value) })} /></label>
          <Seg label="Graphics" value={s.gfx} options={[{ v: "auto", t: "Auto-balanced" }, { v: "ultra", t: "Ultra" }, { v: "performance", t: "Performance" }]} onChange={(v) => eng.set({ gfx: v as Settings["gfx"] })} />
        </div>
        <p className="p-read">{ui.gpu ? "WebGL2" : "CPU renderer"} · {ui.res} · {Math.round(eng.scale * 100)}% scale</p>
        <button type="button" className="p-quit" onClick={() => eng.title()}>Return to title</button>
      </div>
    </section>
  );
}

function Strip({ ui }: { ui: Ui }) {
  const pips = [0, 1, 2, 3].map((i) => (ui.msl >> i) & 1);
  return (
    <div className="p-strip">
      <div className="p-count">
        <span>MSL {pips.map((v, i) => <i key={i} className={v ? "on" : ""} />)}</span><span>FLR <b>{ui.flares}</b></span><span>GUN <b>{ui.ammo}</b></span>
        <span className={ui.hull < 35 ? "bad" : ""}>HULL <em><u style={{ transform: `scaleX(${ui.hull / 100})` }} /></em> <b>{ui.hull}</b></span><span><b>{ui.kt}</b> KT</span><span>M <b>{ui.mach.toFixed(2)}</b></span>
      </div>
      <div className="p-hints">{HINTS.map(([k, t]) => <span key={k}><kbd>{k}</kbd> {t}</span>)}</div>
    </div>
  );
}

function Touch({ eng }: { eng: Engine }) {
  const hold = (k: "boost" | "gun") => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); eng.hold(k, true); }, onPointerUp: () => eng.hold(k, false), onPointerCancel: () => eng.hold(k, false), onPointerLeave: () => eng.hold(k, false) });
  const tap = (f: () => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); f(); } });
  return (
    <div className="p-touch">
      <button type="button" {...tap(() => eng.cycleView())}>CAM</button><button type="button" {...tap(() => eng.action("flare"))}>FLARE</button>
      <button type="button" {...tap(() => eng.action("roll"))}>ROLL</button><button type="button" className="hot" {...tap(() => eng.action("missile"))}>MISSILE</button>
      <button type="button" {...hold("boost")}>BOOST</button><button type="button" className="hot" {...hold("gun")}>GUN</button>
    </div>
  );
}

function Shell({ eng }: { eng: Engine }) {
  useSyncExternalStore(eng.subscribe, eng.snapshot, eng.snapshot);
  const ui = eng.ui, fly = ui.phase === "fly";
  return (
    <>
      <div className="p-fade" data-on={ui.fade} />
      {ui.phase === "load" && (
        <div className="p-load"><h1>PATROL</h1><div className="p-bar"><i style={{ transform: `scaleX(${ui.prog})` }} /></div><p role="status">{ui.error || `${ui.msg} · ${Math.round(ui.prog * 100)}%`}</p></div>
      )}
      {ui.phase === "title" && <Title ui={ui} eng={eng} />}
      {fly && (
        <>
          <div className="p-top">
            {ui.room ? <button type="button" className="p-room" onClick={() => void eng.copyLink()} title="Copy the room link">{ui.room} · {ui.count}</button> : null}
            {ui.link ? <span className="p-room">{ui.link}</span> : null}
            <button type="button" onClick={() => eng.toggleSound()} aria-pressed={ui.sound}>{ui.sound ? "Sound on" : "Sound off"}</button>
            <button type="button" onClick={() => eng.pause()}>Pause</button>
          </div>
          <div className="p-feed" aria-live="polite">{ui.feed.map((f) => <p key={f.id} style={{ color: f.color }}>{f.text}</p>)}</div>
          {!ui.paused && ui.view !== 2 && <Strip ui={ui} />}
          {!ui.paused && !ui.touch && (
            <div className={ui.view === 2 ? "p-guns cock" : "p-guns"}>
              <button type="button" onPointerDown={() => eng.hold("gun", true)} onPointerUp={() => eng.hold("gun", false)} onPointerLeave={() => eng.hold("gun", false)}>Gun</button>
              <button type="button" onClick={() => eng.action("flare")}>Flare</button>
            </div>
          )}
          {ui.touch && !ui.paused && <Touch eng={eng} />}
          {ui.roster && !ui.paused && (
            <table className="p-roster"><caption>{ui.set.bots} bots · {SKILLS[ui.set.skill]}{ui.room ? ` · room ${ui.room}` : ""}</caption><thead><tr><th>Pilot</th><th /><th>Kills</th><th>Losses</th></tr></thead>
              <tbody>{ui.roster.map((r, i) => <tr key={i} data-me={r.me}><td><i style={{ background: r.color }} />{r.name}</td><td>{r.kind}</td><td>{r.kills}</td><td>{r.deaths}</td></tr>)}</tbody></table>
          )}
          {ui.paused && <Pause ui={ui} eng={eng} />}
        </>
      )}
    </>
  );
}

export default function Game() {
  const root = useRef<HTMLDivElement>(null), world = useRef<HTMLCanvasElement>(null), gl = useRef<HTMLCanvasElement>(null), view = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLCanvasElement>(null), map = useRef<HTMLCanvasElement>(null);
  const [eng, setEng] = useState<Engine | null>(null);
  useEffect(() => {
    let dead = false, made: Engine | null = null;
    // Google Fonts load late and never block the first frame.
    const l = document.createElement("link"); l.rel = "stylesheet"; l.crossOrigin = "anonymous"; l.href = "https://fonts.googleapis.com/css2?family=B612+Mono:wght@400;700&family=Michroma&display=swap"; document.head.appendChild(l);
    void import("@/game/engine").then(({ Engine: E }) => {
      if (dead || !root.current) return;
      let saved: Partial<Settings> = {}; try { saved = JSON.parse(localStorage.getItem("patrol") ?? "{}") as Partial<Settings>; } catch { /* first visit */ }
      made = new E({ root: root.current, world: world.current!, gl: gl.current!, view: view.current!, panel: panel.current!, map: map.current! }, saved);
      if (new URLSearchParams(location.search).has("qa")) (window as unknown as { patrol: Engine }).patrol = made;
      setEng(made); void made.boot();
    });
    return () => { dead = true; made?.dispose(); l.remove(); };
  }, []);
  return (
    <main className="p-root" ref={root}>
      <canvas ref={world} className="p-world" /><canvas ref={gl} className="p-world" /><canvas ref={panel} className="p-panel" /><canvas ref={view} className="p-view" />
      <MapFrame eng={eng} map={map} />
      {eng ? <Shell eng={eng} /> : <div className="p-load"><h1>PATROL</h1><div className="p-bar" /><p>Starting engines</p></div>}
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
