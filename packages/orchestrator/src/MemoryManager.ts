import fs from 'fs/promises';
import path from 'path';
import type { InferenceProvider } from '@agentix/inference';

export class MemoryManager {
  private static memDir = path.join(process.cwd(), '.agentix_memory');
  private static rawDir = path.join(MemoryManager.memDir, 'raw');
  private static graphDir = path.join(MemoryManager.memDir, 'graph');

  static async init() {
    try {
      await fs.mkdir(this.rawDir, { recursive: true });
      await fs.mkdir(this.graphDir, { recursive: true });
    } catch (error) {
      console.error('Failed to initialize memory directories:', error);
    }
  }

  /**
   * Agents use this to rapidly dump facts without context sorting
   */
  static async recordFact(topic: string, fact: string) {
    await this.init();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = path.join(this.rawDir, `${topic}_${timestamp}.md`);
    await fs.writeFile(filename, fact, 'utf-8');
  }

  /**
   * Scans the graph directory to read current nodes.
   */
  static async getGraphContext(): Promise<string> {
    await this.init();
    let graphContext = '';
    try {
      const files = await fs.readdir(this.graphDir);
      for (const file of files) {
        if (file.endsWith('.md')) {
          const content = await fs.readFile(path.join(this.graphDir, file), 'utf-8');
          graphContext += `\n--- Node: ${file.replace('.md', '')} ---\n${content}\n`;
        }
      }
    } catch (e) {
      // Directoty empty or error
    }
    return graphContext;
  }

  /**
   * The "Auto-Dream" Loop - Lat.md Approach.
   * Converts raw facts into a distributed graph of markdown files connected by [[wiki-links]].
   */
  static async autoDream(provider: InferenceProvider) {
    await this.init();
    const files = await fs.readdir(this.rawDir);
    if (files.length === 0) return;

    let rawKnowledge = '';
    for (const file of files) {
      const p = path.join(this.rawDir, file);
      const content = await fs.readFile(p, 'utf-8');
      rawKnowledge += `\n--- Raw Fact: ${file} ---\n${content}\n`;
    }

    const currentGraph = await this.getGraphContext();

    // Guided prompt for Lat-style formatting:
    const prompt = `
You are the Epistemic Graph Generator (inspired by lat.md).
Your goal is to consume new facts and output their mapping into distinct markdown nodes.
Connect related concepts by using [[NodeName]] syntax in the text.
Return the result strictly as a valid JSON array of node updates/creations:

[
  { "filename": "user_preferences.md", "content": "The user prefers strictly typed TypeScript.\\nSee also: [[security_rules]]" },
  { "filename": "security_rules.md", "content": "Sandbox execution requires ask_once permissions." }
]

EXISTING GRAPH NODES:
${currentGraph ? currentGraph : '(None yet)'}

NEW RAW FACTS TO ASSIMILATE:
${rawKnowledge}
`;

    let synthesized = '';
    const req = {
      model: "claude-opus-4-5",
      messages: [{ role: "user" as const, content: prompt, id: "1", timestamp: Date.now() }],
      config: { 
        temperature: 0, 
        max_new_tokens: 4096,
        top_p: 1.0,
        top_k: 50,
        repetition_penalty: 1.1,
        do_sample: false
      }
    };

    for await (const token of provider.generate(req as any)) {
      if (token.text) synthesized += token.text;
    }

    // Try to parse the LLM's JSON graph response
    try {
      // Find JSON array in the text
      const match = synthesized.match(/\[\s*\{.*\}\s*\]/s);
      if (match) {
        const nodes = JSON.parse(match[0]);
        for (const node of nodes) {
          if (node.filename && node.content) {
            await fs.writeFile(path.join(this.graphDir, node.filename), node.content, 'utf-8');
          }
        }
      }
    } catch (e) {
      console.warn("AutoDream failed to parse the graph JSON output.", e);
    }

    // Clean up processed raw facts
    for (const file of files) {
      await fs.unlink(path.join(this.rawDir, file));
    }
  }
}