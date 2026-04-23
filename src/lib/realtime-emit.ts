import { getSocketServer } from "./realtime";

export function emitToEvent(eventId: string, event: string, data: unknown) {
  getSocketServer()?.to(`event:${eventId}`).emit(event, data);
}
