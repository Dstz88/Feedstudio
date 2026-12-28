"use client";

import { SourceType } from "@/types/domain";
import { MAX_AI_INPUT_CHARS } from "@/core/schemas";

const MAX_TEXT_FILE_BYTES = 1 * 1024 * 1024; // 1 MB
const MAX_DOC_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PDF_PAGES = 30;

export interface ExtractionResult {
  text: string;
  sourceType: SourceType;
  fileName: string;
  charCount: number;
  pageCount?: number;
  truncatedPages?: boolean;
  exceedsAiCharLimit: boolean;
}

export class DocumentExtractionError extends Error {
  public readonly isScannedPdf?: boolean;
  constructor(message: string, isScannedPdf = false) {
    super(message);
    this.name = "DocumentExtractionError";
    this.isScannedPdf = isScannedPdf;
  }
}

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function normalizeWhitespace(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractDocumentFile(
  file: File
): Promise<ExtractionResult> {
  const ext = getExtension(file.name);

  if (ext !== "txt" && ext !== "md" && ext !== "docx" && ext !== "pdf") {
    throw new DocumentExtractionError(
      "Format file tidak didukung. Gunakan file .txt, .md, .docx, atau .pdf berbasis teks."
    );
  }

  const sourceType = ext as SourceType;

  if ((ext === "txt" || ext === "md") && file.size > MAX_TEXT_FILE_BYTES) {
    throw new DocumentExtractionError(
      "Ukuran file .txt/.md melebihi batas maksimum 1 MB."
    );
  }

  if ((ext === "docx" || ext === "pdf") && file.size > MAX_DOC_FILE_BYTES) {
    throw new DocumentExtractionError(
      "Ukuran file .docx/.pdf melebihi batas maksimum 10 MB."
    );
  }

  let extractedText = "";
  let pageCount: number | undefined;
  let truncatedPages = false;

  if (ext === "txt" || ext === "md") {
    extractedText = await file.text();
  } else if (ext === "docx") {
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer });
    extractedText = res.value;
  } else if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    pageCount = pdf.numPages;
    const pagesToRead = Math.min(pdf.numPages, MAX_PDF_PAGES);
    truncatedPages = pdf.numPages > MAX_PDF_PAGES;

    const pageTexts: string[] = [];
    for (let p = 1; p <= pagesToRead; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean);
      pageTexts.push(strings.join(" "));
    }
    extractedText = pageTexts.join("\n\n");
  }

  const normalized = normalizeWhitespace(extractedText);

  if (!normalized || normalized.length < 10) {
    if (ext === "pdf") {
      throw new DocumentExtractionError(
        "PDF ini tidak memiliki lapisan teks yang dapat dibaca (kemungkinan hasil scan atau gambar). OCR belum didukung di versi ini—silakan salin dan tempel teks secara manual.",
        true
      );
    }
    throw new DocumentExtractionError(
      "Dokumen tidak berisi teks yang dapat diekstrak."
    );
  }

  return {
    text: normalized,
    sourceType,
    fileName: file.name,
    charCount: normalized.length,
    pageCount,
    truncatedPages,
    exceedsAiCharLimit: normalized.length > MAX_AI_INPUT_CHARS,
  };
}
