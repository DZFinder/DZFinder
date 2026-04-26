import type { DocumentParser, ParsedDocument } from "../types";

/**
 * XLSX / CSV parser using SheetJS.
 * Converts spreadsheets to structured text with headers.
 */
export class XlsxParser implements DocumentParser {
  readonly supportedMimeTypes = [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "text/csv",
  ];

  async parse(file: File | ArrayBuffer, mimeType: string): Promise<ParsedDocument> {
    const XLSX = await import("xlsx");
    const buffer = file instanceof File ? await file.arrayBuffer() : file;
    const fileName = file instanceof File ? file.name : "spreadsheet.xlsx";
    const fileSize = file instanceof File ? file.size : buffer.byteLength;

    const workbook = XLSX.read(buffer, { type: "array" });
    const textParts: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;

      const csvText = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
      textParts.push(`## Sheet: ${sheetName}\n${csvText}`);
    }

    return {
      text: textParts.join("\n\n"),
      metadata: {
        fileName,
        mimeType,
        fileSize,
        pageCount: workbook.SheetNames.length,
        title: workbook.Props?.Title,
        author: workbook.Props?.Author,
      },
    };
  }
}
