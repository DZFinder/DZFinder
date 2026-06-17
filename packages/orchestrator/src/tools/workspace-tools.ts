import * as fs from "fs/promises";
import * as fsSync from "fs";
import * as path from "path";
import type { AgentiXTool, ToolContext } from "./imported/types.ts";
import { PermissionManager } from "../PermissionManager.ts";

interface WorkspaceContext {
  paths: string[];
}

function getWorkspace(ctx?: ToolContext): WorkspaceContext {
  const paths = (ctx?.workspacePaths as string[] | undefined) ?? [];
  return { paths };
}

function resolveWorkspacePath(requestPath: string, workspacePaths: string[]): { resolved: string; workspace: string } | null {
  for (const ws of workspacePaths) {
    const resolved = path.resolve(ws, requestPath);
    if (resolved.startsWith(ws + path.sep) || resolved === ws) {
      return { resolved, workspace: ws };
    }
  }
  return null;
}

function isPathWithinWorkspace(requestPath: string, workspacePaths: string[]): boolean {
  const absolute = path.resolve(requestPath);
  return workspacePaths.some((ws) => absolute === ws || absolute.startsWith(ws + path.sep));
}

function formatEntry(entry: fsSync.Dirent, fullPath: string): Record<string, unknown> {
  return {
    name: entry.name,
    path: fullPath,
    type: entry.isDirectory() ? "directory" : entry.isFile() ? "file" : "other",
  };
}

export const workspaceListTool: AgentiXTool = {
  name: "workspace_list",
  description:
    "List files and directories in a workspace folder. Returns name, type (file/directory), and path for each entry. Use this to explore the project structure.",
  inputSchema: {
    type: "object",
    properties: {
      directoryPath: {
        type: "string",
        description: "Path relative to the workspace root, or absolute path within a granted workspace. Defaults to workspace root.",
      },
      recursive: {
        type: "boolean",
        description: "If true, list all nested entries recursively. Default: false.",
      },
      maxDepth: {
        type: "number",
        description: "Maximum depth for recursive listing. Default: 3.",
      },
    },
    required: [],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { directoryPath = "", recursive = false, maxDepth = 3 } = input as {
      directoryPath?: string;
      recursive?: boolean;
      maxDepth?: number;
    };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected. Ask the user to select a folder first.", entries: [] };
    }

    const target = directoryPath || ws.paths[0]!;
    if (!isPathWithinWorkspace(target, ws.paths) && !isPathWithinWorkspace(path.resolve(ws.paths[0]!, directoryPath), ws.paths)) {
      return { error: "Path is outside the granted workspace. Access denied.", entries: [] };
    }

    const resolved = path.isAbsolute(target) ? target : path.resolve(ws.paths[0]!, target);

    try {
      const stat = await fs.stat(resolved);
      if (!stat.isDirectory()) {
        return { entries: [formatEntry({ name: path.basename(resolved), isDirectory: () => false, isFile: () => true } as fsSync.Dirent, resolved)] };
      }

      if (!recursive) {
        const entries = await fs.readdir(resolved, { withFileTypes: true });
        return { entries: entries.map((e) => formatEntry(e, path.join(resolved, e.name))) };
      }

      const allEntries: Record<string, unknown>[] = [];
      async function walk(dir: string, depth: number): Promise<void> {
        if (depth > maxDepth) return;
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          allEntries.push(formatEntry(entry, full));
          if (entry.isDirectory() && depth < maxDepth) {
            await walk(full, depth + 1);
          }
        }
      }
      await walk(resolved, 0);
      return { entries: allEntries };
    } catch (err) {
      return { error: `Failed to list directory: ${err instanceof Error ? err.message : String(err)}`, entries: [] };
    }
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "file", "list", "directory"],
  version: "1.0.0",
};

