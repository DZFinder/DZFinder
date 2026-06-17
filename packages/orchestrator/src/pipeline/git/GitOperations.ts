import { execFile } from "child_process";
import * as fs from "fs/promises";
import * as path from "path";

export interface GitResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface DiffFile {
  path: string;
  additions: number;
  deletions: number;
  content: string;
}

export interface DiffStat {
  files: DiffFile[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface RebaseResult {
  success: boolean;
  conflicts: string[];
  output: string;
}

export interface GitStatus {
  branch: string;
  clean: boolean;
  staged: string[];
  unstaged: string[];
  untracked: string[];
}

function git(args: string[], cwd: string, timeout: number = 60_000): Promise<GitResult> {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, timeout, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({
        stdout: stdout ?? "",
        stderr: stderr ?? "",
        exitCode: error ? (error as any).code ?? 1 : 0,
      });
    });
  });
}

export class GitOperations {
  static async worktreeAdd(bareRepoDir: string, workDir: string, ref: string): Promise<GitResult> {
    await fs.mkdir(path.dirname(workDir), { recursive: true });
    return git(["worktree", "add", workDir, ref], bareRepoDir);
  }

  static async worktreeRemove(bareRepoDir: string, workDir: string): Promise<GitResult> {
    const result = await git(["worktree", "remove", workDir, "--force"], bareRepoDir);
    if (result.exitCode !== 0) {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
    return result;
  }

  static async rebase(workDir: string, baseBranch: string): Promise<RebaseResult> {
    const result = await git(["rebase", `origin/${baseBranch}`], workDir);
    if (result.exitCode === 0) {
      return { success: true, conflicts: [], output: result.stdout };
    }

    const conflicts: string[] = [];
    const statusResult = await git(["status", "--porcelain"], workDir);
    if (statusResult.exitCode === 0) {
      for (const line of statusResult.stdout.split("\n")) {
        const trimmed = line.trim();
        if (trimmed.startsWith("UU") || trimmed.startsWith("AA") || trimmed.startsWith("DU")) {
          conflicts.push(trimmed.slice(3));
        }
      }
    }

    await git(["rebase", "--abort"], workDir).catch(() => {});

    return { success: false, conflicts, output: result.stderr || result.stdout };
  }

  static async diffStat(workDir: string, baseBranch: string): Promise<DiffStat> {
    const result = await git(["diff", "--stat", `origin/${baseBranch}`, "HEAD"], workDir);
    const files: DiffFile[] = [];
    let totalAdditions = 0;
    let totalDeletions = 0;

    if (result.exitCode === 0 && result.stdout) {
      const lines = result.stdout.split("\n");
      for (const line of lines) {
        const match = line.match(/^\s*(.+?)\s+\|\s+(\d+)\s+([+-]+)/);
        if (match) {
          const filePath = match[1]!.trim();
          const additions = (match[3]!.match(/\+/g) || []).length;
          const deletions = (match[3]!.match(/-/g) || []).length;
          totalAdditions += additions;
          totalDeletions += deletions;
          files.push({ path: filePath, additions, deletions, content: "" });
        }
      }
    }

    const contentResult = await git(["diff", `origin/${baseBranch}`, "HEAD"], workDir);
    if (contentResult.exitCode === 0 && contentResult.stdout) {
      const diffChunks = contentResult.stdout.split(/^diff --git a\//m).slice(1);
      for (const chunk of diffChunks) {
        const filePath = chunk.split(/\n/)[0]?.replace(/^b\/.*$/, "").trim() || chunk.split(/\s/)[0]?.trim() || "";
        const existing = files.find((f) => filePath.endsWith(f.path) || f.path.endsWith(filePath));
        if (existing) {
          existing.content = `diff --git a/${chunk}`;
        }
      }
    }

    return { files, totalAdditions, totalDeletions };
  }

  static async push(workDir: string, remote: string, branch: string): Promise<GitResult> {
    return git(["push", remote, branch], workDir, 120_000);
  }

  static async status(workDir: string): Promise<GitStatus> {
    const result = await git(["status", "--porcelain", "--branch"], workDir);
    if (result.exitCode !== 0) {
      return { branch: "", clean: false, staged: [], unstaged: [], untracked: [] };
    }

    const lines = result.stdout.split("\n");
    let branch = "";
    const staged: string[] = [];
    const unstaged: string[] = [];
    const untracked: string[] = [];

    for (const line of lines) {
      if (line.startsWith("## ")) {
        const branchMatch = line.match(/^##\s+(\S+)/);
        if (branchMatch) branch = branchMatch[1]!.replace(/\.\.\..*$/, "");
        continue;
      }
      if (line.length < 4) continue;

      const index = line[0];
      const workTree = line[1];
      const filePath = line.slice(3);

      if (index === "?") {
        untracked.push(filePath);
      } else if (index !== " " && index !== "?") {
        staged.push(filePath);
      } else if (workTree !== " ") {
        unstaged.push(filePath);
      }
    }

    return { branch, clean: staged.length === 0 && unstaged.length === 0 && untracked.length === 0, staged, unstaged, untracked };
  }

  static async copyUserIdentity(sourceDir: string, targetDir: string): Promise<void> {
    try {
      const nameResult = await git(["config", "user.name"], sourceDir);
      const emailResult = await git(["config", "user.email"], sourceDir);

      if (nameResult.exitCode === 0 && nameResult.stdout.trim()) {
        await git(["config", "user.name", nameResult.stdout.trim()], targetDir);
      }
      if (emailResult.exitCode === 0 && emailResult.stdout.trim()) {
        await git(["config", "user.email", emailResult.stdout.trim()], targetDir);
      }
    } catch {
      // identity copy is best-effort
    }
  }

  static async createBareRepo(dir: string): Promise<GitResult> {
    await fs.mkdir(path.dirname(dir), { recursive: true });
    return git(["init", "--bare", dir], process.cwd());
  }

  static async addRemote(workDir: string, name: string, url: string): Promise<GitResult> {
    const existing = await git(["remote"], workDir);
    if (existing.exitCode === 0 && existing.stdout.split("\n").includes(name)) {
      return git(["remote", "set-url", name, url], workDir);
    }
    return git(["remote", "add", name, url], workDir);
  }

  static async removeRemote(workDir: string, name: string): Promise<GitResult> {
    return git(["remote", "remove", name], workDir);
  }

  static async currentBranch(workDir: string): Promise<string> {
    const result = await git(["rev-parse", "--abbrev-ref", "HEAD"], workDir);
    return result.exitCode === 0 ? result.stdout.trim() : "";
  }

  static async commitExists(workDir: string, sha: string): Promise<boolean> {
    const result = await git(["cat-file", "-t", sha], workDir);
    return result.exitCode === 0;
  }

  static async fetchRemoteBranch(workDir: string, remote: string, branch: string): Promise<GitResult> {
    return git(["fetch", remote, branch], workDir, 60_000);
  }

  static async headSha(workDir: string): Promise<string> {
    const result = await git(["rev-parse", "HEAD"], workDir);
    return result.exitCode === 0 ? result.stdout.trim() : "";
  }

  static async logOneline(workDir: string, count: number = 10): Promise<string> {
    const result = await git(["log", `--oneline`, `-n`, String(count)], workDir);
    return result.exitCode === 0 ? result.stdout.trim() : "";
  }
}
