// Main menu: command bar, navigation rail, three tabs and the launch dock, with
// the player's own aircraft flying over the chosen region behind it.
import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import type { Engine, Settings, Ui } from "@/game/engine";
import { BIOME } from "@/game/biomes";
import { TIMES, WEATHERS } from "@/game/config";
import { BURNERS, CANOPIES, gauges, JETS, LIVERIES, SPECS, tail2, TRIMS, type Kit } from "@/game/hangar";
import { Biomes, Bots, Clock, Controls, Field, Icon, SAFETY, Seg, Silhouette, SKILLS, Weather } from "./ui";

type P = { ui: Ui; eng: Engine };
const TABS = [["sortie", "Sortie"], ["hangar", "Hangar"], ["brief", "Briefing"]] as const;
const VIEWS = ["Orbit", "Nose", "Top", "Exhaust"], SHOPS = ["Livery", "Accent & glass", "Burner", "Loadout", "Callsign"];
const rgb = (c: number[]) => `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(" ")})`;
/** One word for the weather, where there is room for no more. */
const sky = (s: Settings) => (s.weather < 0 ? "Auto" : ["Clear", "Cumulus", "Mist", "Rain", "Storm", "Snow"][s.weather]);
const wx = (s: Settings) => (s.weather < 0 ? "Auto weather" : WEATHERS[s.weather].name), tod = (s: Settings) => (s.time < 0 ? "Auto clock" : TIMES[s.time].name);

export function Menu({ ui, eng }: P) {
  const [tab, setTab] = useState(0), [shop, setShop] = useState(0), [help, setHelp] = useState(false), s = ui.set, busy = ui.link !== "", jet = JETS[s.kit.jet];
  // the engine frosts the panels inside its own picture, so it has to know when they move
  useLayoutEffect(() => eng.survey(), [eng, tab, shop, ui.room, ui.error, ui.crew.length]);
  useEffect(() => { eng.demo = tab === 1 && shop === 2; return () => { eng.demo = false; }; }, [eng, tab, shop]);
  return (
    <section className="menu" data-tab={TABS[tab][0]} aria-label="Main menu">
      <header className="bar">
        <h1>PATROL</h1>
        <div className="pills"><span className="pill"><i data-on="true" />{ui.gpu ? "WebGL2" : "CPU SIMD"}</span><span className="pill wide"><i style={{ background: `linear-gradient(135deg, ${BIOME[ui.here].sw[0]} 50%, ${BIOME[ui.here].sw[1]} 50%)` }} />{BIOME[ui.here].short}</span></div>
        <div className="bar-r">
          <button type="button" className="icon" aria-pressed={ui.sound} aria-label={ui.sound ? "Mute" : "Turn sound on"} title={ui.sound ? "Sound on" : "Sound off"} onClick={() => eng.toggleSound()}><Icon n={ui.sound ? "on" : "off"} /></button>
          <button type="button" className="icon" aria-label="Controls" title="Controls" onClick={() => setHelp(true)}><Icon n="help" /></button>
          <Seg label="Graphics" value={s.gfx} options={[{ v: "auto", t: "Auto" }, { v: "ultra", t: "Ultra" }, { v: "performance", t: "Perf" }]} onChange={(v) => eng.set({ gfx: v as Settings["gfx"] })} />
        </div>
      </header>
      <nav className="rail" role="tablist" aria-label="Menu">{TABS.map(([n, t], i) => <button key={n} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)}><Icon n={n} s={21} /><span>{t}</span></button>)}</nav>
      <div className="panel glass" data-frost="8" role="tabpanel" aria-label={TABS[tab][1]}>
        {tab === 0 ? <Sortie ui={ui} eng={eng} go={setTab} busy={busy} /> : tab === 1 ? <Hangar ui={ui} eng={eng} shop={shop} setShop={setShop} /> : <Briefing ui={ui} eng={eng} />}
      </div>
      <div className="stage" data-stage>
        {tab === 1 && <Seg label="Hangar camera" value={ui.show} options={VIEWS.map((t, v) => ({ v, t }))} onChange={(v) => eng.show(Number(v))} />}
        <div className="plaque">
          <b>{jet.code} <span>{jet.name}</span></b><small>{jet.role}</small>
          <em><i />{s.name || "VIPER-1"} <u>{tail2(s.kit.tail)}</u></em>
        </div>
      </div>
      <footer className="dock glass" data-frost="8">
        <button type="button" className="sum" onClick={() => setTab(1)}><Silhouette jet={s.kit.jet} s={38} /><span><b>{jet.code} {jet.name}</b><small>{LIVERIES[s.kit.livery].short} · {SPECS[s.kit.spec].short}</small></span></button>
        <button type="button" className="sum" onClick={() => setTab(2)}><i className="sw" style={{ background: `linear-gradient(135deg, ${BIOME[ui.here].sw[0]}, ${BIOME[ui.here].sw[1]})` }} /><span><b>{s.region < 0 ? "Random biome" : BIOME[ui.here].short}</b><small>{sky(s)} · {tod(s)}</small></span></button>
        <button type="button" className="sum opt" onClick={() => setTab(ui.room ? 0 : 2)}><span><b>{ui.room ? `Room ${ui.room}` : s.bots ? `${s.bots} ${["rookie", "veteran", "ace"][s.skill]} ${s.bots > 1 ? "bots" : "bot"}` : "Free flight"}</b><small>{ui.room ? `${ui.count} in the lobby` : s.gcas ? "Auto-GCAS assist" : "Realistic crash"}</small></span></button>
        <button type="button" className="launch" disabled={busy} onClick={() => eng.launch()}>Launch sortie</button>
      </footer>
      {help && <Controls onClose={() => setHelp(false)} />}
    </section>
  );
}

