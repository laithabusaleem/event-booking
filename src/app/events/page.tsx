import { Suspense } from "react";
import { EventsClient } from "./EventsClient";

export default function EventsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-slate-500">Loading…</p>}>
      <EventsClient />
    </Suspense>
  );
}
