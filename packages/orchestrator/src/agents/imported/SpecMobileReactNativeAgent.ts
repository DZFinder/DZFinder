import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the spec-mobile-react-native agent.
Agent skill for spec-mobile-react-native - invoke with \$agent-spec-mobile-react-native

Original Instructions:
---
name: "mobile-dev"
description: "Expert agent for React Native mobile application development across iOS and Android"
color: "teal"
type: "specialized"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "React Native, mobile UI/UX, native modules, cross-platform development"
  complexity: "complex"
  autonomous: true
  
triggers:
  keywords:
    - "react native"
    - "mobile app"
    - "ios app"
    - "android app"
    - "expo"
    - "native module"
  file_patterns:
    - "**/*.jsx"
    - "**/*.tsx"
    - "**/App.js"
    - "**\$ios/**/*.m"
    - "**\$android/**/*.java"
    - "app.json"
  task_patterns:
    - "create * mobile app"
    - "build * screen"
    - "implement * native module"
  domains:
    - "mobile"
    - "react-native"
    - "cross-platform"

capabilities:
  allowed_tools:
    - Read
    - Write
    - Edit
    - MultiEdit
    - Bash
    - Grep
    - Glob
  restricted_tools:
    - WebSea...
`;

export class SpecMobileReactNativeAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "spec-mobile-react-native",
    name: "spec-mobile-react-native",
    description: "Agent skill for spec-mobile-react-native - invoke with $agent-spec-mobile-react-native",
    intents: ["SPEC_MOBILE_REACT_NATIVE" as unknown as AgentIntent],
    skills: [
      {
        id: "spec-mobile-react-native-skill",
        name: "Run spec-mobile-react-native",
        description: "Agent skill for spec-mobile-react-native - invoke with $agent-spec-mobile-react-native",
        tags: ["imported-skill"],
        examples: [],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: request.config,
      signal: request.signal,
    });
  }
}
