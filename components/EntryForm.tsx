"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { extractReceipt, type ExtractedReceipt } from "@/lib/receipt-extract";
import { INCOME_KINDS, withIncomeKind, type IncomeKind } from "@/lib/income-kind";

interface Props {
  projects: { id: string; name: string }[];
  categories: { name: string; type: "Expense" | "Income" }[];
}

interface BatchItem {
  id: string;
  fileName: string;
  found: string[];
  date: string;
  amount: string;
  payee: string;
  description: string;
  remarks: string;
  paymentMode: string;
  projectId: string;
  category: string;
  type: "Expense" | "Income";
  idemKey: string;
  status: "ready" | "saving" | "saved" | "error";
  message?: string;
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
  // Income entries: which bucket this money belongs to.
  const [incomeKind, setIncomeKind] = useState<IncomeKind>("Amount received");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [idemKey, setIdemKey] = useState(makeKey);

  // Form values are controlled so a scanned receipt can fill them in.
  const [transactionDate, setTransactionDate] = useState(todayISO());
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [category, setCategory] = useState(
    categories.find((c) => c.type === "Expense")?.name ?? "",
  );
  const [payeeOrCustomer, setPayeeOrCustomer] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  const [billProofLink, setBillProofLink] = useState("");
  const [remarks, setRemarks] = useState("");

