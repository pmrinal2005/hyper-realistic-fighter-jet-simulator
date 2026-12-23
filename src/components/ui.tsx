// Shared pieces of the command UI: icons, silhouettes, pickers and swatches.
import { memo, useState, type CSSProperties, type ReactNode } from "react";
import { BIOME, type Category } from "@/game/biomes";
import { TIMES, WEATHERS } from "@/game/config";
import { JETS } from "@/game/hangar";

const I: Record<string, ReactNode> = {
  sortie: <><path d="M3 20h18" /><path d="M4 13.5 7 15l13.2-5.4c1-.5.6-2-.6-2l-3.4.2L10 4.2l-2 .6 3.4 4.9-3.6 1.4-2.1-1.4-1.5.5z" /></>,
  hangar: <><path d="M3 20V10l9-5.5L21 10v10" /><path d="M7 20v-7.5h10V20" /><path d="M7 16h10" /></>,
  brief: <><circle cx="12" cy="12" r="8.4" /><path d="M3.6 12h16.8M12 3.6c2.6 2.4 3.8 5.2 3.8 8.4s-1.2 6-3.8 8.4c-2.6-2.4-3.8-5.2-3.8-8.4S9.400 6 12 3.6z" /></>,
  on: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" /><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" /></>,
  off: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" /><path d="m16 9.500 5 5m0-5-5 5" /></>,
  help: <><circle cx="12" cy="12" r="8.500" /><path d="M9.600 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.4-1.200.9-1.200 1.800M12 16.600v.1" /></>,
  copy: <><rect x="8.500" y="8.500" width="11" height="11" rx="1.500" /><path d="M15.500 8.500v-4h-11v11h4" /></>,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  dice: <><rect x="4.500" y="4.500" width="15" height="15" rx="2.500" /><path d="M9 9v.1M15 15v.1M15 9v.1M9 15v.1M12 12v.1" strokeWidth="2.400" /></>,
  clear: <><circle cx="12" cy="12" r="3.800" /><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M6 18l1.400-1.400M16.600 7.400 18 6" /></>,
  cumulus: <path d="M7 18.500h10.500a3.700 3.700 0 0 0 .6-7.300 5.600 5.600 0 0 0-10.800-1.300A4.400 4.400 0 0 0 7 18.500z" />,
  mist: <path d="M4 8h12M7 12h13M4 16h10M17 16h3M19 8h1" />,
  rain: <><path d="M7 14.500h10a3.500 3.500 0 0 0 .5-6.900A5.300 5.300 0 0 0 7.300 6.300 4.200 4.200 0 0 0 7 14.500z" /><path d="m8.500 17.500-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3" /></>,
  storm: <><path d="M7 14.500h10a3.500 3.500 0 0 0 .5-6.900A5.300 5.300 0 0 0 7.300 6.300 4.200 4.200 0 0 0 7 14.500z" /><path d="m13 11.500-3 4.500h3.500L11 21" /></>,
  snow: <path d="M12 3.500v17M4.700 7.800l14.600 8.400M19.300 7.800 4.700 16.200M9.800 5 12 7l2.200-2M9.800 19l2.200-2 2.200 2" />,
  auto: <><path d="M19.500 12a7.500 7.500 0 0 1-13.200 4.900M4.500 12a7.500 7.500 0 0 1 13.200-4.900" /><path d="M18.500 3.500v4h-4M5.500 20.500v-4h4" /></>,
  moon: <path d="M19 14.200A7.700 7.700 0 1 1 9.800 5a6.200 6.200 0 0 0 9.200 9.200z" />,
};
export function Icon({ n, s = 18 }: { n: string; s?: number }) { return <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>; }

/** Planform of an airframe, nose to the right, drawn from the same outline that casts its shadow in the game. */
export const Silhouette = memo(function Silhouette({ jet, s = 48 }: { jet: number; s?: number }) {
  const p = JETS[jet].plan, d = `M${[...p.map(([x, z]) => `${(-z).toFixed(2)} ${x}`), ...p.slice().reverse().map(([x, z]) => `${(-z).toFixed(2)} ${-x}`)].join("L")}Z`;
  return <svg className="silhouette" viewBox="-9.7 -9.3 20.2 18.6" width={s} height={s * 0.92} aria-hidden="true"><path d={d} /><path className="cut" d={`M9 0H-7M${-p[4][1]} ${p[4][0]}L${-p[5][1]} ${p[5][0]}M${-p[4][1]} ${-p[4][0]}L${-p[5][1]} ${-p[5][0]}`} /></svg>;
});

