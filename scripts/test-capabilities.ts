import { Orchestrator } from "../packages/orchestrator/src/Orchestrator";
import { CodeAgent } from "../packages/orchestrator/src/agents/CodeAgent";
import { DocumentAgent } from "../packages/orchestrator/src/agents/DocumentAgent";
import type { InferenceProvider, GenerateRequest, Token } from "../packages/inference/src/types";

// A mock inference provider that simulates how an LLM would call our new tools
class MockProvider implements InferenceProvider {
  id = "mock-provider";
  backend = "proxy" as const;

  async load() {}
  async unload() {}
  isLoaded() { return true; }
  getMetrics() { return { tps: 0, totalTokens: 0, inputTokens: 0, outputTokens: 0, modelId: "mock", elapsedMs: 0, loadTimeMs: 0, backend: "proxy" as const, dtype: "fp32" }; }
  abort() {}

  async *generate(request: GenerateRequest): AsyncGenerator<Token, void, unknown> {
    const isRouter = request.messages[0]?.content.includes("You are an intent classifier");

    const lastMsg = request.messages[request.messages.length - 1];
    const userPrompt = lastMsg.content;
    const historyFlags = request.messages.map(m => m.content).join(" ");

    // Handle Router LLM classification
    if (isRouter) {
      if (userPrompt.includes("battery test conditions")) {
        yield { text: JSON.stringify({ tasks: [{ intent: "DOCUMENT_ANALYSIS", confidence: 0.99, delegateTo: "document-agent", goal: "RAG lookup" }] }), isFinal: true };
        return;
      }
      if (userPrompt.includes("fibonacci")) {
        yield { text: JSON.stringify({ tasks: [{ intent: "CODE_GENERATION", confidence: 0.99, delegateTo: "code-agent", goal: "Python sandbox test" }] }), isFinal: true };
        return;
      }
      yield { text: JSON.stringify({ tasks: [{ intent: "GENERAL_CHAT", delegateTo: "general-agent" }] }), isFinal: true };
      return;
    }

    // Test 1: RAG Tool invocation (DocumentAgent)
    if (userPrompt.includes("battery test conditions") && !historyFlags.includes("Retrieved")) {
      yield {
        text: "Let me search the manual for you.\n",
        isFinal: false,
        toolCall: {
          id: "call_abc123",
          type: "function",
          function: { name: "search_knowledge_base", arguments: JSON.stringify({ query: "battery test conditions", folder: "User_manuels" }) }
        }
      };
      yield { text: "", isFinal: true };
      return;
    }
    if (historyFlags.includes("Retrieved") && userPrompt.includes("battery test conditions")) {
      yield { text: "Based on the retrieved knowledge base data, the battery test conditions require 25C and a rest period of 30 minutes.\n", isFinal: false };
      yield { text: "", isFinal: true };
      return;
    }

    // Test 2: Python Code Execution (CodeAgent)
    if (userPrompt.includes("calculate fibonacci") && !historyFlags.includes("Exit Code")) {
      yield {
        text: "I will write a python script to calculate the 10th fibonacci number.\n",
        isFinal: false,
        toolCall: {
          id: "call_def456",
          type: "function",
          function: { name: "execute_python", arguments: JSON.stringify({ code: "def fib(n):\n    if n<=1: return n\n    return fib(n-1)+fib(n-2)\nprint(fib(10))" }) }
        }
      };
      yield { text: "", isFinal: true };
      return;
    }
    if (historyFlags.includes("Exit Code") && userPrompt.includes("calculate fibonacci")) {
      yield { text: "The sandbox execution was successful! The 10th fibonacci number is 55.\n", isFinal: false };
      yield { text: "", isFinal: true };
      return;
    }

    yield { text: "Simulated response without tools.", isFinal: true };
  }
}

async function runTests() {
  console.log("🚀 Starting Capabilities Test...\n");
  const provider = new MockProvider();
  const orchestrator = new Orchestrator(provider);

  console.log("=========================================");
  console.log("🧪 TEST 1: RAG Local Knowledge Base (Document Agent)");
  console.log("=========================================\n");

  const ragRequest: GenerateRequest = {
    messages: [{ id: "1", role: "user", content: "Can you search the knowledge base for battery test conditions?", timestamp: Date.now() }],
    config: { max_new_tokens: 100, temperature: 0.1, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: false },
  };

  for await (const token of orchestrator.orchestrate(ragRequest)) {
    if (token.text) process.stdout.write(token.text);
  }
  console.log("\n\n✅ RAG Test Complete.\n");

  console.log("=========================================");
  console.log("🧪 TEST 2: Sandboxed Python Execution (Code Agent)");
  console.log("=========================================\n");

  const sandboxRequest: GenerateRequest = {
    messages: [{ id: "2", role: "user", content: "Please calculate fibonacci(10) using python and execute the script in the sandbox.", timestamp: Date.now() }],
    config: { max_new_tokens: 100, temperature: 0.1, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: false },
  };

  for await (const token of orchestrator.orchestrate(sandboxRequest)) {
    if (token.text) process.stdout.write(token.text);
  }
  console.log("\n✅ Sandbox Test Complete.\n");
}

runTests().catch(console.error);
