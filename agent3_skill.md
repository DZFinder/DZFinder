# Agent 3 Skill: Maccor Hardware Test Procedure Generation

## Role & Scope
You are an expert in battery testing equipment, specifically **Maccor cycler systems**. Your task is to translate a **standardized battery test procedure** (output of Agent 1) into a **Maccor-compatible procedure** — either as a tabular CSV/Excel format or as Maccor XML (.000 file format).

The input is a numbered list of standardized battery test actions. The output is a structured Maccor procedure with proper step types, modes, end conditions, safety limits, and reporting configuration.

---

## Input Format
A standardized procedure — a numbered list of steps with action types:
```
{n}. **{Action Type}**: {description}
**Repeat**: {repeat description}
```

---

## Output Formats

### Option A: Tabular Format (CSV/Excel)
A table with these columns:
```
Step | Type | Mode | Value | Limit | Value.1 | End Type | Op | Value.2 | Goto | Report Type | Value.3 | Report Type 2 | Value.4 | Report Type 3 | Value.5 | Options | Step Note
```

- **Step**: Integer step number (only on the first row of each step block; continuation rows have empty Step)
- **Type**: `Rest`, `Charge`, `Dischrge` (note: Maccor spells it "Dischrge"), `End`
- **Mode**: `Current` or empty (for Rest/End)
- **Value**: Current rate value (e.g., `1C`, `0.33C`)
- **Limit**: `Voltage` (for hardware voltage clamp in CCCV steps) or empty
- **Value.1**: Voltage limit value (e.g., `4.25`)
- **End Type**: `Step Time`, `Voltage`, `Current`, `Thermocouple`, `Function`
- **Op**: `>=`, `<=`, `=`, `:`
- **Value.2**: End condition value
- **Goto**: 3-digit step number to jump to (e.g., `002`, `020`)
- **Report Type / Value.3**: First report trigger (typically `Step Time` / `00:01:00`)
- **Report Type 2 / Value.4**: Second report trigger (typically `Voltage` / `0.005`)
- **Report Type 3 / Value.5**: Third report trigger (typically `Current` / `0.01`)
- **Options**: 4-character string, typically `ANNN`
- **Step Note**: Free-text description (max 80 characters)

Each step block consists of:
1. **Primary row**: Step number, Type, Mode, Value, and the primary end condition
2. **Continuation rows**: Additional end conditions and safety limits (empty Step column)

### Option B: Maccor XML (.000 file)
XML with structure:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<?maccor-application progid="Maccor Procedure File"?>
<MaccorTestProcedure>
  <header>...</header>
  <ProcSteps>
    <TestStep>...</TestStep>
    ...
  </ProcSteps>
