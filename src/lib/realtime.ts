import type { Server } from "socket.io";

const g = globalThis as unknown as { __io: Server | undefined };

export function setSocketServer(io: Server) {
  g.__io = io;
}

export function getSocketServer(): Server | null {
  return g.__io ?? null;
}
