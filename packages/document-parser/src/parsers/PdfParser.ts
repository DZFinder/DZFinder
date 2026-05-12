import type { DocumentParser, ParsedDocument, ExtractedImage } from "../types";

/**
 * Max pages to render as JPEG images for visual analysis.
 * Higher = better coverage of charts/figures but larger API payload.
 */
const MAX_RENDER_PAGES = 8;

/** Render a single PDF page to a base64 JPEG data URL via OffscreenCanvas. */
async function renderPageToDataUrl(page: any, scale = 1.5): Promise<string> {
  const viewport = page.getViewport({ scale });
  const canvas = new OffscreenCanvas(Math.round(viewport.width), Math.round(viewport.height));
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport }).promise;
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.82 });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < buf.length; i += CHUNK) {
    binary += String.fromCharCode(...Array.from(buf.subarray(i, i + CHUNK)));
  }
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

/**
 * PDF parser using pdf.js (Mozilla).
 * Extracts the text layer from every page AND renders up to MAX_RENDER_PAGES
 * pages as JPEG images so the caller can send them to a vision model for
 * charts, figures, scanned content, and embedded visuals.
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

    // ── 1. Text layer extraction (all pages) ──────────────────────────────────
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

    // ── 2. Visual rendering (capped at MAX_RENDER_PAGES) ─────────────────────
    // Renders each page to JPEG so charts, plots, embedded images, and scanned
    // content are visible to the vision model — elements that the text layer
    // cannot capture.
    const renderedImages: ExtractedImage[] = [];
    const pagesToRender = Math.min(numPages, MAX_RENDER_PAGES);

    for (let i = 1; i <= pagesToRender; i++) {
      try {
        const page = await pdf.getPage(i);
        const dataUrl = await renderPageToDataUrl(page);
        renderedImages.push({ pageNumber: i, dataUrl, mimeType: "image/jpeg" });
      } catch {
        // Non-fatal: skip failed renders; text extraction still usable
      }
    }

    return {
      text: fullText,
      pages,
      images: renderedImages,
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
