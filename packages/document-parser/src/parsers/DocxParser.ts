import type { DocumentParser, ParsedDocument, ExtractedImage } from "../types";

/**
 * DOCX parser using mammoth.js.
 * Extracts plain text AND embedded images (charts, figures, diagrams).
 * When images are present the caller can forward them to a vision model
 * alongside the text for comprehensive document understanding.
 */
export class DocxParser implements DocumentParser {
  readonly supportedMimeTypes = [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
  ];

  async parse(file: File | ArrayBuffer, _mimeType: string): Promise<ParsedDocument> {
    const mammoth = await import("mammoth");
    const buffer = file instanceof File ? await file.arrayBuffer() : file;
    const fileName = file instanceof File ? file.name : "document.docx";
    const fileSize = file instanceof File ? file.size : buffer.byteLength;

    // ── 1. Text layer (fast, accurate) ───────────────────────────────────────
    const textResult = await mammoth.extractRawText({ arrayBuffer: buffer });

    // ── 2. Embedded image extraction (best-effort) ────────────────────────────
    // mammoth.convertToHtml renders each embedded image as a data-URI <img> tag.
    // We parse those tags out of the HTML to collect them as ExtractedImage entries.
    // DOMParser is available in browser/side-panel contexts but not in pure workers;
    // the try-catch ensures we degrade gracefully if it is absent.
    const images: ExtractedImage[] = [];
    let imgIdx = 0;

    try {
      const htmlResult = await mammoth.convertToHtml(
        { arrayBuffer: buffer },
        {
          convertImage: (mammoth as any).images.imgElement((image: any) =>
            image.read("base64").then((b64: string) => ({
              src: `data:${image.contentType};base64,${b64}`,
            })),
          ),
        },
      );

      if (typeof DOMParser !== "undefined") {
        const parser = new DOMParser();
        const htmlDoc = parser.parseFromString(htmlResult.value, "text/html");
        htmlDoc.querySelectorAll("img[src]").forEach((imgEl) => {
          const src = imgEl.getAttribute("src") ?? "";
          if (src.startsWith("data:image/")) {
            const mimeMatch = src.match(/^data:([^;]+);/);
            images.push({
              pageNumber: ++imgIdx,
              dataUrl: src,
              mimeType: mimeMatch?.[1] ?? "image/jpeg",
            });
          }
        });
      }
    } catch {
      // Non-fatal: text extraction remains usable even without embedded images
    }

    return {
      text: textResult.value.trim(),
      images,
      metadata: {
        fileName,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize,
      },
    };
  }
}
