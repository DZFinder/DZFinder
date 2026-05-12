import * as fs from "fs/promises";
import * as path from "path";

export type PermissionLevel = "ask_always" | "ask_once" | "allow" | "deny";

/**
 * Manages tool execution permissions to ensure safety and user control.
 * Mimics the granular permission ledger from Claude Code CLI.
 */
export class PermissionManager {
  private static ledgerPath = path.resolve(process.cwd(), "data/permissions.json");
  private static ledger: Record<string, PermissionLevel> | null = null;

  // Default fallbacks based on tool danger level
  private static defaultPermissions: Record<string, PermissionLevel> = {
    "search_knowledge_base": "allow", // Safe read-only
    "manageSkill": "ask_once",        // Potentially alters agent behavior
    "execute_python": "ask_always",   // High risk code execution
  };

  private static async loadLedger(): Promise<void> {
    if (this.ledger) return;

    try {
      const data = await fs.readFile(this.ledgerPath, "utf-8");
      this.ledger = JSON.parse(data);
    } catch {
      // If file doesn't exist, start with an empty ledger
      this.ledger = {};
    }
  }

  private static async saveLedger(): Promise<void> {
    if (!this.ledger) return;
    try {
      await fs.mkdir(path.dirname(this.ledgerPath), { recursive: true });
      await fs.writeFile(this.ledgerPath, JSON.stringify(this.ledger, null, 2), "utf-8");
    } catch (err) {
      console.error("[PermissionManager] Failed to save ledger:", err);
    }
  }

  /**
   * Checks if a tool is allowed to run automatically, or if it needs user prompting/is denied.
   */
  static async checkPermission(toolName: string): Promise<{
    status: "granted" | "denied" | "requires_prompt",
    level: PermissionLevel
  }> {
    await this.loadLedger();

    const level = this.ledger![toolName] ?? this.defaultPermissions[toolName] ?? "ask_always";

    if (level === "allow") return { status: "granted", level };
    if (level === "deny") return { status: "denied", level };
    
    // "ask_once" or "ask_always" requires a prompt
    return { status: "requires_prompt", level };
  }

  /**
   * Updates the permission ledger based on user's choice.
   */
  static async updatePermission(toolName: string, newLevel: PermissionLevel): Promise<void> {
    await this.loadLedger();
    this.ledger![toolName] = newLevel;
    await this.saveLedger();
  }
}
