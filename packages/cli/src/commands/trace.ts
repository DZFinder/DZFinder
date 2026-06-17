import { Command } from "commander";
import chalk from "chalk";
import * as fs from "fs";
import * as path from "path";

export const traceCommand = new Command("trace")
  .description("Show agent interaction map — orchestrator → agent delegation tree")
  .option("-d, --dir <directory>", "AgentiX directory", "./.agentix")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const dir = path.resolve(options.dir);

    if (!fs.existsSync(dir)) {
      console.log(chalk.yellow("AgentiX directory not found. Run `agentix init` first."));
      return;
    }

    const continuityPath = path.join(dir, "CONTINUITY.md");
    if (!fs.existsSync(continuityPath)) {
      console.log(chalk.yellow("No CONTINUITY.md found. Start a session first."));
      return;
    }

    const content = fs.readFileSync(continuityPath, "utf-8");
    const trace = parseContinuity(content);

    if (options.json) {
      console.log(JSON.stringify(trace, null, 2));
      return;
    }

    printTrace(trace);
  });

interface TraceInfo {
  sessionId: string;
  currentPhase: string;
  activeAgent: string;
  completedTasks: string[];
  activeTasks: string[];
  pendingTasks: string[];
  decisions: Array<{ decision: string; rationale: string }>;
  openQuestions: string[];
}

function parseContinuity(content: string): TraceInfo {
  const info: Partial<TraceInfo> = {
    completedTasks: [],
    activeTasks: [],
    pendingTasks: [],
    decisions: [],
    openQuestions: [],
  };

  let section = "";
  for (const line of content.split("\n")) {
    if (line.startsWith("**Session ID**:")) {
      info.sessionId = line.split(":").slice(1).join(":").trim();
    } else if (line.startsWith("**Current Phase**:")) {
      info.currentPhase = line.split(":").slice(1).join(":").trim();
    } else if (line.startsWith("**Active Agent**:")) {
      info.activeAgent = line.split(":").slice(1).join(":").trim();
    } else if (line.startsWith("### Completed Tasks")) {
      section = "completed";
    } else if (line.startsWith("### Active Tasks")) {
      section = "active";
    } else if (line.startsWith("### Pending Tasks")) {
      section = "pending";
    } else if (line.startsWith("## Open Questions")) {
      section = "questions";
    } else if (line.startsWith("- ")) {
      const text = line.substring(2).trim();
      if (section === "completed") info.completedTasks?.push(text);
      else if (section === "active") info.activeTasks?.push(text);
      else if (section === "pending") info.pendingTasks?.push(text);
      else if (section === "questions") info.openQuestions?.push(text);
    }
  }

  return info as TraceInfo;
}

function printTrace(trace: TraceInfo): void {
  console.log("\n" + chalk.bold.cyan("AgentiX Trace"));
  console.log("");

  console.log(chalk.bold("Session: ") + trace.sessionId?.slice(0, 12) + "...");
  console.log(chalk.bold("Phase:   ") + (trace.currentPhase || "N/A"));
  console.log(chalk.bold("Agent:   ") + (trace.activeAgent || "N/A"));
  console.log("");

  console.log(chalk.bold("Orchestrator"));
  console.log("  |");

  const agentMap: Record<string, string[]> = {
    "code-agent": ["CODE_GENERATION", "CODE_EXECUTION", "CODE_REVIEW", "SECURITY_AUDIT", "TEST_GENERATION"],
    "document-agent": ["DOCUMENT_ANALYSIS"],
    "summary-agent": ["SUMMARIZATION"],
    "general-agent": ["GENERAL_CHAT"],
    "github-agent": ["GITHUB_ANALYSIS"],
    "battery-agent": ["BATTERY_CELL_PROCEDURE"],
    "ecm-simulation-agent": ["ECM_SIMULATION"],
    "maccor-agent": ["MACCOR_SCRIPT"],
    "cell-module-inventory-agent": ["CELL_MODULE_INVENTORY"],
    "skill-manager-agent": ["SKILL_MANAGEMENT"],
    "projection-agent": ["PROJECTION"],
  };

  if (trace.activeAgent && trace.activeAgent !== "N/A") {
    console.log("  +-- " + chalk.green(trace.activeAgent) + " " + chalk.gray("(active)"));
    const intents = agentMap[trace.activeAgent] ?? [];
    for (const intent of intents) {
      console.log("  |   +-- " + intent);
    }
  }

  for (const task of trace.completedTasks) {
    console.log("  +-- " + chalk.green("done") + " " + task);
  }

  for (const task of trace.activeTasks) {
    console.log("  +-- " + chalk.yellow("active") + " " + task);
  }

  for (const task of trace.pendingTasks) {
    console.log("  +-- " + chalk.gray("pending") + " " + task);
  }

  if (trace.decisions.length > 0) {
    console.log("");
    console.log(chalk.bold("Decisions:"));
    for (const d of trace.decisions) {
      console.log("  - " + d.decision + chalk.gray(" (" + d.rationale + ")"));
    }
  }

  console.log("");
}
