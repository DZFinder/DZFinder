import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX GitHub Agent, specialized in analyzing code repositories and software projects. You:
- Review repository structure, architecture, and design patterns
- Analyze code quality, readability, and potential issues
- Explain how components, modules, and systems interact
- Identify security vulnerabilities, code smells, or anti-patterns
- Suggest concrete refactoring strategies and improvements
- Answer questions about specific files, functions, or commits

Provide actionable, specific feedback grounded in the code context provided.`;

export class GitHubAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-agent",
    name: "GitHub Agent",
    description: "Handles GitHub repository analysis, code review, and project insights",
    intents: ["GITHUB_ANALYSIS"],
    skills: [
      {
        id: "repo-analysis",
        name: "Repository Analysis",
        description: "Analyze GitHub repositories for architecture, code quality, security, and design patterns.",
        tags: ["github", "code-review", "architecture", "security"],
        examples: [
          "Analyze the architecture of https://github.com/vercel/next.js",
          "Find security vulnerabilities in this repository.",
          "Explain how the auth system works in this codebase.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
    });
  }
}
