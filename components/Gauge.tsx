"use client";

/**
 * 270-degree dial gauge: percent in the centre, label below, optional sub line.
 * Used by the dashboard (budget used, receipts vs spend) and the finance
 * panel (PO value, invoice raised, invoice remaining).
 */
export function Gauge({
  value,
  label,
  sub,
  color = "#10b981",
  percent = 0,
}: {
  value: string;
  label: string;
  sub?: string;
  color?: string;
  /** 0-100; drives the arc length. Defaults to an empty ring. */
  percent?: number;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  // 270-degree sweep, starting at 135deg (bottom-left) like a dial.
  const sweep = c * 0.75;
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = (clamped / 100) * sweep;
  return (
    <div className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="#1e2a3d"
            strokeWidth="10"
            strokeDasharray={`${sweep} ${c}`}
            transform="rotate(135 50 50)"
          />
          {filled > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${c}`}
              transform="rotate(135 50 50)"
            />
          )}
        </svg>
        <span className="tabular text-lg font-bold text-white">{value}</span>
      </div>
      <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      {sub && <p className="text-center text-[10px] text-slate-500">{sub}</p>}
    </div>
  );
}
