"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PasswordLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Sign-in failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4">
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Email
        </span>
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          className="mt-1.5 h-11 w-full rounded-xl border border-[#3e4c66] bg-[#0e131f] px-3 text-sm text-slate-100 outline-none focus:border-emerald-400"
        />
      </label>

      <label className="block">
        <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
          Password
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="text-[11px] font-medium normal-case tracking-normal text-emerald-300"
          >
            {show ? "Hide" : "Show"}
          </button>
        </span>
        <input
          type={show ? "text" : "password"}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="mt-1.5 h-11 w-full rounded-xl border border-[#3e4c66] bg-[#0e131f] px-3 text-sm text-slate-100 outline-none focus:border-emerald-400"
        />
      </label>

      {error && (
        <p className="text-sm font-medium" style={{ color: "var(--bad)" }} role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="h-11 w-full rounded-xl bg-emerald-500 text-[15px] font-semibold text-[#090d16] transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
