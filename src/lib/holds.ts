import { SeatStatus } from "@prisma/client";
import { db } from "./db";
import { HOLD_MS } from "./constants";

export class HoldError extends Error {
  constructor(
    message: string,
    public code: "SEAT_TAKEN" | "HOLD_CONFLICT" | "NOT_FOUND" | "EXPIRED" | "SEAT_SOLD" | "INVALID_VERSION"
  ) {
    super(message);
    this.name = "HoldError";
  }
}

type Tx = Prisma.TransactionClient;

export type HoldResult = {
  holdId: string;
  version: number;
  expiresAt: Date;
  seat: {
    id: string;
    version: number;
    status: SeatStatus;
    row: number;
    col: number;
    label: string;
    tier: { name: string; priceCents: number; color: string };
  };
};

function mapSeat(seat: { id: string; version: number; status: SeatStatus; row: number; col: number; label: string; tier: { name: string; priceCents: number; color: string } }): HoldResult["seat"] {
  return {
    id: seat.id,
    version: seat.version,
    status: seat.status,
    row: seat.row,
    col: seat.col,
    label: seat.label,
    tier: { name: seat.tier.name, priceCents: seat.tier.priceCents, color: seat.tier.color },
  };
}

/**
 * Create or refresh a hold for a seat (same session: extends TTL; optimistic `Seat.version` + `SeatHold.version`).
 */
export async function createSeatHold(params: { seatId: string; sessionKey: string; userId: string | null }): Promise<HoldResult> {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const seat = await tx.seat.findFirst({
      where: { id: params.seatId },
      include: { tier: true, hold: true },
    });
    if (!seat) throw new HoldError("Seat not found", "NOT_FOUND");
    if (seat.status === SeatStatus.SOLD) throw new HoldError("Seat is sold", "SEAT_SOLD");

    const existing = seat.hold;
    if (existing) {
      if (existing.expiresAt > now) {
        if (existing.sessionKey === params.sessionKey) {
          return refreshHoldInTx(tx, existing.id, existing.version, params.userId, params.sessionKey);
        }
        throw new HoldError("Seat is held by another session", "SEAT_TAKEN");
      }
      // Expired — release in-tx
      await hardDeleteHold(tx, existing);
    }

    if (seat.status === SeatStatus.HELD && !existing) {
      // Orphan: seat marked held but no hold row
      await tx.seat.update({ where: { id: seat.id, version: seat.version }, data: { status: SeatStatus.AVAILABLE, version: { increment: 1 } } });
    }

    const seat2 = await tx.seat.findFirst({ where: { id: params.seatId }, include: { tier: true, hold: true } });
    if (!seat2) throw new HoldError("Seat not found", "NOT_FOUND");
    if (seat2.hold) throw new HoldError("Seat is held", "SEAT_TAKEN");
    if (seat2.status !== SeatStatus.AVAILABLE) throw new HoldError("Seat not available", "SEAT_TAKEN");

    const up = await tx.seat.updateMany({
      where: { id: seat2.id, version: seat2.version, status: SeatStatus.AVAILABLE },
      data: { status: SeatStatus.HELD, version: { increment: 1 } },
    });
    if (up.count === 0) throw new HoldError("Concurrent update on seat", "HOLD_CONFLICT");

    const expiresAt = new Date(Date.now() + HOLD_MS);
    const hold = await tx.seatHold.create({
      data: {
        seatId: seat2.id,
        eventId: seat2.eventId,
        sessionKey: params.sessionKey,
        userId: params.userId,
        expiresAt,
        version: 1,
      },
    });

    const s = await tx.seat.findUniqueOrThrow({ where: { id: seat2.id }, include: { tier: true } });
    return { holdId: hold.id, version: hold.version, expiresAt: hold.expiresAt, seat: mapSeat(s) };
  });
}

async function hardDeleteHold(tx: Tx, hold: { id: string; version: number; seatId: string }) {
  const seat = await tx.seat.findUnique({ where: { id: hold.seatId } });
  await tx.seatHold.deleteMany({ where: { id: hold.id, version: hold.version } });
  if (seat && seat.status === SeatStatus.HELD) {
    await tx.seat.updateMany({
      where: { id: seat.id, version: seat.version, status: SeatStatus.HELD },
      data: { status: SeatStatus.AVAILABLE, version: { increment: 1 } },
    });
  }
}

async function refreshHoldInTx(
  tx: Tx,
  holdId: string,
  expectedVersion: number,
  userId: string | null,
  sessionKey: string
): Promise<HoldResult> {
  const now = new Date();
  const expiresAt = new Date(Date.now() + HOLD_MS);
  const u = await tx.seatHold.updateMany({
    where: { id: holdId, version: expectedVersion, sessionKey, expiresAt: { gt: now } },
    data: { expiresAt, version: { increment: 1 }, userId, updatedAt: new Date() },
  });
  if (u.count === 0) {
    const h = await tx.seatHold.findUnique({ where: { id: holdId } });
    if (!h) throw new HoldError("Hold not found", "NOT_FOUND");
    if (h.expiresAt <= new Date()) throw new HoldError("Hold expired", "EXPIRED");
    throw new HoldError("Optimistic lock failed on hold (extend)", "INVALID_VERSION");
  }
  const hold = await tx.seatHold.findUniqueOrThrow({ where: { id: holdId } });
  const seat = await tx.seat.findUniqueOrThrow({ where: { id: hold.seatId }, include: { tier: true } });
  return { holdId: hold.id, version: hold.version, expiresAt: hold.expiresAt, seat: mapSeat(seat) };
}

/** Extend TTL (client must pass latest `version`) */
export async function extendSeatHold(params: { holdId: string; expectedVersion: number; sessionKey: string; userId: string | null }) {
  return db.$transaction((tx) => refreshHoldInTx(tx, params.holdId, params.expectedVersion, params.userId, params.sessionKey));
}

export async function releaseSeatHold(params: { holdId: string; expectedVersion: number; sessionKey: string }) {
  return db.$transaction(async (tx) => {
    const h = await tx.seatHold.findFirst({ where: { id: params.holdId, version: params.expectedVersion, sessionKey: params.sessionKey } });
    if (!h) {
      if (await tx.seatHold.findUnique({ where: { id: params.holdId } })) {
        return { ok: false as const, reason: "INVALID_VERSION" as const };
      }
      return { ok: false as const, reason: "NOT_FOUND" as const };
    }
    await hardDeleteHold(tx, h);
    return { ok: true as const };
  });
}

export async function releaseExpiredHolds() {
  const now = new Date();
  const expired = await db.seatHold.findMany({ where: { expiresAt: { lt: now } } });
  for (const h of expired) {
    await db.$transaction((tx) => hardDeleteHold(tx, h));
  }
  return { released: expired.length };
}

/** Verify holds belong to session and are valid for checkout */
export async function assertHoldsForCheckout(holdIds: string[], sessionKey: string) {
  const now = new Date();
  const holds = await db.seatHold.findMany({ where: { id: { in: holdIds } } });
  if (holds.length !== holdIds.length) throw new HoldError("Not all holds found", "NOT_FOUND");
  for (const h of holds) {
    if (h.sessionKey !== sessionKey) throw new HoldError("Hold session mismatch", "INVALID_VERSION");
    if (h.expiresAt <= now) throw new HoldError("Hold expired", "EXPIRED");
  }
  return holds;
}
