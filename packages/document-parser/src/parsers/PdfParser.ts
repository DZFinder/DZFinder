import type { DocumentParser, ParsedDocument } from "../types";

/**
 * PDF parser using pdf.js (Mozilla).
 * Runs entirely in the browser — no server required.
 */
export class PdfParser implements DocumentParser {
  readonly supportedMimeTypes = ["application/pdf"];

  async parse(file: File | ArrayBuffer, _mimeType: string): Promise<ParsedDocument> {
    // Lazy import pdf.js to avoid loading it until needed
    const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");

    // Use the bundled worker via CDN or local WASM
    GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).href;

    const buffer = file instanceof File ? await file.arrayBuffer() : file;
    const fileName = file instanceof File ? file.name : "document.pdf";
    const fileSize = file instanceof File ? file.size : buffer.byteLength;

    const pdf = await getDocument({ data: buffer }).promise;
    const numPages = pdf.numPages;

    const metadata = await pdf.getMetadata().catch(() => ({ info: {}, metadata: null }));
    const info = (metadata.info as Record<string, string>) ?? {};

    const pages: Array<{ pageNumber: number; text: string }> = [];

    for (let i = 1; i <= numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      pages.push({ pageNumber: i, text });
    }

    const fullText = pages.map((p) => p.text).join("\n\n");

    return {
      text: fullText,
      pages,
      metadata: {
        fileName,
        mimeType: "application/pdf",
        fileSize,
        pageCount: numPages,
        author: info["Author"],
        title: info["Title"],
        createdAt: info["CreationDate"],
      },
    };
  }
}