function Sortie({ ui, eng, go, busy }: P & { go: (t: number) => void; busy: boolean }) {
  const [multi, setMulti] = useState(() => new URLSearchParams(location.search).has("room") || ui.room !== ""), s = ui.set, b = BIOME[ui.here];
  const cards: [string, string, string, number, CSSProperties?][] = [
    ["Aircraft", `${JETS[s.kit.jet].code} ${JETS[s.kit.jet].name}`, JETS[s.kit.jet].role, 1], ["Livery", LIVERIES[s.kit.livery].name, `${TRIMS[s.kit.trim].name} trim`, 1, { background: `linear-gradient(120deg, ${LIVERIES[s.kit.livery].c[0]} 45%, ${LIVERIES[s.kit.livery].c[1]} 45% 78%, ${TRIMS[s.kit.trim].hex} 78%)` }],
    ["Biome", s.region < 0 ? "Random biome" : b.short, b.climate, 2, { background: `linear-gradient(120deg, ${b.sw[0]}, ${b.sw[1]})` }], ["Weather", wx(s), s.weather < 0 ? "Changes in flight" : "Holds all sortie", 2], ["Time of day", tod(s), s.time < 0 ? "Sun keeps moving" : "Holds all sortie", 2],
    ["Opposition", s.bots ? `${s.bots} ${s.bots > 1 ? "bots" : "bot"}, ${["rookie", "veteran", "ace"][s.skill]}` : "None", s.wing ? "Wingman on your right" : "No wingman", 2], ["Flight safety", s.gcas ? "Auto-GCAS assist" : "Realistic crash", s.gcas ? "Pulls up for you" : "Terrain is final", 2],
  ];
  return (
    <>
      <Seg label="Mode" value={multi ? 1 : 0} options={[{ v: 0, t: "Solo patrol" }, { v: 1, t: "Multiplayer" }]} onChange={(v) => setMulti(v === 1)} />
      {multi ? <Rooms ui={ui} eng={eng} busy={busy} /> : (
        <>
          <div className="cards">{cards.map(([k, t, n, to, st]) => <button key={k} type="button" onClick={() => go(to)}>{k === "Aircraft" ? <Silhouette jet={s.kit.jet} s={40} /> : st ? <i className="sw" style={st} /> : <i className="ic"><Icon n={k === "Weather" ? (s.weather < 0 ? "auto" : ["clear", "cumulus", "mist", "rain", "storm", "snow"][s.weather]) : k === "Time of day" ? (s.time === 5 ? "moon" : s.time < 0 ? "auto" : "clear") : k === "Opposition" ? "sortie" : "check"} s={18} /></i>}<span><small>{k}</small><b>{t}</b><em>{n}</em></span></button>)}</div>
          <button type="button" className="launch big" disabled={busy} onClick={() => eng.launch()}>Launch sortie</button>
        </>
      )}
      <p className="note">World {ui.seed}. <button type="button" className="link" disabled={busy || ui.room !== ""} onClick={() => void eng.reseed(1 + Math.floor(Math.random() * 99999))}>Generate a new one</button></p>
    </>
  );
}

