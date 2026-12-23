"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const ROLES = ["Admin", "Accountant", "Site Engineer", "Viewer"] as const;

/**
 * Access level picker for one user. Viewer = view-only; the other three
 * roles have full edit.
 */
export function RoleSelect({
  email,
  role,
  canEdit,
}: {
  email: string;
  role: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(role);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onChange(next: string) {
    setValue(next);
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: next }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.error ?? "Could not save");
        setValue(role);
        return;
      }
      setMsg(next === "Viewer" ? "Saved: view only" : "Saved: full edit");
      router.refresh();
    } catch {
      setMsg("Network error");
      setValue(role);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        disabled={!canEdit || saving}
        onChange={(e) => void onChange(e.target.value)}
        aria-label={`Access level for ${email}`}
        className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-emerald-400 disabled:opacity-60"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {r === "Viewer" ? "Viewer (view only)" : `${r} (full edit)`}
          </option>
        ))}
      </select>
      {msg && <span className="text-[10px] text-slate-400">{msg}</span>}
    </div>
  );
}
