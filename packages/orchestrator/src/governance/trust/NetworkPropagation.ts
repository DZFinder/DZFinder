import { TrustRegistry } from "./TrustRegistry.ts";

export interface PropagationResult {
  sourceDid: string;
  impactedAgents: Array<{
    agentDid: string;
    depth: number;
    impact: number;
    previousScore: number;
    newScore: number;
  }>;
}

export function propagateTrustImpact(
  registry: TrustRegistry,
  sourceDid: string,
  severity: number,
  maxDepth = 2,
  propagationFactor = 0.3,
): PropagationResult {
  const result: PropagationResult = {
    sourceDid,
    impactedAgents: [],
  };

  const sourceScore = registry.get(sourceDid);
  const directPenalty = severity * 100;
  const newSourceScore = Math.max(0, Math.min(1000, sourceScore.totalScore - directPenalty));
  result.impactedAgents.push({
    agentDid: sourceDid,
    depth: 0,
    impact: directPenalty,
    previousScore: sourceScore.totalScore,
    newScore: newSourceScore,
  });

  const updatedSource = {
    ...sourceScore,
    totalScore: newSourceScore,
  };
  registry.update(sourceDid, updatedSource);

  const visited = new Set<string>([sourceDid]);
  const queue: Array<{ did: string; depth: number }> = [];

  const sourceInteractions = registry.getInteractions(sourceDid);
  for (const [neighborDid] of sourceInteractions) {
    if (!visited.has(neighborDid)) {
      queue.push({ did: neighborDid, depth: 1 });
      visited.add(neighborDid);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth > maxDepth) continue;

    const interactionWeight = registry.getInteractionWeight(sourceDid, current.did);
    const impact = severity * interactionWeight * propagationFactor * 100 * Math.pow(0.5, current.depth);
    if (impact < 0.01) continue;

    const neighborScore = registry.get(current.did);
    const newNeighborScore = Math.max(0, Math.min(1000, neighborScore.totalScore - impact));

    result.impactedAgents.push({
      agentDid: current.did,
      depth: current.depth,
      impact,
      previousScore: neighborScore.totalScore,
      newScore: newNeighborScore,
    });

    const updatedNeighbor = {
      ...neighborScore,
      totalScore: newNeighborScore,
    };
    registry.update(current.did, updatedNeighbor);

    if (current.depth < maxDepth) {
      const neighborInteractions = registry.getInteractions(current.did);
      for (const [nextDid] of neighborInteractions) {
        if (!visited.has(nextDid)) {
          queue.push({ did: nextDid, depth: current.depth + 1 });
          visited.add(nextDid);
        }
      }
    }
  }

  return result;
}
