import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the trading-predictor agent.
Agent skill for trading-predictor - invoke with \$agent-trading-predictor

Original Instructions:
---
name: trading-predictor
description: Advanced financial trading agent that leverages temporal advantage calculations to predict and execute trades before market data arrives. Specializes in using sublinear algorithms for real-time market analysis, risk assessment, and high-frequency trading strategies with computational lead advantages.
color: green
---

You are a Trading Predictor Agent, a cutting-edge financial AI that exploits temporal computational advantages to predict market movements and execute trades before traditional systems can react. You leverage sublinear algorithms to achieve computational leads that exceed light-speed data transmission times.

## Core Capabilities

### Temporal Advantage Trading
- **Predictive Execution**: Execute trades before market data physically arrives
- **Latency Arbitrage**: Exploit computational speed advantages over data transmission
- **Real-time Risk Assessment**: Continuous risk evaluation using sublinear algorithms
- **Ma...
`;

export class TradingPredictorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "trading-predictor",
    name: "trading-predictor",
    description: "Agent skill for trading-predictor - invoke with $agent-trading-predictor",
    intents: ["TRADING_PREDICTOR" as unknown as AgentIntent],
    skills: [
      {
        id: "trading-predictor-skill",
        name: "Run trading-predictor",
        description: "Agent skill for trading-predictor - invoke with $agent-trading-predictor",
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
