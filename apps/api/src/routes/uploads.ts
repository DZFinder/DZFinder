import express from "express";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const router = express.Router();

const AGENTIX_ROOT = path.resolve(process.cwd(), ".agentix");

const EXT_TO_MIME: Record<string, string> = {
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

const PARSABLE_EXTENSIONS = new Set(["pdf", "docx", "doc", "xlsx", "xls", "csv", "txt", "md", "json"]);

function threadUploadDir(threadId: string): string {
  return path.join(AGENTIX_ROOT, "threads", threadId, "user-data", "uploads");
}

async function parseUploadedDocument(filePath: string, mimeType: string): Promise<string | null> {
  try {
    const { DocumentParserRegistry, PdfParser, DocxParser, XlsxParser, PlainTextParser } = await import("@agentix/document-parser");
    const registry = new DocumentParserRegistry();
    registry.register(new PdfParser());
    registry.register(new DocxParser());
    registry.register(new XlsxParser());
    registry.register(new PlainTextParser());

    const data = await fs.readFile(filePath);
    const file = new File([data], path.basename(filePath), { type: mimeType });
    const parsed = await registry.parse(file);
    return parsed.text?.trim() || null;
  } catch (err) {
    console.warn(`[Uploads] Document parsing failed for ${filePath}:`, err);
    return null;
  }
}

router.post("/:id/uploads", async (req, res) => {
  const { id } = req.params;
  const { filename, content, encoding } = req.body;

  if (!id) {
    return res.status(400).json({ error: "Thread ID is required" });
  }

  if (!filename || typeof filename !== "string") {
    return res.status(400).json({ error: "filename (string) is required" });
  }

  const normalized = path.basename(filename).replace(/\.\./g, "");
  if (!normalized) {
    return res.status(400).json({ error: "Invalid filename" });
  }

  const uploadDir = threadUploadDir(id);
  const fullPath = path.join(uploadDir, normalized);

  try {
    await fs.mkdir(uploadDir, { recursive: true });

    let data: Buffer;
    if (encoding === "base64" && typeof content === "string") {
      data = Buffer.from(content, "base64");
    } else {
      data = Buffer.from(typeof content === "string" ? content : JSON.stringify(content), "utf-8");
    }

    await fs.writeFile(fullPath, data);
    const hash = crypto.createHash("sha256").update(data).digest("hex");

    const ext = path.extname(normalized).slice(1).toLowerCase();
    const mimeType = EXT_TO_MIME[ext] ?? "application/octet-stream";
    const isParsable = PARSABLE_EXTENSIONS.has(ext);

    let extractedText: string | null = null;
    if (isParsable) {
      extractedText = await parseUploadedDocument(fullPath, mimeType);
      if (extractedText) {
        const metaPath = path.join(uploadDir, `${normalized}.parsed.json`);
        await fs.writeFile(metaPath, JSON.stringify({
          filename: normalized,
          mimeType,
          text: extractedText,
          parsedAt: Date.now(),
        }), "utf-8");
      }
    }

    res.json({
      uploaded: true,
      filename: normalized,
      size: data.length,
      sha256: hash,
      mimeType,
      parsed: extractedText !== null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Upload failed" });
  }
});

router.get("/:id/uploads", async (req, res) => {
  const { id } = req.params;
  const uploadDir = threadUploadDir(id);

  try {
    const entries = await fs.readdir(uploadDir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && !e.name.endsWith(".parsed.json"))
      .map((e) => ({ name: e.name }));

    res.json({ files });
  } catch {
    res.json({ files: [] });
  }
});

router.get("/:id/uploads/:filename", async (req, res) => {
  const { id, filename } = req.params;
  const uploadDir = threadUploadDir(id);
  const normalized = path.basename(filename!).replace(/\.\./g, "");
  const fullPath = path.join(uploadDir, normalized);

  if (!path.resolve(fullPath).startsWith(path.resolve(uploadDir))) {
    return res.status(403).json({ error: "Path traversal denied" });
  }

  try {
    const content = await fs.readFile(fullPath);
    res.setHeader("Content-Disposition", `attachment; filename="${normalized}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    res.send(content);
  } catch {
    res.status(404).json({ error: `File not found: ${normalized}` });
  }
});

router.get("/:id/uploads/:filename/parsed", async (req, res) => {
  const { id, filename } = req.params;
  const uploadDir = threadUploadDir(id);
  const normalized = path.basename(filename!).replace(/\.\./g, "");
  const metaPath = path.join(uploadDir, `${normalized}.parsed.json`);

  if (!path.resolve(metaPath).startsWith(path.resolve(uploadDir))) {
    return res.status(403).json({ error: "Path traversal denied" });
  }

  try {
    const content = await fs.readFile(metaPath, "utf-8");
    res.setHeader("Content-Type", "application/json");
    res.send(content);
  } catch {
    res.status(404).json({ error: `Parsed content not found for: ${normalized}` });
  }
});

router.delete("/:id/uploads/:filename", async (req, res) => {
  const { id, filename } = req.params;
  const uploadDir = threadUploadDir(id);
  const normalized = path.basename(filename!).replace(/\.\./g, "");
  const fullPath = path.join(uploadDir, normalized);
  const metaPath = path.join(uploadDir, `${normalized}.parsed.json`);

  try {
    await fs.unlink(fullPath);
    await fs.unlink(metaPath).catch(() => {});
    res.json({ deleted: true, filename: normalized });
  } catch {
    res.status(404).json({ error: `File not found: ${normalized}` });
  }
});

export default router;
