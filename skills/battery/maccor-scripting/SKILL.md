---
name: maccor-scripting
description: Maccor cycler script generation for translating battery test procedures into executable cycler configurations.
domain: battery
subdomain: scripting
origin: agentix
tags: [maccor, cycler-script, test-automation, battery-cycler, procedure-translation, equipment-control]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Maccor Cycler Script Generation

## When to Activate

Activate when generating Maccor cycler procedure files, translating battery test protocols into Maccor step definitions, or debugging cycler configurations. Applies to any workflow targeting Maccor battery testing hardware.

## Workflow

1. **Step Type Mapping** - Translate procedure step types to Maccor step modes:
   - CC Charge → Step Mode: Charge, Control: Current
   - CV Hold → Step Mode: Charge, Control: Voltage
   - CC Discharge → Step Mode: Discharge, Control: Current
   - Rest → Step Mode: Rest
   - Loop → Step Mode: Loop with iteration count or condition
2. **End Condition Specification** - Map procedure end conditions to Maccor end condition fields. Express voltage limits in Volts, current cutoffs in Amps, time limits in seconds. Use the correct End Step operator (>, <, =, >=, <=).
3. **Safety Limit Configuration** - Set Maccor safety limits (Vmax, Vmin, Imax, Tmax) in the procedure header. These override all step-level conditions and protect the cell.
4. **File Format** - Generate the .000 file with correct header, step table, and control records. Ensure column alignment, correct field separators, and valid step numbers without gaps.
5. **Channel Assignment** - Verify channel availability and assign channels with correct ranges (current range, voltage range) matching the cell specifications.

## Decision Matrix

| Procedure Step | Maccor Step Type | Control Variable | Typical End Conditions |
|---|---|---|---|
| CC Charge | Charge | Current (A) | Voltage >= Vmax |
| CV Hold | Charge | Voltage (V) | Current <= C/50, Time <= limit |
| CC Discharge | Discharge | Current (A) | Voltage <= Vmin |
| Rest | Rest | None | Time >= duration |
| Loop | Loop | Iterations | Counter reached |

## Examples

- Translating a CC-CV charge step: Charge at 1A until 4.2V, then hold 4.2V until current drops below 0.05A. Maps to Maccor Step 1 (Charge, Current=1A, End: V>=4.2V, Goto Step 2) + Step 2 (Charge, Voltage=4.2V, End: I<=0.05A).
- Configuring a cycle loop: Step N (Loop, 100 iterations) wrapping charge and discharge steps, with Goto pointing back to the first step in the loop body.
- Setting safety limits in the procedure header: Vmax=4.3V, Vmin=2.0V, Imax=5A, Tmax=60C.

## Anti-Patterns

- **Missing safety limits** - A .000 file without header safety limits leaves the cell unprotected if a step condition fails to trigger.
- **Wrong end condition units** - Specifying mA where Amps are expected, or minutes where seconds are required, causes premature or missed step transitions.
- **No channel verification** - Loading a procedure to a channel with an inappropriate current range causes measurement errors or range faults.
