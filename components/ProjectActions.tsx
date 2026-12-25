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
  // Delete is two-step: click Delete, then type the project ID to confirm.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const completed = (project.projectStatus || "").toLowerCase() === "completed";
  const deleteArmed = confirmText.trim() === project.projectId;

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
    if (!deleteArmed) return;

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

      {!confirmingDelete ? (
        <button
          type="button"
          onClick={() => {
            setConfirmingDelete(true);
            setConfirmText("");
            setMsg(null);
          }}
          disabled={busy !== null}
          className="w-full rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-300 disabled:opacity-50"
        >
          Delete project
        </button>
      ) : (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/5 p-3">
          <p className="text-xs font-semibold text-rose-300">
            Delete {project.projectName} ({project.projectId})?
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            This removes the project and every transaction that belongs to it.
            It cannot be undone.
          </p>
          <label className="mt-2 block text-[11px] text-slate-400">
            Type <b className="text-slate-200">{project.projectId}</b> to confirm
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={project.projectId}
              className="mt-1 w-full rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-rose-400"
            />
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmingDelete(false);
                setConfirmText("");
              }}
              disabled={busy !== null}
              className="rounded-lg border border-[#22304a] bg-[#0e1624] px-3 py-2 text-xs font-semibold text-slate-300 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy !== null || !deleteArmed}
              className="rounded-lg border border-rose-500/60 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 disabled:opacity-40"
            >
              {busy === "delete" ? "Deleting…" : "Delete permanently"}
            </button>
          </div>
        </div>
      )}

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
