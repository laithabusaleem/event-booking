"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function ScanForm() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);

  return (
    <div className="mx-auto max-w-sm px-4 py-8">
      <h1 className="text-lg font-semibold">Check-in</h1>
      <p className="text-sm text-slate-500">Validates ticket QR. Organizer must be logged in.</p>
      <form
        className="mt-4 space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          const t = (e.currentTarget.querySelector("input[name=token]") as HTMLInputElement).value;
          const r = await fetch("/api/checkin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ qrToken: t }),
          });
          const j = await r.json();
          if (r.ok) {
            setMsg(`Checked in: ${j.eventTitle}`);
            setOk(true);
          } else {
            setMsg(j.error || "Error");
            setOk(false);
          }
        }}
      >
        <input name="token" className="w-full rounded border border-slate-200 px-2 py-2 text-sm" defaultValue={token} placeholder="QR token" required />
        <button type="submit" className="w-full rounded bg-slate-900 py-2 text-sm text-white">
          Mark used
        </button>
      </form>
      {msg && <p className={`mt-3 text-sm ${ok ? "text-green-600" : "text-red-600"}`}>{msg}</p>}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense fallback={<p className="p-4">Loading…</p>}>
      <ScanForm />
    </Suspense>
  );
}
