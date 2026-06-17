import { Command } from "commander";
import fs from "fs/promises";
import path from "path";
import * as fsSync from "fs";

type IDEIntegration = "opencode" | "copilot" | "claude" | "cursor" | "windsurf" | "gemini" | "codex";

const IDE_CONFIGS: Record<IDEIntegration, { contextFile: string; contextDir: string; template: string }> = {
  opencode: {
    contextFile: ".opencode/instructions.md",
    contextDir: ".opencode",
    template: `# AgentiX — Agent Instructions

This project uses AgentiX multi-agent orchestration.

## Available Agents

Read AGENTS.md at the project root for the full agent registry and invocation details.

## Session Continuity

Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context from prior sessions.

## RARV Cycle

Follow the Reason → Act → Reflect → Verify pattern:
1. **Reason** — Read CONTINUITY.md, check state, identify next task
2. **Act** — Execute task, write code, generate artifacts
3. **Reflect** — Verify success, update working memory
4. **Verify** — Run tests, check spec compliance, enforce quality gates
`,
  },
  copilot: {
    contextFile: ".github/copilot-instructions.md",
    contextDir: ".github",
    template: `# AgentiX — Copilot Instructions

This project uses AgentiX multi-agent orchestration.

## Agent Discovery

Read AGENTS.md at the project root for the full agent registry and invocation details.

## Session Continuity

Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context from prior sessions.
`,
  },
  claude: {
    contextFile: "CLAUDE.md",
    contextDir: ".",
    template: `# AgentiX — Claude Code Instructions

This project uses AgentiX multi-agent orchestration.

## Agent Discovery

Read AGENTS.md at the project root for the full agent registry and invocation details.

## Session Continuity

Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context from prior sessions.

## RARV Cycle

Follow the Reason → Act → Reflect → Verify pattern:
1. **Reason** — Read CONTINUITY.md, check state, identify next task
2. **Act** — Execute task, write code, generate artifacts
3. **Reflect** — Verify success, update working memory
4. **Verify** — Run tests, check spec compliance, enforce quality gates
`,
  },
  cursor: {
    contextFile: ".cursor/rules/agentix.mdc",
    contextDir: ".cursor/rules",
    template: `---
description: AgentiX agent orchestration rules
globs:
alwaysApply: true
---

# AgentiX — Cursor Rules

This project uses AgentiX multi-agent orchestration.

Read AGENTS.md at the project root for the full agent registry.
Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context.
`,
  },
  windsurf: {
    contextFile: ".windsurf/rules/agentix.md",
    contextDir: ".windsurf/rules",
    template: `# AgentiX — Windsurf Rules

This project uses AgentiX multi-agent orchestration.

Read AGENTS.md at the project root for the full agent registry.
Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context.
`,
  },
  gemini: {
    contextFile: ".gemini/GEMINI.md",
    contextDir: ".gemini",
    template: `# AgentiX — Gemini Instructions

This project uses AgentiX multi-agent orchestration.

Read AGENTS.md at the project root for the full agent registry.
Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context.
`,
  },
  codex: {
    contextFile: ".codex/instructions.md",
    contextDir: ".codex",
    template: `# AgentiX — Codex Instructions

This project uses AgentiX multi-agent orchestration.

Read AGENTS.md at the project root for the full agent registry.
Read \`.agentix/CONTINUITY.md\` at the start of every turn to resume context.
`,
  },
};

const VALID_IDES = Object.keys(IDE_CONFIGS) as IDEIntegration[];

