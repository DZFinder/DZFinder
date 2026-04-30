import type { AgentCard, AgentSkill, AgentCapabilitiesA2A, AgentProvider } from "./types.ts";

/** Default AgentiX provider identity */
const AGENTIX_PROVIDER: AgentProvider = {
  organization: "AgentiX",
};

/** A2A protocol version this implementation targets */
export const A2A_PROTOCOL_VERSION = "0.3.0";

/** Well-known path for agent cards (per the A2A spec) */
export const AGENT_CARD_PATH = ".well-known/agent-card.json";

// ─── Builder ──────────────────────────────────────────────────────────────────

export interface BuildAgentCardOptions {
  /** The public JSON-RPC endpoint URL for this agent */
  url: string;
  name: string;
  description?: string;
  version?: string;
  skills?: AgentSkill[];
  capabilities?: AgentCapabilitiesA2A;
  provider?: AgentProvider;
}

/**
 * Build a spec-compliant AgentCard for an AgentiX agent.
 */
export function buildAgentCard(opts: BuildAgentCardOptions): AgentCard {
  return {
    name: opts.name,
    description: opts.description,
    url: opts.url,
    protocolVersion: A2A_PROTOCOL_VERSION,
    version: opts.version ?? "0.1.0",
    provider: opts.provider ?? AGENTIX_PROVIDER,
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: false,
      ...opts.capabilities,
    },
    defaultInputModes: ["text"],
    defaultOutputModes: ["text"],
    skills: opts.skills ?? [],
  };
}

/**
 * Build an orchestrator-level AgentCard that lists all agent skills
 * in a single card. Useful as the top-level discovery endpoint.
 */
export function buildOrchestratorCard(
  baseUrl: string,
  agentCards: AgentCard[],
  opts?: { name?: string; description?: string; version?: string },
): AgentCard {
  // Flatten all skills from all agent cards, prefixing each skill ID with the
  // agent name so they remain unique.
  const allSkills: AgentSkill[] = agentCards.flatMap((card) =>
    card.skills.map((skill) => ({
      ...skill,
      id: `${card.name.toLowerCase().replace(/\s+/g, "-")}/${skill.id}`,
      description: `[${card.name}] ${skill.description ?? ""}`.trim(),
    })),
  );

  return buildAgentCard({
    url: `${baseUrl}/api/a2a`,
    name: opts?.name ?? "AgentiX Orchestrator",
    description:
      opts?.description ??
      "Multi-agent orchestrator that routes requests to specialized AI agents.",
    version: opts?.version ?? "0.1.0",
    skills: allSkills,
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
  });
}
