import { EventEmitter } from "node:events";
import { Server } from "node:http";
import { createRelay } from "../server/index.js";

/** Routes WebSocket upgrades for /relay to the relay and leaves every other upgrade alone. */
export function mountRelay(): void {
  const g = globalThis as typeof globalThis & { __patrolRelay?: boolean };
  if (g.__patrolRelay) return;
  g.__patrolRelay = true;
  const bus = new EventEmitter();
  createRelay({ server: bus as unknown as Server, path: "/relay" });
  const emit = Server.prototype.emit;
  Server.prototype.emit = function (this: Server, event: string | symbol, ...args: unknown[]) {
    if (event === "upgrade" && String((args[0] as { url?: string }).url ?? "").split("?")[0] === "/relay") return bus.emit("upgrade", ...args);
    return Reflect.apply(emit, this, [event, ...args]) as boolean;
  } as typeof emit;
}
