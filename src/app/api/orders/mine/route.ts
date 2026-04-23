import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const u = await getCurrentUser();
  if (!u) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orders = await db.order.findMany({
    where: { userId: u.id, status: "PAID" },
    orderBy: { createdAt: "desc" },
    include: { event: { select: { title: true, id: true, startsAt: true, venueName: true } }, tickets: { include: { seat: { select: { label: true } }, tier: { select: { name: true } } } } },
  });
  return NextResponse.json({ orders });
}
