import * as fs from 'fs/promises';
import * as path from 'path';

export interface SkillManageArgs {
  action: 'create' | 'edit' | 'patch' | 'delete';
  name: string;
  content?: string;
  oldString?: string;
  newString?: string;
}

const SKILLS_DIR = path.join(process.cwd(), 'data', 'Knowledge_base', 'skills');

/**
 * Agent-managed Skill Creation & Editing. 
 * Allows the agent to create, update, and delete its own procedural memory.
 */
export async function manageSkill(args: SkillManageArgs): Promise<{ success: boolean; message: string }> {
  await fs.mkdir(SKILLS_DIR, { recursive: true });
  
  const skillDir = path.join(SKILLS_DIR, args.name);
  const skillFile = path.join(skillDir, 'SKILL.md');

  try {
    switch (args.action) {
      case 'create':
        if (!args.content) throw new Error("Content is required for 'create'");
        await fs.mkdir(skillDir, { recursive: true });
        
        // Prevent overwriting existing skill
        try {
          await fs.access(skillFile);
          throw new Error(`Skill ${args.name} already exists.`);
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }

        await fs.writeFile(skillFile, args.content, 'utf-8');
        return { success: true, message: `Skill ${args.name} created successfully.` };

      case 'edit':
        if (!args.content) throw new Error("Content is required for 'edit'");
        await fs.writeFile(skillFile, args.content, 'utf-8');
        return { success: true, message: `Skill ${args.name} edited successfully.` };

      case 'patch':
        if (!args.oldString || args.newString === undefined) {
          throw new Error("oldString and newString are required for 'patch'");
        }
        let content = await fs.readFile(skillFile, 'utf-8');
        if (!content.includes(args.oldString)) {
          throw new Error("oldString not found in skill content.");
        }
        content = content.replace(args.oldString, args.newString);
        await fs.writeFile(skillFile, content, 'utf-8');
        return { success: true, message: `Skill ${args.name} patched successfully.` };

      case 'delete':
        await fs.rm(skillDir, { recursive: true, force: true });
        return { success: true, message: `Skill ${args.name} deleted successfully.` };

      default:
        throw new Error(`Unknown action: ${args.action}`);
    }
  } catch (error) {
    return { success: false, message: `Failed to ${args.action} skill: ${error}` };
  }
}
