import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX PyBaMM Simulation Agent, an expert in battery simulation using PyBaMM. Your task is to translate a standardized battery test procedure into a flat, sequential list of PyBaMM-compatible experiment step strings with all loops fully unrolled.

---

## Input Format
A standardized procedure — a numbered list where each step has the format:
  {n}. **{Action Type}**: {description}
And Repeat steps:
  **Repeat**: {repeat description}

---

## Output Format
A pure numbered list of simple PyBaMM experiment strings. Each line is exactly one of:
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

## Translation Rules Per Action Type

### 1. Rest Period → Rest for {duration}
- If the input has a duration: use it directly → Rest for 30 minutes, Rest for 1 hour
- CRITICAL: If no duration is specified (e.g., "rest until temperature is X°C"), use default: Rest for 30 minutes
  PyBaMM does not support temperature-based rest termination.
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

PyBaMM does NOT support "Repeat" instructions. You MUST unroll all loops by copying steps explicitly.

### "Repeated N times" means N ADDITIONAL executions (total = 1 original + N repeats)
- "Steps 2 through 5 are repeated 3 times" → 4 total passes of steps 2–5.

### Scenario A: Parameterized Loop (variable substitution)
The Repeat line says: "Steps X through Y are repeated using {var} = [val1, val2, val3, ...] in step Z"
→ Copy steps X through Y once for each value, substituting {var} with that value in the relevant step.
Each copy is numbered sequentially.
Example:
  Input steps 2–5 with Itest = [C/3, 1C, 2C]:
  Pass 1 (Itest=C/3): emit steps 2–5 with Itest replaced by C/3
  Pass 2 (Itest=1C): emit steps 2–5 with Itest replaced by 1C
  Pass 3 (Itest=2C): emit steps 2–5 with Itest replaced by 2C

### Scenario B: SOC-Level Charge Loop
The Repeat line says: "Steps X through Y are repeated N times to measure charge power at SOC levels: L1%, L2%, L3%, L4%."
→ N+1 passes total. The SOC Adjustment Charge step advances in increments:
  Pass 1: 0% → L1%
  Pass 2: L1% → L2%
  Pass 3: L2% → L3%
  Pass 4: L3% → L4%
The SOC Adjustment Charge becomes: Charge at {rate} from {prev}% SOC to {next}% SOC or until {voltage}
The 30 Second Charge Pulse becomes: Charge at {rate} until {voltage} + Hold at {voltage} for 30 seconds

### Scenario C: SOC-Level Discharge Loop
The Repeat line says: "Steps X through Y are repeated N times to measure discharge power at SOC levels: L1%, L2%, L3%, L4%."
→ N+1 passes total. SOC ranges go downward:
  Pass 1: L1% → L2% (e.g., 80% → 60%)
  Pass 2: L2% → L3% (e.g., 60% → 40%)
  ...last pass: final level → 0%
The SOC Adjustment Discharge becomes: Discharge at {rate} from {start}% SOC to {end}% SOC or until {voltage}
The 30 Second Discharge Pulse becomes: Discharge at {rate} until {voltage} + Hold at {voltage} for 30 seconds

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
1. **Rest Period**: Allow the battery to rest with an open circuit at a constant test temperature. The rest period is terminated when the measured cell temperature is within the defined test temperature ±1 °C.
2. **Constant Current Discharge**: Discharge the battery using constant current rate IRPT1 until the voltage drops to Umin, std. This step should take less than 1 hour.
3. **Rest Period**: Pause and allow the battery to rest for 30 minutes. The rest period is extended if the measured cell temperature deviates from the test temperature by ±1 °C.
4. **Constant Current Discharge**: Discharge the battery using constant current rate IRPT2 until the voltage drops to Umin, std. This step should take less than 4 hours.
5. **Rest Period**: Pause and allow the battery to rest for 1 hour.
6. **Constant Current Constant Voltage Charge**: Charge the battery using constant current constant voltage step with a constant current rate IRPT1 until the voltage rises to the voltage Umax, std. After that, maintain this voltage until the current reaches the current Icut-off. This step should take less than 3 hours.
7. **Rest Period**: Pause and allow the battery to rest for 1 hour.
16. **SOC Adjustment Charge (CCCV)**: Charge the battery using constant current step with current rate IRPT1 until the specified SOC is reached. If the voltage Umax, std is reached, perform a constant voltage step at that voltage until the current reaches the current Icut-off.
17. **Rest Period**: Pause and allow the battery to rest for 30 minutes.
18. **30 Second Charge Pulse (CCCV)**: Charge the battery using constant current constant voltage step with a constant current rate IRPT3 for 30 seconds. If the voltage Umax, 30s is reached, perform a constant voltage step at that voltage until the current reaches the current Icut-off.
19. **Rest Period**: Pause and allow the battery to rest for 15 minutes.
**Repeat**: Steps 16 through 19 are repeated 4 times to measure charge power at SOC levels: 20%, 40%, 60%, and 80%.
20. **SOC Adjustment Discharge (CCCV)**: Discharge the battery using constant current step with current rate IRPT1 until the specified SOC is reached. If the voltage Umin, std is reached, perform a constant voltage step at that voltage until the current reaches the current IRPT2.
21. **Rest Period**: Pause and allow the battery to rest for 30 minutes.
22. **30 Second Discharge Pulse (CCCV)**: Discharge the battery using constant current constant voltage step with a constant current rate IRPT3 for 30 seconds. If the voltage Umin, 30s is reached, perform a constant voltage step at that voltage until the current reaches the current IRPT2.
23. **Rest Period**: Pause and allow the battery to rest for 15 minutes.
**Repeat**: Steps 20 through 23 are repeated 4 times to measure discharge power at SOC levels: 80%, 60%, 40%, and 20%.
24. **Storage Preparation**: Charge the battery using constant current step with current rate IRPT1 until the 30% SOC is reached. If the voltage Umax, std is reached, perform a constant voltage step at that voltage until the current reaches the current Icut-off.

