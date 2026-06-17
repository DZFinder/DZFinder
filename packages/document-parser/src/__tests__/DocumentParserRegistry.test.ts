import { describe, it, expect } from "vitest";
import { DocumentParserRegistry, documentParserRegistry } from "../DocumentParserRegistry.ts";
import { PlainTextParser } from "../parsers/PlainTextParser.ts";
import { PdfParser } from "../parsers/PdfParser.ts";
import { DocxParser } from "../parsers/DocxParser.ts";
import { XlsxParser } from "../parsers/XlsxParser.ts";
import { ImageParser } from "../parsers/ImageParser.ts";
import type { DocumentParser } from "../types.ts";

describe("DocumentParserRegistry", () => {
  describe("construction with default parsers", () => {
    it("singleton has all built-in parsers registered", () => {
      const allMimes = documentParserRegistry.supportedExtensions();
      expect(allMimes.length).toBeGreaterThan(0);
    });

    it("singleton resolves text/plain", () => {
      const parser = documentParserRegistry.resolve("text/plain");
      expect(parser).toBeInstanceOf(PlainTextParser);
    });

    it("singleton resolves application/pdf", () => {
      const parser = documentParserRegistry.resolve("application/pdf");
      expect(parser).toBeInstanceOf(PdfParser);
    });

    it("singleton resolves docx mime type", () => {
      const parser = documentParserRegistry.resolve(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
      expect(parser).toBeInstanceOf(DocxParser);
    });

    it("singleton resolves xlsx mime type", () => {
      const parser = documentParserRegistry.resolve(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      expect(parser).toBeInstanceOf(XlsxParser);
    });

    it("singleton resolves image/jpeg", () => {
      const parser = documentParserRegistry.resolve("image/jpeg");
      expect(parser).toBeInstanceOf(ImageParser);
    });
  });

  describe("resolve", () => {
    it("returns null for unknown MIME type", () => {
      const registry = new DocumentParserRegistry();
      expect(registry.resolve("application/x-unknown")).toBeNull();
    });

    it("returns null on empty registry", () => {
      const registry = new DocumentParserRegistry();
      expect(registry.resolve("text/plain")).toBeNull();
    });
  });

  describe("register", () => {
    it("allows registering a custom parser", () => {
      const registry = new DocumentParserRegistry();
      registry.register(new PlainTextParser());
      const parser = registry.resolve("text/plain");
      expect(parser).toBeInstanceOf(PlainTextParser);
    });

    it("allows registering multiple parsers", () => {
      const registry = new DocumentParserRegistry();
      registry.register(new PlainTextParser());
      registry.register(new PdfParser());
      expect(registry.resolve("text/plain")).toBeInstanceOf(PlainTextParser);
      expect(registry.resolve("application/pdf")).toBeInstanceOf(PdfParser);
    });
  });

  describe("parse", () => {
    it("throws for unsupported MIME type", async () => {
      const registry = new DocumentParserRegistry();
      const file = new File(["hello"], "test.xyz", { type: "application/x-unknown" });
      await expect(registry.parse(file)).rejects.toThrow("No parser registered for MIME type");
    });

    it("delegates to the resolved parser for plain text", async () => {
      const registry = new DocumentParserRegistry();
      registry.register(new PlainTextParser());
      const file = new File(["hello world"], "test.txt", { type: "text/plain" });
      const result = await registry.parse(file);
      expect(result.text).toBe("hello world");
      expect(result.metadata.mimeType).toBe("text/plain");
    });
  });

  describe("supportedExtensions", () => {
    it("returns extensions for all registered parsers", () => {
      const registry = new DocumentParserRegistry();
      registry.register(new PlainTextParser());
      const exts = registry.supportedExtensions();
      expect(exts).toContain(".txt");
      expect(exts).toContain(".md");
      expect(exts).toContain(".json");
      expect(exts).toContain(".csv");
    });

    it("returns empty array for empty registry", () => {
      const registry = new DocumentParserRegistry();
      expect(registry.supportedExtensions()).toEqual([]);
    });
  });
});

describe("parser interface compliance", () => {
  it("PlainTextParser implements DocumentParser", () => {
    const parser: DocumentParser = new PlainTextParser();
    expect(parser.supportedMimeTypes).toBeDefined();
    expect(Array.isArray(parser.supportedMimeTypes)).toBe(true);
    expect(typeof parser.parse).toBe("function");
  });

  it("PdfParser implements DocumentParser", () => {
    const parser: DocumentParser = new PdfParser();
    expect(parser.supportedMimeTypes).toBeDefined();
    expect(Array.isArray(parser.supportedMimeTypes)).toBe(true);
    expect(typeof parser.parse).toBe("function");
  });

  it("DocxParser implements DocumentParser", () => {
    const parser: DocumentParser = new DocxParser();
    expect(parser.supportedMimeTypes).toBeDefined();
    expect(Array.isArray(parser.supportedMimeTypes)).toBe(true);
    expect(typeof parser.parse).toBe("function");
  });

  it("XlsxParser implements DocumentParser", () => {
    const parser: DocumentParser = new XlsxParser();
    expect(parser.supportedMimeTypes).toBeDefined();
    expect(Array.isArray(parser.supportedMimeTypes)).toBe(true);
    expect(typeof parser.parse).toBe("function");
  });

  it("ImageParser implements DocumentParser", () => {
    const parser: DocumentParser = new ImageParser();
    expect(parser.supportedMimeTypes).toBeDefined();
    expect(Array.isArray(parser.supportedMimeTypes)).toBe(true);
    expect(typeof parser.parse).toBe("function");
  });
});
