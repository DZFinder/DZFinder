import express from "express";
import { MODEL_LIST, MODEL_PRICING, MODEL_CO2_G_PER_M_TOKENS, estimateCost, estimateCO2g } from "@agentix/inference";

const router = express.Router();

router.get("/", (_req, res) => {
  const models = MODEL_LIST.map((m) => {
    const pricing = MODEL_PRICING[m.id];
    const co2g = MODEL_CO2_G_PER_M_TOKENS[m.id];
    return {
      id: m.id,
      displayName: m.displayName,
      family: m.family,
      task: m.task,
      supportsVision: m.supportsVision,
      supportsAudio: m.supportsAudio,
      supportsReasoning: m.supportsReasoning,
      pricing: pricing ? { inputPerMTok: pricing.input, outputPerMTok: pricing.output } : undefined,
      co2gPerMTok: co2g,
    };
  });

  res.json({ models });
});

router.get("/:modelId/cost", (req, res) => {
  const { modelId } = req.params;
  const inputTokens = parseInt(req.query.inputTokens as string, 10);
  const outputTokens = parseInt(req.query.outputTokens as string, 10);

  if (!modelId) {
    return res.status(400).json({ error: "modelId is required" });
  }

  if (isNaN(inputTokens) || isNaN(outputTokens)) {
    return res.status(400).json({ error: "inputTokens and outputTokens query params must be integers" });
  }

  const cost = estimateCost(modelId, inputTokens, outputTokens);
  const co2g = estimateCO2g(modelId, inputTokens + outputTokens);

  res.json({ modelId, inputTokens, outputTokens, costUSD: cost, co2Grams: co2g });
});

export default router;
