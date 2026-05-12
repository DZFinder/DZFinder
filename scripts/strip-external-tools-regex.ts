import * as fs from 'fs';
import * as path from 'path';

const OUTPUT_DIR = path.resolve('packages\\orchestrator\\src\\tools\\imported');

function main() {
    const files = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.ts'));

    let strippedCount = 0;

    for (const file of files) {
        const filePath = path.join(OUTPUT_DIR, file);
        let content = fs.readFileSync(filePath, 'utf8');

        // Regex to strip out any function implementations of "handler" and replace them with a throw Error
        // This targets: handler: async (...) => { ... }, or handler: (input) => { ... }
        // We match until the next exported tool or known property that belongs in an AgentiXTool.
        content = content.replace(/handler\s*:\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{[\s\S]*?\}(?=\s*,?\s*(?:category|tags|version|deprecated)\s*:)/g, 'handler: async () => { throw new Error("Not implemented"); }');
        
        // Sometimes the tool does not have category/tags after, and ends with `};` for the tool object limit.
        content = content.replace(/handler\s*:\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{[\s\S]*?\}\s*(?=\}\s*;)/g, 'handler: async () => { throw new Error("Not implemented"); }\n  ');

        // Let's strip out all imports from agentix-flow or utils that breaks.
        content = content.replace(/import\s*\{[\s\S]*?\}\s*from\s*['"](.*(agentix-flow|stub|secure-logger|federation).*?)['"];?\n?/g, '');
        content = content.replace(/import\s+.*?from\s*['"](.*(agentix-flow|stub|secure-logger|federation).*?)['"];?\n?/g, '');
        content = content.replace(/import\s*['"](.*(agentix-flow|stub|secure-logger|federation).*?)['"];?\n?/g, '');
        
        // Remove standalone tools imports from old logic which could fail
        content = content.replace(/import \{.*?\}\s*from ['"]\.\.\/types\.ts['"];/g, "import { AgentiXTool, ToolContext } from './types.ts';");
        
        // Also strip functions that are just throwing type errors to the compiler because they depend on removed code:
        content = content.replace(/function\s+\w+\([^)]*\)(?:\s*:\s*[^{]+)?\s*\{[\s\S]*?\n\}/g, '');
        // Just empty out everything that isn't `export const` or schemas!
        // Actually, just doing the handler regex is pretty strong.

        fs.writeFileSync(filePath, content, 'utf8');
        strippedCount++;
    }

    console.log(`Successfully stripped logic for tool files using regex replacements.`);
}

main();
