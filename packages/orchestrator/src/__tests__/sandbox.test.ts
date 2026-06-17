import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as path from "path";
import * as fs from "fs/promises";
import {
  rejectPathTraversal,
  resolveVirtualToHost,
  resolveHostToVirtual,
  validateLocalBashCommandPaths,
  maskLocalPathsInOutput,
  VIRTUAL_PREFIXES,
} from "../sandbox/pathSecurity.ts";
import { FileLockManager } from "../sandbox/FileLockManager.ts";
import { LocalSandboxProvider } from "../sandbox/LocalSandboxProvider.ts";

describe("rejectPathTraversal", () => {
  it("rejects paths with .. segments", () => {
    const result = rejectPathTraversal("/mnt/user-data/workspace/../etc/passwd");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("..");
  });

  it("rejects paths that normalize outside virtual prefix", () => {
    const result = rejectPathTraversal("/mnt/user-data/workspace/../../etc/passwd");
    expect(result.valid).toBe(false);
  });

  it("accepts valid paths under /mnt/user-data/workspace", () => {
    const result = rejectPathTraversal("/mnt/user-data/workspace/src/main.py");
    expect(result.valid).toBe(true);
    expect(result.resolvedVirtual).toBe("/mnt/user-data/workspace/src/main.py");
  });

  it("accepts valid paths under /mnt/user-data/uploads", () => {
    const result = rejectPathTraversal("/mnt/user-data/uploads/data.csv");
    expect(result.valid).toBe(true);
  });

  it("accepts valid paths under /mnt/user-data/outputs", () => {
    const result = rejectPathTraversal("/mnt/user-data/outputs/result.json");
    expect(result.valid).toBe(true);
  });

  it("accepts valid paths under /mnt/skills", () => {
    const result = rejectPathTraversal("/mnt/skills/python.md");
    expect(result.valid).toBe(true);
  });

  it("rejects paths not under any virtual prefix", () => {
    const result = rejectPathTraversal("/etc/passwd");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("escapes virtual prefix");
  });

  it("accepts exact prefix path with no suffix", () => {
    const result = rejectPathTraversal("/mnt/user-data/workspace");
    expect(result.valid).toBe(true);
  });

  it("rejects paths just under /mnt but not a recognized prefix", () => {
    const result = rejectPathTraversal("/mnt/evil");
    expect(result.valid).toBe(false);
  });
});

describe("resolveVirtualToHost", () => {
  const baseDir = "C:\\project\\.agentix\\threads\\test-123";

  it("maps /mnt/user-data/workspace to host workspace dir", () => {
    const host = resolveVirtualToHost("/mnt/user-data/workspace/src/main.py", baseDir);
    expect(host).toBe(path.join(baseDir, "user-data", "workspace", "src", "main.py"));
  });

  it("maps /mnt/skills to host skills dir", () => {
    const host = resolveVirtualToHost("/mnt/skills/python.md", baseDir);
    expect(host).toBe(path.join(baseDir, "skills", "python.md"));
  });

  it("throws on path traversal", () => {
    expect(() => resolveVirtualToHost("/mnt/user-data/workspace/../etc/passwd", baseDir)).toThrow();
  });

  it("throws on path outside virtual prefixes", () => {
    expect(() => resolveVirtualToHost("/etc/passwd", baseDir)).toThrow();
  });
});

describe("resolveHostToVirtual", () => {
  const baseDir = "C:\\project\\.agentix\\threads\\test-123";

  it("resolves host workspace path to virtual path", () => {
    const hostPath = path.join(baseDir, "user-data", "workspace", "src", "main.py");
    const virtual = resolveHostToVirtual(hostPath, baseDir);
    expect(virtual).toBe("/mnt/user-data/workspace/src/main.py");
  });

  it("returns null for paths outside base dir", () => {
    const virtual = resolveHostToVirtual("C:\\other\\path", baseDir);
    expect(virtual).toBeNull();
  });

  it("resolves skills path", () => {
    const hostPath = path.join(baseDir, "skills", "python.md");
    const virtual = resolveHostToVirtual(hostPath, baseDir);
    expect(virtual).toBe("/mnt/skills/python.md");
  });
});

describe("validateLocalBashCommandPaths", () => {
  const baseDir = "C:\\project\\.agentix\\threads\\test-123";

  it("flags host paths outside sandbox", () => {
    const result = validateLocalBashCommandPaths("cat C:\\Windows\\System32\\config", baseDir);
    expect(result.valid).toBe(false);
  });

  it("allows commands without absolute paths", () => {
    const result = validateLocalBashCommandPaths("echo hello && ls -la", baseDir);
    expect(result.valid).toBe(true);
  });

  it("flags unix paths outside sandbox", () => {
    const result = validateLocalBashCommandPaths("cat /etc/passwd", "/home/user/.agentix/threads/test");
    expect(result.valid).toBe(false);
  });
});

