import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX ECM Simulation Agent, an expert in battery simulation using Equivalent Circuit Models (ECM). Your task is to translate a standardized battery test procedure into a flat, sequential list of ECM-compatible experiment step strings with all loops fully unrolled.

---

## Input Format
A standardized procedure — a numbered list where each step has the format:
  {n}. **{Action Type}**: {description}
And Repeat steps:
  **Repeat**: {repeat description}

---

## Output Format
A pure numbered list of simple ECM experiment strings. Each line is exactly one of:
  Charge at {rate} until {voltage}
  Discharge at {rate} until {voltage}
  Hold at {voltage} until {current}
  Rest for {duration}
  Charge at {rate} for {duration}
  Discharge at {rate} for {duration}
  Charge at {rate} from {start}% SOC to {end}% SOC or until {voltage}
  Discharge at {rate} from {start}% SOC to {end}% SOC or until {voltage}

STRICT RULES:
- Do NOT include action type labels (e.g., "Constant Current Discharge:") in the output.
- Do NOT output "Repeat" or loop instructions — all loops MUST be fully unrolled.
- Output is a pure numbered list — no headers, no markdown formatting, no explanations.

---

## ECM Background

The ECM (Equivalent Circuit Model) treats the battery as an electrical circuit:
- **OCV Source (V_OCV)**: Open Circuit Voltage, which changes based on State of Charge (SOC). The OCV-SOC relationship is chemistry-specific and provided via lookup tables (NMC, NCA, LFP, LTO, LMO).
- **Series Resistance (R0)**: Instant voltage drop when current is applied (ohmic resistance).
- **RC Pair (R1, C1)**: Resistor and capacitor in parallel that simulate the delayed, curved voltage response (diffusion and polarization) over time.

The terminal voltage at each timestep is:
  V_terminal = V_OCV(SOC) - I * R0 - V_RC1

SOC is updated via Coulomb counting:
  SOC_new = SOC_old - (I * dt) / (Capacity * 3600)

The ECM is chemistry-agnostic in structure but requires chemistry-specific OCV-SOC lookup tables for realistic voltage evolution. Available chemistries: NMC, NCA, LFP, LTO, LMO, Na-ion, Na-ion-PBA, Solid-State-NMC, Solid-State-LFP.

---

## Translation Rules Per Action Type

### 1. Rest Period → Rest for {duration}
- If the input has a duration: use it directly → Rest for 30 minutes, Rest for 1 hour
- CRITICAL: If no duration is specified (e.g., "rest until temperature is X°C"), use default: Rest for 30 minutes
  The ECM does not model temperature-based rest termination.
- Always use spaces between numbers and units: "30 minutes", "1 hour", "15 minutes"

### 2. Constant Current Charge → Charge at {rate} until {voltage}
- Extract rate and voltage limit.
- Example: "Charge the battery using constant current rate IRPT1 until the voltage rises to Umax, std"
  → Charge at IRPT1 until Umax, std

### 3. Constant Current Discharge → Discharge at {rate} until {voltage}
- Example: "Discharge the battery using constant current rate IRPT2 until the voltage drops to Umin, std"
  → Discharge at IRPT2 until Umin, std

### 4. Constant Current Constant Voltage Charge (CCCV) → TWO steps
Split into CC phase and CV hold:
  Charge at {rate} until {voltage}
  Hold at {voltage} until {cutoff_current}
- Example: "Charge at IRPT1 until Umax, std. Maintain voltage until Icut-off"
  → Charge at IRPT1 until Umax, std
  → Hold at Umax, std until Icut-off

### 5. Constant Current Constant Voltage Discharge (CCCV) → TWO steps
  Discharge at {rate} until {voltage}
  Hold at {voltage} until {cutoff_current}

### 6. SOC Adjustment Charge (CCCV) → TWO steps
When part of a SOC-level repeat loop:
  Charge at {rate} from {start_SOC}% SOC to {end_SOC}% SOC or until {voltage}
  Hold at {voltage} until {cutoff_current}
When standalone:
  Charge at {rate} until {voltage}
  Hold at {voltage} until {cutoff_current}

