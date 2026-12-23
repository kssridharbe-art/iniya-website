"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Create a new project. The project ID is assigned by the server (PRJ-003,
 * PRJ-004, ...). PO value and invoice raised can be filled in now or later.
 */
export function NewProjectForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const num = (v: FormDataEntryValue | null) =>
      v === null || String(v).trim() === "" ? null : Number(v);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: String(form.get("projectName") ?? "").trim(),
          client: String(form.get("client") ?? "").trim(),
          location: String(form.get("location") ?? "").trim(),
          contractValue: num(form.get("contractValue")),
          approvedBudget: num(form.get("approvedBudget")),
          startDate: String(form.get("startDate") ?? ""),
          targetCompletion: String(form.get("targetCompletion") ?? ""),
          projectStatus: String(form.get("projectStatus") ?? "Active"),
          notes: String(form.get("notes") ?? ""),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not create the project.");
        return;
      }
      setOpen(false);
      router.refresh();
      router.push(`/projects/${json.projectId}`);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-[#0a1019]"
      >
        + New project
      </button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mb-4 space-y-2 rounded-2xl border border-[#22304a] bg-[#0b1220] p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-white">New project</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md border border-[#22304a] px-2 py-0.5 text-[11px] text-slate-400"
        >
          Cancel
        </button>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <input
          name="projectName"
          required
          placeholder="Project name (e.g. Flex Foods)"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="client"
          placeholder="Client"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="location"
          placeholder="Location"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="contractValue"
          type="number"
          min="0"
          inputMode="numeric"
          placeholder="PO value ₹ (optional)"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="approvedBudget"
          type="number"
          min="0"
          inputMode="numeric"
          placeholder="Invoice raised ₹ (optional)"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="startDate"
          type="date"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          name="targetCompletion"
          type="date"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <select
          name="projectStatus"
          defaultValue="Active"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        >
          {["Active", "On Hold", "Completed", "Cancelled"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <input
        name="notes"
        placeholder="Notes (optional)"
        className="w-full rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
      />
      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-[#0a1019] disabled:opacity-50"
      >
        {saving ? "Creating…" : "Create project"}
      </button>
      {error && (
        <p className="text-[11px]" style={{ color: "var(--bad)" }}>
          {error}
        </p>
      )}
    </form>
  );
}
