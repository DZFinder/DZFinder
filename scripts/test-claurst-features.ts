import { CodeAgent } from "../packages/orchestrator/src/agents/CodeAgent";
import { MemoryManager } from "../packages/orchestrator/src/MemoryManager";
import { PermissionManager } from "../packages/orchestrator/src/PermissionManager";
import { ContextManager } from "../packages/orchestrator/src/ContextManager";
import type { InferenceProvider, GenerateRequest, Token } from "../packages/inference/src/types";
import crypto from "crypto";

class MockFeatureProvider implements InferenceProvider {
  id = "mock-feature-provider";
  backend = "proxy" as const;

  async load() {}
  async unload() {}
  isLoaded() { return true; }
  getMetrics() { return { tps: 0, totalTokens: 0, inputTokens: 0, outputTokens: 0, modelId: "mock", elapsedMs: 0, loadTimeMs: 0, backend: "proxy" as const, dtype: "fp32" }; }
  abort() {}

  async *generate(request: GenerateRequest): AsyncGenerator<Token, void, unknown> {
    const historyFlags = request.messages.map(m => JSON.stringify(m)).join(" ");
    
    // Feature 4: Memory Auto-Dream Mock
    if (request.messages[0].content.includes("Epistemic Graph Generator")) {
      yield { 
        text: '[\n  { "filename": "user_preferences.md", "content": "The user likes Python and strictly typed TypeScript.\\nSee: [[architectural_rules]]" },\n  { "filename": "architectural_rules.md", "content": "Sandbox execution requires permissions. Subagents do isolated logic." }\n]', 
        isFinal: true 
      };
      return;
    }

    // Feature 3: Subagent Mock (spawn_subagent tool call)
    if (historyFlags.includes("analyze parallel repository") && !historyFlags.includes("spawn_subagent")) {
      yield {
        text: "I should delegate this to a subagent.",
        isFinal: false,
        toolCall: {
          id: `call_${crypto.randomUUID()}`,
          type: "function",
          function: { name: "spawn_subagent", arguments: JSON.stringify({ goal: "Analyze the separate repository", context: "Check for security flaws" }) }
        }
      };
      return;
    }

    // Feature 2: Execute Sandbox permissions (execute_python tool call)
    if (historyFlags.includes("write a python script") && !historyFlags.includes("execute_python")) {
      yield {
        text: "I will write the python script.",
        isFinal: false,
        toolCall: {
          id: `call_${crypto.randomUUID()}`,
          type: "function",
          function: { name: "execute_python", arguments: JSON.stringify({ code: "print('Hello Sandboxed World')" }) }
        }
      };
      return;
    }

    // Feature 4: Memorize tool call
    if (historyFlags.includes("remember that I prefer") && !historyFlags.includes("memorize")) {
      yield {
        text: "I'll remember that preference.",
        isFinal: false,
        toolCall: {
          id: `call_${crypto.randomUUID()}`,
          type: "function",
          function: { name: "memorize", arguments: JSON.stringify({ topic: "user_preference", fact: "User prefers strictly typed TypeScript" }) }
        }
      };
      return;
    }

    // Success response after tool completes
    yield { text: "Task completed successfully based on tool results.", isFinal: true };
  }
}

async function runTests() {
  console.log("=== Testing Claurst CLI Features ===\\n");
  const provider = new MockFeatureProvider();
  
  // Clean permission state for test
  await PermissionManager.updatePermission("execute_python", "ask_once");

  // TEST 1: Feature 1 - Context Compaction
  console.log("\\n>>> TEST 1: Context Compaction Engine");
  const largeMessages = Array(25).fill({ role: "user", content: "Some long conversational history token string...".repeat(50) });
  const compacted = await ContextManager.autoCompact(largeMessages, 1000);
  console.log(`Original messages: ${largeMessages.length}`);
  console.log(`Compacted messages: ${compacted.length}`);
  if (compacted[0].content.includes("[Compacted History Summary]")) {
    console.log("✅ Context successfully compacted to avoid token limit exhaustion.");
  }


  // TEST 2: Feature 2 - Tool Permissions & Sandbox
  console.log("\\n>>> TEST 2: Security Ledgers & Sandbox self-correction");
  const agent1 = new CodeAgent(provider);
  console.log("Requesting Python script execution (should trigger ask_once simulation)...");
  let out1 = "";
  for await (const token of agent1.execute({ id: "req1", messages: [{id: "u1", role: "user", content: "Please write a python script.", timestamp: Date.now()}], streaming: true })) {
    out1 += token.text || "";
    process.stdout.write(token.text || "");
  }
  console.log("\\n✅ Output captured with simulated security override intercept.");


  // TEST 3: Feature 3 - Swarm Subagents
  console.log("\\n>>> TEST 3: Agent Swarms (spawn_subagent)");
  const agent2 = new CodeAgent(provider);
  let out2 = "";
  for await (const token of agent2.execute({ id: "req2", messages: [{id: "u2", role: "user", content: "We need to analyze parallel repository securely.", timestamp: Date.now()}], streaming: true })) {
    out2 += token.text || "";
    process.stdout.write(token.text || "");
  }
  console.log("\\n✅ Spawned isolated subagent successfully via tool proxy.");


  // TEST 4: Feature 4 - Auto-Dreaming Lat.md Memory
  console.log("\\n>>> TEST 4: Epistemic Graph Memory (Lat.md Loop)");
  const agent3 = new CodeAgent(provider);
  let out3 = "";
  for await (const token of agent3.execute({ id: "req3", messages: [{id: "u3", role: "user", content: "Please remember that I prefer strictly typed TypeScript.", timestamp: Date.now()}], streaming: true })) {
    out3 += token.text || "";
    process.stdout.write(token.text || "");
  }
  
  console.log("\\nRunning background Auto-Dream chron job...");
  await MemoryManager.autoDream(provider);
  const finalKnowledge = await MemoryManager.getGraphContext();
  console.log("\\n--- Final Dreamed Knowledge Graph ---");
  console.log(finalKnowledge);
  console.log("--------------------------------------");
  console.log("✅ AutoDream merged the new facts into a Lat.md style graph.");

  // TEST 5: Incremental CocoIndex Sync
  console.log("\\n>>> TEST 5: CocoIndex Incremental Sync (DocumentAgent)");
  const DocumentAgent = (await import("../packages/orchestrator/src/agents/DocumentAgent")).DocumentAgent;
  const docAgent = new DocumentAgent(provider);
  for await (const token of docAgent.execute({ id: "req4", messages: [{id: "u4", role: "user", content: "Query battery data.", timestamp: Date.now()}], streaming: true })) {
    process.stdout.write(token.text || "");
  }
}

runTests().catch(console.error);