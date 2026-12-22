"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/types";

export function ProjectEditor({
  project,
  canEdit,
}: {
  project: Project;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const form = new FormData(e.currentTarget);
    const num = (v: FormDataEntryValue | null) =>
      v === null || String(v).trim() === "" ? null : Number(v);

    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.projectId,
          contractValue: num(form.get("contractValue")),
          approvedBudget: num(form.get("approvedBudget")),
          client: String(form.get("client") ?? ""),
          startDate: String(form.get("startDate") ?? ""),
          targetCompletion: String(form.get("targetCompletion") ?? ""),
          projectStatus: String(form.get("projectStatus") ?? ""),
          notes: String(form.get("notes") ?? ""),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg({ kind: "err", text: json.error ?? "Could not save." });
        return;
      }
      setMsg({ kind: "ok", text: "Project saved to the workbook." });
      router.refresh();
    } catch {
      setMsg({ kind: "err", text: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card mb-3">
      <h3 className="mb-2 font-bold">Project configuration</h3>
      <p className="muted mb-3 text-xs">
        Contract value and approved budget are stored in tblProjects. They are
        never assumed by the app.
      </p>
      <form onSubmit={onSubmit}>
        <label className="field">
          Client
          <input name="client" defaultValue={project.client} maxLength={120} />
        </label>
        <label className="field">
          Contract value (₹)
          <input
            type="number"
            name="contractValue"
            min="0"
            step="1"
            inputMode="numeric"
            defaultValue={project.contractValue ?? ""}
            placeholder="Not confirmed"
          />
        </label>
        <label className="field">
          Approved budget (₹)
          <input
            type="number"
            name="approvedBudget"
            min="0"
            step="1"
            inputMode="numeric"
            defaultValue={project.approvedBudget ?? ""}
            placeholder="Not confirmed"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="field">
            Start date
            <input type="date" name="startDate" defaultValue={project.startDate} />
          </label>
          <label className="field">
            Target completion
            <input
              type="date"
              name="targetCompletion"
              defaultValue={project.targetCompletion}
            />
          </label>
        </div>
        <label className="field">
          Status
          <select name="projectStatus" defaultValue={project.projectStatus || "Active"}>
            {["Active", "On Hold", "Completed", "Cancelled"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Notes
          <input name="notes" defaultValue={project.notes} maxLength={500} />
        </label>
        <button className="btn btn-primary w-full" type="submit" disabled={saving || !canEdit}>
          {saving ? "Saving…" : "Save project"}
        </button>
        {msg && (
          <p
            className="mt-3 text-sm font-semibold"
            role="status"
            style={{ color: msg.kind === "ok" ? "var(--good)" : "var(--bad)" }}
          >
            {msg.text}
          </p>
        )}
      </form>
    </section>
  );
}
