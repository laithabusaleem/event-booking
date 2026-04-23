import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createSeatHold, extendSeatHold, HoldError } from "@/lib/holds";
import { emitToEvent } from "@/lib/realtime-emit";
import { db } from "@/lib/db";

const createSchema = z
  .object({
    seatId: z.string().optional(),
    sessionKey: z.string().min(8),
    holdId: z.string().optional(),
    expectedVersion: z.number().int().optional(),
  })
  .refine((b) => (b.holdId && b.expectedVersion !== undefined) || b.seatId, { message: "seatId or hold extend pair required" });

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const s = await getSession();
  const { seatId, sessionKey, holdId, expectedVersion } = parsed.data;

  try {
    if (holdId && expectedVersion !== undefined) {
      const h = await extendSeatHold({ holdId, expectedVersion, sessionKey, userId: s?.sub ?? null });
      const seatId = h.seat.id;
      const ev = await db.seat.findFirst({ where: { id: seatId }, select: { eventId: true } });
      if (ev) emitToEvent(ev.eventId, "seat:update", { type: "hold:extend", hold: h, seatId });
      return NextResponse.json(h);
    }
    if (!seatId) return NextResponse.json({ error: "seatId required" }, { status: 400 });
    const h = await createSeatHold({ seatId, sessionKey, userId: s?.sub ?? null });
    const ev = await db.seat.findFirst({ where: { id: seatId }, select: { eventId: true } });
    if (ev) emitToEvent(ev.eventId, "seat:update", { type: "hold", hold: h, seatId });
    return NextResponse.json(h);
  } catch (e) {
    if (e instanceof HoldError) {
      const codeMap: Record<HoldError["code"], number> = {
        SEAT_TAKEN: 409,
        HOLD_CONFLICT: 409,
        NOT_FOUND: 404,
        EXPIRED: 410,
        SEAT_SOLD: 409,
        INVALID_VERSION: 409,
      };
      return NextResponse.json({ error: e.message, code: e.code }, { status: codeMap[e.code] ?? 400 });
    }
    throw e;
  }
}
