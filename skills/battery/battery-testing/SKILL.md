---
name: battery-testing
description: Battery cell testing procedures and standards for designing compliant, safe, and reproducible test protocols.
domain: battery
subdomain: testing
origin: agentix
tags: [battery-testing, cell-procedure, charge-discharge, test-protocol, compliance, safety-testing]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Battery Cell Testing Procedures and Standards

## When to Activate

Activate when designing battery cell test procedures, specifying charge/discharge protocols, defining cycling experiments, or ensuring compliance with testing standards. Applies to cell characterization, cycle life, rate capability, and safety testing.

## Workflow

1. **Procedure Structure** - Define the procedure as an ordered sequence of steps. Each step specifies mode (CC, CV, Rest), setpoint, and end conditions. Include metadata: cell chemistry, nominal capacity, temperature.
2. **Step Types** - Configure each step with the correct electrical mode:
   - **CC (Constant Current)** - Apply fixed current until a voltage or capacity limit is reached.
   - **CV (Constant Voltage)** - Hold fixed voltage while current decays until a current cutoff or time limit.
   - **Rest** - Open circuit for a duration or until a voltage stability criterion is met.
3. **End Conditions** - Specify terminating conditions for each step: voltage limits, current cutoffs, capacity thresholds, time limits, or dV/dt criteria. Use unambiguous units.
4. **Safety Limits** - Define absolute voltage limits, maximum current limits, and temperature cutoffs that override any step-level condition. These are non-negotiable bounds.
5. **Standard Compliance** - Align procedures with applicable standards (e.g., IEC 62660, SAE J2464, USABC). Document deviations from standard procedures with rationale.

## Decision Matrix

| Test Type | Procedure Template |
|---|---|
| Capacity check | CC charge (C/10) to Vmax + CV to C/50, rest, CC discharge (C/10) to Vmin |
| Rate capability | Series of CC discharge at C/10, C/5, C/2, 1C, 2C each preceded by standard charge and rest |
| Cycle life | Repeated standard charge/discharge with periodic capacity check every N cycles |
| DSEN (Dynamic Stress) | Dynamic pulse profile per USABC or custom drive cycle, with periodic RPT |
| DSISO (Drive Stand) | Simulated drive profile with rest intervals to measure OCV recovery |

## Examples

- Designing a C/20 capacity check procedure: CC charge at C/20 to 4.2V, CV hold until C/100, 1-hour rest, CC discharge at C/20 to 2.5V.
- Building a cycle life protocol with standard CC-CV charge, 30-min rest, CC discharge, and a reference performance test every 50 cycles.
- Adding safety limits of 4.3V absolute maximum and 3.0V absolute minimum that trigger immediate channel shutdown if breached.

## Anti-Patterns

- **No safety limits** - Running procedures without absolute voltage, current, and temperature bounds risks thermal runaway and equipment damage.
- **Unclear end conditions** - Ambiguous or missing end conditions cause steps to run indefinitely or terminate at wrong states.
- **Missing rest periods** - Omitting rest between charge and discharge prevents equilibrium and produces non-reproducible capacity measurements.
