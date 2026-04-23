import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const event = await db.event.findFirst({ where: { id: params.id, published: true } });
  if (!event) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const rows = await db.seat.findMany({
    where: { eventId: params.id },
    orderBy: [{ row: "asc" }, { col: "asc" }],
    include: { tier: { select: { name: true, color: true, priceCents: true, id: true } }, hold: { select: { id: true, expiresAt: true } } },
  });
  const seats = rows.map((s) => {
    const { hold, ...rest } = s;
    return { ...rest, hasHold: Boolean(hold), holdId: hold?.id ?? null, holdExpiresAt: hold?.expiresAt.toISOString() ?? null };
  });
  return NextResponse.json({ seats, map: JSON.parse(event.venueMapJson || "{}") });
}
