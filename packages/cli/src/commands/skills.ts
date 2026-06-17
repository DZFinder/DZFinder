import { Command } from "commander";
import chalk from "chalk";
import * as fs from "fs";
import * as path from "path";

export const skillsCommand = new Command("skills")
  .description("List and manage available skills")
  .option("-d, --dir <directory>", "Skills directory", "./skills")
  .option("-c, --category <category>", "Filter by category")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const dir = path.resolve(options.dir);
    
    if (!fs.existsSync(dir)) {
      console.log(chalk.yellow("Skills directory not found: " + dir));
      console.log("Create it with: mkdir skills");
      return;
    }

    const skills = loadSkills(dir);
    
    let filtered = skills;
    if (options.category) {
      filtered = skills.filter((s) => s.category === options.category);
    }

    if (options.json) {
      console.log(JSON.stringify(filtered, null, 2));
    } else {
      printSkillsList(filtered);
    }
  });

interface SkillInfo {
  name: string;
  category: string;
  description: string;
  triggers: string[];
  tools: string[];
  file: string;
}

function loadSkills(dir: string): SkillInfo[] {
  const skills: SkillInfo[] = [];

  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith(".md")) {
        const skill = parseSkillFile(fullPath);
        if (skill) skills.push(skill);
      }
    }
  };

  walk(dir);
  return skills;
}

function parseSkillFile(filePath: string): SkillInfo | null {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  
  // Parse YAML frontmatter
  if (!lines[0]?.startsWith("---")) return null;
  
  const endIdx = lines.slice(1).findIndex((l) => l.startsWith("---"));
  if (endIdx === -1) return null;
  
  const frontmatter = lines.slice(1, endIdx + 1).join("\n");
  
  const getName = (fm: string) => {
    const match = fm.match(/name:\s*(.+)/);
    return match ? match[1].trim() : path.basename(filePath, ".md");
  };
  
  const getCategory = (fm: string) => {
    const match = fm.match(/category:\s*(.+)/);
    return match ? match[1].trim() : "uncategorized";
  };
  
  const getDescription = (fm: string) => {
    const match = fm.match(/description:\s*(.+)/);
    return match ? match[1].trim() : "";
  };
  
  const getList = (fm: string, key: string): string[] => {
    const pattern = new RegExp(key + ":\\s*\\n((?:\\s+-\\s+.+\\n?)+)", "m");
    const match = fm.match(pattern);
    if (!match) return [];
    return match[1]
      .split("\n")
      .filter((l) => l.trim().startsWith("-"))
      .map((l) => l.replace(/^\s*-\s*/, "").trim());
  };

  return {
    name: getName(frontmatter),
    category: getCategory(frontmatter),
    description: getDescription(frontmatter),
    triggers: getList(frontmatter, "triggers"),
    tools: getList(frontmatter, "tools"),
    file: path.relative(process.cwd(), filePath),
  };
}

function printSkillsList(skills: SkillInfo[]): void {
  if (skills.length === 0) {
    console.log(chalk.yellow("No skills found"));
    return;
  }

  console.log("\n" + chalk.bold("Available Skills: " + skills.length));
  console.log("");

  const byCategory = new Map<string, SkillInfo[]>();
  for (const skill of skills) {
    const cat = skill.category;
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(skill);
  }

  for (const [category, catSkills] of byCategory) {
    console.log(chalk.cyan.bold(category.toUpperCase()) + " (" + catSkills.length + ")");
    for (const skill of catSkills) {
      console.log("  " + chalk.bold(skill.name));
      if (skill.description) {
        console.log("    " + chalk.gray(skill.description));
      }
      if (skill.triggers.length > 0) {
        console.log("    Triggers: " + skill.triggers.slice(0, 3).join(", "));
      }
    }
    console.log("");
  }
}