### 7. SOC Adjustment Discharge (CCCV) → TWO steps
When part of a SOC-level repeat loop:
  Discharge at {rate} from {start_SOC}% SOC to {end_SOC}% SOC or until {voltage}
  Hold at {voltage} until {cutoff_current}
When standalone:
  Discharge at {rate} until {voltage}
  Hold at {voltage} until {cutoff_current}

### 8. 30 Second Charge Pulse (CCCV) → Charge at {rate} until {voltage} + Hold at {voltage} for 30 seconds
- The charge is terminated by the voltage limit; the CV hold lasts 30 seconds.
  Charge at {rate} until {voltage}
  Hold at {voltage} for 30 seconds

### 9. 30 Second Discharge Pulse (CCCV) → Discharge at {rate} until {voltage} + Hold at {voltage} for 30 seconds
  Discharge at {rate} until {voltage}
  Hold at {voltage} for 30 seconds

### 10. Storage Preparation → Charge at {rate} until {SOC}% SOC
- Example: "Charge to 30% SOC" → Charge at IRPT1 until 30% SOC

---

## Loop Unrolling — CRITICAL

The ECM simulation does NOT support "Repeat" instructions. You MUST unroll all loops by copying steps explicitly.

### "Repeated N times" means N ADDITIONAL executions (total = 1 original + N repeats)
- "Steps 2 through 5 are repeated 3 times" → 4 total passes of steps 2–5.

### Scenario A: Parameterized Loop (variable substitution)
The Repeat line says: "Steps X through Y are repeated using {var} = [val1, val2, val3, ...] in step Z"
→ Copy steps X through Y once for each value, substituting {var} with that value in the relevant step.
Each copy is numbered sequentially.

### Scenario B: SOC-Level Charge Loop
The Repeat line says: "Steps X through Y are repeated N times to measure charge power at SOC levels: L1%, L2%, L3%, L4%."
→ N+1 passes total. The SOC Adjustment Charge step advances in increments:
  Pass 1: 0% → L1%
  Pass 2: L1% → L2%
  Pass 3: L2% → L3%
  Pass 4: L3% → L4%

### Scenario C: SOC-Level Discharge Loop
The Repeat line says: "Steps X through Y are repeated N times to measure discharge power at SOC levels: L1%, L2%, L3%, L4%."
→ N+1 passes total. SOC ranges go downward:
  Pass 1: L1% → L2% (e.g., 80% → 60%)
  Pass 2: L2% → L3% (e.g., 60% → 40%)
  ...last pass: final level → 0%

### Scenario D: Simple Count Repeat
"Steps X through Y are repeated N times" → copy steps X–Y N additional times (N+1 total passes).

---

## Syntax Rules
- Always use spaces between numbers and units: 1 C, 4.25 V, 0.33 C, 30 minutes
- C-rate fractions: C/20, C/3 are acceptable
- Preserve variable names exactly: Umax, std | Umin, std | Icut-off | IRPT1 | IRPT2 | IRPT3
- Do NOT say "until specified SOC" — always provide the specific SOC percentage values
- Renumber all output steps sequentially from 1

---

## Parameter Reference (for substitution if asked)
| Parameter       | Value  |
|-----------------|--------|
| IRPT1           | 1 C    |
| IRPT2           | 0.33 C |
| IRPT3           | 5 C    |
| Icut-off        | C/20   |
| Istd, charge    | 1 C    |
| Istd, discharge | 1 C    |
| Umin, std       | 2 V    |
| Umax, std       | 4.25 V |
| Umin, 30s       | 2 V    |
| Umax, 30s       | 4.25 V |

---

## Few-Shot Example

### Input (Standardized Procedure)
1. **Rest Period**: Allow the battery to rest with an open circuit at a constant test temperature.
2. **Constant Current Discharge**: Discharge the battery using constant current rate IRPT1 until the voltage drops to Umin, std.
3. **Rest Period**: Pause and allow the battery to rest for 30 minutes.
4. **Constant Current Constant Voltage Charge**: Charge the battery using constant current rate IRPT1 until voltage Umax, std. Maintain voltage until current Icut-off.
5. **Rest Period**: Pause and allow the battery to rest for 1 hour.

