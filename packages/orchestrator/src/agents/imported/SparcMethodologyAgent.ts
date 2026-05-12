import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the sparc-methodology agent.
>

Original Instructions:
# Sparc Methodology Skill

## Purpose
SPARC development workflow: Specification, Pseudocode, Architecture, Refinement, Completion. A structured approach for complex implementations that ensures thorough planning before coding.

## When to Trigger
- new feature implementation
- complex implementations
- architectural changes
- system redesign
- integration work
- unclear requirements

## When to Skip
- simple bug fixes
- documentation updates
- configuration changes
- well-defined small tasks
- routine maintenance

## Commands

### Specification Phase
Define requirements, acceptance criteria, and constraints

\`\`\`bash
npx @AI-flow/cli hooks route --task "specification: [requirements]"
\`\`\`

**Example:**
\`\`\`bash
npx @AI-flow/cli hooks route --task "specification: user authentication with OAuth2, MFA, and session management"
\`\`\`

### Pseudocode Phase
Write high-level pseudocode for the implementation

\`\`\`bash
npx @AI-flow/cli hooks route --t...
`;

export class SparcMethodologyAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "sparc-methodology",
    name: "sparc-methodology",
    description: ">",
    intents: ["SPARC_METHODOLOGY" as unknown as AgentIntent],
    skills: [
      {
        id: "sparc-methodology-skill",
        name: "Run sparc-methodology",
        description: ">",
        tags: ["imported-skill"],
        examples: [],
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
      config: request.config,
      signal: request.signal,
    });
  }
}
