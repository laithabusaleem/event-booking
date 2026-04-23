import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const u = await getCurrentUser();
  if (!u || u.role !== "ORGANIZER") {
    return NextResponse.json({ error: "Organizer only" }, { status: 403 });
  }
  const events = await db.event.findMany({ where: { organizerId: u.id }, orderBy: { startsAt: "desc" } });
  return NextResponse.json({ events });
}
