import { Command } from "commander";
import chalk from "chalk";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

export const statusCommand = new Command("status")
  .description("Show agentiX system status and configuration")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const status = getSystemStatus();

    if (options.json) {
      console.log(JSON.stringify(status, null, 2));
    } else {
      printStatus(status);
    }
  });

interface SystemStatus {
  version: string;
  platform: string;
  nodeVersion: string;
  cwd: string;
  config: ConfigStatus;
  skills: ComponentStatus;
  rules: ComponentStatus;
  memory: MemoryStatus;
  agents: string[];
}

interface ConfigStatus {
  exists: boolean;
  path: string;
  valid: boolean;
}

interface ComponentStatus {
  directory: string;
  exists: boolean;
  count: number;
}

interface MemoryStatus {
  directory: string;
  exists: boolean;
  sessions: number;
  patterns: number;
}

function getSystemStatus(): SystemStatus {
  const cwd = process.cwd();

  // Check config
  const configPath = path.join(cwd, "agentix.config.json");
  const configExists = fs.existsSync(configPath);
  let configValid = true;
  if (configExists) {
    try {
      JSON.parse(fs.readFileSync(configPath, "utf-8"));
    } catch {
      configValid = false;
    }
  }

  // Check skills
  const skillsDir = path.join(cwd, "skills");
  const skillsExist = fs.existsSync(skillsDir);
  const skillsCount = skillsExist ? countFiles(skillsDir, ".md") : 0;

  // Check rules
  const rulesDir = path.join(cwd, "rules");
  const rulesExist = fs.existsSync(rulesDir);
  const rulesCount = rulesExist ? countFiles(rulesDir, ".md") : 0;

  // Check memory
  const memoryDir = path.join(cwd, ".agentix_memory");
  const memoryExists = fs.existsSync(memoryDir);
  let sessions = 0;
  let patterns = 0;
  if (memoryExists) {
    const sessionsDir = path.join(memoryDir, "sessions");
    if (fs.existsSync(sessionsDir)) {
      sessions = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".json")).length;
    }
    const indexPath = path.join(memoryDir, "index.json");
    if (fs.existsSync(indexPath)) {
      try {
        const index = JSON.parse(fs.readFileSync(indexPath, "utf-8"));
        patterns = index.patterns?.length ?? 0;
      } catch {}
    }
  }

  // List agents from orchestrator
  const agents = [
    "router-agent",
    "general-agent",
    "code-agent",
    "summary-agent",
    "document-agent",
    "github-agent",
    "battery-agent",
    "ecm-simulation-agent",
    "maccor-agent",
    "skill-manager-agent",
    "projection-agent",
  ];

  return {
    version: "0.1.0",
    platform: os.platform() + " " + os.arch(),
    nodeVersion: process.version,
    cwd,
    config: {
      exists: configExists,
      path: configPath,
      valid: configValid,
    },
    skills: {
      directory: skillsDir,
      exists: skillsExist,
      count: skillsCount,
    },
    rules: {
      directory: rulesDir,
      exists: rulesExist,
      count: rulesCount,
    },
    memory: {
      directory: memoryDir,
      exists: memoryExists,
      sessions,
      patterns,
    },
    agents,
  };
}

function countFiles(dir: string, ext: string): number {
  let count = 0;
  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        walk(path.join(d, entry.name));
      } else if (entry.name.endsWith(ext)) {
        count++;
      }
    }
  };
  walk(dir);
  return count;
}

function printStatus(status: SystemStatus): void {
  console.log("\n" + chalk.bold.cyan("agentiX Status"));
  console.log("");
  console.log(chalk.bold("System:"));
  console.log("  Version: " + status.version);
  console.log("  Platform: " + status.platform);
  console.log("  Node: " + status.nodeVersion);
  console.log("  Working Dir: " + status.cwd);
  console.log("");

  console.log(chalk.bold("Configuration:"));
  const configIcon = status.config.exists
    ? status.config.valid
      ? chalk.green("OK")
      : chalk.red("INVALID")
    : chalk.yellow("NOT FOUND");
  console.log("  Config: " + configIcon);
  console.log("");

  console.log(chalk.bold("Components:"));
  const skillsIcon = status.skills.exists ? chalk.green("OK") : chalk.yellow("NOT FOUND");
  console.log("  Skills: " + skillsIcon + " (" + status.skills.count + " files)");
  
  const rulesIcon = status.rules.exists ? chalk.green("OK") : chalk.yellow("NOT FOUND");
  console.log("  Rules: " + rulesIcon + " (" + status.rules.count + " files)");
  
  const memoryIcon = status.memory.exists ? chalk.green("OK") : chalk.yellow("NOT FOUND");
  console.log("  Memory: " + memoryIcon + " (" + status.memory.sessions + " sessions, " + status.memory.patterns + " patterns)");
  console.log("");

  console.log(chalk.bold("Registered Agents: " + status.agents.length));
  for (const agent of status.agents) {
    console.log("  - " + agent);
  }
  console.log("");
}