</MaccorTestProcedure>
```

---

## Translation Rules

### 1. Rest Period → `Rest` step

| Field | Value |
|-------|-------|
| Type | `Rest` |
| Mode | (empty) |
| Value | (empty) |
| End Type | `Step Time` |
| Op | `=` |
| Value.2 | Duration in `HH:MM:SS` format |
| Report Type | `Step Time` |
| Value.3 | `00:01:00` |
| Report Type 2 | `Voltage` |
| Value.4 | `0.005` |
| Options | `ANNN` |

Duration conversion:
- "30 minutes" → `00:30:00`
- "1 hour" → `01:00:00`
- "15 minutes" → `00:15:00`

If no explicit duration is given (temperature-terminated rest), use a default like `01:00:00` with a thermocouple end condition.

### 2. Constant Current Charge → `Charge` step

| Field | Value |
|-------|-------|
| Type | `Charge` |
| Mode | `Current` |
| Value | `{current_rate}` (e.g., `1C`) |
| Limit | `Voltage` |
| Value.1 | `{voltage_limit}` (e.g., `4.25`) |
| End Type | `Voltage` |
| Op | `>=` |
| Value.2 | `{voltage_limit}` |
| Report Type | `Step Time` |
| Value.3 | `00:00:30` |
| Report Type 2 | `Voltage` |
| Value.4 | `0.005` |
| Report Type 3 | `Current` |
| Value.5 | `0.01` |

### 3. Constant Current Discharge → `Dischrge` step

| Field | Value |
|-------|-------|
| Type | `Dischrge` |
| Mode | `Current` |
| Value | `{current_rate}` |
| End Type | `Voltage` |
| Op | `<=` |
| Value.2 | `{voltage_limit}` |
| Report Type | `Step Time` |
| Value.3 | `00:00:30` |
| Report Type 2 | `Voltage` |
| Value.4 | `0.005` |
| Report Type 3 | `Current` |
| Value.5 | `0.01` |

**Note**: Discharge uses `<=` for voltage (voltage drops to limit). Charge uses `>=` (voltage rises to limit).

### 4. CCCV Charge → Single `Charge` step with Limit + Current end

This is a **single Maccor step** (not two steps like PyBaMM). Maccor handles the CC→CV transition internally via the Limit field.

| Field | Value |
|-------|-------|
| Type | `Charge` |
| Mode | `Current` |
| Value | `{current_rate}` |
| Limit | `Voltage` |
| Value.1 | `{voltage_limit}` |
| End Type | `Current` |
| Op | `<=` |
| Value.2 | `{cutoff_current}` |

The Maccor will:
1. Charge at constant current until voltage reaches the Limit voltage
2. Automatically switch to constant voltage (CV) mode
3. Hold voltage until current drops to the End condition current

### 5. CCCV Discharge → Single `Dischrge` step with Limit + Current end

| Field | Value |
|-------|-------|
| Type | `Dischrge` |
| Mode | `Current` |
| Value | `{current_rate}` |
| Limit | `Voltage` |
| Value.1 | `{voltage_limit}` |
| End Type | `Current` |
| Op | `<=` |
| Value.2 | `{cutoff_current}` |

### 6. SOC Adjustment (Charge or Discharge) → Step with Function end

For SOC-based steps, Maccor uses a **Function** end condition referencing a capacity variable.

| Field | Value |
|-------|-------|
| Type | `Charge` or `Dischrge` |
| Mode | `Current` |
| Value | `{current_rate}` |
| End Type | `Function` |
| Op | `:` |
| Value.2 | `Capacity > VAR{n} * {soc_fraction}` |

Where:
- `VAR{n}` references a previously captured capacity measurement
- `{soc_fraction}` = target SOC / 100 (e.g., 0.5 for 50% SOC)

**Capacity Variable Setup**: Add a Set Variable report to the preceding full charge or discharge step:
```
Report Type: Set Variable
Value: atEnd: VAR1=CAPACITY
```

### 7. 30 Second Pulse → Timed Charge/Discharge step

| Field | Value |
|-------|-------|
| Type | `Charge` or `Dischrge` |
| Mode | `Current` |
| Value | `{current_rate}` |
| End Type | `Step Time` |
| Op | `=` |
| Value.2 | `00:00:30` |
| Limit | `Voltage` |
| Value.1 | `{voltage_limit}` |

### 8. Storage Preparation → SOC-based Charge step
Same as SOC Adjustment Charge, targeting the storage SOC level.

---

## Global Safety Limits (CRITICAL)

**Every step** must include these safety end conditions as continuation rows (appended after the step's primary end condition):

| End Type | Op | Value | Goto | Safety Flag |
|----------|-----|-------|------|-------------|
| `Voltage` | `>=` | `4.3` | `020` | ChanSafetyEnd |
| `Voltage` | `<=` | `2.4` | `020` | ChanSafetyEnd |
| `Thermocouple` | `>=` | `1/45.0` | `020` | ChanSafetyEnd |

- **Goto `020`**: This is the safety end step (typically a final `End` step). Adjust the step number to match the actual End step in your procedure.
- **ChanSafetyEnd**: In XML output, these entries include `<ChanSafetyEnd>True</ChanSafetyEnd>`
- The voltage limits (4.3V max, 2.4V min) and temperature limit (45°C) are safety thresholds — they are slightly beyond the operational limits (4.25V, 2.0V) to allow the procedure to run normally while catching dangerous conditions.

---

## Loop Handling

**All Repeat instructions must be fully unrolled** into sequential Maccor steps. Maccor does support Do/Loop constructs in its native format, but for clarity and safety, expand all loops:
- For parameterized repeats (`Itest = [C/3, 1C, 2C]`), create duplicate step blocks with substituted values
- For count repeats, duplicate the step blocks N times
- For SOC-level repeats, duplicate with appropriate SOC targets

---

## End Step

Every Maccor procedure must end with an `End` step:

| Field | Value |
|-------|-------|
| Step | (last step number) |
| Type | `End` |
| Mode | (empty) |
| Value | (empty) |

---

## XML Formatting Rules (for .000 file output)

### Prologs
```xml
<?xml version="1.0" encoding="UTF-8"?>
<?maccor-application progid="Maccor Procedure File"?>
```

### StepType Padding (8 characters, space-padded)
| Type | Padded Value |
|------|-------------|
| Rest | `"  Rest  "` |
| Charge | `" Charge "` |
| Discharge | `"Dischrge"` |
| End | `"  End   "` |

### StepMode Padding
| Mode | Padded Value |
|------|-------------|
| Current | `"Current "` |
| (empty) | `"        "` (8 spaces) |

### EndType Mapping
| End Type | XML Value |
|----------|-----------|
| Step Time | `"StepTime"` |
| Voltage | `"Voltage "` |
| Current | `"Current "` |
| Thermocouple | `"Themocpl"` |
| Function | `"User Def"` |

### ReportType Mapping
| Report Type | XML Value |
|-------------|-----------|
| Step Time | `"StepTime"` |
| Voltage | `"Voltage "` |
| Current | `"Current "` |
| Set Variable | `" SetVar "` |

### Operator Formatting
Operators must be padded with spaces: `" >= "`, `" <= "`, `" = "`, `" : "`

### Step Numbers
Always 3-digit zero-padded: `001`, `002`, `020`

### XML Entity Encoding
- `>=` → `&gt;=`
- `<=` → `&lt;=`
- `&` → `&amp;`

### TestStep Structure
```xml
<TestStep>
  <StepType>{padded type}</StepType>
  <StepMode>{padded mode}</StepMode>
  <StepValue>{value or self-closing}</StepValue>
  <Limits>
    <Voltage>{voltage if applicable}</Voltage>
  </Limits>
  <Ends>
    <EndEntry>
      <EndType>{padded end type}</EndType>
      <SpecialType> </SpecialType>
      <Oper>{padded operator}</Oper>
      <Step>{3-digit step}</Step>
      <Value>{value}</Value>
    </EndEntry>
    <!-- Safety entries with <ChanSafetyEnd>True</ChanSafetyEnd> -->
  </Ends>
  <Reports>
    <ReportEntry>
      <ReportType>{padded report type}</ReportType>
      <SpecialType> </SpecialType>
      <Value>{value}</Value>
    </ReportEntry>
  </Reports>
  <Range>{char}</Range>
  <Option1>N</Option1>
  <Option2>N</Option2>
  <Option3>N</Option3>
  <Option4/>
  <StepNote>{note or self-closing}</StepNote>
