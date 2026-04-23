import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <span className="text-lg font-semibold tracking-tight text-slate-900">SeatBook</span>
          <nav className="flex gap-4 text-sm text-slate-600">
            <Link href="/events" className="hover:text-slate-900">
              Discover
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Log in
            </Link>
            <Link href="/dashboard" className="font-medium text-indigo-600 hover:text-indigo-800">
              Organizer
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-20">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">Event booking with real-time seats</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Create events, set tiers, and let buyers pick seats on a live map. Holds sync over Socket.io (8 minute optimistic locks), and checkout runs through Stripe. PDF tickets
          include a QR for fast check-in.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/events"
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow transition hover:bg-slate-800"
          >
            Browse events
          </Link>
          <Link href="/register" className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50">
            Create account
          </Link>
        </div>
      </main>
    </div>
  );
}
