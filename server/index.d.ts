import type { Server } from "node:http";
export function createRelay(opts: { server: Server; path?: string }): { wss: unknown; rooms: Map<string, unknown> };
