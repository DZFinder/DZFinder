import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import * as fs from "fs";
import * as path from "path";

export const planCommand = new Command("plan")
  .description("Generate a structured implementation plan from requirements")
  .argument("<input>", "Path to requirements file or inline text")
  .option("-o, --output <file>", "Output file for the plan", "PLAN.md")
  .option("-f, --format <format>", "Output format (md|json)", "md")
  .option("--dry-run", "Show plan without writing file")
  .action(async (input: string, options) => {
    const spinner = ora("Generating implementation plan...").start();

    try {
      let requirements: string;
      if (fs.existsSync(input)) {
        requirements = fs.readFileSync(input, "utf-8");
      } else {
        requirements = input;
      }

      const plan = generatePlan(requirements);
      spinner.succeed("Plan generated");

      if (options.dryRun) {
        console.log("\n" + chalk.cyan("=== Generated Plan ===\n"));
        console.log(formatPlan(plan, options.format));
      } else {
        const outputPath = path.resolve(options.output);
        fs.writeFileSync(outputPath, formatPlan(plan, options.format));
        console.log(chalk.green("\nPlan written to " + outputPath));
      }

      console.log("\n" + chalk.bold("Summary:"));
      console.log("  Phases: " + plan.phases.length);
      const totalTasks = plan.phases.reduce((sum, p) => sum + p.tasks.length, 0);
      console.log("  Total tasks: " + totalTasks);
      console.log("  Estimated effort: " + plan.estimatedEffort);
    } catch (error) {
      spinner.fail("Failed to generate plan");
      console.error(chalk.red(String(error)));
      process.exit(1);
    }
  });

interface PlanPhase {
  name: string;
  description: string;
  tasks: PlanTask[];
}

interface PlanTask {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  estimatedHours: number;
}

interface Plan {
  title: string;
  overview: string;
  phases: PlanPhase[];
  estimatedEffort: string;
  risks: string[];
  assumptions: string[];
}

function generatePlan(requirements: string): Plan {
  const lines = requirements.split("\n").filter((l) => l.trim());
  const taskKeywords = ["implement", "create", "add", "build", "fix", "update", "refactor"];

  const tasks: PlanTask[] = [];
  let taskCounter = 0;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (taskKeywords.some((kw) => lower.includes(kw))) {
      taskCounter++;
      const priority = lower.includes("critical") || lower.includes("must")
        ? "high"
        : lower.includes("should")
        ? "medium"
        : "low";
      tasks.push({
        id: "T" + taskCounter.toString().padStart(3, "0"),
        title: line.replace(/^[-*]\s*/, "").trim(),
        priority,
        estimatedHours: 2,
      });
    }
  }

  const phases: PlanPhase[] = [
    {
      name: "Phase 1: Foundation",
      description: "Core infrastructure and setup",
      tasks: tasks.filter((t) => t.priority === "high"),
    },
    {
      name: "Phase 2: Implementation",
      description: "Main feature development",
      tasks: tasks.filter((t) => t.priority === "medium"),
    },
    {
      name: "Phase 3: Polish",
      description: "Refinements and optimizations",
      tasks: tasks.filter((t) => t.priority === "low"),
    },
  ].filter((p) => p.tasks.length > 0);

  const totalHours = tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
  const days = Math.ceil(totalHours / 8);

  return {
    title: "Implementation Plan",
    overview: "Generated from " + lines.length + " requirement lines",
    phases,
    estimatedEffort: totalHours + " hours (" + days + " days)",
    risks: [
      "Scope creep from unclear requirements",
      "Integration complexity between components",
    ],
    assumptions: [
      "Development environment is configured",
      "All dependencies are available",
    ],
  };
}

function formatPlan(plan: Plan, format: string): string {
  if (format === "json") {
    return JSON.stringify(plan, null, 2);
  }

  const lines: string[] = [
    "# " + plan.title,
    "",
    "## Overview",
    plan.overview,
    "",
    "**Estimated Effort:** " + plan.estimatedEffort,
    "",
  ];

  for (const phase of plan.phases) {
    lines.push("## " + phase.name);
    lines.push(phase.description);
    lines.push("");
    lines.push("| ID | Task | Priority | Hours |");
    lines.push("|:---|:-----|:---------|------:|");
    for (const task of phase.tasks) {
      lines.push("| " + task.id + " | " + task.title + " | " + task.priority + " | " + task.estimatedHours + " |");
    }
    lines.push("");
  }

  lines.push("## Risks");
  for (const risk of plan.risks) {
    lines.push("- " + risk);
  }
  lines.push("");

  lines.push("## Assumptions");
  for (const assumption of plan.assumptions) {
    lines.push("- " + assumption);
  }

  return lines.join("\n");
}
