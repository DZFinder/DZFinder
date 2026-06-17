import type { SkillDefinition } from "../types.ts";

export type TaskComplexity = "trivial" | "simple" | "moderate" | "complex";

export interface PipelinePhase {
  name: string;
  completed: boolean;
  skipped: boolean;
  reason?: string;
  timestamp?: number;
}

export interface RationaleResult {
  completed: boolean;
  optionSelected?: "A" | "B" | "C" | "D";
  effortEstimate?: string;
  recommendation?: string;
  skippedReason?: string;
}

export interface PipelinePlanStep {
  index: number;
  label: string;
  description: string;
  completed?: boolean;
}

export interface ValidatedPlan {
  approach: string;
  steps: PipelinePlanStep[];
  constraints: string[];
  successCriteria: string[];
  rubric: Array<{ name: string; description: string }>;
  approvedByUser: boolean;
  timestamp: number;
}

export interface ReferenceResult {
  name: string;
  source: string;
  relevance: string;
  patterns: string[];
}

export class PipelineState {
  private _phases = new Map<string, PipelinePhase>();
  private _complexity: TaskComplexity = "moderate";
  private _applicableSkills: string[] = [];
  private _rationaleResult: RationaleResult | null = null;
  private _validatedPlan: ValidatedPlan | null = null;
  private _references: ReferenceResult[] = [];
  private _yoloMode = false;
  private _intent: string | null = null;
  private _domain: string | null = null;
  private _iterationCount = 0;
  private _currentLoopIndex = 0;

  get complexity(): TaskComplexity { return this._complexity; }
  set complexity(val: TaskComplexity) { this._complexity = val; }

  get applicableSkills(): string[] { return this._applicableSkills; }
  set applicableSkills(val: string[]) { this._applicableSkills = val; }

  get rationaleResult(): RationaleResult | null { return this._rationaleResult; }
  set rationaleResult(val: RationaleResult | null) { this._rationaleResult = val; }

  get validatedPlan(): ValidatedPlan | null { return this._validatedPlan; }
  set validatedPlan(val: ValidatedPlan | null) { this._validatedPlan = val; }

  get references(): ReferenceResult[] { return this._references; }
  set references(val: ReferenceResult[]) { this._references = val; }

  get yoloMode(): boolean { return this._yoloMode; }
  set yoloMode(val: boolean) { this._yoloMode = val; }

  get intent(): string | null { return this._intent; }
  set intent(val: string | null) { this._intent = val; }

  get domain(): string | null { return this._domain; }
  set domain(val: string | null) { this._domain = val; }

  get iterationCount(): number { return this._iterationCount; }

  get currentLoopIndex(): number { return this._currentLoopIndex; }

  get rationaleComplete(): boolean {
    return this._rationaleResult?.completed === true || this._phases.get("rationale")?.completed === true;
  }

  get planValidated(): boolean {
    return this._validatedPlan?.approvedByUser === true;
  }

  get referencesLocated(): boolean {
    return this._references.length > 0 || this._phases.get("reference-engine")?.completed === true;
  }

  get activationComplete(): boolean {
    return this._phases.get("activation")?.completed === true;
  }

  markPhase(name: string, completed: boolean, skipped = false, reason?: string): void {
    this._phases.set(name, {
      name,
      completed,
      skipped,
      reason,
      timestamp: Date.now(),
    });
  }

  getPhase(name: string): PipelinePhase | undefined {
    return this._phases.get(name);
  }

  isPhaseComplete(name: string): boolean {
    return this._phases.get(name)?.completed === true || this._phases.get(name)?.skipped === true;
  }

  incrementIteration(): number {
    this._iterationCount++;
    this._currentLoopIndex++;
    return this._iterationCount;
  }

  addReference(ref: ReferenceResult): void {
    this._references.push(ref);
  }

  resetForNewRequest(): void {
    this._phases.clear();
    this._complexity = "moderate";
    this._applicableSkills = [];
    this._rationaleResult = null;
    this._validatedPlan = null;
    this._references = [];
    this._yoloMode = false;
    this._intent = null;
    this._domain = null;
    this._iterationCount = 0;
    this._currentLoopIndex = 0;
  }

  shouldRunRationale(): boolean {
    if (this.isPhaseComplete("rationale")) return false;
    if (this._complexity === "trivial") return false;
    return true;
  }

  shouldRunIntentDiscovery(): boolean {
    if (this.isPhaseComplete("intent-discovery")) return false;
    if (this._complexity === "trivial") return false;
    if (!this.rationaleComplete && !this._phases.get("rationale")?.skipped) return false;
    return true;
  }

  shouldRunReferenceEngine(): boolean {
    if (this.isPhaseComplete("reference-engine")) return false;
    if (this._complexity === "trivial" || this._complexity === "simple") return false;
    if (!this.rationaleComplete) return false;
    return true;
  }

  shouldRunCompletionGate(): boolean {
    if (this._complexity === "trivial") return false;
    return true;
  }

  toJSON(): Record<string, unknown> {
    return {
      phases: Object.fromEntries(this._phases),
      complexity: this._complexity,
      applicableSkills: this._applicableSkills,
      rationaleComplete: this.rationaleComplete,
      planValidated: this.planValidated,
      referencesLocated: this.referencesLocated,
      yoloMode: this._yoloMode,
      intent: this._intent,
      domain: this._domain,
      iterationCount: this._iterationCount,
      currentLoopIndex: this._currentLoopIndex,
    };
  }
}
