import type { DocumentParser, ParsedDocument } from "../types";

/**
 * Image parser — base64-encodes the image for vision model consumption.
 * The resulting dataUrl is passed directly to the vision model.
 */
export class ImageParser implements DocumentParser {
  readonly supportedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

  async parse(file: File | ArrayBuffer, mimeType: string): Promise<ParsedDocument> {
    const fileName = file instanceof File ? file.name : "image";
    const fileSize = file instanceof File ? file.size : (file as ArrayBuffer).byteLength;

    const buffer = file instanceof File ? await file.arrayBuffer() : file;
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]!);
    }
    const base64 = btoa(binary);
    const dataUrl = `data:${mimeType};base64,${base64}`;

    return {
      text: "[Image attachment — pass to vision model]",
      metadata: { fileName, mimeType, fileSize },
      images: [{ pageNumber: 1, dataUrl, mimeType }],
    };
  }
}