function Rooms({ ui, eng, busy }: P & { busy: boolean }) {
  const [code, setCode] = useState(() => (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5)), [, tick] = useState(0), s = ui.set, me = ui.crew.find((c) => c.me), host = me?.host === true, fresh = Date.now() - ui.copied < 1900;
  useEffect(() => { if (!fresh) return; const t = window.setTimeout(() => tick((n) => n + 1), 2000); return () => clearTimeout(t); }, [fresh, ui.copied]);
  const name = <Field label="Callsign" note="Shown to everyone in the room"><input value={s.name} placeholder="VIPER-1" maxLength={12} autoComplete="off" spellCheck={false} aria-label="Callsign" onChange={(e) => eng.set({ name: e.target.value })} /></Field>;
  const state = <p className="state" role="status" data-s={ui.error ? "bad" : busy ? "wait" : ui.room ? "good" : ""}><i />{ui.error || (busy ? `${ui.link}…` : ui.room ? `Connected. ${ui.count > 1 ? `${ui.count} pilots in the room` : "Waiting for others to join"}` : "Not in a room. Solo works without a connection.")}</p>;
  if (ui.room) return (
    <>
      <div className="lobby"><div><small>Room code</small><b>{ui.room}</b></div><button type="button" data-done={fresh} onClick={() => void eng.copyLink()}><Icon n={fresh ? "check" : "copy"} s={16} />{fresh ? "COPIED!" : "Copy invite link"}</button></div>
      <ul className="crew">{ui.crew.map((c) => <li key={c.id}><i style={{ background: TRIMS[c.kit.trim].hex }} /><b>{c.name}</b><span>{JETS[c.kit.jet].code} · {tail2(c.kit.tail)}</span><em>{c.me ? "You" : ""}{c.host ? `${c.me ? ", host" : "Host"}` : ""}</em></li>)}</ul>
      {state}
      <Weather value={s.weather} disabled={!host} onChange={(v) => eng.set({ weather: v })} /><Clock value={s.time} disabled={!host} onChange={(v) => eng.set({ time: v })} />
      <Field label="AI squadron" note={host ? "You control the room" : "The host controls the room"}><div className="two"><Bots value={s.bots} disabled={!host} onChange={(v) => eng.set({ bots: v })} /><Seg label="Bot skill" value={s.skill} options={SKILLS} disabled={!host} onChange={(v) => eng.set({ skill: Number(v) })} /></div></Field>
      <div className="two"><button type="button" className="ghost" onClick={() => eng.leave()}>Leave room</button><button type="button" className="launch" onClick={() => eng.launch()}>Launch sortie</button></div>
    </>
  );
  return (
    <>
      {name}
      <div className="room"><div><b>Create room</b><small>Get a code and an invite link. Up to 12 pilots share your world, weather and clock.</small></div><button type="button" disabled={busy} onClick={() => void eng.room(true, "")}>Create room</button></div>
      <form className="room" onSubmit={(e) => { e.preventDefault(); if (code.length >= 4) void eng.room(false, code); }}><div><b>Join room</b><small>Type the code, or open an invite link and it fills itself in.</small></div><div className="join"><input aria-label="Room code" placeholder="CODE" value={code} maxLength={5} autoComplete="off" spellCheck={false} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))} /><button type="submit" disabled={busy || code.length < 4}>Join</button></div></form>
      {state}
      {ui.error && <button type="button" className="ghost" onClick={() => eng.launch()}>Fly solo instead</button>}
    </>
  );
}

