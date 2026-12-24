"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/types";

/**
 * Project actions: mark the project completed (or reopen it) and delete it.
 * Delete removes the project row and every transaction that belongs to it.
 */
export function ProjectActions({
  project,
  canEdit,
}: {
  project: Project;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"complete" | "delete" | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const completed = (project.projectStatus || "").toLowerCase() === "completed";

  async function setStatus(status: string) {
    setBusy("complete");
    setMsg(null);
    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.projectId,
          contractValue: project.contractValue,
          approvedBudget: project.approvedBudget,
          client: project.client,
          startDate: project.startDate,
          targetCompletion: project.targetCompletion,
          projectStatus: status,
          notes: project.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg({ kind: "err", text: json.error ?? "Could not update the project." });
        return;
      }
      setMsg({
        kind: "ok",
        text: status === "Completed" ? "Project marked completed." : "Project reopened.",
      });
      router.refresh();
    } catch {
      setMsg({ kind: "err", text: "Network error." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const ok = window.confirm(
      `Delete ${project.projectName} (${project.projectId})?\n\n` +
        "This removes the project and every transaction that belongs to it. " +
        "It cannot be undone.",
    );
    if (!ok) return;

    setBusy("delete");
    setMsg(null);
    try {
      const res = await fetch(
        `/api/projects?projectId=${encodeURIComponent(project.projectId)}`,
        { method: "DELETE" },
      );
      const json = await res.json();
      if (!res.ok) {
        setMsg({ kind: "err", text: json.error ?? "Could not delete the project." });
        return;
      }
      router.push("/projects");
      router.refresh();
    } catch {
      setMsg({ kind: "err", text: "Network error." });
    } finally {
      setBusy(null);
    }
  }

  if (!canEdit) return null;

  return (
    <section className="card mb-3">
      <h3 className="mb-2 font-bold">Project actions</h3>

      <button
        type="button"
        onClick={() => setStatus(completed ? "Active" : "Completed")}
        disabled={busy !== null}
        className="mb-2 w-full rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-300 disabled:opacity-50"
      >
        {busy === "complete"
          ? "Saving…"
          : completed
            ? "↺ Reopen project"
            : "✓ Mark project completed"}
      </button>

      <button
        type="button"
        onClick={remove}
        disabled={busy !== null}
        className="w-full rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-300 disabled:opacity-50"
      >
        {busy === "delete" ? "Deleting…" : "Delete project"}
      </button>

      <p className="mt-2 text-[11px] text-slate-500">
        Deleting removes the project row and all of its transactions from the
        workbook. Marking completed keeps the data and stops it counting as an
        active project.
      </p>

      {msg && (
        <p
          className="mt-2 text-sm font-semibold"
          role="status"
          style={{ color: msg.kind === "ok" ? "var(--good)" : "var(--bad)" }}
        >
          {msg.text}
        </p>
      )}
    </section>
  );
}
