import fs from 'fs/promises';
import path from 'path';
import { EventEmitter } from 'events';
import { AgentHarness } from './agentHarness';
import { PDFDocument } from 'pdf-lib';
import { renderPdfPagesToImages } from './pdfRenderer';

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// In-memory event emitter for SSE progress updates
export const progressEmitter = new EventEmitter();

const KB_ROOT = path.resolve(__dirname, '../../../../data/Knowledge_base');

// Directories that are output/metadata — never shown as topics
const EXCLUDED_DIRS = new Set(['trees', 'wiki', '.git']);

interface ProcessingState {
  status: 'idle' | 'processing' | 'completed' | 'error';
  progress: number;
  totalFiles: number;
  processedFiles: number;
  currentItem?: string;
  details?: string;
  currentFileChunkStart?: number; // page offset checkpoint — resume mid-PDF on restart
  tokens?: {
    input: number;
    output: number;
  };
}

export interface KBNode {
  name: string;
  relativePath: string; // relative to KB_ROOT, using forward slashes
  children: KBNode[];
  totalFiles: number;
  processedFiles: number;
  status: 'idle' | 'processing' | 'completed' | 'error';
  lastSync?: string; // ISO timestamp of last completed run
}

export class KnowledgeBaseService {
  /**
   * Scan the Knowledge_base directory and return all folders
   */
  static async getDirectories() {
    try {
      const items = await fs.readdir(KB_ROOT, { withFileTypes: true });
      return items.filter(item => item.isDirectory()).map(item => item.name);
    } catch (error) {
      console.error('Error reading KB root:', error);
      return [];
    }
  }

  /** Return the full nested tree of topic folders, skipping output dirs like trees/ */
  static async getTree(): Promise<KBNode[]> {
    return KnowledgeBaseService._scanDir(KB_ROOT, '');
  }

  private static async _scanDir(absPath: string, relPath: string): Promise<KBNode[]> {
    let entries;
    try {
      entries = await fs.readdir(absPath, { withFileTypes: true });
    } catch {
      return [];
    }
    const nodes: KBNode[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.')) continue;
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const childAbs = path.join(absPath, entry.name);
      const childRel = relPath ? `${relPath}/${entry.name}` : entry.name;
      const [children, meta] = await Promise.all([
        KnowledgeBaseService._scanDir(childAbs, childRel),
        KnowledgeBaseService._getNodeMeta(childAbs),
      ]);
      nodes.push({ name: entry.name, relativePath: childRel, children, ...meta });
    }
    return nodes;
  }

  private static async _getNodeMeta(absPath: string): Promise<{
    totalFiles: number;
    processedFiles: number;
    status: 'idle' | 'processing' | 'completed' | 'error';
    lastSync?: string;
  }> {
    const stateFile = path.join(absPath, 'processing_state.json');
    try {
      const [stateStr, stat] = await Promise.all([
        fs.readFile(stateFile, 'utf-8'),
        fs.stat(stateFile),
      ]);
      const state = JSON.parse(stateStr);
      return {
        totalFiles: state.totalFiles ?? 0,
        processedFiles: state.processedFiles ?? 0,
        status: state.status ?? 'idle',
        lastSync: state.status === 'completed' ? stat.mtime.toISOString() : undefined,
      };
    } catch {
      // No state file — count raw source files
      const SOURCE_EXTS = new Set(['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.txt', '.csv']);
      try {
        const entries = await fs.readdir(absPath, { withFileTypes: true });
        const totalFiles = entries.filter(
          e => e.isFile() && SOURCE_EXTS.has(path.extname(e.name).toLowerCase())
        ).length;
        return { totalFiles, processedFiles: 0, status: 'idle' };
      } catch {
        return { totalFiles: 0, processedFiles: 0, status: 'idle' };
      }
    }
  }

