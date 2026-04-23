"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (typeof window === "undefined") {
    return null as unknown as Socket;
  }
  if (!socket) {
    const path = process.env.NEXT_PUBLIC_SOCKET_PATH || "/api/socket";
    socket = io({ path, transports: ["websocket", "polling"] });
  }
  return socket;
}

export function joinEventRoom(eventId: string) {
  getSocket().emit("event:join", eventId);
}

export function leaveEventRoom(eventId: string) {
  getSocket().emit("event:leave", eventId);
}
