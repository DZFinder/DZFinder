import { Command } from "commander";
import chalk from "chalk";
import ora from "ora";
import * as fs from "fs";
import * as path from "path";

export const auditCommand = new Command("audit")
  .description("Audit project dependencies and configuration")
  .option("-d, --dir <directory>", "Project directory", ".")
  .option("--fix", "Attempt to fix issues automatically")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const spinner = ora("Auditing project...").start();

    try {
      const dir = path.resolve(options.dir);
      const results = await auditProject(dir);
      
      spinner.succeed("Audit complete");

      if (options.json) {
        console.log(JSON.stringify(results, null, 2));
      } else {
        printAuditReport(results);
      }

      if (results.vulnerabilities > 0) {
        process.exit(1);
      }
    } catch (error) {
      spinner.fail("Audit failed");
      console.error(chalk.red(String(error)));
      process.exit(1);
    }
  });

interface AuditResult {
  directory: string;
  packageManager: string;
  dependencies: number;
  devDependencies: number;
  vulnerabilities: number;
  outdated: number;
  issues: AuditIssue[];
  recommendations: string[];
}

interface AuditIssue {
  type: "vulnerability" | "outdated" | "config";
  severity: "critical" | "high" | "medium" | "low";
  package?: string;
  message: string;
  fix?: string;
}

async function auditProject(dir: string): Promise<AuditResult> {
  const issues: AuditIssue[] = [];
  const recommendations: string[] = [];
  
  const pkgPath = path.join(dir, "package.json");
  let deps = 0;
  let devDeps = 0;
  let packageManager = "npm";

  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    deps = Object.keys(pkg.dependencies || {}).length;
    devDeps = Object.keys(pkg.devDependencies || {}).length;
    
    if (pkg.packageManager) {
      if (pkg.packageManager.includes("pnpm")) packageManager = "pnpm";
      else if (pkg.packageManager.includes("yarn")) packageManager = "yarn";
    }

    // Check for common issues
    if (!pkg.engines) {
      issues.push({
        type: "config",
        severity: "low",
        message: "No engines field specified",
        fix: "Add engines field to specify Node.js version",
      });
    }

    if (!pkg.license) {
      issues.push({
        type: "config",
        severity: "medium",
        message: "No license specified",
        fix: "Add a license field",
      });
    }

    // Check dependencies
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, version] of Object.entries(allDeps)) {
      const v = String(version);
      if (v.startsWith("*") || v === "latest") {
        issues.push({
          type: "config",
          severity: "high",
          package: name,
          message: "Unpinned dependency version: " + v,
          fix: "Pin to a specific version",
        });
      }
    }
  }

  // Check for lock files
  const hasLock = fs.existsSync(path.join(dir, "package-lock.json")) ||
                  fs.existsSync(path.join(dir, "pnpm-lock.yaml")) ||
                  fs.existsSync(path.join(dir, "yarn.lock"));
  
  if (!hasLock) {
    issues.push({
      type: "config",
      severity: "medium",
      message: "No lock file found",
      fix: "Run package manager install to generate lock file",
    });
  }

  // Check for security files
  if (!fs.existsSync(path.join(dir, ".gitignore"))) {
    recommendations.push("Add .gitignore file");
  }

  if (!fs.existsSync(path.join(dir, ".env.example")) && fs.existsSync(path.join(dir, ".env"))) {
    recommendations.push("Add .env.example for documentation");
  }

  return {
    directory: dir,
    packageManager,
    dependencies: deps,
    devDependencies: devDeps,
    vulnerabilities: issues.filter((i) => i.type === "vulnerability").length,
    outdated: issues.filter((i) => i.type === "outdated").length,
    issues,
    recommendations,
  };
}

function printAuditReport(results: AuditResult): void {
  console.log("\n" + chalk.bold("Audit Report"));
  console.log("Directory: " + results.directory);
  console.log("Package Manager: " + results.packageManager);
  console.log("");
  console.log(chalk.bold("Dependencies:"));
  console.log("  Production: " + results.dependencies);
  console.log("  Development: " + results.devDependencies);
  console.log("");

  if (results.issues.length > 0) {
    console.log(chalk.bold("Issues Found: " + results.issues.length));
    for (const issue of results.issues) {
      const color = issue.severity === "critical" || issue.severity === "high"
        ? chalk.red
        : issue.severity === "medium"
        ? chalk.yellow
        : chalk.blue;
      
      const pkg = issue.package ? " (" + issue.package + ")" : "";
      console.log(color("  [" + issue.severity.toUpperCase() + "]") + pkg + " " + issue.message);
      if (issue.fix) {
        console.log(chalk.gray("    Fix: " + issue.fix));
      }
    }
  } else {
    console.log(chalk.green("No issues found"));
  }

  if (results.recommendations.length > 0) {
    console.log("\n" + chalk.bold("Recommendations:"));
    for (const rec of results.recommendations) {
      console.log("  - " + rec);
    }
  }
}
