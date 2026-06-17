import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { GitOperations } from "./GitOperations.ts";

export interface WorktreeInfo {
  workDir: string;
  bareRepoDir: string;
  runId: string;
  branch: string;
}

function gateRoot(): string {
  return path.join(os.homedir(), ".agentix", "gate");
}

export function repoDir(repoId: string): string {
  return path.join(gateRoot(), "repos", `${repoId}.git`);
}

export function worktreeDir(repoId: string, runId: string): string {
  return path.join(gateRoot(), "worktrees", repoId, runId);
}

export class WorktreeManager {
  private activeWorktrees: Map<string, WorktreeInfo> = new Map();

  async create(opts: {
    repoId: string;
    runId: string;
    branch: string;
    headSha: string;
    sourceDir: string;
    baseBranch: string;
  }): Promise<WorktreeInfo> {
    const bareDir = repoDir(opts.repoId);
    const wtDir = worktreeDir(opts.repoId, opts.runId);

    await fs.mkdir(path.dirname(wtDir), { recursive: true });

    const addResult = await GitOperations.worktreeAdd(bareDir, wtDir, opts.headSha);
    if (addResult.exitCode !== 0) {
      throw new Error(`Failed to create worktree: ${addResult.stderr}`);
    }

    await GitOperations.copyUserIdentity(opts.sourceDir, wtDir);

    try {
      await GitOperations.fetchRemoteBranch(wtDir, "origin", opts.baseBranch);
    } catch {
      // fetch failure is non-fatal
    }

    const info: WorktreeInfo = {
      workDir: wtDir,
      bareRepoDir: bareDir,
      runId: opts.runId,
      branch: opts.branch,
    };
    this.activeWorktrees.set(opts.runId, info);
    return info;
  }

  async remove(runId: string): Promise<void> {
    const info = this.activeWorktrees.get(runId);
    if (!info) return;

    await GitOperations.worktreeRemove(info.bareRepoDir, info.workDir).catch(() => {});
    this.activeWorktrees.delete(runId);
  }

  async recoverOrphanedWorktrees(): Promise<string[]> {
    const root = path.join(gateRoot(), "worktrees");
    const recovered: string[] = [];

    try {
      const repoDirs = await fs.readdir(root);
      for (const repoId of repoDirs) {
        const repoPath = path.join(root, repoId);
        const stat = await fs.stat(repoPath).catch(() => null);
        if (!stat?.isDirectory()) continue;

        const runDirs = await fs.readdir(repoPath);
        for (const runId of runDirs) {
          const runPath = path.join(repoPath, runId);
          const runStat = await fs.stat(runPath).catch(() => null);
          if (!runStat?.isDirectory()) continue;

          if (!this.activeWorktrees.has(runId)) {
            await fs.rm(runPath, { recursive: true, force: true }).catch(() => {});
            const bareDir = repoDir(repoId);
            await GitOperations.worktreeRemove(bareDir, runPath).catch(() => {});
            recovered.push(runId);
          }
        }
      }
    } catch {
      // gate root doesn't exist yet — nothing to recover
    }

    return recovered;
  }

  get(runId: string): WorktreeInfo | undefined {
    return this.activeWorktrees.get(runId);
  }
}
