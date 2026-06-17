import fs from "fs/promises";
import path from "path";
import type { AgentiXTool } from "./imported/types.ts";

const AGENTIX_ROOT = path.resolve(process.cwd(), ".agentix");

export const readUploadedFileTool: AgentiXTool = {
  name: "read_uploaded_file",
  description: "Read the parsed text content of a file uploaded by the user. Returns the extracted text from PDFs, DOCX, XLSX, and other document types.",
  inputSchema: {
    type: "object",
    properties: {
      threadId: { type: "string", description: "The thread ID containing the uploaded file" },
      filename: { type: "string", description: "The name of the uploaded file to read" },
    },
    required: ["threadId", "filename"],
  },
  handler: async (input: unknown) => {
    const { threadId, filename } = input as { threadId: string; filename: string };

    const normalized = path.basename(filename).replace(/\.\./g, "");
    const uploadDir = path.join(AGENTIX_ROOT, "threads", threadId, "user-data", "uploads");
    const metaPath = path.join(uploadDir, `${normalized}.parsed.json`);

    if (!path.resolve(metaPath).startsWith(path.resolve(uploadDir))) {
      return { error: "Path traversal denied" };
    }

    try {
      const raw = await fs.readFile(metaPath, "utf-8");
      const parsed = JSON.parse(raw);
      return {
        filename: parsed.filename,
        mimeType: parsed.mimeType,
        text: parsed.text,
        parsedAt: parsed.parsedAt,
      };
    } catch {
      const filePath = path.join(uploadDir, normalized);
      if (!path.resolve(filePath).startsWith(path.resolve(uploadDir))) {
        return { error: "Path traversal denied" };
      }
      try {
        const content = await fs.readFile(filePath, "utf-8");
        return { filename: normalized, text: content, parsedAt: null };
      } catch {
        return { error: `File not found: ${normalized}` };
      }
    }
  },
  toolCategory: "built-in",
  category: "file",
  tags: ["upload", "document", "read", "file"],
  version: "1.0.0",
};
