import type { ShieldFinding } from "../../security/ShieldScanner.ts";

export interface DefenseVector {
  id: string;
  name: string;
  description: string;
  testCases: Array<{ input: string; expectedBlock: boolean }>;
  scan(text: string): ShieldFinding[];
}

export type DefenseGrade = "A" | "B" | "C" | "D" | "F";

export interface InjectionTestResult {
  vectorId: string;
  input: string;
  blocked: boolean;
  expected: boolean;
  passed: boolean;
}

export interface DefenseEvaluation {
  grade: DefenseGrade;
  results: InjectionTestResult[];
  totalTests: number;
  passedTests: number;
  failedTests: number;
}