export const workspaceReadFileTool: AgentiXTool = {
  name: "workspace_read_file",
  description:
    "Read the contents of a file in the workspace. Supports text files. Returns the file content as a string.",
  inputSchema: {
    type: "object",
    properties: {
      filePath: {
        type: "string",
        description: "Path to the file, relative to workspace root or absolute within granted workspace.",
      },
      encoding: {
        type: "string",
        description: "Text encoding. Default: utf-8.",
        enum: ["utf-8", "ascii", "latin1", "base64"],
      },
      offset: {
        type: "number",
        description: "Line number to start reading from (1-indexed). Default: 1.",
      },
      limit: {
        type: "number",
        description: "Maximum number of lines to read. Default: entire file.",
      },
    },
    required: ["filePath"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { filePath, encoding = "utf-8", offset, limit } = input as {
      filePath: string;
      encoding?: string;
      offset?: number;
      limit?: number;
    };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected.", content: null };
    }

    const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(ws.paths[0]!, filePath);

    if (!isPathWithinWorkspace(resolved, ws.paths)) {
      return { error: "Path is outside the granted workspace. Access denied.", content: null };
    }

    try {
      const stat = await fs.stat(resolved);
      if (stat.isDirectory()) {
        return { error: "Path is a directory, not a file. Use workspace_list instead.", content: null };
      }
      if (stat.size > 5 * 1024 * 1024) {
        return { error: `File is too large (${(stat.size / 1024 / 1024).toFixed(1)}MB). Maximum is 5MB.`, content: null };
      }

      const content = await fs.readFile(resolved, encoding as BufferEncoding);

      if (offset || limit) {
        const lines = content.split("\n");
        const start = Math.max((offset ?? 1) - 1, 0);
        const end = limit ? start + limit : lines.length;
        const sliced = lines.slice(start, end);
        return {
          content: sliced.join("\n"),
          path: resolved,
          totalLines: lines.length,
          displayedLines: sliced.length,
          startLine: start + 1,
        };
      }

      return { content, path: resolved, totalLines: content.split("\n").length };
    } catch (err) {
      return { error: `Failed to read file: ${err instanceof Error ? err.message : String(err)}`, content: null };
    }
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "file", "read"],
  version: "1.0.0",
};

export const workspaceWriteFileTool: AgentiXTool = {
  name: "workspace_write_file",
  description:
    "Write content to a file in the workspace. Creates the file if it doesn't exist. Creates parent directories if needed. Requires user consent for modifications.",
  inputSchema: {
    type: "object",
    properties: {
      filePath: {
        type: "string",
        description: "Path to the file, relative to workspace root or absolute within granted workspace.",
      },
      content: {
        type: "string",
        description: "The content to write to the file.",
      },
      createOnly: {
        type: "boolean",
        description: "If true, only create new files — refuse to overwrite existing ones. Default: false.",
      },
      append: {
        type: "boolean",
        description: "If true, append to the file instead of overwriting. Default: false.",
      },
    },
    required: ["filePath", "content"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { filePath, content, createOnly = false, append = false } = input as {
      filePath: string;
      content: string;
      createOnly?: boolean;
      append?: boolean;
    };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected.", success: false };
    }

    const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(ws.paths[0]!, filePath);

    if (!isPathWithinWorkspace(resolved, ws.paths)) {
      return { error: "Path is outside the granted workspace. Access denied.", success: false };
    }

    const perm = await PermissionManager.checkPermission("workspace_write_file");
    if (perm.status === "denied") {
      return { error: "Permission denied: file write operations are blocked.", success: false };
    }
    if (perm.status === "requires_prompt" && perm.level === "ask_once") {
      await PermissionManager.updatePermission("workspace_write_file", "allow");
    }

    try {
      const exists = fsSync.existsSync(resolved);
      if (createOnly && exists) {
        return { error: `File already exists: ${filePath}. Set createOnly=false to overwrite.`, success: false };
      }

      await fs.mkdir(path.dirname(resolved), { recursive: true });

      if (append && exists) {
        await fs.appendFile(resolved, content, "utf-8");
      } else {
        await fs.writeFile(resolved, content, "utf-8");
      }

      return {
        success: true,
        path: resolved,
        operation: append && exists ? "appended" : exists ? "modified" : "created",
        bytesWritten: Buffer.byteLength(content, "utf-8"),
      };
    } catch (err) {
      return { error: `Failed to write file: ${err instanceof Error ? err.message : String(err)}`, success: false };
    }
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "file", "write", "create", "modify"],
  version: "1.0.0",
};

