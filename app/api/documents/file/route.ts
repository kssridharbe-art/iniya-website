import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isConfigured } from "@/lib/env";
import { backend } from "@/lib/data";

/** Serve an uploaded document's bytes from the workbook. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const id = (url.searchParams.get("id") ?? "").trim();
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  try {
    let file: { bytes: Buffer; mime: string; fileName: string } | null = null;
    if (backend() === "demo") {
      const { getDemoDocumentFile } = await import("@/lib/data/demo");
      file = await getDemoDocumentFile(id);
    } else if (backend() === "google") {
      const { getDocumentFile } = await import("@/lib/google-sheets/repository");
      file = await getDocumentFile(id);
    }
    if (!file) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(file.bytes.length),
        "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (e) {
    console.error("Document file read failed", e);
    return NextResponse.json({ error: "Could not read the file" }, { status: 502 });
  }
}
