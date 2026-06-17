export { Orchestrator } from "./Orchestrator.ts";
export * from "./goap/index.ts";
export type { AgentIntent, RouteDecision, AgentCapability, AgentRequest, AgentSkill, PlanStep, ExecutionPlan, StepResult, Observation, ReActDecision } from "./types.ts";
export { BaseAgent } from "./agents/BaseAgent.ts";
export { SimpleRouter } from "./agents/SimpleRouter.ts";
export { RouterAgent } from "./agents/RouterAgent.ts";
export { ReasonerAgent } from "./agents/ReasonerAgent.ts";
export { GeneralAgent } from "./agents/GeneralAgent.ts";
export { CodeAgent } from "./agents/CodeAgent.ts";
export { SummaryAgent } from "./agents/SummaryAgent.ts";
export { DocumentAgent } from "./agents/DocumentAgent.ts";
export { GitHubAgent } from "./agents/GitHubAgent.ts";
export { BatteryAgent } from "./agents/BatteryAgent.ts";

export { MaccorAgent } from "./agents/MaccorAgent.ts";
export { CellModuleInventoryAgent } from "./agents/CellModuleInventoryAgent.ts";
export { ProjectionAgent } from './agents/ProjectionAgent.ts';

// Browser Bridge for frontend-executed operations
export {
  createBrowserBridge,
  handleBrowserResult,
  getPendingRequestCount,
  cancelAllPendingRequests,
  type BrowserBridge,
  type BrowserRequest,
  type BrowserResult,
  type BrowserRequestCallback,
} from "./tools/browser-bridge.ts";

// Browser Tools Factory
export {
  createBrowserTools,
  createFilesystemTools,
  createPageTools,
  createClipboardTools,
  createAudioTools,
} from "./tools/browser-tools-factory.ts";

// Security - ShieldScanner and sanitization utilities
export {
  ShieldScanner,
  createDefaultShieldScanner,
  type ShieldRule,
  type ShieldFinding,
  type ScanContext,
} from "./security/index.ts";

export {
  sanitizeInput,
  redactSecrets,
  type SanitizeOptions,
  type SanitizationResult,
} from "./security/sanitizer.ts";

// Pipeline - CI/CD integration
export {
  PipelineDaemon,
  GitProxy,
  type PipelineDaemonOptions,
  type PipelineEvent,
} from "./pipeline/index.ts";
