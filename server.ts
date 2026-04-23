import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server } from "socket.io";
import { setSocketServer } from "./src/lib/realtime";
import { releaseExpiredHolds } from "./src/lib/holds";
import { HOLD_MS } from "./src/lib/constants";

const dev = process.env.NODE_ENV !== "production";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsed = parse(req.url || "", true);
    void handle(req, res, parsed);
  });

  const path = process.env.NEXT_PUBLIC_SOCKET_PATH || "/api/socket";
  const io = new Server(httpServer, {
    path,
    addTrailingSlash: false,
  });
  setSocketServer(io);
  if (dev) {
    (global as unknown as { _io: typeof io })._io = io;
  }

  const cleanup = setInterval(() => {
    void releaseExpiredHolds();
  }, 15_000);

  io.on("connection", (socket) => {
    socket.on("event:join", (eventId: string) => {
      if (typeof eventId !== "string" || !eventId) return;
      void socket.join(`event:${eventId}`);
    });
    socket.on("event:leave", (eventId: string) => {
      if (typeof eventId !== "string" || !eventId) return;
      void socket.leave(`event:${eventId}`);
    });
    socket.on("hold:tick", (payload: { eventId: string; seatId: string; holdId: string; serverExpiresAt: string }) => {
      if (payload && typeof payload.eventId === "string")
        io.to(`event:${payload.eventId}`).emit("hold:countdown", {
          ...payload,
          holdMs: HOLD_MS,
        });
    });
  });

  httpServer
    .once("error", (e: Error & { code?: string }) => {
      console.error(e);
      if (e.code === "EADDRINUSE") process.exit(1);
    })
    .listen(port, "0.0.0.0", () => {
      console.log(`> Ready on http://localhost:${port} (Socket.IO path ${path})`);
    });

  process.on("beforeExit", () => clearInterval(cleanup));
});
