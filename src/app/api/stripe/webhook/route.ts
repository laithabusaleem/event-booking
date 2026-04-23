import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { fulfillPaidOrderFromHolds } from "@/lib/fulfill-order";
import { db } from "@/lib/db";
import { HoldError } from "@/lib/holds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }
  const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!whSecret) {
    return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET missing" }, { status: 500 });
  }

  const body = await req.text();
  const h = (await headers()).get("stripe-signature");
  if (!h) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event: ReturnType<typeof stripe.webhooks.constructEvent>;
  try {
    event = stripe.webhooks.constructEvent(body, h, whSecret);
  } catch (err) {
    console.error("Stripe webhook verify failed", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as { id: string; payment_intent: string | null; metadata: Record<string, string> };
    const existing = await db.order.findFirst({ where: { stripeSessionId: session.id } });
    if (existing) {
      return NextResponse.json({ received: true, duplicate: true });
    }
    const userId = session.metadata.userId;
    const eventId = session.metadata.eventId;
    const holdIds = (session.metadata.holdIds || "").split(",").filter(Boolean);
    const sessionKey = session.metadata.sessionKey;
    if (!userId || !eventId || !sessionKey || holdIds.length === 0) {
      console.error("Missing webhook metadata", session.metadata);
      return NextResponse.json({ error: "Bad metadata" }, { status: 400 });
    }
    try {
      await fulfillPaidOrderFromHolds({
        userId,
        holdIds,
        sessionKey,
        stripeSessionId: session.id,
        stripePaymentId: session.payment_intent || undefined,
      });
    } catch (e) {
      if (e instanceof HoldError) {
        console.error("Fulfillment failed (holds)", e.code, e.message);
        return NextResponse.json({ error: e.message }, { status: 409 });
      }
      console.error(e);
      return NextResponse.json({ error: "Fulfillment failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
