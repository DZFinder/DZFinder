import { CoreWorkflowMiddleware, type BeforeAgentResult } from "../CoreWorkflowMiddleware.ts";
import type { MiddlewareContext } from "../AgentMiddleware.ts";
import { PipelineState, type TaskComplexity } from "../PipelineState.ts";

const YOLO_TRIGGERS = ["yolo", "yolomode", "yolo mode", "just go", "just do it", "go for it", "skip the questions", "don't ask", "auto-pick", "you decide"];

const CODE_INTENTS = new Set(["CODE_GENERATION", "CODE_EXECUTION", "CODE_REVIEW", "SECURITY_AUDIT", "TEST_GENERATION"]);
const DOC_INTENTS = new Set(["DOCUMENT_ANALYSIS", "SUMMARIZATION"]);
const BATTERY_INTENTS = new Set(["BATTERY_CELL_PROCEDURE", "ECM_SIMULATION", "MACCOR_SCRIPT", "CELL_MODULE_INVENTORY"]);
const DEVOPS_INTENTS = new Set(["GITHUB_ANALYSIS"]);
const RESEARCH_INTENTS = new Set(["GENERAL_CHAT"]);
const PLATFORM_INTENTS = new Set(["SKILL_MANAGEMENT"]);

const ACTION_KEYWORDS = ["create", "build", "add", "implement", "integrate", "develop", "write", "generate", "design", "refactor", "migrate", "set up", "configure", "install", "deploy"];

export class ActivationMiddleware extends CoreWorkflowMiddleware {
  readonly name = "core-activation";
  readonly phaseName = "activation";
  readonly hook = "before_agent" as const;

  async beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult> {
    const lastUserMsg = this.getLastUserMessage(ctx);
    if (!lastUserMsg) return { directives: [], blocked: false };

    state.yoloMode = this.detectYoloMode(lastUserMsg);
    state.intent = ctx.intent ?? null;
    state.domain = this.classifyDomain(ctx.intent);

    const complexity = this.assessComplexity(ctx, lastUserMsg);
    state.complexity = complexity;

    const applicableSkills = this.determineApplicableSkills(ctx, lastUserMsg, complexity);
    state.applicableSkills = applicableSkills;

    state.markPhase("activation", true);

    const directives: string[] = [];

    if (complexity === "trivial") {
      directives.push("This is a trivial task. No core-workflow pipeline steps are required. Handle directly.");
      return { directives, blocked: false };
    }

    directives.push(this.buildPipelineDirective(applicableSkills, complexity, state.yoloMode));

    if (state.yoloMode) {
      directives.push("YOLO MODE ACTIVE: Compress workflows but NEVER auto-pick labeled options A/B/C/D — the user must always choose. Completion-gate is never skipped.");
    }

    return { directives, blocked: false };
  }

  private getLastUserMessage(ctx: MiddlewareContext): string | null {
    const msg = [...ctx.request.messages].reverse().find((m) => m.role === "user");
    if (!msg) return null;
    return typeof msg.content === "string" ? msg.content : (msg.content as import("@agentix/inference").ChatMessageContentPart[]).filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n");
  }

  private detectYoloMode(message: string): boolean {
    const lower = message.toLowerCase();
    return YOLO_TRIGGERS.some((trigger) => lower.includes(trigger));
  }

  private classifyDomain(intent: string | null): string {
    if (!intent) return "research";
    if (CODE_INTENTS.has(intent)) return "code";
    if (DOC_INTENTS.has(intent)) return "document";
    if (BATTERY_INTENTS.has(intent)) return "battery";
    if (DEVOPS_INTENTS.has(intent)) return "devops";
    if (PLATFORM_INTENTS.has(intent)) return "platform";
    return "research";
  }

  private assessComplexity(ctx: MiddlewareContext, userMessage: string): TaskComplexity {
    if (ctx.intent && PLATFORM_INTENTS.has(ctx.intent)) return "simple";
    if (ctx.intent && RESEARCH_INTENTS.has(ctx.intent) && !this.isActionRequest(userMessage)) return "simple";

    const msgLen = userMessage.length;

    if (msgLen < 50 && !this.isActionRequest(userMessage)) return "trivial";

    const hasAction = this.isActionRequest(userMessage);
    const hasConstraints = /must|require|constraint|limit|cannot|should not|never/i.test(userMessage);
    const hasMultiStep = /and then|after that|also|additionally|plus|as well as/i.test(userMessage);

    if (hasAction && hasMultiStep) return "complex";
    if (hasAction && hasConstraints) return "moderate";
    if (hasAction) return "moderate";
    if (hasConstraints) return "simple";

    return "simple";
  }

  private isActionRequest(message: string): boolean {
    const lower = message.toLowerCase();
    return ACTION_KEYWORDS.some((kw) => lower.includes(kw));
  }

  private determineApplicableSkills(ctx: MiddlewareContext, userMessage: string, complexity: TaskComplexity): string[] {
    const skills: string[] = [];
    const isAction = this.isActionRequest(userMessage);
    const domain = this.classifyDomain(ctx.intent);

    if (complexity === "trivial") return skills;

    if (isAction || complexity === "moderate" || complexity === "complex") {
      if (complexity !== "simple" || isAction) {
        skills.push("rationale");
      }
    }

    if (isAction && (complexity === "moderate" || complexity === "complex")) {
      skills.push("intent-discovery");
    }

    if (isAction && (domain === "code" || domain === "battery" || domain === "devops") && complexity !== "simple") {
      skills.push("reference-engine");
    }

    if (complexity === "moderate" || complexity === "complex") {
      skills.push("completion-gate");
    }

    return skills;
  }

  private buildPipelineDirective(skills: string[], complexity: TaskComplexity, yoloMode: boolean): string {
    const skillList = skills.length > 0 ? skills.join(" → ") : "(none — handle directly)";
    const skillReadInstruction = skills.length > 0
      ? `\nBefore executing each workflow skill, call read_skill_file to load its full instructions. The available_skills list only shows summaries — you MUST read the full SKILL.md before following any skill.`
      : "";
    return `CORE-WORKFLOW PIPELINE (complexity: ${complexity}${yoloMode ? ", YOLO MODE" : ""})\n` +
      `Mandatory skill sequence: ${skillList}\n` +
      `Each skill must complete before the next begins. Do not skip steps. Do not proceed with implementation until all preceding skills are satisfied.${skillReadInstruction}`;
  }
}
