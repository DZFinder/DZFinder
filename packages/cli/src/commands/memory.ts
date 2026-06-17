import { Command } from "commander";
import chalk from "chalk";
import * as fs from "fs";
import * as path from "path";

export const memoryCommand = new Command("memory")
  .description("Manage session memory and patterns")
  .option("-d, --dir <directory>", "Memory directory", "./.agentix_memory")
  .option("--clear", "Clear all memory")
  .option("--sessions", "List recent sessions")
  .option("--patterns", "List learned patterns")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const dir = path.resolve(options.dir);

    if (options.clear) {
      clearMemory(dir);
      return;
    }

    if (!fs.existsSync(dir)) {
      console.log(chalk.yellow("Memory directory not found: " + dir));
      console.log("Memory will be created when sessions start.");
      return;
    }

    if (options.sessions) {
      listSessions(dir, options.json);
    } else if (options.patterns) {
      listPatterns(dir, options.json);
    } else {
      showMemorySummary(dir, options.json);
    }
  });

interface MemoryIndex {
  sessions: string[];
  patterns: Pattern[];
  lastUpdated: number;
}

interface Pattern {
  id: string;
  pattern: string;
  frequency: number;
  lastSeen: number;
  category: string;
  context?: string;
}

interface Session {
  sessionId: string;
  startedAt: number;
  endedAt?: number;
  interactions: Interaction[];
  patterns: Pattern[];
}

interface Interaction {
  timestamp: number;
  intent: string;
  agentId: string;
  inputSummary: string;
  outputSummary: string;
}

function loadIndex(dir: string): MemoryIndex | null {
  const indexPath = path.join(dir, "index.json");
  if (!fs.existsSync(indexPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(indexPath, "utf-8"));
  } catch {
    return null;
  }
}

function clearMemory(dir: string): void {
  if (!fs.existsSync(dir)) {
    console.log(chalk.yellow("Memory directory does not exist"));
    return;
  }

  fs.rmSync(dir, { recursive: true, force: true });
  console.log(chalk.green("Memory cleared successfully"));
}

function listSessions(dir: string, json: boolean): void {
  const sessionsDir = path.join(dir, "sessions");
  if (!fs.existsSync(sessionsDir)) {
    console.log(chalk.yellow("No sessions found"));
    return;
  }

  const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".json"));
  const sessions: Session[] = [];

  for (const file of files) {
    try {
      const session = JSON.parse(fs.readFileSync(path.join(sessionsDir, file), "utf-8"));
      sessions.push(session);
    } catch {}
  }

  sessions.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));

  if (json) {
    console.log(JSON.stringify(sessions.slice(0, 20), null, 2));
    return;
  }

  console.log("\n" + chalk.bold("Recent Sessions: " + sessions.length));
  console.log("");

  for (const session of sessions.slice(0, 10)) {
    const start = new Date(session.startedAt).toLocaleString();
    const duration = session.endedAt
      ? Math.round((session.endedAt - session.startedAt) / 1000) + "s"
      : "ongoing";
    const interactions = session.interactions?.length ?? 0;

    console.log(chalk.cyan(session.sessionId.slice(0, 8) + "..."));
    console.log("  Started: " + start);
    console.log("  Duration: " + duration);
    console.log("  Interactions: " + interactions);
    console.log("");
  }
}

function listPatterns(dir: string, json: boolean): void {
  const index = loadIndex(dir);
  if (!index || !index.patterns || index.patterns.length === 0) {
    console.log(chalk.yellow("No patterns found"));
    return;
  }

  const sorted = [...index.patterns].sort((a, b) => b.frequency - a.frequency);

  if (json) {
    console.log(JSON.stringify(sorted, null, 2));
    return;
  }

  console.log("\n" + chalk.bold("Learned Patterns: " + sorted.length));
  console.log("");

  const byCategory = new Map<string, Pattern[]>();
  for (const pattern of sorted) {
    const cat = pattern.category;
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(pattern);
  }

  for (const [category, patterns] of byCategory) {
    console.log(chalk.cyan.bold(category.toUpperCase()));
    for (const p of patterns.slice(0, 5)) {
      console.log("  " + chalk.bold(p.pattern));
      console.log("    Frequency: " + p.frequency + " | Last: " + new Date(p.lastSeen).toLocaleDateString());
      if (p.context) {
        console.log("    Context: " + chalk.gray(p.context.slice(0, 60) + "..."));
      }
    }
    console.log("");
  }
}

function showMemorySummary(dir: string, json: boolean): void {
  const index = loadIndex(dir);
  const sessionsDir = path.join(dir, "sessions");
  
  let sessionCount = 0;
  let totalInteractions = 0;

  if (fs.existsSync(sessionsDir)) {
    const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".json"));
    sessionCount = files.length;
    
    for (const file of files) {
      try {
        const session = JSON.parse(fs.readFileSync(path.join(sessionsDir, file), "utf-8"));
        totalInteractions += session.interactions?.length ?? 0;
      } catch {}
    }
  }

  const patternCount = index?.patterns?.length ?? 0;
  const lastUpdated = index?.lastUpdated ? new Date(index.lastUpdated).toLocaleString() : "never";

  const summary = {
    directory: dir,
    sessions: sessionCount,
    totalInteractions,
    patterns: patternCount,
    lastUpdated,
  };

  if (json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log("\n" + chalk.bold.cyan("Memory Summary"));
  console.log("");
  console.log("  Directory: " + dir);
  console.log("  Sessions: " + sessionCount);
  console.log("  Total Interactions: " + totalInteractions);
  console.log("  Learned Patterns: " + patternCount);
  console.log("  Last Updated: " + lastUpdated);
  console.log("");
  console.log("Use --sessions or --patterns for details");
}
