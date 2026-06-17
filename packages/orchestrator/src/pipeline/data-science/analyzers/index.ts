import type { DataFileFormat, DataFileInfo } from "../types.ts";
import { 
  CsvAnalyzer, 
  JsonAnalyzer, 
  ParquetAnalyzer, 
  ExcelAnalyzer,
  type FileAnalyzer 
} from "./FileAnalyzers.ts";
import {
  MatAnalyzer,
  Mf4Analyzer,
  PostgresAnalyzer,
  ImageAnalyzer,
  PdfAnalyzer,
} from "./SpecializedAnalyzers.ts";

export * from "./FileAnalyzers.ts";
export * from "./SpecializedAnalyzers.ts";

/**
 * Registry of file analyzers by format.
 */
export class AnalyzerRegistry {
  private analyzers = new Map<DataFileFormat, FileAnalyzer>();
  
  constructor() {
    // Register default analyzers
    this.register(new CsvAnalyzer());
    this.register(new JsonAnalyzer());
    this.register(new ParquetAnalyzer());
    this.register(new ExcelAnalyzer());
    this.register(new MatAnalyzer());
    this.register(new Mf4Analyzer());
    this.register(new ImageAnalyzer());
    this.register(new PdfAnalyzer());
  }
  
  register(analyzer: FileAnalyzer): void {
    this.analyzers.set(analyzer.format, analyzer);
  }
  
  registerPostgres(connectionString: string): void {
    this.analyzers.set("postgres", new PostgresAnalyzer(connectionString));
  }
  
  get(format: DataFileFormat): FileAnalyzer | undefined {
    return this.analyzers.get(format);
  }
  
  has(format: DataFileFormat): boolean {
    return this.analyzers.has(format);
  }
  
  supportedFormats(): DataFileFormat[] {
    return Array.from(this.analyzers.keys());
  }
}

/**
 * Detect file format from extension.
 */
export function detectFileFormat(filePath: string): DataFileFormat {
  const ext = filePath.toLowerCase().split(".").pop() ?? "";
  
  const formatMap: Record<string, DataFileFormat> = {
    "csv": "csv",
    "tsv": "csv",
    "json": "json",
    "jsonl": "json",
    "parquet": "parquet",
    "pq": "parquet",
    "xlsx": "excel",
    "xls": "excel",
    "mat": "mat",
    "mf4": "mf4",
    "mdf": "mf4",
    "png": "image",
    "jpg": "image",
    "jpeg": "image",
    "gif": "image",
    "bmp": "image",
    "tiff": "image",
    "webp": "image",
    "pdf": "pdf",
    "db": "sql",
    "sqlite": "sql",
    "sqlite3": "sql",
  };
  
  return formatMap[ext] ?? "unknown";
}

/**
 * Get file info for a path.
 */
export async function getFileInfo(filePath: string): Promise<DataFileInfo> {
  const fs = await import("fs/promises");
  const path = await import("path");
  
  const stats = await fs.stat(filePath);
  
  return {
    path: path.resolve(filePath),
    format: detectFileFormat(filePath),
    sizeBytes: stats.size,
    lastModified: stats.mtime.toISOString(),
  };
}

/**
 * Discover all data files in a directory.
 */
export async function discoverDataFiles(
  directory: string,
  supportedFormats: DataFileFormat[] = ["csv", "json", "parquet", "excel", "mat", "mf4", "image", "pdf"]
): Promise<DataFileInfo[]> {
  const fs = await import("fs/promises");
  const path = await import("path");
  
  const files: DataFileInfo[] = [];
  
  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        // Skip hidden directories and common non-data directories
        if (!entry.name.startsWith(".") && 
            !["node_modules", "__pycache__", "venv", ".git"].includes(entry.name)) {
          await walk(fullPath);
        }
      } else if (entry.isFile()) {
        const format = detectFileFormat(entry.name);
        if (supportedFormats.includes(format)) {
          files.push(await getFileInfo(fullPath));
        }
      }
    }
  }
  
  await walk(directory);
  return files;
}