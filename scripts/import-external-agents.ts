import * as fs from 'fs';
import * as path from 'path';

// Regex to capture markdown frontmatter
const FRONTMATTER_REGEX = /^---\s*[\r\n]+([\s\S]*?)[\r\n]+---\s*[\r\n]+([\s\S]*)$/;

const SOURCE_DIR = path.resolve('D:\\Codes\\Core-ML\\Structured\\ruflo\\.agents\\skills');
const OUTPUT_DIR = path.resolve('packages\\orchestrator\\src\\agents\\imported');

function sanitize(text: string): string {
    if (!text) return text;
    return text
        .replace(/ruflo/gi, 'AgentiX')
        .replace(/claude/gi, 'AI')
        .replace(/anthropic/gi, 'System Provider');
}

function parseYamlLike(yamlString: string): Record<string, any> {
    const result: Record<string, any> = {};
    const lines = yamlString.split('\n');
    let currentKey = '';
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].replace(/\r/g, '');
        if (line.trim() === '') continue;
        
        if (line.startsWith('  - ')) {
            if (Array.isArray(result[currentKey])) {
                result[currentKey].push(line.replace('  - ', '').trim());
            } else {
                result[currentKey] = [line.replace('  - ', '').trim()];
            }
        } else if (line.includes(':')) {
            const index = line.indexOf(':');
            currentKey = line.substring(0, index).trim();
            const val = line.substring(index + 1).trim();
            
            if (val === '|' || val === '>-') {
                 let multiline = '';
                 i++;
                 while(i < lines.length && (lines[i].startsWith('  ') || lines[i].trim() === '')) {
                     multiline += lines[i] + '\n';
                     i++;
                 }
                 i--; 
                 result[currentKey] = multiline.trim();
            } else if (val) {
                 result[currentKey] = val.replace(/^["'](.*)["']$/, '$1'); 
            } else {
                 result[currentKey] = [];
            }
        }
    }
    return result;
}

function toCamelCase(str: string): string {
    return str.split(/[^a-zA-Z0-9]+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

function main() {
    if (!fs.existsSync(OUTPUT_DIR)) {
        fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    if (!fs.existsSync(SOURCE_DIR)) {
        console.error(`Source directory not found: ${SOURCE_DIR}`);
        process.exit(1);
    }

    const skillsDirs = fs.readdirSync(SOURCE_DIR, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory());

    let count = 0;
    let generatedExports = new Set<string>();
    
    for (const dir of skillsDirs) {
        const skillPath = path.join(SOURCE_DIR, dir.name, 'SKILL.md');
        if (!fs.existsSync(skillPath)) continue;

        const content = fs.readFileSync(skillPath, 'utf8');
        const match = content.match(FRONTMATTER_REGEX);
        
        let frontmatter: Record<string, any> = {};
        let body = content;
        
        if (match) {
            const frontmatterStr = match[1];
            body = match[2];
            try {
                frontmatter = parseYamlLike(frontmatterStr);
            } catch (e) {
                console.error(`Failed to parse frontmatter for ${dir.name}`);
            }
        }

        const rawName = frontmatter['name'] || dir.name;
        // Strip out 'agent-' prefix if it exists
        const cleanName = rawName.replace(/^agent-/, '');
        const className = toCamelCase(cleanName) + 'Agent';
        const rawDescription = frontmatter['description'] || `Imported agent skill: ${rawName}`;
        const description = sanitize(rawDescription);
        
        let capabilities = Array.isArray(frontmatter['capabilities']) ? frontmatter['capabilities'] : [];
        capabilities = capabilities.map((c: string) => sanitize(c));

        // Escape backticks and dollars for JS template literal, and sanitize
        const snippetBody = sanitize(body.substring(0, 1000)).replace(/`/g, '\\`').replace(/\$/g, '\\$');
        const descString = description.replace(/`/g, '\\`').replace(/\$/g, '\\$');
        
        // Generate valid Intent enum based on name
        const intentConst = cleanName.toUpperCase().replace(/[^A-Z_]/g, '_');

        const tsCode = `import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = \`You are the ${cleanName} agent.
${descString}

Original Instructions:
${snippetBody}...
\`;

export class ${className} extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "${cleanName.toLowerCase()}",
    name: "${cleanName}",
    description: "${description.replace(/"/g, '\\"')}",
    intents: ["${intentConst}" as unknown as AgentIntent],
    skills: [
      {
        id: "${cleanName.toLowerCase()}-skill",
        name: "Run ${cleanName}",
        description: "${description.replace(/"/g, '\\"')}",
        tags: ${JSON.stringify(capabilities.length ? capabilities : ["imported-skill"])},
        examples: [],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: request.config,
      signal: request.signal,
    });
  }
}
`;
        
        const outFilePath = path.join(OUTPUT_DIR, `${className}.ts`);
        fs.writeFileSync(outFilePath, tsCode, 'utf8');
        generatedExports.add(`export { ${className} } from './${className}';`);
        count++;
    }
    
    // Add index.ts to export all
    fs.writeFileSync(path.join(OUTPUT_DIR, 'index.ts'), Array.from(generatedExports).join('\n'), 'utf8');

    console.log(`Successfully converted ${count} external agents to native TypeScript classes in ${OUTPUT_DIR}`);
}

main();