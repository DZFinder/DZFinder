/**
 * agentHarness.ts — Uses the OpenAI-compatible /chat/completions endpoint so it
 * works with the internal corporate LLM proxy (uvicorn, FastAPI) that does NOT
 * expose the Anthropic /messages route.
 */
import fs from 'fs/promises';
import path from 'path';

// --- Config from env (read lazily so env is fully loaded before first call) ---
function getProxyConfig() {
  return {
    base:  (process.env.LLM__API_BASE || '').replace(/\/$/, ''),
    key:   process.env.LLM__API_KEY  || '',
    model: process.env.LLM__MODEL    || 'claude-opus-4-5',
  };
}

// --- OpenAI-compatible types ---
interface OAIContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
}

interface OAIToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

interface OAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | OAIContentPart[];
  tool_calls?: OAIToolCall[];
  tool_call_id?: string;
}

interface OAIResponse {
  choices: Array<{
    finish_reason: 'stop' | 'tool_calls' | 'length' | string;
    message: {
      role: string;
      content: string | null;
      tool_calls?: OAIToolCall[];
    };
  }>;
  usage?: { prompt_tokens: number; completion_tokens: number };
}

// --- Tool definitions (OpenAI function-calling format) ---
const TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'read_file',
      description: 'Read the contents of a file',
      parameters: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Absolute path to the file to read' },
        },
        required: ['filePath'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'write_file',
      description: 'Write content to a file (creates if not exists, overwrites if exists)',
      parameters: {
        type: 'object',
        properties: {
          filePath: { type: 'string', description: 'Absolute path to the file to write' },
          content:  { type: 'string', description: 'The text content to write to the file' },
        },
        required: ['filePath', 'content'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'list_directory',
      description: 'List contents of a directory',
      parameters: {
        type: 'object',
        properties: {
          dirPath: { type: 'string', description: 'Absolute path to the directory' },
        },
        required: ['dirPath'],
      },
    },
  },
];

// --- Proxy call helper (with retry on transient network errors) ---
const RETRYABLE = new Set(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'UND_ERR_SOCKET']);
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 3000;

async function callProxy(systemPrompt: string, messages: OAIMessage[]): Promise<OAIResponse> {
  const { base, key, model } = getProxyConfig();
  if (!base) throw new Error('LLM__API_BASE env var is not set');
  const url = `${base}/v1/chat/completions`;
  const body = {
    model,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    tools: TOOLS,
    tool_choice: 'auto',
    max_tokens: 4096,
  };
  const bodyStr = JSON.stringify(body);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (key) headers['Authorization'] = `Bearer ${key}`;

  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', headers, body: bodyStr });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Proxy ${res.status}: ${text.slice(0, 200)}`);
      }
      return res.json() as Promise<OAIResponse>;
    } catch (err: any) {
      lastErr = err;
      const code: string = err?.cause?.code ?? err?.code ?? '';
      const isRetryable = RETRYABLE.has(code) || (err?.message ?? '').includes('fetch failed');
      if (!isRetryable || attempt === MAX_RETRIES) throw err;
      console.warn(`[AgentHarness] Transient error (${code}), retry ${attempt}/${MAX_RETRIES - 1} in ${RETRY_DELAY_MS}ms...`);
      await new Promise(r => setTimeout(r, RETRY_DELAY_MS * attempt));
    }
  }
  throw lastErr;
}

