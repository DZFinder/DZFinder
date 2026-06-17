import type { InferenceProvider, ChatMessage, Token } from "@agentix/inference";

/**
 * Helper utilities for LLM interactions in the data science pipeline.
 */

/**
 * Create a properly formatted ChatMessage.
 */
export function createMessage(
  role: "system" | "user" | "assistant",
  content: string
): ChatMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    timestamp: Date.now(),
  };
}

/**
 * Generate text from the provider and collect the full response.
 */
export async function generateText(
  provider: InferenceProvider,
  opts: {
    systemPrompt?: string;
    userPrompt: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  const messages: ChatMessage[] = [];
  
  if (opts.systemPrompt) {
    messages.push(createMessage("system", opts.systemPrompt));
  }
  messages.push(createMessage("user", opts.userPrompt));
  
  let response = "";
  
  for await (const token of provider.generate({
    messages,
    config: {
      temperature: opts.temperature ?? 0.3,
      max_new_tokens: opts.maxTokens ?? 4000,
      do_sample: (opts.temperature ?? 0.3) > 0,
      top_p: 1.0,
      top_k: 50,
      repetition_penalty: 1.1,
    },
  })) {
    if (token.text) {
      response += token.text;
    }
  }
  
  return response;
}

/**
 * Extract Python code from a text response.
 */
export function extractPythonCode(text: string): string | null {
  // Try markdown code block with python specifier
  const pythonMatch = text.match(/```python\n([\s\S]*?)\n```/);
  if (pythonMatch && pythonMatch[1]) {
    return pythonMatch[1].trim();
  }
  
  // Try generic code block
  const genericMatch = text.match(/```\n([\s\S]*?)\n```/);
  if (genericMatch && genericMatch[1]) {
    return genericMatch[1].trim();
  }
  
  // If text looks like Python code, return it directly
  if (text.includes("import ") || text.includes("print(") || text.includes("def ")) {
    return text.trim();
  }
  
  return null;
}

/**
 * Extract JSON from a text response.
 */
export function extractJson<T = unknown>(text: string): T | null {
  // Try to find JSON array
  const arrayMatch = text.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]) as T;
    } catch {
      // Continue to try object
    }
  }
  
  // Try to find JSON object
  const objectMatch = text.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[0]) as T;
    } catch {
      return null;
    }
  }
  
  return null;
}