import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import * as crypto from "crypto";
import { GitOperations } from "./GitOperations.ts";
import { repoDir as getGateRepoDir } from "./WorktreeManager.ts";

export interface GateInitResult {
  repoId: string;
  bareRepoPath: string;
  remoteUrl: string;
  originUrl: string;
}

const POST_RECEIVE_HOOK = `#!/bin/sh
# AgentiX Git Quality Gate — post-receive hook
while read oldrev newrev refname; do
  branch=$(echo "$refname" | sed 's|refs/heads/||')
  curl -s -X POST http://localhost:3001/api/pipeline/push \\
    -H "Content-Type: application/json" \\
    -d "{\\"branch\\":\\"$branch\\",\\"oldSha\\":\\"$oldrev\\",\\"newSha\\":\\"$newrev\\"}" &
done
`;

export class GitProxy {
  async init(repoDir: string): Promise<GateInitResult> {
    const repoId = crypto.createHash("sha256").update(repoDir).digest("hex").slice(0, 12);
    const barePath = getGateRepoDir(repoId);

    await fs.mkdir(path.dirname(barePath), { recursive: true });

    const bareExists = await fs.stat(barePath).catch(() => null);
    if (!bareExists) {
      const result = await GitOperations.createBareRepo(barePath);
      if (result.exitCode !== 0) {
        throw new Error(`Failed to create bare repo: ${result.stderr}`);
      }
    }

    const hookPath = path.join(barePath, "hooks", "post-receive");
    await fs.mkdir(path.dirname(hookPath), { recursive: true });
    await fs.writeFile(hookPath, POST_RECEIVE_HOOK, "utf-8");
    await fs.chmod(hookPath, 0o755).catch(() => {});

    const remoteUrl = barePath;
    await GitOperations.addRemote(repoDir, "no-mistakes", remoteUrl);

    let originUrl = "";
    const remoteResult = await GitOperations.addRemote(repoDir, "origin", remoteUrl).catch(() => null);
    const originCheck = await (async () => {
      try {
        const { execFile } = await import("child_process");
        return new Promise<string>((resolve) => {
          execFile("git", ["remote", "get-url", "origin"], { cwd: repoDir }, (err, stdout) => {
            resolve(!err && stdout ? stdout.trim() : "");
          });
        });
      } catch {
        return "";
      }
    })();
    originUrl = originCheck;

    return { repoId, bareRepoPath: barePath, remoteUrl, originUrl };
  }

  async eject(repoDir: string): Promise<void> {
    await GitOperations.removeRemote(repoDir, "no-mistakes").catch(() => {});

    try {
      const { execFile } = await import("child_process");
      const repoId = crypto.createHash("sha256").update(repoDir).digest("hex").slice(0, 12);
      const barePath = getGateRepoDir(repoId);
      await fs.rm(barePath, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }
  }

  async handlePush(bareRepoDir: string, branch: string, oldSha: string, newSha: string): Promise<void> {
    // This will be wired to the daemon in Phase 4.
    // For now it validates the push and returns.
    const exists = await GitOperations.commitExists(bareRepoDir, newSha);
    if (!exists) {
      throw new Error(`Commit ${newSha.slice(0, 8)} not found in gate repo`);
    }
  }
}
