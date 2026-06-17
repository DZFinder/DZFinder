import express from "express";
import fs from "fs/promises";
import path from "path";

const router = express.Router();

const AGENTIX_ROOT = path.resolve(process.cwd(), ".agentix");

function threadDir(threadId: string): string {
  return path.join(AGENTIX_ROOT, "threads", threadId);
}

router.get("/", async (_req, res) => {
  const threadsDir = path.join(AGENTIX_ROOT, "threads");

  try {
    const entries = await fs.readdir(threadsDir, { withFileTypes: true });
    const threads: Array<{ id: string; createdAt?: string; size?: number }> = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(threadsDir, entry.name);
      let createdAt: string | undefined;
      let size = 0;

      try {
        const stat = await fs.stat(dir);
        createdAt = stat.birthtime.toISOString();
      } catch {}

      try {
        const files = await recursivelyListFiles(dir);
        for (const f of files) {
          try {
            const stat = await fs.stat(f);
            size += stat.size;
          } catch {}
        }
      } catch {}

      threads.push({ id: entry.name, createdAt, size });
    }

    res.json({ threads });
  } catch {
    res.json({ threads: [] });
  }
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const dir = threadDir(id);

  try {
    const stat = await fs.stat(dir);
    if (!stat.isDirectory()) {
      return res.status(404).json({ error: `Thread ${id} not found` });
    }

    const files = await recursivelyListFiles(dir);
    const artifacts = files
      .filter((f) => f.includes("outputs"))
      .map((f) => path.relative(path.join(dir, "user-data", "outputs"), f).replace(/\\/g, "/"));

    const uploads = files
      .filter((f) => f.includes("uploads"))
      .map((f) => path.relative(path.join(dir, "user-data", "uploads"), f).replace(/\\/g, "/"));

    res.json({
      id,
      createdAt: stat.birthtime.toISOString(),
      artifacts,
      uploads,
    });
  } catch {
    res.status(404).json({ error: `Thread ${id} not found` });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  const dir = threadDir(id);

  try {
    await fs.rm(dir, { recursive: true, force: true });
    res.json({ deleted: true, id });
  } catch {
    res.status(404).json({ error: `Thread ${id} not found` });
  }
});

async function recursivelyListFiles(dir: string): Promise<string[]> {
  const result: string[] = [];
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        result.push(...(await recursivelyListFiles(full)));
      } else {
        result.push(full);
      }
    }
  } catch {}
  return result;
}

export default router;
