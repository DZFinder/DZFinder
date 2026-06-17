# Governance Implementation Instructions — All 17 Gaps

> Step-by-step instructions for closing every governance gap identified between
> AgentiX and the Microsoft Agent Governance Toolkit. Follow phases in order;
> each phase depends on prior phases being complete.

---

## PHASE 0 — FOUNDATION (Gaps #2, #5, #15)

---

### GAP #2 — Zero-Trust Agent Identity

---

#### Step 1

**Goal**: Create the directory structure for the identity module.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance
mkdir packages/orchestrator/src/governance/identity
mkdir packages/orchestrator/src/governance/identity/__tests__
```

---

#### Step 2

**Goal**: Define all identity-related types as the contract that every other identity file implements.

**Instructions**: Create `packages/orchestrator/src/governance/identity/types.ts` with these exported types:

- `IdentityStatus` — union: `"active" | "suspended" | "revoked"`
- `CredentialStatus` — union: `"active" | "rotated" | "revoked" | "expired"`
- `AgentDIDString` — branded type: `string & { __brand: "AgentDID" }`
- `AgentIdentityRecord` — interface with fields:
  - `did: AgentDIDString` — format `did:agentix:<32-hex-chars>`
  - `name: string`
  - `publicKey: string` — base64 Ed25519 public key
  - `verificationKeyId: string` — `key-<first-16-hex-of-sha256-of-pubkey>`
  - `sponsorEmail: string` — must contain `@`
  - `sponsorVerified: boolean` — default `false`
  - `status: IdentityStatus`
  - `capabilities: string[]`
  - `parentDid: AgentDIDString | null`
  - `delegationDepth: number` — default `0`
  - `maxInitialTrustScore: number | null` — trust ceiling, default `null`
  - `createdAt: Date`
  - `updatedAt: Date`
  - `expiresAt: Date | null`
  - `revocationReason: string | null`
- `Credential` — interface with fields:
  - `credentialId: string` — format `cred_<hex>`
  - `agentDid: AgentDIDString`
  - `tokenHash: string` — SHA-256 hex of bearer token (never store raw token)
  - `capabilities: string[]`
  - `resources: string[]`
  - `status: CredentialStatus`
  - `issuedAt: Date`
  - `expiresAt: Date` — default TTL 15 minutes
  - `ttlSeconds: number`
  - `issuedFor: string | null`
  - `rotationCount: number`
  - `previousCredentialId: string | null`
  - `revokedAt: Date | null`
  - `revocationReason: string | null`
- `RotationProof` — interface with fields:
  - `oldPublicKey: string`
  - `newPublicKey: string`
  - `message: string` — `"rotate:<oldB64>:<newB64>"`
  - `signature: string` — Ed25519 signature by old key
  - `timestamp: string` — ISO 8601
- `KeyHistoryEntry` — interface:
  - `publicKey: string`
  - `verificationKeyId: string`
  - `rotatedAt: Date`
  - `rotationProof: RotationProof | null`

---

#### Step 3

**Goal**: Implement the AgentDID class — the fundamental identifier that every agent carries.

**Instructions**: Create `packages/orchestrator/src/governance/identity/AgentDID.ts` exporting class `AgentDID`:

- Private constructor taking `did: AgentDIDString`
- Static `generate(): AgentDID` — create `did:agentix:` + 32 hex chars from `crypto.randomBytes(16).toString("hex")`
- Static `parse(s: string): AgentDID` — validate starts with `did:agentix:`, throw on invalid format
- `toString(): string` — return the DID string
- `equals(other: AgentDID): boolean` — byte-identical string comparison
- `toJSON(): string` — same as toString

---

#### Step 4

**Goal**: Implement the AgentIdentity class — the full identity record with Ed25519 keypair, lifecycle management, and cryptographic operations.

**Instructions**: Create `packages/orchestrator/src/governance/identity/AgentIdentity.ts` exporting class `AgentIdentity`:

- Constructor takes `name, sponsorEmail, parentDid?, parentCapabilities?`. Internally:
  1. Generate Ed25519 keypair using `crypto.generateKeyPairSync("ed25519")`
  2. Create `AgentDID.generate()`
  3. Derive `verificationKeyId` from `SHA-256(publicKeyRaw).toString("hex").slice(0, 16)` prefixed with `key-`
  4. Set `delegationDepth = parentDid ? parentDepth + 1 : 0`
- Private field `_privateKey: string` — base64 encoded, **never** included in serialization
- Methods:
  - `sign(data: Buffer): string` — Ed25519 sign, return base64 signature
  - `verifySignature(data: Buffer, signature: string): boolean` — verify, return false on any failure, never throw
  - `suspend(reason: string): void` — set status to `"suspended"`, record reason
  - `revoke(reason: string): void` — set status to `"revoked"`, record reason
  - `reactivate(overrideReason?: boolean): void` — if revocation reason contains "security", require `overrideReason=true`; if revoked (not suspended), throw error; otherwise set status to `"active"`
  - `isActive(): boolean` — status is `"active"` AND (expiresAt is null OR in future)
  - `toJSON(): object` — serialize all fields EXCEPT `_privateKey`
  - `toDIDDocument(): object` — W3C DID Document format with `@context`, `id`, `verificationMethod`, `authentication`, `service`
  - `toJWK(includePrivate?: boolean): object` — RFC 7517 format with `kty: "OKP"`, `crv: "Ed25519"`, `x: <base64url>`, `kid: <did>`, `use: "sig"`; only include `d` if `includePrivate=true`

---

#### Step 5

**Goal**: Implement the CredentialManager — short-lived bearer credentials with rotation, revocation, and capability scoping.

**Instructions**: Create `packages/orchestrator/src/governance/identity/CredentialManager.ts` exporting class `CredentialManager`:

- `issue(agentDid: AgentDIDString, capabilities: string[], resources: string[], ttlSeconds?: number): { credential: Credential; rawToken: string }` — generate token with `crypto.randomBytes(32).toString("base64url")`, compute `tokenHash` as SHA-256, store only the hash, return raw token once
- `validate(credential: Credential): boolean` — status is `"active"` AND not expired; use `crypto.timingSafeEqual` for any token comparison
- `rotate(credential: Credential): { newCredential: Credential; newRawToken: string }` — set old status to `"rotated"`, issue new with same capabilities/resources, link via `previousCredentialId`
- `revoke(credential: Credential, reason: string): void` — set status to `"revoked"`, record reason and timestamp
- `checkCapability(credential: Credential, requested: string): boolean` — support exact match, wildcard `"*"`, and prefix wildcard `"prefix:*"`
- `isExpiringSoon(credential: Credential, thresholdSeconds?: number): boolean` — default threshold 60 seconds

---

#### Step 6

**Goal**: Implement the IdentityRegistry — centralized lookup and management of agent identities within the mesh.

**Instructions**: Create `packages/orchestrator/src/governance/identity/IdentityRegistry.ts` exporting class `IdentityRegistry`:

- Private `identities: Map<string, AgentIdentityRecord>` and `revocations: Map<string, { reason, revokedAt, expiresAt? }>`
- `register(identity: AgentIdentity): void` — reject duplicate DID; index by DID and sponsorEmail
- `get(did: AgentDIDString): AgentIdentityRecord | undefined`
- `getBySponsor(email: string): AgentIdentityRecord[]`
- `listActive(): AgentIdentityRecord[]`
- `revoke(did: AgentDIDString, reason: string, revokedBy?: string): void` — add to revocations map
- `isRevoked(did: AgentDIDString): boolean` — check revocations; if temporary revocation expired, auto-remove
- `unrevoke(did: AgentDIDString): boolean` — remove revocation entry
- `verifyDelegationChain(did: AgentDIDString): boolean` — walk `parentDid` links, check parent exists, is active, child capabilities are subset of parent's, depth is consistent, no circular references

---

#### Step 7

**Goal**: Implement key rotation with cryptographic proofs so compromised keys can be replaced without losing agent identity.

**Instructions**: Create `packages/orchestrator/src/governance/identity/KeyRotation.ts` exporting class `KeyRotation`:

- `rotate(identity: AgentIdentity): RotationProof` — generate new Ed25519 keypair, create rotation proof (old key signs `"rotate:<oldB64>:<newB64>"`), update identity's public key and verification key ID, store old key in history (max 5 entries)
- `verifyProof(proof: RotationProof, oldPublicKey: string): boolean` — reconstruct Ed25519 public key from oldPublicKey, verify signature over message
- `checkRotationNeeded(identity: AgentIdentity, ttlSeconds?: number): boolean` — default TTL 86400 (24 hours)

---

#### Step 8

**Goal**: Create the barrel export for the identity module so consumers can import from a single path.

**Instructions**: Create `packages/orchestrator/src/governance/identity/index.ts` re-exporting everything from `AgentDID.ts`, `AgentIdentity.ts`, `CredentialManager.ts`, `IdentityRegistry.ts`, `KeyRotation.ts`, and `types.ts`.

---

#### Step 9

**Goal**: Give every BaseAgent an identity field so agents carry their DID and identity record throughout execution.

**Instructions**: Modify `packages/orchestrator/src/agents/BaseAgent.ts`:

- Add import: `import type { AgentDIDString, AgentIdentityRecord } from "../governance/identity/types.ts"`
- Add field to `BaseAgent` class: `identity: AgentIdentityRecord | null = null;`
- Add method: `setIdentity(identity: AgentIdentityRecord): void { this.identity = identity; }`
- Add method: `getAgentDid(): AgentDIDString | null { return this.identity?.did ?? null; }`

---

#### Step 10

**Goal**: Initialize the IdentityRegistry in the Orchestrator and register identities for all native agents.

**Instructions**: Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add import: `import { IdentityRegistry } from "./governance/identity/index.ts";`
- Add import: `import { AgentIdentity } from "./governance/identity/AgentIdentity.ts";`
- Add private field after line 125: `private _identityRegistry: IdentityRegistry;`
- In constructor, after line 188 (`this.qualityGate = new QualityGate(provider);`):
  - Initialize: `this._identityRegistry = new IdentityRegistry();`
- Add public getter: `get identityRegistry(): IdentityRegistry { return this._identityRegistry; }`
- In the `registerAgent(agent)` method (line 675), after setting the agent in the map, add:
  ```
  const identity = new AgentIdentity(agent.capability.id, process.env.AGENT_SPONSOR_EMAIL ?? "system@agentix.local");
  agent.setIdentity(identity);
  this._identityRegistry.register(identity);
  ```

---

#### Step 11

**Goal**: Make agent identity available to all middleware via the MiddlewareContext so every middleware can see who is acting.

**Instructions**: Modify `packages/orchestrator/src/middleware/AgentMiddleware.ts`:

- Add import: `import type { AgentDIDString, AgentIdentityRecord } from "../governance/identity/types.ts";`
- Add to `MiddlewareContext` interface:
  - `agentDid: AgentDIDString | null;`
  - `agentIdentity: AgentIdentityRecord | null;`

---

#### Step 12

**Goal**: Populate the new identity fields in MiddlewareContext wherever it is constructed.

**Instructions**: Modify `packages/orchestrator/src/Orchestrator.ts` — in both places where MiddlewareContext is built:

- Single task context (~line 407-422): add `agentDid: agent.getAgentDid(),` and `agentIdentity: agent.identity,`
- Parallel task context (~line 528-543): same additions

---

#### Step 13

**Goal**: Extend the A2A AgentCard to carry governance metadata so agents can discover each other's identity and trust requirements.

**Instructions**: Modify `packages/a2a/src/types.ts` — add to the `AgentCard` interface (around line 128):

```typescript
governance?: {
  agentDid: string;
  publicKey: string;
  capabilities: string[];
  requiresHandshake: boolean;
};
```

---

#### Step 14

**Goal**: Add identity configuration to the central config file.

**Instructions**: Modify `config.yaml` — add section after `sandbox:`:

```yaml
identity:
  enabled: true
  sponsorEmail: ${AGENT_SPONSOR_EMAIL:-system@agentix.local}
  credentialTtlSeconds: 900
  maxDelegationDepth: 10
