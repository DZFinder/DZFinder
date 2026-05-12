import * as fs from "fs/promises";
import * as path from "path";

/**
 * Super lightweight local RAG / File reader tool for the knowledge base.
 */
export async function searchKnowledgeBase(query: string, folder: string = "User_manuels"): Promise<string> {
  // Hardcoded to point to the local absolute or relative knowledge base in the workspace structure
  const baseDir = path.resolve(process.cwd(), "../../data/Knowledge_base", folder);
  
  try {
    let result = `### KB Search Results for: "${query}" in ${folder}\n\n`;
    
    // Check if baseDir exists
    try {
      await fs.access(baseDir);
    } catch {
      // Fallback relative path execution depending on where npm run starts
      return `KB Directory not found. Searched in: ${baseDir}`;
    }

    const files = await walkDir(baseDir);
    const textFiles = files.filter(f => f.endsWith('.md') || f.endsWith('.txt') || f.endsWith('.csv'));
    
    let matchedFiles = 0;
    
    for (const file of textFiles) {
      const content = await fs.readFile(file, "utf-8");
      
      // Basic text search heuristic (case insensitive)
      // If we find mentions of the query, we extract snippets
      const lowerContent = content.toLowerCase();
      const lowerQuery = query.toLowerCase();
      
      if (lowerContent.includes(lowerQuery)) {
        matchedFiles++;
        result += `**File**: ${path.relative(baseDir, file)}\n`;
        
        // Extract 300 chars context window
        const idx = lowerContent.indexOf(lowerQuery);
        const start = Math.max(0, idx - 150);
        const end = Math.min(content.length, idx + query.length + 150);
        
        result += `\`\`\`text\n...${content.substring(start, end).trim()}...\n\`\`\`\n\n`;
      }
    }
    
    if (matchedFiles === 0) {
      return `No matches found for "${query}" in the ${folder} documents.`;
    }
    
    return result;
  } catch (err) {
    return `Error accessing local knowledge base: ${err}`;
  }
}

async function walkDir(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => {
    const res = path.resolve(dir, entry.name);
    return entry.isDirectory() ? walkDir(res) : [res];
  }));
  return Array.prototype.concat(...files);
}
