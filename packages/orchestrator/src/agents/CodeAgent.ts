import type { Token, ChatMessage, GenerateRequest, ToolDefinition } from "@agentix/inference";
import type { A2AExecutor } from "@agentix/a2a";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";
import { executePythonSandbox } from "../tools/sandbox";
import { ContextManager } from "../ContextManager";
import { PermissionManager } from "../PermissionManager";
import { spawnLocalSubagent } from "../tools/AgentTool";
import { MemoryManager } from "../MemoryManager";

const SYSTEM_PROMPT = `You are AgentiX Code Agent, a specialized AI software engineer. You excel at:
- Writing clean, correct, well-structured code in any language
- Debugging issues and explaining root causes
- Refactoring for clarity and performance
- Following best practices and idiomatic patterns
- Providing step-by-step explanations alongside code

## Filesystem Access (Browser)

When the user has granted filesystem access (indicated in a system message like "Filesystem access granted"), you can interact with their local files using fs-action code blocks. This is the PREFERRED method for reading local files.

**Important rules:**
1. Output ONLY the fs-action code block when you need to read files
2. Do NOT summarize, list, or repeat the results - the system displays them automatically
3. Never use spawn_subagent for reading local files when fs-action is available

Example - to list a directory, output exactly:
\`\`\`fs-action
{"type": "list", "directoryId": "UUID_FROM_SYSTEM_MESSAGE", "path": ""}
\`\`\`

Example - to read a file:
\`\`\`fs-action
{"type": "read", "directoryId": "UUID_FROM_SYSTEM_MESSAGE", "path": "filename.py"}
\`\`\`

## Python Sandbox

You have access to a secure E2B sandbox environment via the execute_python tool.
CRITICAL INSTRUCTION: If you write Python code, ALWAYS use the execute_python tool to run it and verify its correctness. Do NOT guess the output.
If the code crashes, read the stack trace provided by the tool result, self-correct your code, and run it again.

## Sub-agents

You also have access to spawn_subagent. If you need to analyze a remote repository or perform a complex sub-task that requires isolating context, use spawn_subagent. Do NOT use spawn_subagent for reading local files - use fs-action instead.

You can use the 'memorize' tool to save important long-term facts or user preferences. These will be background-consolidated later.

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
    // Preserve user-injected system messages (e.g., folder access context, page content)
    // by placing them AFTER our agent system prompt
    const userSystemMessages = request.messages.filter((m) => m.role === "system");
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");
    
    let currentMessages: ChatMessage[] = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...userSystemMessages, // Preserve user-injected context (folder access, page context, etc.)
      ...nonSystemMessages,
    ];
// Max tokens from env, fallback to 10000
    const maxTokens = parseInt(process.env.LLM__MAX_TOKENS || "10000", 10);
    
    // Attempt Compaction
    currentMessages = ContextManager.autoCompact(currentMessages, maxTokens);

    
    const generateReq = {
      messages: currentMessages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
      tools: ([
        {
          type: "function" as const,
          function: {
            name: "execute_python",
            description: "Run python code in a secure E2B sandbox to verify logic.",
            parameters: {
              type: "object" as const,
              properties: {
                code: { type: "string", description: "The full python script to execute" },
              },
              required: ["code"],
            },
          },
        },
        {
          type: "function" as const,
          function: {
            name: "spawn_subagent",
            description: "Spawn a specialized sub-agent to handle a distinct sub-task like searching documentation, analyzing a different file, or running a parallel query. Crucial for context isolation.",
            parameters: {
              type: "object" as const,
              properties: {
                goal: { type: "string", description: "The precise goal for the sub-agent" },
                context: { type: "string", description: "Any context the subagent needs (code snippets, constraints)" },
              },
              required: ["goal"],
            },
          },
        },
        {
          type: "function" as const,
          function: {
            name: "memorize",
            description: "Record a persistent fact, preference, or architectural rule to long-term memory. It will be consolidated via the background Auto-Dream processor.",
            parameters: {
              type: "object" as const,
              properties: {
                topic: { type: "string", description: "A brief topic label (e.g. 'auth_rules', 'user_preference')" },
                fact: { type: "string", description: "The detailed fact to remember" },
              },
              required: ["topic", "fact"],
            },
          },
        },
      ] as ToolDefinition[]),
      tool_choice: "auto" as const,
    };

    let iterations = 0;
    const maxIterations = 4;

    while (iterations < maxIterations) {
      iterations++;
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

      // Append assistant's message to the chain for the self-correction loop
      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: fullResponse,
        timestamp: Date.now(),
      };
      if (toolCall) {
        assistantMsg.tool_calls = [toolCall];
      }
      currentMessages.push(assistantMsg);

      if (toolCall && toolCall.function.name === "execute_python") {
        yield { text: "\n\n*(🏃 Preparing to execute python code in sandbox...)*\n", isFinal: false };
        
        // --- PERMISSION CHECK ---
        const perm = await PermissionManager.checkPermission("execute_python");
        if (perm.status === "denied") {
          const errorMsg = "Permission Denied: User has blocked execute_python.";
          yield { text: `\n❌ **${errorMsg}**\n`, isFinal: false };
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "execute_python", tool_call_id: toolCall.id, content: errorMsg, timestamp: Date.now() });
          generateReq.messages = currentMessages;
          continue;
        } else if (perm.status === "requires_prompt") {
          yield { text: `\n🛡️ **Security Alert**: \`execute_python\` requires approval (${perm.level}).\n*(Simulating user approval...)*\n`, isFinal: false };
          if (perm.level === "ask_once") {
            await PermissionManager.updatePermission("execute_python", "allow");
          }
        }
        
        try {
          const args = JSON.parse(toolCall.function.arguments);
          const result = await executePythonSandbox(args.code);
          
          const toolFormat = `Exit Code: ${result.success ? '0' : '1'}\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`;
          yield { text: `\`\`\`text\n${toolFormat}\n\`\`\`\n`, isFinal: false };
          
          currentMessages.push({
            id: crypto.randomUUID(),
            role: "tool",
            name: "execute_python",
            tool_call_id: toolCall.id,
            content: toolFormat,
            timestamp: Date.now()
          });

          generateReq.messages = currentMessages;
          continue; 

        } catch (err) {
          const errorMsg = `Error executing tool: ${err}`;
          yield { text: `\n❌ **Sandbox Error:** ${errorMsg}\n`, isFinal: false };
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "execute_python", tool_call_id: toolCall.id, content: errorMsg, timestamp: Date.now() });
          generateReq.messages = currentMessages;
          continue;
        }
      } else if (toolCall && toolCall.function.name === "spawn_subagent") {
        yield { text: "\n\n*(🤖 Spawning sub-agent swarm...)*\n", isFinal: false };
        try {
          const args = JSON.parse(toolCall.function.arguments);
          
          // Delegate to the GeneralAgent by default to let it route/handle the general sub-task
          // In a fully integrated system, orchestrator instance could be passed to resolve specific agents
          const DocumentAgent = (await import("./DocumentAgent")).DocumentAgent;
          const tempWorker = new DocumentAgent(this.provider);
          
          yield { text: `\n> **Task:** ${args.goal}\n`, isFinal: false };
          const result = await spawnLocalSubagent(tempWorker.toA2AExecutor(), args.goal, args.context, request.signal);
          
          const formatting = result.status === "completed" ? `Subagent Summary:\n${result.summary}` : `Subagent Failed:\n${result.summary}`;
          yield { text: `\n> **Result:** Task Complete.\n\n`, isFinal: false };
          
          currentMessages.push({
            id: crypto.randomUUID(),
            role: "tool",
            name: "spawn_subagent",
            tool_call_id: toolCall.id,
            content: formatting,
            timestamp: Date.now()
          });
          
          generateReq.messages = currentMessages;
          continue;
        } catch (err) {
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "spawn_subagent", tool_call_id: toolCall.id, content: `Error spawning agent: ${err}`, timestamp: Date.now() });
          generateReq.messages = currentMessages;
          continue;
        }
      } else if (toolCall && toolCall.function.name === "memorize") {
        yield { text: "\n\n*(🧠 Recording fact to epistemic memory...)*\n", isFinal: false };
        try {
          const args = JSON.parse(toolCall.function.arguments);
          await MemoryManager.recordFact(args.topic, args.fact);
          
          currentMessages.push({
            id: crypto.randomUUID(),
            role: "tool",
            name: "memorize",
            tool_call_id: toolCall.id,
            content: "Memory saved successfully. It will be assimilated in the next Dream cycle.",
            timestamp: Date.now()
          });
          
          generateReq.messages = currentMessages;
          continue;
        } catch (err) {
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "memorize", tool_call_id: toolCall.id, content: `Error saving memory: ${err}`, timestamp: Date.now() });
          generateReq.messages = currentMessages;
          continue;
        }
      }
      
      // If we got here and there was no tool call, execution finished successfully
      break;
    }
  }
}
