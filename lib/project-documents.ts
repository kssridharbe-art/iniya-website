export interface ProjectDocument {
  id: string;
  projectId: string;
  kind: "PO" | "Invoice";
  number: string;
  label: string;
  date: string;
  basic: number | null;
  gst: number | null;
  total: number | null;
  fileName: string;
  mime: string;
  size: number;
  href: string;
}

/**
 * Source documents shipped with the app. Files live in public/projects/<id>/
 * so they can be viewed or downloaded straight from the dashboard.
 * Uploaded invoices and PO files are stored in the workbook's Documents tab
 * (see lib/documents-sheet.ts and app/api/documents).
 */
export const PROJECT_DOCUMENTS: Record<string, ProjectDocument[]> = {
  "PRJ-002": [
    {
      id: "DOC-PO-1",
      projectId: "PRJ-002",
      kind: "PO",
      number: "SIPL/WO/71/25-26",
      label: "PO 1 - SIPL/WO/71/25-26 (amended)",
      date: "2026-01-21",
      basic: 2876984,
      gst: 517857,
      total: 3394841,
      fileName: "PO-1-SIPL-WO-071-Amended.pdf",
      mime: "application/pdf",
      size: 581557,
      href: "/projects/PRJ-002/PO-1-SIPL-WO-071-Amended.pdf",
    },
    {
      id: "DOC-PO-2",
      projectId: "PRJ-002",
      kind: "PO",
      number: "SIPL/WO/71/25-26",
      label: "PO 2 - SIPL/WO/71/25-26 (amended, signed copy)",
      date: "2026-01-21",
      basic: null,
      gst: null,
      total: null,
      fileName: "PO-2-SIPL-WO-071-Amended-original.pdf",
      mime: "application/pdf",
      size: 1771861,
      href: "/projects/PRJ-002/PO-2-SIPL-WO-071-Amended-original.pdf",
    },
    {
      id: "DOC-INV-07",
      projectId: "PRJ-002",
      kind: "Invoice",
      number: "INV 07",
      label: "INV 07 - Rooftop 30%",
      date: "2026-06-09",
      basic: 392515,
      gst: 70653,
      total: 463168,
      fileName: "INV-07-Flex-Foods-RT-30.pdf",
      mime: "application/pdf",
      size: 644820,
      href: "/projects/PRJ-002/INV-07-Flex-Foods-RT-30.pdf",
    },
    {
      id: "DOC-INV-09",
      projectId: "PRJ-002",
      kind: "Invoice",
      number: "INV 09",
      label: "INV 09 - Ground mount 40% + Rooftop 20%",
      date: "2026-07-13",
      basic: 889117,
      gst: 160041,
      total: 1049158,
      fileName: "INV-09-Flex-Foods-GM40-RT20.pdf",
      mime: "application/pdf",
      size: 646424,
      href: "/projects/PRJ-002/INV-09-Flex-Foods-GM40-RT20.pdf",
    },
    {
      id: "DOC-INV-16",
      projectId: "PRJ-002",
      kind: "Invoice",
      number: "INV 16",
      label: "INV 16 - Ground mount 60%",
      date: "2026-08-11",
      basic: 941160,
      gst: 169409,
      total: 1110569,
      fileName: "INV-16-Flex-Foods-GM60.pdf",
      mime: "application/pdf",
      size: 520190,
      href: "/projects/PRJ-002/INV-16-Flex-Foods-GM60.pdf",
    },
    {
      id: "DOC-INV-20",
      projectId: "PRJ-002",
      kind: "Invoice",
      number: "INV 20",
      label: "INV 20 - Rooftop 30%",
      date: "2026-10-09",
      basic: 392515,
      gst: 70653,
      total: 463168,
      fileName: "INV-20-Flex-Foods-RT-30.pdf",
      mime: "application/pdf",
      size: 522013,
      href: "/projects/PRJ-002/INV-20-Flex-Foods-RT-30.pdf",
    },
  ],
};

export interface PoLine {
  description: string;
  qty: string;
  rate: number;
  amount: number;
}

export interface PoSummary {
  number: string;
  date: string;
  basic: number;
  gst: number;
  total: number;
  lines: PoLine[];
}

/** Purchase order breakdown shown in the PO section on the dashboard. */
export const PROJECT_PO: Record<string, PoSummary> = {
  "PRJ-002": {
    number: "SIPL/WO/71/25-26",
    date: "2026-01-21",
    basic: 2876984,
    gst: 517857.12,
    total: 3394841.12,
    lines: [
      {
        description: "Installation & Commissioning - 1189.44 kWp Rooftop",
        qty: "1189.44 kWp",
        rate: 1100,
        amount: 1308384,
      },
      {
        description: "Installation & Commissioning - 1012 kWp Ground Mounted",
        qty: "1012.00 kWp",
        rate: 1550,
        amount: 1568600,
      },
    ],
  },
};

export interface ReceiptEntry {
  date: string;
  amount: number;
}

/** Payments received against the raised invoices. */
export const PROJECT_RECEIPTS: Record<string, ReceiptEntry[]> = {
  "PRJ-002": [
    { date: "2026-06-22", amount: 384664 },
    { date: "2026-07-24", amount: 300000 },
    { date: "2026-08-04", amount: 200000 },
    { date: "2026-08-14", amount: 176735 },
    { date: "2026-09-03", amount: 400000 },
    { date: "2026-09-22", amount: 350000 },
    { date: "2026-10-16", amount: 122104 },
  ],
};

/** Basic + GST totals for the documents that carry amounts. */
export function documentTotals(docs: ProjectDocument[]) {
  const sum = (pick: (d: ProjectDocument) => number | null) =>
    docs.reduce((s, d) => s + (pick(d) ?? 0), 0);
  return {
    basic: sum((d) => d.basic),
    gst: sum((d) => d.gst),
    total: sum((d) => d.total),
  };
}
