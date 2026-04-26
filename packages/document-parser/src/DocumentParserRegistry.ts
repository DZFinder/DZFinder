import { DocxParser } from "./parsers/DocxParser";
import { ImageParser } from "./parsers/ImageParser";
import { PdfParser } from "./parsers/PdfParser";
import { PlainTextParser } from "./parsers/PlainTextParser";
import { XlsxParser } from "./parsers/XlsxParser";
import type { DocumentParser, ParsedDocument } from "./types";

/**
 * Registry resolving MIME type → DocumentParser implementation.
 * Register custom parsers via registry.register(new MyParser()).
 * To swap in a model-based parser, implement DocumentParser and register it —
 * no changes to the rest of the pipeline required.
 */
export class DocumentParserRegistry {
  private readonly parsers: DocumentParser[] = [];

  register(parser: DocumentParser): void {
    this.parsers.push(parser);
  }

  resolve(mimeType: string): DocumentParser | null {
    return this.parsers.find((p) => p.supportedMimeTypes.includes(mimeType)) ?? null;
  }

  async parse(file: File): Promise<ParsedDocument> {
    const mimeType = this.getMimeType(file);
    const parser = this.resolve(mimeType);

    if (!parser) {
      throw new Error(
        `No parser registered for MIME type: ${mimeType}. ` +
          `Supported: ${this.parsers.flatMap((p) => p.supportedMimeTypes).join(", ")}`,
      );
    }

    return parser.parse(file, mimeType);
  }

  supportedExtensions(): string[] {
    return this.parsers
      .flatMap((p) => p.supportedMimeTypes)
      .map(mimeToExtension)
      .filter(Boolean) as string[];
  }

  private getMimeType(file: File): string {
    if (file.type) return file.type;
    // Fallback by extension
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    return extensionToMime[ext] ?? "application/octet-stream";
  }
}

const extensionToMime: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

function mimeToExtension(mimeType: string): string | null {
  const entry = Object.entries(extensionToMime).find(([, v]) => v === mimeType);
  return entry ? `.${entry[0]}` : null;
}

/** Pre-configured singleton with all built-in parsers */
export const documentParserRegistry = new DocumentParserRegistry();
documentParserRegistry.register(new PdfParser());
documentParserRegistry.register(new DocxParser());
documentParserRegistry.register(new XlsxParser());
documentParserRegistry.register(new ImageParser());
documentParserRegistry.register(new PlainTextParser());
