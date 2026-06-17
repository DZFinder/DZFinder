import { describe, it, expect } from "vitest";
import { PlainTextParser } from "../parsers/PlainTextParser.ts";
import type { ParsedDocument } from "../types.ts";

describe("PlainTextParser", () => {
  const parser = new PlainTextParser();

  describe("supportedMimeTypes", () => {
    it("includes text/plain", () => {
      expect(parser.supportedMimeTypes).toContain("text/plain");
    });

    it("includes text/markdown", () => {
      expect(parser.supportedMimeTypes).toContain("text/markdown");
    });

    it("includes application/json", () => {
      expect(parser.supportedMimeTypes).toContain("application/json");
    });

    it("includes text/csv", () => {
      expect(parser.supportedMimeTypes).toContain("text/csv");
    });

    it("includes text/html", () => {
      expect(parser.supportedMimeTypes).toContain("text/html");
    });

    it("includes application/xml", () => {
      expect(parser.supportedMimeTypes).toContain("application/xml");
    });

    it("includes text/xml", () => {
      expect(parser.supportedMimeTypes).toContain("text/xml");
    });
  });

  describe("parse with File", () => {
    it("parses a simple text string", async () => {
      const file = new File(["hello world"], "test.txt", { type: "text/plain" });
      const result: ParsedDocument = await parser.parse(file, "text/plain");
      expect(result.text).toBe("hello world");
    });

    it("parses empty string", async () => {
      const file = new File([""], "empty.txt", { type: "text/plain" });
      const result = await parser.parse(file, "text/plain");
      expect(result.text).toBe("");
    });

    it("trims whitespace from text", async () => {
      const file = new File(["  hello  "], "test.txt", { type: "text/plain" });
      const result = await parser.parse(file, "text/plain");
      expect(result.text).toBe("hello");
    });

    it("includes correct mimeType in metadata", async () => {
      const file = new File(["data"], "test.md", { type: "text/markdown" });
      const result = await parser.parse(file, "text/markdown");
      expect(result.metadata.mimeType).toBe("text/markdown");
    });

    it("includes fileName from File in metadata", async () => {
      const file = new File(["data"], "myfile.txt", { type: "text/plain" });
      const result = await parser.parse(file, "text/plain");
      expect(result.metadata.fileName).toBe("myfile.txt");
    });

    it("includes fileSize from File in metadata", async () => {
      const content = "hello";
      const file = new File([content], "test.txt", { type: "text/plain" });
      const result = await parser.parse(file, "text/plain");
      expect(result.metadata.fileSize).toBe(new TextEncoder().encode(content).length);
    });

    it("output text matches input text for multiline content", async () => {
      const content = "line1\nline2\nline3";
      const file = new File([content], "test.txt", { type: "text/plain" });
      const result = await parser.parse(file, "text/plain");
      expect(result.text).toBe(content);
    });
  });

  describe("parse with ArrayBuffer", () => {
    it("parses ArrayBuffer content", async () => {
      const buffer = new TextEncoder().encode("hello from buffer").buffer as ArrayBuffer;
      const result = await parser.parse(buffer, "text/plain");
      expect(result.text).toBe("hello from buffer");
    });

    it("uses default fileName for ArrayBuffer input", async () => {
      const buffer = new TextEncoder().encode("data").buffer as ArrayBuffer;
      const result = await parser.parse(buffer, "text/plain");
      expect(result.metadata.fileName).toBe("document.txt");
    });

    it("reports byteLength as fileSize for ArrayBuffer", async () => {
      const content = "abc";
      const buffer = new TextEncoder().encode(content).buffer as ArrayBuffer;
      const result = await parser.parse(buffer, "text/plain");
      expect(result.metadata.fileSize).toBe(buffer.byteLength);
    });

    it("parses empty ArrayBuffer", async () => {
      const buffer = new ArrayBuffer(0);
      const result = await parser.parse(buffer, "text/plain");
      expect(result.text).toBe("");
    });
  });
});
