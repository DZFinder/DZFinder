import * as crypto from "crypto";
import type { AuditEntry, EventKind, DecisionOutcome } from "./types.ts";

export function createAuditEntry(
  fields: Omit<AuditEntry, "entryId" | "timestamp" | "entryHash">,
  previousHash?: string,
): AuditEntry {
  const entryId =
    "audit_" +
    crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const timestamp = new Date().toISOString();

  const hashObj: Record<string, unknown> = {
    entryId,
    timestamp,
    eventType: fields.eventType,
    agentDid: fields.agentDid,
    action: fields.action,
    resource: fields.resource,
    metadata: fields.metadata,
  };

  const sortedKeys = Object.keys(hashObj).sort();
  const jsonStr = JSON.stringify(hashObj, sortedKeys);
  const entryHash = crypto
    .createHash("sha256")
    .update(jsonStr)
    .digest("hex");

  const entry: AuditEntry = {
    ...fields,
    entryId,
    timestamp,
    entryHash,
    previousHash: previousHash ?? undefined,
  };

  return Object.freeze(entry);
}

export function computeArgumentsHash(args: unknown): string {
  const sorted = sortObjectKeys(args);
  const jsonStr = JSON.stringify(sorted);
  return crypto.createHash("sha256").update(jsonStr).digest("hex");
}

function sortObjectKeys(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(sortObjectKeys);
  const sorted: Record<string, unknown> = {};
  const keys = Object.keys(obj as Record<string, unknown>).sort();
  for (const key of keys) {
    sorted[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
  }
  return sorted;
}