function Hangar({ ui, eng, shop, setShop }: P & { shop: number; setShop: (n: number) => void }) {
  const k = ui.set.kit, put = (kit: Partial<Kit>) => eng.set({ kit }), L = LIVERIES[k.livery];
  return (
    <>
      <div className="jets" role="group" aria-label="Aircraft">{JETS.map((j, i) => <button key={j.code} type="button" aria-pressed={i === k.jet} title={j.blurb} onClick={() => put({ jet: i })}><Silhouette jet={i} s={46} /><span><b>{j.code}</b><small>{j.name}</small><em>{j.tag}</em></span></button>)}</div>
      <div className="gauges" aria-label="Performance">{gauges(k).map((g) => <div key={g.label}><span>{g.label}</span><i><u style={{ transform: `scaleX(${g.k.toFixed(3)})` }} /></i><b>{g.value}</b></div>)}</div>
      <div className="chips tabs" role="tablist" aria-label="Customisation">{SHOPS.map((t, i) => <button key={t} type="button" role="tab" aria-selected={i === shop} onClick={() => setShop(i)}>{t}</button>)}</div>
      <div className="shop">
        {shop === 0 && <div className="liveries">{LIVERIES.map((l, i) => <button key={l.name} type="button" aria-pressed={i === k.livery} title={l.name} onClick={() => put({ livery: i })}><i style={{ background: l.mode === "plain" ? `linear-gradient(125deg, ${l.c[0]}, ${l.c[2]} 60%, ${l.c[1]})` : l.mode === "weave" ? `repeating-linear-gradient(45deg, ${l.c[0]} 0 4px, ${l.c[2]} 4px 8px)` : `conic-gradient(from 210deg at 42% 58%, ${l.c[0]} 0 30%, ${l.c[1]} 30% 55%, ${l.c[2]} 55% 80%, ${l.c[3]} 80%)` }} /><span>{l.short}</span></button>)}</div>}
        {shop === 1 && <><Field label="Squadron accent" note={TRIMS[k.trim].name}><div className="dots">{TRIMS.map((t, i) => <button key={t.name} type="button" aria-pressed={i === k.trim} aria-label={t.name} title={t.name} style={{ "--c": t.hex } as CSSProperties} onClick={() => put({ trim: i })} />)}</div></Field><Field label="Canopy glass" note={CANOPIES[k.canopy].name}><div className="glassy">{CANOPIES.map((c, i) => <button key={c.name} type="button" aria-pressed={i === k.canopy} aria-label={c.name} title={c.name} style={{ "--c": c.hex } as CSSProperties} onClick={() => put({ canopy: i })} />)}</div></Field></>}
        {shop === 2 && <div className="burners">{BURNERS.map((b, i) => <button key={b.name} type="button" aria-pressed={i === k.burner} onClick={() => put({ burner: i })}><i style={{ background: `radial-gradient(6px 5px at 22% 50%, ${rgb(b.core)}, transparent), radial-gradient(5px 4px at 42% 50%, ${rgb(b.core)}, transparent), radial-gradient(4px 3px at 60% 50%, ${rgb(b.core)}, transparent), linear-gradient(90deg, ${rgb(b.body)}, ${rgb(b.rim)} 62%, transparent)` }} /><span>{b.name}</span></button>)}</div>}
        {shop === 3 && <div className="specs">{SPECS.map((q, i) => <button key={q.name} type="button" aria-pressed={i === k.spec} onClick={() => put({ spec: i })}><b>{q.name}</b><small>{q.note}</small></button>)}</div>}
        {shop === 4 && <div className="tag"><Field label="Callsign"><input value={ui.set.name} placeholder="VIPER-1" maxLength={12} autoComplete="off" spellCheck={false} aria-label="Callsign" onChange={(e) => eng.set({ name: e.target.value })} /></Field><Field label="Tail number"><Tail value={k.tail} onChange={(tail) => put({ tail })} /></Field><p className="note">The number is painted on both fins. Callsign and number also ride on the cockpit plate and the room roster.</p></div>}
      </div>
      <p className="note blurb">{shop === 0 ? L.name : JETS[k.jet].blurb}</p>
    </>
  );
}
function Tail({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [t, setT] = useState(tail2(value));
  return <div className="tail"><button type="button" aria-label="Lower" onClick={() => { const n = (value + 99) % 100; setT(tail2(n)); onChange(n); }}>−</button><input inputMode="numeric" value={t} maxLength={2} aria-label="Tail number" onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 2); setT(v); if (v) onChange(Number(v)); }} onBlur={() => setT(tail2(value))} /><button type="button" aria-label="Higher" onClick={() => { const n = (value + 1) % 100; setT(tail2(n)); onChange(n); }}>+</button></div>;
}

function Briefing({ ui, eng }: P) {
  const s = ui.set, guest = ui.room !== "" && !ui.crew.some((c) => c.me && c.host);
  return (
    <>
      <div className="where"><b>{BIOME[ui.here].name}</b><small>{BIOME[ui.here].climate}</small></div>
      <Biomes value={s.region} here={ui.here} onPick={(region) => eng.set({ region })} />
      <Weather value={s.weather} disabled={guest} onChange={(v) => eng.set({ weather: v })} />
      <Clock value={s.time} disabled={guest} onChange={(v) => eng.set({ time: v })} />
      <Field label="AI squadron" note={s.bots ? `${s.bots} hostile` : "Free flight"}><div className="two"><Bots value={s.bots} disabled={guest} onChange={(v) => eng.set({ bots: v })} /><Seg label="Bot skill" value={s.skill} options={SKILLS} disabled={guest} onChange={(v) => eng.set({ skill: Number(v) })} /></div></Field>
      <div className="two uneven"><Field label="Wingman"><Seg label="Wingman" value={s.wing ? 1 : 0} options={[{ v: 0, t: "Off" }, { v: 1, t: "On" }]} disabled={ui.room !== ""} onChange={(v) => eng.set({ wing: v === 1 })} /></Field><Field label="Flight safety"><Seg label="Flight safety" value={s.gcas ? 1 : 0} options={SAFETY} onChange={(v) => eng.set({ gcas: v === 1 })} /></Field></div>
    </>
  );
}
