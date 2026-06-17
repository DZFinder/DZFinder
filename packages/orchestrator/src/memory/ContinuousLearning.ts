import type { HookRegistration, HookContext } from "../hooks/HookManager.ts";
import type { MemoryManager } from "./MemoryManager.ts";
import type { PatternRecord } from "./MemoryStructure.ts";

interface LearningConfig {
  minFrequencyForSkill: number;
  errorPatternThreshold: number;
  correctionDetectionEnabled: boolean;
  workflowDetectionEnabled: boolean;
  logEnabled: boolean;
}

const DEFAULT_CONFIG: LearningConfig = {
  minFrequencyForSkill: 3,
  errorPatternThreshold: 2,
  correctionDetectionEnabled: true,
  workflowDetectionEnabled: true,
  logEnabled: false,
};

export class ContinuousLearning {
  private memoryManager: MemoryManager;
  private config: LearningConfig;
  private sessionBuffer: InteractionBuffer[] = [];

  constructor(memoryManager: MemoryManager, config?: Partial<LearningConfig>) {
    this.memoryManager = memoryManager;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  private log(message: string, data?: any): void {
    if (this.config.logEnabled) {
      console.log(`[ContinuousLearning] ${message}`, data ?? "");
    }
  }

  analyzeInteraction(ctx: HookContext): void {
    this.log("Analyzing interaction", { agentId: ctx.agentId, sessionId: ctx.sessionId });
    const { messages, output, agentId } = ctx;
    if (!messages || !output) return;

    const lastUserMsg = messages.filter((m) => m.role === "user").pop();
    if (!lastUserMsg) return;

    const userContent = typeof lastUserMsg.content === "string"
      ? lastUserMsg.content
      : "";

    this.sessionBuffer.push({
      timestamp: ctx.timestamp,
      intent: (ctx.metadata?.intent as string) || "unknown",
      input: userContent.slice(0, 500),
      output: output.slice(0, 500),
      agentId: agentId || "unknown",
    });

    if (this.sessionBuffer.length > 20) {
      this.sessionBuffer.shift();
    }

    this.detectErrorPatterns(userContent, output);

    if (this.config.correctionDetectionEnabled) {
      this.detectCorrections(userContent);
    }

    if (this.config.workflowDetectionEnabled && this.sessionBuffer.length >= 3) {
      this.detectWorkflowPatterns();
    }
  }

  private detectErrorPatterns(input: string, output: string): void {
    const errorIndicators = [
      /error/i,
      /failed/i,
      /exception/i,
      /cannot/i,
      /unable to/i,
      /not found/i,
      /invalid/i,
    ];

    for (const pattern of errorIndicators) {
      if (pattern.test(output) && !pattern.test(input)) {
        const match = output.match(new RegExp(".{0,50}" + pattern.source + ".{0,50}", "i"));
        if (match) {
          this.memoryManager.getStorage().recordPattern({
            pattern: "Error: " + match[0].trim().slice(0, 100),
            frequency: 1,
            lastSeen: Date.now(),
            category: "error",
            context: input.slice(0, 200),
          }).catch(() => {});
        }
      }
    }
  }

  private detectCorrections(input: string): void {
    const correctionIndicators = [
      /no,?\s+(I\s+)?(meant|want)/i,
      /actually/i,
      /instead/i,
      /not\s+that/i,
      /wrong/i,
      /fix\s+that/i,
      /try\s+again/i,
      /that's\s+not/i,
    ];

    for (const pattern of correctionIndicators) {
      if (pattern.test(input)) {
        const prev = this.sessionBuffer[this.sessionBuffer.length - 2];
        if (prev) {
          this.memoryManager.getStorage().recordPattern({
            pattern: "Correction needed for: " + prev.intent,
            frequency: 1,
            lastSeen: Date.now(),
            category: "correction",
            context: "User said: " + input.slice(0, 100) + " | Previous: " + prev.input.slice(0, 100),
          }).catch(() => {});
        }
        break;
      }
    }
  }

  private detectWorkflowPatterns(): void {
    const recent = this.sessionBuffer.slice(-5);
    const intentSequence = recent.map((i) => i.intent).join(" -> ");

    if (this.sessionBuffer.length >= 6) {
      const older = this.sessionBuffer.slice(-10, -5);
      const olderSequence = older.map((i) => i.intent).join(" -> ");

      if (intentSequence === olderSequence) {
        this.memoryManager.getStorage().recordPattern({
          pattern: "Workflow: " + intentSequence,
          frequency: 1,
          lastSeen: Date.now(),
          category: "workflow",
        }).catch(() => {});
      }
    }
  }

  suggestSkillsFromPatterns(): SkillSuggestion[] {
    const patterns = this.memoryManager.getStorage().getFrequentPatterns(undefined, 50);
    const suggestions: SkillSuggestion[] = [];

    const byCategory = new Map<string, PatternRecord[]>();
    for (const p of patterns) {
      if (p.frequency >= this.config.minFrequencyForSkill) {
        const cat = p.category;
        if (!byCategory.has(cat)) byCategory.set(cat, []);
        byCategory.get(cat)!.push(p);
      }
    }

    const errors = byCategory.get("error") || [];
    if (errors.length >= this.config.errorPatternThreshold) {
      const commonErrors = errors.slice(0, 5).map((e) => e.pattern);
      suggestions.push({
        type: "defensive-coding",
        name: "error-prevention",
        description: "Skill to prevent common errors",
        basedOn: commonErrors,
        confidence: Math.min(0.9, errors.length * 0.1),
      });
    }

    const workflows = byCategory.get("workflow") || [];
    for (const wf of workflows.slice(0, 3)) {
      suggestions.push({
        type: "automation",
        name: "workflow-" + wf.id.slice(-6),
        description: "Automate: " + wf.pattern,
        basedOn: [wf.pattern],
        confidence: Math.min(0.8, wf.frequency * 0.15),
      });
    }

    const corrections = byCategory.get("correction") || [];
    if (corrections.length >= 2) {
      suggestions.push({
        type: "clarification",
        name: "intent-clarification",
        description: "Ask clarifying questions for ambiguous requests",
        basedOn: corrections.slice(0, 3).map((c) => c.context || c.pattern),
        confidence: Math.min(0.7, corrections.length * 0.1),
      });
    }

    return suggestions;
  }

  createHooks(): HookRegistration[] {
    return [
      {
        id: "learning-post-generate",
        event: "post:generate",
        priority: 60,
        handler: (ctx: HookContext) => {
          this.analyzeInteraction(ctx);
        },
      },
      {
        id: "learning-session-end",
        event: "session:end",
        priority: 80,
        handler: (ctx: HookContext) => {
          this.log("Session ended, clearing buffer", { sessionId: ctx.sessionId, bufferSize: this.sessionBuffer.length });
          this.sessionBuffer = [];
        },
      },
    ];
  }

  getStats(): LearningStats {
    const patterns = this.memoryManager.getStorage().getFrequentPatterns();
    const byCategory = new Map<string, number>();

    for (const p of patterns) {
      const count = byCategory.get(p.category) || 0;
      byCategory.set(p.category, count + 1);
    }

    return {
      totalPatterns: patterns.length,
      byCategory: Object.fromEntries(byCategory),
      topPatterns: patterns.slice(0, 5).map((p) => ({
        pattern: p.pattern,
        frequency: p.frequency,
        category: p.category,
      })),
      suggestions: this.suggestSkillsFromPatterns(),
    };
  }
}

interface InteractionBuffer {
  timestamp: number;
  intent: string;
  input: string;
  output: string;
  agentId: string;
}

interface SkillSuggestion {
  type: "defensive-coding" | "automation" | "clarification" | "optimization";
  name: string;
  description: string;
  basedOn: string[];
  confidence: number;
}

interface LearningStats {
  totalPatterns: number;
  byCategory: Record<string, number>;
  topPatterns: { pattern: string; frequency: number; category: string }[];
  suggestions: SkillSuggestion[];
}

export type { LearningConfig, SkillSuggestion, LearningStats };
