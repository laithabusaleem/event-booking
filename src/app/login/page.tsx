"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import Link from "next/link";

function LoginForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const next = sp.get("next") || "/events";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  return (
    <form
      className="mx-auto mt-8 max-w-sm rounded-lg border border-slate-200 bg-white p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        const r = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!r.ok) {
          setErr("Invalid email or password");
          return;
        }
        router.push(next);
        router.refresh();
      }}
    >
      <h1 className="text-lg font-semibold">Log in</h1>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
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
        Password
        <input
          className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      <button type="submit" className="mt-4 w-full rounded bg-slate-900 py-2 text-sm font-medium text-white">
        Sign in
      </button>
      <p className="mt-3 text-sm text-slate-500">
        No account? <Link href="/register" className="text-indigo-600">Register</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="px-4 py-6">
      <Suspense fallback={<p className="p-4 text-slate-500">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
