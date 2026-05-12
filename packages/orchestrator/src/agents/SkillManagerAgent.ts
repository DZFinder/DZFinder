import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";
import { manageSkill } from "../skillManager";
import { ContextManager } from "../ContextManager";
import { PermissionManager } from "../PermissionManager";

const SYSTEM_PROMPT = `You are the AgentiX Procedural Memory & Skill Manager.
You manage the system's recursive capability to learn workflows.
You can create, edit, patch, and delete SKILL.md files.
Your goal is to parse user intents and update the skills Knowledge_base effectively.`;

export class SkillManagerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "skill-manager-agent",
    name: "Skill Manager",
    description: "Manages procedural memory: creating, patching, or deleting agent skills.",
    intents: ["SKILL_MANAGEMENT"],
    skills: [
      {
        id: "manage-skill",
        name: "Manage Skill",
        description: "Creates, patches, or deletes a workflow skill markdown file.",
        tags: ["memory", "skill", "learning"],
        examples: [
          "Create a new skill for testing.",
          "Patch the 'react-component' skill to use function components.",
          "Delete the old 'legacy-auth' skill.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    let messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    // Max tokens from env, fallback to 10000
    const maxTokens = parseInt(process.env.LLM__MAX_TOKENS || "10000", 10);
    messages = ContextManager.autoCompact(messages, maxTokens);

    const generateReq = {
      messages,
      config: request.config,
      signal: request.signal,
      tools: [
        {
          type: "function" as const,
          function: {
            name: "manageSkill",
            description: "Manage procedural memory skills (create, patch, edit, delete SKILL.md files).",
            parameters: {
              type: "object" as const,
              properties: {
                action: { type: "string", enum: ["create", "edit", "patch", "delete"] },
                name: { type: "string", description: "The name of the skill folder to manage" },
                content: { type: "string", description: "Full content of SKILL.md for create/edit" },
                oldString: { type: "string", description: "Exact string to replace for patch action" },
                newString: { type: "string", description: "New string to replace oldString with for patch action" },
              },
              required: ["action", "name"],
            },
          },
        },
      ],
      tool_choice: "auto" as const,
    };

    let toolCall: any = null;
    let fullResponse = "";

    for await (const token of this.provider.generate(generateReq)) {
      if (token.toolCall) {
        toolCall = token.toolCall;
      }
      if (token.text) {
        fullResponse += token.text;
        yield token;
      }
    }

    // If the model invoked the manageSkill tool, execute it natively
    if (toolCall && toolCall.function.name === "manageSkill") {
      yield { text: "\n\n🛠️ Preparing skill management operation...\n", isFinal: false };
      
      const perm = await PermissionManager.checkPermission("manageSkill");
      if (perm.status === "denied") {
        yield { text: "\n❌ **Error:** User has denied permission to write to knowledge base.\n", isFinal: true };
        return;
      } else if (perm.status === "requires_prompt") {
        yield { text: `\n🛡️ **Security Alert**: \`manageSkill\` requires approval (${perm.level}).\n*(Simulating user approval...)*\n`, isFinal: false };
        if (perm.level === "ask_once") await PermissionManager.updatePermission("manageSkill", "allow");
      }

      try {
        const args = JSON.parse(toolCall.function.arguments);
        const result = await manageSkill(args as any);
        
        yield { text: `\n✅ **Result:** ${result.message}\n`, isFinal: true };
      } catch (err) {
        yield { text: `\n❌ **Error executing skill manager:** ${err}\n`, isFinal: true };
      }
    } else if (!toolCall) {
      // Just fallback to returning the text
      yield { text: "", isFinal: true };
    }
  }
}