export interface Opt { v: number | string; t: string; icon?: ReactNode; title?: string }
/** Segmented switch. */
export function Seg({ label, value, options, onChange, disabled }: { label: string; value: number | string; options: Opt[]; onChange: (v: number | string) => void; disabled?: boolean }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button key={o.v} type="button" aria-pressed={o.v === value} disabled={disabled} title={o.title} onClick={() => onChange(o.v)}>{o.icon}<span>{o.t}</span></button>)}</div>;
}
export function Field({ label, note, children, className = "" }: { label: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return <div className={`field ${className}`}><div className="field-h"><span>{label}</span>{note ? <em>{note}</em> : null}</div>{children}</div>;
}

const WX = ["clear", "cumulus", "mist", "rain", "storm", "snow"], WS = ["Clear", "Cumulus", "Mist", "Rain", "Storm", "Snow"], TS = ["Dawn", "Morning", "Noon", "Golden", "Dusk", "Midnight"];
/** The sun's place on its arc. */
const Arc = ({ k }: { k: number }) => { const a = Math.PI * (1 - k); return <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true"><path d="M3 18.500a9 9 0 0 1 18 0" opacity=".45" /><path d="M2 18.500h20" strokeLinecap="round" /><circle cx={12 + 9 * Math.cos(a)} cy={18.5 - 9 * Math.sin(a)} r="2.700" fill="currentColor" stroke="none" /></svg>; };
export function Weather({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return <Field label="Weather system" note={value < 0 ? "Changes every few minutes" : WEATHERS[value].name}><div className="cells" role="group" aria-label="Weather system">{[...WX.map((n, i) => [i, WS[i], n] as const), [-1, "Auto", "auto"] as const].map(([v, t, n]) => <button key={v} type="button" aria-pressed={v === value} disabled={disabled} onClick={() => onChange(v)}><Icon n={n} s={19} /><span>{t}</span></button>)}</div></Field>;
}
export function Clock({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const at = [0.04, 0.26, 0.52, 0.86, 0.98];
  return <Field label="Time of day" note={value < 0 ? "A full day in 25 minutes" : `${String(Math.floor(TIMES[value].h)).padStart(2, "0")}:${String(Math.round((TIMES[value].h % 1) * 60)).padStart(2, "0")}`}><div className="cells" role="group" aria-label="Time of day">{[0, 1, 2, 3, 4, 5, -1].map((v) => <button key={v} type="button" aria-pressed={v === value} disabled={disabled} onClick={() => onChange(v)}>{v < 0 ? <Icon n="auto" s={19} /> : v === 5 ? <Icon n="moon" s={19} /> : <Arc k={at[v]} />}<span>{v < 0 ? "Auto" : TS[v]}</span></button>)}</div></Field>;
}
export function Bots({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return <div className="pips" role="group" aria-label="Enemy bots">{Array.from({ length: 9 }, (_, v) => <button key={v} type="button" aria-pressed={v === value} data-in={v > 0 && v <= value} disabled={disabled} onClick={() => onChange(v)}>{v}</button>)}</div>;
}
export const SKILLS: Opt[] = [{ v: 0, t: "Rookie" }, { v: 1, t: "Veteran" }, { v: 2, t: "Ace" }];
export const SAFETY: Opt[] = [{ v: 0, t: "Realistic crash", title: "Hit something and you lose the jet" }, { v: 1, t: "Auto-GCAS", title: "The jet recovers itself just before the ground" }];

const CATS: [Category | "all", string][] = [["all", "All"], ["coast", "Coast & reef"], ["mountain", "Mountains"], ["desert", "Desert & canyon"], ["exotic", "Polar & exotic"]];
/** Every region as a two-tone card. value -1 is "surprise me"; here is what is on screen now. */
export const Biomes = memo(function Biomes({ value, here, onPick, random = true }: { value: number; here: number; onPick: (v: number) => void; random?: boolean }) {
  const [cat, setCat] = useState<Category | "all">("all");
  return (
    <div className="biomes">
      <div className="chips" role="group" aria-label="Biome category">{CATS.map(([c, t]) => <button key={c} type="button" aria-pressed={c === cat} onClick={() => setCat(c)}>{t}</button>)}</div>
      <div className="biome-grid">
        {random && <button type="button" className="biome dice" aria-pressed={value < 0} onClick={() => onPick(-1)}><Icon n="dice" s={20} /><b>Random biome</b><small>{value < 0 ? BIOME[here].short : "Surprise me"}</small></button>}
        {BIOME.map((b, i) => (cat === "all" || b.cat === cat) && (
          <button key={b.short} type="button" className="biome" aria-pressed={value === i} title={b.name} style={{ "--a": b.sw[0], "--b": b.sw[1] } as CSSProperties} onClick={() => onPick(i)}><b>{b.short}</b><small>{b.climate}</small></button>
        ))}
      </div>
    </div>
  );
});

export const KEYS: [string, string][] = [["Mouse", "Steer"], ["Hold click / Shift", "Afterburner"], ["Click", "Barrel roll"], ["Right-click / F", "Missile"], ["Middle / C", "Cannon"], ["X", "Flares"], ["B", "Airbrake"], ["Wheel", "Throttle"], ["Space", "Change view"], ["M", "Map range"], ["Tab", "Roster"], ["Esc", "Pause"]];
export function Controls({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Controls" onClick={onClose} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="modal-in" onClick={(e) => e.stopPropagation()}>
        <header><h2>Controls</h2><button type="button" className="icon" aria-label="Close" autoFocus onClick={onClose}><Icon n="close" /></button></header>
        <dl>{KEYS.map(([k, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd></div>)}</dl>
        <p>On a phone, put a thumb anywhere on the left to steer. The buttons on the right do the rest.</p>
      </div>
    </div>
  );
}
