import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

interface IndexState {
  [filePath: string]: {
    hash: string;
    lastIndexed: number;
    chunkCount?: number;
  };
}

export interface DeltaResult {
  changed: string[];
  removed: string[];
  unchanged: string[];
}

/**
 * Inspired by CocoIndex.
 * Keeps track of file hashes in a directory to enable incremental delta-syncing.
 * Prevents full re-indexing of massive knowledge bases when only a single file changes.
 */
export class IncrementalIndexer {
  private stateFile: string;

  constructor(stateDir: string = path.join(process.cwd(), '.agentix_memory')) {
    this.stateFile = path.join(stateDir, 'index_state.json');
  }

  private async loadState(): Promise<IndexState> {
    try {
      const data = await fs.readFile(this.stateFile, 'utf-8');
      return JSON.parse(data);
    } catch {
      return {}; // No prior state
    }
  }

  private async saveState(state: IndexState): Promise<void> {
    await fs.mkdir(path.dirname(this.stateFile), { recursive: true });
    await fs.writeFile(this.stateFile, JSON.stringify(state, null, 2), 'utf-8');
  }

  private async hashFile(filePath: string): Promise<string> {
    const content = await fs.readFile(filePath);
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  private async walkDir(dir: string): Promise<string[]> {
    const files: string[] = [];
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...(await this.walkDir(fullPath)));
        } else if (entry.isFile() && !entry.name.startsWith('.')) {
          files.push(fullPath);
        }
      }
    } catch (err) {
      console.warn(`Could not read directory ${dir}:`, err);
    }
    return files;
  }

  /**
   * Scans a directory and returns the delta of files that need re-indexing.
   */
  public async getDelta(targetDir: string): Promise<DeltaResult> {
    const previousState = await this.loadState();
    const currentFiles = await this.walkDir(targetDir);
    const newState: IndexState = {};
    const result: DeltaResult = { changed: [], removed: [], unchanged: [] };

    for (const file of currentFiles) {
      const hash = await this.hashFile(file);
      if (!previousState[file] || previousState[file].hash !== hash) {
        result.changed.push(file);
        newState[file] = { hash, lastIndexed: Date.now() };
      } else {
        result.unchanged.push(file);
        newState[file] = previousState[file];
      }
    }

    // Find removed files
    for (const oldFile of Object.keys(previousState)) {
      if (!currentFiles.includes(oldFile)) {
        result.removed.push(oldFile);
      }
    }

    // Persist new state
    await this.saveState(newState);
    return result;
  }
}
