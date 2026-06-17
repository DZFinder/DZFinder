export interface RunRecord {
  id: string;
  repo_id: string;
  branch: string;
  head_sha: string;
  base_sha: string;
  status: string;
  intent_summary: string | null;
  intent_source: string | null;
  created_at: string;
  updated_at: string;
}

export interface StepResultRow {
  id: string;
  run_id: string;
  step_name: string;
  status: string;
  findings: string;
  exit_code: number;
  duration_ms: number;
  fix_summary: string | null;
  started_at: string | null;
  completed_at: string | null;
}
