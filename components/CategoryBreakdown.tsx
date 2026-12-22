"use client";

import { useState } from "react";
import { rs } from "@/lib/format";
import type { Transaction } from "@/types";

/**
 * Category rows that expand on tap to show the split behind the total:
 * every transaction under that category, with payee, amount and remarks.
 */
function noteFor(t: Transaction): string {
  const desc = (t.description ?? "").trim();
  const remark = (t.remarks ?? "").trim();
  const boilerplate = /^Imported from legacy column/i.test(desc);
  if (remark && remark !== desc) return remark;
  if (!boilerplate && desc) return desc;
  return "";
}

export function CategoryBreakdown({
  byCategory,
  transactions,
}: {
  byCategory: { category: string; amount: number }[];
  transactions: Transaction[];
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <h3 className="mb-1 text-sm font-bold text-white">
        Expenses by category
      </h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Tap a category to see the split: who was paid, how much, and the remarks.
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
                {rows.map((t) => (
                  <div
                    key={t.transactionId}
                    className="flex items-start justify-between gap-3 border-b border-[#1b2637] px-1 py-2 text-[11px] last:border-0"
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
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
