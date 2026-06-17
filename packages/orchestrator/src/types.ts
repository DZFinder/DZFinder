import type { ChatMessage, GenerationConfig } from "@agentix/inference";
import type { AgentSkill } from "@agentix/a2a";
import type { ToolRegistry } from "./tools/ToolRegistry.ts";

// Re-export so consumers of @agentix/orchestrator don't need a separate import
export type { AgentSkill };

// ─── Intent Classification ────────────────────────────────────────────────────

export type AgentIntent =
  | "GENERAL_CHAT"
  | "CODE_GENERATION"
  | "CODE_EXECUTION"
  | "CODE_REVIEW"
  | "TEST_GENERATION"
  | "SECURITY_AUDIT"
  | "DOCUMENT_ANALYSIS"
  | "SUMMARIZATION"
  | "GITHUB_ANALYSIS"
  | "BATTERY_CELL_PROCEDURE"
  | "CELL_MODULE_INVENTORY"
  | "MACCOR_SCRIPT"
  | "ECM_SIMULATION"
  | "SPREADSHEET"
  | "BROWSER_AUTOMATION"
  | "CYBERSECURITY_ANALYSIS"
  | "INCIDENT_RESPONSE"
  | "THREAT_HUNTING"
  | "DIGITAL_FORENSICS"
  | "PENETRATION_TESTING"
  | "MALWARE_ANALYSIS"
  | "SKILL_MANAGEMENT";

// ─── Routing ──────────────────────────────────────────────────────────────────

export interface RouteDecision {
  tasks: Array<{
    intent: AgentIntent;
    confidence: number;
    delegateTo: string;
    goal?: string;
  }>;
}

// ─── Agent Contract ───────────────────────────────────────────────────────────

export interface AgentCapability {
  id: string;
  name: string;
  description: string;
  intents: AgentIntent[];
  /** A2A skills exposed by this agent (used to generate its Agent Card) */
  skills?: AgentSkill[];
  /** Tool categories this agent can use */
  toolCategories?: string[];
}

export interface AgentRequest {
  messages: ChatMessage[];
  intent: AgentIntent;
  config: GenerationConfig;
  signal?: AbortSignal;
  /** Optional tool registry — agents that support function-calling use this */
  tools?: ToolRegistry;
  /** Optional skills loaded for this request */
  skills?: SkillDefinition[];
  /** Optional rules loaded for this request */
  rules?: RuleFile[];
}

// ─── Multi-Agent Planning ─────────────────────────────────────────────────────

/**
 * A single step in a multi-agent execution plan.
 * The planner emits a sequence of these; the orchestrator runs them in order,
 * feeding each agent's output as context into the next.
 */
export interface PlanStep {
  /** Unique step index (0-based) */
  index: number;
  /** The agent capability ID to invoke (e.g. "battery-agent") */
  agentId: string;
  /** Human-readable label shown in the UI (e.g. "Standardise procedure") */
  label: string;
  /**
   * Specific sub-task instruction sent to the agent.
   * May reference prior step results (the executor injects them as context).
   */
  instruction: string;
}

export interface ExecutionPlan {
  steps: PlanStep[];
  /** True when the request is simple enough that a single agent suffices */
  isSingleAgent: boolean;
}

/**
 * Result produced by one completed plan step.
 * Passed as context to subsequent steps.
 */
export interface StepResult {
  step: PlanStep;
  /** Full accumulated text output from the agent */
  output: string;
}

// ─── ReAct (Reason + Act) ─────────────────────────────────────────────────────

/**
 * A single observation collected after an agent finishes one ReAct iteration.
 * All prior observations are fed to the Reasoner on the next iteration so it
 * can decide whether to call another agent or declare the task done.
 */
export interface Observation {
  /** 0-based iteration index */
  stepIndex: number;
  /** The agent that produced this observation */
  agentId: string;
  /** Human-readable label shown in the UI */
  label: string;
  /** Full text output produced by the agent */
  output: string;
}

/**
 * Decision returned by the ReasonerAgent after inspecting all observations.
 * The Orchestrator acts on this decision then loops back to the Reasoner.
 */
export interface ReActDecision {
  /** Step-by-step reasoning shown in the thinking block */
  thought: string;
  action: "run_agent" | "done" | "ask_user";
  /** Agent to invoke — required when action === "run_agent" */
  agentId?: string;
  /** Short UI label for the step — required when action === "run_agent" */
  label?: string;
  /** Precise sub-task instruction for the agent — required when action === "run_agent" */
  instruction?: string;
  /** Clarification question shown to the user — required when action === "ask_user" */
  question?: string;
}

// ─── Skills & Rules ───────────────────────────────────────────────────────────

export type SkillDomain =
  | "code"
  | "security"
  | "research"
  | "orchestration"
  | "devops"
  | "data-ml"
  | "framework"
  | "documentation"
  | "battery"
  | "data-processing"
  | "browser"
  | "optimization"
  | "core-workflow";

export interface SkillDefinition {
  name: string;
  domain: SkillDomain;
  /** Sub-domain for more specific categorization */
  subdomain?: string;
  description: string;
  content: string;
  tags?: string[];
  triggerPhrases?: string[];
  path?: string;
  /** Alternative content field used by some loaders */
  body?: string;
  /** Origin information (file path, URL, etc) */
  origin?: string;
  /** Location URI for external skills */
  location?: string;
  /** Tools provided by this skill */
  tools?: string[];
  /** Tools this skill is allowed to use */
  allowedTools?: string[];
}

export interface SkillMetadata {
  name: string;
  domain: SkillDomain;
  subdomain?: string;
  description: string;
  tags?: string[];
  triggerPhrases?: string[];
  location?: string;
  allowedTools?: string[];
  origin?: string;
  tools?: string[];
}

export interface RuleFile {
  name: string;
  content: string;
  path?: string;
  /** Programming language this rule applies to */
  language?: string;
}
