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
  "PRJ-001": [
    {
      id: "DOC-PO-26-3203",
      projectId: "PRJ-001",
      kind: "PO",
      number: "PO-26-3203",
      label: "PO-26-3203 - Sharda Motors work order (Fourth Partner Energy)",
      date: "2026-02-17",
      basic: 954234,
      gst: 171762.12,
      total: 1125996.12,
      fileName: "PO-26-3203-Sharda-Motors-WO.pdf",
      mime: "application/pdf",
      size: 544355,
      href: "/projects/PRJ-001/PO-26-3203-Sharda-Motors-WO.pdf",
    },
    {
      id: "DOC-INV-48",
      projectId: "PRJ-001",
      kind: "Invoice",
      number: "48/25-26",
      label: "INV 48/25-26 - Sharda Motors 30%",
      date: "2026-03-25",
      basic: 286270,
      gst: 51528,
      total: 337799,
      fileName: "INV-48-Sharda-Motors-30.pdf",
      mime: "application/pdf",
      size: 1322563,
      href: "/projects/PRJ-001/INV-48-Sharda-Motors-30.pdf",
    },
    {
      id: "DOC-INV-02",
      projectId: "PRJ-001",
      kind: "Invoice",
      number: "02/26-27",
      label: "INV 02/26-27 - Sharda Motors 50%",
      date: "2026-05-04",
      basic: 477117,
      gst: 85882,
      total: 562998,
      fileName: "INV-02-Sharda-Motors-50.pdf",
      mime: "application/pdf",
      size: 650297,
      href: "/projects/PRJ-001/INV-02-Sharda-Motors-50.pdf",
    },
    {
      id: "DOC-INV-10",
      projectId: "PRJ-001",
      kind: "Invoice",
      number: "10/26-27",
      label: "INV 10/26-27 - Sharda Motors 20%",
      date: "2026-07-20",
      basic: 190847,
      gst: 34352,
      total: 225199,
      fileName: "INV-10-Sharda-Motors-20.pdf",
      mime: "application/pdf",
      size: 639541,
      href: "/projects/PRJ-001/INV-10-Sharda-Motors-20.pdf",
    },
  ],
  "PRJ-003": [
    {
      id: "DOC-PO-SWEPL-0115",
      projectId: "PRJ-003",
      kind: "PO",
      number: "SWEPL/PO/2026-27/0115",
      label: "PO SWEPL/PO/2026-27/0115 - So-Watt Energy",
      date: "2026-11-21",
      basic: 195000,
      gst: 35100,
      total: 230100,
      fileName: "PO-SWEPL-0115.pdf",
      mime: "application/pdf",
      size: 279603,
      href: "/projects/PRJ-003/PO-SWEPL-0115.pdf",
    },
    {
      id: "DOC-INV-22",
      projectId: "PRJ-003",
      kind: "Invoice",
      number: "22/26-27",
      label: "INV 22/26-27 - So-Watt Tiruppur",
      date: "2026-12-21",
      basic: 195000,
      gst: 35100,
      total: 230100,
      fileName: "INV-22-So-Watt-Tiruppur.pdf",
      mime: "application/pdf",
      size: 597467,
      href: "/projects/PRJ-003/INV-22-So-Watt-Tiruppur.pdf",
    },
  ],
  "PRJ-004": [
    {
      id: "DOC-PO-27-2411",
      projectId: "PRJ-004",
      kind: "PO",
      number: "PO-27-2411",
      label: "PO-27-2411 - FSL Chengalpattu work order",
      date: "2026-12-02",
      basic: 339481,
      gst: 61106.58,
      total: 400587.58,
      fileName: "PO-27-2411-FSL.pdf",
      mime: "application/pdf",
      size: 545374,
      href: "/projects/PRJ-004/PO-27-2411-FSL.pdf",
    },
    {
      id: "DOC-INV-21",
      projectId: "PRJ-004",
      kind: "Invoice",
      number: "21/26-27",
      label: "INV 21/26-27 - FSL 60%",
      date: "2026-12-04",
      basic: 203689,
      gst: 36664,
      total: 240353,
      fileName: "INV-21-FSL-60.pdf",
      mime: "application/pdf",
      size: 639481,
      href: "/projects/PRJ-004/INV-21-FSL-60.pdf",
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
