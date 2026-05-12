# User DLLs

Comprehensive guide to integrating custom Dynamic Link Libraries (DLLs) with the [[Maccor Automated Test System]] for advanced test step customization.

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 521-523 (Section 11.3.2)]

---

## Overview

User DLLs allow integration of custom logic into [[Maccor Test Procedures]]. Custom DLLs can be written in multiple programming languages including [[Delphi/Pascal]] and [[C Programming Language]].

**Key Capability:** DLL functions are called at specific points during test execution, enabling:
- Custom calculations
- External device communication
- Dynamic setpoint generation
- Advanced data processing
- Real-time test control decisions

---

## DLL Function Call Points

The [[Maccor Automated Test System]] calls DLL functions at specific test lifecycle events:

| Function | When Called | Call Frequency | Purpose |
|----------|-------------|----------------|---------|
| `OnLoad` | DLL loaded for test | Once per test | Initialize DLL resources |
| `OnStepStart` | Step begins | Once per step | Configure step-specific logic |
| `OnStepEnd` | Step ends | Once per step | Cleanup step-specific resources |
| `OnStepResume` | DLL step resumed | Once per resume | Restore state after pause |
| `OnUnLoad` | Test ends, DLL unloaded | Once per test | Release DLL resources |
| `GetSetpoint` | During DLL step execution | **Up to 10 times/second** | Return current setpoints |

---

## DLL Template in Delphi/Pascal

### OnStepResume Function

Called once when a DLL step is resumed after suspension.

```pascal
//This function is called once when a DLL step is resumed
var
  SpecData: ^TSpecData;
  TestData: ^TTestData;
  StatusData: ^TStatusData;

begin
  SpecData:=PSpecData;
  TestData:=PTestData;
  StatusData:=PStatusData;

  //Insert code here

  Result:=0;
end;
```

**Parameters (via Pointer Dereference):**
| Parameter | Type | Direction | Description |
|-----------|------|-----------|-------------|
| `SpecData` | `^TSpecData` | Input | Test specification data |
| `TestData` | `^TTestData` | Input | Test identification data |
| `StatusData` | `^TStatusData` | Input | Current test status |

**Return Value:**
- `Result:=0` indicates successful execution

---

### OnUnLoad Function

Called once when the test ends and the DLL is unloaded.

```pascal
function OnUnLoad(Chan, Flags: dword): integer; stdcall; export;
//This function is called once when the test is ended and the DLL is unloaded.
begin

//Insert code here

end;
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `Chan` | `dword` | Channel number |
| `Flags` | `dword` | Control flags |

**Return Type:** `integer`

**Calling Convention:** `stdcall`

**Linkage:** `export`

---

### GetSetpoint Function

Called up to 10 times per second during DLL step execution. Return values are used as setpoints.

```pascal
function GetSetpoint(Chan, Flags: dword; PSpecData, PStatusData, POutData:
Pointer): integer; stdcall; export;
//This function is called up to 10 times per second. The return values are
used as setpoints.
//A flag can be used to terminate the step.
var
  SpecData: ^TSpecData;
  StatusData: ^TStatusData;
  OutData: ^TOutData;

begin
  SpecData:=PSpecData;
  StatusData:=PStatusData;
  OutData:=POutData;

//Negative values indicates ignore
  OutData.Current:=-1;
  OutData.Voltage:=-1;
  OutData.Power:=-1;
  OutData.Resistance:=-1;

  //Insert code here



```

**Parameters:**
| Parameter | Type | Direction | Description |
|-----------|------|-----------|-------------|
| `Chan` | `dword` | Input | Channel number |
| `Flags` | `dword` | Input | Control flags |
| `PSpecData` | `Pointer` | Input | Pointer to specification data |
| `PStatusData` | `Pointer` | Input | Pointer to status data |
| `POutData` | `Pointer` | Output | Pointer to output data structure |

**Output Data (TOutData) Fields:**

| Field | Type | Default | Meaning |
|-------|------|---------|---------|
| `Current` | float | -1 | Target current setpoint (negative = ignore) |
| `Voltage` | float | -1 | Target voltage setpoint (negative = ignore) |
| `Power` | float | -1 | Target power setpoint (negative = ignore) |
| `Resistance` | float | -1 | Target resistance setpoint (negative = ignore) |

**CRITICAL:** Negative values (`-1`) indicate that the system should ignore that particular setpoint. This allows the DLL to control only specific parameters while leaving others unchanged.

**Step Termination:** A flag can be used to terminate the step (see [[DLL Control Flags]]).

---

## DLL Execution Flow

```
[Test Start]
    |
    v
[OnLoad] --initializes--> [DLL Resources]
    |
    v
[Step Begins]
    |
    +--[OnStepStart] --configures--> [Step Logic]
    |
    +--[GetSetpoint Loop] --called_at--> [10 Hz]
    |      |
    |      +--[Returns] --setpoints--> [Current, Voltage, Power, Resistance]
    |      |
    |      +--[If Suspended] --> [OnStepResume] --on_resume-->
    |
    +--[OnStepEnd] --cleanup--> [Step Resources]
    |
    v
[Test End]
    |
    v
[OnUnLoad] --releases--> [DLL Resources]
```

---

## Call Frequency Summary

| Function | Max Call Rate | Notes |
|----------|---------------|-------|
| `OnLoad` | Once per test | Initialization |
| `OnStepStart` | Once per step | Step setup |
| `GetSetpoint` | **10 times/second** | Real-time control |
| `OnStepEnd` | Once per step | Step cleanup |
| `OnStepResume` | Once per resume | State restoration |
| `OnUnLoad` | Once per test | Cleanup |

---

## Setpoint Control Logic

### Negative Value Convention

When populating `TOutData`:
- **Negative value (-1):** System ignores this setpoint parameter
- **Zero or positive value:** System applies this value as the setpoint

**Example:** To control only current, leaving voltage, power, and resistance unchanged:

```pascal
OutData.Current := 2.5;      // Set 2.5A current
OutData.Voltage := -1;       // Ignore (don't change voltage)
OutData.Power := -1;         // Ignore (don't change power)
OutData.Resistance := -1;    // Ignore (don't change resistance)
```

---

## Data Structure Access Pattern

The DLL functions receive pointers to data structures. The standard pattern for accessing them:

```pascal
var
  SpecData: ^TSpecData;
  TestData: ^TTestData;
  StatusData: ^TStatusData;

begin
  // Cast pointers to typed pointers
  SpecData:=PSpecData;
  TestData:=PTestData;
  StatusData:=PStatusData;
  
  // Now access fields via dereferencing
  // SpecData.Vmax, StatusData.Voltage, etc.
```

---

## Related Pages

- [[DLL Data Structures]]
- [[DLL Template C]]
- [[TSpecData Structure]]
- [[TTestData Structure]]
- [[TStatusData Structure]]
- [[TOutData Structure]]
- [[DLL Return Codes]]
- [[Test Procedures]]
- [[Maccor Advanced Features Overview]]
- [[Build Test]]
- [[Test Channels]]
