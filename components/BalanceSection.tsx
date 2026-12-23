"use client";

import { useState } from "react";
import { rsPaise } from "@/lib/format";

/**
 * Balance block from the Flex Foods sheet:
 *   Invoiced and Balance Amount  = received - invoiced basic
 *   GST                          = -invoiced GST
 *   Total Balance With GST       = sum of the two
 *   Need to Invoice (without GST)= PO basic - invoiced basic
 */
export function BalanceSection({
  poBasic,
  invoicedBasic,
  invoicedGst,
  received,
}: {
  poBasic: number;
  invoicedBasic: number;
  invoicedGst: number;
  received: number;
}) {
  const [open, setOpen] = useState(false);

  const invoicedAndBalance = received - invoicedBasic;
  const gstBalance = -invoicedGst;
  const totalBalance = invoicedAndBalance + gstBalance;
  const needToInvoice = poBasic - invoicedBasic;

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
            Balance
          </p>
          <h3 className="mt-1 text-sm font-bold text-white">
            Total balance with GST
          </h3>
        </div>
        <span className="shrink-0 text-[11px] text-slate-400">
          {open ? "Hide details ▾" : "Tap for details ▸"}
        </span>
      </button>

      <div className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
          <span className="text-slate-400">Total balance with GST</span>
          <span className="tabular text-base font-bold text-rose-400">
            {rsPaise(totalBalance)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Need to invoice (without GST)</span>
          <span className="tabular font-semibold text-amber-300">
            {rsPaise(needToInvoice)}
          </span>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-[#22304a] bg-[#0e1624] p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Balance details
          </p>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
              <span className="text-slate-400">Invoiced and balance amount</span>
              <span className="tabular font-semibold text-slate-200">
                {rsPaise(invoicedAndBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
              <span className="text-slate-400">GST</span>
              <span className="tabular font-semibold text-slate-200">
                {rsPaise(gstBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#1b2637] pb-1.5">
              <span className="font-semibold text-slate-200">
                Total balance with GST
              </span>
              <span className="tabular font-bold text-rose-400">
                {rsPaise(totalBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-slate-400">Need to invoice (without GST)</span>
              <span className="tabular font-semibold text-amber-300">
                {rsPaise(needToInvoice)}
              </span>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Invoiced and balance = received {rsPaise(received)} − invoiced basic{" "}
            {rsPaise(invoicedBasic)}. Need to invoice = PO basic{" "}
            {rsPaise(poBasic)} − invoiced basic {rsPaise(invoicedBasic)}.
          </p>
        </div>
      )}
    </section>
  );
}
