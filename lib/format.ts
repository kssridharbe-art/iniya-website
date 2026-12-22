export function rs(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  const sign = n < 0 ? "−" : "";
  return `${sign}₹${Math.abs(n).toLocaleString("en-IN")}`;
}

export function pct(used: number, total: number | null): number | null {
  if (!total || total <= 0) return null;
  return Math.round((used / total) * 100);
}
