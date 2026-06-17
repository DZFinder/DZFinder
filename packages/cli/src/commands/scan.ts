import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import * as fs from "fs";
import * as path from "path";

export const scanCommand = new Command("scan")
  .description("Scan codebase for issues, patterns, and improvement opportunities")
  .option("-d, --dir <directory>", "Directory to scan", ".")
  .option("-t, --type <type>", "Scan type: security|quality|performance|all", "all")
  .option("-o, --output <file>", "Output file for report")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const spinner = ora("Scanning codebase...").start();

    try {
      const dir = path.resolve(options.dir);
      const results = await scanDirectory(dir, options.type);
      
      spinner.succeed("Scan complete");

      if (options.json) {
        const output = JSON.stringify(results, null, 2);
        if (options.output) {
          fs.writeFileSync(options.output, output);
          console.log(chalk.green("\nReport written to " + options.output));
        } else {
          console.log(output);
        }
      } else {
        printReport(results);
        if (options.output) {
          fs.writeFileSync(options.output, formatMarkdownReport(results));
          console.log(chalk.green("\nReport written to " + options.output));
        }
      }
    } catch (error) {
      spinner.fail("Scan failed");
      console.error(chalk.red(String(error)));
      process.exit(1);
    }
  });

interface ScanResult {
  directory: string;
  scanType: string;
  timestamp: string;
  summary: {
    filesScanned: number;
    issuesFound: number;
    warnings: number;
    suggestions: number;
  };
  issues: Issue[];
}

interface Issue {
  severity: "error" | "warning" | "info";
  category: string;
  file: string;
  line?: number;
  message: string;
  suggestion?: string;
}

async function scanDirectory(dir: string, type: string): Promise<ScanResult> {
  const issues: Issue[] = [];
  let filesScanned = 0;

  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(d, entry.name);
      if (entry.isDirectory()) {
        if (!["node_modules", ".git", "dist", "build"].includes(entry.name)) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if ([".ts", ".tsx", ".js", ".jsx", ".py"].includes(ext)) {
          filesScanned++;
          const fileIssues = scanFile(fullPath, type);
          issues.push(...fileIssues);
        }
      }
    }
  };

  walk(dir);

  return {
    directory: dir,
    scanType: type,
    timestamp: new Date().toISOString(),
    summary: {
      filesScanned,
      issuesFound: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length,
      suggestions: issues.filter((i) => i.severity === "info").length,
    },
    issues,
  };
}

function scanFile(filePath: string, type: string): Issue[] {
  const issues: Issue[] = [];
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const relativePath = path.relative(process.cwd(), filePath);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;

    if (type === "all" || type === "security") {
      if (line.includes("eval(")) {
        issues.push({
          severity: "error",
          category: "security",
          file: relativePath,
          line: lineNum,
          message: "Avoid using eval() - security risk",
          suggestion: "Use safer alternatives like JSON.parse()",
        });
      }
      if (/password\s*=\s*["'][^"']+["']/.test(line)) {
        issues.push({
          severity: "error",
          category: "security",
          file: relativePath,
          line: lineNum,
          message: "Hardcoded password detected",
          suggestion: "Use environment variables",
        });
      }
    }

    if (type === "all" || type === "quality") {
      if (line.includes("console.log")) {
        issues.push({
          severity: "warning",
          category: "quality",
          file: relativePath,
          line: lineNum,
          message: "Console.log statement found",
          suggestion: "Use a proper logging framework",
        });
      }
      if (line.includes("TODO") || line.includes("FIXME")) {
        issues.push({
          severity: "info",
          category: "quality",
          file: relativePath,
          line: lineNum,
          message: "TODO/FIXME comment found",
        });
      }
    }

    if (type === "all" || type === "performance") {
      if (line.includes("JSON.parse(JSON.stringify")) {
        issues.push({
          severity: "warning",
          category: "performance",
          file: relativePath,
          line: lineNum,
          message: "Inefficient deep clone pattern",
          suggestion: "Use structuredClone() or a library",
        });
      }
    }
  });

  return issues;
}

function printReport(results: ScanResult): void {
  console.log("\n" + chalk.bold("Scan Results"));
  console.log("Directory: " + results.directory);
  console.log("Type: " + results.scanType);
  console.log("");
  console.log(chalk.bold("Summary:"));
  console.log("  Files scanned: " + results.summary.filesScanned);
  console.log(chalk.red("  Errors: " + results.summary.issuesFound));
  console.log(chalk.yellow("  Warnings: " + results.summary.warnings));
  console.log(chalk.blue("  Suggestions: " + results.summary.suggestions));

  if (results.issues.length > 0) {
    console.log("\n" + chalk.bold("Issues:"));
    for (const issue of results.issues.slice(0, 20)) {
      const color = issue.severity === "error" ? chalk.red : issue.severity === "warning" ? chalk.yellow : chalk.blue;
      const loc = issue.line ? issue.file + ":" + issue.line : issue.file;
      console.log(color("  [" + issue.severity.toUpperCase() + "] ") + loc);
      console.log("    " + issue.message);
      if (issue.suggestion) {
        console.log(chalk.gray("    Suggestion: " + issue.suggestion));
      }
    }
    if (results.issues.length > 20) {
      console.log(chalk.gray("\n  ... and " + (results.issues.length - 20) + " more issues"));
    }
  }
}

function formatMarkdownReport(results: ScanResult): string {
  const lines = [
    "# Scan Report",
    "",
    "**Directory:** " + results.directory,
    "**Type:** " + results.scanType,
    "**Time:** " + results.timestamp,
    "",
    "## Summary",
    "",
    "| Metric | Count |",
    "|:-------|------:|",
    "| Files Scanned | " + results.summary.filesScanned + " |",
    "| Errors | " + results.summary.issuesFound + " |",
    "| Warnings | " + results.summary.warnings + " |",
    "| Suggestions | " + results.summary.suggestions + " |",
    "",
    "## Issues",
    "",
  ];

  for (const issue of results.issues) {
    const loc = issue.line ? issue.file + ":" + issue.line : issue.file;
    lines.push("### [" + issue.severity.toUpperCase() + "] " + loc);
    lines.push("");
    lines.push("**Category:** " + issue.category);
    lines.push("");
    lines.push(issue.message);
    if (issue.suggestion) {
      lines.push("");
      lines.push("**Suggestion:** " + issue.suggestion);
    }
    lines.push("");
  }

  return lines.join("\n");
}
