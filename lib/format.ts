export function rs(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  const sign = n < 0 ? "−" : "";
  return `${sign}₹${Math.abs(n).toLocaleString("en-IN")}`;
}

/** Rupees with paise, e.g. ₹33,94,841.12 */
export function rsPaise(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  const sign = n < 0 ? "−" : "";
  const fixed = Math.abs(n).toFixed(2);
  const [whole, frac] = fixed.split(".");
  const grouped = Number(whole).toLocaleString("en-IN");
  return `${sign}₹${grouped}.${frac}`;
}

export function pct(used: number, total: number | null): number | null {
  if (!total || total <= 0) return null;
  return Math.round((used / total) * 100);
}