// --- Main harness ---
export class AgentHarness {
  static async processFileWithWikiPattern(
    targetDir:    string,
    filePath:     string,
    systemPrompt: string,
    pdfChunk?: { pages: string[]; pageDesc: string },  // pages = JPEG base64, one per page
    onProgress?: (loopCount: number, maxLoops: number) => void,
  ): Promise<{ input_tokens: number; output_tokens: number }> {

    const wikiDir = path.join(targetDir, 'wiki');
    await fs.mkdir(wikiDir, { recursive: true });

    const userText = `Please process the following raw source file: ${filePath}.
You must save all generated markdown files ONLY in this specific directory: ${wikiDir}
Read the current wiki state (like index.md in that folder) if it exists, and generate or update the markdown pages.
CRITICAL: Do NOT simply summarize. Perform an exhaustive extraction of all details, parameters, tables, and steps. Break them out into detailed, comprehensive markdown pages.
WIKILINKS (MANDATORY): You MUST create a Knowledge Graph by wrapping every mention of a component, protocol, related concept, or machine part in double brackets (e.g., [[Component Name]]). Every generated .md file MUST have a '## Related Pages' section at the bottom containing links to related [[Concepts]].
EXPLICIT RELATIONS (MANDATORY): You MUST represent complex sequences, dependencies, and mappings explicitly using "Triple Notation". Format: [Entity 1] --relationship--> [Entity 2]. Example: [Temperature Alarm] --triggers--> [Emergency Stop Subroutine] --mapped_to--> [SMB Channel Connector] --contains--> [Pin 2 (CLK)].
VISUALS & DATA: When encountering plots, graphs, charts, or images, describe their contents faithfully in the markdown. Include axes labels, data trends, key points, and visual structure so a text-based retrieval agent can fully understand what the plot contains later. Do NOT mathematically analyze or interpolate the plots yourself; merely transcribe the factual points and labels so the Retrieval Agent can interpret them when queried.
Ensure you add correct traceability links back to this source file.${pdfChunk ? `\n\nNote: You are currently receiving a chunk of the PDF covering ${pdfChunk.pageDesc}. DO NOT use the read_file tool on the original PDF file; instead, review the attached document and extract all the knowledge completely.` : ''}`;

    const contentParts: OAIContentPart[] = [];
    // Add each rendered page as image/jpeg — works with LiteLLM proxies (unlike application/pdf)
    if (pdfChunk?.pages?.length) {
      for (const pageJpeg of pdfChunk.pages) {
        contentParts.push({
          type: 'image_url',
          image_url: { url: `data:image/jpeg;base64,${pageJpeg}` },
        });
      }
    }
    contentParts.push({ type: 'text', text: userText });

    const messages: OAIMessage[] = [{ role: 'user', content: contentParts }];

    let loopCount = 0;
    const MAX_LOOPS = 15;
    let totalInputTokens  = 0;
    let totalOutputTokens = 0;

    while (loopCount < MAX_LOOPS) {
      if (onProgress) onProgress(loopCount, MAX_LOOPS);
      console.log(`[AgentHarness] Starting loop ${loopCount + 1}/${MAX_LOOPS} for ${path.basename(filePath)}`);

      let response: OAIResponse;
      try {
        response = await callProxy(systemPrompt, messages);
      } catch (err: any) {
        console.error(`[AgentHarness] Proxy error:`, err);
        throw err;
      }

      const choice = response.choices[0];
      if (!choice) throw new Error('Proxy returned empty choices');

      totalInputTokens  += response.usage?.prompt_tokens     ?? 0;
      totalOutputTokens += response.usage?.completion_tokens ?? 0;

      console.log(`[AgentHarness] finish_reason: ${choice.finish_reason}`);

      const assistantMsg: OAIMessage = {
        role: 'assistant',
        content: choice.message.content ?? '',
        ...(choice.message.tool_calls?.length ? { tool_calls: choice.message.tool_calls } : {}),
      };
      messages.push(assistantMsg);

      if (choice.finish_reason === 'tool_calls' && choice.message.tool_calls?.length) {
        for (const tc of choice.message.tool_calls) {
          console.log(`[AgentHarness] Tool: ${tc.function.name}`, tc.function.arguments.slice(0, 120));
          let input: any = {};
          try { input = JSON.parse(tc.function.arguments); } catch {}
          const result = await AgentHarness.executeTool(tc.function.name, input);
          console.log(`[AgentHarness] Result length: ${result.length}`);
          messages.push({ role: 'tool', tool_call_id: tc.id, content: result });
        }
        loopCount++;
      } else {
        console.log(`[AgentHarness] Done. content: ${String(choice.message.content ?? '').length} chars`);
        break;
      }
    }

    return { input_tokens: totalInputTokens, output_tokens: totalOutputTokens };
  }

  private static async executeTool(toolName: string, input: any): Promise<string> {
    try {
      if (toolName === 'read_file')      return await fs.readFile(input.filePath, 'utf-8');
      if (toolName === 'write_file')     { await fs.writeFile(input.filePath, input.content, 'utf-8'); return 'Written.'; }
      if (toolName === 'list_directory') return (await fs.readdir(input.dirPath)).join('\n');
      return `Unknown tool: ${toolName}`;
    } catch (e: any) {
      return `Error in ${toolName}: ${e.message}`;
    }
  }
}