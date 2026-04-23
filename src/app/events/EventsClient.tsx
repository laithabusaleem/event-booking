"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Ev = {
  id: string;
  title: string;
  startsAt: string;
  venueName: string;
  city: string;
  category: string;
  imageUrl: string;
  organizer: { name: string | null } | null;
  _count: { seats: number };
};

export function EventsClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [q, setQ] = useState(sp.get("q") || "");
  const [city, setCity] = useState(sp.get("city") || "");
  const [category, setCategory] = useState(sp.get("category") || "");

  const search = useCallback(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (city) p.set("city", city);
    if (category) p.set("category", category);
    router.push(`/events?${p.toString()}`);
  }, [q, city, category, router]);

  useEffect(() => {
    setQ(sp.get("q") || "");
    setCity(sp.get("city") || "");
    setCategory(sp.get("category") || "");
    void fetch(`/api/events?${sp.toString()}`)
      .then((x) => x.json())
      .then((d) => setEvents(d.events));
  }, [sp]);

  return (
    <div className="mx-auto min-h-screen max-w-4xl bg-slate-50 px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Discover events</h1>
      <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
        <label className="block flex-1 text-sm text-slate-600">
          Search
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
            placeholder="Name, venue…"
          />
        </label>
        <label className="block flex-1 text-sm text-slate-600">
          City
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
          />
        </label>
        <label className="block w-full text-sm text-slate-600 sm:max-w-[180px]">
          Category
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
            placeholder="Music…"
          />
        </label>
        <button
          type="button"
          onClick={() => search()}
          className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Apply
        </button>
      </div>
      <ul className="mt-6 space-y-3">
        {events === null && <p className="text-slate-500">Loading…</p>}
        {events?.map((e) => (
          <li key={e.id}>
            <Link
              href={`/events/${e.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-4 transition hover:border-slate-300"
            >
              <div>
                <h2 className="font-semibold text-slate-900">{e.title}</h2>
                <p className="text-sm text-slate-500">
                  {e.venueName}
                  {e.city ? ` · ${e.city}` : ""} · {new Date(e.startsAt).toLocaleString()}
                </p>
              </div>
              {e.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.imageUrl} alt="" className="h-16 w-24 rounded object-cover" />
              )}
            </Link>
          </li>
        ))}
        {events?.length === 0 && <p className="text-slate-500">No events match your filters.</p>}
      </ul>
    </div>
  );
}
