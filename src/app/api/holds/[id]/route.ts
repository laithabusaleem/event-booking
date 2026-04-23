import { NextResponse } from "next/server";
import { z } from "zod";
import { releaseSeatHold, HoldError } from "@/lib/holds";
import { db } from "@/lib/db";
import { emitToEvent } from "@/lib/realtime-emit";

const delSchema = z.object({
  sessionKey: z.string().min(8),
  expectedVersion: z.number().int(),
});

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const json = await req.json().catch(() => null);
  const parsed = delSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const { sessionKey, expectedVersion } = parsed.data;
  const hold = await db.seatHold.findUnique({ where: { id: params.id } });
  if (!hold) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const eventId = hold.eventId;
  try {
    const r = await releaseSeatHold({ holdId: params.id, expectedVersion, sessionKey });
    if (r.ok) {
      emitToEvent(eventId, "seat:update", { type: "release", holdId: hold.id, seatId: hold.seatId });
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
