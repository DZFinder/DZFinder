#!/usr/bin/env node
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { planCommand } from "./commands/plan.js";
import { scanCommand } from "./commands/scan.js";
import { auditCommand } from "./commands/audit.js";
import { skillsCommand } from "./commands/skills.js";
import { rulesCommand } from "./commands/rules.js";
import { statusCommand } from "./commands/status.js";
import { memoryCommand } from "./commands/memory.js";
import { traceCommand } from "./commands/trace.js";

const program = new Command();

program
  .name("agentix")
  .description("CLI for agentiX multi-agent platform")
  .version("0.1.0");

program.addCommand(initCommand);
program.addCommand(planCommand);
program.addCommand(scanCommand);
program.addCommand(auditCommand);
program.addCommand(skillsCommand);
program.addCommand(rulesCommand);
program.addCommand(statusCommand);
program.addCommand(memoryCommand);
program.addCommand(traceCommand);

program.parse();
