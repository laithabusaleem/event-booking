"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Order = {
  id: string;
  event: { title: string; id: string; startsAt: string; venueName: string };
  tickets: { id: string; seat: { label: string }; tier: { name: string } }[];
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    void fetch("/api/orders/mine")
      .then((r) => {
        if (r.status === 401) {
          setUnauth(true);
          return null;
        }
        return r.json();
      })
      .then((d) => d && setOrders(d.orders));
  }, []);

  if (unauth) {
    return (
      <p className="p-6">
        <Link href="/login" className="text-indigo-600">
          Log in
        </Link>{" "}
        to see your tickets.
      </p>
    );
  }
  if (orders === null) {
    return <p className="p-6">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">My tickets</h1>
      {orders.length === 0 && <p className="mt-2 text-slate-500">No completed orders yet.</p>}
      <ul className="mt-4 space-y-4">
        {orders.map((o) => (
          <li key={o.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">{o.event.title}</h2>
            <p className="text-sm text-slate-500">
              {o.event.venueName} — {new Date(o.event.startsAt).toLocaleString()}
            </p>
            <ul className="mt-2 text-sm text-slate-700">
              {o.tickets.map((t) => (
                <li key={t.id} className="flex items-center justify-between py-1">
                  <span>
                    {t.tier.name} — seat {t.seat.label}
                  </span>
                  <a
                    href={`/api/tickets/${t.id}/pdf`}
                    className="text-indigo-600 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download PDF
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
