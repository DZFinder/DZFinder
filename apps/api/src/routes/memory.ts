import express from "express";
import fs from "fs/promises";
import path from "path";

const router = express.Router();

const MEMORY_ROOT = path.resolve(process.cwd(), ".agentix_memory");

router.get("/", async (_req, res) => {
  try {
    const entries = await fs.readdir(MEMORY_ROOT, { withFileTypes: true });
    const memories: Array<{ name: string; type: string; size: number; modified: string }> = [];

    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith(".json")) {
        const stat = await fs.stat(path.join(MEMORY_ROOT, entry.name));
        memories.push({
          name: entry.name.replace(/\.json$/, ""),
          type: "fact",
          size: stat.size,
          modified: stat.mtime.toISOString(),
        });
      }
    }

    res.json({ memories });
  } catch {
    res.json({ memories: [] });
  }
});

router.get("/:topic", async (req, res) => {
  const { topic } = req.params;
  const filePath = path.join(MEMORY_ROOT, `${topic}.json`);

  try {
    const raw = await fs.readFile(filePath, "utf-8");
    res.json(JSON.parse(raw));
  } catch {
    res.status(404).json({ error: `Memory topic "${topic}" not found` });
  }
});

router.post("/", async (req, res) => {
  const { topic, fact } = req.body;

  if (!topic || typeof topic !== "string") {
    return res.status(400).json({ error: "topic (string) is required" });
  }
  if (!fact || typeof fact !== "string") {
    return res.status(400).json({ error: "fact (string) is required" });
  }

  const filePath = path.join(MEMORY_ROOT, `${topic}.json`);

  try {
    await fs.mkdir(MEMORY_ROOT, { recursive: true });

    let existing: any = {};
    try {
      const raw = await fs.readFile(filePath, "utf-8");
      existing = JSON.parse(raw);
    } catch {}

    const entry = {
      topic,
      fact,
      updatedAt: new Date().toISOString(),
      updatedBy: req.auth?.subject ?? "unknown",
    };

    const merged = {
      ...existing,
      ...entry,
      history: [...(existing.history ?? []), { fact: existing.fact, updatedAt: existing.updatedAt }].filter(
        (h: any) => h.fact
      ),
    };

    await fs.writeFile(filePath, JSON.stringify(merged, null, 2), "utf-8");
    res.json({ saved: true, topic });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to save memory" });
  }
});

router.delete("/:topic", async (req, res) => {
  const { topic } = req.params;
  const filePath = path.join(MEMORY_ROOT, `${topic}.json`);

  try {
    await fs.unlink(filePath);
    res.json({ deleted: true, topic });
  } catch {
    res.status(404).json({ error: `Memory topic "${topic}" not found` });
  }
});

export default router;