  /**
   * Create a new Knowledge Base directory with keywords
   */
  static async createDirectory(folderName: string, keywords: string[], sourceLocation?: string) {
    const dirPath = path.join(KB_ROOT, folderName);
    await fs.mkdir(dirPath, { recursive: true });
    
    // Create an initial meta/keywords file
    const metaContent = {
      folderName,
      keywords,
      sourceLocation: sourceLocation || undefined,
      createdAt: new Date().toISOString()
    };
    await fs.writeFile(
      path.join(dirPath, 'kb_meta.json'),
      JSON.stringify(metaContent, null, 2)
    );

    return { success: true, dirPath };
  }

  /**
   * Start processing a specific directory using Claude
   */
  static async processDirectory(folderName: string) {
    const localDirPath = path.join(KB_ROOT, folderName);
    
    // Check if there is a meta file pointing to an external sourceLocation
    let targetDirPath = localDirPath;
    try {
      const metaStr = await fs.readFile(path.join(localDirPath, 'kb_meta.json'), 'utf-8');
      const meta = JSON.parse(metaStr);
      if (meta.sourceLocation) {
        targetDirPath = meta.sourceLocation;
        // ensure targetDirPath exists
        await fs.mkdir(targetDirPath, { recursive: true });
      }
    } catch (e) {
      // Ignore if meta doesn't exist
    }

    const stateFile = path.join(localDirPath, 'processing_state.json'); // Keep state locally for extension updates

    // --- Resume: read prior state to skip already-processed files/chunks ---
    let resumeFromFile = 0;
    let resumeFromChunk = 0;
    let resumedTokens = { input: 0, output: 0 };
    try {
      const raw = await fs.readFile(stateFile, 'utf-8');
      const prev: ProcessingState = JSON.parse(raw);
      if (prev.status === 'error' || prev.status === 'processing') {
        resumeFromFile = prev.processedFiles ?? 0;
        resumeFromChunk = prev.currentFileChunkStart ?? 0;
        resumedTokens = prev.tokens ?? { input: 0, output: 0 };
        console.log(`[KnowledgeBaseService] Resuming from file index ${resumeFromFile}, chunk page ${resumeFromChunk}`);
      }
    } catch { /* no prior state — fresh start */ }

    let state: ProcessingState = {
      status: 'processing',
      progress: 0,
      totalFiles: 0,
      processedFiles: resumeFromFile,
      tokens: resumedTokens,
    };

    try {
      // Find all raw items to process in the target directory
      const allDirents = await fs.readdir(targetDirPath, { withFileTypes: true });
      const sources = allDirents
        .filter(dirent => dirent.isFile() && !dirent.name.endsWith('.md') && !dirent.name.endsWith('.json'))
        .map(dirent => dirent.name);
      
      state.totalFiles = sources.length;
      // Clamp resume index — if sources shrank since last run, start fresh
      if (resumeFromFile >= sources.length) { resumeFromFile = 0; resumeFromChunk = 0; state.processedFiles = 0; state.tokens = { input: 0, output: 0 }; }
      state.progress = Math.round((resumeFromFile / Math.max(sources.length, 1)) * 100);
      await this.saveState(stateFile, state);
      this.emitProgress(folderName, state);

      for (let i = resumeFromFile; i < sources.length; i++) {
        const originalFile = sources[i];
        if (!originalFile) continue;
        let file: string = originalFile;
        const originalExt = path.extname(file).toLowerCase();
        
        state.currentItem = file;
        await this.saveState(stateFile, state);
        this.emitProgress(folderName, state);

        const absoluteFilePath = path.join(targetDirPath, file);

        // Option 1: Auto-PDF Conversion for Office files
        let finalPdfPath = absoluteFilePath;
        let isConvertedFile = false;
        
        if (['.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt'].includes(originalExt)) {
          const tempPdfName = `${path.basename(file, originalExt)}.pdf`;
          finalPdfPath = path.join(targetDirPath, `.temp_${tempPdfName}`);
          
          state.details = `Converting ${file} to PDF for Vision extraction...`;
          await this.saveState(stateFile, state);
          this.emitProgress(folderName, state);
          
          console.log(`[KnowledgeBaseService] Converting ${file} to PDF...`);
          try {
            const pyScript = path.join(__dirname, 'office_to_pdf.py');
            await execAsync(`python "${pyScript}" "${absoluteFilePath}" "${finalPdfPath}"`);
            console.log(`[KnowledgeBaseService] Successfully converted to PDF format.`);
            file = `.temp_${tempPdfName}`; // Pretend we are processing the PDF
            isConvertedFile = true;
          } catch (err: any) {
            console.error(`[KnowledgeBaseService] Failed to covert office file:`, err);
            // Fallback: Skip if conversion fails
            continue; 
          }
        }

        // Execute PageIndex indexing for structural hierarchical TreeRAG mappings
        if (finalPdfPath.toLowerCase().endsWith('.pdf')) {
           try {
             console.log(`[KnowledgeBaseService] Running PageIndex on ${finalPdfPath}...`);
             const indexerScript = path.resolve(__dirname, '../../../../services/pageindex/indexer.py');
             const treeOutDir = path.join(targetDirPath, 'trees');
             await fs.mkdir(treeOutDir, { recursive: true });
             
             // Define proxy options (These can be read from .env in a production environment)
               const proxyUrl = process.env.PROXY_LLM_URL || 'http://coreml-llm-proxy.k8-prod2.ess.volvo.net/v1';
               const proxyModel = process.env.PROXY_LLM_MODEL || 'openai/claude-opus-4-5';
               const proxyApiKey = process.env.PROXY_LLM_API_KEY || 'sk-M7PURYRDEC6f99k-czXgYA';
              
              await execAsync(`python "${indexerScript}" --pdf "${finalPdfPath}" --outdir "${treeOutDir}" --proxy "${proxyUrl}" --model "${proxyModel}" --apikey "${proxyApiKey}"`);
             console.log(`[KnowledgeBaseService] Successfully generated structural TreeRAG JSON for ${finalPdfPath}`);
           } catch (err) {
             console.error(`[KnowledgeBaseService] Failed to run PageIndex:`, err);
           }
        }

        // Read the global skill/system prompt to guide the AI
        const skillPath = path.resolve(__dirname, '../../../../skills/Knowledgeskill.md');
        let systemPrompt = '';
        try {
          systemPrompt = await fs.readFile(skillPath, 'utf-8');
        } catch {
          console.warn('Could not find Knowledgeskill.md; running with blank system prompt.');
        }
        
        console.log(`[KnowledgeBaseService] Processing file ${i + 1}/${sources.length}: ${finalPdfPath}`);
        
        if (file.toLowerCase().endsWith('.pdf')) {
          const pdfBytes = await fs.readFile(finalPdfPath);
          let totalPages = 0;
          let pdfDoc: PDFDocument | null = null;
          let pdfParseFailed = false;

          try {
            pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
            totalPages = pdfDoc.getPageCount();
          } catch (err) {
            console.error(`[KnowledgeBaseService] Failed to parse PDF: ${err}. Falling back to unchunked raw bytes.`);
            pdfParseFailed = true;
          }

          if (pdfParseFailed || !pdfDoc) {
            console.log(`[KnowledgeBaseService] Rendering full PDF to page images (fallback)...`);
            const pages = await renderPdfPagesToImages(pdfBytes);
            const usage = await AgentHarness.processFileWithWikiPattern(
              targetDirPath, 
              originalFile,
              systemPrompt, 
              { 
                pages,
                pageDesc: `All pages (fallback)` 
              },
              async (loopCount, maxLoops) => {
                const loopProgressFraction = loopCount / maxLoops;
                const currentFraction = (1.0 / state.totalFiles) * loopProgressFraction;
                state.progress = Math.round(((i + currentFraction) / state.totalFiles) * 100);
                state.details = `Processing PDF fallback (Loop ${loopCount + 1}/${maxLoops})`;
                await this.saveState(stateFile, state);
                this.emitProgress(folderName, state);
              }
            );
            if (usage) {
              state.tokens!.input += usage.input_tokens || 0;
              state.tokens!.output += usage.output_tokens || 0;
            }
          } else {
            const CHUNK_SIZE = 15;
            // On resume, skip chunks that were already completed in the interrupted run
            const chunkResumeStart = (i === resumeFromFile) ? resumeFromChunk : 0;

            for (let start = chunkResumeStart; start < totalPages; start += CHUNK_SIZE) {
              const end = Math.min(start + CHUNK_SIZE, totalPages);
              console.log(`[KnowledgeBaseService] Processing PDF chunk: pages ${start + 1} to ${end} of ${totalPages}`);
              
              const chunkPdf = await PDFDocument.create();
              const copiedPages = await chunkPdf.copyPages(pdfDoc, Array.from({length: end - start}, (_, idx) => start + idx));
              copiedPages.forEach((page) => chunkPdf.addPage(page));
              
              const chunkBytes = await chunkPdf.save();
              console.log(`[KnowledgeBaseService] Rendering chunk pages ${start + 1}-${end} to images...`);
              const pages = await renderPdfPagesToImages(chunkBytes);
              
              const usage = await AgentHarness.processFileWithWikiPattern(
              targetDirPath, 
              originalFile, // Link back to the ORIGINAL file name (.docx), not the temp .pdf
              systemPrompt, 
              { 
                pages,
                pageDesc: `Pages ${start + 1} - ${end} of ${totalPages}` 
              },
              async (loopCount, maxLoops) => {
                const chunkBaseProgress = (start / totalPages) / state.totalFiles;
                const chunkRangeProgress = (CHUNK_SIZE / totalPages) / state.totalFiles;
                const loopProgressFraction = loopCount / maxLoops;
                const currentFraction = chunkBaseProgress + (chunkRangeProgress * loopProgressFraction);
                state.progress = Math.round(((i + currentFraction) / state.totalFiles) * 100);
                state.details = `Processing pages ${start + 1}-${end} of ${totalPages} (Loop ${loopCount + 1}/${maxLoops})`;
                await this.saveState(stateFile, state);
                this.emitProgress(folderName, state);
              }
            );

              // Accumulate token usage
              if (state.tokens && usage) {
                state.tokens.input += usage.input_tokens || 0;
                state.tokens.output += usage.output_tokens || 0;
              }

              state.progress = Math.round(((i + (end / totalPages)) / state.totalFiles) * 100);
              state.details = `Completed pages ${start + 1}-${end} of ${totalPages}`;
              state.currentFileChunkStart = end; // checkpoint: resume from here if interrupted
              await this.saveState(stateFile, state);
              this.emitProgress(folderName, state);
            }
          }
        } else {
          // Execute text loop for completely raw txt/csv files
          const usage = await AgentHarness.processFileWithWikiPattern(targetDirPath, absoluteFilePath, systemPrompt);
          if (state.tokens) {
            state.tokens.input += usage.input_tokens;
            state.tokens.output += usage.output_tokens;
          }
        }
        
        // Clean up the temporary PDF if we generated one
        if (isConvertedFile) {
           await fs.unlink(finalPdfPath).catch(console.error);
        }

        console.log(`[KnowledgeBaseService] Finished processing file ${originalFile}`);
        state.processedFiles++;
        state.currentFileChunkStart = 0; // reset chunk offset for next file
        state.progress = Math.round((state.processedFiles / state.totalFiles) * 100);
        await this.saveState(stateFile, state);
        this.emitProgress(folderName, state);
      }

      state.status = 'completed';
      state.currentItem = undefined;
      await this.saveState(stateFile, state);
      this.emitProgress(folderName, state);

    } catch (error) {
      console.error(`Error processing ${folderName} at ${targetDirPath}:`, error);
      state.status = 'error';
      await this.saveState(stateFile, state);
      this.emitProgress(folderName, state);
    }
  }

