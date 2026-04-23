import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { assertHoldsForCheckout, HoldError } from "@/lib/holds";
import { db } from "@/lib/db";
import { stripe, isStripeConfigured } from "@/lib/stripe";

const bodySchema = z.object({
  holdIds: z.array(z.string()).min(1).max(20),
  sessionKey: z.string().min(8),
});

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env" },
      { status: 503 }
    );
  }
  const u = await getCurrentUser();
  if (!u) {
    return NextResponse.json({ error: "You must be logged in" }, { status: 401 });
  }
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const { holdIds, sessionKey } = parsed.data;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  try {
    const holds = await assertHoldsForCheckout(holdIds, sessionKey);
    const eventId = holds[0]!.eventId;
    for (const h of holds) {
      if (h.eventId !== eventId) {
        return NextResponse.json({ error: "All holds must be for the same event" }, { status: 400 });
      }
    }

    const event = await db.event.findFirst({
      where: { id: eventId, published: true },
    });
    if (!event) {
      return NextResponse.json({ error: "Event not found or not public" }, { status: 404 });
    }

    const lines = await Promise.all(
      holds.map(async (h) => {
        const seat = await db.seat.findFirst({
          where: { id: h.seatId },
          include: { tier: true },
        });
        if (!seat) throw new Error("Seat missing");
        return { seat, tier: seat.tier, hold: h };
      })
    );

    const li = lines.map((l) => {
      const unit = l.tier.priceCents;
      total += unit;
      return {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: unit,
          product_data: { name: `${event.title} — ${l.tier.name} — ${l.seat.label}` },
        },
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: li,
      success_url: `${baseUrl}/orders/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/events/${eventId}?canceled=1`,
      client_reference_id: u.id,
      customer_email: u.email,
      metadata: {
        userId: u.id,
        eventId,
        holdIds: holdIds.join(","),
        sessionKey,
      },
      payment_intent_data: {
        metadata: {
          userId: u.id,
          eventId,
          holdIds: holdIds.join(","),
          sessionKey,
        },
      },
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (e) {
    if (e instanceof HoldError) {
      const m: Record<HoldError["code"], number> = {
        NOT_FOUND: 404,
        EXPIRED: 410,
        INVALID_VERSION: 409,
        SEAT_SOLD: 409,
        SEAT_TAKEN: 409,
        HOLD_CONFLICT: 409,
      };
      return NextResponse.json({ error: e.message, code: e.code }, { status: m[e.code] });
    }
    console.error(e);
    return NextResponse.json({ error: "Could not start checkout" }, { status: 500 });
  }
}