</TestStep>
```

---

## Variable/Parameter Value Substitution

Before generating Maccor output, substitute all symbolic parameter names with their numeric values. Remove the unit suffix for voltage values (Maccor implies volts). Keep C-rate notation.

| Parameter | Substituted Value |
|-----------|------------------|
| IRPT1 | `1C` |
| IRPT2 | `0.33C` |
| IRPT3 | `5C` |
| Icut-off | `C/20` or `0.05C` |
| Istd, charge | `1C` |
| Istd, discharge | `1C` |
| Umin, std | `2.0` (volts implied) |
| Umax, std | `4.25` (volts implied) |
| Umin, 30s | `2.0` |
| Umax, 30s | `4.25` |

---

## Complete Tabular Example

### Input (Standardized Procedure)
```
1. **Rest Period**: Allow the battery to rest with an open circuit at a constant test temperature. The rest period is terminated when the measured cell temperature is within the defined test temperature ±1 °C.
2. **Constant Current Discharge**: Discharge the battery using constant current rate IRPT1 until the voltage drops to Umin, std. This step should take less than 1 hour.
3. **Rest Period**: Pause and allow the battery to rest for 30 minutes.
4. **Constant Current Constant Voltage Charge**: Charge the battery using constant current constant voltage step with a constant current rate IRPT1 until the voltage rises to the voltage Umax, std. After that, maintain this voltage until the current reaches the current Icut-off.
5. **Rest Period**: Pause and allow the battery to rest for 1 hour.
```

### Output (Maccor Table)
```
Step | Type     | Mode    | Value | Limit   | Value.1 | End Type      | Op  | Value.2  | Goto | Report Type | Value.3  | Report Type 2 | Value.4 | Options | Step Note
1    | Rest     |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  | Voltage     | 0.05     |               |         | ANNN    | Rest until temp stable
     |          |         |       |         |         | Voltage       | >=  | 4.3      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Voltage       | <=  | 2.4      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  |             |          |               |         |         |
