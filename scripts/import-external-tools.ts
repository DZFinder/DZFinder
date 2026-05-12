import * as fs from 'fs';
import * as path from 'path';

const SOURCE_DIR = path.resolve('D:\\Codes\\Core-ML\\Structured\\ruflo\\v3\\mcp\\tools');
const OUTPUT_DIR = path.resolve('packages\\orchestrator\\src\\tools\\imported');

const BANNED = [
    [/ruflo/gi, 'AgentiX'],
    [/claude-flow/gi, 'agentix-flow'],
    [/claude/gi, 'AI'],
    [/anthropic/gi, 'System Provider'],
] as const;

function sanitize(text: string): string {
    let out = text;
    for (const [pat, rep] of BANNED) out = out.replace(pat, rep as string);
    return out;
}

/** Extract the text of a balanced `{...}` block starting at `startIndex` in `src` */
function extractBlock(src: string, startIndex: number): string {
    let depth = 0;
    let i = startIndex;
    while (i < src.length) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') {
            depth--;
            if (depth === 0) return src.slice(startIndex, i + 1);
        }
        i++;
    }
    return src.slice(startIndex);
}

interface ToolMeta {
    constName: string;     // e.g. loadConfigTool
    name: string;          // e.g. 'config/load'
    description: string;
    inputSchema: string;   // raw JSON text of inputSchema value
    category: string;
    tags: string[];
    version: string;
}

function extractStringLiteral(src: string): string {
    const m = src.match(/^['"`]([\s\S]*?)['"`]$/s);
    return m ? m[1] : src.replace(/^['"`]|['"`]$/g, '');
}

function parseFieldValue(src: string, field: string): string | null {
    const re = new RegExp(`${field}\\s*:\\s*`);
    const idx = src.search(re);
    if (idx === -1) return null;
    const after = src.slice(src.indexOf(':', idx) + 1).trimStart();
    if (after.startsWith('{')) return extractBlock(after, 0);
    if (after.startsWith('[')) {
        let depth = 0, i = 0;
        while (i < after.length) {
            if (after[i] === '[') depth++;
            else if (after[i] === ']') { depth--; if (depth === 0) return after.slice(0, i + 1); }
            i++;
        }
    }
    const m = after.match(/^(['"`])([\s\S]*?)\1/s);
    if (m) return m[0];
    const singleLine = after.split(/,?\s*\n/)[0].trim().replace(/,$/, '');
    return singleLine || null;
}

function parseTagsArray(raw: string): string[] {
    const m = raw.match(/\[([\s\S]*?)\]/);
    if (!m) return [];
    return m[1].split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
}

function extractTools(src: string): ToolMeta[] {
    const tools: ToolMeta[] = [];
    const toolRe = /export const (\w+)\s*:\s*MCPTool(?:<[^>]+>)?\s*=\s*\{/g;
    let m: RegExpExecArray | null;
    while ((m = toolRe.exec(src)) !== null) {
        const constName = m[1];
        // skip the array aggregator (e.g. configTools: MCPTool[])
        if (constName.endsWith('Tools') && !constName.endsWith('Tool')) continue;
        const blockStart = m.index + m[0].length - 1; // position of opening {
        const block = extractBlock(src, blockStart);

        const nameRaw = parseFieldValue(block, 'name');
        const descRaw = parseFieldValue(block, 'description');
        const schemaRaw = parseFieldValue(block, 'inputSchema');
        const catRaw = parseFieldValue(block, 'category');
        const tagsRaw = parseFieldValue(block, 'tags');
        const versionRaw = parseFieldValue(block, 'version');

        tools.push({
            constName,
            name: nameRaw ? extractStringLiteral(nameRaw) : constName,
            description: descRaw ? sanitize(extractStringLiteral(descRaw)) : '',
            inputSchema: schemaRaw ?? '{ type: "object", properties: {} }',
            category: catRaw ? extractStringLiteral(catRaw) : 'general',
            tags: tagsRaw ? parseTagsArray(tagsRaw) : [],
            version: versionRaw ? extractStringLiteral(versionRaw) : '1.0.0',
        });
    }
    return tools;
}

function renderToolFile(tools: ToolMeta[], exportArrayName: string): string {
    const parts: string[] = [
        `import type { AgentiXTool } from './types.ts';\n`,
    ];

    for (const tool of tools) {
        // Sanitize the inputSchema block (strip any references to removed types)
        const schema = sanitize(tool.inputSchema);
        parts.push(`
export const ${tool.constName}: AgentiXTool = {
  name: ${JSON.stringify(tool.name)},
  description: ${JSON.stringify(tool.description)},
  inputSchema: ${schema},
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool '${tool.name}' handler not yet implemented.");
  },
  category: ${JSON.stringify(tool.category)},
  tags: ${JSON.stringify(tool.tags)},
  version: ${JSON.stringify(tool.version)},
};`);
    }

    const toolNames = tools.map(t => t.constName).join(',\n  ');
    parts.push(`\nexport const ${exportArrayName}: AgentiXTool[] = [\n  ${toolNames},\n];\n`);
    parts.push(`\nexport default ${exportArrayName};\n`);

    return parts.join('\n');
}

function main() {
    // Wipe and recreate output dir for a clean slate
    if (fs.existsSync(OUTPUT_DIR)) {
        fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    // Write types stub
    fs.writeFileSync(path.join(OUTPUT_DIR, 'types.ts'), `
export interface AgentiXTool<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (input: TInput, context?: unknown) => Promise<TOutput>;
  category?: string;
  tags?: string[];
  version?: string;
  deprecated?: boolean;
  cacheable?: boolean;
  cacheTTL?: number;
  timeout?: number;
}
`, 'utf8');

    const sourceFiles = fs.readdirSync(SOURCE_DIR)
        .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'));

    let totalTools = 0;
    const indexExports: string[] = [];

    for (const file of sourceFiles) {
        const src = fs.readFileSync(path.join(SOURCE_DIR, file), 'utf8');
        const tools = extractTools(src);
        if (tools.length === 0) continue;

        const baseName = file.replace('.ts', '');
        const exportArrayName = baseName.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); // camelCase
        const outFileName = sanitize(baseName) + '.ts';

        const rendered = renderToolFile(tools, exportArrayName);
        fs.writeFileSync(path.join(OUTPUT_DIR, outFileName), rendered, 'utf8');
        indexExports.push(`export * from './${sanitize(baseName)}.ts';`);
        totalTools += tools.length;

        console.log(`  ${outFileName}: ${tools.length} tools`);
    }

    // Write barrel index
    fs.writeFileSync(path.join(OUTPUT_DIR, 'index.ts'), indexExports.join('\n') + '\n', 'utf8');

    console.log(`\nDone. Generated ${totalTools} tools from ${indexExports.length} files.`);
}

main();
