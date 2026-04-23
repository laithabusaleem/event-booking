"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewEventPage() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-2xl font-bold">New event + seat map</h1>
      <p className="text-sm text-slate-500">A rectangular grid (rows × columns) and two price tiers: left / right.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          const fd = new FormData(e.currentTarget);
          const imageUrl = (fd.get("imageUrl") as string) || "";
          const body = {
            title: fd.get("title") as string,
            description: fd.get("description") as string,
            imageUrl: imageUrl || "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800",
            startsAt: new Date(fd.get("starts") as string).toISOString(),
            endsAt: new Date(fd.get("ends") as string).toISOString(),
            venueName: fd.get("venueName") as string,
            venueAddress: (fd.get("venueAddress") as string) || "",
            city: (fd.get("city") as string) || "",
            category: (fd.get("category") as string) || "Music",
            published: true,
            rows: Number(fd.get("rows")),
            cols: Number(fd.get("cols")),
            tiers: [
              { name: (fd.get("tier1") as string) || "Tier A (left)", priceCents: Math.round(Number(fd.get("price1") || 0) * 100) },
              { name: (fd.get("tier2") as string) || "Tier B (right)", priceCents: Math.round(Number(fd.get("price2") || 0) * 100) },
            ],
          };
          const r = await fetch("/api/events", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          const j = await r.json();
          if (!r.ok) {
            setErr(j.error || "Failed");
            return;
          }
          router.push(`/events/${j.id}`);
        }}
      >
        {err && <p className="text-sm text-red-600">{err}</p>}
        <label className="block text-sm">
          Title
          <input name="title" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
        </label>
        <label className="block text-sm">
          Description
          <textarea name="description" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" rows={2} />
        </label>
        <label className="block text-sm">
          Image URL (optional)
          <input name="imageUrl" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" placeholder="https://…" />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">
            Start (local)
            <input name="starts" type="datetime-local" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
          </label>
          <label className="text-sm">
            End (local)
            <input name="ends" type="datetime-local" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
          </label>
        </div>
        <label className="block text-sm">
          Venue
          <input name="venueName" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
        </label>
        <label className="block text-sm">
          Address
          <input name="venueAddress" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">
            City
            <input name="city" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" />
          </label>
          <label className="text-sm">
            Category
            <input name="category" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" />
          </label>
        </div>
        <p className="text-sm font-medium">Seat map</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">
            Rows
            <input name="rows" type="number" min={1} max={30} defaultValue={6} className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
          </label>
          <label className="text-sm">
            Cols
            <input name="cols" type="number" min={1} max={30} defaultValue={10} className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" required />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label>
            Left tier name
            <input name="tier1" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" defaultValue="Left" />
          </label>
          <label>
            Right tier name
            <input name="tier2" className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" defaultValue="Right" />
          </label>
          <label>
            Left price (USD)
            <input name="price1" type="number" step="0.01" min={0} className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" defaultValue={20} required />
          </label>
          <label>
            Right price (USD)
            <input name="price2" type="number" step="0.01" min={0} className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" defaultValue={15} required />
          </label>
        </div>
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-sm text-white">
          Create
        </button>
        <p className="text-sm text-slate-500">
          <Link href="/dashboard" className="text-indigo-600">Cancel</Link>
        </p>
      </form>
    </div>
  );
}
