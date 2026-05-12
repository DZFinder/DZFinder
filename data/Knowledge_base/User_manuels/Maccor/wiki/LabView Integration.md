# LabView Integration

Comprehensive guide to controlling the [[Maccor Automated Test System]] via [[National Instruments LabView]] using the [[ActiveX]] interface.

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 527-533 (Sections 11.5, 11.5.1-11.5.6)]

---

## Overview

The [[Maccor Automated Test System]] can be controlled in a **passive mode** from [[National Instruments LabView]] through an [[ActiveX]] interface.

### Capabilities

With [[LabView]] installed on the PC running the [[Maccor Test System]], a LabView program can:

| Operation | Description |
|-----------|-------------|
| **Read voltage** | Retrieve actual voltage reading from test channels |
| **Read current** | Retrieve actual current reading from test channels |
| **Read mode** | Get firmware mode status of test channels |
| **Read state** | Get software state of test channels |
| **Control current** | Set constant current setpoint |
| **Control voltage** | Set constant voltage setpoint |
| **Control power** | Set constant power setpoint |
| **Control resistance** | Set constant resistance setpoint |

### Passive Mode Operation

**CRITICAL:** When using [[LabView Integration]]:
- **No test procedure** runs on the Maccor test channel
- **No data file** is created automatically
- The [[LabView]] program **must record relevant data itself**
- Update speed for setpoints and readings is approximately **once per second**

---

## Important Notes and Warnings

> **NOTE:** Maccor does NOT supply [[National Instruments LabView]]. The customer must:
> - Purchase LabView separately
> - Properly install LabView
> - Maintain LabView installation

> **NOTE:** Documentation is based on **LabView version 6i**. Microsoft's [[ActiveX]] is a generic standard, so Maccor assumes compatibility with future versions.

> **NOTE:** The user is expected to be fully capable of writing LabView programs. Maccor offers **no support for LabView** beyond the interface to the Maccor tester software.

---

## ActiveX Interface Details

### Interface DLL

| Property | Value |
|----------|-------|
| DLL Name | `MaccorActiveX.dll` |
| Location | `C:\Maccor\MaccorActiveX.dll` |
| Type Library | `MaccorActiveX Library Version 1.0` |
| Object | `MaccorControl (MaccorActiveX.MaccorControl)` |

**Auto-Installation:** This DLL is automatically installed and registered with Maccor software versions **2.8.435 and higher**.

---

## Prerequisites

Before interfacing the Maccor test program from LabView:

1. **Maccor Test System** must be set up and properly running
2. **LabView environment** must be installed on the tester PC
3. Maccor software version **2.8.435+** (for automatic DLL registration)

---

## LabView Setup Steps

Complete these steps to call the [[MaccorActiveX]] object from LabView:

### Step 1: Create Automation Refnum Control

1. On the front panel, select `Controls » ActiveX » Automation Refnum`
2. Place an Automation Refnum control on the front panel

### Step 2: Configure ActiveX Class

1. Right-click the control
2. Select `Select ActiveX Class » Browse`
3. The "Select Object From Type Library" dialog appears

### Step 3: Select MaccorActiveX Library

1. From the top pull-down menu, select: `MaccorActiveX Library Version 1.0`
2. In the Objects box, select: `MaccorControl (MaccorActiveX.MaccorControl)`
3. Click `OK`

### Step 4: Add Automation Open Function

1. On the block diagram, select `Functions » Communication » ActiveX » Automation Open`
2. Wire the Automation Refnum control to the Automation Open function

### Step 5: Add Open Invoke Node

1. Place `Functions » Communication » ActiveX » Invoke Node` on the block diagram
2. Wire the Automation Open function to the Invoke Node
3. Right-click the Invoke Node and select `Methods`
4. Select the `Open` method from the list
5. Add a U32 digital indicator named "Open Error" on the Front Panel
6. Wire it to the Open Error output on the Schematic

### Step 6: Add SetValue Invoke Node

1. Place another `Functions » Communication » ActiveX » Invoke Node`
2. Wire the Automation Open function to the "Open" Invoke Node
3. Right-click and select `Methods » SetValue`
4. Add U32 indicator "Set Error" and wire to SetValue Error
5. Add the following input controls and wire them:

| Input | Data Type | Description |
|-------|-----------|-------------|
| Channel | U32 | Test channel number |
| Charge | Boolean | True = charge mode |
| ON | Boolean | True = turn channel on |
| Mode | U8 | Control mode (1-6) |
| Range | U8 | Range selection (1-4) |
| Value | Single | Setpoint value |

### Step 7: Add GetValue Invoke Node

1. Place another Invoke Node
2. Wire from SetValue node
3. Right-click and select `Methods » GetValue`
4. Create outputs for:

| Output | Data Type | Description |
|--------|-----------|-------------|
| Mode | U8 | Firmware mode |
| State | U8 | Software state |
| Range | U8 | Current range |
| Voltage | Single | Voltage reading |
| Current | Single | Current reading |
| Error | U32 | Error code |