function generateAgentsMd(projectName: string, techStack: string): string {
  return `# AGENTS.md — Agent Discovery File

This file follows the OpenAI/AAIF agent discovery standard. It describes the agents available in AgentiX and how to invoke them.

## Framework

**AgentiX** — Multi-domain agent orchestration platform with real tool execution, skill-based knowledge injection, and cross-domain collaboration.

## Project

- **Name**: ${projectName}
- **Tech Stack**: ${techStack || "Not specified"}

## Agent Registry

### Domain Agents

| ID | Domain | Role | Skills |
|----|--------|------|--------|
| \`code-agent\` | CODE | Code generation, debugging, refactoring, execution | code-generation, code-review |
| \`document-agent\` | DOCUMENT | Document parsing, analysis, summarization | document-analysis, summarization |
| \`general-agent\` | RESEARCH | General queries, planning, creative work | research, planning |
| \`github-agent\` | DEVOPS | GitHub API integration, repo analysis, CI/CD | github-analysis, automation |
| \`battery-agent\` | BATTERY | Battery testing procedures, cell validation | battery-testing, validation |
| \`ecm-simulation-agent\` | BATTERY | ECM simulation with chemistry-specific lookup tables | ecm-simulation |
| \`maccor-agent\` | BATTERY | Maccor test equipment scripting | maccor-scripting |
| \`cell-module-inventory-agent\` | BATTERY | Cell and module inventory management | inventory-management |
| \`skill-manager-agent\` | PLATFORM | Skill discovery, management, and injection | skill-management |
| \`projection-agent\` | BATTERY | Battery performance projection | projection-modeling |
| \`summary-agent\` | DOCUMENT | Content summarization | summarization |

### Router Agent

| ID | Role | Function |
|----|------|----------|
| \`router-agent\` | Intent classification & routing | Analyzes user requests and routes to appropriate domain agent |

## Invocation

Agents are invoked via the Orchestrator which routes requests based on intent classification. The routing process:

1. User sends a message to the Orchestrator
2. RouterAgent classifies intent into one of 6 domains: CODE, DOCUMENT, BATTERY, DEVOPS, RESEARCH, PLATFORM
3. Orchestrator selects appropriate domain agent
4. Orchestrator loads relevant skills based on intent and keywords
5. Agent executes with skills injected as context using RARV cycle (Reason → Act → Reflect → Verify)
6. Quality gate runs with 3 blind reviewers; retries up to 3 times on failure
7. Continuity state persisted to \`.agentix/CONTINUITY.md\` after each execution
8. Response streams back to user

### A2A Protocol

Agents can be invoked directly via the A2A (Agent-to-Agent) protocol:

\`\`\`
POST /api/a2a/{agent-id}
Content-Type: application/json

{
  "message": "Your request here"
}
\`\`\`

### Structured Prompt Format

All agent interactions follow this structure:

\`\`\`
## GOAL
[What success looks like — measurable outcome]

## CONSTRAINTS
[Hard limits — what you cannot do]

## CONTEXT
[Files to read, previous attempts, related decisions]

## OUTPUT
[Exact deliverables expected — file paths, formats]
\`\`\`

### Intent-to-Agent Mapping

| Intent | Domain | Agent | Skill Categories |
|--------|--------|-------|-----------------|
| \`CODE_GENERATION\` | CODE | \`code-agent\` | code-quality, framework, optimization |
| \`CODE_EXECUTION\` | CODE | \`code-agent\` | code-quality, devops |
| \`CODE_REVIEW\` | CODE | \`code-agent\` | code-quality, security |
| \`SECURITY_AUDIT\` | CODE | \`code-agent\` | security |
| \`TEST_GENERATION\` | CODE | \`code-agent\` | code-quality |
| \`DOCUMENT_ANALYSIS\` | DOCUMENT | \`document-agent\` | documentation, research |
| \`SUMMARIZATION\` | DOCUMENT | \`summary-agent\` | documentation |
| \`GENERAL_CHAT\` | RESEARCH | \`general-agent\` | orchestration, research |
| \`GITHUB_ANALYSIS\` | DEVOPS | \`github-agent\` | devops, code-quality |
| \`BATTERY_CELL_PROCEDURE\` | BATTERY | \`battery-agent\` | domain |
| \`ECM_SIMULATION\` | BATTERY | \`ecm-simulation-agent\` | domain, data-ml |
| \`MACCOR_SCRIPT\` | BATTERY | \`maccor-agent\` | domain |
| \`CELL_MODULE_INVENTORY\` | BATTERY | \`cell-module-inventory-agent\` | domain, data-ml |
| \`SKILL_MANAGEMENT\` | PLATFORM | \`skill-manager-agent\` | orchestration |

## Skill Injection

Skills are markdown files loaded on-demand based on:
- **Intent mapping**: CODE intent loads code-quality, framework, optimization skills
- **Keyword triggers**: Specific keywords in user message trigger relevant skills
- **Category filtering**: Skills filtered by category (e.g., security, devops)
- **Limit**: Top 5 most relevant skills per request to manage context budget

## Agent-to-Agent (A2A) Communication

Agents can delegate to other agents using the A2A protocol:
- Each agent exposes an A2A executor
- Agents can spawn subagents for complex sub-tasks
- Communication via structured message passing
- Supports parallel delegation for independent tasks

## Tool Access

Agents have access to real executable tools:
- **Sandbox execution**: Run code in isolated environments (Python, JS, TS, Bash)
- **File operations**: Read, write, search files
- **GitHub API**: Repository analysis, issue management
- **Memory tools**: Save/retrieve facts, build knowledge graphs
- **Web search**: Real-time information retrieval

## Priority Order for Context

1. This \`AGENTS.md\` file (agent discovery)
2. \`.agentix/CONTINUITY.md\` (session state persistence)
3. Active skills (injected based on intent)
4. Active rules (language-specific coding rules)
5. Agent system prompt
6. Conversation history

## Quality Assurance

- **RARV Cycle**: Reason → Act → Reflect → Verify execution pattern
- **Quality Gates**: Blind review system with 3 independent reviewers
- **Continuous Learning**: Agents learn from errors and improve over time
- **Memory Persistence**: Long-term memory via graph-based knowledge storage

## Session Management

Sessions persist across IDE restarts via \`CONTINUITY.md\`:
- Current phase and active agent
- Completed, active, and pending tasks
- Decisions made with rationale
- Open questions
- Generated artifacts

Read this file at the start of each turn to resume context.
`;
}