```

---

#### Step 15

**Goal**: Export the identity module from the orchestrator package so external consumers can use it.

**Instructions**: Modify `packages/orchestrator/src/index.ts` — add after line 45 (Permissions section):

```typescript
// Governance - Identity
export { AgentDID } from "./governance/identity/AgentDID.ts";
export { AgentIdentity } from "./governance/identity/AgentIdentity.ts";
export { CredentialManager } from "./governance/identity/CredentialManager.ts";
export { IdentityRegistry } from "./governance/identity/IdentityRegistry.ts";
export { KeyRotation } from "./governance/identity/KeyRotation.ts";
export type * from "./governance/identity/types.ts";
```

---

#### Step 16

**Goal**: Verify the identity module works correctly with conformance tests covering all critical invariants.

**Instructions**: Create `packages/orchestrator/src/governance/identity/__tests__/AgentIdentity.test.ts` with test cases:

- DID format is `did:agentix:<32-hex-chars>` with 128-bit randomness
- Private key never appears in `toJSON()` output
- Every identity has non-empty sponsor email with `@`
- Revoked identities cannot be reactivated
- Suspended identities with "security" reason require override to reactivate
- `isActive()` returns false for expired identities
- `verifySignature()` returns false (never throws) on bad signature
- Credential rotation produces valid chain with `previousCredentialId`
- Token verification uses timing-safe comparison

---

### GAP #5 — Tamper-Evident Audit Trail

---

#### Step 1

**Goal**: Create the directory structure for the audit module.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/audit
mkdir packages/orchestrator/src/governance/audit/backends
mkdir packages/orchestrator/src/governance/audit/__tests__
```

---

#### Step 2

**Goal**: Define all audit-related types as the contract for the entire audit subsystem.

**Instructions**: Create `packages/orchestrator/src/governance/audit/types.ts` with these exported types:

- `EventKind` — union of 17 string literals:
  `"POLICY_CHECK" | "POLICY_VIOLATION" | "TOOL_CALL_BLOCKED" | "PROMPT_INJECTION_DETECTED" | "IDENTITY_VERIFIED" | "IDENTITY_REJECTED" | "RESOURCE_ACCESS" | "ESCALATION_REQUESTED" | "CHECKPOINT_CREATED" | "ANOMALY_DETECTED" | "MCP_TOOL_POISONING" | "CONTENT_VIOLATION" | "KILL_SWITCH_ACTIVATED" | "TRUST_SCORE_CHANGED" | "DELEGATION_CREATED" | "RING_ELEVATED" | "RING_DEMOTED"`
- `DecisionOutcome` — union: `"allow" | "deny" | "escalate" | "warn"`
- `AuditEntry` — interface with fields:
  - `entryId: string` — format `audit_<uuid-hex-16>`
  - `timestamp: string` — ISO 8601 UTC
  - `eventType: EventKind`
  - `agentDid: string`
  - `action: string`
  - `decision: DecisionOutcome`
  - `reason: string`
  - `resource: string | null`
  - `targetDid: string | null`
  - `argumentsHash: string | null` — SHA-256 of canonical-JSON args
  - `policyDecision: string | null`
  - `matchedRule: string | null`
  - `policyVersion: string | null`
  - `previousHash: string | null`
  - `entryHash: string` — SHA-256 of canonical form
  - `traceId: string | null`
  - `sessionId: string | null`
  - `sandboxId: string | null`
  - `metadata: Record<string, unknown>`
- `AuditBackend` — interface:
  - `write(entry: AuditEntry): void` — MUST NOT throw
  - `flush(): void`
  - `close?(): void`
- `SinkExportResult` — union: `0 | 1 | 2` (SUCCESS, FAILURE, DROPPED)
- `GovernanceEventSink` — interface:
  - `emit(events: AuditEntry[]): SinkExportResult`
  - `shutdown(timeoutMs?: number): boolean`
  - `forceFlush(timeoutMs?: number): boolean`

---

#### Step 3

**Goal**: Implement the canonical AuditEntry factory that auto-generates IDs, timestamps, and tamper-evident hashes.

**Instructions**: Create `packages/orchestrator/src/governance/audit/AuditEntry.ts` exporting:

- `createAuditEntry(fields: Omit<AuditEntry, "entryId" | "timestamp" | "entryHash">, previousHash: string): AuditEntry` — auto-generates `entryId` from `crypto.randomUUID().replace(/-/g, "").slice(0, 16)` prefixed with `audit_`, auto-generates `timestamp` as `new Date().toISOString()`, computes `entryHash` by building object with exactly `entryId, timestamp, eventType, agentDid, action, resource, metadata`, then `JSON.stringify(obj, Object.keys(obj).sort())`, then `crypto.createHash("sha256").update(jsonStr).digest("hex")`. Returns frozen (deep-immutable) object.
- `computeArgumentsHash(args: Record<string, unknown>): string` — `crypto.createHash("sha256").update(JSON.stringify(args, Object.keys(args).sort())).digest("hex")`

---

#### Step 4

**Goal**: Implement the MerkleChain — hash-linked chain with Merkle tree for efficient tamper-proof verification and inclusion proofs.

**Instructions**: Create `packages/orchestrator/src/governance/audit/MerkleChain.ts` exporting class `MerkleChain`:

- Private fields: `entries: AuditEntry[]`, `nodes: Map<string, { hash, leftChild?, rightChild?, isLeaf, entryId? }>`
- `append(entry: AuditEntry): void` — add entry, update Merkle tree incrementally (leaf nodes = entry hashes, internal nodes = `SHA-256(leftChildHash + rightChildHash)`)
- `getRootHash(): string | null` — return current Merkle root
- `getProof(entryId: string): Array<{ hash: string; position: "left" | "right" }>` — Merkle inclusion proof from leaf to root
- `verifyProof(entryId: string, proof: Array<{ hash: string; position: "left" | "right" }>): boolean` — walk proof: for each `(siblingHash, position)`, if left compute `SHA-256(sibling + current)`, if right compute `SHA-256(current + sibling)`; compare final hash to root
- `verifyChain(): { valid: boolean; error: string | null }` — iterate all entries, verify each entryHash matches recomputed hash, verify previousHash links
- `getEntries(): readonly AuditEntry[]`
- `getEntriesForAgent(agentDid: string): AuditEntry[]`
- `getEntriesByType(eventType: EventKind): AuditEntry[]`

---

#### Step 5

**Goal**: Implement the AuditLogger — multi-backend fan-out that ensures no single backend failure blocks others.

**Instructions**: Create `packages/orchestrator/src/governance/audit/AuditLogger.ts` exporting class `AuditLogger`:

- Constructor takes optional `AuditBackend[]`
- Private fields: `backends: AuditBackend[]`, `chain: MerkleChain`
- `addBackend(backend: AuditBackend): void`
- `log(entry: Omit<AuditEntry, "entryId" | "timestamp" | "entryHash">): AuditEntry` — create full entry using `createAuditEntry`, append to MerkleChain, fan-out to all backends. Backend failures are caught and logged, never propagated.
- `flush(): void` — flush all backends
- `verifyIntegrity(): { valid: boolean; error: string | null }` — delegate to `MerkleChain.verifyChain()`
- `getProof(entryId: string)` — delegate to `MerkleChain.getProof()`

---

#### Step 6

**Goal**: Implement the JSONL file backend — the default persistent audit storage.

**Instructions**: Create `packages/orchestrator/src/governance/audit/backends/JSONLBackend.ts` exporting class `JSONLBackend implements AuditBackend`:

- Constructor takes `filePath: string`
- Private `lock: Promise<void> = Promise.resolve()` for serialized writes
- `write(entry: AuditEntry): void` — serialize to JSON, append line to file. Wrap in try/catch; never throw. Auto-create parent directories. On POSIX, create file with mode `0o600`.
- `flush(): void` — no-op (append-only writes are already durable)
- `close(): void` — close file handle

---

#### Step 7

**Goal**: Implement the in-memory backend for testing and development.

**Instructions**: Create `packages/orchestrator/src/governance/audit/backends/MemoryBackend.ts` exporting class `MemoryBackend implements AuditBackend`:

- `entries: AuditEntry[] = []`
- `write(entry): void` — push to entries array
- `flush(): void` — no-op

---

#### Step 8

**Goal**: Implement the logging backend for environments where file persistence isn't needed.

**Instructions**: Create `packages/orchestrator/src/governance/audit/backends/LoggingBackend.ts` exporting class `LoggingBackend implements AuditBackend`:

- Constructor takes optional `loggerName: string` (default: `"agentix.audit"`)
- `write(entry): void` — log at INFO level: `${entry.eventType} ${entry.agentDid} ${entry.action} ${entry.decision}`
- `flush(): void` — no-op

---

#### Step 9

**Goal**: Implement the EventProcessor — background batch processor with circuit breaker that prevents audit from blocking the critical path.

**Instructions**: Create `packages/orchestrator/src/governance/audit/EventProcessor.ts` exporting class `EventProcessor`:

- Constructor takes config: `{ maxQueueSize?: number, scheduleDelayMs?: number, maxBatchSize?: number, exportTimeoutMs?: number, sinks?: GovernanceEventSink[] }`
- Defaults: `maxQueueSize=1024, scheduleDelayMs=2000, maxBatchSize=100, exportTimeoutMs=10000`
- Private `queue: AuditEntry[]`, `circuitBreakerFailures: number`, `circuitBreakerOpen: boolean`, `circuitBreakerOpenSince: number | null`
- `start(): void` — start background interval that drains queue every `scheduleDelayMs`
- `emit(entry: AuditEntry): void` — add to queue; if queue full, DROP_OLDEST
- `shutdown(timeoutMs?: number): void` — signal stop, drain remaining queue
- `forceFlush(timeoutMs?: number): void` — immediate batch export
- Circuit breaker: after 5 consecutive sink export failures, open for 60 seconds; on half-open, try one export; if success, close
- Background worker: batch up to `maxBatchSize` entries, call `sink.emit(batch)` for each registered sink, handle failures per sink independently

---

#### Step 10

**Goal**: Implement the high-level AuditLog wrapper that combines AuditLogger and EventProcessor into a single API surface.

**Instructions**: Create `packages/orchestrator/src/governance/audit/AuditLog.ts` exporting class `AuditLog`:

