import type { AgentMiddleware } from "./AgentMiddleware.ts";

export interface RuntimeFeatures {
  sandbox: boolean;
  summarization: boolean;
  guardrail: boolean;
  governance: boolean;
  trust: boolean;
  rings: boolean;
  sre: boolean;
  killSwitch: boolean;
  toolErrorHandling: boolean;
  loopDetection: boolean;
  memory: boolean;
  contextInjection: boolean;
  dynamicContext: boolean;
  subagentLimit: boolean;
  title: boolean;
  deferredToolFilter: boolean;
  rubric: boolean;
  hitl: boolean;
  coreWorkflow: boolean;
  gitPipeline: boolean;
}

export const DEFAULT_RUNTIME_FEATURES: RuntimeFeatures = {
  sandbox: false,
  summarization: true,
  guardrail: true,
  governance: true,
  trust: true,
  rings: true,
  sre: true,
  killSwitch: true,
  toolErrorHandling: true,
  loopDetection: true,
  memory: true,
  contextInjection: false,
  dynamicContext: true,
  subagentLimit: true,
  title: true,
  deferredToolFilter: true,
  rubric: false,
  hitl: false,
  coreWorkflow: true,
  gitPipeline: false,
};

export function buildMiddlewareOrder(features: RuntimeFeatures): (keyof RuntimeFeatures)[] {
  const order: (keyof RuntimeFeatures)[] = [
    "sandbox",
    "killSwitch",
    "contextInjection",
    "dynamicContext",
    "deferredToolFilter",
    "summarization",
    "governance",
    "trust",
    "rings",
    "sre",
    "guardrail",
    "toolErrorHandling",
    "loopDetection",
    "hitl",
    "subagentLimit",
    "memory",
    "coreWorkflow",
    "rubric",
    "title",
    "gitPipeline",
  ];
  return order.filter((f) => features[f]);
}
