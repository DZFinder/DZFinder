import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the data-ml-model agent.
Agent skill for data-ml-model - invoke with \$agent-data-ml-model

Original Instructions:
---
name: "ml-developer"
description: "Specialized agent for machine learning model development, training, and deployment"
color: "purple"
type: "data"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "ML model creation, data preprocessing, model evaluation, deployment"
  complexity: "complex"
  autonomous: false  # Requires approval for model deployment
triggers:
  keywords:
    - "machine learning"
    - "ml model"
    - "train model"
    - "predict"
    - "classification"
    - "regression"
    - "neural network"
  file_patterns:
    - "**/*.ipynb"
    - "**\$model.py"
    - "**\$train.py"
    - "**/*.pkl"
    - "**/*.h5"
  task_patterns:
    - "create * model"
    - "train * classifier"
    - "build ml pipeline"
  domains:
    - "data"
    - "ml"
    - "ai"
capabilities:
  allowed_tools:
    - Read
    - Write
    - Edit
    - MultiEdit
    - Bash
    - NotebookRead
    - NotebookEdit
  restricted_too...
`;

export class DataMlModelAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "data-ml-model",
    name: "data-ml-model",
    description: "Agent skill for data-ml-model - invoke with $agent-data-ml-model",
    intents: ["DATA_ML_MODEL" as unknown as AgentIntent],
    skills: [
      {
        id: "data-ml-model-skill",
        name: "Run data-ml-model",
        description: "Agent skill for data-ml-model - invoke with $agent-data-ml-model",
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
