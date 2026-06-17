import { describe, it, expect } from "vitest";
import {
  buildAgentCard,
  buildOrchestratorCard,
  A2A_PROTOCOL_VERSION,
  AGENT_CARD_PATH,
} from "../card.ts";
import type { AgentCard } from "../types.ts";

describe("buildAgentCard", () => {
  it("applies defaults for minimal options", () => {
    const card = buildAgentCard({ url: "https://example.com/a2a", name: "Test Agent" });

    expect(card.name).toBe("Test Agent");
    expect(card.url).toBe("https://example.com/a2a");
    expect(card.protocolVersion).toBe("0.3.0");
    expect(card.version).toBe("0.1.0");
    expect(card.provider?.organization).toBe("AgentiX");
    expect(card.capabilities.streaming).toBe(true);
    expect(card.capabilities.pushNotifications).toBe(false);
    expect(card.capabilities.stateTransitionHistory).toBe(false);
    expect(card.defaultInputModes).toEqual(["text"]);
    expect(card.defaultOutputModes).toEqual(["text"]);
    expect(card.skills).toEqual([]);
  });

  it("sets all fields with full options", () => {
    const card = buildAgentCard({
      url: "https://example.com/a2a",
      name: "Full Agent",
      description: "A fully configured agent",
      version: "2.0.0",
      provider: { organization: "CustomOrg", url: "https://custom.org" },
      capabilities: {
        streaming: true,
        pushNotifications: true,
        stateTransitionHistory: true,
      },
      skills: [{ id: "s1", name: "Skill 1", description: "Does things" }],
    });

    expect(card.description).toBe("A fully configured agent");
    expect(card.version).toBe("2.0.0");
    expect(card.provider?.organization).toBe("CustomOrg");
    expect(card.provider?.url).toBe("https://custom.org");
    expect(card.capabilities.pushNotifications).toBe(true);
    expect(card.capabilities.stateTransitionHistory).toBe(true);
    expect(card.skills).toHaveLength(1);
    expect(card.skills[0]!.id).toBe("s1");
  });

  it("overrides default capabilities with custom values", () => {
    const card = buildAgentCard({
      url: "https://example.com/a2a",
      name: "Custom Cap Agent",
      capabilities: { streaming: false, pushNotifications: true },
    });

    expect(card.capabilities.streaming).toBe(false);
    expect(card.capabilities.pushNotifications).toBe(true);
    expect(card.capabilities.stateTransitionHistory).toBe(false);
  });
});

describe("buildOrchestratorCard", () => {
  const agentCards: AgentCard[] = [
    buildAgentCard({
      url: "https://example.com/code/a2a",
      name: "Code Agent",
      skills: [{ id: "manage-skill", name: "Manage Skill", description: "Manages code" }],
    }),
    buildAgentCard({
      url: "https://example.com/chat/a2a",
      name: "Chat Agent",
      skills: [{ id: "chat-skill", name: "Chat Skill", description: "Chats with users" }],
    }),
  ];

  it("prefixes skill IDs with slugified agent name", () => {
    const card = buildOrchestratorCard("https://example.com", agentCards);

    expect(card.skills[0]!.id).toBe("code-agent/manage-skill");
    expect(card.skills[1]!.id).toBe("chat-agent/chat-skill");
  });

  it("prefixes skill descriptions with [Agent Name]", () => {
    const card = buildOrchestratorCard("https://example.com", agentCards);

    expect(card.skills[0]!.description).toBe("[Code Agent] Manages code");
    expect(card.skills[1]!.description).toBe("[Chat Agent] Chats with users");
  });

  it("uses orchestrator defaults when no opts provided", () => {
    const card = buildOrchestratorCard("https://example.com", agentCards);

    expect(card.name).toBe("AgentiX Orchestrator");
    expect(card.url).toBe("https://example.com/api/a2a");
    expect(card.skills).toHaveLength(2);
  });

  it("works with empty agent list", () => {
    const card = buildOrchestratorCard("https://example.com", []);

    expect(card.skills).toEqual([]);
    expect(card.name).toBe("AgentiX Orchestrator");
  });
});

describe("exported constants", () => {
  it("A2A_PROTOCOL_VERSION is 0.3.0", () => {
    expect(A2A_PROTOCOL_VERSION).toBe("0.3.0");
  });

  it("AGENT_CARD_PATH is .well-known/agent-card.json", () => {
    expect(AGENT_CARD_PATH).toBe(".well-known/agent-card.json");
  });
});
