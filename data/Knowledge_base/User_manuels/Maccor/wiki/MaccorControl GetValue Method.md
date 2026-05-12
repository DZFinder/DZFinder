# MaccorControl GetValue Method

Detailed reference for the `GetValue` method of the [[MaccorActiveX]] interface used in [[LabView Integration]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 531-532 (Section 11.5.5)]

---

## Overview

The `GetValue` method reads the current status and measurements from a specified [[Test Channel]] on the [[Maccor Automated Test System]].

---

## Method Signature

**Node Name:** `MaccorControl GetValue`

---

## Inputs

### Channel

| Property | Value |
|----------|-------|
| Name | Channel |
| Format | U32 (unsigned 32-bit integer) |
| Description | The test channel number to be read |

---

## Outputs

### Mode (Firmware Mode)

| Property | Value |
|----------|-------|
| Name | Mode |
| Format | U8 (unsigned 8-bit integer) |
| Description | The firmware mode of the test channel |

**Mode Values:**

| Value | Mode Name | Description |
|-------|-----------|-------------|
| `0` | Available | Channel is available for use |
| `1` | Charge | Channel is in charge mode |
| `2` | Discharge | Channel is in discharge mode |
| `4` | Rest | Channel is in rest mode |
| `29` | Problem | Channel has encountered a problem |
| `30` | Suspended | Channel test is suspended |
| `31` | Complete | Channel test is complete |

---

### State (Software State)

| Property | Value |
|----------|-------|
| Name | State |
| Format | U8 (unsigned 8-bit integer) |
| Description | The software state of the test channel |

**State Values:**

| Value | State Name | Description |
|-------|------------|-------------|
| `0` | Available | Channel available |
| `1` | Selected | Channel has been selected |
| `2` | Active | Channel is actively running |
| `3` | Suspended | Test suspended |
| `4` | Completed | Test completed |
| `5` | Problem | Problem state |
| `6` | Not/Avl | Not available |
| `7` | Reset | Channel reset |
| `8` | Start | Starting |
| `9` | PWR Fail | Power failure |
| `10` | No Cntllr | No controller |
| `11` | ShutDown | Shutdown |
| `12` | Starting | Channel starting up |
| `13` | Blocked | Channel blocked |
| `14` | Waiting | Channel waiting |
| `15` | FRA | Frequency Response Analysis mode |
| `16` | Rem Maint | Remote maintenance |
| `17` | Bad n COM | Bad communication |
| `18` | N/A | Not applicable |

---

### Range

| Property | Value |
|----------|-------|
| Name | Range |
| Format | U8 (unsigned 8-bit integer) |
| Description | The current range of the test channel |

**Range Values:**

| Value | Range | Description |
|-------|-------|-------------|
| `0` | Auto-range | Channel is auto-ranging |
| `1` | Range 1 | Range 1 active |
| `2` | Range 2 | Range 2 active |
| `3` | Range 3 | Range 3 active |
| `4` | Range 4 | Range 4 active |

---

### Voltage

| Property | Value |
|----------|-------|
| Name | Voltage |
| Format | Single (4-byte single precision float) |
| Description | The voltage reading of the test channel |
| Units | **Volts (V)** |

---

### Current

| Property | Value |
|----------|-------|
| Name | Current |
| Format | Single (4-byte single precision float) |
| Description | The current reading of the test channel |
| Units | **Amps (A)** |

---

### Error

| Property | Value |
|----------|-------|
| Name | Error |
| Format | U32 (unsigned 32-bit integer) |

**Return Values:**

| Value | Meaning |
|-------|---------|
| `0` | **Successful** - Data retrieved successfully |
| Non-zero | **Fail** - Read operation failed |

---

## Usage in LabView

### Wiring Diagram

```
[Channel Input (U32)] ---> [MaccorControl GetValue Invoke Node]
                                      |
                                      +--> Mode [U8]
                                      +--> State [U8]
                                      +--> Range [U8]
                                      +--> Voltage [Single]
                                      +--> Current [Single]
                                      +--> Error [U32]
```

### Front Panel Indicators

Create the following indicators:
- Mode: U8 numeric indicator
- State: U8 numeric indicator
- Range: U8 numeric indicator
- Voltage: Single (float) numeric indicator
- Current: Single (float) numeric indicator
- Get Error: U32 numeric indicator

---

## Update Rate

**IMPORTANT:** The update speed for readings is approximately **once per second**.

---

## Continuous Reading Implementation

For continuous monitoring, place GetValue inside a loop structure:

```
[While Loop]
     |
     +---> [GetValue Node] --> [Update Indicators]
     |
     +---> [Wait (1000ms)]
     |
     +---> [Stop Condition]
```

---

## Mode/State Cross-Reference

| Firmware Mode | Typical Software State |
|---------------|------------------------|
| 0 (Available) | 0 (Available) |
| 1 (Charge) | 2 (Active) |
| 2 (Discharge) | 2 (Active) |
| 4 (Rest) | 2 (Active) |
| 29 (Problem) | 5 (Problem) |
| 30 (Suspended) | 3 (Suspended) |
| 31 (Complete) | 4 (Completed) |

---

## Data Relationships

```
[GetValue Method] --reads--> [Test Channel] --returns--> [Voltage, Current, Mode, State, Range]
[Channel Input] --specifies--> [Target Test Channel]
[Mode Output] --indicates--> [Firmware Operating Mode]
[State Output] --indicates--> [Software State Machine Position]
```

---

## Related Pages

- [[LabView Integration]]
- [[MaccorControl Open Method]]
- [[MaccorControl Close Method]]
- [[MaccorControl SetValue Method]]
- [[Test Channel States]]
- [[Test Channel Modes]]
- [[MaccorActiveX DLL]]