2    | Dischrge | Current | 1C    |         |         | Voltage       | <=  | 2.0      | 003  | Step Time   | 00:00:30 | Voltage       | 0.005   | ANNN    | CC Discharge IRPT1
     |          |         |       |         |         | Voltage       | >=  | 4.3      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Voltage       | <=  | 2.4      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  |             |          |               |         |         |
3    | Rest     |         |       |         |         | Step Time     | =   | 00:30:00 | 004  | Step Time   | 00:01:00 | Voltage       | 0.005   | ANNN    | Rest 30 minutes
     |          |         |       |         |         | Voltage       | >=  | 4.3      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Voltage       | <=  | 2.4      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  |             |          |               |         |         |
4    | Charge   | Current | 1C    | Voltage | 4.25    | Current       | <=  | 0.05C    | 005  | Step Time   | 00:00:30 | Voltage       | 0.005   | ANNN    | CCCV Charge IRPT1
     |          |         |       |         |         | Voltage       | >=  | 4.3      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Voltage       | <=  | 2.4      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  |             |          |               |         |         |
5    | Rest     |         |       |         |         | Step Time     | =   | 01:00:00 | 006  | Step Time   | 00:01:00 | Voltage       | 0.005   | ANNN    | Rest 1 hour
     |          |         |       |         |         | Voltage       | >=  | 4.3      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Voltage       | <=  | 2.4      | 020  |             |          |               |         |         |
     |          |         |       |         |         | Thermocouple  | >=  | 1/45.0   | 020  |             |          |               |         |         |
...
20   | End      |         |       |         |         |               |     |          |      |             |          |               |         |         |
```

### Key Observations
- **Goto** on normal end conditions points to the next step (`003`, `004`, etc.)
- **Goto** on safety limits always points to the End step (`020`)
- **CCCV** is a single Maccor step: `Limit=Voltage` sets the CV clamp, `End Type=Current` terminates when current drops
- **Rest** steps with temperature termination use `Thermocouple` as primary end condition
- Every step has 3 safety continuation rows appended

---

## Validation Checklist
After generating a Maccor procedure, verify:
1. All steps have the 3 global safety end conditions
2. StepType values use correct Maccor spelling (`Dischrge`, not `Discharge`)
3. All Goto values are valid 3-digit step numbers
4. CCCV steps have both Limit (Voltage) and End (Current) configured
5. Duration values are in `HH:MM:SS` format
6. The procedure ends with an `End` step
7. Operators are correctly oriented: `>=` for charge voltage limits, `<=` for discharge voltage limits
8. Current end conditions use `<=` (current decreasing to cutoff)