  private static async saveState(filepath: string, state: ProcessingState) {
    await fs.writeFile(filepath, JSON.stringify(state, null, 2));
  }

  private static emitProgress(folderName: string, state: ProcessingState) {
    progressEmitter.emit('progress', { folderName, ...state });
  }

  static async getState(folderName: string): Promise<ProcessingState> {
    const stateFile = path.join(KB_ROOT, folderName, 'processing_state.json');
    try {
      const data = await fs.readFile(stateFile, 'utf-8');
      return JSON.parse(data);
    } catch {
      return { status: 'idle', progress: 0, totalFiles: 0, processedFiles: 0 };
    }
  }
}

// ---------------------------------------------------------------------------
// CocoIndex vector indexer management
// ---------------------------------------------------------------------------
import { spawn, ChildProcess } from 'child_process';

interface IndexerStatus {
  status: 'idle' | 'running' | 'completed' | 'error';
  pid?: number;
  lastRun?: string;
  lastOutput: string[];
}

const COCOINDEX_DIR = path.resolve(__dirname, '../../../../services/cocoindex');
const PYTHON_EXE   = path.join(COCOINDEX_DIR, 'venv', 'Scripts', 'python.exe');
const INDEXER_SCRIPT = path.join(COCOINDEX_DIR, 'indexer.py');

