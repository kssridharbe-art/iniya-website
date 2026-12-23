"use client";

import { useEffect, useMemo, useState } from "react";
import { rs } from "@/lib/format";
import {
  PROJECT_DOCUMENTS,
  documentTotals,
  type ProjectDocument,
} from "@/lib/project-documents";

interface Row {
  id: string;
  kind: "PO" | "Invoice";
  number: string;
  label: string;
  date: string;
  basic: number | null;
  gst: number | null;
  total: number | null;
  fileName: string;
  mime: string;
  size: number;
  href?: string;
  uploaded?: boolean;
  /** True when this row is a shipped document whose fields were edited. */
  edited?: boolean;
  /** True when this row only overrides a shipped document (no own file). */
  override?: boolean;
}

function fromSeed(d: ProjectDocument): Row {
  return {
    id: d.id,
    kind: d.kind,
    number: d.number,
    label: d.label,
    date: d.date,
    basic: d.basic,
    gst: d.gst,
    total: d.total,
    fileName: d.fileName,
    mime: d.mime,
    size: d.size,
    href: d.href,
  };
}

function sizeKb(n: number) {
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function ProjectDocuments({
  projectId,
  canEdit = true,
}: {
  projectId: string;
  canEdit?: boolean;
}) {
  const seed = useMemo(
    () => (PROJECT_DOCUMENTS[projectId] ?? []).map(fromSeed),
    [projectId],
  );
  const [stored, setStored] = useState<ProjectDocument[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<"PO" | "Invoice">("Invoice");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replaces, setReplaces] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [basic, setBasic] = useState("");
  const [gst, setGst] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function refresh() {
    try {
      const res = await fetch(
        `/api/documents?projectId=${encodeURIComponent(projectId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        setStored([]);
        return;
      }
      const json = (await res.json()) as { documents?: ProjectDocument[] };
      setStored(json.documents ?? []);
    } catch {
      setStored([]);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // A stored record with the same id as a shipped document overrides its
  // fields; the original file link is kept unless a new file was uploaded.
  const storedById = new Map(stored.map((d) => [d.id, d]));
  const seedIds = new Set(seed.map((s) => s.id));
  const mergedSeed = seed.map((s) => {
    const o = storedById.get(s.id);
    if (!o) return s;
    return {
      ...s,
      number: o.number,
      label: o.label,
      date: o.date,
      basic: o.basic,
      gst: o.gst,
      total: o.total,
      fileName: o.fileName || s.fileName,
      mime: o.mime || s.mime,
      size: o.size || s.size,
      href: o.href || s.href,
      edited: true,
      override: !o.href,
    } as Row;
  });
  const added = stored
    .filter((d) => !seedIds.has(d.id))
    .map(
      (d): Row => ({
        id: d.id,
        kind: d.kind,
        number: d.number,
        label: d.label,
        date: d.date,
        basic: d.basic,
        gst: d.gst,
        total: d.total,
        fileName: d.fileName,
        mime: d.mime,
        size: d.size,
        href: d.href,
        uploaded: true,
      }),
    );

  const rows = [...mergedSeed, ...added];
  const pos = rows.filter((r) => r.kind === "PO");
  const invoices = rows.filter((r) => r.kind === "Invoice");
  const invoiceTotals = documentTotals(
    invoices.map((r) => ({
      id: r.id,
      projectId,
      kind: "Invoice" as const,
      number: r.number,
      label: r.label,
      date: r.date,
      basic: r.basic,
      gst: r.gst,
      total: r.total,
      fileName: r.fileName,
      mime: r.mime,
      size: r.size,
      href: r.href ?? "",
    })),
  );

  const basicNum = Number(basic);
  const gstNum = Number(gst);
  const totalNum =
    Number.isFinite(basicNum) && Number.isFinite(gstNum) ? basicNum + gstNum : null;

  function resetForm() {
    setEditingId(null);
    setReplaces("");
    setNumber("");
    setDate("");
    setBasic("");
    setGst("");
    setFile(null);
    setError(null);
  }

  function openNew() {
    resetForm();
    setKind("Invoice");
    setShowForm(true);
  }

  function openEdit(r: Row) {
    resetForm();
    setKind(r.kind);
    setEditingId(r.id);
    setReplaces(r.id);
    setNumber(r.number);
    setDate(r.date);
    setBasic(r.basic === null ? "" : String(r.basic));
    setGst(r.gst === null ? "" : String(r.gst));
    setShowForm(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const existing = editingId
      ? rows.find((r) => r.id === editingId) ?? null
      : null;
    if (!existing && !file) {
      setError(`Choose the ${kind === "PO" ? "PO" : "invoice"} file first.`);
      return;
    }
    if (!number.trim()) {
      setError(`Enter the ${kind === "PO" ? "PO" : "invoice"} number.`);
      return;
    }
    setSaving(true);
    try {
      const form = new FormData();
      form.set("projectId", projectId);
      form.set("kind", kind);
      form.set("number", number.trim());
      form.set("date", date || existing?.date || new Date().toISOString().slice(0, 10));
      form.set("basic", basic);
      form.set("gst", gst);
      form.set("total", totalNum === null ? "" : String(totalNum));
      if (editingId) {
        form.set("id", editingId);
        form.set("label", `${number.trim()} - ${(file?.name ?? existing?.fileName ?? "").replace(/\.[^.]+$/, "")}`);
        form.set("fileName", existing?.fileName ?? "");
        form.set("mime", existing?.mime ?? "");
        form.set("size", String(existing?.size ?? 0));
        // An uploaded document keeps its own file (and link) when edited
        // without a replacement; a shipped one stays an override.
        form.set("source", existing?.uploaded ? "upload" : "edit");
        form.set("replaces", replaces);
      }
      if (file) form.set("file", file);

      const res = await fetch("/api/documents", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Could not save the document.");
        return;
      }
      resetForm();
      setShowForm(false);
      await refresh();
    } catch {
      setError("Could not save the document.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(r: Row) {
    try {
      const res = await fetch(
        `/api/documents?id=${encodeURIComponent(r.id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error ?? "Could not remove the document.");
        return;
      }
      await refresh();
    } catch {
      setError("Could not remove the document.");
    }
  }

  function renderRows(list: Row[]) {
    return list.map((r) => (
      <div
        key={r.id}
        className="border-b border-[#1b2637] py-2 text-xs last:border-0"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-200">{r.label}</p>
            <p className="truncate text-[11px] text-slate-500">
              {r.date}
              {r.basic !== null ? ` · Basic ${rs(r.basic)}` : ""}
              {r.gst !== null ? ` · GST ${rs(r.gst)}` : ""}
              {r.total !== null ? ` · Total ${rs(r.total)}` : ""}
            </p>
            <p className="truncate text-[10px] text-slate-600">
              {r.fileName} · {sizeKb(r.size)}
              {r.uploaded ? " · uploaded" : ""}
              {r.edited ? " · edited" : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {r.href ? (
              <>
                <a
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] font-semibold text-slate-300"
                >
                  View
                </a>
                <a
                  href={r.href}
                  download={r.fileName}
                  className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-300"
                >
                  Download
                </a>
              </>
            ) : null}
            {canEdit ? (
              <button
                type="button"
                onClick={() => openEdit(r)}
                className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] text-slate-300"
              >
                Edit
              </button>
            ) : null}
            {r.uploaded && canEdit ? (
              <button
                type="button"
                onClick={() => void onDelete(r)}
                className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] text-slate-400"
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>
    ));
  }

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">Documents</h3>
        {canEdit ? (
          <button
            type="button"
            onClick={() => (showForm ? (resetForm(), setShowForm(false)) : openNew())}
            className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
          >
            {showForm ? "Close" : "Upload document"}
          </button>
        ) : (
          <span className="text-[10px] text-slate-500">View only</span>
        )}
      </div>
      <p className="mb-3 text-[11px] text-slate-500">
        Purchase orders and raised invoices. View opens the file; Download saves
        it to your device. Edit changes the number, date or amounts.
      </p>

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="mb-4 space-y-2 rounded-xl border border-[#22304a] bg-[#0e1624] p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setKind("Invoice")}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
                kind === "Invoice"
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-[#22304a] text-slate-300"
              }`}
            >
              Invoice
            </button>
            <button
              type="button"
              onClick={() => setKind("PO")}
              className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
                kind === "PO"
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-[#22304a] text-slate-300"
              }`}
            >
              Purchase order
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder={kind === "PO" ? "PO no" : "Invoice no (e.g. INV 21)"}
              className="rounded-md border border-[#22304a] bg-[#0b1220] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <input
              value={date}
              onChange={(e) => setDate(e.target.value)}
              type="date"
              className="rounded-md border border-[#22304a] bg-[#0b1220] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={basic}
              onChange={(e) => setBasic(e.target.value)}
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Basic amount ₹"
              className="rounded-md border border-[#22304a] bg-[#0b1220] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <input
              value={gst}
              onChange={(e) => setGst(e.target.value)}
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="GST ₹"
              className="rounded-md border border-[#22304a] bg-[#0b1220] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
          </div>
          {totalNum !== null && (
            <p className="text-[11px] text-slate-400">
              Total: <b className="text-slate-200">{rs(totalNum)}</b>
            </p>
          )}
          <input
            type="file"
            accept="application/pdf,image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-[11px] text-slate-300 file:mr-2 file:rounded-md file:border-0 file:bg-emerald-500 file:px-2 file:py-1 file:text-[11px] file:font-semibold file:text-[#0a1019]"
          />
          {editingId && (
            <p className="text-[10px] text-slate-500">
              Leave the file empty to keep the current file.
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019] disabled:opacity-50"
          >
            {saving ? "Saving…" : editingId ? "Save changes" : "Save document"}
          </button>
          {error && (
            <p className="text-[11px]" style={{ color: "var(--bad)" }}>
              {error}
            </p>
          )}
          <p className="text-[10px] text-slate-500">
            Saved to the workbook, so every device sees the document.
          </p>
        </form>
      )}

      <div className="mb-3">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Purchase orders · {pos.length}
        </p>
        {pos.length === 0 ? (
          <p className="text-[11px] text-slate-500">No purchase orders yet.</p>
        ) : (
          renderRows(pos)
        )}
      </div>

      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Invoices raised · {invoices.length}
        </p>
        {invoices.length === 0 ? (
          <p className="text-[11px] text-slate-500">No invoices yet.</p>
        ) : (
          renderRows(invoices)
        )}
        {invoices.length > 0 && (
          <p className="mt-2 text-[11px] text-slate-400">
            Basic <b className="tabular text-slate-200">{rs(invoiceTotals.basic)}</b>{" "}
            · GST <b className="tabular text-slate-200">{rs(invoiceTotals.gst)}</b>{" "}
            · Total <b className="tabular text-emerald-300">{rs(invoiceTotals.total)}</b>
          </p>
        )}
      </div>
    </section>
  );
}
