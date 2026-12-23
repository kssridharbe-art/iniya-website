"use client";

import { useEffect, useMemo, useState } from "react";
import { rs } from "@/lib/format";
import {
  PROJECT_DOCUMENTS,
  documentTotals,
  type ProjectDocument,
} from "@/lib/project-documents";
import {
  deleteLocalDocument,
  listLocalDocuments,
  saveLocalDocument,
  type LocalDocument,
} from "@/lib/local-documents";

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
  blob?: Blob;
  uploaded?: boolean;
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

function fromLocal(d: LocalDocument): Row {
  return {
    id: d.id,
    kind: "Invoice",
    number: d.number,
    label: d.label,
    date: d.date,
    basic: d.basic,
    gst: d.gst,
    total: d.total,
    fileName: d.fileName,
    mime: d.mime,
    size: d.size,
    blob: d.blob,
    uploaded: true,
  };
}

function fileUrl(row: Row): string | null {
  if (row.href) return row.href;
  if (row.blob) return URL.createObjectURL(row.blob);
  return null;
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
  const [local, setLocal] = useState<Row[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [basic, setBasic] = useState("");
  const [gst, setGst] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function refresh() {
    try {
      const rows = await listLocalDocuments(projectId);
      setLocal(rows.map(fromLocal));
    } catch {
      setLocal([]);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const rows = [...seed, ...local];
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

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("Choose the invoice file first.");
      return;
    }
    if (!number.trim()) {
      setError("Enter the invoice number.");
      return;
    }
    setSaving(true);
    try {
      const id = `UPL-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      await saveLocalDocument({
        id,
        projectId,
        number: number.trim(),
        label: `${number.trim()} - ${file.name.replace(/\.[^.]+$/, "")}`,
        date: date || new Date().toISOString().slice(0, 10),
        basic: basic === "" ? null : basicNum,
        gst: gst === "" ? null : gstNum,
        total: totalNum,
        fileName: file.name,
        mime: file.type || "application/octet-stream",
        size: file.size,
        blob: file,
        uploadedAt: new Date().toISOString(),
      });
      setNumber("");
      setDate("");
      setBasic("");
      setGst("");
      setFile(null);
      setShowForm(false);
      await refresh();
    } catch {
      setError("Could not save the file on this device.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string) {
    await deleteLocalDocument(id);
    await refresh();
  }

  function renderRows(list: Row[]) {
    return list.map((r) => {
      const href = fileUrl(r);
      return (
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
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {href ? (
                <>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] font-semibold text-slate-300"
                  >
                    View
                  </a>
                  <a
                    href={href}
                    download={r.fileName}
                    className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-300"
                  >
                    Download
                  </a>
                </>
              ) : null}
              {r.uploaded && canEdit ? (
                <button
                  type="button"
                  onClick={() => void onDelete(r.id)}
                  className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] text-slate-400"
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </div>
      );
    });
  }

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">Documents</h3>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
          >
            {showForm ? "Close" : "Upload invoice"}
          </button>
        ) : (
          <span className="text-[10px] text-slate-500">View only</span>
        )}
      </div>
      <p className="mb-3 text-[11px] text-slate-500">
        Purchase orders and raised invoices. View opens the file; Download saves
        it to your device.
      </p>

      {showForm && (
        <form
          onSubmit={onUpload}
          className="mb-4 space-y-2 rounded-xl border border-[#22304a] bg-[#0e1624] p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Invoice no (e.g. INV 21)"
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
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save invoice"}
          </button>
          {error && (
            <p className="text-[11px]" style={{ color: "var(--bad)" }}>
              {error}
            </p>
          )}
          <p className="text-[10px] text-slate-500">
            Uploaded files stay on this device (browser storage), not in the
            shared workbook.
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
