"use client";

import { useState } from "react";
import { rs } from "@/lib/format";
import type { Split, Transaction } from "@/types";

/**
 * Category rows that expand on tap to show the split behind the total:
 * every transaction under that category, with payee, amount and remarks.
 * Each transaction can itself expand to show (and add) sub-splits.
 */
function noteFor(t: Transaction): string {
  const desc = (t.description ?? "").trim();
  const remark = (t.remarks ?? "").trim();
  const boilerplate = /^Imported from legacy column/i.test(desc);
  if (remark && remark !== desc) return remark;
  if (!boilerplate && desc) return desc;
  return "";
}

function SplitPanel({
  transaction,
  onChanged,
  canEdit = true,
}: {
  transaction: Transaction;
  onChanged: () => void;
  canEdit?: boolean;
}) {
  const [splits, setSplits] = useState<Split[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [payee, setPayee] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [savingRemarks, setSavingRemarks] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/splits?transactionId=${encodeURIComponent(transaction.transactionId)}`,
      );
      const json = await res.json();
      setSplits(json.splits ?? []);
    } catch {
      setSplits([]);
    } finally {
      setLoading(false);
    }
  }

  if (splits === null && !loading) {
    void load();
  }

  const allocated = (splits ?? []).reduce((s, x) => s + x.amount, 0);
  const remaining = transaction.amount - allocated;

  async function addSplit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/splits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: transaction.transactionId,
          payee,
          amount: Number(amount),
          reason,
          remarks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not save the split");
        return;
      }
      setPayee("");
      setAmount("");
      setReason("");
      setRemarks("");
      await load();
      onChanged();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-2 ml-3 rounded-lg border border-[#22304a] bg-[#0b1220] p-2.5">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Sub-splits of this payment
      </p>

      {loading && splits === null && (
        <p className="text-[11px] text-slate-500">Loading…</p>
      )}

      {(splits ?? []).map((s) => (
        <div
          key={s.splitId}
          className="border-b border-[#1b2637] py-1.5 text-[11px] last:border-0"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-200">
                {s.payee || "—"}
              </p>
              {s.reason && <p className="truncate text-slate-500">{s.reason}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <p className="tabular font-bold text-slate-200">{rs(s.amount)}</p>
            </div>
          </div>

          {canEdit ? (
            <div className="mt-1.5 flex gap-1.5">
              <input
                value={editing === s.splitId ? editText : s.remarks ?? ""}
                onChange={(e) => {
                  setEditing(s.splitId);
                  setEditText(e.target.value);
                }}
                placeholder="Remark for this split"
                aria-label={`Remark for ${s.payee || "split"}`}
                className="min-w-0 flex-1 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                disabled={savingRemarks}
                onClick={async () => {
                  setSavingRemarks(true);
                  try {
                    const res = await fetch("/api/splits", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        splitId: s.splitId,
                        remarks: editing === s.splitId ? editText : s.remarks ?? "",
                      }),
                    });
                    if (res.ok) {
                      setEditing(null);
                      await load();
                    }
                  } finally {
                    setSavingRemarks(false);
                  }
                }}
                className="rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019] disabled:opacity-50"
              >
                {savingRemarks ? "…" : "Save"}
              </button>
            </div>
          ) : (
            <p className="mt-1 truncate text-[11px] text-slate-500">
              {s.remarks ? `“${s.remarks}”` : "No remark"}
            </p>
          )}
        </div>
      ))}

      {(splits ?? []).length === 0 && !loading && (
        <p className="text-[11px] text-slate-500">
          No sub-splits yet. This payment is one lump sum.
        </p>
      )}

      <p className="mt-1.5 text-[10px] text-slate-500">
        Allocated {rs(allocated)} of {rs(transaction.amount)} ·{" "}
        <b className={remaining > 0 ? "text-amber-300" : "text-emerald-300"}>
          {rs(remaining)} left
        </b>
      </p>

      {canEdit ? (
      <form onSubmit={addSplit} className="mt-2 space-y-1.5">
        <div className="flex gap-1.5">
          <input
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
            placeholder="Paid to"
            className="min-w-0 flex-1 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            type="number"
            min="1"
            inputMode="numeric"
            placeholder="₹"
            className="w-24 rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
          />
        </div>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why paid"
          className="w-full rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <input
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Remarks (optional)"
          className="w-full rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1.5 text-[11px] text-slate-200 outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          disabled={saving || !amount}
          className="w-full rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-semibold text-[#0a1019] disabled:opacity-50"
        >
          {saving ? "Saving…" : "Add split"}
        </button>
        {error && (
          <p className="text-[11px]" style={{ color: "var(--bad)" }}>
            {error}
          </p>
        )}
      </form>
      ) : (
        <p className="mt-2 text-[10px] text-slate-500">
          View only. You cannot add splits.
        </p>
      )}
    </div>
  );
}

export function CategoryBreakdown({
  byCategory,
  transactions,
  canEdit = true,
  projectId,
}: {
  byCategory: { category: string; amount: number }[];
  transactions: Transaction[];
  canEdit?: boolean;
  /** When set, the card can download this project's Excel / PDF export. */
  projectId?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [openTx, setOpenTx] = useState<string | null>(null);

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">
          Expenses by category
        </h3>
        {projectId && (
          <span className="flex gap-1.5">
            <a
              href={`/api/export?projectId=${encodeURIComponent(projectId)}&format=xlsx`}
              className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
            >
              Excel
            </a>
            <a
              href={`/api/export?projectId=${encodeURIComponent(projectId)}&format=pdf`}
              className="rounded-md border border-[#22304a] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
            >
              PDF
            </a>
          </span>
        )}
      </div>
      <p className="mb-3 text-[11px] text-slate-500">
        Tap a category to see the split. Tap a payment inside it to see or add
        its sub-splits.
      </p>

      {byCategory.map((c) => {
        const max = byCategory[0]?.amount || 1;
        const isOpen = open === c.category;
        const rows = transactions
          .filter(
            (t) =>
              t.transactionType === "Expense" &&
              (t.category || "Other") === c.category,
          )
          .sort((a, b) => b.amount - a.amount);

        return (
          <div key={c.category} className="mb-1">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : c.category)}
              className="flex w-full items-center gap-3 rounded-lg px-1 py-2 text-left text-xs hover:bg-white/5"
              aria-expanded={isOpen}
            >
              <span className="w-28 shrink-0 truncate text-slate-400">
                {c.category}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1e2a3d]">
                <div
                  className="h-full rounded-full bg-sky-400"
                  style={{ width: `${(c.amount / max) * 100}%` }}
                />
              </div>
              <span className="tabular w-24 shrink-0 text-right text-slate-300">
                {rs(c.amount)}
              </span>
              <span className="w-4 shrink-0 text-slate-500">
                {isOpen ? "▾" : "▸"}
              </span>
            </button>

            {isOpen && (
              <div className="mb-2 ml-1 rounded-lg border border-[#1b2637] bg-[#0e1624] p-2">
                <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {rows.length} entries · {rs(c.amount)}
                </p>
                {rows.map((t) => {
                  const txOpen = openTx === t.transactionId;
                  return (
                    <div key={t.transactionId}>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenTx(txOpen ? null : t.transactionId)
                        }
                        className="flex w-full items-start justify-between gap-3 border-b border-[#1b2637] px-1 py-2 text-left text-[11px] last:border-0 hover:bg-white/5"
                        aria-expanded={txOpen}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-200">
                            {t.payeeOrCustomer || "—"}
                            <span className="ml-2 font-normal text-slate-500">
                              {t.transactionDate}
                            </span>
                          </p>
                          {noteFor(t) && (
                            <p className="truncate text-slate-500">{noteFor(t)}</p>
                          )}
                          <p className="truncate text-[10px] text-slate-600">
                            {t.transactionId}
                            {t.paymentMode && t.paymentMode !== "Unknown"
                              ? ` · ${t.paymentMode}`
                              : ""}
                          </p>
                        </div>
                        <p className="tabular shrink-0 font-bold text-slate-200">
                          {rs(t.amount)}
                          <span className="ml-1 text-slate-500">
                            {txOpen ? "▾" : "▸"}
                          </span>
                        </p>
                      </button>

                      {txOpen && (
                        <SplitPanel
                          transaction={t}
                          onChanged={() => {}}
                          canEdit={canEdit}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
