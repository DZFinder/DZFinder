import { ProxyProvider } from "../packages/inference/src/providers/ProxyProvider";
import { Orchestrator, SimpleRouter } from "../packages/orchestrator/src";
import { ProjectionAgent } from "../packages/orchestrator/src/agents/ProjectionAgent";

// Pull proxy config securely if available, otherwise fallback to defaults based on previous setup
import * as path from 'path';
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // Bypass proxy TLS interception blocks

async function main() {
  console.log("Initializing ProxyProvider for LLM...");
  // Connect to the Volvo Proxy
  const endpoint = process.env.PROXY_URL || "http://coreml-llm-proxy.k8-prod2.ess.volvo.net/v1";
  const apiKey = process.env.PROXY_API_KEY || "sk-dummy";
  
  const provider = new ProxyProvider({
    id: "test", 
    endpointUrl: endpoint, 
    apiKey: apiKey, 
    modelName: "claude-opus-4-5"
  });
  await provider.load();

  console.log("Configuring Orchestrator with ProjectionAgent...");
  const orchestrator = new Orchestrator(provider);

  // The 'project' keyword triggers SimpleRouter to route to our ProjectionAgent
  const testQuery = "Can you project a standard 1C charging request at 25C against the TVS guidelines? Evaluate for safety margins.";
  console.log(`\nUser Query: "${testQuery}"\n`);
  console.log("Waiting for LLM stream...");

  try {
    const stream = await orchestrator.orchestrate({
      messages: [
        { id: "msg1", role: "user", content: testQuery, timestamp: Date.now() }
      ],
      config: {
        max_new_tokens: 4096,
        temperature: 0.7,
      }
    });

    for await (const token of stream) {
      if (token.text) {
        process.stdout.write(token.text);
      }
    }
    
    console.log("\n\n✅ Test Execution Completed.");
  } catch (error) {
    console.error("\n❌ Error during execution:\n", error);
  }
}

main().catch(console.error);