5. Create inputs:

| Input | Data Type | Description |
|-------|-----------|-------------|
| Channel | U32 | Channel to read |
| Error | U32 | Input error |

### Step 8: Add Close Invoke Node

1. Place another Invoke Node
2. Wire from GetValue method
3. Right-click and select `Methods » Close`
4. Add U32 indicator "Close Error" and wire to Close Error

### Step 9: Add Automation Close Function

1. Select `Functions » Communication » ActiveX » Automation Close`
2. Wire the "Close" method to the Invoke Node

### Step 10: Finalize

1. Check for syntax errors
2. Save the project

### Step 11: Continuous Operation (Important)

The VI project will terminate as soon as the Maccor program has been started. To keep it running:
- Place the `SetValue` and `GetValue` nodes inside a **loop**
- This allows continuous updating of values

---

## Example VI Project

### Download Location

Example VI project available at:
`http://www.maccorsw.com/examples/LabView_Maccor_Example.zip`

### Front Panel Elements (Screenshot Description)

The example front panel `MaccorExample01.vi` contains:

**Control Section (Left Side):**
| Element | Value Shown | Description |
|---------|-------------|-------------|
| MaccorActiveX.IMaccorControl | (icon) | ActiveX reference |
| Open Error | 0 | Open method error code |
| Close Error | 0 | Close method error code |
| Set Error | 0 | SetValue method error code |
| Get Error | 0 | GetValue method error code |
| Description | OK | Status description |
| Stop | STOP button | Stop execution |

**Set Output Section (Center):**
| Control | Type | Description |
|---------|------|-------------|
| Channel | Numeric (1) | Target channel |
| Charge | Toggle switch | Charge mode selector |
| Discharge | Toggle switch | Discharge mode selector |
| Mode | Dropdown (Voltage) | Control mode |
| Range | Numeric (4) | Range selection |
| Value | Numeric (0.00000) | Setpoint value |
| ON/OFF | Toggle switch | Channel enable |

**Readings Section (Right Side):**
| Indicator | Description |
|-----------|-------------|
| Channel | Channel being read |
| Mode | Firmware mode value |
| State | Software state value |
| Range | Current range |
| Voltage | Voltage reading (0.00000) |
| Current | Current reading (0.00000) |
| Power | Calculated power |
| Resistance | Calculated resistance |

### Block Diagram Structure (Screenshot Description)

The block diagram shows the following node arrangement:

```
[MaccorActiveX.IMaccorControl]
         |
         v
[IMaccorControl Open] --> [Open Error (U32)]
         |
         +----> [IMaccorControl SetValue]
         |              |
         |              +--> Channel [U32]
         |              +--> Charge [TF]
         |              +--> ON [TF]
         |              +--> Mode [U8]
         |              +--> Range [U8]
         |              +--> Value [SGL]
         |              +--> [Description (U16)]
         |              +--> [Set Error (U8)]
         |
         +----> [IMaccorControl GetValue]
         |              |
         |              +--> Channel [U32] (input)
         |              +--> Mode [U8] --> [Mode indicator]
         |              +--> State [U8] --> [State indicator]
         |              +--> Range [U8] --> [Range indicator]
         |              +--> Voltage [SGL] --> [Voltage indicator]
         |              +--> Current [SGL] --> [Current indicator]
         |              +--> Error [U32] --> [Get Error indicator]
         |              +--> [Power (DBL)]
         |              +--> [Resistance (DBL)]
         |
         +----> [IMaccorControl Close] --> [Close Error (U32)]
                        |
                        v
                   [Stop (TF)] --> [Loop control]
```

---

## API Reference

See detailed method documentation:
- [[MaccorControl Open Method]]
- [[MaccorControl Close Method]]
- [[MaccorControl GetValue Method]]
- [[MaccorControl SetValue Method]]

---

## Workflow Relationships

```
[LabView Program] --calls--> [MaccorActiveX.dll] --controls--> [Maccor Test Channel]
[MaccorActiveX.dll] --located_at--> [C:\Maccor\MaccorActiveX.dll]
[Open Method] --initializes--> [ActiveX Connection] --enables--> [SetValue/GetValue Methods]
[SetValue Method] --configures--> [Test Channel] --sets--> [Mode, Range, Value]
[GetValue Method] --reads--> [Test Channel] --returns--> [Voltage, Current, Mode, State]
[Close Method] --terminates--> [ActiveX Connection]
```

---

## Related Pages

- [[MaccorControl Open Method]]
- [[MaccorControl Close Method]]
- [[MaccorControl GetValue Method]]
- [[MaccorControl SetValue Method]]
- [[ActiveX]]
- [[National Instruments LabView]]
- [[Maccor Advanced Features Overview]]
- [[Test Channels]]
- [[MaccorActiveX DLL]]
