import type { DocumentParser, ParsedDocument } from "../types";

/**
 * DOCX parser using mammoth.js.
 * Extracts plain text from Word documents.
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

    const result = await mammoth.extractRawText({ arrayBuffer: buffer });

    return {
      text: result.value.trim(),
      metadata: {
        fileName,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        fileSize,
      },
    };
  }
}
