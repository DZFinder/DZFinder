import type { A2AExecutor } from "@agentix/a2a";
import type { ChatMessage, GenerateRequest, InferenceProvider, Token } from "@agentix/inference";

export interface SubagentResponse {
  summary: string;
  success: boolean;
  status?: "completed" | "failed";
}

/**
 * A lightweight alternative to full A2A networking for local sub-agent swarms.
 * It simulates an A2AClient by directly wrapping another agent's executor, 
 * preserving context isolation (the sub-agent does not see the parent's full history).
 */
export async function spawnLocalSubagent(
  executor: A2AExecutor,
  goal: string,
  context?: string,
  signal?: AbortSignal
): Promise<SubagentResponse> {
  
  const prompt = context ? `Context:\n${context}\n\nTask: ${goal}` : goal;
  
  let summary = "";
  try {
    for await (const token of executor.stream(prompt, signal)) {
      // Reconstruct the sub-agent's output stream into a single summary string
      if (token.text) {
        summary += token.text;
      }
    }
  } catch (error) {
    return { status: "failed", success: false, summary: `Local subagent crashed: ${error}` };
  }

  return {
    status: "completed",
    success: true,
    summary: summary.trim(),
  };
}
