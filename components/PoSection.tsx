"use client";

import { useState } from "react";
import { rsPaise } from "@/lib/format";
import { COMPANY } from "@/lib/company";
import type { PoSummary } from "@/lib/project-documents";

/**
 * Purchase order summary: Basic, GST and Total as separate rows.
 * Tap the card to expand the PO line items (the two scope amounts).
 */
export function PoSection({ po }: { po: PoSummary }) {
  const [open, setOpen] = useState(false);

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
            Purchase order
          </p>
          <h3 className="mt-1 text-sm font-bold text-white">{po.number}</h3>
          <p className="text-[11px] text-slate-500">Dated {po.date}</p>
        </div>
        <span className="shrink-0 text-[11px] text-slate-400">
          {open ? "Hide details ▾" : "Tap for details ▸"}
        </span>
      </button>

      <div className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">Basic (without GST)</span>
          <span className="tabular font-semibold text-slate-200">
            {rsPaise(po.basic)}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">GST @ 18%</span>
          <span className="tabular font-semibold text-slate-200">
            {rsPaise(po.gst)}
          </span>
        </div>
        <div className="flex items-center justify-between pt-0.5">
          <span className="font-semibold text-slate-200">Total (with GST)</span>
          <span className="tabular text-base font-bold text-emerald-300">
            {rsPaise(po.total)}
          </span>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-[#22304a] bg-[#0e1624] p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            PO details · {po.lines.length} items
          </p>
          <div className="mb-3 border-b border-[#1b2637] pb-2 text-[11px]">
            <p className="font-semibold text-slate-200">{COMPANY.name}</p>
            {COMPANY.addressLines.map((line) => (
              <p key={line} className="text-slate-400">
                {line}
              </p>
            ))}
            <p className="mt-1 text-slate-400">
              GSTIN: <span className="font-semibold text-slate-200">{COMPANY.gstin}</span>
            </p>
            <p className="text-slate-400">
              PAN: <span className="font-semibold text-slate-200">{COMPANY.pan}</span>
            </p>
          </div>
          {po.lines.map((l) => (
            <div
              key={l.description}
              className="border-b border-[#1b2637] py-2 text-[11px] last:border-0"
            >
              <p className="font-semibold text-slate-200">{l.description}</p>
              <p className="mt-0.5 text-slate-500">
                {l.qty} × ₹{l.rate.toLocaleString("en-IN")}
              </p>
              <p className="tabular mt-0.5 font-bold text-slate-200">
                {rsPaise(l.amount)}
              </p>
            </div>
          ))}
          <p className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Basic total</span>
            <span className="tabular font-semibold text-slate-200">
              {rsPaise(po.lines.reduce((s, l) => s + l.amount, 0))}
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