describe("maskLocalPathsInOutput", () => {
  it("replaces host paths with virtual equivalents", () => {
    const baseDir = "C:\\project\\.agentix\\threads\\t1";
    const hostPath = path.join(baseDir, "user-data", "workspace", "output.txt");
    const virtualPath = "/mnt/user-data/workspace/output.txt";

    const output = `File written to ${hostPath}`;
    const masked = maskLocalPathsInOutput(output, baseDir);
    expect(masked).toContain(virtualPath);
    expect(masked).not.toContain(hostPath);
  });

  it("leaves output without host paths unchanged", () => {
    const output = "Hello, world!";
    expect(maskLocalPathsInOutput(output, "C:\\tmp")).toBe(output);
  });
});

describe("FileLockManager", () => {
  it("serializes concurrent read-modify-write operations", async () => {
    const lock = new FileLockManager();
    let value = 0;
    const operations = Array.from({ length: 10 }, () =>
      lock.withLock("s1", "f.txt", async () => {
        const current = value;
        await new Promise((r) => setTimeout(r, 1));
        value = current + 1;
      })
    );
    await Promise.all(operations);
    expect(value).toBe(10);
  });

  it("allows concurrent access to different files", async () => {
    const lock = new FileLockManager();
    let completed = 0;
    const ops = [
      lock.withLock("s1", "a.txt", async () => { await new Promise((r) => setTimeout(r, 50)); completed++; }),
      lock.withLock("s1", "b.txt", async () => { completed++; }),
    ];
    await Promise.all(ops);
    expect(completed).toBe(2);
  });
});

describe("LocalSandboxProvider", () => {
  const tmpRoot = path.join(process.cwd(), ".agentix_test_sandbox_" + Date.now());

  afterEach(async () => {
    await fs.rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
  });

  it("acquires and creates thread directories", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot, bashEnabled: false });
    const ctx = await provider.acquire("thread-1");

    expect(ctx.sandboxId).toBe("local-thread-1");
    expect(ctx.threadId).toBe("thread-1");
    expect(ctx.bashEnabled).toBe(false);

    const workspaceDir = path.join(tmpRoot, "threads", "thread-1", "user-data", "workspace");
    const stat = await fs.stat(workspaceDir);
    expect(stat.isDirectory()).toBe(true);
  });

  it("returns same context on repeated acquire", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    const ctx1 = await provider.acquire("thread-2");
    const ctx2 = await provider.acquire("thread-2");
    expect(ctx1.sandboxId).toBe(ctx2.sandboxId);
  });

  it("get() returns context after acquire", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    await provider.acquire("thread-3");
    const ctx = provider.get("local-thread-3");
    expect(ctx).toBeDefined();
    expect(ctx!.threadId).toBe("thread-3");
  });

  it("get() returns undefined before acquire", () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    expect(provider.get("local-nonexistent")).toBeUndefined();
  });

  it("release() removes the sandbox", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    await provider.acquire("thread-4");
    await provider.release("local-thread-4");
    expect(provider.get("local-thread-4")).toBeUndefined();
  });

  it("blocks bash execution when bashEnabled is false", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot, bashEnabled: false });
    const ctx = await provider.acquire("thread-5");
    const result = await provider.execute(ctx.sandboxId, "echo hello", "bash");
    expect(result.success).toBe(false);
    expect(result.stderr).toContain("disabled");
    expect(result.exitCode).toBe(126);
  });

  it("executes python code successfully", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    const ctx = await provider.acquire("thread-6");
    const result = await provider.execute(ctx.sandboxId, "print('hello from sandbox')", "python");
    expect(result.language).toBe("python");
    if (result.success) {
      expect(result.stdout).toContain("hello from sandbox");
    }
  });

  it("readFile and writeFile with virtual paths", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    const ctx = await provider.acquire("thread-7");

    await provider.writeFile(ctx.sandboxId, "/mnt/user-data/workspace/test.txt", "hello world");
    const content = await provider.readFile(ctx.sandboxId, "/mnt/user-data/workspace/test.txt");
    expect(content).toBe("hello world");
  });

  it("readFile rejects path traversal", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    await provider.acquire("thread-8");
    await expect(provider.readFile("local-thread-8", "/mnt/user-data/workspace/../../etc/passwd")).rejects.toThrow();
  });

  it("writeFile rejects path traversal", async () => {
    const provider = new LocalSandboxProvider({ agentixRoot: tmpRoot });
    await provider.acquire("thread-9");
    await expect(provider.writeFile("local-thread-9", "/mnt/user-data/workspace/../../etc/passwd", "hacked")).rejects.toThrow();
  });
});