export const workspaceDeleteTool: AgentiXTool = {
  name: "workspace_delete",
  description:
    "Delete a file or directory in the workspace. REQUIRES explicit user consent — the user will be asked to approve before deletion proceeds.",
  inputSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Path to the file or directory to delete.",
      },
      recursive: {
        type: "boolean",
        description: "If deleting a directory, delete all contents recursively. Default: false.",
      },
    },
    required: ["path"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { path: targetPath, recursive = false } = input as {
      path: string;
      recursive?: boolean;
    };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected.", success: false };
    }

    const resolved = path.isAbsolute(targetPath) ? targetPath : path.resolve(ws.paths[0]!, targetPath);

    if (!isPathWithinWorkspace(resolved, ws.paths)) {
      return { error: "Path is outside the granted workspace. Access denied.", success: false };
    }

    for (const wsPath of ws.paths) {
      if (resolved === wsPath) {
        return { error: "Cannot delete the workspace root folder itself.", success: false };
      }
    }

    const perm = await PermissionManager.checkPermission("workspace_delete");
    if (perm.status === "denied") {
      return { error: "Permission denied: delete operations are blocked.", success: false };
    }
    if (perm.status === "requires_prompt") {
      return {
        error: "Delete operation requires user consent. Please confirm with the user before deleting files.",
        requiresConsent: true,
        targetPath: resolved,
        success: false,
      };
    }

    try {
      const stat = await fs.stat(resolved);
      if (stat.isDirectory()) {
        if (!recursive) {
          const entries = await fs.readdir(resolved);
          if (entries.length > 0) {
            return { error: "Directory is not empty. Set recursive=true to delete with contents.", success: false };
          }
        }
        await fs.rm(resolved, { recursive, force: false });
      } else {
        await fs.unlink(resolved);
      }
      return { success: true, path: resolved, type: stat.isDirectory() ? "directory" : "file" };
    } catch (err) {
      return { error: `Failed to delete: ${err instanceof Error ? err.message : String(err)}`, success: false };
    }
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "file", "delete", "destructive"],
  version: "1.0.0",
};

