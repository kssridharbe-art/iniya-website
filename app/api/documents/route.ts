import { NextResponse } from "next/server";
import { getCurrentUser, canWrite } from "@/lib/auth/current-user";
import { isConfigured } from "@/lib/env";
import { backend } from "@/lib/data";
import { toProjectDocument, type StoredDocument } from "@/lib/documents-sheet";

/**
 * Project documents (uploaded PO / invoice files and edits to shipped ones).
 * Metadata lives in the workbook's Documents tab and file bytes in the
 * Document Files tab, so every device sees the same documents.
 */

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const projectId = (url.searchParams.get("projectId") ?? "").trim();
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  try {
    if (backend() === "demo") {
      const { getDemoDocuments } = await import("@/lib/data/demo");
      const docs = await getDemoDocuments(projectId);
      return NextResponse.json({ documents: docs.map(toProjectDocument) });
    }
    if (backend() === "google") {
      const { getProjectDocuments } = await import("@/lib/google-sheets/repository");
      const docs = await getProjectDocuments(projectId);
      return NextResponse.json({ documents: docs.map(toProjectDocument) });
    }
    return NextResponse.json({ documents: [] });
  } catch (e) {
    console.error("Document read failed", e);
    return NextResponse.json({ error: "Could not read documents" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "View-only users cannot upload" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
  }

  const projectId = String(form.get("projectId") ?? "").trim();
  const id = String(form.get("id") ?? "").trim();
  const kindRaw = String(form.get("kind") ?? "Invoice");
  const kind: "PO" | "Invoice" = kindRaw === "PO" ? "PO" : "Invoice";
  const number = String(form.get("number") ?? "").trim();
  const date = String(form.get("date") ?? "").trim();
  const label = String(form.get("label") ?? "").trim();
  const existingFileName = String(form.get("fileName") ?? "").trim();
  const existingMime = String(form.get("mime") ?? "").trim();
  const existingSize = Number(form.get("size") ?? 0) || 0;
  const replaces = String(form.get("replaces") ?? "").trim();
  const sourceRaw = String(form.get("source") ?? "upload");
  const source: "upload" | "edit" = sourceRaw === "edit" ? "edit" : "upload";
  const numOrNull = (v: FormDataEntryValue | null): number | null => {
    const s = String(v ?? "").trim();
    if (s === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const basic = numOrNull(form.get("basic"));
  const gst = numOrNull(form.get("gst"));
  const total = numOrNull(form.get("total"));
  const file = form.get("file");

  if (!projectId || !number) {
    return NextResponse.json(
      { error: "projectId and number are required" },
      { status: 400 },
    );
  }

  let bytes: Buffer | undefined;
  let fileName = existingFileName;
  let mime = existingMime;
  let size = existingSize;
  let hasFile = false;

  if (file instanceof File && file.size > 0) {
    bytes = Buffer.from(await file.arrayBuffer());
    fileName = file.name;
    mime = file.type || "application/octet-stream";
    size = file.size;
    hasFile = true;
  }

  // A record with its own file is served from the workbook; one that only
  // overrides a shipped document's fields keeps the shipped file link.
  const effectiveSource: "upload" | "edit" = hasFile ? "upload" : source;

  const doc: StoredDocument = {
    projectId,
    id:
      id ||
      `UPL-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
    kind,
    number,
    label: label || `${number} - ${fileName.replace(/\.[^.]+$/, "")}`,
    date: date || new Date().toISOString().slice(0, 10),
    basic,
    gst,
    total,
    fileName,
    mime,
    size,
    uploadedBy: user.email,
    uploadedAt: new Date().toISOString(),
    source: effectiveSource,
    replaces,
    driveFileId: "",
    driveLink: "",
  };

  try {
    if (backend() === "demo") {
      const { saveDemoDocument } = await import("@/lib/data/demo");
      await saveDemoDocument(doc, bytes);
      return NextResponse.json({ document: toProjectDocument(doc) });
    }
    if (backend() === "google") {
      const { saveDocument } = await import("@/lib/google-sheets/repository");
      const saved = await saveDocument(doc, bytes);
      const { mirrorDocument } = await import("@/lib/excel/mirror");
      await mirrorDocument(saved);
      return NextResponse.json({ document: toProjectDocument(saved) });
    }
    return NextResponse.json(
      { error: "Document upload needs the Google Sheets backend" },
      { status: 501 },
    );
  } catch (e) {
    console.error("Document save failed", e);
    return NextResponse.json({ error: "Could not save the document" }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(user)) {
    return NextResponse.json({ error: "View-only users cannot delete" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const id = (url.searchParams.get("id") ?? "").trim();
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  try {
    if (backend() === "demo") {
      const { deleteDemoDocument } = await import("@/lib/data/demo");
      await deleteDemoDocument(id);
      return NextResponse.json({ ok: true });
    }
    if (backend() === "google") {
      const { deleteDocument } = await import("@/lib/google-sheets/repository");
      await deleteDocument(id);
      const { mirrorDocumentDelete } = await import("@/lib/excel/mirror");
      await mirrorDocumentDelete(id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Document delete failed", e);
    return NextResponse.json({ error: "Could not delete the document" }, { status: 502 });
  }
}
