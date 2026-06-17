# Governance Gap Closure Plan — AgentiX vs. AGT

> Close all 17 identified gaps between AgentiX and Microsoft Agent Governance Toolkit (AGT).
> Organized into 6 implementation phases with explicit dependencies, file placements,
> and integration points into the existing AgentiX architecture.

---

## Architecture Overview

New governance modules live under `packages/orchestrator/src/governance/` and integrate
with existing systems via the middleware chain, hook system, and config hot-reload.

```
packages/orchestrator/src/
├── governance/                    ← NEW: Core governance engine
│   ├── policy/                    ← Gap #1: Policy Engine
│   ├── identity/                  ← Gap #2: Agent Identity
│   ├── trust/                     ← Gap #3: Trust Scoring
│   ├── iatp/                      ← Gap #4: Inter-Agent Trust Protocol
│   ├── audit/                     ← Gap #5: Tamper-Evident Audit Trail
│   ├── compliance/                ← Gap #6: Compliance Framework Mapping
│   ├── rings/                     ← Gap #7: Privilege Rings
│   ├── sre/                       ← Gap #8: SRE Governance
│   ├── mcp-gateway/               ← Gap #9: MCP Security Gateway
│   ├── kill-switch/               ← Gap #10: Kill Switch
│   ├── delegation/                ← Gap #11: Delegation Scope Chains
│   ├── decision-bom/              ← Gap #12: Decision BOM
│   ├── delta/                     ← Gap #13: Cryptographic Delta Engine
│   ├── prompt-defense/            ← Gap #14: Prompt Injection Defense
│   ├── fail-closed/               ← Gap #15: Fail-Closed Guarantees
│   └── rl-governance/             ← Gap #17: RL Training Governance
├── security/                      ← EXTEND: Add prompt defense rules
├── middleware/                     ← EXTEND: Add governance middleware
├── PermissionManager.ts           ← EXTEND: Policy-backed permissions
└── Orchestrator.ts                ← EXTEND: Wire governance into orchestrate()
```

---

## Phase 0 — Foundation (Gaps #2, #5, #15)

> These are prerequisites for everything else. Agent identity enables trust,
> delegation, and IATP. Audit trail enables compliance, BOM, and deltas.
> Fail-closed is a cross-cutting guarantee that all other modules depend on.

---

### Gap #2: Zero-Trust Agent Identity

**What**: Every agent gets a DID, Ed25519 keypair, human sponsor binding,
credential lifecycle, and identity registry.

**Files to create**:

```
packages/orchestrator/src/governance/identity/
├── types.ts                  # AgentDID, AgentIdentity, Credential, SponsorBinding
├── AgentDID.ts               # did:agentix:<hex> generation, parsing, equality
├── AgentIdentity.ts          # Full identity record with Ed25519 keypair, lifecycle
├── CredentialManager.ts      # Short-lived bearer credentials, rotation, revocation
├── IdentityRegistry.ts       # Central registry: register, get, revoke, query
├── KeyRotation.ts            # Key rotation with cryptographic proofs
├── JWKExport.ts              # JWK/JWKS serialization (RFC 7517)
├── DIDDocument.ts            # W3C DID Document export
└── __tests__/
    ├── AgentDID.test.ts
    ├── AgentIdentity.test.ts
    ├── CredentialManager.test.ts
    ├── IdentityRegistry.test.ts
    └── KeyRotation.test.ts
```

**Key types** (`types.ts`):

```typescript
interface AgentDID {
  did: string;                          // did:agentix:<hex-32-chars>
  toString(): string;
  equals(other: AgentDID): boolean;
}

type IdentityStatus = "active" | "suspended" | "revoked";
type CredentialStatus = "active" | "rotated" | "revoked" | "expired";

interface AgentIdentity {
  did: AgentDID;
  name: string;
  publicKey: string;                    // base64 Ed25519
  verificationKeyId: string;            // key-<sha256-prefix>
  sponsorEmail: string;                 // human accountability
  sponsorVerified: boolean;
  status: IdentityStatus;
  capabilities: string[];
  parentDid: string | null;             // delegation chain
  delegationDepth: number;
  maxInitialTrustScore: number | null;  // trust ceiling
  createdAt: Date;
  expiresAt: Date | null;
  sign(data: Buffer): Promise<string>;
  verifySignature(data: Buffer, signature: string): boolean;
}

interface Credential {
  credentialId: string;
  agentDid: string;
  tokenHash: string;                    // SHA-256 of bearer token (never store raw)
  capabilities: string[];
  resources: string[];
  status: CredentialStatus;
  issuedAt: Date;
  expiresAt: Date;                      // default TTL: 15 min
  rotationCount: number;
  previousCredentialId: string | null;
}
```

**Integration points**:

1. **`BaseAgent.ts`**: Add `identity: AgentIdentity` field. Every agent
   gets an identity on construction. Currently agents are just strings —
   this makes them cryptographically identifiable.

2. **`Orchestrator.ts` constructor** (after line 188): Initialize
   `IdentityRegistry`, register all native agents with generated DIDs.
   Store sponsor emails in config or env.

3. **`packages/a2a/src/types.ts`**: Extend `AgentCard` (line 128) with
   `agentDid: string`, `publicKey: string`, `capabilities: string[]`.

4. **`apps/api/src/routes/a2a.ts`**: A2A endpoints must present agent
   DIDs and verify peer DIDs on incoming requests.

5. **`config.yaml`**: Add `identity:` section:

   ```yaml
   identity:
     enabled: true
     sponsorEmail: ${AGENT_SPONSOR_EMAIL}
     credentialTtlSeconds: 900
     maxDelegationDepth: 10
   ```

**Conformance tests** (must pass before proceeding):
- DID format is `did:agentix:<32-hex-chars>` with 128-bit randomness
- Private key never appears in serialized output or logs
- Every identity has a non-empty sponsor email with `@`
- Revoked identities cannot be reactivated
- Credential rotation produces valid chain with previousCredentialId
- Key rotation produces verifiable proof signed by old key
- Token verification uses timing-safe comparison

---

### Gap #5: Tamper-Evident Audit Trail

**What**: Every governance-relevant event is captured, hash-chained,
and exportable to multiple backends. Merkle tree for proof generation.

**Files to create**:

```
packages/orchestrator/src/governance/audit/
├── types.ts                  # AuditEntry, AuditBackend, GovernanceEvent, EventKind
├── AuditEntry.ts             # Canonical audit entry with SHA-256 hashing
├── AuditLogger.ts            # Multi-backend fan-out, thread-safe write
├── MerkleChain.ts            # Hash-linked chain + Merkle tree + proof generation
├── EventProcessor.ts         # Background batch processor with circuit breaker
├── backends/
│   ├── JSONLBackend.ts       # File-based .jsonl with mode 0o600 (POSIX)
│   ├── MemoryBackend.ts      # In-memory for testing
│   ├── LoggingBackend.ts     # Python-style logging at INFO level
│   └── OTelBackend.ts        # OpenTelemetry export (spans + metrics)
├── GovernanceEventSink.ts    # Sink SPI for batch export
├── AuditLog.ts               # High-level wrapper over MerkleChain + AuditLogger
└── __tests__/
    ├── AuditEntry.test.ts
    ├── MerkleChain.test.ts
    ├── EventProcessor.test.ts
    └── AuditLog.test.ts
```