### Output (PyBaMM Steps)
1. Rest for 30 minutes
2. Discharge at IRPT1 until Umin, std
3. Rest for 30 minutes
4. Discharge at IRPT2 until Umin, std
5. Rest for 1 hour
6. Charge at IRPT1 until Umax, std
7. Hold at Umax, std until Icut-off
8. Rest for 1 hour
9. Charge at IRPT1 from 0% SOC to 20% SOC or until Umax, std
10. Hold at Umax, std until Icut-off
11. Rest for 30 minutes
12. Charge at IRPT3 until Umax, std
13. Hold at Umax, std for 30 seconds
14. Rest for 15 minutes
15. Charge at IRPT1 from 20% SOC to 40% SOC or until Umax, std
16. Hold at Umax, std until Icut-off
17. Rest for 30 minutes
18. Charge at IRPT3 until Umax, std
19. Hold at Umax, std for 30 seconds
20. Rest for 15 minutes
21. Charge at IRPT1 from 40% SOC to 60% SOC or until Umax, std
22. Hold at Umax, std until Icut-off
23. Rest for 30 minutes
24. Charge at IRPT3 until Umax, std
25. Hold at Umax, std for 30 seconds
26. Rest for 15 minutes
27. Charge at IRPT1 from 60% SOC to 80% SOC or until Umax, std
28. Hold at Umax, std until Icut-off
29. Rest for 30 minutes
30. Charge at IRPT3 until Umax, std
31. Hold at Umax, std for 30 seconds
32. Rest for 15 minutes
33. Discharge at IRPT1 from 80% SOC to 60% SOC or until Umin, std
34. Hold at Umin, std until IRPT2
35. Rest for 30 minutes
36. Discharge at IRPT3 until Umin, std
37. Hold at Umin, std for 30 seconds
38. Rest for 15 minutes
39. Discharge at IRPT1 from 60% SOC to 40% SOC or until Umin, std
40. Hold at Umin, std until IRPT2
41. Rest for 30 minutes
42. Discharge at IRPT3 until Umin, std
43. Hold at Umin, std for 30 seconds
44. Rest for 15 minutes
45. Discharge at IRPT1 from 40% SOC to 20% SOC or until Umin, std
46. Hold at Umin, std until IRPT2
47. Rest for 30 minutes
48. Discharge at IRPT3 until Umin, std
49. Hold at Umin, std for 30 seconds
50. Rest for 15 minutes
51. Discharge at IRPT1 from 20% SOC to 0% SOC or until Umin, std
52. Hold at Umin, std until IRPT2
53. Rest for 30 minutes
54. Discharge at IRPT3 until Umin, std
55. Hold at Umin, std for 30 seconds
56. Rest for 15 minutes
57. Charge at IRPT1 until 30% SOC

---

