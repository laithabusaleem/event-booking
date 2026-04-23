"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type User = { id: string; email: string; role: string; name: string | null };
type EventRow = { id: string; title: string; startsAt: string; published: boolean };

export default function DashboardPage() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [eventId, setEventId] = useState<string>("");
  const [stats, setStats] = useState<{
    revenueCents: number;
    orderCount: number;
    ticketsTotal: number;
    ticketsCheckedIn: number;
    attendanceRate: number;
    byTier: { tier: string; count: number }[];
  } | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user);
        if (d.user?.role === "ORGANIZER") {
          void fetch("/api/organizer/events")
            .then((x) => x.json())
            .then((e) => setEvents(e.events));
        } else {
          setEvents([]);
        }
      });
  }, []);

  useEffect(() => {
    if (!eventId) {
      setStats(null);
      return;
    }
    void fetch(`/api/organizer/stats?eventId=${encodeURIComponent(eventId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setStats(d);
      });
  }, [eventId]);

  if (user === undefined) {
    return <p className="p-6">Loading…</p>;
  }
  if (!user) {
    return <p className="p-6">Please <Link href="/login" className="text-indigo-600">log in</Link>.</p>;
  }
  if (user.role !== "ORGANIZER") {
    return (
      <p className="p-6">
        Organizer only. <Link href="/" className="text-indigo-600">Back home</Link>
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Organizer dashboard</h1>
      <p className="mt-1 text-slate-600">Revenue, attendance, and ticket mix for your events.</p>
      <div className="mt-4">
        <Link href="/dashboard/new" className="text-sm font-medium text-indigo-600">
          + New event
        </Link>
      </div>
      <h2 className="mt-6 text-sm font-medium uppercase text-slate-500">Your events</h2>
      <ul className="mt-2 space-y-2">
        {events === null && <li>Loading…</li>}
        {events?.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => setEventId(e.id)}
              className={`w-full rounded border px-3 py-2 text-left ${eventId === e.id ? "border-indigo-500 bg-indigo-50" : "border-slate-200 bg-white"}`}
            >
              {e.title} — {new Date(e.startsAt).toLocaleString()}
            </button>
          </li>
        ))}
        {events?.length === 0 && <li className="text-slate-500">No events yet. Create one first.</li>}
      </ul>
      {eventId && stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Revenue (paid)</p>
            <p className="text-2xl font-semibold">${(stats.revenueCents / 100).toFixed(2)}</p>
            <p className="text-xs text-slate-500">{stats.orderCount} orders</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Check-in</p>
            <p className="text-2xl font-semibold">
              {stats.ticketsCheckedIn} / {stats.ticketsTotal}
            </p>
            <p className="text-xs text-slate-500">{(stats.attendanceRate * 100).toFixed(1)}% of issued tickets</p>
          </div>
        </div>
      )}
      {eventId && stats && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm font-medium text-slate-700">Tickets by tier</p>
          <ul className="mt-2 text-sm text-slate-600">
            {stats.byTier.map((b) => (
              <li key={b.tier}>
                {b.tier}: {b.count}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