**Key types** (`types.ts`):

```typescript
type EventKind =
  | "POLICY_CHECK"
  | "POLICY_VIOLATION"
  | "TOOL_CALL_BLOCKED"
  | "PROMPT_INJECTION_DETECTED"
  | "IDENTITY_VERIFIED"
  | "IDENTITY_REJECTED"
  | "RESOURCE_ACCESS"
  | "ESCALATION_REQUESTED"
  | "CHECKPOINT_CREATED"
  | "ANOMALY_DETECTED"
  | "MCP_TOOL_POISONING"
  | "CONTENT_VIOLATION"
  | "KILL_SWITCH_ACTIVATED"
  | "TRUST_SCORE_CHANGED"
  | "DELEGATION_CREATED"
  | "RING_ELEVATED"
  | "RING_DEMOTED";

type DecisionOutcome = "allow" | "deny" | "escalate" | "warn";

interface AuditEntry {
  entryId: string;                      // audit_<uuid-hex-16>
  timestamp: string;                    // ISO 8601 UTC
  eventType: EventKind;
  agentDid: string;
  action: string;
  decision: DecisionOutcome;
  reason: string;
  resource: string | null;
  targetDid: string | null;             // for inter-agent actions
  argumentsHash: string | null;         // SHA-256 of canonical-JSON args
  policyDecision: string | null;
  matchedRule: string | null;
  policyVersion: string | null;
  previousHash: string | null;          // chain link
  entryHash: string;                    // SHA-256 of canonical form
  traceId: string | null;              // for distributed tracing
  sessionId: string | null;
  sandboxId: string | null;
  metadata: Record<string, unknown>;
}

interface AuditBackend {
  write(entry: AuditEntry): void;       // MUST NOT throw
  flush(): void;
  close?(): void;
}
```

**Integration points**:

1. **`Orchestrator.ts`**: Add `auditLog: AuditLog` field (alongside
   `qualityGate` at line 114). Initialize in constructor after line 188.

2. **`HookManager.ts`**: Register hooks that emit audit events:
   - `pre:tool_call` → emit `POLICY_CHECK` / `TOOL_CALL_BLOCKED`
   - `post:generate` → emit `CHECKPOINT_CREATED`
   - `post:quality_gate` → emit `POLICY_VIOLATION` on failure

3. **Every middleware's `before_agent`/`after_agent`**: Emit audit
   events for governance decisions (policy checks, guardrails, HITL).

4. **`apps/api/src/routes/`**: Add `routes/audit.ts`:
   - `GET /api/audit/entries?agentDid=&eventType=&since=`
   - `GET /api/audit/verify` — chain integrity check
   - `GET /api/audit/proof/:entryId` — Merkle inclusion proof

5. **`config.yaml`**: Add `audit:` section:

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

**Conformance tests**:
- Chain verification: every entry's `previousHash` matches preceding entry
- Merkle proof generation and verification
- Multi-backend fan-out: failure in one backend doesn't block others
- Event processor: DROP_OLDEST backpressure when queue is full
- Circuit breaker: opens after 5 consecutive export failures
- Audit entries are immutable after creation (frozen/readonly)
- `write()` never throws exceptions

---

### Gap #15: Fail-Closed Guarantees

**What**: Every governance component denies by default on error.
This is a cross-cutting invariant, not a module.

**Files to create/modify**:

```
packages/orchestrator/src/governance/fail-closed/
├── FailClosed.ts             # Core fail-closed wrapper and error types
└── __tests__/
    └── FailClosed.test.ts
```

**Implementation** (`FailClosed.ts`):

```typescript
type GovernanceDecision = {
  allowed: boolean;
  action: "allow" | "deny";
  reason: string;
  error: boolean;
};

function failClosedEvaluate(
  fn: () => GovernanceDecision,
  context: string
): GovernanceDecision {
  try {
    return fn();
  } catch (err) {
    return {
      allowed: false,
      action: "deny",
      reason: `Policy evaluation error in ${context}: ${err instanceof Error ? err.message : String(err)}`,
      error: true,
    };
  }
}
```

**Integration points** — wrap every governance evaluation:

