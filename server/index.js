"use strict";
// Patrol relay: room codes, shared world state and 20 Hz fan-out. Nothing else.
// Usage: PORT=8787 node index.js
const http = require("http");
const { WebSocketServer } = require("ws");

const MAX_PLAYERS = 12;
const MAX_ROOMS = 500;
const EMPTY_ROOM_TTL = 60_000; // keep an empty room briefly so drops can reconnect
const BIOMES = 20;
const RATE = 90; // messages per second per client
const BURST = 180;
const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I

/**
 * Attach the relay to an HTTP server.
 * @param {{ server: import("http").Server, path?: string }} opts
 */
function createRelay({ server, path }) {
  /** @type {Map<string, any>} */
  const rooms = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });
  let nextId = 1;

  server.on("upgrade", (req, socket, head) => {
    const url = (req.url || "/").split("?")[0];
    if (path && url !== path) return; // not ours
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  const int = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const cleanName = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
  const cleanCfg = (c = {}, old = {}) => ({
    seed: old.seed ?? int(c.seed, 1, 2147483646, 1 + Math.floor(Math.random() * 1e9)),
    biome: int(c.biomeId ?? c.biome, 0, BIOMES - 1, old.biome ?? 7),
    biomeId: int(c.biomeId ?? c.biome, 0, BIOMES - 1, old.biome ?? 7),
    weather: int(c.weather, 0, 5, old.weather ?? 1),
    weatherAuto: !!(c.weatherAuto ?? old.weatherAuto),
    tod: num(c.tod, 0, 24, old.tod ?? 17.9),
    todAuto: !!(c.todAuto ?? old.todAuto ?? true),
    bots: int(c.bots, 0, 8, old.bots ?? 3),
    skill: int(c.skill, 0, 2, old.skill ?? 1),
  });

  /** Aircraft, paint, trim, glass, burner, loadout and tail number, as small integers; clients map them to what they know. */
  const cleanKit = (k) => (k && typeof k === "object" ? { aircraftId: int(k.aircraftId, 0, 31, 0), liveryId: int(k.liveryId, 0, 31, 0), accentId: int(k.accentId, 0, 31, 0), canopyId: int(k.canopyId, 0, 31, 0), burnerId: int(k.burnerId, 0, 31, 0), specId: int(k.specId, 0, 31, 0), tail: int(k.tail, 0, 99, 7) } : null);
  const card = ({ id, name, accent, kit }) => (kit ? { id, name, accent, kit } : { id, name, accent });

  function newCode() {
    for (let n = 0; n < 50; n++) {
      let s = "";
      for (let i = 0; i < 4; i++) s += CODE[Math.floor(Math.random() * CODE.length)];
      if (!rooms.has(s)) return s;
    }
    return null;
  }
  const send = (ws, m) => { if (ws.readyState === 1) ws.send(typeof m === "string" ? m : JSON.stringify(m)); };
  function cast(room, m, except) {
    const s = typeof m === "string" ? m : JSON.stringify(m);
    for (const p of room.players.values()) {
      // Shed load instead of queueing stale state on slow links.
      if (p.ws !== except && p.ws.readyState === 1 && p.ws.bufferedAmount < 256 * 1024) p.ws.send(s);
    }
  }
  function drop(ws) {
    const { room, id } = ws;
    if (!room) return;
    ws.room = null;
    if (!room.players.delete(id)) return;
    cast(room, { t: "leave", id });
    if (room.host === id) {
      const next = room.players.keys().next();
      room.host = next.done ? 0 : next.value;
      if (room.host) cast(room, { t: "host", id: room.host });
    }
    if (room.players.size === 0) room.emptyAt = Date.now();
  }

  wss.on("connection", (ws) => {
    ws.alive = true;
    ws.tokens = BURST;
    ws.stamp = Date.now();
    ws.on("pong", () => { ws.alive = true; });
    ws.on("error", () => {});
    ws.on("close", () => drop(ws));
    ws.on("message", (buf, binary) => {
      const now = Date.now();
      ws.tokens = Math.min(BURST, ws.tokens + ((now - ws.stamp) / 1000) * RATE);
      ws.stamp = now;
      if (binary || ws.tokens < 1) return;
      ws.tokens -= 1;
      const text = buf.toString();
      // Hot path: state, bot and event frames are forwarded with the sender id prefixed.
      if (ws.room && text.charCodeAt(0) === 91 /* [ */) {
        if (text.startsWith('["b"') && ws.room.host !== ws.id) return; // only the host drives bots
        cast(ws.room, `[${ws.id},${text.slice(1)}`, ws);
        return;
      }
      let m;
      try { m = JSON.parse(text); } catch { return; }
      if (!m || typeof m !== "object") return;
      if (m.t === "hello" && !ws.room) {
        let code = String(m.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
        let room = rooms.get(code);
        if (m.create && !room) {
          if (rooms.size >= MAX_ROOMS) return send(ws, { t: "error", why: "Relay is full. Try again shortly." });
          if (code.length < 4) code = newCode();
          if (!code) return send(ws, { t: "error", why: "Could not allocate a room." });
          room = { code, cfg: cleanCfg(m.cfg), born: now, players: new Map(), host: 0, emptyAt: 0 };
          rooms.set(code, room);
        }
        if (!room) return send(ws, { t: "error", why: `Room ${code || "?"} was not found.` });
        if (room.players.size >= MAX_PLAYERS) return send(ws, { t: "error", why: `Room ${code} is full.` });
        ws.id = nextId++;
        ws.room = room;
        const used = new Set([...room.players.values()].map((p) => p.accent));
        let accent = 0;
        while (used.has(accent) && accent < 11) accent++;
        const names = new Set([...room.players.values()].map((p) => p.name));
        let name = cleanName(m.name) || `VIPER-${accent + 1}`;
        for (let n = 2; names.has(name) && n < 30; n++) name = `${name.replace(/-\d+$/, "").slice(0, 9)}-${n}`;
        const me = { ws, id: ws.id, name, accent, kit: cleanKit(m.kit) };
        room.players.set(ws.id, me);
        room.emptyAt = 0;
        if (!room.host || !room.players.has(room.host)) room.host = ws.id;
        send(ws, { t: "welcome", id: ws.id, room: room.code, cfg: room.cfg, clock: (now - room.born) / 1000, host: room.host, accent, name, players: [...room.players.values()].filter((p) => p.id !== ws.id).map(card) });
        cast(room, { t: "join", ...card(me) }, ws);
      } else if (m.t === "cfg" && ws.room) {
        // Weather, clock and bot changes are shared by the whole room.
        const room = ws.room, clock = (now - room.born) / 1000;
        if (m.cfg && m.cfg.rebase) room.born = now; // restart the phase of auto-cycles
        room.cfg = cleanCfg(m.cfg, room.cfg);
        cast(room, { t: "cfg", cfg: room.cfg, clock: m.cfg && m.cfg.rebase ? 0 : clock, by: ws.id });
      } else if (m.t === "kit" && ws.room) {
        const me = ws.room.players.get(ws.id), kit = cleanKit(m.kit);
        if (me && kit) { me.kit = kit; cast(ws.room, { t: "kit", id: ws.id, kit }, ws); }
      } else if (m.t === "ping") {
        send(ws, { t: "pong", s: m.s, clock: ws.room ? (now - ws.room.born) / 1000 : 0 });
      }
    });
  });

  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { drop(ws); ws.terminate(); continue; }
      ws.alive = false;
      try { ws.ping(); } catch { /* closing */ }
    }
    const now = Date.now();
    for (const [code, room] of rooms) if (room.players.size === 0 && now - room.emptyAt > EMPTY_ROOM_TTL) rooms.delete(code);
  }, 12_000);
  beat.unref?.();
  wss.on("close", () => clearInterval(beat));
  return { wss, rooms };
}

module.exports = { createRelay };

if (require.main === module) {
  const port = Number(process.env.PORT) || 8787;
  let relay = null;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-store" });
    let players = 0;
    for (const r of relay.rooms.values()) players += r.players.size;
    res.end(JSON.stringify({ ok: true, service: "patrol-relay", rooms: relay.rooms.size, players }));
  });
  relay = createRelay({ server });
  server.listen(port, () => console.log(`patrol relay listening on :${port}`));
  const stop = () => { relay.wss.clients.forEach((c) => c.close(1001)); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
