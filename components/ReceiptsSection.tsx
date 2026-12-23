"use client";

import { useState } from "react";
import { rsPaise } from "@/lib/format";
import type { ReceiptEntry } from "@/lib/project-documents";

function shortDate(iso: string) {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}-${m}-${y}`;
}

/**
 * Invoice received summary: total collected, with a tap-to-expand list of
 * each receipt (date and amount).
 */
export function ReceiptsSection({
  receipts,
  invoiced,
}: {
  receipts: ReceiptEntry[];
  invoiced: number;
}) {
  const [open, setOpen] = useState(false);
  const received = receipts.reduce((s, r) => s + r.amount, 0);
  const balance = invoiced - received;

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Invoice received
          </p>
          <h3 className="mt-1 text-sm font-bold text-white">
            {receipts.length} payments
          </h3>
          <p className="text-[11px] text-slate-500">
            {receipts
              .map((r) => r.date)
              .filter(Boolean)
              .sort()
              .map((d) => shortDate(d))
              .filter((d, i, arr) => i === 0 || i === arr.length - 1)
              .join(" – ")}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-slate-400">
          {open ? "Hide details ▾" : "Tap for details ▸"}
        </span>
      </button>

      <div className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">Received</span>
          <span className="tabular text-base font-bold text-emerald-300">
            {rsPaise(received)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Balance against invoices</span>
          <span className="tabular font-semibold text-amber-300">
            {rsPaise(balance)}
          </span>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-[#22304a] bg-[#0e1624] p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Receipt details · {receipts.length} payments
          </p>
          <div className="grid grid-cols-[1fr_auto] gap-x-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Date</span>
            <span className="text-right">Amount</span>
          </div>
          {receipts.map((r) => (
            <div
              key={r.date}
              className="grid grid-cols-[1fr_auto] gap-x-2 border-b border-[#1b2637] py-2 text-[11px] last:border-0"
            >
              <span className="text-slate-300">{shortDate(r.date)}</span>
              <span className="tabular text-right font-semibold text-slate-200">
                {rsPaise(r.amount)}
              </span>
            </div>
          ))}
          <div className="mt-2 grid grid-cols-[1fr_auto] gap-x-2 border-t border-[#22304a] pt-2 text-[11px] font-semibold">
            <span className="text-slate-400">Total received</span>
            <span className="tabular text-right text-emerald-300">
              {rsPaise(received)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
