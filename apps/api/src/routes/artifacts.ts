import express from "express";
import fs from "fs/promises";
import path from "path";

const router = express.Router();

const AGENTIX_ROOT = path.resolve(process.cwd(), ".agentix");

function threadOutputDir(threadId: string): string {
  return path.join(AGENTIX_ROOT, "threads", threadId, "user-data", "outputs");
}

router.get("/:id/artifacts/{*filePath}", async (req, res) => {
  const { id } = req.params;
  const filePath = (req.params as unknown as Record<string, string>)["filePath"] ?? "";

  if (!id || !filePath) {
    return res.status(400).json({ error: "Thread ID and artifact path are required" });
  }

  const normalized = path.normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  const outputDir = threadOutputDir(id);
  const fullPath = path.join(outputDir, normalized);

  if (!path.resolve(fullPath).startsWith(path.resolve(outputDir))) {
    return res.status(403).json({ error: "Path traversal denied" });
  }

  try {
    const stat = await fs.stat(fullPath);
    if (stat.isDirectory()) {
      const entries = await fs.readdir(fullPath, { withFileTypes: true });
      const items = entries.map((e) => ({
        name: e.name,
        type: e.isDirectory() ? "directory" : "file",
        size: e.isFile() ? stat.size : undefined,
      }));
      return res.json({ path: normalized, items });
    }

    const content = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const mimeTypes: Record<string, string> = {
      ".json": "application/json",
      ".txt": "text/plain",
      ".md": "text/markdown",
      ".csv": "text/csv",
      ".html": "text/html",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".pdf": "application/pdf",
    };
    res.setHeader("Content-Type", mimeTypes[ext] ?? "application/octet-stream");
    res.setHeader("Content-Disposition", `inline; filename="${path.basename(fullPath)}"`);
    res.send(content);
  } catch {
    res.status(404).json({ error: `Artifact not found: ${normalized}` });
  }
});

router.get("/:id/artifacts", async (req, res) => {
  const { id } = req.params;
  const outputDir = threadOutputDir(id);

  try {
    const stat = await fs.stat(outputDir);
    if (!stat.isDirectory()) {
      return res.json({ artifacts: [] });
    }

    const artifacts: Array<{ path: string; name: string }> = [];
    await collectFiles(outputDir, outputDir, artifacts);

    res.json({ artifacts });
  } catch {
    res.json({ artifacts: [] });
  }
});

async function collectFiles(baseDir: string, currentDir: string, result: Array<{ path: string; name: string }>): Promise<void> {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(baseDir, fullPath, result);
    } else {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      result.push({ path: rel, name: entry.name });
    }
  }
}

export default router;
