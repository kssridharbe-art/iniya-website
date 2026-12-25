import type { ProjectDocument } from "@/lib/project-documents";

/**
 * Documents tab layout (Google Sheets, tab "Documents", header row 1):
 *   A Project ID | B Doc ID | C Kind | D Number | E Label | F Date
 *   G Basic | H GST | I Total | J File Name | K Mime | L Size
 *   M Uploaded By | N Uploaded At | O Source | P Replaces
 *   Q Drive File ID | R Drive Link
 *
 * Source:
 *   upload - a file uploaded from the app (bytes live in Google Drive)
 *   edit   - an override of a shipped document's number/date/amounts
 */
export const DOCUMENTS_HEADER = [
  "Project ID",
  "Doc ID",
  "Kind",
  "Number",
  "Label",
  "Date",
  "Basic",
  "GST",
  "Total",
  "File Name",
  "Mime",
  "Size",
  "Uploaded By",
  "Uploaded At",
  "Source",
  "Replaces",
  "Drive File ID",
  "Drive Link",
];

export const DOCUMENTS_RANGE = "Documents!A2:R";
export const DOCUMENTS_COLUMNS = 18;

export interface StoredDocument {
  projectId: string;
  id: string;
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
  uploadedBy: string;
  uploadedAt: string;
  source: "upload" | "edit";
  replaces: string;
  driveFileId: string;
  driveLink: string;
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function sheetDate(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    const ms = Math.round((v - 25569) * 86400 * 1000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  const iso = s.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return s;
}

export function documentToRow(d: StoredDocument): unknown[] {
  return [
    d.projectId,
    d.id,
    d.kind,
    d.number,
    d.label,
    d.date,
    d.basic ?? "",
    d.gst ?? "",
    d.total ?? "",
    d.fileName,
    d.mime,
    d.size,
    d.uploadedBy,
    d.uploadedAt,
    d.source,
    d.replaces,
    d.driveFileId,
    d.driveLink,
  ];
}

export function rowToDocument(v: unknown[]): StoredDocument | null {
  const id = str(v[1]);
  const projectId = str(v[0]);
  if (!id || !projectId) return null;
  const kind = str(v[2]) === "PO" ? "PO" : "Invoice";
  return {
    projectId,
    id,
    kind,
    number: str(v[3]),
    label: str(v[4]),
    date: sheetDate(v[5]),
    basic: num(v[6]),
    gst: num(v[7]),
    total: num(v[8]),
    fileName: str(v[9]),
    mime: str(v[10]),
    size: num(v[11]) ?? 0,
    uploadedBy: str(v[12]),
    uploadedAt: str(v[13]),
    source: str(v[14]) === "edit" ? "edit" : "upload",
    replaces: str(v[15]),
    driveFileId: str(v[16]),
    driveLink: str(v[17]),
  };
}

/** A stored document in the shape the Documents UI already renders. */
export function toProjectDocument(d: StoredDocument): ProjectDocument {
  return {
    id: d.id,
    projectId: d.projectId,
    kind: d.kind,
    number: d.number,
    label: d.label,
    date: d.date,
    basic: d.basic,
    gst: d.gst,
    total: d.total,
    fileName: d.fileName,
    mime: d.mime,
    size: d.size,
    href:
      d.driveFileId || d.source === "upload"
        ? `/api/documents/file?id=${encodeURIComponent(d.id)}`
        : d.driveLink,
  };
}
