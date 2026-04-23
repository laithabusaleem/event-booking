import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { OrderStatus } from "@prisma/client";

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u || u.role !== "ORGANIZER") {
    return NextResponse.json({ error: "Organizer only" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const eventId = searchParams.get("eventId");
  if (!eventId) {
    return NextResponse.json({ error: "eventId required" }, { status: 400 });
  }
  const ev = await db.event.findFirst({ where: { id: eventId, organizerId: u.id } });
  if (!ev) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const [paidOrders, totalTickets, usedTickets, byTier, revenueAgg] = await Promise.all([
    db.order.findMany({ where: { eventId, status: OrderStatus.PAID } }),
    db.ticket.count({ where: { eventId } }),
    db.ticket.count({ where: { eventId, usedAt: { not: null } } }),
    db.ticket.groupBy({
      by: ["tierId"],
      where: { eventId },
      _count: { _all: true },
    }),
    db.order.aggregate({ where: { eventId, status: OrderStatus.PAID }, _sum: { totalCents: true } }),
  ]);

  const tiers = await db.ticketTier.findMany({ where: { eventId } });
  const tierName = (id: string) => tiers.find((t) => t.id === id)?.name ?? id;

  return NextResponse.json({
    event: { id: ev.id, title: ev.title, startsAt: ev.startsAt },
    revenueCents: revenueAgg._sum.totalCents ?? 0,
    orderCount: paidOrders.length,
    ticketsTotal: totalTickets,
    ticketsCheckedIn: usedTickets,
    attendanceRate: totalTickets ? usedTickets / totalTickets : 0,
    byTier: byTier.map((b) => ({ tier: tierName(b.tierId), count: b._count._all })),
  });
}
