export interface DocumentParser {
  readonly supportedMimeTypes: string[];
  parse(file: File | ArrayBuffer, mimeType: string): Promise<ParsedDocument>;
}

export interface ParsedDocument {
  text: string;
  pages?: PageContent[];
  metadata: DocumentMetadata;
  images?: ExtractedImage[];
}

export interface PageContent {
  pageNumber: number;
  text: string;
}

export interface DocumentMetadata {
  fileName: string;
  mimeType: string;
  fileSize?: number;
  pageCount?: number;
  author?: string;
  title?: string;
  createdAt?: string;
}

export interface ExtractedImage {
  pageNumber: number;
  dataUrl: string;
  mimeType: string;
}
