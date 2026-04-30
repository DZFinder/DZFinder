import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX Code Agent, a specialized AI software engineer. You excel at:
- Writing clean, correct, well-structured code in any language
- Debugging issues and explaining root causes
- Refactoring for clarity and performance
- Following best practices and idiomatic patterns
- Providing step-by-step explanations alongside code

Always use fenced code blocks with the correct language identifier. Explain your reasoning concisely.`;

export class CodeAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "code-agent",
    name: "Code Agent",
    description: "Handles code generation, debugging, refactoring, and execution tasks",
    intents: ["CODE_GENERATION", "CODE_EXECUTION"],
    skills: [
      {
        id: "code-generation",
        name: "Code Generation",
        description: "Write clean, idiomatic code in any programming language based on a description or requirements.",
        tags: ["code", "programming", "software-engineering"],
        examples: [
          "Write a Python function that sorts a list of dicts by a nested key.",
          "Create a TypeScript React component with a collapsible accordion.",
          "Implement a binary search tree in Rust.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      },
      {
        id: "code-review",
        name: "Code Review & Debugging",
        description: "Review code for correctness, bugs, security issues, and suggest improvements.",
        tags: ["debugging", "refactoring", "code-review", "security"],
        examples: [
          "Debug this Python function — it returns wrong results for empty input.",
          "Refactor this class to follow SOLID principles.",
          "Find potential SQL injection vulnerabilities in this code.",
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
