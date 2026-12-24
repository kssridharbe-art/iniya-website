"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { rs, rsPaise } from "@/lib/format";
import {
  gstOf,
  seedFinance,
  type FinanceInvoice,
  type FinanceReceipt,
  type ProjectFinance,
} from "@/lib/project-finance";
import type { PoSummary } from "@/lib/project-documents";
import { PoSection } from "@/components/PoSection";
import { InvoiceSection } from "@/components/InvoiceSection";
import { ReceiptsSection } from "@/components/ReceiptsSection";
import { BalanceSection } from "@/components/BalanceSection";
import { Gauge } from "@/components/Gauge";

type EditKind = "po" | "invoices" | "receipts" | null;

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

/**
 * Editable finance cards for a project: PO, invoices raised, receipts and the
 * balance block. Saved per project in browser storage; Hosur starts from the
 * figures already in the sheet.
 */
export interface FinanceTotals {
  poBasic: number;
  invoicedBasic: number;
  received: number;
}

export function ProjectFinancePanel({
  projectId,
  canEdit,
  onFinance,
  incomeReceived = 0,
  incomeInvoiced = 0,
  incomePo = 0,
  incomeRows = [],
}: {
  projectId: string;
  canEdit: boolean;
  /**
   * Reports the basic (without GST) figures so the dashboard stat cards use
   * the same numbers as the gauges.
   */
  onFinance?: (totals: FinanceTotals | null) => void;
  /** Income entries tagged "Amount received" for this project. */
  incomeReceived?: number;
  /** Income entries tagged "Invoice raised" for this project. */
  incomeInvoiced?: number;
  /** Income entries tagged "PO" for this project. */
  incomePo?: number;
  incomeRows?: { date: string; amount: number; payee: string }[];
}) {
  const router = useRouter();
  const [finance, setFinance] = useState<ProjectFinance | null>(null);
  const [editing, setEditing] = useState<EditKind>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!onFinance) return;
    if (!finance) {
      onFinance(null);
      return;
    }
    onFinance({
      poBasic: (finance.po?.basic ?? 0) + incomePo,
      invoicedBasic: finance.invoices.reduce((s, d) => s + d.basic, 0) + incomeInvoiced,
      received: finance.receipts.reduce((s, r) => s + r.amount, 0) + incomeReceived,
    });
  }, [finance, onFinance, incomeReceived, incomeInvoiced, incomePo]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/finance?projectId=${encodeURIComponent(projectId)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return;
        // Shared Finance tab wins; otherwise fall back to the seed figures
        // (Hosur) or an empty project.
        setFinance(json.finance ?? seedFinance(projectId));
      })
      .catch(() => {
        if (alive) setFinance(seedFinance(projectId));
      });
    return () => {
      alive = false;
    };
  }, [projectId]);

  async function persist(next: ProjectFinance) {
    setFinance(next);
    setSaving(true);
    try {
      const res = await fetch("/api/finance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finance: next }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Could not save finance");
      }
      // Keep the project record in step: PO value = PO total, invoice raised =
      // invoiced total (basic + GST). This drives the stat cards and the
      // budget-used gauge.
      const invoicedBasic = next.invoices.reduce((s, d) => s + d.basic, 0);
      const invoicedTotal = invoicedBasic + Math.round(invoicedBasic * 0.18);
      await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          contractValue: next.po ? next.po.total : null,
          approvedBudget: next.invoices.length > 0 ? invoicedTotal : null,
        }),
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save finance");
    } finally {
      setSaving(false);
    }
  }

  if (!finance) return null;

  const po = finance.po;
  const invoices = finance.invoices;
  const receipts = finance.receipts;
  // Each bucket = the Finance-tab figures plus Income entries tagged for it in
  // Add Entry, so the three gauges read the same numbers the entry form writes.
  const invoicedBasic = invoices.reduce((s, d) => s + d.basic, 0) + incomeInvoiced;
  const invoicedGst = Math.round(invoicedBasic * 0.18);
  const received = receipts.reduce((s, r) => s + r.amount, 0) + incomeReceived;

  // Gauges are on the basic (without GST) figures. Raised and remaining are
  // measured against the PO value; received is the actual receipts total
  // measured against invoices raised.
  const poBasic = (po?.basic ?? 0) + incomePo;
  const remainingBasic = poBasic - invoicedBasic;
  const raisedPct = poBasic > 0 ? (invoicedBasic / poBasic) * 100 : 0;
  const receivedPct = invoicedBasic > 0 ? (received / invoicedBasic) * 100 : 0;
  const remainingPct = poBasic > 0 ? (remainingBasic / poBasic) * 100 : 0;

  function savePo(next: PoSummary | null) {
    if (!finance) return;
    void persist({ ...finance, po: next });
    setEditing(null);
  }

  function saveInvoices(next: FinanceInvoice[]) {
    if (!finance) return;
    void persist({ ...finance, invoices: next });
  }

  function saveReceipts(next: FinanceReceipt[]) {
    if (!finance) return;
    void persist({ ...finance, receipts: next });
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Edit cards
          </span>
          {(
            [
              ["po", "PO"],
              ["invoices", "Invoices"],
              ["receipts", "Receipts"],
            ] as [EditKind, string][]
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => setEditing(editing === kind ? null : kind)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                editing === kind
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-[#22304a] text-slate-300"
              }`}
            >
              {editing === kind ? `Close ${label}` : `Edit ${label}`}
            </button>
          ))}
          {saving && (
            <span className="text-[10px] text-slate-500">Saving…</span>
          )}
          {error && (
            <span className="text-[10px]" style={{ color: "var(--bad)" }}>
              {error}
            </span>
          )}
        </div>
      )}

      {editing === "po" && (
        <PoForm
          po={po}
          onSave={savePo}
          onCancel={() => setEditing(null)}
        />
      )}

      {editing === "invoices" && (
        <InvoicesForm
          invoices={invoices}
          onSave={saveInvoices}
          onClose={() => setEditing(null)}
        />
      )}

      {editing === "receipts" && (
        <ReceiptsForm
          receipts={receipts}
          onSave={saveReceipts}
          onClose={() => setEditing(null)}
        />
      )}

      {poBasic > 0 && (
        <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            PO value (without GST)
          </p>
          <p className="tabular mt-1 text-lg font-bold text-white">
            {rs(poBasic)}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Gauge
              value={`${Math.round(raisedPct)}%`}
              label="Invoice raised"
              sub={`${rs(invoicedBasic)} of ${rs(poBasic)}`}
              color="#10b981"
              percent={raisedPct}
            />
            <Gauge
              value={`${Math.round(receivedPct)}%`}
              label="Amount received"
              sub={`${rs(received)} of ${rs(invoicedBasic)}`}
              color="#3b82f6"
              percent={receivedPct}
            />
            <Gauge
              value={`${Math.round(remainingPct)}%`}
              label="Invoice remaining"
              sub={`${rs(remainingBasic)} of ${rs(poBasic)}`}
              color={remainingBasic < 0 ? "#fb7185" : "#f59e0b"}
              percent={remainingPct}
            />
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            All three are on basic amounts (without GST). Invoice raised ={" "}
            {rs(invoicedBasic)} of the PO {rs(poBasic)}; amount received ={" "}
            {rs(received)} against invoices raised {rs(invoicedBasic)};
            remaining = {rs(remainingBasic)} left to invoice.
          </p>
        </section>
      )}

      {po ? (
        <PoSection po={po} />
      ) : (
        <EmptyCard
          title="Purchase order"
          text={
            canEdit
              ? "No PO yet. Use Edit PO to add the PO number, date and basic amount."
              : "No PO recorded yet."
          }
        />
      )}

      {invoices.length > 0 ? (
        <InvoiceSection invoices={invoices.map(toDoc)} />
      ) : (
        <EmptyCard
          title="Invoice raised"
          text={
            canEdit
              ? "No invoices yet. Use Edit Invoices to add them."
              : "No invoices recorded yet."
          }
        />
      )}

      {receipts.length > 0 || incomeRows.length > 0 ? (
        <ReceiptsSection
          receipts={[...receipts, ...incomeRows]}
          invoiced={invoicedBasic + invoicedGst}
        />
      ) : (
        <EmptyCard
          title="Amount received"
          text={
            canEdit
              ? "No receipts yet. Use Edit Receipts, or add an Income entry tagged Amount received."
              : "No receipts recorded yet."
          }
        />
      )}

      {po && invoices.length > 0 && (receipts.length > 0 || incomeRows.length > 0) && (
        <BalanceSection
          poBasic={po.basic}
          invoicedBasic={invoicedBasic}
          invoicedGst={invoicedGst}
          received={received}
        />
      )}
    </div>
  );
}

function EmptyCard({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {title}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">{text}</p>
    </section>
  );
}

/** InvoiceSection expects ProjectDocument-shaped rows; map finance invoices. */
function toDoc(d: FinanceInvoice) {
  const gst = gstOf(d.basic);
  return {
    id: d.id,
    projectId: "",
    kind: "Invoice" as const,
    number: d.number,
    label: d.number,
    date: d.date,
    basic: d.basic,
    gst,
    total: d.basic + gst,
    fileName: "",
    mime: "",
    size: 0,
    href: "",
  };
}

function PoForm({
  po,
  onSave,
  onCancel,
}: {
  po: PoSummary | null;
  onSave: (po: PoSummary | null) => void;
  onCancel: () => void;
}) {
  const [number, setNumber] = useState(po?.number ?? "");
  const [date, setDate] = useState(po?.date ?? "");
  const [basic, setBasic] = useState(po ? String(po.basic) : "");
  const [lines, setLines] = useState(
    po?.lines?.length
      ? po.lines
      : [{ description: "", qty: "", rate: 0, amount: 0 }],
  );

  const basicNum = Number(basic) || 0;
  const gst = gstOf(basicNum);

  function updateLine(i: number, patch: Partial<(typeof lines)[number]>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanLines = lines.filter((l) => l.description.trim() || l.amount > 0);
    onSave({
      number: number.trim() || "PO",
      date,
      basic: basicNum,
      gst,
      total: basicNum + gst,
      lines: cleanLines,
    });
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2 rounded-2xl border border-[#22304a] bg-[#0b1220] p-4"
    >
      <h3 className="text-sm font-bold text-white">Edit purchase order</h3>
      <div className="grid gap-2 md:grid-cols-3">
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="PO number"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={date}
          onChange={(e) => setDate(e.target.value)}
          type="date"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={basic}
          onChange={(e) => setBasic(e.target.value)}
          type="number"
          min="0"
          inputMode="numeric"
          placeholder="Basic amount ₹"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[12px] text-slate-200 outline-none focus:border-emerald-400"
        />
      </div>
      <p className="text-[11px] text-slate-400">
        GST @ 18%: <b className="text-slate-200">{rsPaise(gst)}</b> · Total:{" "}
        <b className="text-emerald-300">{rsPaise(basicNum + gst)}</b>
      </p>

      <p className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        PO line items
      </p>
      {lines.map((l, i) => (
        <div key={i} className="grid gap-1.5 md:grid-cols-[1fr_auto_auto_auto]">
          <input
            value={l.description}
            onChange={(e) => updateLine(i, { description: e.target.value })}
            placeholder="Description"
            className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
          <input
            value={l.qty}
            onChange={(e) => updateLine(i, { qty: e.target.value })}
            placeholder="Qty"
            className="w-24 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
          <input
            value={l.rate || ""}
            onChange={(e) => updateLine(i, { rate: Number(e.target.value) || 0 })}
            type="number"
            min="0"
            placeholder="Rate ₹"
            className="w-24 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
          <input
            value={l.amount || ""}
            onChange={(e) => updateLine(i, { amount: Number(e.target.value) || 0 })}
            type="number"
            min="0"
            placeholder="Amount ₹"
            className="w-28 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setLines((prev) => [
            ...prev,
            { description: "", qty: "", rate: 0, amount: 0 },
          ])
        }
        className="rounded-md border border-[#22304a] px-2 py-1 text-[11px] text-slate-300"
      >
        + Add line
      </button>

      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-[#0a1019]"
        >
          Save PO
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#22304a] px-3 py-2 text-xs text-slate-300"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function InvoicesForm({
  invoices,
  onSave,
  onClose,
}: {
  invoices: FinanceInvoice[];
  onSave: (invoices: FinanceInvoice[]) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState(invoices);
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [basic, setBasic] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editNumber, setEditNumber] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editBasic, setEditBasic] = useState("");

  function startEdit(r: FinanceInvoice) {
    setEditId(r.id);
    setEditNumber(r.number);
    setEditDate(r.date);
    setEditBasic(String(r.basic));
  }

  function saveEdit(id: string) {
    const basicNum = Number(editBasic) || 0;
    if (!editNumber.trim() || basicNum <= 0) return;
    const next = rows.map((r) =>
      r.id === id
        ? {
            ...r,
            number: editNumber.trim(),
            date: editDate || r.date,
            basic: basicNum,
          }
        : r,
    );
    setRows(next);
    onSave(next);
    setEditId(null);
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const basicNum = Number(basic) || 0;
    if (!number.trim() || basicNum <= 0) return;
    const next = [
      ...rows,
      {
        id: newId("INV"),
        number: number.trim(),
        date: date || new Date().toISOString().slice(0, 10),
        basic: basicNum,
      },
    ];
    setRows(next);
    onSave(next);
    setNumber("");
    setDate("");
    setBasic("");
  }

  function remove(id: string) {
    const next = rows.filter((r) => r.id !== id);
    setRows(next);
    onSave(next);
  }

  return (
    <div className="space-y-2 rounded-2xl border border-[#22304a] bg-[#0b1220] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Edit invoices raised</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-[#22304a] px-2 py-0.5 text-[11px] text-slate-400"
        >
          Done
        </button>
      </div>
      {rows.map((r) =>
        editId === r.id ? (
          <div
            key={r.id}
            className="grid gap-2 border-b border-[#1b2637] py-1.5 md:grid-cols-[1fr_auto_auto_auto]"
          >
            <input
              value={editNumber}
              onChange={(e) => setEditNumber(e.target.value)}
              placeholder="Invoice no"
              className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <input
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              type="date"
              className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <input
              value={editBasic}
              onChange={(e) => setEditBasic(e.target.value)}
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Basic ₹"
              className="w-28 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <span className="flex gap-1.5">
              <button
                type="button"
                onClick={() => saveEdit(r.id)}
                className="rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-[#0a1019]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditId(null)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-400"
              >
                Cancel
              </button>
            </span>
          </div>
        ) : (
          <div
            key={r.id}
            className="flex items-center justify-between gap-2 border-b border-[#1b2637] py-1.5 text-[11px]"
          >
            <span className="text-slate-200">
              {r.number} · {r.date}
            </span>
            <span className="tabular text-slate-300">{rsPaise(r.basic)}</span>
            <span className="flex gap-1.5">
              <button
                type="button"
                onClick={() => startEdit(r)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-300"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => remove(r.id)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-400"
              >
                Remove
              </button>
            </span>
          </div>
        ),
      )}
      <form onSubmit={add} className="grid gap-2 pt-1 md:grid-cols-[1fr_auto_auto_auto]">
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="Invoice no (e.g. INV 21)"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={date}
          onChange={(e) => setDate(e.target.value)}
          type="date"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={basic}
          onChange={(e) => setBasic(e.target.value)}
          type="number"
          min="0"
          inputMode="numeric"
          placeholder="Basic ₹"
          className="w-28 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          className="rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019]"
        >
          Add invoice
        </button>
      </form>
      <p className="text-[10px] text-slate-500">
        GST is calculated at 18% of the total basic amount.
      </p>
    </div>
  );
}

function ReceiptsForm({
  receipts,
  onSave,
  onClose,
}: {
  receipts: FinanceReceipt[];
  onSave: (receipts: FinanceReceipt[]) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState(receipts);
  const [date, setDate] = useState("");
  const [amount, setAmount] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editAmount, setEditAmount] = useState("");

  function startEdit(r: FinanceReceipt) {
    setEditId(r.id);
    setEditDate(r.date);
    setEditAmount(String(r.amount));
  }

  function saveEdit(id: string) {
    const amt = Number(editAmount) || 0;
    if (amt <= 0) return;
    const next = rows.map((r) =>
      r.id === id ? { ...r, date: editDate || r.date, amount: amt } : r,
    );
    setRows(next);
    onSave(next);
    setEditId(null);
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount) || 0;
    if (amt <= 0) return;
    const next = [
      ...rows,
      {
        id: newId("RCP"),
        date: date || new Date().toISOString().slice(0, 10),
        amount: amt,
      },
    ];
    setRows(next);
    onSave(next);
    setDate("");
    setAmount("");
  }

  function remove(id: string) {
    const next = rows.filter((r) => r.id !== id);
    setRows(next);
    onSave(next);
  }

  return (
    <div className="space-y-2 rounded-2xl border border-[#22304a] bg-[#0b1220] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Edit receipts</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-[#22304a] px-2 py-0.5 text-[11px] text-slate-400"
        >
          Done
        </button>
      </div>
      {rows.map((r) =>
        editId === r.id ? (
          <div
            key={r.id}
            className="grid gap-2 border-b border-[#1b2637] py-1.5 md:grid-cols-[auto_auto_auto]"
          >
            <input
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              type="date"
              className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <input
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Amount ₹"
              className="w-32 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
            />
            <span className="flex gap-1.5">
              <button
                type="button"
                onClick={() => saveEdit(r.id)}
                className="rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-[#0a1019]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditId(null)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-400"
              >
                Cancel
              </button>
            </span>
          </div>
        ) : (
          <div
            key={r.id}
            className="flex items-center justify-between gap-2 border-b border-[#1b2637] py-1.5 text-[11px]"
          >
            <span className="text-slate-200">{r.date}</span>
            <span className="tabular text-slate-300">{rsPaise(r.amount)}</span>
            <span className="flex gap-1.5">
              <button
                type="button"
                onClick={() => startEdit(r)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-300"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => remove(r.id)}
                className="rounded-md border border-[#22304a] px-2 py-0.5 text-[10px] text-slate-400"
              >
                Remove
              </button>
            </span>
          </div>
        ),
      )}
      <form onSubmit={add} className="grid gap-2 pt-1 md:grid-cols-[auto_auto_auto]">
        <input
          value={date}
          onChange={(e) => setDate(e.target.value)}
          type="date"
          className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          type="number"
          min="0"
          inputMode="numeric"
          placeholder="Amount ₹"
          className="w-32 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          className="rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019]"
        >
          Add receipt
        </button>
      </form>
    </div>
  );
}
