import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { releaseSeatHold, HoldError } from "@/lib/holds";
import { emitToEvent } from "@/lib/realtime-emit";

const bodySchema = z.object({
  seatId: z.string(),
  sessionKey: z.string().min(8),
});

/** Release a hold for a session without the client holding an optimistic `version` (re-reads server version). */
export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const h = await db.seatHold.findFirst({ where: { sessionKey: parsed.data.sessionKey, seatId: parsed.data.seatId } });
  if (!h) {
    return NextResponse.json({ error: "No active hold" }, { status: 404 });
  }
  try {
    const r = await releaseSeatHold({ holdId: h.id, expectedVersion: h.version, sessionKey: parsed.data.sessionKey });
    if (r.ok) {
      emitToEvent(h.eventId, "seat:update", { type: "release", holdId: h.id, seatId: h.seatId });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Could not release", reason: r.reason }, { status: 409 });
  } catch (e) {
    if (e instanceof HoldError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    throw e;
  }
}
