import type { DocumentParser, ParsedDocument } from "../types";

/** Identity passthrough for plain text files */
export class PlainTextParser implements DocumentParser {
  readonly supportedMimeTypes = [
    "text/plain",
    "text/markdown",
    "text/html",
    "application/json",
    "application/xml",
    "text/xml",
    "text/csv",
  ];

  async parse(file: File | ArrayBuffer, mimeType: string): Promise<ParsedDocument> {
    const fileName = file instanceof File ? file.name : "document.txt";
    const fileSize = file instanceof File ? file.size : (file as ArrayBuffer).byteLength;

    let text: string;
    if (file instanceof File) {
      text = await file.text();
    } else {
      text = new TextDecoder().decode(file);
    }

    return {
      text: text.trim(),
      metadata: { fileName, mimeType, fileSize },
    };
  }
}
