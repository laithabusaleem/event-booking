import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";
import { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const city = (searchParams.get("city") || "").trim();
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const category = (searchParams.get("category") || "").trim();

  const where: Prisma.EventWhereInput = { published: true };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { venueName: { contains: q, mode: "insensitive" } },
    ];
  }
  if (city) {
    where.city = { contains: city, mode: "insensitive" };
  }
  if (category) {
    where.category = { contains: category, mode: "insensitive" };
  }
  if (from) {
    const d = new Date(from);
    if (!Number.isNaN(d.getTime())) where.startsAt = { gte: d };
  }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) {
      where.startsAt = { ...(where.startsAt as object), lte: d };
    }
  }

  const events = await db.event.findMany({
    where,
    orderBy: { startsAt: "asc" },
    include: { organizer: { select: { name: true } }, _count: { select: { seats: true } } },
  });

  return NextResponse.json({ events });
}

const createBody = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  imageUrl: z.string().default(""),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  venueName: z.string().min(1),
  venueAddress: z.string().optional(),
  city: z.string().optional(),
  category: z.string().optional(),
  published: z.boolean().optional(),
  rows: z.number().int().min(1).max(40),
  cols: z.number().int().min(1).max(50),
  tiers: z
    .array(
      z.object({
        name: z.string().min(1),
        priceCents: z.number().int().min(0),
        color: z.string().optional(),
      })
    )
    .min(1)
    .max(8),
});

export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u || u.role !== "ORGANIZER") {
    return NextResponse.json({ error: "Organizer only" }, { status: 403 });
  }
  const json = await req.json().catch(() => null);
  const parsed = createBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", details: parsed.error.flatten() }, { status: 400 });
  }
  const b = parsed.data;
  const map = { rows: b.rows, cols: b.cols, sections: 2, seatMeta: {} as Record<string, { section: string; tierIndex: number }> };

  const result = await db.$transaction(async (tx) => {
    const event = await tx.event.create({
      data: {
        title: b.title,
        description: b.description ?? "",
        imageUrl: b.imageUrl || "",
        startsAt: new Date(b.startsAt),
        endsAt: new Date(b.endsAt),
        venueName: b.venueName,
        venueAddress: b.venueAddress ?? "",
        city: b.city ?? "",
        category: b.category ?? "",
        published: b.published ?? true,
        venueMapJson: JSON.stringify(map),
        organizerId: u.id,
      },
    });
    const tiers = await Promise.all(
      b.tiers.map((t) =>
        tx.ticketTier.create({
          data: {
            eventId: event.id,
            name: t.name,
            priceCents: t.priceCents,
            color: t.color ?? "#6366f1",
          },
        })
      )
    );
    for (let r = 0; r < b.rows; r++) {
      for (let c = 0; c < b.cols; c++) {
        const tierIndex = c < b.cols / 2 ? 0 : Math.min(1, tiers.length - 1);
        const tier = tiers[tierIndex]!;
        const key = `${r},${c}`;
        map.seatMeta[key] = { section: tierIndex === 0 ? "A" : "B", tierIndex };
        const label = `${String.fromCharCode(65 + r)}${c + 1}`;
        await tx.seat.create({
          data: {
            eventId: event.id,
            row: r,
            col: c,
            label,
            section: tierIndex === 0 ? "A" : "B",
            status: "AVAILABLE",
            tierId: tier.id,
            version: 0,
          },
        });
      }
    }
    await tx.event.update({ where: { id: event.id }, data: { venueMapJson: JSON.stringify(map) } });
    return { id: event.id };
  });

  return NextResponse.json({ id: result.id });
}
