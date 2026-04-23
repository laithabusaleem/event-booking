import { OrderStatus, SeatStatus } from "@prisma/client";
import { db } from "./db";
import { randomBytes } from "crypto";
import { emitToEvent } from "./realtime-emit";
import { HoldError } from "./holds";

function qr() {
  return randomBytes(24).toString("hex");
}

export type FulfillResult = { orderId: string; eventId: string };

/**
 * After Stripe success: mark seats sold, create order + tickets, remove holds. All in one transaction.
 */
export async function fulfillPaidOrderFromHolds(input: {
  holdIds: string[];
  userId: string;
  sessionKey: string;
  stripeSessionId: string;
  stripePaymentId?: string;
}): Promise<FulfillResult> {
  const { holdIds, userId, sessionKey, stripeSessionId, stripePaymentId } = input;

  const res = await db.$transaction(
    async (tx) => {
      const now = new Date();
      const holds = await tx.seatHold.findMany({
        where: { id: { in: holdIds } },
        include: { seat: { include: { tier: true, event: true } } },
      });
      if (holds.length !== holdIds.length) {
        throw new HoldError("Holds not found", "NOT_FOUND");
      }
      for (const h of holds) {
        if (h.sessionKey !== sessionKey) throw new HoldError("Session mismatch on holds", "INVALID_VERSION");
        if (h.expiresAt <= now) throw new HoldError("Hold expired", "EXPIRED");
      }

      const eventId = holds[0]!.eventId;
      for (const h of holds) {
        if (h.eventId !== eventId) throw new Error("Mixed events in one checkout");
        if (h.seat.status !== SeatStatus.HELD) {
          throw new Error("Seat is not in held state");
        }
      }

      const items: { tierId: string; seatId: string; priceCents: number; holdId: string }[] = [];
      let totalCents = 0;
      for (const h of holds) {
        const p = h.seat.tier.priceCents;
        totalCents += p;
        items.push({ tierId: h.seat.tierId, seatId: h.seatId, priceCents: p, holdId: h.id });
      }

      const order = await tx.order.create({
        data: {
          eventId,
          userId,
          status: OrderStatus.PAID,
          totalCents,
          stripeSessionId,
          stripePaymentId,
        },
      });

      for (const it of items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            tierId: it.tierId,
            seatId: it.seatId,
            priceCents: it.priceCents,
            holdId: it.holdId,
          },
        });
        await tx.ticket.create({
          data: {
            eventId,
            orderId: order.id,
            tierId: it.tierId,
            seatId: it.seatId,
            qrToken: qr(),
          },
        });
      }

      for (const h of holds) {
        const seat = await tx.seat.findUniqueOrThrow({ where: { id: h.seatId } });
        const sUp = await tx.seat.updateMany({
          where: { id: seat.id, version: seat.version, status: SeatStatus.HELD },
          data: { status: SeatStatus.SOLD, version: { increment: 1 } },
        });
        if (sUp.count === 0) {
          throw new Error("Could not mark seat sold (concurrent change)");
        }
        const d = await tx.seatHold.deleteMany({ where: { id: h.id, version: h.version } });
        if (d.count === 0) {
          throw new Error("Could not clear hold (concurrent change)");
        }
      }

      return { orderId: order.id, eventId };
    },
    { maxWait: 10_000, timeout: 30_000 }
  );

  emitToEvent(res.eventId, "seat:update", { type: "purchased", orderId: res.orderId });
  return res;
}