export const initCommand = new Command("init")
  .description("Initialize AgentiX in the current project")
  .argument("[target]", "Target directory (defaults to current)", ".")
  .option("-i, --integration <ide>", `IDE integration: ${VALID_IDES.join(", ")}`)
  .option("-n, --project-name <name>", "Project name")
  .option("-t, --tech-stack <stack>", "Tech stack context")
  .option("-f, --force", "Overwrite existing files", false)
  .option("-y, --non-interactive", "Skip prompts, use defaults", false)
  .action(async (target: string, options: any) => {
    const cwd = path.resolve(target);
    const agentixDir = path.join(cwd, ".agentix");
    const projectName = options.projectName || path.basename(cwd);
    const techStack = options.techStack || "";
    const integration = options.integration as IDEIntegration | undefined;

    console.log("\n  ___ ___ ____  ");
    console.log(" / _ `/ / / / /");
    console.log(" \\_,_/ /_/ /_/  \n");
    console.log("Initializing AgentiX...\n");

    try {
      await fs.mkdir(agentixDir, { recursive: true });
      console.log("  Created .agentix/ directory");

      const dirs = ["state", "artifacts", "memory"];
      for (const dir of dirs) {
        await fs.mkdir(path.join(agentixDir, dir), { recursive: true });
      }
      console.log("  Created runtime directories");

      const continuityPath = path.join(agentixDir, "CONTINUITY.md");
      const continuityExists = await fs.access(continuityPath).then(() => true).catch(() => false);
      
      if (!continuityExists || options.force) {
        const sessionId = crypto.randomUUID();
        const continuityContent = `# CONTINUITY — Session State

**Session ID**: ${sessionId}  
**Last Updated**: ${new Date().toISOString()}  
**Current Phase**: N/A  
**Active Agent**: N/A

## Progress Summary

### Completed Tasks (0)
- None yet

### Active Tasks (0)
- None

### Pending Tasks (0)
- None

## Decisions Made

No decisions recorded yet.

## Open Questions

None

## Artifacts Generated

No artifacts yet.

---

*This file is auto-generated and updated after each agent execution.*  
*Agents read this file at the start of each turn to maintain continuity across sessions.*
`;
        await fs.writeFile(continuityPath, continuityContent, "utf-8");
        console.log("  Created CONTINUITY.md");
      }

      const agentsPath = path.join(cwd, "AGENTS.md");
      const agentsExists = await fs.access(agentsPath).then(() => true).catch(() => false);
      
      if (!agentsExists || options.force) {
        const templatePath = path.join(__dirname, "../../..", "AGENTS.md");
        try {
          const template = await fs.readFile(templatePath, "utf-8");
          await fs.writeFile(agentsPath, template, "utf-8");
          console.log("  Created AGENTS.md (agent discovery file)");
        } catch {
          const generated = generateAgentsMd(projectName, techStack);
          await fs.writeFile(agentsPath, generated, "utf-8");
          console.log("  Created AGENTS.md (generated from project config)");
        }
      }

      const gitignorePath = path.join(cwd, ".gitignore");
      let gitignoreExists = await fs.access(gitignorePath).then(() => true).catch(() => false);
      
      if (gitignoreExists) {
        const gitignore = await fs.readFile(gitignorePath, "utf-8");
        if (!gitignore.includes(".agentix/state")) {
          const additions = `
# AgentiX runtime files
.agentix/state/
.agentix/artifacts/
.agentix/memory/
.agentix/CONTINUITY.md
`;
          await fs.writeFile(gitignorePath, gitignore + additions, "utf-8");
          console.log("  Updated .gitignore");
        }
      } else {
        const gitignoreContent = `# AgentiX runtime files
.agentix/state/
.agentix/artifacts/
.agentix/memory/
.agentix/CONTINUITY.md
`;
        await fs.writeFile(gitignorePath, gitignoreContent, "utf-8");
        console.log("  Created .gitignore");
      }

      if (integration && IDE_CONFIGS[integration]) {
        const ideConfig = IDE_CONFIGS[integration];
        const ideDir = path.join(cwd, path.dirname(ideConfig.contextFile));
        await fs.mkdir(ideDir, { recursive: true });
        const contextFilePath = path.join(cwd, ideConfig.contextFile);
        const contextExists = await fs.access(contextFilePath).then(() => true).catch(() => false);

        if (!contextExists || options.force) {
          await fs.writeFile(contextFilePath, ideConfig.template, "utf-8");
          console.log(`  Created ${ideConfig.contextFile} (${integration} integration)`);
        }
      }

      const readmePath = path.join(agentixDir, "README.md");
      const readmeContent = `# AgentiX Runtime Directory

This directory contains AgentiX runtime state and artifacts.

## Structure

- \`state/\` — Agent execution state (gitignored)
- \`artifacts/\` — Generated outputs from agents (gitignored)
- \`memory/\` — Long-term memory storage (gitignored)
- \`CONTINUITY.md\` — Cross-session state persistence (gitignored)

## CONTINUITY.md

This file maintains session state across IDE restarts and token limit boundaries. Agents read this file at the start of each turn to resume context.

It contains:
- Current phase and active agent
- Completed, active, and pending tasks
- Decisions made with rationale
- Open questions
- Generated artifacts

## Usage

AgentiX automatically manages this directory. You don't need to manually edit these files unless debugging agent behavior.

To reset AgentiX state, delete the contents of \`.agentix/\` and run:

\`\`\`bash
agentix init .
\`\`\`
`;
      await fs.writeFile(readmePath, readmeContent, "utf-8");
      console.log("  Created .agentix/README.md");

      console.log("\n  AgentiX initialized successfully!\n");
      console.log("  Next steps:");
      console.log("    1. Read AGENTS.md to discover available agents");
      console.log("    2. Start a session with your agent orchestrator");
      console.log("    3. Agents will automatically use CONTINUITY.md for state persistence");

      if (integration) {
        console.log(`    4. Open your ${integration} IDE — context auto-loads`);
      }
      console.log("");

    } catch (error) {
      console.error("  Initialization failed:", error);
      process.exit(1);
    }
  });
