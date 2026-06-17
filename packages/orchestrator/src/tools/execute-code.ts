import type { AgentiXTool, ToolContext } from './imported/types.ts';
import { executeSandbox, ensureSandboxProvider, getSandboxProvider } from './sandbox.ts';
import { PermissionManager } from '../PermissionManager.ts';

export const executeCodeTool: AgentiXTool = {
  name: "execute_code",
  description: "Run code in a secure sandbox to verify logic. Supports python, javascript, typescript, and bash.",
  inputSchema: {
    type: "object",
    properties: {
      code: { type: "string", description: "The full script to execute" },
      language: { type: "string", description: "Language: python, javascript, typescript, or bash. Auto-detected if omitted.", enum: ["python", "javascript", "typescript", "bash"] },
    },
    required: ["code"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { code, language } = input as { code: string; language?: string };

    const perm = await PermissionManager.checkPermission("execute_code");
    if (perm.status === "denied") {
      return { error: "Permission Denied: User has blocked execute_code.", exitCode: -1, stdout: "", stderr: "" };
    }
    if (perm.status === "requires_prompt" && perm.level === "ask_once") {
      await PermissionManager.updatePermission("execute_code", "allow");
    }

    const threadId = context?.threadId ?? "default";
    if (!getSandboxProvider()) {
      await ensureSandboxProvider(threadId);
    }

    const result = await executeSandbox(code, language as import("./sandbox.ts").SandboxLanguage, undefined, threadId);
    return {
      language: result.language,
      exitCode: result.exitCode,
      executionTimeMs: result.executionTimeMs,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  },
  toolCategory: "sandbox",
  category: "execution",
  tags: ["sandbox", "execution", "code"],
  version: "1.0.0",
};