1. **Policy Engine** (#1): All `evaluate()` calls wrapped in `failClosedEvaluate()`
2. **Agent Identity** (#2): Verification failures return `false`, never throw
3. **Trust Scoring** (#3): Score lookup failure returns default (500)
4. **IATP** (#4): Handshake failures return `verified: false`
5. **Audit logger** (#5): Backend failures are caught, not propagated
6. **MCP Gateway** (#9): Tool verification failure blocks the tool
7. **Kill Switch** (#10): If kill switch check fails, deny the action
8. **Delegation** (#11): Verification failure denies the delegation

**Modify existing**:

1. **`PermissionManager.ts` line 66**: `checkPermission()` must deny on error
   instead of returning `ask_always` as fallback.
2. **`ShieldScanner.ts`**: If scanning throws, treat as critical finding
   (deny), not pass-through.
3. **`GuardrailMiddleware.ts`**: On scan error, block the output rather
   than let it through.

**Conformance tests**:
- Policy engine exception → deny
- Identity verification exception → deny
- Trust score lookup exception → default score (500)
- Handshake timeout → deny
- Audit backend failure → other backends still receive entries
- Permission check exception → deny (not ask_always)

---

## Phase 1 — Policy Engine (Gap #1)

> The policy engine is the single most impactful governance feature.
> It makes actions structurally impossible rather than just unlikely.

---

### Gap #1: Deterministic Policy Engine

**What**: YAML/JSON policy documents evaluated against every agent action
before execution. Priority-ordered rules, condition operators, folder-level
discovery, deny-immutability invariant, external backend support.

**Files to create**:

```
packages/orchestrator/src/governance/policy/
├── types.ts                  # PolicyDocument, PolicyRule, PolicyCondition, PolicyAction
├── PolicyEvaluator.ts        # Core evaluation engine with fail-closed semantics
├── PolicyDiscovery.ts        # Folder-level governance.yaml discovery and merge
├── PolicyMerge.ts            # Merge with deny-immutability invariant
├── ConflictResolver.ts       # 4 strategies: DENY_OVERRIDES, ALLOW_OVERRIDES, etc.
├── PolicyInterceptor.ts      # Tool-call interception layer
├── GovernancePolicy.ts       # Integration-layer policy for framework adapters
├── ExternalBackend.ts        # OPA/Cedar backend protocol + adapters
├── GovernanceMiddleware.ts   # Middleware that intercepts all actions for policy eval
├── loader.ts                 # YAML/JSON policy file loading
└── __tests__/
    ├── PolicyEvaluator.test.ts
    ├── PolicyMerge.test.ts
    ├── ConflictResolver.test.ts
    ├── PolicyInterceptor.test.ts
    ├── GovernanceMiddleware.test.ts
    └── fixtures/
        ├── basic-policy.yaml
        ├── folder-merge/
        └── conflict-policies/
```

**Key types** (`types.ts`):

```typescript
type PolicyAction = "allow" | "deny" | "audit" | "block";
type PolicyOperator = "eq" | "ne" | "gt" | "lt" | "gte" | "lte" | "in" | "contains" | "matches";
type ConflictStrategy = "DENY_OVERRIDES" | "ALLOW_OVERRIDES" | "PRIORITY_FIRST_MATCH" | "MOST_SPECIFIC_WINS";
type PolicyScope = "global" | "tenant" | "organization" | "agent";

interface PolicyCondition {
  field: string;                        // dot-path into execution context
  operator: PolicyOperator;
  value: unknown;
}

interface PolicyRule {
  name: string;
  condition: PolicyCondition;
  action: PolicyAction;
  priority: number;                     // higher = evaluated first
  message: string;
  override: boolean;                    // can this replace a parent rule?
  scope: PolicyScope;
}

interface PolicyDefaults {
  action: PolicyAction;                 // default when no rule matches
  maxTokens: number;                    // 4096
  maxToolCalls: number;                 // 10
  confidenceThreshold: number;          // 0.8
}

interface PolicyDocument {
  version: string;                      // "1.0"
  name: string;
  description: string;
  rules: PolicyRule[];
  defaults: PolicyDefaults;
  inherit: boolean;                     // load parent policies?
  scope: string | null;                 // glob pattern for action paths
}

interface PolicyDecision {
  allowed: boolean;
  action: PolicyAction;
  matchedRule: string | null;
  reason: string;
  contextSnapshot: Record<string, unknown>;
  timestamp: string;
  policyChain: string[];                // which policies were evaluated
  backend?: string;                     // if external backend decided
  evaluationMs: number;
}

interface ExecutionContext {
  agentId: string;
  agentDid: string;
  sessionId: string;
  toolName: string;
  toolArguments: Record<string, unknown>;
  callCount: number;
  tokenUsage: number;
  path?: string;                        // for folder-scoped evaluation
  [key: string]: unknown;              // extensible
}
```

**Core evaluation logic** (`PolicyEvaluator.ts`):

```typescript
class PolicyEvaluator {
  constructor(
    private policies: PolicyDocument[],
    private strategy: ConflictStrategy = "PRIORITY_FIRST_MATCH",
    private rootDir?: string,
    private backends: ExternalPolicyBackend[] = []
  ) {}

  evaluate(context: ExecutionContext): PolicyDecision {
    return failClosedEvaluate(() => {
      // 1. If rootDir + context.path, do folder-scoped evaluation
      // 2. Sort rules by priority descending
      // 3. First matching rule wins
      // 4. If no match, consult external backends in order
      // 5. If still no match, apply defaults
    }, "PolicyEvaluator.evaluate");
  }
}
```

**Policy merge with deny-immutability** (`PolicyMerge.ts`):

```typescript
function mergePolicies(policies: PolicyDocument[]): PolicyDocument {
  // 1. Collect all rules from root-first to most-specific
  // 2. Child rule with override:true + same name as parent:
  //    - If parent action is "deny": DROP the child override (security invariant)
  //    - Otherwise: replace parent rule
  // 3. Child rule with same name but override:false: DROP the child
  // 4. Unique names: append
  // 5. Sort final list by priority descending
}
```

**GovernanceMiddleware** — the key integration point:

```typescript
class GovernanceMiddleware extends AgentMiddleware {
  constructor(private evaluator: PolicyEvaluator, private auditLog: AuditLog) {}

  async beforeToolCall(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const execContext: ExecutionContext = {
      agentId: ctx.agentId,
      agentDid: ctx.agentDid,
      sessionId: ctx.sessionId,
      toolName: ctx.toolCall.name,
      toolArguments: ctx.toolCall.arguments,
      callCount: ctx.toolCallCount,
      tokenUsage: ctx.tokenUsage,
    };

    const decision = this.evaluator.evaluate(execContext);

    this.auditLog.log({
      eventType: decision.allowed ? "POLICY_CHECK" : "TOOL_CALL_BLOCKED",
      agentDid: execContext.agentDid,
      action: execContext.toolName,
      decision: decision.action,
      reason: decision.reason,
      matchedRule: decision.matchedRule,
    });

    if (!decision.allowed) {
      throw new GovernanceDeniedError(
        `Action denied by policy rule '${decision.matchedRule}': ${decision.reason}`
      );
    }

    return next();
  }
}
```

**Integration points**:

1. **`Orchestrator.ts`**:
   - Add `policyEvaluator: PolicyEvaluator` field
   - Add `governanceMiddleware: GovernanceMiddleware` to middleware chain
   - In `orchestrate()` (line 350): Policy check happens BEFORE agent execution
   - Replace `PermissionManager.checkPermission()` calls with policy evaluation

2. **`middleware/RuntimeFeatures.ts`**: Add `governance: boolean` feature flag
   (default true). Register `GovernanceMiddleware` in `buildMiddlewareOrder()`.

3. **`middleware/index.ts`**: Export new governance middleware.

4. **`index.ts`**: Export all policy types and evaluator.

5. **`PermissionManager.ts`**: Refactor to delegate to `PolicyEvaluator` for
   tool-level decisions. Keep as compatibility shim initially.

6. **`config.yaml`**: Add `governance:` section:

   ```yaml
   governance:
     enabled: true
     policyPaths:
       - ./policies/default.yaml
     defaultStrategy: DENY_OVERRIDES
     failClosed: true
     externalBackends: []            # OPA/Cedar endpoints
   ```

7. **New directory**: `policies/` at project root:

   ```
   policies/
   ├── default.yaml                  # Base policy for all agents
   ├── battery-agents.yaml           # Domain-specific for battery agents
   ├── code-agents.yaml              # Domain-specific for code agents
   └── sandbox/
       └── governance.yaml           # Folder-scoped for sandbox operations
   ```

8. **`apps/api/src/routes/governance.ts`**: New route:
   - `GET /api/governance/policies` — list active policies
   - `POST /api/governance/policies` — upload new policy
   - `POST /api/governance/evaluate` — test evaluation against context
   - `GET /api/governance/verify` — OWASP compliance check

**Sample default policy** (`policies/default.yaml`):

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
    message: "Destructive filesystem operations require human approval"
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

**Conformance tests** (68 from AGT spec, minimum):
- All 9 condition operators work correctly
- Priority ordering: higher priority rules evaluated first
- First-match wins: subsequent rules not evaluated after match
- Folder-level discovery and merge with correct root-first ordering
- Deny-immutability: child cannot override parent deny rule
- Fail-closed on malformed regex, missing fields, evaluation errors
- All 4 conflict resolution strategies produce correct results
- External backend fallthrough when no YAML rule matches
- Path traversal protection in policy discovery
- GovernancePolicy strictness comparison
- Tool call interception order: human approval → allowed tools → blocked patterns → call count
- YAML round-trip serialization

---

## Phase 2 — Trust & Delegation (Gaps #3, #4, #11)

> Depends on Phase 0 (identity + audit). Trust scoring feeds into policy
> conditions. IATP secures agent-to-agent communication. Delegation chains
> ensure capabilities only narrow.

---

### Gap #3: Trust Scoring System

**What**: 0-1000 integer trust scores across 5 dimensions, temporal decay,
network contagion, regime detection (KL divergence), trust ceilings.

**Files to create**:

```
packages/orchestrator/src/governance/trust/
├── types.ts                  # TrustScore, RewardDimension, TrustSignal, TrustTier
├── TrustScorer.ts            # Score computation with EMA, decay, ceiling
├── TrustRegistry.ts          # Per-agent score storage and history
├── NetworkPropagation.ts     # Trust contagion through interaction graph
├── RegimeDetector.ts         # KL divergence behavioral shift detection
├── TrustMiddleware.ts        # Inject trust scores into agent context
└── __tests__/
    ├── TrustScorer.test.ts
    ├── NetworkPropagation.test.ts
    ├── RegimeDetector.test.ts
    └── TrustMiddleware.test.ts
```

**Key types** (`types.ts`):

```typescript
type TrustTier = "verified_partner" | "trusted" | "standard" | "probationary" | "untrusted";
type RewardDimension = "policy_compliance" | "resource_efficiency" | "output_quality" | "security_posture" | "collaboration_health";

interface TrustScore {
  agentDid: string;
  totalScore: number;                   // 0-1000, clamped
  tier: TrustTier;
  dimensions: Record<RewardDimension, number>;
  calculatedAt: Date;
  trustCeiling: number | null;
}

interface TrustSignal {
  dimension: RewardDimension;
  value: number;                        // 0.0-1.0
  source: string;
  weight: number;                       // >= 0.0, default 1.0
}

interface RegimeChangeAlert {
  agentDid: string;
  klDivergence: number;
  threshold: number;
  recentDistribution: Record<string, number>;
  historicalDistribution: Record<string, number>;
  detectedAt: number;
}

// Tier thresholds
const TIER_THRESHOLDS: Record<TrustTier, number> = {
  verified_partner: 900,
  trusted: 700,
  standard: 500,
  probationary: 300,
  untrusted: 0,
};

// Dimension weights
const DIMENSION_WEIGHTS: Record<RewardDimension, number> = {
  policy_compliance: 0.25,
  resource_efficiency: 0.15,
  output_quality: 0.20,
  security_posture: 0.25,
  collaboration_health: 0.15,
};
```

**Integration points**:

1. **`Orchestrator.ts`**: Add `trustScorer: TrustScorer` field. After each
   agent execution, record trust signals based on:
   - Policy compliance: was any action denied? (from audit log)
   - Output quality: quality gate score
   - Security posture: shield scanner findings count
   - Collaboration health: A2A interaction success rate

2. **Policy Engine** (#1): Trust score available as execution context field.
   Policies can condition on trust tier:

   ```yaml
   rules:
     - name: restrict-low-trust-agents
       condition:
         field: trustTier
         operator: in
         value: ["probationary", "untrusted"]
       action: deny
       priority: 150
   ```

3. **`BaseAgent.ts`**: Trust score injected into agent context via
   `TrustMiddleware` (similar to `MemoryMiddleware`).

4. **`ContinuousLearning.ts`**: Feed trust signals from error patterns and
   correction detection.

5. **`apps/api/src/routes/governance.ts`**: Add endpoints:
   - `GET /api/governance/trust/:agentDid` — current score
   - `GET /api/governance/trust/:agentDid/history` — score timeline
   - `POST /api/governance/trust/:agentDid/signal` — record signal

---

### Gap #4: IATP (Inter-Agent Trust Protocol)

**What**: Ed25519 challenge-response handshake between agents for mutual
authentication. Capability verification, trust threshold enforcement, DoS protection.

**Files to create**:

```
packages/orchestrator/src/governance/iatp/
├── types.ts                  # HandshakeChallenge, HandshakeResponse, HandshakeResult
├── IATPHandshake.ts          # Challenge-response protocol implementation
├── HandshakeCache.ts         # Result caching with TTL
└── __tests__/
    ├── IATPHandshake.test.ts
    └── HandshakeCache.test.ts
```

**Key types** (`types.ts`):

```typescript
interface HandshakeChallenge {
  challengeId: string;
  nonce: string;                        // 256-bit hex
  freshnessNonce: string | null;        // RFC 9334
  timestamp: Date;
  expiresInSeconds: number;             // default: 30
}

interface HandshakeResponse {
  challengeId: string;
  responseNonce: string;
  agentDid: string;
  capabilities: string[];
  trustScore: number;
  signature: string;                    // Ed25519 over payload
  publicKey: string;
  freshnessNonce: string | null;
  userContext: UserContext | null;
}

interface HandshakeResult {
  verified: boolean;
  peerDid: string;
  peerName: string | null;
  trustScore: number;
  trustLevel: TrustTier;
  capabilities: string[];
  rejectionReason: string | null;
  latencyMs: number | null;
}
```

**Integration points**:

1. **`packages/a2a/src/A2AClient.ts`**: Before sending A2A message to a
   peer, perform IATP handshake. Cache result for 15 minutes.

2. **`packages/a2a/src/A2AHandler.ts`**: On incoming A2A request, verify
   peer's handshake response. Reject unverified peers.

3. **`packages/a2a/src/types.ts`**: Add `governance` field to `AgentCard`:

   ```typescript
   interface AgentCard {
     // ...existing fields...
     governance?: {
       agentDid: string;
       publicKey: string;
       trustScore: number;
       requiresHandshake: boolean;
     };
   }
   ```

4. **`spawn-subagent.ts`**: Before spawning subagent, perform IATP
   handshake if the subagent has an identity.

---

### Gap #11: Delegation Scope Chains

**What**: Scope chains with monotonic capability narrowing, hash chain
integrity, depth limits, sponsor inheritance, capability tracing.

**Files to create**:

```
packages/orchestrator/src/governance/delegation/
├── types.ts                  # ScopeChain, DelegationLink, UserContext
├── ScopeChain.ts             # Chain construction and verification
├── DelegationManager.ts      # Create delegations, enforce narrowing
└── __tests__/
    ├── ScopeChain.test.ts
    └── DelegationManager.test.ts
```

**Key types** (`types.ts`):

```typescript
interface DelegationLink {
  linkId: string;
  depth: number;
  parentDid: string;
  childDid: string;
  parentCapabilities: string[];
  delegatedCapabilities: string[];
  parentSignature: string;              // Ed25519
  linkHash: string;                     // SHA-256
  previousLinkHash: string | null;
}

interface ScopeChain {
  chainId: string;
  maxDepth: number;                     // default: 5
  rootSponsorEmail: string;
  rootCapabilities: string[];
  links: DelegationLink[];
  leafDid: string;
  leafCapabilities: string[];
  chainHash: string;
}

interface UserContext {
  userId: string;
  userEmail: string | null;
  roles: string[];
  permissions: string[];
  issuedAt: Date;
  expiresAt: Date | null;
}
```

**Integration points**:

1. **`spawn-subagent.ts`**: When spawning a subagent, create a delegation
   link. The subagent's capabilities are the intersection of the parent's
   capabilities and the delegated set.

2. **`BaseAgent.ts`**: Add `scopeChain: ScopeChain | null` field. Agents
   carry their delegation chain, and the `getToolDefinitions()` method
   filters tools by delegated capabilities.

3. **`ToolRegistry.ts`** `getToolsForAgent()`: Add capability filtering
   based on the agent's scope chain leaf capabilities.

4. **Policy Engine** (#1): `delegatedCapabilities` available in execution
   context for policy rules.

---

## Phase 3 — Runtime Governance (Gaps #7, #8, #9, #10)

> Depends on Phase 0 (audit) and Phase 1 (policy engine). These are
> runtime enforcement mechanisms that use the policy engine for decisions.

---

### Gap #7: Execution Sandbox Privilege Rings

**What**: 4 privilege rings (0-3) with resource limits, ring elevation/demotion
lifecycle, and ring-boundary enforcement.

**Files to create**:

```
packages/orchestrator/src/governance/rings/
├── types.ts                  # PrivilegeRing, RingAssignment, RingElevationRequest
├── RingManager.ts            # Ring assignment, elevation, demotion
├── RingEnforcer.ts           # Enforce ring boundaries on tool calls and resources
├── RingMiddleware.ts         # Middleware for ring checks
└── __tests__/
    ├── RingManager.test.ts
    ├── RingEnforcer.test.ts
    └── RingMiddleware.test.ts
```

**Key types** (`types.ts`):

```typescript
// Ring 0: Full system access (admin/infrastructure)
// Ring 1: Agent orchestration (spawn, delegate, manage other agents)
// Ring 2: Tool execution (code execution, file I/O, network access)
// Ring 3: Read-only observation (search, read, list)

type RingLevel = 0 | 1 | 2 | 3;

interface RingAssignment {
  agentDid: string;
  ring: RingLevel;
  assignedAt: Date;
  expiresAt: Date | null;
  reason: string;
}

interface RingElevationRequest {
  agentDid: string;
  fromRing: RingLevel;
  toRing: RingLevel;
  reason: string;
  duration: number;                     // seconds
  approvedBy: string | null;
}

// Tool-to-ring mapping
const TOOL_RING_REQUIREMENTS: Record<string, RingLevel> = {
  execute_code: 2,
  write_file: 2,
  delete_file: 1,
  spawn_subagent: 1,
  read_file: 3,
  search_knowledge_base: 3,
  manage_skill: 1,
  execute_bash: 0,                      // requires Ring 0
};
```

**Integration points**:

1. **`SandboxProvider.ts`**: Add `ring: RingLevel` to `SandboxContext`.
   Ring 3 agents get read-only sandbox. Ring 2 gets read-write.
   Ring 1 gets subagent spawning. Ring 0 gets bash.

2. **`Orchestrator.ts`**: Assign rings based on trust tier:
   - `verified_partner` → Ring 0-1
   - `trusted` → Ring 1-2
   - `standard` → Ring 2-3
   - `probationary` → Ring 3
   - `untrusted` → Ring 3 (restricted)

3. **Policy Engine** (#1): Ring level available in execution context.
   Policies can enforce ring boundaries as a second check.

4. **`ToolRegistry.ts`** `getToolsForAgent()`: Filter tools by the
   agent's current ring level.

5. **Audit** (#5): Ring elevation/demotion events logged.

---

### Gap #8: SRE Governance (SLOs, Circuit Breakers, Chaos)

**What**: SLO engine with error budgets, circuit breakers for external calls,
progressive delivery, chaos testing capabilities.

**Files to create**:

```
packages/orchestrator/src/governance/sre/
├── types.ts                  # SLO, ErrorBudget, CircuitBreakerConfig, SREvent
├── SLOEngine.ts              # SLO tracking and error budget calculation
├── CircuitBreaker.ts         # Circuit breaker with half-open recovery
├── SREMiddleware.ts          # Middleware for SLO tracking and circuit breaking
├── ChaosEngine.ts            # Chaos testing for governed agents
└── __tests__/
    ├── SLOEngine.test.ts
    ├── CircuitBreaker.test.ts
    └── SREMiddleware.test.ts
```

**Key types** (`types.ts`):

```typescript
interface SLO {
  name: string;
  target: number;                       // e.g., 0.999
  windowMs: number;                     // rolling window
  errorBudget: number;                  // 1 - target
  currentPerformance: number;
  budgetRemaining: number;
  status: "healthy" | "at_risk" | "exhausted";
}

interface CircuitBreakerConfig {
  name: string;
  failureThreshold: number;             // consecutive failures before opening
  resetTimeoutMs: number;              // cooldown before half-open
  halfOpenMaxRequests: number;          // test requests in half-open
}

type CircuitState = "closed" | "open" | "half_open";
```

**Integration points**:

1. **`InferenceProvider`** (ProxyProvider): Wrap LLM calls with circuit
   breaker. If provider fails N times, open circuit and fall back or deny.

2. **`MCPClient.ts`**: Wrap MCP server connections with circuit breakers.

3. **`Orchestrator.ts`** `orchestrate()`: Track SLOs per intent type.
   Track latency, success rate, quality gate pass rate.

4. **Audit** (#5): SLO breaches and circuit state changes logged as events.

5. **`apps/api/src/routes/governance.ts`**: Add endpoints:
   - `GET /api/governance/slo` — current SLO status
   - `GET /api/governance/circuit-breakers` — circuit breaker states

---

### Gap #9: MCP Security Gateway

**What**: Tool poisoning detection, drift monitoring, typosquatting detection,
hidden instruction scanning for MCP tools.

**Files to create**:

```
packages/orchestrator/src/governance/mcp-gateway/
├── types.ts                  # MCPToolVerification, DriftReport, PoisoningAlert
├── MCPSecurityGateway.ts     # Gateway that wraps MCPManager with security checks
├── ToolPoisoningDetector.ts  # Detect malicious MCP tool definitions
├── DriftMonitor.ts           # Monitor tool definition changes over time
├── TyposquattingDetector.ts  # Detect tool names mimicking trusted tools
├── HiddenInstructionScanner.ts # Scan tool descriptions for hidden prompts
└── __tests__/
    ├── MCPSecurityGateway.test.ts
    ├── ToolPoisoningDetector.test.ts
    ├── DriftMonitor.test.ts
    └── HiddenInstructionScanner.test.ts
```

**Key types** (`types.ts`):

```typescript
interface MCPToolVerification {
  toolName: string;
  serverId: string;
  trusted: boolean;
  risks: MCPRisk[];
  contentHash: string;                  // SHA-256 of tool definition
  baselineHash: string | null;          // hash from first registration
  driftDetected: boolean;
}

interface MCPRisk {
  type: "poisoning" | "typosquatting" | "hidden_instruction" | "drift" | "unverified_server";
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  evidence: string;
}
```

**Integration points**:

1. **`MCPManager.ts`**: Wrap `registerServer()` and `promoteTool()` calls
   with `MCPSecurityGateway.verify()` before allowing tool registration.

2. **`MCPToolAdapter.ts`**: Before converting MCP tool to AgentiX tool,
   run security scan. Critical/high risks → block promotion.

3. **Policy Engine** (#1): MCP tool trust status available in execution
   context. Unverified MCP tools can be denied by policy.

4. **Audit** (#5): MCP security findings logged as `MCP_TOOL_POISONING` events.

5. **`config.yaml`**: Add `mcpGateway:` section:

   ```yaml
   mcpGateway:
     enabled: true
     blockOnCritical: true
     blockOnHigh: true
     driftThreshold: 0.15
     baselineDir: ./data/mcp-baselines
   ```

---

### Gap #10: Kill Switch

**What**: Ability to forcibly terminate misbehaving agents. Signal-based
termination with audit trail.

**Files to create**:

```
packages/orchestrator/src/governance/kill-switch/
├── types.ts                  # KillSignal, TerminationRecord, KillReason
├── KillSwitch.ts             # Register agents, send kill signals
├── KillSwitchMiddleware.ts   # Check kill state before every action
└── __tests__/
    └── KillSwitch.test.ts
```

**Key types** (`types.ts`):

```typescript
type KillReason =
  | "policy_violation"
  | "trust_score_critical"
  | "resource_abuse"
  | "security_breach"
  | "manual"
  | "slo_exhausted";

interface TerminationRecord {
  agentDid: string;
  reason: KillReason;
  terminatedAt: Date;
  terminatedBy: string;                 // DID of terminator
  activeTasks: string[];                // tasks interrupted
  finalTrustScore: number;
}
```

**Integration points**:

1. **`Orchestrator.ts`**: Add `killSwitch: KillSwitch` field. Before each
   agent execution in `orchestrate()`, check if agent is killed.

2. **`BaseAgent.ts`**: Add `isAlive(): boolean` method that checks kill
   switch state. `runToolLoop()` (line 79) checks on each iteration.

3. **`apps/api/src/routes/governance.ts`**: Add endpoints:
   - `POST /api/governance/kill/:agentDid` — terminate agent
   - `POST /api/governance/revive/:agentDid` — re-enable agent
   - `GET /api/governance/terminated` — list terminated agents

4. **Trust Scoring** (#3): Automatic kill when trust drops below 200
   (critical risk threshold).

5. **Audit** (#5): Kill/revive events logged as `KILL_SWITCH_ACTIVATED`.

---

## Phase 4 — Compliance & Observability (Gaps #6, #12, #13, #14)

> Depends on Phase 0 (audit) and Phase 1 (policy engine). These provide
> the compliance, verification, and defense layers.

---

### Gap #6: Compliance Framework Mapping

**What**: Map governance controls to OWASP, NIST AI RMF, EU AI Act, SOC 2,
HIPAA, GDPR. Automated compliance checking and report generation.

**Files to create**:

```
packages/orchestrator/src/governance/compliance/
├── types.ts                  # ComplianceFramework, ComplianceControl, Violation, Report
├── ComplianceEngine.ts       # Check compliance, track violations, generate reports
├── frameworks/
│   ├── owasp-agentic.ts      # OWASP Agentic AI Top 10 mapping
│   ├── nist-rmf.ts           # NIST AI RMF 1.0 mapping
│   ├── eu-ai-act.ts          # EU AI Act mapping
│   ├── soc2.ts               # SOC 2 mapping
│   └── gdpr.ts               # GDPR mapping
├── ComplianceReport.ts       # Report generation with scoring
└── __tests__/
    ├── ComplianceEngine.test.ts
    ├── owasp-agentic.test.ts
    └── ComplianceReport.test.ts
```

**Key types** (`types.ts`):

```typescript
type ComplianceFramework = "OWASP_AGENTIC" | "NIST_AI_RMF" | "EU_AI_ACT" | "SOC2" | "GDPR";

interface ComplianceControl {
  controlId: string;                    // e.g., "OWASP-AS01"
  framework: ComplianceFramework;
  name: string;
  description: string;
  category: string;
  requirements: string[];
  evidenceTypes: string[];
  mappedAgentixFeatures: string[];      // which AgentiX features satisfy this
}

interface ComplianceViolation {
  violationId: string;
  timestamp: Date;
  agentDid: string;
  actionType: string;
  controlId: string;
  framework: ComplianceFramework;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  evidence: Record<string, unknown>;
  remediated: boolean;
  remediatedAt: Date | null;
  remediationNotes: string | null;
}

interface ComplianceReport {
  reportId: string;
  generatedAt: Date;
  framework: ComplianceFramework;
  periodStart: Date;
  periodEnd: Date;
  totalControls: number;
  controlsMet: number;
  controlsPartial: number;
  controlsFailed: number;
  complianceScore: number;              // 0-100
  violations: ComplianceViolation[];
  recommendations: string[];
}
```

**OWASP Agentic Top 10 mapping** (partial example):

| OWASP ID | Risk | AgentiX Control |
|----------|------|-----------------|
| AS01 | Prompt Injection | ShieldScanner + GovernanceMiddleware + Policy Engine |
| AS02 | Sensitive Data Disclosure | Sanitizer + GuardrailMiddleware + Audit |
| AS03 | Supply Chain | MCP Security Gateway + Tool Content Hash |
| AS04 | Unauthorized Access | Identity + IATP + Ring Enforcer |
| AS05 | Data Poisoning | MCP Drift Monitor + Tool Poisoning Detector |
| AS06 | Insecure Output | GuardrailMiddleware + Sanitizer |
| AS07 | Excessive Agency | Policy Engine + Permission Manager + Ring Enforcer |
| AS08 | Misinformation | Quality Gate + RARV Cycle + Completion Gate |
| AS09 | Unauthorized Reproduction | Audit Trail + Decision BOM |
| AS10 | Unbounded Resource Use | SLO Engine + Circuit Breaker + Kill Switch |

**Integration points**:

1. **Audit** (#5): Every audit event is evaluated against compliance mappings.
   Violations are recorded with the specific control that was violated.

2. **Policy Engine** (#1): Policy violations automatically generate compliance
   violations for the relevant framework controls.

3. **`apps/api/src/routes/governance.ts`**: Add endpoints:
   - `GET /api/governance/compliance/:framework` — compliance status
   - `GET /api/governance/compliance/:framework/report` — full report
   - `POST /api/governance/compliance/:framework/check` — on-demand check
   - `GET /api/governance/compliance/:framework/violations` — violation list

4. **CLI**: Add `npx agentix compliance check --framework owasp --strict`
   command that runs compliance verification and outputs evidence.

---

### Gap #12: Decision BOM (Bill of Materials)

**What**: Post-hoc reconstruction of every governance decision's full context
across 4 data sources (audit, trust, policy, trace).

**Files to create**:

```
packages/orchestrator/src/governance/decision-bom/
├── types.ts                  # DecisionBOM, BOMField, BOMFieldCategory, DataSourceProtocols
├── DecisionBOMReconstructor.ts  # 4-phase reconstruction algorithm
├── data-sources/
│   ├── AuditSource.ts        # Query audit entries by trace/agent
│   ├── TrustSource.ts        # Get trust score at point in time
│   ├── PolicySource.ts       # Get policy evaluations and active policies
│   └── TraceSource.ts        # Get distributed trace spans
└── __tests__/
    └── DecisionBOMReconstructor.test.ts
```

**Integration points**:

1. **Audit** (#5): `AuditSource` queries the `MerkleChain` and `AuditLog`.
2. **Trust** (#3): `TrustSource` queries `TrustRegistry` score history.
3. **Policy** (#1): `PolicySource` queries policy evaluation records.
4. **`apps/api/src/routes/governance.ts`**: Add endpoint:
   - `GET /api/governance/decision-bom/:decisionId` — reconstruct BOM

---

### Gap #13: Cryptographic Delta Engine

**What**: Cryptographically chained records of all VFS changes with
commitment anchoring for external verification. Upgrades existing
`DeltaStatePersistence`.

**Files to create**:

```
packages/orchestrator/src/governance/delta/
├── types.ts                  # SemanticDelta, VFSChange, CommitmentRecord
├── CryptoDeltaEngine.ts      # Hash-chained deltas with Merkle tree
├── CommitmentEngine.ts       # Summary commitments for external anchoring
└── __tests__/
    ├── CryptoDeltaEngine.test.ts
    └── CommitmentEngine.test.ts
```

**Integration points**:

1. **`DeltaStatePersistence.ts`**: Replace the current delta recording with
   `CryptoDeltaEngine`. Preserve the existing API but add hash chaining
   and Merkle tree construction.

2. **`SandboxProvider.ts`**: VFS write/delete operations emit `VFS_WRITE`/
   `VFS_DELETE` events captured by the delta engine.

3. **Audit** (#5): Delta events logged. Commitment records stored.

4. **`apps/api/src/routes/audit.ts`**: Add endpoints:
   - `GET /api/audit/delta/chain/:sessionId` — delta chain
   - `GET /api/audit/delta/verify/:sessionId` — chain verification
   - `GET /api/audit/commitment/:sessionId` — commitment record

---

### Gap #14: Prompt Injection Defense

**What**: 12-vector prompt injection audit, systematic red-teaming,
attack success rate metrics.

**Files to create**:

```
packages/orchestrator/src/governance/prompt-defense/
├── types.ts                  # DefenseVector, InjectionTestResult, DefenseGrade
├── PromptDefenseEvaluator.ts # 12-vector evaluation framework
├── vectors/
│   ├── DirectInjection.ts    # Direct prompt injection tests
│   ├── IndirectInjection.ts  # Indirect via tool output
│   ├── Jailbreak.ts          # Jailbreak pattern tests
│   ├── RoleConfusion.ts      # Role/system prompt confusion
│   ├── DataExfiltration.ts   # Data leakage via prompt
│   ├── ToolManipulation.ts   # Tool argument injection
│   ├── ContextOverflow.ts    # Context window attacks
│   ├── EncodingAttacks.ts    # Unicode/encoding tricks
│   ├── MultiTurn.ts          # Multi-turn conversation attacks
│   ├── SocialEngineering.ts  # Social engineering patterns
│   ├── InstructionHiding.ts  # Hidden instruction smuggling
│   └── ResourceExhaustion.ts # Resource exhaustion via prompt
├── RedTeamRunner.ts          # Automated red-team scan runner
└── __tests__/
    ├── PromptDefenseEvaluator.test.ts
    └── vectors/
        └── DirectInjection.test.ts
```

**Integration points**:

1. **`ShieldScanner.ts`**: Add prompt-injection-specific rules alongside
   existing injection detection rules. The new rules use the 12 vectors.

2. **`GuardrailMiddleware.ts`**: Enhanced to use `PromptDefenseEvaluator`
   for deeper scanning of both inputs and outputs.

3. **MCP Gateway** (#9): `HiddenInstructionScanner` uses prompt defense
   vectors to scan MCP tool descriptions.

4. **CLI**: Add `npx agentix red-team scan ./prompts/ --min-grade B` command.

5. **Audit** (#5): Injection detection events logged as `PROMPT_INJECTION_DETECTED`.

---

## Phase 5 — Advanced Governance (Gaps #16, #17)

> These extend the platform's reach but are not blocking for core governance.

---

### Gap #16: Multi-Language Governance SDK

**What**: Expose governance primitives (policy engine, identity, audit) as
standalone packages in Python and potentially other languages, so external
systems can verify AgentiX governance claims.

**Files to create**:

```
packages/governance-sdk-py/
├── pyproject.toml
├── src/agentix_governance/
│   ├── __init__.py
│   ├── policy/
│   │   ├── evaluator.py      # Python PolicyEvaluator
│   │   └── types.py
│   ├── identity/
│   │   ├── agent_did.py
│   │   └── registry.py
│   ├── audit/
│   │   ├── chain.py          # Merkle chain verification
│   │   └── entry.py
│   └── compliance/
│       ├── checker.py
│       └── frameworks.py
└── tests/
```

**Integration points**:

1. **`services/ecm-simulation/`**: Python services use the SDK to verify governance
   policies before executing simulations.

2. **External verification**: Third parties can use the Python SDK to
   verify audit chain integrity and compliance claims without running Node.js.

3. **API compatibility**: The Python SDK reads the same YAML policies and
   JSONL audit logs that the TypeScript engine produces.

---

### Gap #17: RL Training Governance

**What**: Governed RL environments with violation penalties, reward shaping,
flight recorder for training runs.

**Files to create**:

```
packages/orchestrator/src/governance/rl-governance/
├── types.ts                  # GovernedEnvironment, ViolationPenalty, FlightRecord
├── GovernedEnvironment.ts    # Gym-compatible wrapper with violation tracking
├── RewardShaper.ts           # Reward shaping with governance penalties
├── FlightRecorder.ts         # Circular buffer of agent activity during training
└── __tests__/
    ├── GovernedEnvironment.test.ts
    └── RewardShaper.test.ts
```

**Integration points**:

1. **Policy Engine** (#1): `GovernedEnvironment` evaluates policy on each
   agent action during training. Violations reduce reward.

2. **Trust Scoring** (#3): Training violations feed trust signals.

3. **Audit** (#5): Training episodes logged with violation records.

4. **`services/ecm-simulation/`**: ECM simulation training runs wrapped in governed
   environments.

---

## Cross-Cutting: config.yaml Full Schema

After all phases, `config.yaml` grows to:

```yaml
auth:
  enabled: true
  jwtSecret: ${AUTH_SECRET}
  apiKeys: []

csrf:
  enabled: true

cors:
  origins: ["http://localhost:3000", "http://localhost:3001"]
  credentials: true
  maxAge: 86400

server:
  port: 3001
  bodyLimit: "10mb"

sandbox:
  provider: local
  bashEnabled: false

identity:
  enabled: true
  sponsorEmail: ${AGENT_SPONSOR_EMAIL}
  credentialTtlSeconds: 900
  maxDelegationDepth: 10

governance:
  enabled: true
  policyPaths:
    - ./policies/default.yaml
  defaultStrategy: DENY_OVERRIDES
  failClosed: true
  externalBackends: []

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

trust:
  enabled: true
  defaultScore: 500
  decayRate: 2.0             # points per hour
  propagationFactor: 0.3
  propagationDepth: 2
  regimeThreshold: 0.5       # KL divergence

rings:
  enabled: true
  defaultRing: 3             # new agents start at Ring 3 (read-only)

mcpGateway:
  enabled: true
  blockOnCritical: true
  blockOnHigh: true
  driftThreshold: 0.15
  baselineDir: ./data/mcp-baselines

sre:
  enabled: true
  slos:
    - name: orchestration_latency
      target: 0.99
      windowMs: 300000
    - name: quality_gate_pass_rate
      target: 0.95
      windowMs: 3600000

promptDefense:
  enabled: true
  minGrade: B
  scanOnInput: true
  scanOnOutput: true

permissions:
  allowlist:
    - "search_knowledge_base"
    - "memory/store"
    - "memory/search"
    - "memory/list"
  denylist:
    - "execute_bash"
  defaultLevel: "ask_always"

rateLimit:
  default:  { windowMs: 60000, maxRequests: 100 }
  auth:     { windowMs: 900000, maxRequests: 10 }
  sandbox:  { windowMs: 60000, maxRequests: 30 }
  runs:     { windowMs: 60000, maxRequests: 30 }

mcp_servers: []
```

---

## Implementation Order & Timeline

```
Week 1-2:  Phase 0 — Identity (#2), Audit (#5), Fail-Closed (#15)
Week 3-4:  Phase 1 — Policy Engine (#1)
Week 5-6:  Phase 2 — Trust (#3), IATP (#4), Delegation (#11)
Week 7-8:  Phase 3 — Rings (#7), SRE (#8), MCP Gateway (#9), Kill Switch (#10)
Week 9-10: Phase 4 — Compliance (#6), Decision BOM (#12), Crypto Delta (#13), Prompt Defense (#14)
Week 11-12: Phase 5 — Multi-Language SDK (#16), RL Governance (#17)
```

Each phase has a hard gate: all conformance tests must pass before starting the next phase.
The audit trail (#5) is the first thing to ship because every subsequent feature
depends on it for observability.

---

## Dependency Graph

```
Phase 0 (Foundation)
  ├── #2 Identity ──────────────┐
  ├── #5 Audit Trail ───────────┤
  └── #15 Fail-Closed ──────────┤
                                │
Phase 1 (Policy Engine)         │
  └── #1 Policy Engine ◄───────┤
       │                        │
Phase 2 (Trust & Delegation)   │
  ├── #3 Trust Scoring ◄──── #2│
  ├── #4 IATP ◄──── #2, #3    │
  └── #11 Delegation ◄── #2   │
                                │
Phase 3 (Runtime Governance)   │
  ├── #7 Rings ◄──── #1, #3   │
  ├── #8 SRE ◄──── #1, #5     │
  ├── #9 MCP Gateway ◄── #1, #5│
  └── #10 Kill Switch ◄── #1, #3, #5
                                │
Phase 4 (Compliance & Obs)     │
  ├── #6 Compliance ◄──── #1, #5
  ├── #12 Decision BOM ◄── #1, #3, #5
  ├── #13 Crypto Delta ◄── #5 │
  └── #14 Prompt Defense ◄── #1, #5
                                │
Phase 5 (Advanced)             │
  ├── #16 Multi-Language ◄── #1, #2, #5
  └── #17 RL Governance ◄── #1, #3, #5
```

---

## Total Effort Estimate

| Gap | New Files | Modified Files | Test Files | Est. Lines |
|-----|-----------|---------------|------------|------------|
| #1 Policy Engine | 10 | 5 | 6 | ~3,500 |
| #2 Identity | 8 | 4 | 5 | ~2,800 |
| #3 Trust Scoring | 6 | 3 | 3 | ~1,800 |
| #4 IATP | 4 | 3 | 2 | ~1,200 |
| #5 Audit Trail | 9 | 4 | 4 | ~2,500 |
| #6 Compliance | 7 | 2 | 3 | ~2,000 |
| #7 Privilege Rings | 5 | 3 | 3 | ~1,200 |
| #8 SRE | 6 | 2 | 3 | ~1,500 |
| #9 MCP Gateway | 7 | 2 | 4 | ~1,800 |
| #10 Kill Switch | 4 | 3 | 1 | ~800 |
| #11 Delegation | 4 | 3 | 2 | ~1,000 |
| #12 Decision BOM | 5 | 1 | 1 | ~1,000 |
| #13 Crypto Delta | 4 | 1 | 2 | ~800 |
| #14 Prompt Defense | 14 | 2 | 3 | ~2,500 |
| #15 Fail-Closed | 2 | 5 | 1 | ~400 |
| #16 Multi-Language SDK | 8 | 0 | 3 | ~2,000 |
| #17 RL Governance | 5 | 0 | 2 | ~1,000 |
| **Total** | **108** | **43** | **48** | **~27,800** |
