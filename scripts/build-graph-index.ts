import fs from 'fs/promises';
import path from 'path';

interface GraphNode {
  id: string;
  type: string;
  sourceFile: string;
}

interface GraphEdge {
  source: string;
  target: string;
  relation: string;
}

interface GraphData {
  nodes: Map<string, GraphNode>;
  edges: GraphEdge[];
}

const WIKI_ROOT = path.resolve(__dirname, '../data/Knowledge_base');
const OUTPUT_FILE = path.resolve(__dirname, '../data/Knowledge_base/graph_index.json');

/**
 * Recursively find all markdown files in a directory
 */
async function findMarkdownFiles(dir: string, fileList: string[] = []): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await findMarkdownFiles(fullPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

/**
 * Parse a single markdown file for GraphRAG entities and relations
 */
async function processFile(filePath: string, graph: GraphData) {
  const content = await fs.readFile(filePath, 'utf-8');
  const fileName = path.basename(filePath, '.md');
  const relPath = path.relative(WIKI_ROOT, filePath);

  // 1. Register the document as a source node
  if (!graph.nodes.has(fileName)) {
    graph.nodes.set(fileName, {
      id: fileName,
      type: 'Document',
      sourceFile: relPath,
    });
  }

  // 2. Extract [[Wikilinks]]
  // Regex matches [[Page Name]]
  const wikilinkRegex = /\[\[(.*?)\]\]/g;
  let match;
  while ((match = wikilinkRegex.exec(content)) !== null) {
    const targetLink = match[1].trim();
    
    // Register target node if it doesn't exist
    if (!graph.nodes.has(targetLink)) {
      graph.nodes.set(targetLink, {
        id: targetLink,
        type: 'Concept',
        sourceFile: 'Extracted from ' + fileName
      });
    }

    // Create an edge from the current document to the linked concept
    graph.edges.push({
      source: fileName,
      target: targetLink,
      relation: 'references'
    });
  }

  // 3. Extract Explicit Relations (Triple Notation)
  // E.g., [TestData Record] --contains--> [APIversion Field] --critical_for--> [Check]
  const lines = content.split('\n');
  for (const line of lines) {
    // Only process lines that seem to contain our relationship pattern
    if (line.includes('-->') && line.includes('[') && line.includes(']')) {
      // Split the line into entity and relation tokens using a regex
      // Matches either `[Entity Name]` or `--relation_name-->`
      const tokens = [...line.matchAll(/\[([^\]]+)\]|--([^-]+)-->/g)];
      
      let currentEntity: string | null = null;
      let currentRelation: string | null = null;

      for (const token of tokens) {
        if (token[1]) {
          // This is an entity (token[1] is the capture group for inside brackets)
          const entity = token[1].trim();
          
          if (!graph.nodes.has(entity)) {
            graph.nodes.set(entity, {
              id: entity,
              type: 'Entity',
              sourceFile: relPath
            });
          }

          if (currentEntity && currentRelation) {
            // We have a complete triple (Source --Relation--> Target)
            graph.edges.push({
              source: currentEntity,
              target: entity,
              relation: currentRelation.trim()
            });
            // Clear relation but keep this entity as the new source for potential chaining
            currentRelation = null;
          }
          currentEntity = entity;
        } else if (token[2]) {
          // This is a relation (token[2] is the capture group for inside arrows)
          currentRelation = token[2].trim();
        }
      }
    }
  }
}

async function buildGraphIndex() {
  console.log(`Scanning for Wiki files in: ${WIKI_ROOT}...`);
  const files = await findMarkdownFiles(WIKI_ROOT);
  console.log(`Found ${files.length} markdown files.`);

  const graph: GraphData = {
    nodes: new Map(),
    edges: []
  };

  for (const file of files) {
    await processFile(file, graph);
  }

  // Deduplicate edges (simple serialization)
  const uniqueEdges = new Set<string>();
  const finalEdges = [];
  for (const edge of graph.edges) {
    const signature = `${edge.source}|${edge.relation}|${edge.target}`;
    if (!uniqueEdges.has(signature)) {
      uniqueEdges.add(signature);
      finalEdges.push(edge);
    }
  }

  // Format the output
  const output = {
    nodes: Array.from(graph.nodes.values()),
    edges: finalEdges
  };

  await fs.writeFile(OUTPUT_FILE, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`\nGraph Index built successfully!`);
  console.log(`Total Nodes: ${output.nodes.length}`);
  console.log(`Total Edges: ${output.edges.length}`);
  console.log(`Saved to: ${OUTPUT_FILE}`);
}

buildGraphIndex().catch(console.error);
