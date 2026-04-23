import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const event = await db.event.findFirst({
    where: { id: params.id, published: true },
    include: { organizer: { select: { name: true, email: true } }, tiers: { orderBy: { priceCents: "asc" } } },
  });
  if (!event) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ event });
}
