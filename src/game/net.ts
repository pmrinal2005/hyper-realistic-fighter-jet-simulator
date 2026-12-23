// Room transport. One small interface over two backends: the Node relay in
// /server, or a Supabase Realtime channel spoken to directly over WebSocket.
import { MULTIPLAYER_ENDPOINT } from "./config";
import type { WireKit } from "./hangar";

export interface RoomCfg { seed: number; biome: number; /** Same as biome; older relays only know the short name. */ biomeId?: number; weather: number; weatherAuto: boolean; tod: number; todAuto: boolean; bots: number; skill: number; rebase?: boolean }
export interface Peer { id: number; name: string; accent: number; kit?: WireKit }
export interface Welcome { id: number; room: string; cfg: RoomCfg; clock: number; host: number; accent: number; name: string; players: Peer[] }
export type Wire = (string | number)[];
export interface NetHooks {
  welcome(w: Welcome): void;
  join(p: Peer): void;
  leave(id: number): void;
  host(id: number): void;
  cfg(c: RoomCfg, clock: number): void;
  frame(from: number, a: Wire): void;
  clock(c: number): void;
  link(s: "up" | "retry" | "down"): void;
  kit(id: number, k: WireKit): void;
}

/** ?ws= beats the built-in endpoint; with neither, try a relay next to the page. */
export function endpoint(): string {
  const q = new URLSearchParams(location.search).get("ws");
  return q || MULTIPLAYER_ENDPOINT || `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/relay`;
}
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
interface Meta extends Peer { at: number; born: number; cfg: RoomCfg }

export class Net {
  id = 0;
  room = "";
  /** State frames per second this backend can sustain. */
  hz = 20;
  private ws: WebSocket | null = null;
  private want = false;
  private up = false;
  private tries = 0;
  private timers: number[] = [];
  private args: [string, RoomCfg] | null = null; private mine: WireKit | null = null;
  // Supabase only
  private sb: { topic: string; ref: number; me: Meta; peers: Map<number, Meta>; host: number } | null = null;

  constructor(private h: NetHooks) {}

  connect(create: boolean, code: string, name: string, cfg: RoomCfg, kit: WireKit): Promise<Welcome> {
    this.mine = kit; this.want = true; this.tries = 0;
    return this.open(create, code, name, cfg);
  }

  private open(create: boolean, code: string, name: string, cfg: RoomCfg): Promise<Welcome> {
    const url = endpoint(), sb = /^https:\/\/[^|]+\|.+/.test(url);
    this.args = [name, cfg];
    return new Promise((ok, no) => {
      let ws: WebSocket;
      try { ws = new WebSocket(sb ? `${url.split("|")[0].replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(url.split("|")[1])}&vsn=1.0.0` : url); } catch { no(new Error("That relay address is not valid.")); return; }
      this.ws = ws;
      let settled = false;
      // Free Render instances sleep; give a cold start time to answer.
      const cold = /onrender\.com/.test(url), late = window.setTimeout(() => { if (!settled) { settled = true; ws.close(); no(new Error("The relay did not answer. Solo still works.")); } }, cold ? 70000 : 9000);
      const done = (w: Welcome) => {
        if (settled) return;
        settled = true; clearTimeout(late); this.id = w.id; this.room = w.room; this.up = true; this.tries = 0;
        this.every(5000, () => { if (sb) this.sbSend("phoenix", "heartbeat", {}); else ws.send(JSON.stringify({ t: "ping", s: performance.now() })); });
        this.h.link("up"); this.h.welcome(w); ok(w);
      };
      const fail = (why: string) => { if (settled) return; settled = true; clearTimeout(late); this.want = false; ws.close(); no(new Error(why)); };
      ws.onopen = () => { if (sb) this.sbJoin(create, code, name, cfg, done, fail); else ws.send(JSON.stringify({ t: "hello", create, room: code, name, cfg, kit: this.mine })); };
      ws.onmessage = (e) => { const s = String(e.data); if (sb) this.sbMessage(s); else this.relay(s, done, fail); };
      ws.onerror = () => { if (!settled) { settled = true; clearTimeout(late); no(new Error("No multiplayer relay is reachable. Solo still works.")); } };
      ws.onclose = () => { if (this.ws !== ws) return; this.stop(); if (this.up) { this.up = false; this.retry(); } else if (!settled) { settled = true; clearTimeout(late); no(new Error("The relay closed the connection.")); } };
    });
  }

  private relay(s: string, done: (w: Welcome) => void, fail: (why: string) => void): void {
    if (s.charCodeAt(0) === 91) { const a = JSON.parse(s) as Wire; this.h.frame(a[0] as number, a.slice(1)); return; }
    const m = JSON.parse(s) as Record<string, unknown>;
    switch (m.t) {
      case "welcome": done(m as unknown as Welcome); break;
      case "error": fail(String(m.why)); break;
      case "join": this.h.join(m as unknown as Peer); break;
      case "kit": this.h.kit(m.id as number, m.kit as WireKit); break;
      case "leave": this.h.leave(m.id as number); break;
      case "host": this.h.host(m.id as number); break;
      case "cfg": this.h.cfg(m.cfg as RoomCfg, m.clock as number); break;
      case "pong": this.h.clock((m.clock as number) + (performance.now() - (m.s as number)) / 2000); break;
    }
  }

  private retry(): void {
    if (!this.want || !this.args || this.tries >= 9) { this.h.link("down"); return; }
    this.h.link("retry");
    const [name, cfg] = this.args;
    window.setTimeout(() => { if (this.want) this.open(true, this.room, name, cfg).catch(() => this.retry()); }, 600 * 1.55 ** this.tries++);
  }

