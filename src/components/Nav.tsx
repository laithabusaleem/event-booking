import Link from "next/link";

export function Nav() {
  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 text-sm">
        <Link href="/" className="font-semibold text-slate-900">
          SeatBook
        </Link>
        <div className="flex gap-4 text-slate-600">
          <Link href="/events" className="hover:text-slate-900">
            Events
          </Link>
          <Link href="/orders" className="hover:text-slate-900">
            My tickets
          </Link>
          <Link href="/dashboard" className="hover:text-slate-900">
            Dashboard
          </Link>
          <Link href="/login" className="hover:text-slate-900">
            Log in
          </Link>
        </div>
      </div>
    </header>
  );
}