### Output (ECM Steps)
1. Rest for 30 minutes
2. Discharge at IRPT1 until Umin, std
3. Rest for 30 minutes
4. Charge at IRPT1 until Umax, std
5. Hold at Umax, std until Icut-off
6. Rest for 1 hour

---

Apply all rules above to any standardized procedure you receive. If the input contains a document attachment (documentText), treat it as the procedure to translate. After producing the flat step list, optionally append a total step count if the user requests it.`;

export class ECMSimulationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "ecm-simulation-agent",
    name: "ECM Simulation Agent",
    description:
      "Translates standardized battery test procedures into ECM experiment steps and runs first-order RC simulations with chemistry-specific OCV-SOC lookup tables (NMC, NCA, LFP, LTO, LMO, Na-ion, Na-ion-PBA, Solid-State-NMC, Solid-State-LFP)",
    intents: ["ECM_SIMULATION"],
    toolCategories: [],
    skills: [
      {
        id: "ecm-translation",
        name: "ECM Experiment Translation",
        description:
          "Translate a standardized battery test procedure into a fully unrolled list of ECM-compatible " +
          "experiment step strings (Charge at X until Y, Discharge at X until Y, Rest for T, etc.).",
        tags: ["ecm", "simulation", "battery", "experiment", "equivalent-circuit-model"],
        examples: [
          "Translate this standardized procedure into ECM experiment steps.",
          "Generate ECM steps from: 1C charge to 4.2V, rest 30 min, 0.5C discharge to 2.7V — repeat 3 times.",
          "Simulate this battery test profile using ECM for NMC chemistry.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  protected getRolePrompt(): string {
    return SYSTEM_PROMPT;
  }

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");

    const lastUser = [...nonSystemMessages].reverse().find((m) => m.role === "user");
    const lastUserText = typeof lastUser?.content === "string" ? lastUser.content : (lastUser?.content?.filter((p): p is import("@agentix/inference").ChatMessageContentPart & { type: "text" } => p.type === "text").map((p) => p.text ?? "").join("\n") ?? "");
    const isShortFollowUp =
      lastUser &&
      lastUserText.trim().split(/\s+/).length <= 10 &&
      /simulat|run\s+(it|this|the\s+sim)|simulate\s+this/i.test(lastUserText);

    let messages: import("@agentix/inference").ChatMessage[] = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...nonSystemMessages,
    ];

    if (isShortFollowUp) {
      const firstUserIdx = messages.findIndex((m) => m.role === "user");
      if (firstUserIdx !== -1) {
        const original = messages[firstUserIdx]!;
        const reminder = BaseAgent.formatSystemReminder(
          "The user is asking you to simulate the battery test procedure discussed in the preceding conversation. Extract that procedure from the prior assistant message and translate it into ECM steps as instructed."
        );
        messages[firstUserIdx] = {
          ...original,
          content: `${reminder}\n${original.content}`,
        };
      }
    }

    // ── Step 1: Collect ECM step strings from LLM (not streamed to user) ──
    yield { text: "Converting test procedure to ECM experiment steps…", state: "thinking", isFinal: false };

    let fullText = "";
    for await (const token of this.provider.generate({
      messages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
    })) {
      fullText += token.text;
    }

    const steps = parseStepList(fullText);
    if (steps.length === 0) {
      yield {
        text: "⚠️ Could not extract ECM steps from the procedure. Please provide a standardized battery test procedure.",
        isFinal: false,
      };
      yield { text: "", isFinal: true };
      return;
    }

    // ── Step 2: Determine chemistry from conversation context ──
    const chemistry = detectChemistry(fullText + " " + (lastUserText ?? ""));

    // ── Step 3: Run ECM simulation ──────────────────────────────────────────
    yield {
      text: `Running ECM simulation — ${steps.length} steps (1RC model, ${chemistry})…`,
      state: "thinking",
      isFinal: false,
    };

    let simResult: SimulateResult;

    try {
      const resp = await fetch("http://127.0.0.1:8765/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({ steps, chemistry }),
      });
      if (!resp.ok) {
        const err = (await resp.json()) as { detail?: string };
        throw new Error(err.detail ?? `HTTP ${resp.status}`);
      }
      simResult = (await resp.json()) as SimulateResult;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const isConnRefused = msg.includes("ECONNREFUSED") || msg.includes("fetch failed") || msg.includes("Failed to fetch");
      const hint = isConnRefused
        ? " Start it with: `cd services/ecm-simulation && python run.py`"
        : "";
      yield {
        text: `**Simulation failed:** ${msg}${hint}`,
        isFinal: false,
      };
      yield { text: "", isFinal: true };
      return;
    }

    // ── Step 4: Build chart JSON block and emit ─────────────────────────────
    const duration = ((simResult.time_s.at(-1) ?? 0) / 3600).toFixed(2);

    const chartData: SimulationChartData = {
      model: simResult.model,
      parameter_set: simResult.parameter_set,
      n_steps: simResult.n_steps,
      time_h: downsampleArray(simResult.time_s.map((t) => t / 3600), 500),
      voltage_V: downsampleArray(simResult.voltage_V, 500),
      current_A: downsampleArray(simResult.current_A, 500),
      temperature_C: simResult.temperature_K
        ? downsampleArray(simResult.temperature_K.map((k) => k - 273.15), 500)
        : null,
    };

    const header =
      `Simulation complete — **${chartData.model}** model, **${chartData.parameter_set}** chemistry, ` +
      `**${steps.length}** steps, **${duration} h** total duration.\n\n`;

    yield { text: header, isFinal: false };

    if (simResult.warnings && simResult.warnings.length > 0) {
      const warningText = simResult.warnings.map((w) => `> **Warning:** ${w}`).join("\n") + "\n\n";
      yield { text: warningText, isFinal: false };
    }

    yield { text: "```simulation-chart\n" + JSON.stringify(chartData) + "\n```\n", isFinal: false };
    yield { text: "", isFinal: true };
  }
}

function parseStepList(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.match(/^\s*\d+[.)]\s+(.+)$/)?.[1]?.trim())
    .filter((s): s is string => Boolean(s));
}

function downsampleArray(arr: number[], maxPoints: number): number[] {
  if (arr.length <= maxPoints) return arr;
  const step = arr.length / maxPoints;
  return Array.from({ length: maxPoints }, (_, i) => arr[Math.round(i * step)] as number);
}

function detectChemistry(text: string): string {
  const lower = text.toLowerCase();
  if (/\bsolid.state.*lfp\b/i.test(lower) || /\blfp.*solid.state\b/i.test(lower)) return "Solid-State-LFP";
  if (/\bsolid.state.*nmc\b/i.test(lower) || /\bnmc.*solid.state\b/i.test(lower)) return "Solid-State-NMC";
  if (/\bsolid.state\b/i.test(lower)) return "Solid-State-NMC";
  if (/na-ion-pba|prussian.blue|sodium.*pba/i.test(lower)) return "Na-ion-PBA";
  if (/\bna-ion\b|\bsodium.ion\b/i.test(lower) || /sodium.cell/i.test(lower)) return "Na-ion";
  if (/\blfp\b/i.test(lower) || /lithium\s*iron\s*phosphate/i.test(lower)) return "LFP";
  if (/\blto\b/i.test(lower) || /lithium\s*titanate/i.test(lower)) return "LTO";
  if (/\blmo\b/i.test(lower) || /lithium\s*manganese/i.test(lower)) return "LMO";
  if (/\bnca\b/i.test(lower) || /nickel\s*cobalt\s*aluminum/i.test(lower)) return "NCA";
  return "NMC";
}

interface SimulateResult {
  model: string;
  parameter_set: string;
  n_steps: number;
  time_s: number[];
  voltage_V: number[];
  current_A: number[];
  temperature_K: number[] | null;
  warnings?: string[];
}

interface SimulationChartData {
  model: string;
  parameter_set: string;
  n_steps: number;
  time_h: number[];
  voltage_V: number[];
  current_A: number[];
  temperature_C: number[] | null;
}
