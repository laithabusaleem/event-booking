"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getClientSessionKey } from "@/lib/client-session";
import { getSocket, joinEventRoom, leaveEventRoom } from "@/lib/socket-client";
import { formatDistanceToNow } from "date-fns";
import { HOLD_MS } from "@/lib/constants";

type SeatRow = {
  id: string;
  row: number;
  col: number;
  label: string;
  section: string;
  status: "AVAILABLE" | "HELD" | "SOLD";
  hasHold: boolean;
  holdId: string | null;
  holdExpiresAt: string | null;
  tier: { name: string; color: string; priceCents: number; id: string };
  version: number;
};

type HoldCart = { holdId: string; version: number; seatId: string; expiresAt: string; label: string; priceCents: number };

export function EventRoom({ id }: { id: string }) {
  const [event, setEvent] = useState<{ title: string; venueName: string; startsAt: string; description: string; imageUrl: string; tiers: { name: string; priceCents: number; color: string }[] } | null>(null);
  const [seats, setSeats] = useState<SeatRow[] | null>(null);
  const [user, setUser] = useState<{ id: string; email: string } | null | undefined>(undefined);
  const [cart, setCart] = useState<HoldCart[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [eRes, sRes, uRes] = await Promise.all([
      fetch(`/api/events/${id}`).then((r) => r.json()),
      fetch(`/api/events/${id}/seats`).then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ]);
    if (eRes.error) {
      setError(eRes.error);
      setLoading(false);
      return;
    }
    setEvent(eRes.event);
    setSeats(sRes.seats);
    setUser(uRes.user);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!seats) return;
    setCart((prev) => prev.filter((c) => seats.find((s) => s.id === c.seatId)?.holdId === c.holdId));
  }, [seats]);

  useEffect(() => {
    const sk = getClientSessionKey();
    if (!sk) return;
    joinEventRoom(id);
    const s = getSocket();
    const on = () => void load();
    s.on("seat:update", on);
    return () => {
      s.off("seat:update", on);
      leaveEventRoom(id);
    };
  }, [id, load]);

  async function onSeatClick(seat: SeatRow) {
    const sessionKey = getClientSessionKey();
    if (!sessionKey) return;
    if (seat.status === "SOLD") return;
    setError(null);
    const inCart = cart.find((c) => c.seatId === seat.id);
    if (inCart) {
      try {
        const r = await fetch("/api/holds/release-by-seat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seatId: seat.id, sessionKey }),
        });
        if (r.ok) {
          setCart((c) => c.filter((x) => x.seatId !== seat.id));
        } else {
          setError("Could not release hold");
        }
        await load();
      } catch {
        setError("Network error");
      }
      return;
    }
    if (seat.hasHold) {
      setError("Seat is temporarily held. Try when the timer runs out (up to 8 min).");
      return;
    }
    try {
      const r = await fetch("/api/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seatId: seat.id, sessionKey }),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error || "Could not hold seat");
        return;
      }
      setCart((c) => [
        ...c.filter((x) => x.seatId !== seat.id),
        {
          holdId: j.holdId,
          version: j.version,
          seatId: seat.id,
          expiresAt: j.expiresAt,
          label: j.seat.label,
          priceCents: j.seat.tier.priceCents,
        },
      ]);
      await load();
    } catch {
      setError("Network error");
    }
  }

  async function checkout() {
    if (!user) {
      window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname);
      return;
    }
    const sk = getClientSessionKey();
    if (!sk || cart.length === 0) return;
    setError(null);
    const r = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holdIds: cart.map((c) => c.holdId), sessionKey: sk }),
    });
    const j = await r.json();
    if (!r.ok) {
      setError(j.error || "Checkout failed");
      return;
    }
    if (j.url) {
      window.location.href = j.url;
    }
  }

  if (loading || !event || !seats) {
    return <p className="p-6 text-slate-600">Loading…</p>;
  }
  if (error && !seats) {
    return <p className="p-6 text-red-600">{error}</p>;
  }

  const maxR = Math.max(...seats.map((s) => s.row), 0) + 1;
  const maxC = Math.max(...seats.map((s) => s.col), 0) + 1;
  const grid: (SeatRow | null)[][] = Array.from({ length: maxR }, () => Array(maxC).fill(null));
  for (const s of seats) {
    grid[s.row]![s.col] = s;
  }

  const totalCents = cart.reduce((a, c) => a + c.priceCents, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap gap-4">
        {event.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.imageUrl} alt="" className="h-40 w-64 rounded-lg object-cover" />
        ) : null}
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{event.title}</h1>
          <p className="text-slate-600">
            {event.venueName} · {new Date(event.startsAt).toLocaleString()}
          </p>
          <p className="mt-2 text-sm text-slate-500 line-clamp-3">{event.description}</p>
        </div>
      </div>
      {error && <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{error}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <span className="font-medium">Key:</span>
        {event.tiers.map((t) => (
          <span key={t.name} className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded" style={{ background: t.color }} />
            {t.name} — ${(t.priceCents / 100).toFixed(2)}
          </span>
        ))}
        <span className="ml-2 text-xs text-slate-500">Holds are shared in real time (8 min, optimistic locking).</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-2 text-sm font-medium text-slate-700">Stage / Screen</p>
        <div className="mb-2 flex justify-center text-xs text-slate-500">— front —</div>
        <div className="grid gap-1" style={{ gridTemplateRows: `repeat(${maxR}, minmax(0, 1fr))` }}>
          {grid.map((row, ri) => (
            <div key={ri} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${maxC}, minmax(0, 1fr))` }}>
              {row.map((cell, ci) => {
                if (!cell) return <div key={ci} />;
                const cartItem = cart.find((c) => c.seatId === cell.id);
                const held = cell.hasHold && !cartItem;
                const color =
                  cell.status === "SOLD" ? "#94a3b8" : held ? "#f59e0b" : cartItem ? "#22c55e" : cell.tier.color;
                return (
                  <button
                    type="button"
                    key={cell.id}
                    onClick={() => void onSeatClick(cell)}
                    title={`${cell.label} ${cell.tier.name}`}
                    className="relative h-8 min-w-[2rem] rounded text-[10px] font-medium text-white shadow transition hover:opacity-90"
                    style={{ background: color, opacity: cell.status === "SOLD" || held ? 0.85 : 1 }}
                    disabled={cell.status === "SOLD" || (held && !cartItem)}
                  >
                    {cell.label}
                    {cartItem && <HoldCountdown key={cartItem.holdId} expiresAt={new Date(cartItem.expiresAt)} />}
                    {held && cell.holdExpiresAt && <RemainingBadge expiresAt={new Date(cell.holdExpiresAt)} />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="font-semibold">Your hold ({HOLD_MS / 60_000} min per seat)</h2>
          <p className="text-sm text-slate-500">Click a green seat to release. Click available seats to add.</p>
        </div>
        <ul className="text-sm">
          {cart.length === 0 && <li className="text-slate-500">No seats held</li>}
          {cart.map((c) => (
            <li key={c.holdId}>
              {c.label} — ${(c.priceCents / 100).toFixed(2)} · {formatDistanceToNow(new Date(c.expiresAt), { addSuffix: true })}
            </li>
          ))}
        </ul>
        <p className="text-lg font-semibold">Subtotal: ${(totalCents / 100).toFixed(2)}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void checkout()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {user ? "Pay with Stripe" : "Log in to pay"}
          </button>
          <Link href="/events" className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700">
            All events
          </Link>
        </div>
      </div>
    </div>
  );
}

function HoldCountdown({ expiresAt }: { expiresAt: Date }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, expiresAt.getTime() - Date.now());
  const s = Math.floor(left / 1000);
  const m = Math.floor(s / 60);
  return (
    <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8px] text-white drop-shadow">
      {m}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}

function RemainingBadge({ expiresAt }: { expiresAt: Date }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 20000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="absolute -bottom-3 left-1/2 w-10 -translate-x-1/2 text-[7px] text-white/90" title="Held by another buyer">
      {formatDistanceToNow(expiresAt, { addSuffix: true })}
    </span>
  );
}