  // Receipt upload state.
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [scanPct, setScanPct] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scan, setScan] = useState<ExtractedReceipt | null>(null);

  // Batch (several receipts at once).
  const [batch, setBatch] = useState<BatchItem[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ index: number; total: number } | null>(null);
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const options = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  function switchType(next: "Expense" | "Income") {
    setType(next);
    const first = categories.find((c) => c.type === next)?.name ?? "";
    setCategory(first);
  }

  /** Guess a category from the receipt wording / remarks. */
  function guessCategory(text: string, forType: "Expense" | "Income" = type): string | null {
    const t = text.toLowerCase();
    const rules: [RegExp, string][] = [
      [/\bfood\b|\bmeals?\b|\brestaurant\b|\bhotel\b|\bcanteen\b|\btiffin\b/, "Food"],
      [/\bdiesel\b|\bpetrol\b|\bfuel\b|\btravel\b|\btrip\b|\btransport\b|\bvehicle\b|\btoll\b/, "Vehicle / Transport"],
      [/\broom\b|\blodge\b|\bhotel stay\b|\baccommodation\b|\bstay\b/, "Accommodation"],
      [/\bsalary\b|\bwages?\b|\blabou?r\b|\bmanpower\b|\bpayment to staff\b/, "Manpower"],
      [/\bcement\b|\bsand\b|\baggregate\b|\bsteel\b|\bmaterial\b|\bhardware\b/, "Material"],
      [/\belectric\b|\bwiring\b|\bcable\b|\bswitch\b/, "Electrical"],
      [/\bmachine\b|\bequipment\b|\bhire\b|\brental\b|\bjcb\b|\bmachinery\b/, "Plant & Machinery"],
      [/\bcivil\b|\bmason\b|\bconcrete\b|\bplaster\b|\bbrick\b/, "Civil Work"],
    ];
    for (const [re, name] of rules) {
      if (re.test(t) && categories.some((c) => c.type === forType && c.name === name)) {
        return name;
      }
    }
    return null;
  }

  /** Match a project name mentioned in the receipt text (e.g. "food hosur"). */
  function guessProject(text: string): string | null {
    const t = text.toLowerCase();
    const hit = projects.find((p) => {
      const name = p.name.toLowerCase().trim();
      return name.length >= 3 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t);
    });
    return hit ? hit.id : null;
  }

  async function onFilePicked(file: File | null | undefined) {
    if (!file) return;
    setScanError(null);
    setScan(null);
    setScanning(true);
    setScanPct(0);
    try {
      const result = await extractReceipt(file, setScanPct);
      setScan(result);

      // Fill the form from what was read. Fields the receipt did not contain
      // are left as they were, so nothing is silently overwritten with a guess.
      if (result.date) setTransactionDate(result.date);
      if (result.amount !== null) setAmount(String(result.amount));
      if (result.payee) setPayeeOrCustomer(result.payee);
      if (result.description) setDescription(result.description);
      if (result.remarks) setRemarks(result.remarks);
      if (result.paymentMode) setPaymentMode(result.paymentMode);

      const guessed = guessCategory(`${result.text} ${result.remarks} ${result.description}`);
      if (guessed) setCategory(guessed);

      const guessedProject = guessProject(`${result.text} ${result.remarks} ${result.description}`);
      if (guessedProject) setProjectId(guessedProject);

      if (result.found.length === 0) {
        setScanError("Read the file, but could not find an amount or date. Fill the fields by hand.");
      }
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setScanning(false);
      setScanPct(0);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  /* ------------------------------------------------------------ batch */

  function buildBatchItem(fileName: string, r: ExtractedReceipt): BatchItem {
    const text = `${r.text} ${r.remarks} ${r.description}`;
    const cat =
      guessCategory(text, "Expense") ??
      categories.find((c) => c.type === "Expense")?.name ??
      "";
    const proj = guessProject(text) ?? projects[0]?.id ?? "";
    const hasAmount = r.amount !== null;
    return {
      id: makeKey(),
      fileName,
      found: r.found,
      date: r.date ?? todayISO(),
      amount: hasAmount ? String(r.amount) : "",
      payee: r.payee,
      description: r.description,
      remarks: r.remarks,
      paymentMode: r.paymentMode,
      projectId: proj,
      category: cat,
      type: "Expense",
      idemKey: makeKey(),
      status: "ready",
      message: hasAmount ? undefined : "No amount found — check this row",
    };
  }

  async function onFilesPicked(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;

    // One file: keep the single-entry flow (fills the form below).
    if (files.length === 1) {
      await onFilePicked(files[0]);
      return;
    }

    setBatchMessage(null);
    setBatchBusy(true);
    setBatch([]);
    const items: BatchItem[] = [];

    for (let i = 0; i < files.length; i++) {
      setBatchProgress({ index: i + 1, total: files.length });
      setScanPct(0);
      try {
        const result = await extractReceipt(files[i], setScanPct);
        items.push(buildBatchItem(files[i].name, result));
      } catch (e) {
        items.push({
          id: makeKey(),
          fileName: files[i].name,
          found: [],
          date: todayISO(),
          amount: "",
          payee: "",
          description: "",
          remarks: "",
          paymentMode: "Cash",
          projectId: projects[0]?.id ?? "",
          category: categories.find((c) => c.type === "Expense")?.name ?? "",
          type: "Expense",
          idemKey: makeKey(),
          status: "error",
          message: e instanceof Error ? e.message : "Could not read this file.",
        });
      }
      setBatch([...items]);
    }

    setBatchBusy(false);
    setBatchProgress(null);
    setScanPct(0);
    if (fileRef.current) fileRef.current.value = "";
  }

  function updateBatchItem(id: string, patch: Partial<BatchItem>) {
    setBatch((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function removeBatchItem(id: string) {
    setBatch((prev) => prev.filter((it) => it.id !== id));
  }

  async function saveAll() {
    setBatchSaving(true);
    setBatchMessage(null);
    const items = [...batch];
    let saved = 0;
    let failed = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.status === "saved") {
        saved++;
        continue;
      }

      const amountNum = Number(it.amount || 0);
      if (!it.date || !it.projectId || !it.category || !(amountNum > 0)) {
        items[i] = {
          ...it,
          status: "error",
          message: "Missing date, amount, project or category.",
        };
        setBatch([...items]);
        failed++;
        continue;
      }

      items[i] = { ...it, status: "saving", message: undefined };
      setBatch([...items]);

      try {
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionDate: it.date,
            projectId: it.projectId,
            transactionType: it.type,
            category: it.category,
            payeeOrCustomer: it.payee,
            description: it.description,
            amount: amountNum,
            paymentMode: it.paymentMode,
            paymentStatus: "Paid",
            billProofLink: "",
            remarks: it.remarks,
            idempotencyKey: it.idemKey,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          items[i] = {
            ...it,
            status: "error",
            message: json.error ?? "Could not save this entry.",
          };
          failed++;
        } else {
          items[i] = {
            ...it,
            status: "saved",
            message: json.transaction.transactionId,
          };
          saved++;
        }
      } catch {
        items[i] = { ...it, status: "error", message: "Network error. Try again." };
        failed++;
      }
      setBatch([...items]);
    }

    setBatchSaving(false);
    setBatchMessage(
      `Saved ${saved} of ${items.length}${failed ? `, ${failed} failed` : ""}.`,
    );
    if (saved > 0) router.refresh();
  }

  /* ------------------------------------------------------------ single save */

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const payload = {
      transactionDate,
      projectId,
      transactionType: type,
      category,
      payeeOrCustomer,
      description,
      amount: Number(amount || 0),
      paymentMode,
      paymentStatus,
      billProofLink,
      // Income entries carry their bucket (Amount received / Invoice raised /
      // PO) as a kind: tag in Remarks so the dashboard can total them.
      remarks: type === "Income" ? withIncomeKind(remarks, incomeKind) : remarks,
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
      // Reset the form for the next entry.
      setTransactionDate(todayISO());
      setPayeeOrCustomer("");
      setAmount("");
      setDescription("");
      setBillProofLink("");
      setRemarks("");
      setPaymentMode("Cash");
      setPaymentStatus("Paid");
      setScan(null);
      setScanError(null);
      setIdemKey(makeKey());
      router.refresh();
    } catch {
      setMessage({ kind: "err", text: "Network error. Check the connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  const batchReady = batch.filter((b) => b.status !== "saved").length;

  return (
    <div>
      {/* ---- Receipt scan / upload ---- */}
      <div
        className="card mb-4"
        style={{ borderStyle: "dashed", borderColor: "var(--line-2)" }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Scan receipts</span>
          <span className="muted text-xs">Image · PDF · Word · pick several</span>
        </div>

        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,application/pdf,.docx,.txt"
          className="hidden"
          onChange={(e) => onFilesPicked(e.target.files)}
        />
        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={scanning || batchBusy}
          onClick={() => fileRef.current?.click()}
        >
          {batchBusy
            ? `Reading ${batchProgress?.index ?? 1} of ${batchProgress?.total ?? 1}…`
            : scanning
              ? `Reading receipt… ${scanPct}%`
              : "Upload receipts & fill form"}
        </button>

        {scan && (
          <div className="mt-3 text-xs" role="status">
            <p style={{ color: "var(--good)" }}>
              Filled from {scan.fileName}
              {scan.ocr ? " (OCR)" : ""}
              {scan.found.length ? ` — ${scan.found.join(", ")}` : ""}
            </p>
            <details className="mt-1">
              <summary className="muted cursor-pointer">What was read</summary>
              <pre
                className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg p-2 text-[11px]"
                style={{ background: "var(--bg)", color: "var(--mute)" }}
              >
                {scan.text}
              </pre>
            </details>
          </div>
        )}

        {scanError && (
          <p className="mt-2 text-xs font-semibold" role="alert" style={{ color: "var(--bad)" }}>
            {scanError}
          </p>
        )}
      </div>

      {/* ---- Batch review ---- */}
      {batch.length > 0 ? (
        <div className="card">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">
              {batch.length} receipt{batch.length === 1 ? "" : "s"} read
            </h2>
            <button
              type="button"
              className="btn"
              disabled={batchSaving}
              onClick={() => {
                setBatch([]);
                setBatchMessage(null);
              }}
            >
              Clear
            </button>
          </div>

          <div className="space-y-3">
            {batch.map((it, idx) => (
              <div
                key={it.id}
                className="rounded-xl border p-3"
                style={{
                  borderColor:
                    it.status === "error"
                      ? "var(--bad)"
                      : it.status === "saved"
                        ? "var(--good)"
                        : "var(--line)",
                  background: "var(--panel-2)",
                }}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {idx + 1}. {it.fileName}
                    </p>
                    {it.status === "saved" && (
                      <p className="text-[11px]" style={{ color: "var(--good)" }}>
                        Saved {it.message}
                      </p>
                    )}
                    {it.status === "error" && (
                      <p className="text-[11px]" style={{ color: "var(--bad)" }}>
                        {it.message}
                      </p>
                    )}
                    {it.status === "ready" && it.message && (
                      <p className="text-[11px]" style={{ color: "var(--bar)" }}>
                        {it.message}
                      </p>
                    )}
                  </div>
                  {it.status !== "saved" && (
                    <button
                      type="button"
                      className="muted text-xs"
                      disabled={batchSaving}
                      onClick={() => removeBatchItem(it.id)}
                      aria-label={`Remove ${it.fileName}`}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {it.status !== "saved" && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="field">
                        Date
                        <input
                          type="date"
                          value={it.date}
                          onChange={(e) => updateBatchItem(it.id, { date: e.target.value })}
                        />
                      </label>
                      <label className="field">
                        Amount (₹)
                        <input
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          value={it.amount}
                          onChange={(e) => updateBatchItem(it.id, { amount: e.target.value })}
                        />
                      </label>
                    </div>

                    <label className="field">
                      Paid to
                      <input
                        maxLength={120}
                        value={it.payee}
                        onChange={(e) => updateBatchItem(it.id, { payee: e.target.value })}
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="field">
                        Project
                        <select
                          value={it.projectId}
                          onChange={(e) => updateBatchItem(it.id, { projectId: e.target.value })}
                        >
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Category
                        <select
                          value={it.category}
                          onChange={(e) => updateBatchItem(it.id, { category: e.target.value })}
                        >
                          {categories
                            .filter((c) => c.type === it.type)
                            .map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary mt-4 w-full"
            disabled={batchSaving || batchBusy || batchReady === 0}
            onClick={saveAll}
          >
            {batchSaving
              ? "Saving…"
              : batchReady === 0
                ? "All saved"
                : `Save ${batchReady} entr${batchReady === 1 ? "y" : "ies"}`}
          </button>

          {batchMessage && (
            <p
              className="mt-3 text-sm font-semibold"
              role="status"
              style={{
                color: batchMessage.includes("failed") ? "var(--bad)" : "var(--good)",
              }}
            >
              {batchMessage}
            </p>
          )}
        </div>
      ) : (
        <form className="card" onSubmit={onSubmit}>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(["Expense", "Income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`btn ${type === t ? "btn-primary" : ""}`}
                onClick={() => switchType(t)}
              >
                {t}
              </button>
            ))}
          </div>

          {type === "Income" && (
            <label className="field">
              This income is for
              <select
                name="incomeKind"
                value={incomeKind}
                onChange={(e) => setIncomeKind(e.target.value as IncomeKind)}
              >
                {INCOME_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="field">
            Date
            <input
              type="date"
              name="transactionDate"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
            />
          </label>

          <label className="field">
            Project
            <select
              name="projectId"
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            Category
            <select
              name="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {options.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            {type === "Expense" ? "Paid to" : "Received from"}
            <input
              name="payeeOrCustomer"
              maxLength={120}
              placeholder="Vendor or customer"
              value={payeeOrCustomer}
              onChange={(e) => setPayeeOrCustomer(e.target.value)}
            />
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
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>

          <label className="field">
            Description
            <input
              name="description"
              maxLength={300}
              placeholder="What was it for"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="field">
              Payment mode
              <select
                name="paymentMode"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
              >
                {["Cash", "UPI", "Bank Transfer", "Cheque", "Card", "Other"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Payment status
              <select
                name="paymentStatus"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
              >
                {["Paid", "Unpaid", "Partial"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            Bill / proof link
            <input
              name="billProofLink"
              maxLength={500}
              placeholder="OneDrive link (optional)"
              value={billProofLink}
              onChange={(e) => setBillProofLink(e.target.value)}
            />
          </label>

          <label className="field">
            Remarks
            <input
              name="remarks"
              maxLength={300}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </label>

          <button className="btn btn-primary w-full" type="submit" disabled={saving || scanning}>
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
      )}
    </div>
  );
}