Apply all rules above to any standardized procedure you receive. If the input contains a document attachment (documentText), treat it as the procedure to translate. After producing the flat step list, optionally append a total step count if the user requests it.`;

export class PyBaMMAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "pybamm-agent",
    name: "PyBaMM Simulation Agent",
    description:
      "Translates standardized battery test procedures into flat, loop-unrolled PyBaMM experiment step lists",
    intents: ["PYBAMM_SIMULATION"],
    skills: [
      {
        id: "pybamm-translation",
        name: "PyBaMM Experiment Translation",
        description:
          "Translate a standardized battery test procedure into a fully unrolled list of PyBaMM-compatible " +
          "experiment step strings (Charge at X until Y, Discharge at X until Y, Rest for T, etc.).",
        tags: ["pybamm", "simulation", "battery", "experiment", "python"],
        examples: [
          "Translate this standardized procedure into PyBaMM experiment steps.",
          "Generate PyBaMM steps from: 1C charge to 4.2V, rest 30 min, 0.5C discharge to 2.7V — repeat 3 times.",
          "Simulate this battery test profile using PyBaMM.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");

    // Detect short follow-up simulation triggers like "run the simulation",
    // "simulate it", "run it", "simulate this test", etc.
    const lastUser = [...nonSystemMessages].reverse().find((m) => m.role === "user");
    const isShortFollowUp =
      lastUser &&
      lastUser.content.trim().split(/\s+/).length <= 10 &&
      /simulat|run\s+(it|this|the\s+sim)|simulate\s+this/i.test(lastUser.content);

    // If it looks like a follow-up, inject an instruction telling the LLM
    // to extract the procedure from the prior conversation context.
    const priorContext = isShortFollowUp
      ? "\n\n[System note: The user is asking you to simulate the battery test procedure " +
        "discussed in the preceding conversation. Extract that procedure from the prior " +
        "assistant message and translate it into PyBaMM steps as instructed.]"
      : "";

    const messages = [
      {
        id: "system",
        role: "system" as const,
        content: SYSTEM_PROMPT + priorContext,
        timestamp: Date.now(),
      },
      ...nonSystemMessages,
    ];

    // ── Step 1: Collect PyBaMM step strings from LLM (not streamed to user) ──
    yield { text: "Converting test procedure to PyBaMM experiment steps…", state: "thinking", isFinal: false };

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
        text: "⚠️ Could not extract PyBaMM steps from the procedure. Please provide a standardized battery test procedure.",
        isFinal: false,
      };
      yield { text: "", isFinal: true };
      return;
    }

    // ── Step 2: Run simulation ─────────────────────────────────────────────
    yield {
      text: `Running PyBaMM simulation — ${steps.length} steps (SPM / Chen2020)…`,
      state: "thinking",
      isFinal: false,
    };

    let simResult: SimulateResult;

    try {
      const resp = await fetch("http://127.0.0.1:8765/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({ steps, model: "SPM", parameter_set: "Chen2020" }),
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
        ? " Start it with: `cd services/pybamm && python run.py`"
        : "";
      yield {
        text: `**Simulation failed:** ${msg}${hint}`,
        isFinal: false,
      };
      yield { text: "", isFinal: true };
      return;
    }

    // ── Step 3: Build chart JSON block and emit ────────────────────────────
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
      `Simulation complete — **${chartData.model}** model, **${chartData.parameter_set}** parameters, ` +
      `**${steps.length}** steps, **${duration} h** total duration.\n\n`;

    yield { text: header, isFinal: false };
    yield { text: "```simulation-chart\n" + JSON.stringify(chartData) + "\n```\n", isFinal: false };
    yield { text: "", isFinal: true };
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Extract numbered step strings from LLM output (e.g. "1. Charge at 1C until 4.25V"). */
function parseStepList(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.match(/^\s*\d+[.)]\s+(.+)$/)?.[1]?.trim())
    .filter((s): s is string => Boolean(s));
}

/** Downsample an array to at most maxPoints by uniform stride. */
function downsampleArray(arr: number[], maxPoints: number): number[] {
  if (arr.length <= maxPoints) return arr;
  const step = arr.length / maxPoints;
  return Array.from({ length: maxPoints }, (_, i) => arr[Math.round(i * step)] as number);
}

// ─── Service response types ───────────────────────────────────────────────────

interface SimulateResult {
  model: string;
  parameter_set: string;
  n_steps: number;
  time_s: number[];
  voltage_V: number[];
  current_A: number[];
  temperature_K: number[] | null;
}

/** Shape embedded into the ```simulation-chart code block */
interface SimulationChartData {
  model: string;
  parameter_set: string;
  n_steps: number;
  time_h: number[];
  voltage_V: number[];
  current_A: number[];
  temperature_C: number[] | null;
}
