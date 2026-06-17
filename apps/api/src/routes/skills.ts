import express from "express";
import fs from "fs/promises";
import path from "path";

const router = express.Router();

const SKILLS_ROOT = path.resolve(process.cwd(), "skills");

router.get("/", async (_req, res) => {
  try {
    const categories = await fs.readdir(SKILLS_ROOT, { withFileTypes: true });
    const skills: Array<{ name: string; category: string; hasBody: boolean }> = [];

    for (const cat of categories) {
      if (!cat.isDirectory()) continue;
      const catPath = path.join(SKILLS_ROOT, cat.name);
      const entries = await fs.readdir(catPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const skillFile = path.join(catPath, entry.name, "SKILL.md");
          let hasBody = false;
          try {
            await fs.access(skillFile);
            hasBody = true;
          } catch {}
          skills.push({ name: entry.name, category: cat.name, hasBody });
        }
      }
    }

    res.json({ skills });
  } catch {
    res.json({ skills: [] });
  }
});

router.get("/:category/:name", async (req, res) => {
  const { category, name } = req.params;
  const skillPath = path.join(SKILLS_ROOT, category, name, "SKILL.md");

  try {
    const body = await fs.readFile(skillPath, "utf-8");
    res.json({ name, category, body });
  } catch {
    res.status(404).json({ error: `Skill ${category}/${name} not found` });
  }
});

router.put("/:category/:name", async (req, res) => {
  const { category, name } = req.params;
  const { body } = req.body;

  if (!body || typeof body !== "string") {
    return res.status(400).json({ error: "body (string) is required" });
  }

  const skillDir = path.join(SKILLS_ROOT, category, name);
  const skillPath = path.join(skillDir, "SKILL.md");

  try {
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(skillPath, body, "utf-8");
    res.json({ installed: true, name, category });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to install skill" });
  }
});

router.post("/install", async (req, res) => {
  const { category, name, body, url } = req.body;

  if (!name || !category) {
    return res.status(400).json({ error: "category and name are required" });
  }

  let skillBody = body;
  if (!skillBody && url) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Fetch failed: ${resp.status}`);
      skillBody = await resp.text();
    } catch (err: any) {
      return res.status(400).json({ error: `Failed to fetch skill from URL: ${err.message}` });
    }
  }

  if (!skillBody || typeof skillBody !== "string") {
    return res.status(400).json({ error: "body (string) or url is required" });
  }

  const skillDir = path.join(SKILLS_ROOT, category, name);
  const skillPath = path.join(skillDir, "SKILL.md");

  try {
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(skillPath, skillBody, "utf-8");
    res.json({ installed: true, name, category });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to install skill" });
  }
});

router.delete("/:category/:name", async (req, res) => {
  const { category, name } = req.params;
  const skillDir = path.join(SKILLS_ROOT, category, name);

  try {
    await fs.rm(skillDir, { recursive: true, force: true });
    res.json({ deleted: true, name, category });
  } catch {
    res.status(404).json({ error: `Skill ${category}/${name} not found` });
  }
});

export default router;