let _indexerProc: ChildProcess | null = null;
let _indexerStatus: IndexerStatus = { status: 'idle', lastOutput: [] };

function _pushLine(line: string) {
  _indexerStatus.lastOutput.push(line);
  if (_indexerStatus.lastOutput.length > 200) _indexerStatus.lastOutput.shift();
  progressEmitter.emit('progress', { type: 'indexer', ..._indexerStatus });
}

export const IndexerService = {
  getStatus(): IndexerStatus {
    return { ..._indexerStatus, lastOutput: [..._indexerStatus.lastOutput] };
  },

  start(): { ok: boolean; message: string } {
    if (_indexerProc && _indexerStatus.status === 'running') {
      return { ok: false, message: 'Indexer already running' };
    }

    _indexerStatus = { status: 'running', lastOutput: [], lastRun: new Date().toISOString() };
    progressEmitter.emit('progress', { type: 'indexer', ..._indexerStatus });

    const proc = spawn(PYTHON_EXE, ['-u', INDEXER_SCRIPT, '--once'], {
      cwd: COCOINDEX_DIR,
      env: { ...process.env },
    });
    _indexerProc = proc;
    _indexerStatus.pid = proc.pid;

    proc.stdout?.on('data', (chunk: Buffer) => {
      chunk.toString().split('\n').filter(Boolean).forEach(_pushLine);
    });
    proc.stderr?.on('data', (chunk: Buffer) => {
      chunk.toString().split('\n').filter(Boolean).forEach(l => _pushLine('[err] ' + l));
    });

    proc.on('close', (code) => {
      _indexerStatus.status = code === 0 ? 'completed' : 'error';
      _indexerStatus.pid = undefined;
      _indexerProc = null;
      _pushLine(`[indexer exited with code ${code}]`);
      progressEmitter.emit('progress', { type: 'indexer', ..._indexerStatus });
    });

    return { ok: true, message: 'Indexer started' };
  },

  stop(): { ok: boolean; message: string } {
    if (!_indexerProc) return { ok: false, message: 'Indexer not running' };
    _indexerProc.kill('SIGTERM');
    _indexerStatus.status = 'idle';
    _indexerProc = null;
    progressEmitter.emit('progress', { type: 'indexer', ..._indexerStatus });
    return { ok: true, message: 'Indexer stopped' };
  },
};
