import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the workflow-automation agent.
>

Original Instructions:
# Workflow Automation Skill

## Purpose
Create and execute automated workflows for complex multi-step processes.

## When to Trigger
- Multi-step automated processes
- Reusable workflow creation
- Complex task orchestration
- CI/CD pipeline setup

## Commands

### Create Workflow
\`\`\`bash
npx AI-flow workflow create --name "deploy-flow" --template ci
\`\`\`

### Execute Workflow
\`\`\`bash
npx AI-flow workflow execute --name "deploy-flow" --env production
\`\`\`

### List Workflows
\`\`\`bash
npx AI-flow workflow list
\`\`\`

### Export Template
\`\`\`bash
npx AI-flow workflow export --name "deploy-flow" --format yaml
\`\`\`

### View Status
\`\`\`bash
npx AI-flow workflow status --name "deploy-flow"
\`\`\`

## Built-in Templates

| Template | Description |
|----------|-------------|
| \`ci\` | Continuous integration pipeline |
| \`deploy\` | Deployment workflow |
| \`test\` | Testing workflow |
| \`release\` | Release automation |
| \`review\` | Code review...
`;

export class WorkflowAutomationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "workflow-automation",
    name: "workflow-automation",
    description: ">",
    intents: ["WORKFLOW_AUTOMATION" as unknown as AgentIntent],
    skills: [
      {
        id: "workflow-automation-skill",
        name: "Run workflow-automation",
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
