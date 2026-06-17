import Database from "better-sqlite3";
import * as path from "path";
import * as fs from "fs";
import type { RunRecord, StepResultRow } from "./RunRecord.ts";

const MIGRATIONS = `
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  repo_id TEXT NOT NULL,
  branch TEXT NOT NULL,
  head_sha TEXT NOT NULL,
  base_sha TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  intent_summary TEXT,
  intent_source TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS step_results (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  step_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  findings TEXT DEFAULT '[]',
  exit_code INTEGER DEFAULT 0,
  duration_ms INTEGER DEFAULT 0,
  fix_summary TEXT,
  started_at TEXT,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_step_results_run_id ON step_results(run_id);
CREATE INDEX IF NOT EXISTS idx_runs_status ON runs(status);
CREATE INDEX IF NOT EXISTS idx_runs_repo_id ON runs(repo_id);
`;

export class PipelineStateStore {
  private db: Database.Database;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.exec(MIGRATIONS);
  }

  insertRun(run: Omit<RunRecord, "created_at" | "updated_at">): void {
    this.db.prepare(`
      INSERT INTO runs (id, repo_id, branch, head_sha, base_sha, status, intent_summary, intent_source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      run.id,
      run.repo_id,
      run.branch,
      run.head_sha,
      run.base_sha,
      run.status,
      run.intent_summary ?? null,
      run.intent_source ?? null,
    );
  }

  updateRunStatus(id: string, status: string, intentSummary?: string, intentSource?: string): void {
    if (intentSummary !== undefined) {
      this.db.prepare(`
        UPDATE runs SET status = ?, intent_summary = ?, intent_source = ?, updated_at = datetime('now') WHERE id = ?
      `).run(status, intentSummary, intentSource ?? null, id);
    } else {
      this.db.prepare(`
        UPDATE runs SET status = ?, updated_at = datetime('now') WHERE id = ?
      `).run(status, id);
    }
  }

  getRun(id: string): RunRecord | undefined {
    return this.db.prepare(`SELECT * FROM runs WHERE id = ?`).get(id) as RunRecord | undefined;
  }

  getActiveRuns(): RunRecord[] {
    return this.db.prepare(`SELECT * FROM runs WHERE status IN ('pending', 'running') ORDER BY created_at DESC`).all() as RunRecord[];
  }

  getRunsByRepo(repoId: string): RunRecord[] {
    return this.db.prepare(`SELECT * FROM runs WHERE repo_id = ? ORDER BY created_at DESC`).all(repoId) as RunRecord[];
  }

  recoverStaleRuns(reason: string): number {
    const result = this.db.prepare(`
      UPDATE runs SET status = 'failed', intent_summary = ?, updated_at = datetime('now')
      WHERE status = 'running'
    `).run(reason);
    return result.changes;
  }

  insertStepResult(step: Omit<StepResultRow, "id">): string {
    const id = `sr-${crypto.randomUUID().slice(0, 12)}`;
    this.db.prepare(`
      INSERT INTO step_results (id, run_id, step_name, status, findings, exit_code, duration_ms, fix_summary, started_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      step.run_id,
      step.step_name,
      step.status,
      JSON.stringify(step.findings ?? []),
      step.exit_code,
      step.duration_ms,
      step.fix_summary ?? null,
      step.started_at ?? null,
      step.completed_at ?? null,
    );
    return id;
  }

  updateStepResult(id: string, status: string, findings?: unknown[], exitCode?: number, durationMs?: number, fixSummary?: string): void {
    const existing = this.db.prepare(`SELECT * FROM step_results WHERE id = ?`).get(id) as StepResultRow | undefined;
    if (!existing) return;

    this.db.prepare(`
      UPDATE step_results
      SET status = ?,
          findings = ?,
          exit_code = ?,
          duration_ms = ?,
          fix_summary = ?,
          completed_at = datetime('now')
      WHERE id = ?
    `).run(
      status,
      findings !== undefined ? JSON.stringify(findings) : existing.findings,
      exitCode ?? existing.exit_code,
      durationMs ?? existing.duration_ms,
      fixSummary ?? existing.fix_summary,
      id,
    );
  }

  getStepResults(runId: string): StepResultRow[] {
    return this.db.prepare(`SELECT * FROM step_results WHERE run_id = ? ORDER BY rowid`).all(runId) as StepResultRow[];
  }

  close(): void {
    this.db.close();
  }
}
