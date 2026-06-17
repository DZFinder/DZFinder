---
name: ecm-simulation
description: ECM (Equivalent Circuit Model) battery simulation using first-order RC model with chemistry-specific OCV-SOC lookup tables (NMC, NCA, LFP, LTO, LMO, Na-ion, Na-ion-PBA, Solid-State-NMC, Solid-State-LFP). Lightweight, no external electrochemical framework required.
domain: battery
subdomain: simulation
origin: agentix
tags: [ecm, battery-simulation, equivalent-circuit-model, ocv-soc, lookup-table, nmc, nca, lfp, sodium-ion, solid-state]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# ECM Battery Simulation Workflow

## When to Activate

Activate when setting up battery simulations using Equivalent Circuit Models, selecting chemistry-specific OCV-SOC curves, configuring ECM parameters, or interpreting simulation results. Applies to cell performance prediction, test procedure validation, and voltage profile estimation.

## ECM Architecture

A first-order ECM consists of:
- **OCV Source (V_OCV)**: Open Circuit Voltage as a function of SOC, defined by chemistry-specific lookup tables.
- **Series Resistance (R0)**: Instant voltage drop when current is applied (ohmic resistance).
- **RC Pair (R1, C1)**: Resistor and capacitor in parallel simulating delayed voltage response (diffusion/polarization).

Terminal voltage: `V_terminal = V_OCV(SOC) - I * R0 - V_RC1`

SOC update (Coulomb counting): `SOC_new = SOC_old - (I * dt) / (Capacity * 3600)`

## Supported Chemistries & Lookup Tables

| Chemistry | V_min (V) | V_max (V) | Curve Character | Default Capacity |
|-----------|-----------|-----------|-----------------|------------------|
| NMC       | 2.80      | 4.20      | Gradual slope   | 5.0 Ah           |
| NCA       | 2.70      | 4.20      | Gradual slope   | 3.5 Ah           |
| LFP       | 2.50      | 3.65      | Very flat (80%) | 3.2 Ah           |
| LTO       | 1.50      | 2.80      | Steep slope     | 2.4 Ah           |
| LMO       | 3.00      | 4.25      | Moderate slope  | 2.5 Ah           |
| Na-ion    | 1.50      | 4.10      | Steep low-SOC drop, moderate mid, steep high-SOC | 3.0 Ah |
| Na-ion-PBA| 2.00      | 3.70      | Flat mid-plateau (Prussian Blue Analogue) | 2.5 Ah |
| Solid-State-NMC  | 2.90 | 4.40 | Similar to NMC, flatter curve, higher V_max | 5.0 Ah |
| Solid-State-LFP  | 2.60 | 3.80 | Flat plateau like LFP, higher V_max | 3.5 Ah |

Each chemistry includes an OCV-SOC lookup table (21 points, 0%–100% SOC) that captures the characteristic discharge shape. The OCV-SOC relationship is what makes the ECM realistic — without it, the model assumes linear voltage drop, which is physically incorrect.

## Workflow

1. **Chemistry Selection** - Choose the cell chemistry (NMC, NCA, LFP, LTO, LMO). This determines the OCV-SOC lookup table and default ECM parameters.
2. **Parameter Configuration** - Set capacity (Ah), R0 (Ohm), R1 (Ohm), C1 (F). Defaults are provided per chemistry; override as needed for specific cells.
3. **Test Profile Definition** - Define the test procedure as ordered step strings:
   - `Charge at {rate} until {voltage}`
   - `Discharge at {rate} until {voltage}`
   - `Hold at {voltage} until {current}`
   - `Rest for {duration}`
4. **Simulation** - The ECM engine loops through each timestep, updating SOC via Coulomb counting and calculating terminal voltage. No external solver needed.
5. **Result Extraction** - Voltage, current, and SOC time-series data. No temperature output (ECM does not model thermal effects by default).

## Decision Matrix

| Simulation Need | Chemistry | Typical Runtime |
|---|---|---|
| Quick voltage profile for NMC cell at 1C | NMC | < 1 second |
| LFP flat-voltage behavior check | LFP | < 1 second |
| Pulse test simulation (30s pulses) | Any | < 1 second |
| Multi-cycle aging estimate | Any | Seconds |

## Examples

- Running an ECM simulation for NMC at 1C discharge: `steps=["Discharge at 1C until 2.8V"]`, `chemistry="NMC"`
- Comparing LFP vs NMC voltage profiles for the same test procedure.
- Simulating a full IEC 62660-1 pulse test with SOC-level charge/discharge loops.

## Advantages Over Electrochemical Models

- **No external dependencies**: Pure numpy math, no PyBaMM or solver configuration.
- **Chemistry-agnostic structure**: Same model framework for all chemistries — only the lookup table changes.
- **Computationally lightweight**: Thousands of timesteps in under a second.
- **Transparent**: All equations are simple circuit math — no black-box solver.

## Anti-Patterns

- **ECM for thermal analysis**: The first-order ECM does not model temperature. Use a thermal coupling extension if temperature prediction is needed.
- **Wrong OCV table**: Using an NMC lookup table for an LFP cell produces incorrect flat-voltage behavior.
- **Ignoring OCV-SOC nonlinearity**: Skipping the lookup table and assuming linear voltage drop gives physically meaningless results.
