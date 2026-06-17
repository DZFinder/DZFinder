---
name: Consensus Protocols
description: Multi-agent consensus mechanisms for distributed decision making
domain: orchestration
subdomain: consensus
tags: [consensus-protocols, distributed-decision, voting, agreement, multi-agent, conflict-resolution]
version: 1.0.0
---

# Consensus Protocols

Achieve agreement among multiple agents in distributed systems.

## Protocols

### Majority Voting
- Each agent votes
- Decision = majority vote
- Simple and fast
- Requires odd number of agents

### Weighted Consensus
- Agents have different weights
- Based on confidence or expertise
- Sum weighted votes
- Flexible priority

### Leader Election
- One agent becomes leader
- Leader makes final decision
- Others provide input
- Fallback on leader failure

### Byzantine Fault Tolerance
- Tolerates malicious agents
- Requires 2/3+ honest agents
- Multiple rounds of voting
- High reliability

## Implementation
```typescript
interface ConsensusVote {
  agentId: string;
  decision: any;
  confidence: number;
}

function reachConsensus(votes: ConsensusVote[]): any {
  // Weighted majority
  const weights = new Map();
  votes.forEach(v => {
    weights.set(v.decision, (weights.get(v.decision) || 0) + v.confidence);
  });
  return Array.from(weights.entries()).sort((a,b) => b[1] - a[1])[0][0];
}
```

## Use Cases
- Multi-model predictions
- Distributed task assignment
- Conflict resolution
- Quality assurance
