"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function SuccessInner() {
  const sp = useSearchParams();
  const id = sp.get("session_id");
  return (
    <div className="mx-auto max-w-lg px-4 py-12 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Thank you</h1>
      <p className="mt-2 text-slate-600">
        Stripe is processing your payment. In production, a webhook will issue tickets. If the webhook is configured, your tickets will appear in My tickets within
        a few seconds.
      </p>
      {id && <p className="mt-2 text-xs text-slate-400">Session: {id}</p>}
      <p className="mt-4">
        <Link href="/orders" className="text-indigo-600 hover:underline">
          View my tickets
        </Link>{" "}
        · <Link href="/events" className="text-slate-600 hover:underline">Events</Link>
      </p>
    </div>
  );
}

export default function OrderSuccess() {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <SuccessInner />
    </Suspense>
  );
}
