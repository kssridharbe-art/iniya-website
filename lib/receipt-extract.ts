"use client";

/**
 * Client-side receipt reader: image / PDF / Word -> plain text -> parsed fields.
 *
 * Everything runs in the browser so no file leaves the phone and no server
 * dependency is needed. OCR assets live in /public/ocr (worker, wasm core,
 * eng.traineddata.gz) and the PDF worker in /public/ocr too.
 */

import { parseReceiptText, type ParsedReceipt } from "@/lib/receipt-parse";

export type ReceiptSourceKind = "image" | "pdf" | "docx" | "text" | "unsupported";

export interface ExtractedReceipt extends ParsedReceipt {
  kind: ReceiptSourceKind;
  fileName: string;
  /** Raw text, trimmed, for the "what was read" preview. */
  text: string;
  /** True when the text came from OCR rather than an embedded text layer. */
  ocr: boolean;
}

const OCR_BASE = "/ocr";

export function sourceKind(file: File): ReceiptSourceKind {
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif|heic|heif)$/.test(name)) return "image";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  ) {
    return "docx";
  }
  if (type.startsWith("text/") || /\.(txt|csv)$/.test(name)) return "text";
  return "unsupported";
}

/* ------------------------------------------------------------------ OCR */

type TesseractModule = typeof import("tesseract.js");
let ocrWorkerPromise: Promise<import("tesseract.js").Worker> | null = null;

async function getOcrWorker(
  onProgress?: (pct: number) => void,
): Promise<import("tesseract.js").Worker> {
  if (ocrWorkerPromise) return ocrWorkerPromise;
  ocrWorkerPromise = (async () => {
    const mod = (await import("tesseract.js")) as unknown as TesseractModule;
    const createWorker = (mod as unknown as { createWorker: typeof import("tesseract.js").createWorker })
      .createWorker;
    const worker = await createWorker("eng", 1, {
      workerPath: `${OCR_BASE}/worker.min.js`,
      corePath: `${OCR_BASE}`,
      langPath: OCR_BASE,
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress?.(Math.round(m.progress * 100));
        }
      },
    });
    return worker;
  })();
  try {
    return await ocrWorkerPromise;
  } catch (e) {
    ocrWorkerPromise = null;
    throw e;
  }
}

async function ocrImage(
  image: File | Blob | HTMLCanvasElement,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const worker = await getOcrWorker(onProgress);
  const { data } = await worker.recognize(image);
  return data.text ?? "";
}

/* ------------------------------------------------------------------ PDF */

async function pdfToText(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ text: string; ocr: boolean }> {
  const pdfjs = await import("pdfjs-dist");
  // Worker file is served from /public/ocr so it works offline / on the phone.
  pdfjs.GlobalWorkerOptions.workerSrc = `${OCR_BASE}/pdf.worker.min.mjs`;

  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: buf }).promise;

  let text = "";
  const maxPages = Math.min(doc.numPages, 3);
  for (let i = 1; i <= maxPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    text += `${pageText}\n`;
  }

  // Text layer present: done.
  if (text.replace(/\s/g, "").length >= 25) {
    return { text: text.trim(), ocr: false };
  }

  // Scanned PDF: render the first page to a canvas and OCR it.
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the PDF page for OCR.");
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const ocrText = await ocrImage(canvas, onProgress);
  return { text: ocrText.trim(), ocr: true };
}

/* ------------------------------------------------------------------ DOCX */

async function docxToText(file: File): Promise<string> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zip = unzipSync(bytes);
  const entry = zip["word/document.xml"];
  if (!entry) throw new Error("This Word file has no readable document body.");
  const xml = strFromU8(entry);
  return xml
    .replace(/<w:tab[^>]*\/>/g, " ")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------------------------------------------ main */

export async function extractReceipt(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<ExtractedReceipt> {
  const kind = sourceKind(file);
  if (kind === "unsupported") {
    throw new Error(
      "That file type is not supported. Upload an image (JPG/PNG), a PDF, a Word .docx or a text file.",
    );
  }

  let text = "";
  let ocr = false;

  if (kind === "image") {
    text = await ocrImage(file, onProgress);
    ocr = true;
  } else if (kind === "pdf") {
    const res = await pdfToText(file, onProgress);
    text = res.text;
    ocr = res.ocr;
  } else if (kind === "docx") {
    text = await docxToText(file);
  } else {
    text = await file.text();
  }

  const clean = text.replace(/\r/g, "").trim();
  if (!clean) {
    throw new Error(
      "No readable text found in that file. If it is a photo, try a sharper, well-lit shot.",
    );
  }

  const parsed = parseReceiptText(clean);
  return {
    ...parsed,
    kind,
    fileName: file.name,
    text: clean.slice(0, 4000),
    ocr,
  };
}