  send(a: Wire): void {
    const ws = this.ws; if (!ws || ws.readyState !== 1 || !this.up || ws.bufferedAmount > 65536) return;
    if (this.sb) this.sbSend(this.sb.topic, "broadcast", { type: "broadcast", event: "m", payload: { f: this.id, a } });
    else ws.send(JSON.stringify(a));
  }
  /** Tells the room what we fly: a record for whoever joins later, and a compact frame that also gets through relays that know nothing of kits. */
  kit(k: WireKit): void {
    this.mine = k; if (this.sb) { this.sb.me.kit = k; this.sbSend(this.sb.topic, "presence", { type: "presence", event: "track", payload: this.sb.me }); } else if (this.up && this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: "kit", kit: k }));
    this.send(["k", k.aircraftId, k.liveryId, k.accentId, k.canopyId, k.burnerId, k.specId, k.tail]);
  }
  setCfg(c: Partial<RoomCfg>): void {
    if (this.args) this.args[1] = { ...this.args[1], ...c };
    if (this.sb) {
      const s = this.sb, host = s.peers.get(s.host) ?? s.me; host.cfg = { ...host.cfg, ...c }; if (c.rebase) host.born = Date.now();
      this.sbSend(s.topic, "broadcast", { type: "broadcast", event: "c", payload: { cfg: host.cfg, born: host.born } });
      this.h.cfg(host.cfg, (Date.now() - host.born) / 1000);
    } else this.ws?.send(JSON.stringify({ t: "cfg", cfg: c }));
  }
  close(): void { this.want = false; this.up = false; this.stop(); const w = this.ws; this.ws = null; this.sb = null; w?.close(); }
  private every(ms: number, f: () => void): void { this.timers.push(window.setInterval(() => { if (this.ws?.readyState === 1) f(); }, ms)); }
  private stop(): void { for (const t of this.timers) clearInterval(t); this.timers = []; }

  // ── Supabase Realtime: Phoenix channel with broadcast and presence ─────────
  private sbSend(topic: string, event: string, payload: unknown): void { const n = String(this.sb ? ++this.sb.ref : 1); this.ws?.send(JSON.stringify({ topic, event, payload, ref: n, join_ref: "1" })); }
  private sbJoin(create: boolean, code: string, name: string, cfg: RoomCfg, done: (w: Welcome) => void, fail: (why: string) => void): void {
    if (code.length < 4) { code = ""; for (let i = 0; i < 4; i++) code += ALPHA[(Math.random() * ALPHA.length) | 0]; }
    const id = 1 + ((Math.random() * 1e9) | 0), now = Date.now(), me: Meta = { id, name: name || "VIPER-1", accent: 0, at: now, born: now, cfg, kit: this.mine ?? undefined };
    this.hz = 10; this.sb = { topic: `realtime:patrol:${code}`, ref: 0, me, peers: new Map(), host: id };
    const s = this.sb;
    this.sbSend(s.topic, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: String(id) }, postgres_changes: [] } });
    // presence arrives right after the join; the earliest peer owns the shared world
    window.setTimeout(() => {
      const all = [...s.peers.values()].filter((p) => p.id !== id).sort((a, b) => a.at - b.at);
      if (!all.length && !create) { fail(`Room ${code} was not found.`); return; }
      if (all.length >= 12) { fail(`Room ${code} is full.`); return; }
      const used = new Set(all.map((p) => p.accent)); while (used.has(me.accent) && me.accent < 11) me.accent++;
      if (all[0]) { me.cfg = all[0].cfg; me.born = all[0].born; s.host = all[0].id; }
      if (!name) me.name = `VIPER-${me.accent + 1}`;
      this.sbSend(s.topic, "presence", { type: "presence", event: "track", payload: me });
      done({ id, room: code, cfg: me.cfg, clock: (Date.now() - me.born) / 1000, host: s.host, accent: me.accent, name: me.name, players: all });
    }, 1300);
  }
  private sbMessage(raw: string): void {
    const s = this.sb, m = JSON.parse(raw) as { event: string; payload: Record<string, unknown> }; if (!s) return;
    const metas = (o: unknown) => Object.values((o ?? {}) as Record<string, { metas?: Meta[] }>).flatMap((v) => v.metas ?? []);
    if (m.event === "broadcast") {
      const b = m.payload as { event: string; payload: { f: number; a: Wire; cfg: RoomCfg; born: number } };
      if (b.event === "m") this.h.frame(b.payload.f, b.payload.a);
      else if (b.event === "c") { const host = s.peers.get(s.host) ?? s.me; host.cfg = b.payload.cfg; host.born = b.payload.born; s.me.cfg = b.payload.cfg; s.me.born = b.payload.born; this.h.cfg(b.payload.cfg, (Date.now() - b.payload.born) / 1000); }
    } else if (m.event === "presence_state") for (const p of metas(m.payload)) s.peers.set(p.id, p);
    else if (m.event === "presence_diff") {
      for (const p of metas(m.payload.joins)) { const fresh = !s.peers.has(p.id); s.peers.set(p.id, p); if (this.up && fresh && p.id !== this.id) this.h.join(p); }
      for (const p of metas(m.payload.leaves)) {
        if (p.id === this.id) continue;
        s.peers.delete(p.id); this.h.leave(p.id);
        if (p.id === s.host) { const n = [...s.peers.values(), s.me].sort((a, b) => a.at - b.at)[0]; s.host = n.id; this.h.host(n.id); }
      }
    }
  }
}
