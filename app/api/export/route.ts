import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isConfigured } from "@/lib/env";
import { getFinance, getProjects, getTransactions, summarize } from "@/lib/data";
import { gstOf } from "@/lib/project-finance";
import { incomeTotals } from "@/lib/income-kind";

/**
 * Project export for the header chips.
 *   GET /api/export?projectId=PRJ-002&format=xlsx   -> Excel workbook
 *   GET /api/export?projectId=PRJ-002&format=pdf    -> PDF summary
 * Uses the same figures the dashboard shows (PO basic, invoices, receipts).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const projectId = (url.searchParams.get("projectId") ?? "").trim();
  const format = (url.searchParams.get("format") ?? "xlsx").toLowerCase();
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  try {
    const [projects, transactions, finance] = await Promise.all([
      getProjects(),
      getTransactions(),
      getFinance(projectId),
    ]);
    const project = projects.find((p) => p.projectId === projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const poBasic = finance?.po?.basic ?? 0;
    const invoices = finance?.invoices ?? [];
    const receipts = finance?.receipts ?? [];
    const invoicedBasic = invoices.reduce((s, d) => s + d.basic, 0);
    const invoicedGst = Math.round(invoicedBasic * 0.18);
    const received = receipts.reduce((s, r) => s + r.amount, 0);
    const summary = summarize([project], transactions, {
      [projectId]: received,
    }).projects[0];
    const rows = transactions
      .filter((t) => t.projectId === projectId)
      .sort((a, b) => (a.transactionDate < b.transactionDate ? 1 : -1));
    const categories = summary.byCategory;
    const remaining = poBasic - invoicedBasic;
    // Amount received = Finance-tab receipts + Income entries tagged Amount
    // received, the same figure the dashboard shows.
    const amountReceived = summary.receipts;
    const incomeReceivedRows = incomeTotals(rows).receivedRows.map((r) => ({
      date: r.date,
      amount: r.amount,
    }));
    const allReceipts = [...receipts, ...incomeReceivedRows];

    if (format === "pdf") {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const money = (n: number) =>
        `Rs ${Math.abs(n).toLocaleString("en-IN")}${n < 0 ? " (cr)" : ""}`;
      let y = 48;

      doc.setFontSize(16);
      doc.text(`${project.projectName} - Project Summary`, 40, y);
      y += 18;
      doc.setFontSize(10);
      doc.text(
        `${project.projectId}  |  ${project.client || "-"}  |  ${project.location || "-"}`,
        40,
        y,
      );
      y += 14;
      doc.text(`Generated ${new Date().toISOString().slice(0, 10)}`, 40, y);
      y += 26;

      doc.setFontSize(12);
      doc.text("Finance (without GST)", 40, y);
      y += 16;
      doc.setFontSize(10);
      const financeLines: [string, string][] = [
        ["PO value (basic)", money(poBasic)],
        ["Invoice raised (basic)", money(invoicedBasic)],
        ["Invoice raised (GST 18%)", money(invoicedGst)],
        ["Invoice raised (total)", money(invoicedBasic + invoicedGst)],
        ["Amount received", money(amountReceived)],
        ["Invoice remaining (basic)", money(remaining)],
        ["Invoices", String(invoices.length)],
        ["Receipts", String(allReceipts.length)],
      ];
      for (const [label, value] of financeLines) {
        doc.text(label, 40, y);
        doc.text(value, 300, y);
        y += 14;
      }

      y += 12;
      doc.setFontSize(12);
      doc.text("Project totals", 40, y);
      y += 16;
      doc.setFontSize(10);
      const totals: [string, string][] = [
        ["Expenses", money(summary.expenses)],
        ["Net cash", money(summary.netCash)],
        ["Supplier payments", money(summary.supplierPayments)],
      ];
      for (const [label, value] of totals) {
        doc.text(label, 40, y);
        doc.text(value, 300, y);
        y += 14;
      }

      if (categories.length > 0) {
        y += 12;
        if (y > 700) {
          doc.addPage();
          y = 48;
        }
        doc.setFontSize(12);
        doc.text("Expenses by category", 40, y);
        y += 16;
        doc.setFontSize(9);
        for (const c of categories) {
          doc.text(c.category, 40, y);
          doc.text(money(c.amount), 300, y);
          y += 12;
          if (y > 780) {
            doc.addPage();
            y = 48;
          }
        }
      }

      if (invoices.length > 0) {
        y += 12;
        doc.setFontSize(12);
        doc.text("Invoices raised", 40, y);
        y += 16;
        doc.setFontSize(9);
        for (const inv of invoices) {
          const gst = gstOf(inv.basic);
          doc.text(
            `${inv.number}   ${inv.date}   basic ${money(inv.basic)}   GST ${money(gst)}   total ${money(inv.basic + gst)}`,
            40,
            y,
          );
          y += 12;
          if (y > 760) {
            doc.addPage();
            y = 48;
          }
        }
      }

      if (allReceipts.length > 0) {
        y += 12;
        doc.setFontSize(12);
        doc.text("Amount received", 40, y);
        y += 16;
        doc.setFontSize(9);
        for (const r of allReceipts) {
          doc.text(`${r.date}   ${money(r.amount)}`, 40, y);
          y += 12;
          if (y > 760) {
            doc.addPage();
            y = 48;
          }
        }
      }

      if (rows.length > 0) {
        y += 12;
        if (y > 700) {
          doc.addPage();
          y = 48;
        }
        doc.setFontSize(12);
        doc.text("Transactions", 40, y);
        y += 16;
        doc.setFontSize(8);
        for (const t of rows) {
          const line = `${t.transactionDate}  ${t.transactionType}  ${t.category}  ${t.payeeOrCustomer || t.description}  ${money(t.amount)}`;
          doc.text(line.slice(0, 110), 40, y);
          y += 11;
          if (y > 780) {
            doc.addPage();
            y = 48;
          }
        }
      }

      const bytes = Buffer.from(doc.output("arraybuffer"));
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${projectId}-summary.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Excel workbook
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();

    const summaryRows: unknown[][] = [
      ["Project", project.projectName],
      ["Project ID", project.projectId],
      ["Client", project.client],
      ["Location", project.location],
      ["Status", project.projectStatus],
      ["Start", project.startDate],
      ["Target completion", project.targetCompletion],
      [],
      ["Finance (without GST)", ""],
      ["PO value (basic)", poBasic],
      ["Invoice raised (basic)", invoicedBasic],
      ["Invoice raised (GST 18%)", invoicedGst],
      ["Invoice raised (total)", invoicedBasic + invoicedGst],
      ["Amount received", amountReceived],
      ["Invoice remaining (basic)", remaining],
      [],
      ["Project totals", ""],
      ["Expenses", summary.expenses],
      ["Net cash", summary.netCash],
      ["Supplier payments", summary.supplierPayments],
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(summaryRows),
      "Summary",
    );

    const categoryRows: unknown[][] = [
      ["Category", "Amount"],
      ...categories.map((c) => [c.category, c.amount]),
      ["Total", categories.reduce((s, c) => s + c.amount, 0)],
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(categoryRows),
      "Categories",
    );

    const invoiceRows: unknown[][] = [
      ["Invoice", "Date", "Basic", "GST", "Total"],
      ...invoices.map((inv) => {
        const gst = gstOf(inv.basic);
        return [inv.number, inv.date, inv.basic, gst, inv.basic + gst];
      }),
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(invoiceRows),
      "Invoices",
    );

    const receiptRows: unknown[][] = [
      ["Date", "Amount"],
      ...allReceipts.map((r) => [r.date, r.amount]),
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(receiptRows),
      "Amount received",
    );

    const txRows: unknown[][] = [
      [
        "Transaction ID",
        "Date",
        "Type",
        "Category",
        "Payee",
        "Description",
        "Amount",
        "Payment mode",
        "Status",
      ],
      ...rows.map((t) => [
        t.transactionId,
        t.transactionDate,
        t.transactionType,
        t.category,
        t.payeeOrCustomer,
        t.description,
        t.amount,
        t.paymentMode,
        t.paymentStatus,
      ]),
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(txRows),
      "Transactions",
    );

    const out = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(out), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${projectId}-summary.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("Export failed", e);
    return NextResponse.json({ error: "Could not build the export" }, { status: 502 });
  }
}
