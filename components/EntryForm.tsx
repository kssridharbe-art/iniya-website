"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  projects: { id: string; name: string }[];
  categories: { name: string; type: "Expense" | "Income" }[];
}

function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

function makeKey(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function EntryForm({ projects, categories }: Props) {
  const router = useRouter();
  const [type, setType] = useState<"Expense" | "Income">("Expense");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [idemKey] = useState(makeKey);

  const options = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const form = new FormData(e.currentTarget);
    const payload = {
      transactionDate: String(form.get("transactionDate") ?? ""),
      projectId: String(form.get("projectId") ?? ""),
      transactionType: type,
      category: String(form.get("category") ?? ""),
      payeeOrCustomer: String(form.get("payeeOrCustomer") ?? ""),
      description: String(form.get("description") ?? ""),
      amount: Number(form.get("amount") ?? 0),
      paymentMode: String(form.get("paymentMode") ?? "Cash"),
      paymentStatus: String(form.get("paymentStatus") ?? "Paid"),
      billProofLink: String(form.get("billProofLink") ?? ""),
      remarks: String(form.get("remarks") ?? ""),
      idempotencyKey: idemKey,
    };

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage({ kind: "err", text: json.error ?? "Could not save the entry." });
        return;
      }
      setMessage({ kind: "ok", text: `Saved ${json.transaction.transactionId}` });
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch {
      setMessage({ kind: "err", text: "Network error. Check the connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(["Expense", "Income"] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`btn ${type === t ? "btn-primary" : ""}`}
            onClick={() => setType(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <label className="field">
        Date
        <input type="date" name="transactionDate" required defaultValue={todayISO()} />
      </label>

      <label className="field">
        Project
        <select name="projectId" required defaultValue={projects[0]?.id ?? ""}>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Category
        <select name="category" required defaultValue={options[0]?.name ?? ""}>
          {options.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        {type === "Expense" ? "Paid to" : "Received from"}
        <input name="payeeOrCustomer" maxLength={120} placeholder="Vendor or customer" />
      </label>

      <label className="field">
        Amount (₹)
        <input
          type="number"
          name="amount"
          min="1"
          step="1"
          inputMode="numeric"
          required
          placeholder="0"
        />
      </label>

      <label className="field">
        Description
        <input name="description" maxLength={300} placeholder="What was it for" />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="field">
          Payment mode
          <select name="paymentMode" defaultValue="Cash">
            {["Cash", "UPI", "Bank Transfer", "Cheque", "Card", "Other"].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Payment status
          <select name="paymentStatus" defaultValue="Paid">
            {["Paid", "Unpaid", "Partial"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        Bill / proof link
        <input name="billProofLink" maxLength={500} placeholder="OneDrive link (optional)" />
      </label>

      <label className="field">
        Remarks
        <input name="remarks" maxLength={300} />
      </label>

      <button className="btn btn-primary w-full" type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save entry"}
      </button>

      {message && (
        <p
          className="mt-3 text-sm font-semibold"
          role="status"
          style={{ color: message.kind === "ok" ? "var(--good)" : "var(--bad)" }}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
