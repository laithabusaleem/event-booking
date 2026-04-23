import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const bodySchema = z.object({ qrToken: z.string().min(10) });

export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const ticket = await db.ticket.findFirst({
    where: { qrToken: parsed.data.qrToken },
    include: { event: true, seat: { select: { label: true } } },
  });
  if (!ticket) {
    return NextResponse.json({ error: "Invalid ticket" }, { status: 404 });
  }
  if (ticket.event.organizerId !== u.id) {
    return NextResponse.json({ error: "Not your event" }, { status: 403 });
  }
  if (ticket.usedAt) {
    return NextResponse.json({ error: "Already checked in", usedAt: ticket.usedAt, ticketId: ticket.id }, { status: 409 });
  }
  const t = await db.ticket.update({
    where: { id: ticket.id },
    data: { usedAt: new Date(), checkedInById: u.id },
  });
  return NextResponse.json({ ok: true, seatId: ticket.seatId, seatLabel: ticket.seat.label, usedAt: t.usedAt, eventTitle: ticket.event.title });
}
