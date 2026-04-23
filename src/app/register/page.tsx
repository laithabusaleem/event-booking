"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="mx-auto mt-8 max-w-sm rounded-lg border border-slate-200 bg-white p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        const r = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name: name || undefined }),
        });
        if (!r.ok) {
          const j = await r.json();
          setErr(j.error || "Failed");
          return;
        }
        router.push("/events");
        router.refresh();
      }}
    >
      <h1 className="text-lg font-semibold">Create account</h1>
      <p className="text-sm text-slate-500">The first user becomes the organizer (demo seed behavior).</p>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <label className="mt-3 block text-sm text-slate-600">
        Name
        <input className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="mt-3 block text-sm text-slate-600">
        Email
        <input
          className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="mt-3 block text-sm text-slate-600">
        Password (min 8)
        <input
          className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
      </label>
      <button type="submit" className="mt-4 w-full rounded bg-slate-900 py-2 text-sm font-medium text-white">
        Register
      </button>
      <p className="mt-3 text-sm text-slate-500">
        <Link href="/login" className="text-indigo-600">Log in</Link> instead
      </p>
    </form>
  );
}
