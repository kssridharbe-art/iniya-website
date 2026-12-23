"use client";

import { useState } from "react";
import { rsPaise } from "@/lib/format";
import type { ProjectDocument } from "@/lib/project-documents";

function shortDate(iso: string) {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}-${m}-${y}`;
}

/**
 * Invoice raised summary: Basic, GST and Total as separate rows.
 * Tap the card to expand the invoice-wise split (number, date, amounts).
 */
export function InvoiceSection({ invoices }: { invoices: ProjectDocument[] }) {
  const [open, setOpen] = useState(false);

  const basic = invoices.reduce((s, d) => s + (d.basic ?? 0), 0);
  // GST is 18% on each invoice's basic. Rounding the sum (not each line)
  // matches the sheet: 4,70,755 and a 30,86,062 total.
  const gst = Math.round(
    invoices.reduce((s, d) => s + (d.basic ?? 0) * 0.18, 0),
  );
  const total = basic + gst;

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
            Invoice raised
          </p>
          <h3 className="mt-1 text-sm font-bold text-white">
            {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}
          </h3>
          <p className="truncate text-[11px] text-slate-500">
            {invoices.map((d) => d.number).join(", ")}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-slate-400">
          {open ? "Hide details ▾" : "Tap for details ▸"}
        </span>
      </button>

      <div className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">Basic (without GST)</span>
          <span className="tabular font-semibold text-slate-200">
            {rsPaise(basic)}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">GST @ 18%</span>
          <span className="tabular font-semibold text-slate-200">
            {rsPaise(gst)}
          </span>
        </div>
        <div className="flex items-center justify-between pt-0.5">
          <span className="font-semibold text-slate-200">Total (with GST)</span>
          <span className="tabular text-base font-bold text-emerald-300">
            {rsPaise(total)}
          </span>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-[#22304a] bg-[#0e1624] p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Invoice details · {invoices.length} invoices
          </p>
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Invoice</span>
            <span className="text-right">Basic</span>
            <span className="text-right">GST</span>
            <span className="text-right">Total</span>
          </div>
          {invoices.map((d) => (
            <div
              key={d.id}
              className="grid grid-cols-[1fr_auto_auto_auto] gap-x-2 border-b border-[#1b2637] py-2 text-[11px] last:border-0"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-200">
                  {d.number}
                </p>
                <p className="text-slate-500">{shortDate(d.date)}</p>
              </div>
              <span className="tabular self-center text-right text-slate-300">
                {rsPaise(d.basic)}
              </span>
              <span className="tabular self-center text-right text-slate-300">
                {rsPaise(d.gst)}
              </span>
              <span className="tabular self-center text-right font-bold text-slate-200">
                {rsPaise(d.total)}
              </span>
            </div>
          ))}
          <div className="mt-2 grid grid-cols-[1fr_auto_auto_auto] gap-x-2 border-t border-[#22304a] pt-2 text-[11px] font-semibold">
            <span className="text-slate-400">Total</span>
            <span className="tabular text-right text-slate-200">
              {rsPaise(basic)}
            </span>
            <span className="tabular text-right text-slate-200">
              {rsPaise(gst)}
            </span>
            <span className="tabular text-right text-emerald-300">
              {rsPaise(total)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
