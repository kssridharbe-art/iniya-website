export interface ProjectDocument {
  label: string;
  meta: string;
  href: string;
  kind: "PO" | "Invoice";
}

/**
 * Source documents attached to a project. Files live in public/projects/<id>/
 * so they can be opened or downloaded straight from the dashboard.
 */
export const PROJECT_DOCUMENTS: Record<string, ProjectDocument[]> = {
  "PRJ-002": [
    {
      kind: "PO",
      label: "PO 1 - SIPL/WO/71/25-26 (amended)",
      meta: "Work order 21-01-2026 · 2,201.44 kWp · ₹33,94,841 incl. GST",
      href: "/projects/PRJ-002/PO-1-SIPL-WO-071-Amended.pdf",
    },
    {
      kind: "PO",
      label: "PO 2 - SIPL/WO/71/25-26 (amended, signed copy)",
      meta: "Work order 21-01-2026 · signed copy",
      href: "/projects/PRJ-002/PO-2-SIPL-WO-071-Amended-original.pdf",
    },
    {
      kind: "Invoice",
      label: "INV 07 - Rooftop 30%",
      meta: "09-06-2026 · ₹4,63,168 incl. GST",
      href: "/projects/PRJ-002/INV-07-Flex-Foods-RT-30.pdf",
    },
    {
      kind: "Invoice",
      label: "INV 09 - Ground mount 40% + Rooftop 20%",
      meta: "13-07-2026 · ₹10,49,158 incl. GST",
      href: "/projects/PRJ-002/INV-09-Flex-Foods-GM40-RT20.pdf",
    },
    {
      kind: "Invoice",
      label: "INV 16 - Ground mount 60%",
      meta: "11-08-2026 · ₹11,10,569 incl. GST",
      href: "/projects/PRJ-002/INV-16-Flex-Foods-GM60.pdf",
    },
    {
      kind: "Invoice",
      label: "INV 20 - Rooftop 30%",
      meta: "09-10-2026 · ₹4,63,168 incl. GST",
      href: "/projects/PRJ-002/INV-20-Flex-Foods-RT-30.pdf",
    },
  ],
};
