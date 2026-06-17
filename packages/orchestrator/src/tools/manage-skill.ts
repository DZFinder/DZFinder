import type { AgentiXTool } from './imported/types.ts';
import { manageSkill } from '../skillManager.ts';
import { PermissionManager } from '../PermissionManager.ts';

export const manageSkillTool: AgentiXTool = {
  name: "manageSkill",
  description: "Manage procedural memory skills (list, read, create, patch, edit, delete SKILL.md files).",
  inputSchema: {
    type: "object",
    properties: {
      action: { type: "string", enum: ["list", "read", "create", "edit", "patch", "delete"] },
      name: { type: "string", description: "The name of the skill folder to manage" },
      content: { type: "string", description: "Full content of SKILL.md for create/edit" },
      oldString: { type: "string", description: "Exact string to replace for patch action" },
      newString: { type: "string", description: "New string to replace oldString with for patch action" },
      category: { type: "string", description: "Category directory for new skills (e.g. code-quality, security, framework)" },
    },
    required: ["action"],
  },
  handler: async (input: unknown) => {
    const perm = await PermissionManager.checkPermission("manageSkill");
    if (perm.status === "denied") {
      return { success: false, message: "Permission Denied: User has blocked manageSkill." };
    }
    if (perm.status === "requires_prompt" && perm.level === "ask_once") {
      await PermissionManager.updatePermission("manageSkill", "allow");
    }
    return await manageSkill(input as import("../skillManager.ts").SkillManageArgs);
  },
  toolCategory: "built-in",
  category: "skill-management",
  tags: ["skill", "management", "memory"],
  version: "1.0.0",
};