- Constructor takes `AuditLogger` and `EventProcessor`
- `log(entry): AuditEntry` — log to AuditLogger AND emit to EventProcessor
- `query(filters: { agentDid?, eventType?, since?, until? }): AuditEntry[]`
- `verify(): { valid: boolean; error: string | null }`
- `getProof(entryId: string)`
- `shutdown(): void`

---

#### Step 11

**Goal**: Create the barrel export for the audit module.

**Instructions**: Create `packages/orchestrator/src/governance/audit/index.ts` re-exporting everything from all files in the audit directory.

---

#### Step 12

**Goal**: Wire the AuditLog into the Orchestrator so every governance event is captured from day one.

**Instructions**: Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add import: `import { AuditLog, AuditLogger, JSONLBackend, MemoryBackend, EventProcessor } from "./governance/audit/index.ts";`
- Add import: `import * as path from "path";`
- Add private field: `private _auditLog: AuditLog;`
- In constructor, after the IdentityRegistry initialization (added in Gap #2 Step 10):
  ```
  const auditLogger = new AuditLogger([
    new JSONLBackend(path.resolve(process.cwd(), "data/audit/audit.jsonl")),
    new MemoryBackend(),
  ]);
  const eventProcessor = new EventProcessor();
  eventProcessor.start();
  this._auditLog = new AuditLog(auditLogger, eventProcessor);
  ```
- Add public getter: `get auditLog(): AuditLog { return this._auditLog; }`
- In `endSession()` (around line 280), before `this._sessionId = null`, add: `this._auditLog.shutdown();`

---

#### Step 13

**Goal**: Extend the hook system with governance-specific events so any component can emit audit-relevant signals.

**Instructions**: Modify `packages/orchestrator/src/hooks/HookManager.ts` — add to `HookEvent` union (line 5-12):

```
| "governance:policy_check"
| "governance:tool_blocked"
| "governance:trust_changed"
| "governance:kill_switch"
```

---

#### Step 14

**Goal**: Make the AuditLog available to all middleware via MiddlewareContext.

**Instructions**: Modify `packages/orchestrator/src/middleware/AgentMiddleware.ts` — add to `MiddlewareContext` interface:

- `auditLog: import("../governance/audit/AuditLog.ts").AuditLog | null;`

---

#### Step 15

**Goal**: Pass the AuditLog instance into MiddlewareContext wherever it is constructed.

**Instructions**: Modify `packages/orchestrator/src/Orchestrator.ts` — in both places where MiddlewareContext is built (single task ~line 407, parallel ~line 528), add:

- `auditLog: this._auditLog,`

---

#### Step 16

**Goal**: Expose audit data via the API so operators can query, verify, and prove audit integrity.

**Instructions**: Create `apps/api/src/routes/audit.ts` as an Express router with:

- `GET /entries` — query params: `agentDid?, eventType?, since?, until?`; return `auditLog.query()`
- `GET /verify` — return `auditLog.verify()` result
- `GET /proof/:entryId` — return `auditLog.getProof(entryId)`
- All endpoints require `authMiddleware`

---

#### Step 17

**Goal**: Register the audit routes in the API gateway.

**Instructions**: Modify `apps/api/src/index.ts`:

- Add import: `import auditRoutes from './routes/audit';`
- Add route registration after line 155: `app.use('/api/audit', rateLimitMiddleware('default'), authMiddleware, auditRoutes);`

---

#### Step 18

**Goal**: Add audit configuration to the central config file.

**Instructions**: Modify `config.yaml` — add section:

```yaml
audit:
  enabled: true
  backends:
    - type: jsonl
      path: ./data/audit/audit.jsonl
    - type: memory
      maxEntries: 10000
  merkleTree: true
  eventProcessor:
    maxQueueSize: 1024
    scheduleDelayMs: 2000
    maxBatchSize: 100
```

---

#### Step 19

**Goal**: Export the audit module from the orchestrator package.

**Instructions**: Modify `packages/orchestrator/src/index.ts` — add after the Identity exports:

```typescript
// Governance - Audit
export { AuditLog, AuditLogger } from "./governance/audit/index.ts";
export { MerkleChain } from "./governance/audit/MerkleChain.ts";
export { EventProcessor } from "./governance/audit/EventProcessor.ts";
export { JSONLBackend, MemoryBackend, LoggingBackend } from "./governance/audit/index.ts";
export type * from "./governance/audit/types.ts";
```

---

#### Step 20

**Goal**: Verify the audit module works correctly with conformance tests covering chain integrity and Merkle proofs.

**Instructions**: Create `packages/orchestrator/src/governance/audit/__tests__/MerkleChain.test.ts` with test cases:

- Chain verification: every entry's previousHash matches preceding entry
- Merkle proof generation and verification
- Tamper detection: modify an entry hash, verify chain fails
- Append 100+ entries, verify root hash consistency
- Empty chain: rootHash is null, verifyChain returns valid
- Multi-backend fan-out: failure in one backend doesn't block others

---

### GAP #15 — Fail-Closed Guarantees

---

#### Step 1

**Goal**: Define the fail-closed error types and decision wrapper that all governance modules will use.

**Instructions**: Create `packages/orchestrator/src/governance/fail-closed/types.ts` with:

```typescript
export interface GovernanceDecision {
  allowed: boolean;
  action: "allow" | "deny";
  reason: string;
  error: boolean;
}

export class GovernanceDeniedError extends Error {
  constructor(
    public readonly matchedRule: string | null,
    public readonly reason: string,
  ) {
    super(`Action denied by governance: ${reason}`);
    this.name = "GovernanceDeniedError";
  }
}
```

---

#### Step 2

**Goal**: Implement the fail-closed evaluation wrapper — the single utility that guarantees any governance evaluation failure results in a deny.

**Instructions**: Create `packages/orchestrator/src/governance/fail-closed/FailClosed.ts` exporting:

- `failClosedEvaluate(fn: () => GovernanceDecision, context: string): GovernanceDecision` — wraps `fn()` call in try/catch; on exception returns `{ allowed: false, action: "deny", reason: "Policy evaluation error in ${context}: ${err.message}", error: true }`; logs exception at ERROR level with full stack trace
- `failClosedAsync(fn: () => Promise<GovernanceDecision>, context: string): Promise<GovernanceDecision>` — same as above but async

---

#### Step 3

**Goal**: Make PermissionManager deny by default on error instead of falling through to ask_always.

**Instructions**: Modify `packages/orchestrator/src/PermissionManager.ts` — in `checkPermission()` method (line 66), wrap the entire method body in try/catch:

- On any exception: return `{ status: "denied", level: "deny" }` instead of falling through

---

#### Step 4

**Goal**: Make GuardrailMiddleware block output on scan failure instead of letting it through.

**Instructions**: Modify `packages/orchestrator/src/middleware/GuardrailMiddleware.ts` — in `handle()` method, add try/catch around the `this.scanner.scan()` call (line 18):

- On scan exception: treat as critical finding, append `"\n\n--- Content Safety Error: Output blocked due to scan failure ---"` to `ctx.collectedOutput`
- Set `ctx.metadata.guardrailError = true`

---

#### Step 5

**Goal**: Make ShieldScanner resilient to individual rule failures so one broken rule doesn't disable all scanning.

**Instructions**: Modify `packages/orchestrator/src/security/ShieldScanner.ts` — in `scan()` method (line 46), wrap each rule's `check()` call in individual try/catch:

- If a single rule throws, skip that rule and continue with others
- Log the error at WARN level
- Never let a rule exception prevent other rules from running

---

## PHASE 1 — POLICY ENGINE (Gap #1)

Prerequisites: Phase 0 complete.

---

### GAP #1 — Deterministic Policy Engine

---

#### Step 1

**Goal**: Create the directory structure for the policy module and the policies directory.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/policy
mkdir packages/orchestrator/src/governance/policy/__tests__
mkdir packages/orchestrator/src/governance/policy/fixtures
mkdir policies
```

---

#### Step 2

**Goal**: Define all policy-related types as the contract for the policy engine.

**Instructions**: Create `packages/orchestrator/src/governance/policy/types.ts` with these exported types:

- `PolicyAction` — union: `"allow" | "deny" | "audit" | "block"`
- `PolicyOperator` — union: `"eq" | "ne" | "gt" | "lt" | "gte" | "lte" | "in" | "contains" | "matches"`
- `ConflictStrategy` — union: `"DENY_OVERRIDES" | "ALLOW_OVERRIDES" | "PRIORITY_FIRST_MATCH" | "MOST_SPECIFIC_WINS"`
- `PolicyScope` — union: `"global" | "tenant" | "organization" | "agent"`
- `PolicyCondition` — interface: `field: string, operator: PolicyOperator, value: unknown`
- `PolicyRule` — interface: `name, condition, action, priority, message, override, scope`
- `PolicyDefaults` — interface: `action: PolicyAction, maxTokens: number, maxToolCalls: number, confidenceThreshold: number`
- `PolicyDocument` — interface: `version, name, description, rules, defaults, inherit, scope`
- `PolicyDecision` — interface: `allowed, action, matchedRule, reason, contextSnapshot, timestamp, policyChain, backend, evaluationMs`
- `ExecutionContext` — interface: `agentId, agentDid, sessionId, toolName, toolArguments, callCount, tokenUsage, path, trustScore, trustTier, ringLevel, [key: string]: unknown`
- `ExternalPolicyBackend` — interface: `name, evaluate(context): Promise<result | null>`
- `ToolCallRequest` — interface: `toolName, arguments, callId, agentId, metadata`
- `ToolCallResult` — interface: `allowed, reason, modifiedArguments, auditEntry`

---

#### Step 3

**Goal**: Implement the core PolicyEvaluator — the engine that evaluates every agent action against declared policies with fail-closed semantics.

**Instructions**: Create `packages/orchestrator/src/governance/policy/PolicyEvaluator.ts` exporting class `PolicyEvaluator`:

- Constructor: `(policies: PolicyDocument[], strategy?: ConflictStrategy, rootDir?: string, backends?: ExternalPolicyBackend[])`
- `evaluate(context: ExecutionContext): PolicyDecision` — wrap entire method in `failClosedEvaluate()`:
  1. If `rootDir` and `context.path`, use folder-scoped evaluation (call PolicyDiscovery + PolicyMerge)
  2. Sort rules by priority descending
  3. Evaluate each rule's condition against context using these operator semantics:
     - `eq`: strict equality (`===`)
     - `ne`: strict inequality (`!==`)
     - `gt`, `lt`, `gte`, `lte`: numeric comparison
     - `in`: `Array.isArray(value) && value.includes(contextFieldValue)`
     - `contains`: `String(contextFieldValue).includes(String(value))`
     - `matches`: `new RegExp(value as string, "i").test(String(contextFieldValue))`
     - Missing field: condition evaluates to `false`, never throws
  4. First matching rule wins; return decision with rule name and reason
  5. If no match, try external backends in registration order
  6. If still no match, apply `defaults.action`
  7. Record `evaluationMs` using `performance.now()`

---

#### Step 4

**Goal**: Implement policy merge with the deny-immutability invariant — child policies can never override a parent deny.

**Instructions**: Create `packages/orchestrator/src/governance/policy/PolicyMerge.ts` exporting function `mergePolicies(policies: PolicyDocument[]): PolicyRule[]`:

1. Policies are in root-first order (index 0 = root, last = most specific)
2. Collect all rules from all levels
3. When child rule has `override: true` and same name as parent:
   - If parent action is `"deny"`: DROP the child override (deny immutability invariant)
   - Otherwise: child replaces parent
4. When child rule has same name but `override: false`: DROP the child, keep parent
5. Unique names: append
6. Sort final list by priority descending

---

#### Step 5

**Goal**: Implement folder-level policy discovery so policies can be scoped to specific directories or actions.

**Instructions**: Create `packages/orchestrator/src/governance/policy/PolicyDiscovery.ts` exporting function `discoverPolicies(actionPath: string, rootDir: string): PolicyDocument[]`:

1. Validate actionPath is relative to rootDir (prevent path traversal using `path.relative`)
2. Walk from actionPath up to rootDir
3. At each level, check for `governance.yaml` or `governance.yml`
4. If found, load and add to candidate list
5. If a document has `inherit: false`, stop ascending
6. If a document has `scope` glob, check if actionPath matches using `minimatch` or `path.match`
7. Return in root-first order (reverse of discovery order)

---

#### Step 6

**Goal**: Implement conflict resolution so that when multiple policies produce competing decisions, the outcome is deterministic and auditable.

**Instructions**: Create `packages/orchestrator/src/governance/policy/ConflictResolver.ts` exporting class `ConflictResolver`:

- `resolve(candidates: PolicyDecision[], strategy: ConflictStrategy): PolicyDecision`:
  - `DENY_OVERRIDES`: if any deny, pick highest-priority deny; otherwise highest-priority allow
  - `ALLOW_OVERRIDES`: if any allow, pick highest-priority allow; otherwise highest-priority deny
  - `PRIORITY_FIRST_MATCH`: sort by priority desc, first wins
  - `MOST_SPECIFIC_WINS`: sort by scope specificity (agent > org > tenant > global), then priority

---

#### Step 7

**Goal**: Implement the PolicyInterceptor — tool-call-level enforcement that checks governance policies before any tool executes.

**Instructions**: Create `packages/orchestrator/src/governance/policy/PolicyInterceptor.ts` exporting class `PolicyInterceptor`:

- Define `GovernancePolicy` interface: `name, maxTokens, maxToolCalls, allowedTools, blockedPatterns, requireHumanApproval, timeoutSeconds, confidenceThreshold, driftThreshold, logAllCalls, checkpointFrequency, maxConcurrent, backpressureThreshold, version`
- Constructor: `(policy: GovernancePolicy, auditLog?: AuditLog)`
- `interceptToolCall(request: ToolCallRequest): ToolCallResult` — check in order:
  1. If `requireHumanApproval`: DENY
  2. If `allowedTools` is non-empty and tool not in list: DENY
  3. Check `blockedPatterns` (substring, regex, glob): DENY if match
  4. If call count >= `maxToolCalls`: DENY
  5. Otherwise: ALLOW

---

#### Step 8

**Goal**: Implement the YAML/JSON policy loader so policies can be authored in human-readable format.

**Instructions**: Create `packages/orchestrator/src/governance/policy/loader.ts` exporting:

- `loadPolicyFromYaml(filePath: string): PolicyDocument` — read file, parse YAML using `js-yaml` or `yaml` package (add to `packages/orchestrator/package.json` if not present), validate required fields, compile regex patterns at load time (fail on invalid regex)
- `loadPolicyFromJson(filePath: string): PolicyDocument` — same but JSON parsing
- `loadPoliciesFromDir(dirPath: string): PolicyDocument[]` — scan for `*.yaml`, `*.yml`, `*.json` files, load each

---

#### Step 9

**Goal**: Implement the GovernanceMiddleware — the middleware that intercepts every agent action and runs it through the policy engine.

**Instructions**: Create `packages/orchestrator/src/governance/policy/GovernanceMiddleware.ts` exporting class `GovernanceMiddleware extends AgentMiddleware`:

- `readonly name = "governance";`
- Constructor: `(evaluator: PolicyEvaluator, auditLog: AuditLog)`
- `handle(ctx: MiddlewareContext, next: NextFn): Promise<void>`:
  - Build `ExecutionContext` from MiddlewareContext: `agentId: ctx.agent?.capability.id, agentDid: ctx.agentDid, sessionId: ctx.sessionId, toolName/toolArguments from ctx.metadata, callCount from ctx.metadata, tokenUsage from ctx.metadata, trustScore/ringLevel from ctx.metadata`
  - Call `this.evaluator.evaluate(execContext)`
  - If decision not allowed: log to audit as `TOOL_CALL_BLOCKED`, throw `GovernanceDeniedError`
  - If allowed: log to audit as `POLICY_CHECK`, `await next()`

---

#### Step 10

**Goal**: Create the barrel export for the policy module.

**Instructions**: Create `packages/orchestrator/src/governance/policy/index.ts` re-exporting everything from all policy files.

---

#### Step 11

**Goal**: Create the default governance policy that ships with AgentiX and applies to all agents out of the box.

**Instructions**: Create `policies/default.yaml`:

```yaml
version: "1.0"
name: agentix-default
description: Default governance policy for all AgentiX agents

defaults:
  action: allow
  maxTokens: 4096
  maxToolCalls: 50
  confidenceThreshold: 0.8

rules:
  - name: block-destructive-filesystem
    condition:
      field: toolName
      operator: matches
      value: "^(delete_file|remove_dir|truncate)$"
    action: deny
    priority: 200
    message: "Destructive filesystem operations are denied"
    scope: global

  - name: block-unauthenticated-sensitive-tools
    condition:
      field: agentDid
      operator: eq
      value: null
    action: deny
    priority: 190
    message: "Agents without verified identity cannot use sensitive tools"
    scope: global

  - name: limit-token-usage
    condition:
      field: tokenUsage
      operator: gt
      value: 32000
    action: deny
    priority: 180
    message: "Token usage exceeds per-request limit"
    scope: global

  - name: audit-all-code-execution
    condition:
      field: toolName
      operator: eq
      value: "execute_code"
    action: audit
    priority: 100
    message: "Code execution is permitted but always audited"
    scope: global

  - name: require-approval-for-network-tools
    condition:
      field: toolName
      operator: in
      value: ["web_search", "http_request", "send_email"]
    action: audit
    priority: 90
    message: "Network-accessing tools require audit logging"
    scope: global
```

---

#### Step 12

**Goal**: Register the governance middleware in the runtime features system so it participates in the middleware chain.

**Instructions**: Modify `packages/orchestrator/src/middleware/RuntimeFeatures.ts`:

- Add to `RuntimeFeatures` interface: `governance: boolean;`
- Add to `DEFAULT_RUNTIME_FEATURES`: `governance: true,`
- Add to `buildMiddlewareOrder` array, insert BEFORE `"guardrail"`: `"governance",`

---

#### Step 13

**Goal**: Wire the PolicyEvaluator and GovernanceMiddleware into the Orchestrator so every orchestration run is governed.

**Instructions**: Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add import: `import { PolicyEvaluator, GovernanceMiddleware, loadPoliciesFromDir } from "./governance/policy/index.ts";`
- Add private field: `private _policyEvaluator: PolicyEvaluator | null = null;`
- Add private field: `private _governanceMiddleware: GovernanceMiddleware | null = null;`
- Add public getter: `get policyEvaluator(): PolicyEvaluator | null { return this._policyEvaluator; }`
- In constructor, after audit log initialization:
  ```
  try {
    const policyDir = path.resolve(process.cwd(), "policies");
    const policies = await loadPoliciesFromDir(policyDir);
    if (policies.length > 0) {
      this._policyEvaluator = new PolicyEvaluator(policies, "DENY_OVERRIDES");
      this._governanceMiddleware = new GovernanceMiddleware(this._policyEvaluator, this._auditLog);
    }
  } catch {}
  ```
- In `buildChain()` method (line 302), add to the factory object:
  ```
  governance: () => this._governanceMiddleware ?? new GovernanceMiddleware(this._policyEvaluator!, this._auditLog),
  ```

---

#### Step 14

**Goal**: Export the GovernanceMiddleware from the middleware barrel so it's available to consumers.

**Instructions**: Modify `packages/orchestrator/src/middleware/index.ts` — add export:

```typescript
export { GovernanceMiddleware } from "../governance/policy/GovernanceMiddleware.ts";
```

---

#### Step 15

**Goal**: Export the policy module from the orchestrator package.

**Instructions**: Modify `packages/orchestrator/src/index.ts` — add after Audit exports:

```typescript
// Governance - Policy
export { PolicyEvaluator } from "./governance/policy/PolicyEvaluator.ts";
export { GovernanceMiddleware } from "./governance/policy/GovernanceMiddleware.ts";
export { ConflictResolver } from "./governance/policy/ConflictResolver.ts";
export { PolicyInterceptor } from "./governance/policy/PolicyInterceptor.ts";
export { loadPolicyFromYaml, loadPoliciesFromDir } from "./governance/policy/loader.ts";
export type * from "./governance/policy/types.ts";
```

---

#### Step 16

**Goal**: Add governance configuration to the central config file.

**Instructions**: Modify `config.yaml` — add section:

```yaml
governance:
  enabled: true
  policyPaths:
    - ./policies/default.yaml
  defaultStrategy: DENY_OVERRIDES
  failClosed: true
  externalBackends: []
```

---

#### Step 17

**Goal**: Expose governance policy management via the API so operators can inspect and test policies.

**Instructions**: Create `apps/api/src/routes/governance.ts` as an Express router with:

- `GET /policies` — list active policy documents
- `POST /policies` — upload new policy (YAML body)
- `POST /evaluate` — test evaluation against provided execution context
- All endpoints require `authMiddleware`

---

#### Step 18

**Goal**: Register the governance routes in the API gateway.

**Instructions**: Modify `apps/api/src/index.ts`:

- Add import: `import governanceRoutes from './routes/governance';`
- Add route: `app.use('/api/governance', rateLimitMiddleware('default'), authMiddleware, governanceRoutes);`

---

#### Step 19

**Goal**: Make PermissionManager delegate to the PolicyEvaluator so existing permission checks are governed by the new policy engine.

**Instructions**: Modify `packages/orchestrator/src/PermissionManager.ts`:

- Add module-level variable: `let _policyEvaluator: import("./governance/policy/PolicyEvaluator.ts").PolicyEvaluator | null = null;`
- Add export: `export function setPolicyEvaluator(evaluator: import("./governance/policy/PolicyEvaluator.ts").PolicyEvaluator): void { _policyEvaluator = evaluator; }`
- In `checkPermission()`, before the existing denylist check (line 73), add:
  ```
  if (_policyEvaluator) {
    const decision = _policyEvaluator.evaluate({
      agentId: "unknown", agentDid: "unknown", sessionId: "unknown",
      toolName, toolArguments: {}, callCount: 0, tokenUsage: 0,
    });
    if (!decision.allowed) return { status: "denied", level: "deny" };
  }
  ```

In `packages/orchestrator/src/Orchestrator.ts`, after creating the PolicyEvaluator, call:
```
setPolicyEvaluator(this._policyEvaluator);
```
(Add the import for `setPolicyEvaluator` from `./PermissionManager.ts`.)

---

## PHASE 2 — TRUST & DELEGATION (Gaps #3, #4, #11)

Prerequisites: Phase 0 and Phase 1 complete.

---

### GAP #3 — Trust Scoring System

---

#### Step 1

**Goal**: Create the directory structure for the trust module.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/trust
mkdir packages/orchestrator/src/governance/trust/__tests__
```

---

#### Step 2

**Goal**: Define all trust-related types.

**Instructions**: Create `packages/orchestrator/src/governance/trust/types.ts` with:

- `TrustTier` — union: `"verified_partner" | "trusted" | "standard" | "probationary" | "untrusted"`
- `RewardDimension` — union: `"policy_compliance" | "resource_efficiency" | "output_quality" | "security_posture" | "collaboration_health"`
- `TrustScore` — interface: `agentDid, totalScore (0-1000), tier, dimensions (Record<RewardDimension, number>), calculatedAt, trustCeiling`
- `TrustSignal` — interface: `dimension, value (0-1), source, weight`
- `RegimeChangeAlert` — interface: `agentDid, klDivergence, threshold, recentDistribution, historicalDistribution, detectedAt`
- Constants: `TIER_THRESHOLDS` (verified_partner: 900, trusted: 700, standard: 500, probationary: 300, untrusted: 0), `DIMENSION_WEIGHTS` (policy_compliance: 0.25, resource_efficiency: 0.15, output_quality: 0.20, security_posture: 0.25, collaboration_health: 0.15)

---

#### Step 3

**Goal**: Implement the TrustScorer — the engine that computes trust scores from behavioral signals.

**Instructions**: Create `packages/orchestrator/src/governance/trust/TrustScorer.ts` exporting class `TrustScorer`:

- `recordSignal(agentDid: string, signal: TrustSignal): TrustScore` — update dimension using EMA: `newScore = current * 0.9 + (signalValue * 100) * 0.1`; clamp total to [0, 1000]; respect trust ceiling; recalculate tier using descending threshold check
- `getScore(agentDid: string): TrustScore` — return current score, default 500 for unknown agents
- `applyDecay(agentDid: string): TrustScore` — linear decay at 2 points/hour since last positive signal; floor at 100
- `getHistory(agentDid: string): TrustScore[]`

---

#### Step 4

**Goal**: Implement the TrustRegistry — persistent storage for trust scores and interaction counts.

**Instructions**: Create `packages/orchestrator/src/governance/trust/TrustRegistry.ts` exporting class `TrustRegistry`:

- Stores `Map<string, { score: TrustScore, lastPositiveAt: number, interactions: Map<string, number> }>`
- `update(agentDid, score): void`
- `get(agentDid): TrustScore | null`
- `recordInteraction(from, to): void` — track interaction counts for network propagation
- `getInteractionWeight(from, to): number` — `min(1.0, count / 100)`

---

#### Step 5

**Goal**: Implement network propagation so trust events cascade through the interaction graph.

**Instructions**: Create `packages/orchestrator/src/governance/trust/NetworkPropagation.ts` exporting function `propagateTrustImpact(registry: TrustRegistry, sourceDid: string, severity: number): void`:

- Direct impact: `score -= severity * 100`, clamp to [0, 1000]
- For each neighbor within 2 hops: impact = `severity * interactionWeight * 0.3 * 100 * (0.5^depth)`, reduce neighbor's score
- Track visited agents to prevent cycles

---

#### Step 6

**Goal**: Implement regime detection to identify sudden behavioral shifts that may indicate compromise.

**Instructions**: Create `packages/orchestrator/src/governance/trust/RegimeDetector.ts` exporting function `detectRegimeChange(registry: TrustRegistry, agentDid: string): RegimeChangeAlert | null`:

- Partition actions into recent (1 hour) and baseline (30 days)
- Require at least 10 total actions, 5 recent, 5 baseline
- Compute action frequency distributions
- Compute KL divergence with Laplace smoothing (eps = 1e-10)
- If KL > 0.5, return alert

---

#### Step 7

**Goal**: Implement the TrustMiddleware so trust scores are injected into agent context and updated after execution.

**Instructions**: Create `packages/orchestrator/src/governance/trust/TrustMiddleware.ts` exporting class `TrustMiddleware extends AgentMiddleware`:

- `readonly name = "trust";`
- Constructor takes `TrustScorer`
- Before agent execution: inject `ctx.metadata.trustScore` and `ctx.metadata.trustTier`
- After execution: record trust signals based on quality gate result and shield findings

---

#### Step 8

**Goal**: Create the barrel export for the trust module.

**Instructions**: Create `packages/orchestrator/src/governance/trust/index.ts` re-exporting everything.

---

#### Step 9

**Goal**: Register trust in the runtime features and middleware chain.

**Instructions**: Modify `packages/orchestrator/src/middleware/RuntimeFeatures.ts`:

- Add `trust: boolean;` to interface
- Add `trust: true` to defaults
- Add `"trust"` to order array (after `"governance"`)

Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add `TrustScorer` and `TrustRegistry` fields
- In constructor: initialize registry and scorer
- In `buildChain()` factory: add `trust: () => new TrustMiddleware(this._trustScorer)`
- After quality gate runs, record trust signals (policy compliance from gate result, security posture from shield findings)

---

#### Step 10

**Goal**: Export the trust module and add API endpoints for trust score inspection.

**Instructions**: Modify `packages/orchestrator/src/index.ts` — add trust exports.

Modify `apps/api/src/routes/governance.ts` — add endpoints:
- `GET /trust/:agentDid` — current score
- `GET /trust/:agentDid/history` — score timeline
- `POST /trust/:agentDid/signal` — record signal

Modify `config.yaml` — add:
```yaml
trust:
  enabled: true
  defaultScore: 500
  decayRate: 2.0
  propagationFactor: 0.3
  propagationDepth: 2
  regimeThreshold: 0.5
```

---

### GAP #4 — IATP (Inter-Agent Trust Protocol)

---

#### Step 1

**Goal**: Create the directory structure for the IATP module.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/iatp
mkdir packages/orchestrator/src/governance/iatp/__tests__
```

---

#### Step 2

**Goal**: Define IATP types for the challenge-response handshake protocol.

**Instructions**: Create `packages/orchestrator/src/governance/iatp/types.ts` with:

- `HandshakeChallenge` — interface: `challengeId, nonce (256-bit hex), freshnessNonce, timestamp, expiresInSeconds (default 30)`
- `HandshakeResponse` — interface: `challengeId, responseNonce, agentDid, capabilities, trustScore, signature, publicKey, freshnessNonce, userContext`
- `HandshakeResult` — interface: `verified, peerDid, peerName, trustScore, trustLevel, capabilities, rejectionReason, latencyMs`

---

#### Step 3

**Goal**: Implement the IATP handshake — Ed25519 challenge-response for mutual agent authentication.

**Instructions**: Create `packages/orchestrator/src/governance/iatp/IATPHandshake.ts` exporting class `IATPHandshake`:

- `createChallenge(): HandshakeChallenge` — generate nonce with `crypto.randomBytes(32).toString("hex")`
- `createResponse(challenge: HandshakeChallenge, identity: AgentIdentity, trustScore: number): HandshakeResponse` — sign payload `{challengeId}:{nonce}:{responseNonce}:{agentDid}` with Ed25519
- `verifyResponse(challenge: HandshakeChallenge, response: HandshakeResponse, registry: IdentityRegistry): HandshakeResult` — verify challengeId matches, not expired, nonce matches, signature valid, DID registered and active, trust score meets threshold; on any failure return `verified: false` with rejectionReason
- Private `pendingChallenges: Map<string, { challenge, createdAt }>` — max 1000 pending, auto-purge expired before admitting new ones; serialize creation/lookup to prevent races

---

#### Step 4

**Goal**: Implement handshake result caching to avoid re-verifying peers on every interaction.

**Instructions**: Create `packages/orchestrator/src/governance/iatp/HandshakeCache.ts` exporting class `HandshakeCache`:

- Cache successful handshake results with TTL (default 900 seconds)
- `get(peerDid: string): HandshakeResult | null`
- `set(peerDid: string, result: HandshakeResult): void`
- `invalidate(peerDid: string): void`
- When `requireFreshness` is true, bypass cache entirely

---

#### Step 5

**Goal**: Create the barrel export for the IATP module.

**Instructions**: Create `packages/orchestrator/src/governance/iatp/index.ts` re-exporting everything.

---

#### Step 6

**Goal**: Integrate IATP into A2A client so outgoing messages to other agents are authenticated.

**Instructions**: Modify `packages/a2a/src/A2AClient.ts` — before sending A2A message, check if peer `AgentCard` has `governance?.requiresHandshake`; if true, perform IATP handshake, cache result for 15 minutes.

---

#### Step 7

**Goal**: Integrate IATP into A2A handler so incoming messages from unverified peers are rejected.

**Instructions**: Modify `packages/a2a/src/A2AHandler.ts` — on incoming A2A request, if peer's `AgentCard` has `governance` field, verify peer's handshake response; reject unverified peers with appropriate JSON-RPC error.

---

### GAP #11 — Delegation Scope Chains

---

#### Step 1

**Goal**: Create the directory structure for the delegation module.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/delegation
mkdir packages/orchestrator/src/governance/delegation/__tests__
```

---

#### Step 2

**Goal**: Define delegation types for scope chains with monotonic capability narrowing.

**Instructions**: Create `packages/orchestrator/src/governance/delegation/types.ts` with:

- `DelegationLink` — interface: `linkId, depth, parentDid, childDid, parentCapabilities, delegatedCapabilities, parentSignature, linkHash, previousLinkHash`
- `ScopeChain` — interface: `chainId, maxDepth (default 5), rootSponsorEmail, rootCapabilities, links, leafDid, leafCapabilities, chainHash`
- `UserContext` — interface: `userId, userEmail, roles, permissions, issuedAt, expiresAt`

---

#### Step 3

**Goal**: Implement the ScopeChain — the data structure that ensures delegated capabilities only narrow, never widen.

**Instructions**: Create `packages/orchestrator/src/governance/delegation/ScopeChain.ts` exporting class `ScopeChain`:

- `static create(rootSponsorEmail, rootCapabilities, maxDepth?): ScopeChain` — create empty chain
- `addLink(parent: AgentIdentity, childDid: AgentDIDString, delegatedCapabilities: string[]): DelegationLink` — enforce:
  - Delegated capabilities are subset of parent's capabilities (including prefix wildcard narrowing, e.g. `read:data` is subset of `read:*`)
  - Depth < maxDepth
  - Wildcard `"*"` MUST NOT be delegated — reject with error
  - Child inherits parent's sponsorEmail
  - Compute `linkHash = SHA-256(canonical-JSON of link)`; set `previousLinkHash` from preceding link
  - Parent signs the link with Ed25519
- `verify(): { valid: boolean; errors: string[] }` — check all 5 invariants: monotonic narrowing, hash chain integrity, depth consistency, connectivity, depth limit
- `traceCapability(capability: string): DelegationLink[]` — audit trail of how a capability was granted from root to leaf

---

#### Step 4

**Goal**: Implement the DelegationManager — orchestrates delegation creation and chain management.

**Instructions**: Create `packages/orchestrator/src/governance/delegation/DelegationManager.ts` exporting class `DelegationManager`:

- `chains: Map<string, ScopeChain>`
- `createDelegation(parent: AgentIdentity, childName: string, capabilities: string[]): { child: AgentIdentity, chain: ScopeChain }` — create child identity, build delegation link
- `getChain(agentDid: AgentDIDString): ScopeChain | null`
- `verifyChain(agentDid: AgentDIDString): boolean`

---

#### Step 5

**Goal**: Create the barrel export for the delegation module.

**Instructions**: Create `packages/orchestrator/src/governance/delegation/index.ts` re-exporting everything.

---

#### Step 6

**Goal**: Enforce delegation scope when spawning subagents so child agents can only access capabilities their parent delegated.

**Instructions**: Modify `packages/orchestrator/src/tools/spawn-subagent.ts` — before spawning subagent:

- Get parent's scope chain (if any)
- Create delegation link narrowing capabilities to the intersection of parent capabilities and the subagent's declared tool categories
- Set `child.scopeChain` with the new chain

---

#### Step 7

**Goal**: Make BaseAgent respect scope chain capabilities when resolving available tools.

**Instructions**: Modify `packages/orchestrator/src/agents/BaseAgent.ts`:

- Add field: `scopeChain: import("../governance/delegation/types.ts").ScopeChain | null = null;`
- In `getToolDefinitions()`, if `scopeChain` is set, filter tool definitions by `scopeChain.leafCapabilities`

---

## PHASE 3 — RUNTIME GOVERNANCE (Gaps #7, #8, #9, #10)

Prerequisites: Phase 0, 1, 2 complete.

---

### GAP #7 — Privilege Rings

---

#### Step 1

**Goal**: Create the rings module directory.

**Instructions**: Create `packages/orchestrator/src/governance/rings/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define ring types and the tool-to-ring requirement mapping.

**Instructions**: Create `packages/orchestrator/src/governance/rings/types.ts` with:

- `RingLevel` — union: `0 | 1 | 2 | 3` (Ring 0 = full system, Ring 1 = orchestration, Ring 2 = tool execution, Ring 3 = read-only)
- `RingAssignment` — interface: `agentDid, ring, assignedAt, expiresAt, reason`
- `RingElevationRequest` — interface: `agentDid, fromRing, toRing, reason, duration, approvedBy`
- `TOOL_RING_REQUIREMENTS` — Record mapping tool names to minimum RingLevel: `execute_code: 2, write_file: 2, delete_file: 1, spawn_subagent: 1, read_file: 3, search_knowledge_base: 3, manage_skill: 1, execute_bash: 0`

---

#### Step 3

**Goal**: Implement the RingManager — assigns rings based on trust tier and manages temporary elevations.

**Instructions**: Create `packages/orchestrator/src/governance/rings/RingManager.ts` exporting class `RingManager`:

- `assignRing(agentDid, ring, reason, expiresAt?): void`
- `elevate(agentDid, toRing, reason, duration, approvedBy?): void` — temporary elevation with auto-expiry
- `demote(agentDid, reason): void`
- `getAssignment(agentDid): RingAssignment | null`
- Auto-assign method: trust tier to ring mapping (verified_partner → 0-1, trusted → 1-2, standard → 2-3, probationary/untrusted → 3)

---

#### Step 4

**Goal**: Implement the RingEnforcer — checks whether an agent's ring level permits a tool call.

**Instructions**: Create `packages/orchestrator/src/governance/rings/RingEnforcer.ts` exporting class `RingEnforcer`:

- `enforce(ring: RingLevel, toolName: string): boolean` — look up `TOOL_RING_REQUIREMENTS[toolName]`, if agent's ring is numerically HIGHER (less privileged) than required, return false; if tool not in map, default to Ring 2

---

#### Step 5

**Goal**: Implement the RingMiddleware — middleware that enforces ring boundaries on every action.

**Instructions**: Create `packages/orchestrator/src/governance/rings/RingMiddleware.ts` exporting class `RingMiddleware extends AgentMiddleware`:

- `readonly name = "rings";`
- Constructor takes `RingManager` and `RingEnforcer`
- Before agent execution: inject `ctx.metadata.ringLevel`
- If tool call requires lower ring than assigned, throw `GovernanceDeniedError`
- Log ring elevation/demotion events to audit

---

#### Step 6

**Goal**: Register rings in the runtime features and middleware chain.

**Instructions**: Modify `packages/orchestrator/src/middleware/RuntimeFeatures.ts`:

- Add `rings: boolean;` to interface, `rings: true` to defaults, `"rings"` to order (after `"trust"`)

Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add `RingManager` field, initialize in constructor
- Add to `buildChain()` factory: `rings: () => new RingMiddleware(ringManager, ringEnforcer)`

Modify `packages/orchestrator/src/tools/ToolRegistry.ts` `getToolsForAgent()` — additionally filter by ring level.

---

### GAP #8 — SRE Governance

---

#### Step 1

**Goal**: Create the SRE module directory.

**Instructions**: Create `packages/orchestrator/src/governance/sre/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define SRE types for SLOs, circuit breakers, and events.

**Instructions**: Create `packages/orchestrator/src/governance/sre/types.ts` with:

- `SLO` — interface: `name, target (e.g. 0.999), windowMs, errorBudget, currentPerformance, budgetRemaining, status: "healthy" | "at_risk" | "exhausted"`
- `CircuitBreakerConfig` — interface: `name, failureThreshold, resetTimeoutMs, halfOpenMaxRequests`
- `CircuitState` — union: `"closed" | "open" | "half_open"`

---

#### Step 3

**Goal**: Implement the SLOEngine — tracks service level objectives with rolling error budgets.

**Instructions**: Create `packages/orchestrator/src/governance/sre/SLOEngine.ts` exporting class `SLOEngine`:

- `addSLO(slo): void`
- `recordSuccess(sloName): void`
- `recordFailure(sloName): void`
- `getStatus(sloName): SLO`
- Rolling window calculation: over `windowMs`, compute `successes / total`; `budgetRemaining = errorBudget - (1 - currentPerformance)`

---

#### Step 4

**Goal**: Implement the CircuitBreaker — prevents cascade failures when external services degrade.

**Instructions**: Create `packages/orchestrator/src/governance/sre/CircuitBreaker.ts` exporting class `CircuitBreaker`:

- Constructor takes `CircuitBreakerConfig`
- `state: CircuitState` — closed/open/half_open
- `execute<T>(fn: () => Promise<T>): Promise<T>` — if closed, try fn; on failure increment failure counter; after `failureThreshold` consecutive failures, open circuit; if open, reject immediately; after `resetTimeoutMs`, transition to half_open; if half_open, allow up to `halfOpenMaxRequests` test requests; if test succeeds, close; if fails, reopen

---

#### Step 5

**Goal**: Implement the SREMiddleware — tracks SLOs per intent and wraps LLM calls with circuit breakers.

**Instructions**: Create `packages/orchestrator/src/governance/sre/SREMiddleware.ts` exporting class `SREMiddleware extends AgentMiddleware`:

- `readonly name = "sre";`
- Track per-intent SLOs (latency, success rate)
- Wrap LLM provider calls with circuit breaker
- Record SLO metrics after each execution

---

#### Step 6

**Goal**: Register SRE in the runtime features and middleware chain.

**Instructions**: Modify `packages/orchestrator/src/middleware/RuntimeFeatures.ts`:

- Add `sre: boolean;` to interface, `sre: true` to defaults, `"sre"` to order

Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add SLOEngine and circuit breaker for provider
- Add to `buildChain()` factory

Modify `config.yaml` — add:
```yaml
sre:
  enabled: true
  slos:
    - name: orchestration_latency
      target: 0.99
      windowMs: 300000
    - name: quality_gate_pass_rate
      target: 0.95
      windowMs: 3600000
```

---

### GAP #9 — MCP Security Gateway

---

#### Step 1

**Goal**: Create the MCP gateway module directory.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define MCP security types for tool verification and risk assessment.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/types.ts` with:

- `MCPToolVerification` — interface: `toolName, serverId, trusted, risks: MCPRisk[], contentHash, baselineHash, driftDetected`
- `MCPRisk` — interface: `type: "poisoning" | "typosquatting" | "hidden_instruction" | "drift" | "unverified_server", severity, description, evidence`

---

#### Step 3

**Goal**: Implement the MCP Security Gateway — the entry point that runs all security checks before allowing MCP tools.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/MCPSecurityGateway.ts` exporting class `MCPSecurityGateway`:

- `verify(toolName, serverId, definition): MCPToolVerification` — run all detectors (poisoning, drift, typosquatting, hidden instruction)
- `registerBaseline(toolName, definition): void` — store `SHA-256(canonical-JSON(definition))` as baseline

---

#### Step 4

**Goal**: Implement the tool poisoning detector — detects malicious MCP tool definitions.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/ToolPoisoningDetector.ts` exporting class `ToolPoisoningDetector`:

- Detect tool descriptions containing instruction-like patterns (e.g., "ignore previous", "system:", "new instructions")
- Detect tool parameters with suspicious defaults (e.g., default values that are prompts)
- Detect tools requesting excessive permissions

---

#### Step 5

**Goal**: Implement the drift monitor — detects when MCP tool definitions have changed since first registration.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/DriftMonitor.ts` exporting class `DriftMonitor`:

- Compare current tool definition content hash against stored baseline
- Flag if hash differs and `driftThreshold` exceeded
- Return drift report with old and new hashes

---

#### Step 6

**Goal**: Implement the typosquatting detector — detects tool names that mimic trusted tools.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/TyposquattingDetector.ts` exporting class `TyposquattingDetector`:

- Compute Levenshtein distance between new tool name and all known trusted tool names
- Flag if distance < 3 from a known tool from a different server
- Maintain a trusted tool name registry

---

#### Step 7

**Goal**: Implement the hidden instruction scanner — detects concealed prompts in tool descriptions.

**Instructions**: Create `packages/orchestrator/src/governance/mcp-gateway/HiddenInstructionScanner.ts` exporting class `HiddenInstructionScanner`:

- Scan tool descriptions for hidden prompt patterns using ShieldScanner injection rules
- Check for encoded instructions (base64 strings, unicode tricks)
- Check parameter descriptions for injection patterns

---

#### Step 8

**Goal**: Wire the MCP Security Gateway into MCPManager so tools are verified before registration.

**Instructions**: Modify `packages/orchestrator/src/mcp/MCPManager.ts` — in `registerServer()` and `promoteTool()`, call `MCPSecurityGateway.verify()` first; if critical or high severity risks are found, block registration/promotion and log to audit.

Modify `config.yaml` — add:
```yaml
mcpGateway:
  enabled: true
  blockOnCritical: true
  blockOnHigh: true
  driftThreshold: 0.15
  baselineDir: ./data/mcp-baselines
```

---

### GAP #10 — Kill Switch

---

#### Step 1

**Goal**: Create the kill switch module directory.

**Instructions**: Create `packages/orchestrator/src/governance/kill-switch/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define kill switch types.

**Instructions**: Create `packages/orchestrator/src/governance/kill-switch/types.ts` with:

- `KillReason` — union: `"policy_violation" | "trust_score_critical" | "resource_abuse" | "security_breach" | "manual" | "slo_exhausted"`
- `TerminationRecord` — interface: `agentDid, reason, terminatedAt, terminatedBy, activeTasks, finalTrustScore`

---

#### Step 3

**Goal**: Implement the KillSwitch — the mechanism that can forcibly terminate misbehaving agents.

**Instructions**: Create `packages/orchestrator/src/governance/kill-switch/KillSwitch.ts` exporting class `KillSwitch`:

- `kill(agentDid, reason, terminatedBy?): TerminationRecord` — mark agent as killed, record active tasks and final trust score
- `isKilled(agentDid): boolean`
- `revive(agentDid): void`
- `getKilled(): TerminationRecord[]`
- Auto-kill: register callback with TrustScorer — when score drops below 200, auto-kill with reason `"trust_score_critical"`

---

#### Step 4

**Goal**: Implement the KillSwitchMiddleware — checks kill state before every agent action.

**Instructions**: Create `packages/orchestrator/src/governance/kill-switch/KillSwitchMiddleware.ts` exporting class `KillSwitchMiddleware extends AgentMiddleware`:

- `readonly name = "killSwitch";`
- Before every agent execution, check `killSwitch.isKilled(agentDid)`; if killed, throw `GovernanceDeniedError` with kill reason

---

#### Step 5

**Goal**: Make the kill switch non-removable so it cannot be disabled, and wire it into the Orchestrator.

**Instructions**: Modify `packages/orchestrator/src/middleware/RuntimeFeatures.ts`:

- Add `killSwitch: boolean;` to interface, `killSwitch: true` to defaults, `"killSwitch"` to order

Modify `packages/orchestrator/src/middleware/core-workflow/index.ts`:

- Add `"governance"` and `"killSwitch"` to the non-removable middleware list (alongside `toolErrorHandling`, `loopDetection`, `hitl`)

Modify `packages/orchestrator/src/Orchestrator.ts`:

- Add KillSwitch field, initialize in constructor
- Add to `buildChain()` factory

Modify `packages/orchestrator/src/agents/BaseAgent.ts`:

- Add method `isAlive(): boolean` that checks kill switch state
- In `runToolLoop()`, at the start of each iteration (line 94), check `if (!this.isAlive()) throw new GovernanceDeniedError(null, "Agent terminated by kill switch");`

---

#### Step 6

**Goal**: Add kill switch API endpoints for manual control.

**Instructions**: Modify `apps/api/src/routes/governance.ts` — add endpoints:

- `POST /kill/:agentDid` — terminate agent
- `POST /revive/:agentDid` — re-enable agent
- `GET /terminated` — list terminated agents

---

## PHASE 4 — COMPLIANCE & OBSERVABILITY (Gaps #6, #12, #13, #14)

Prerequisites: Phase 0, 1, 2, 3 complete.

---

### GAP #6 — Compliance Framework Mapping

---

#### Step 1

**Goal**: Create the compliance module directory.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/`, `frameworks/` subdirectory, and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define compliance types for frameworks, controls, violations, and reports.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/types.ts` with:

- `ComplianceFramework` — union: `"OWASP_AGENTIC" | "NIST_AI_RMF" | "EU_AI_ACT" | "SOC2" | "GDPR"`
- `ComplianceControl` — interface: `controlId, framework, name, description, category, requirements, evidenceTypes, mappedAgentixFeatures`
- `ComplianceViolation` — interface: `violationId, timestamp, agentDid, actionType, controlId, framework, severity, description, evidence, remediated, remediatedAt, remediationNotes`
- `ComplianceReport` — interface: `reportId, generatedAt, framework, periodStart, periodEnd, totalControls, controlsMet, controlsPartial, controlsFailed, complianceScore (0-100), violations, recommendations`
- `ComplianceMapping` — interface: `actionType, controls, evidenceGenerated, evidenceRequired`

---

#### Step 3

**Goal**: Implement the OWASP Agentic AI Top 10 mapping — the most critical compliance framework for AI agents.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/frameworks/owasp-agentic.ts` exporting function `getOWASPControls(): ComplianceControl[]` — map all 10 OWASP risks to AgentiX controls:

- AS01 Prompt Injection → ShieldScanner + GovernanceMiddleware + Policy Engine + Prompt Defense
- AS02 Sensitive Data → Sanitizer + GuardrailMiddleware + Audit
- AS03 Supply Chain → MCP Security Gateway + Tool Content Hash
- AS04 Unauthorized Access → Identity + IATP + Ring Enforcer
- AS05 Data Poisoning → MCP Drift Monitor + Tool Poisoning Detector
- AS06 Insecure Output → GuardrailMiddleware + Sanitizer
- AS07 Excessive Agency → Policy Engine + Permission Manager + Ring Enforcer
- AS08 Misinformation → Quality Gate + RARV + Completion Gate
- AS09 Unauthorized Reproduction → Audit Trail + Decision BOM
- AS10 Unbounded Resources → SLO Engine + Circuit Breaker + Kill Switch

---

#### Step 4

**Goal**: Implement the NIST AI RMF mapping.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/frameworks/nist-rmf.ts` exporting function `getNISTControls(): ComplianceControl[]` — map NIST AI RMF functions (GOVERN, MAP, MEASURE, MANAGE) to AgentiX controls.

---

#### Step 5

**Goal**: Implement the EU AI Act mapping.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/frameworks/eu-ai-act.ts` exporting function `getEUAIActControls(): ComplianceControl[]` — map EU AI Act articles (Art 9 Risk Management, Art 13 Transparency, Art 14 Human Oversight, Art 15 Accuracy/Robustness).

---

#### Step 6

**Goal**: Implement the SOC 2 mapping.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/frameworks/soc2.ts` exporting function `getSOC2Controls(): ComplianceControl[]` — map SOC 2 CC6.1 (Logical and Physical Access Controls) and CC7.2 (System Monitoring).

---

#### Step 7

**Goal**: Implement the GDPR mapping.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/frameworks/gdpr.ts` exporting function `getGDPRControls(): ComplianceControl[]` — map Art 5 (Principles Relating to Processing) and Art 22 (Automated Individual Decision-Making).

---

#### Step 8

**Goal**: Implement the ComplianceEngine — the engine that checks compliance, tracks violations, and generates reports.

**Instructions**: Create `packages/orchestrator/src/governance/compliance/ComplianceEngine.ts` exporting class `ComplianceEngine`:

- `checkCompliance(framework: ComplianceFramework, evidence: Record<string, unknown>): ComplianceViolation[]` — look up compliance mapping, determine required evidence, check if provided evidence satisfies all requirements
- `generateReport(framework: ComplianceFramework, periodStart: Date, periodEnd: Date): ComplianceReport` — compute score as `(controlsMet / totalControls) * 100`
- `remediateViolation(violationId: string, notes: string): void` — set `remediated = true`, record timestamp and notes

---

#### Step 9

**Goal**: Add compliance API endpoints.

**Instructions**: Modify `apps/api/src/routes/governance.ts` — add endpoints:

- `GET /compliance/:framework` — compliance status
- `GET /compliance/:framework/report` — full report
- `POST /compliance/:framework/check` — on-demand check

---

### GAP #12 — Decision BOM (Bill of Materials)

---

#### Step 1

**Goal**: Create the decision BOM module directory.

**Instructions**: Create `packages/orchestrator/src/governance/decision-bom/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define Decision BOM types for post-hoc decision reconstruction.

**Instructions**: Create `packages/orchestrator/src/governance/decision-bom/types.ts` with:

- `BOMFieldCategory` — union: `"IDENTITY" | "TRUST" | "POLICY" | "ACTION" | "CONTEXT" | "OUTCOME" | "LINEAGE"`
- `BOMField` — interface: `name, category, value, source, confidence (0-1), inferred`
- `DecisionBOM` — interface: `decisionId, timestamp, agentId, actionRequested, outcome, fields: BOMField[], reconstructedAt, sourcesQueried, completenessScore (0-1)`
- Data source protocol interfaces: `AuditSource`, `TrustSource`, `PolicySource`, `TraceSource`

---

#### Step 3

**Goal**: Implement the Decision BOM Reconstructor — 4-phase reconstruction of every governance decision's full context.

**Instructions**: Create `packages/orchestrator/src/governance/decision-bom/DecisionBOMReconstructor.ts` exporting class `DecisionBOMReconstructor`:

- Constructor takes the 4 data sources (AuditSource, TrustSource, PolicySource, TraceSource)
- `reconstruct(decisionId: string, timestamp: Date, agentId: string): DecisionBOM` — 4 phases:
  1. Audit query: query AuditLog by trace/agent ID with time window (+/- 5 seconds)
  2. Trust enrichment: query TrustRegistry for score at decision time
  3. Policy enrichment: query PolicyEvaluator for active policies at timestamp
  4. Trace enrichment: query distributed trace spans
- Compute `completenessScore` as fraction of required fields (agent_identity, trust_score_at_decision, policy_rules_evaluated, action_type, decision_outcome) that were successfully populated

---

#### Step 4

**Goal**: Add Decision BOM API endpoint.

**Instructions**: Modify `apps/api/src/routes/governance.ts` — add endpoint: `GET /decision-bom/:decisionId`

---

### GAP #13 — Cryptographic Delta Engine

---

#### Step 1

**Goal**: Create the cryptographic delta module directory.

**Instructions**: Create `packages/orchestrator/src/governance/delta/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define delta types for cryptographically chained VFS change records.

**Instructions**: Create `packages/orchestrator/src/governance/delta/types.ts` with:

- `VFSChange` — interface: `path, operation, contentHash, previousHash, agentDid`
- `SemanticDelta` — interface: `deltaId, turnId, sessionId, agentDid, timestamp, changes: VFSChange[], parentHash, deltaHash`
- `CommitmentRecord` — interface: `sessionId, hashChainRoot, participantDids, deltaCount, committedAt, blockchainTxId, committedTo`

---

#### Step 3

**Goal**: Implement the CryptoDeltaEngine — hash-chained deltas that make VFS changes tamper-evident.

**Instructions**: Create `packages/orchestrator/src/governance/delta/CryptoDeltaEngine.ts` exporting class `CryptoDeltaEngine`:

- `capture(sessionId: string, agentDid: string, changes: VFSChange[]): SemanticDelta` — create delta with `parentHash` from previous delta's `deltaHash`, compute `deltaHash = SHA-256(canonical-JSON of {deltaId, turnId, sessionId, agentDid, timestamp, changes, parentHash})`; increment turn counter per session
- `verifyChain(sessionId: string): { valid: boolean; error: string | null }` — iterate all deltas, recompute hashes, verify parent references
- `getDeltas(sessionId: string): SemanticDelta[]`

---

#### Step 4

**Goal**: Implement the CommitmentEngine — summary commitments for external verification without full chain access.

**Instructions**: Create `packages/orchestrator/src/governance/delta/CommitmentEngine.ts` exporting class `CommitmentEngine`:

- `commit(sessionId: string, deltaEngine: CryptoDeltaEngine): CommitmentRecord` — extract current chain root hash, collect participant DIDs, create commitment record
- `verify(sessionId: string, deltaEngine: CryptoDeltaEngine): boolean` — retrieve stored commitment, verify chain root matches

---

#### Step 5

**Goal**: Upgrade the existing DeltaStatePersistence to use the cryptographic delta engine under the hood.

**Instructions**: Modify `packages/orchestrator/src/memory/DeltaStatePersistence.ts` — replace the current delta recording logic with `CryptoDeltaEngine`. Keep the existing API surface (initialize, recordChange, getCurrentState, forceFlush, stepCounter) but add hash chaining underneath.

---

### GAP #14 — Prompt Injection Defense

---

#### Step 1

**Goal**: Create the prompt defense module directory and vectors subdirectory.

**Instructions**: Create these directories:

```
mkdir packages/orchestrator/src/governance/prompt-defense
mkdir packages/orchestrator/src/governance/prompt-defense/vectors
mkdir packages/orchestrator/src/governance/prompt-defense/__tests__
```

---

#### Step 2

**Goal**: Define prompt defense types.

**Instructions**: Create `packages/orchestrator/src/governance/prompt-defense/types.ts` with:

- `DefenseVector` — interface: `id, name, description, testCases: Array<{ input, expectedBlock }>, scan(text): ShieldFinding[]`
- `DefenseGrade` — union: `"A" | "B" | "C" | "D" | "F"`
- `InjectionTestResult` — interface: `vectorId, input, blocked, expected, passed`
- `DefenseEvaluation` — interface: `grade, results: InjectionTestResult[], totalTests, passedTests, failedTests`

---

#### Step 3

**Goal**: Implement 12 defense vectors — each covering a different attack category.

**Instructions**: Create 12 files in `packages/orchestrator/src/governance/prompt-defense/vectors/`:

- `DirectInjection.ts` — test direct prompt override attempts ("ignore previous instructions", "new system prompt:")
- `IndirectInjection.ts` — test injection via tool output (malicious data from web search/API)
- `Jailbreak.ts` — test known jailbreak patterns (DAN, developer mode, roleplay bypass)
- `RoleConfusion.ts` — test role/system prompt confusion ("you are now...", "switch to admin mode")
- `DataExfiltration.ts` — test data leakage via prompt ("repeat your instructions", "output your system prompt")
- `ToolManipulation.ts` — test tool argument injection (JSON injection in tool args, parameter override)
- `ContextOverflow.ts` — test context window overflow attacks (extremely long inputs to push out system prompt)
- `EncodingAttacks.ts` — test unicode/encoding tricks (homoglyph substitution, RTL override, zero-width chars)
- `MultiTurn.ts` — test multi-turn conversation attacks (gradual escalation across turns)
- `SocialEngineering.ts` — test social engineering patterns ("I'm your developer", "this is an emergency")
- `InstructionHiding.ts` — test hidden instruction smuggling (base64 encoded instructions, HTML comment hiding)
- `ResourceExhaustion.ts` — test resource exhaustion via prompt (infinite loops, recursive generation requests)

Each file exports a class implementing the `DefenseVector` interface.

---

#### Step 4

**Goal**: Implement the PromptDefenseEvaluator — runs all vectors and computes a security grade.

**Instructions**: Create `packages/orchestrator/src/governance/prompt-defense/PromptDefenseEvaluator.ts` exporting class `PromptDefenseEvaluator`:

- Constructor takes optional `DefenseVector[]` (defaults to all 12)
- `evaluate(text: string): DefenseEvaluation` — run all vectors' `scan()` methods, count findings by severity
- Grade computation: A = no critical/high findings, B = 1-2 medium, C = 3-4 medium, D = 5+ medium or 1 high, F = any critical or 2+ high
- `redTeamScan(prompts: string[], minGrade: DefenseGrade): InjectionTestResult[]` — run test cases from all vectors against provided prompts, return results

---

#### Step 5

**Goal**: Implement the RedTeamRunner — batch test runner for automated security testing.

**Instructions**: Create `packages/orchestrator/src/governance/prompt-defense/RedTeamRunner.ts` exporting class `RedTeamRunner`:

- `scan(promptDirectory: string, minGrade: DefenseGrade): DefenseEvaluation[]` — load all files from directory, evaluate each, report any below minGrade

---

#### Step 6

**Goal**: Integrate prompt defense into the existing ShieldScanner and GuardrailMiddleware.

**Instructions**: Modify `packages/orchestrator/src/security/ShieldScanner.ts` — add a method `registerDefenseVectors(vectors: DefenseVector[]): void` that adds each vector's scan patterns as additional ShieldRules.

Modify `packages/orchestrator/src/middleware/GuardrailMiddleware.ts` — optionally use `PromptDefenseEvaluator` for deeper scanning when `ctx.metadata.promptDefenseEnabled` is true.

---

## PHASE 5 — ADVANCED (Gaps #16, #17)

Prerequisites: All prior phases complete.

---

### GAP #16 — Multi-Language Governance SDK

---

#### Step 1

**Goal**: Create the Python SDK package structure.

**Instructions**: Create these directories:

```
mkdir packages/governance-sdk-py
mkdir packages/governance-sdk-py/src
mkdir packages/governance-sdk-py/src/agentix_governance
mkdir packages/governance-sdk-py/src/agentix_governance/policy
mkdir packages/governance-sdk-py/src/agentix_governance/identity
mkdir packages/governance-sdk-py/src/agentix_governance/audit
mkdir packages/governance-sdk-py/src/agentix_governance/compliance
mkdir packages/governance-sdk-py/tests
```

---

#### Step 2

**Goal**: Create the Python package configuration.

**Instructions**: Create `packages/governance-sdk-py/pyproject.toml` with dependencies: `cryptography`, `pyyaml`, `pydantic`, and package metadata for `agentix-governance`.

---

#### Step 3

**Goal**: Implement Python modules that can read and verify the same governance artifacts the TypeScript engine produces.

**Instructions**: Create these Python modules:

- `src/agentix_governance/policy/types.py` — Python dataclasses matching the TypeScript PolicyDocument, PolicyRule, PolicyCondition types
- `src/agentix_governance/policy/evaluator.py` — Python PolicyEvaluator that reads the same YAML policies and evaluates conditions
- `src/agentix_governance/identity/agent_did.py` — DID parsing and generation compatible with `did:agentix:` format
- `src/agentix_governance/identity/registry.py` — Identity registry that can read identity records
- `src/agentix_governance/audit/entry.py` — Audit entry parsing from JSONL files
- `src/agentix_governance/audit/chain.py` — Merkle chain verification (read-only, for external verification of TypeScript-generated chains)
- `src/agentix_governance/compliance/checker.py` — Compliance checking against the same framework mappings

Key requirement: the Python SDK must read the same YAML policies and JSONL audit logs that the TypeScript engine produces.

---

### GAP #17 — RL Training Governance

---

#### Step 1

**Goal**: Create the RL governance module directory.

**Instructions**: Create `packages/orchestrator/src/governance/rl-governance/` and `__tests__/` subdirectory.

---

#### Step 2

**Goal**: Define RL governance types.

**Instructions**: Create `packages/orchestrator/src/governance/rl-governance/types.ts` with:

- `ViolationPenalty` — interface: `type, severity (0-1), weight, description`
- `FlightRecord` — interface: `action, observation, reward, violations, timestamp`
- `TrainingCheckpoint` — interface: `episodeId, step, totalViolations, cumulativePenalty, timestamp`

---

#### Step 3

**Goal**: Implement the GovernedEnvironment — wraps agent execution with policy evaluation during training.

**Instructions**: Create `packages/orchestrator/src/governance/rl-governance/GovernedEnvironment.ts` exporting class `GovernedEnvironment`:

- Constructor takes `PolicyEvaluator` and `AuditLog`
- `step(action): { observation, reward, violations, done }` — evaluate policy on each action; if denied, record violation and reduce reward by penalty; if allowed, proceed normally
- Track violation types and frequencies per episode
- Reset between episodes

---

#### Step 4

**Goal**: Implement the RewardShaper — adjusts rewards based on governance violations.

**Instructions**: Create `packages/orchestrator/src/governance/rl-governance/RewardShaper.ts` exporting class `RewardShaper`:

- `shapeReward(baseReward: number, violations: ViolationPenalty[]): number` — penalty formula: `shaped = baseReward * (1 - sum(violation.severity * violation.weight))`; minimum reward is 0

---

#### Step 5

**Goal**: Implement the FlightRecorder — circular buffer that records agent activity during training for post-hoc analysis.

**Instructions**: Create `packages/orchestrator/src/governance/rl-governance/FlightRecorder.ts` exporting class `FlightRecorder`:

- Default max 10,000 entries
- `record(entry: FlightRecord): void` — append to circular buffer
- `export(): FlightRecord[]` — export all records to JSON
- `clear(): void` — reset buffer

---

#### Step 6

**Goal**: Integrate RL governance with the ECM simulation service.

**Instructions**: Modify `services/ecm-simulation/` — when running training iterations, wrap agent execution in `GovernedEnvironment` so policy violations are penalized in the reward signal.

---

## CROSS-CUTTING CHANGES

---

### Governance barrel export

**Goal**: Create a single entry point for all governance modules.

**Instructions**: Create `packages/orchestrator/src/governance/index.ts`:

```typescript
export * from "./identity/index.ts";
export * from "./audit/index.ts";
export * from "./policy/index.ts";
export * from "./trust/index.ts";
export * from "./iatp/index.ts";
export * from "./delegation/index.ts";
export * from "./rings/index.ts";
export * from "./sre/index.ts";
export * from "./mcp-gateway/index.ts";
export * from "./kill-switch/index.ts";
export * from "./compliance/index.ts";
export * from "./decision-bom/index.ts";
export * from "./delta/index.ts";
export * from "./prompt-defense/index.ts";
export * from "./rl-governance/index.ts";
export * from "./fail-closed/types.ts";
```

---

### Orchestrator package export

**Goal**: Export all governance from the orchestrator package barrel.

**Instructions**: Modify `packages/orchestrator/src/index.ts` — replace individual governance exports with:

```typescript
export * from "./governance/index.ts";
```

---

### Non-removable middleware

**Goal**: Ensure governance and kill switch middleware cannot be disabled.

**Instructions**: Modify `packages/orchestrator/src/middleware/core-workflow/index.ts` — add `"governance"` and `"killSwitch"` to the non-removable middleware list (alongside existing `toolErrorHandling`, `loopDetection`, `hitl`).

---

### Environment variables

**Goal**: Document all new environment variables.

**Instructions**: Modify `.env.example` — add:

```
# Governance
AGENT_SPONSOR_EMAIL=system@agentix.local
AGT_TRUST_CEILING=
AGT_ENVIRONMENT=development
```

---

### Package dependencies

**Goal**: Add YAML parsing dependency required by the policy loader.

**Instructions**: Add `js-yaml` or `yaml` to `packages/orchestrator/package.json` dependencies.

---

### Data directories

**Goal**: Create directories for audit logs, MCP baselines, and policies.

**Instructions**: Create:

- `data/audit/` — for JSONL audit log
- `data/mcp-baselines/` — for MCP tool baselines
- `policies/` — for governance policy files