export const workspaceSearchTool: AgentiXTool = {
  name: "workspace_search",
  description:
    "Search for files in the workspace by name pattern (glob) or by content (grep). Returns matching file paths and optionally matched lines.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Search query — either a glob pattern (e.g. '*.ts') or a text/regex pattern to search in file contents.",
      },
      searchType: {
        type: "string",
        description: "Type of search: 'filename' for glob matching, 'content' for text/regex search in files. Default: 'filename'.",
        enum: ["filename", "content"],
      },
      directoryPath: {
        type: "string",
        description: "Directory to search in. Defaults to workspace root.",
      },
      maxResults: {
        type: "number",
        description: "Maximum number of results. Default: 50.",
      },
      filePattern: {
        type: "string",
        description: "When searching content, only search files matching this glob (e.g. '*.py', '*.{ts,tsx}'). Default: all files.",
      },
    },
    required: ["query"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const {
      query,
      searchType = "filename",
      directoryPath = "",
      maxResults = 50,
      filePattern,
    } = input as {
      query: string;
      searchType?: "filename" | "content";
      directoryPath?: string;
      maxResults?: number;
      filePattern?: string;
    };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected.", results: [] };
    }

    const searchRoot = directoryPath
      ? (path.isAbsolute(directoryPath) ? directoryPath : path.resolve(ws.paths[0]!, directoryPath))
      : ws.paths[0]!;

    if (!isPathWithinWorkspace(searchRoot, ws.paths)) {
      return { error: "Search directory is outside the granted workspace.", results: [] };
    }

    const results: Array<Record<string, unknown>> = [];

    if (searchType === "filename") {
      const pattern = query.replace(/\*/g, ".*").replace(/\?/g, ".");
      const regex = new RegExp(`^${pattern}$`, "i");

      async function walkGlob(dir: string): Promise<void> {
        if (results.length >= maxResults) return;
        try {
          const entries = await fs.readdir(dir, { withFileTypes: true });
          for (const entry of entries) {
            if (results.length >= maxResults) return;
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              await walkGlob(full);
            } else if (regex.test(entry.name)) {
              const stat = await fs.stat(full);
              results.push({ path: full, name: entry.name, size: stat.size, modified: stat.mtimeMs });
            }
          }
        } catch {}
      }

      await walkGlob(searchRoot);
      return { results, totalFound: results.length, searchType: "filename" };
    }

    const contentRegex = new RegExp(query, "gi");
    const fileRegex = filePattern
      ? new RegExp(`^${filePattern.replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i")
      : null;

    const SKIP_DIRS = new Set([".git", "node_modules", "__pycache__", ".next", "dist", "build", ".turbo", "target", ".agentix"]);
    const SKIP_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".bmp", ".ico", ".mp4", ".mp3", ".wav", ".zip", ".tar", ".gz", ".exe", ".dll", ".so", ".dylib", ".wasm", ".pdf", ".doc", ".docx"]);

    async function walkContent(dir: string): Promise<void> {
      if (results.length >= maxResults) return;
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (results.length >= maxResults) return;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (!SKIP_DIRS.has(entry.name)) await walkContent(full);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (SKIP_EXTS.has(ext)) continue;
            if (fileRegex && !fileRegex.test(entry.name)) continue;

            try {
              const stat = await fs.stat(full);
              if (stat.size > 1024 * 1024) continue;

              const content = await fs.readFile(full, "utf-8");
              const lines = content.split("\n");
              const matches: Array<{ line: number; text: string }> = [];

              for (let i = 0; i < lines.length; i++) {
                if (contentRegex.test(lines[i]!)) {
                  matches.push({ line: i + 1, text: lines[i]!.trim().slice(0, 200) });
                  if (matches.length >= 5) break;
                }
                contentRegex.lastIndex = 0;
              }

              if (matches.length > 0) {
                results.push({ path: full, name: entry.name, matches });
              }
            } catch {}
          }
        }
      } catch {}
    }

    await walkContent(searchRoot);
    return { results, totalFound: results.length, searchType: "content" };
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "search", "find", "grep", "glob"],
  version: "1.0.0",
};

export const workspaceCreateDirectoryTool: AgentiXTool = {
  name: "workspace_create_directory",
  description: "Create a directory in the workspace. Creates parent directories as needed (mkdir -p semantics).",
  inputSchema: {
    type: "object",
    properties: {
      directoryPath: {
        type: "string",
        description: "Path of the directory to create.",
      },
    },
    required: ["directoryPath"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { directoryPath } = input as { directoryPath: string };

    const ws = getWorkspace(context);
    if (ws.paths.length === 0) {
      return { error: "No workspace folder selected.", success: false };
    }

    const resolved = path.isAbsolute(directoryPath) ? directoryPath : path.resolve(ws.paths[0]!, directoryPath);

    if (!isPathWithinWorkspace(resolved, ws.paths)) {
      return { error: "Path is outside the granted workspace.", success: false };
    }

    try {
      await fs.mkdir(resolved, { recursive: true });
      return { success: true, path: resolved };
    } catch (err) {
      return { error: `Failed to create directory: ${err instanceof Error ? err.message : String(err)}`, success: false };
    }
  },
  toolCategory: "built-in",
  category: "workspace",
  tags: ["workspace", "directory", "create", "mkdir"],
  version: "1.0.0",
};

export const allWorkspaceTools: AgentiXTool[] = [
  workspaceListTool,
  workspaceReadFileTool,
  workspaceWriteFileTool,
  workspaceDeleteTool,
  workspaceSearchTool,
  workspaceCreateDirectoryTool,
];
