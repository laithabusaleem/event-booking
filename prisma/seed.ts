import { PrismaClient, UserRole } from "@prisma/client";
import { hash, genSalt } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const salt = await genSalt(10);
  const passwordHash = await hash("organizer123", salt);
  const org = await prisma.user.upsert({
    where: { email: "organizer@example.com" },
    update: {},
    create: {
      email: "organizer@example.com",
      passwordHash,
      name: "Demo Organizer",
      role: UserRole.ORGANIZER,
    },
  });

  const existing = await prisma.event.findFirst({ where: { title: { startsWith: "Jazz" } } });
  if (existing) {
    console.log("Seed: demo event already exists, skipping");
    return;
  }

  const start = new Date();
  start.setDate(start.getDate() + 14);
  const end = new Date(start);
  end.setHours(end.getHours() + 3);

  const map = { rows: 6, cols: 10, sections: 2, seatMeta: {} as Record<string, { section: string; tierIndex: number }> };

  const event = await prisma.event.create({
    data: {
      title: "Jazz Night at the Park",
      description: "A relaxed evening of live jazz and community.",
      imageUrl: "https://images.unsplash.com/photo-1415201364744-95cc49ce2d0a?w=800",
      startsAt: start,
      endsAt: end,
      venueName: "Riverside Amphitheater",
      venueAddress: "100 Map St",
      city: "Austin",
      category: "Music",
      published: true,
      venueMapJson: JSON.stringify(map),
      organizerId: org.id,
    },
  });

  const vip = await prisma.ticketTier.create({
    data: { eventId: event.id, name: "VIP (left)", priceCents: 3500, color: "#7c3aed" },
  });
  const std = await prisma.ticketTier.create({
    data: { eventId: event.id, name: "Standard (right)", priceCents: 1800, color: "#0d9488" },
  });
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 10; c++) {
      const tier = c < 5 ? vip : std;
      const key = `${r},${c}`;
      map.seatMeta[key] = { section: c < 5 ? "A" : "B", tierIndex: c < 5 ? 0 : 1 };
      const label = `${String.fromCharCode(65 + r)}${c + 1}`;
      await prisma.seat.create({
        data: {
          eventId: event.id,
          row: r,
          col: c,
          label,
          section: c < 5 ? "A" : "B",
          tierId: tier.id,
        },
      });
    }
  }
  await prisma.event.update({ where: { id: event.id }, data: { venueMapJson: JSON.stringify(map) } });

  console.log("Seeded org:", org.email, "/ organizer123");
  console.log("Seeded event:", event.id);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    void prisma.$disconnect();
    process.exit(1);
  });
