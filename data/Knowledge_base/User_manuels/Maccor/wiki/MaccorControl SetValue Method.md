# MaccorControl SetValue Method

Detailed reference for the `SetValue` method of the [[MaccorActiveX]] interface used in [[LabView Integration]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 532-533 (Section 11.5.6)]

---

## Overview

The `SetValue` method configures and controls a specified [[Test Channel]] on the [[Maccor Automated Test System]], setting the operating mode, range, and setpoint value.

---

## Method Signature

**Node Name:** `MaccorControl SetValue`

---

## Inputs

### Channel

| Property | Value |
|----------|-------|
| Name | Channel |
| Format | U32 (unsigned 32-bit integer) |
| Description | The test channel number to be set |

---

### ON

| Property | Value |
|----------|-------|
| Name | ON |
| Format | Boolean |
| Description | Channel power state control |

**Values:**

| Value | Action |
|-------|--------|
| `True` | Turn the test channel **ON** |
| `False` | **Disconnect** the test channel |

---

### Mode

| Property | Value |
|----------|-------|
| Name | Mode |
| Format | U8 (unsigned 8-bit integer) |
| Description | Operating mode for the channel |

**Mode Values:**

| Value | Mode | Description | Notes |
|-------|------|-------------|-------|
| `0` | Constant unregulated current | Unregulated current mode | **DO NOT USE** |
| `1` | Constant current | CC mode | Setpoint in Amps |
| `2` | Constant voltage | CV mode | Setpoint in Volts |
| `3` | Constant power | CP mode | Setpoint in Watts |
| `4` | Constant resistance | CR mode | Setpoint in Ohms |
| `5` | ECC | External Charge Controller | External signal control |
| `6` | ELC | External Load Controller | External signal control |

> **WARNING:** Mode `0` (Constant unregulated current) should **NOT** be used.

---

### Range

| Property | Value |
|----------|-------|
| Name | Range |
| Format | U8 (unsigned 8-bit integer) |
| Description | Current/power range selection |

**Range Values:**

| Value | Range | Description |
|-------|-------|-------------|
| `1` | Range 1 | Lowest range |
| `2` | Range 2 | Second range |
| `3` | Range 3 | Third range |
| `4` | Range 4 | Highest range |

**Note:** Auto-range (`0`) is NOT available for SetValue - you must specify a specific range (1-4).

---

### Value

| Property | Value |
|----------|-------|
| Name | Value |
| Format | Single (4-byte single precision float) |
| Description | The setpoint value in the desired mode |

**Units by Mode:**

| Mode | Setpoint Unit |
|------|---------------|
| 1 (Constant Current) | Amps (A) |
| 2 (Constant Voltage) | Volts (V) |
| 3 (Constant Power) | Watts (W) |
| 4 (Constant Resistance) | Ohms (Ω) |

---

## Outputs

### Error

| Property | Value |
|----------|-------|
| Name | Error |
| Format | U32 (unsigned 32-bit integer) |

**Return Values (Complete Error Code List):**

| Value | Error Name | Description |
|-------|------------|-------------|
| `0` | Successful | Operation completed successfully |
| `1` | Cannot create form | UI form creation failed |
| `2` | Cannot close form | UI form close failed |
| `3` | Form not created | Form does not exist |
| `4` | Could not create shared memory | Shared memory allocation failed |
| `5` | Could not close shared memory | Shared memory deallocation failed |
| `6` | Illegal channel | Channel number is invalid |
| `7` | Channel not available | Channel is in use or unavailable |
| `8` | Must be OFF before shifting between charge and discharge | State transition error |
| `9` | Illegal range | Range value is invalid (not 1-4) |
| `10` | Illegal mode | Mode value is invalid |
| `11` | Must be off before mode change | Cannot change mode while ON |
| `12` | Value out of range | Setpoint exceeds channel capability |
| `13` | Negative value | Negative setpoint not allowed |

---

## Usage in LabView

### Wiring Diagram

```
[Channel Input (U32)] ----+
                          |
[Charge Input (TF)] ------+
                          |
[ON Input (TF)] ----------+---> [MaccorControl SetValue Invoke Node]
                          |                    |
[Mode Input (U8)] --------+                    +--> Error [U32]
                          |
[Range Input (U8)] -------+
                          |
[Value Input (Single)] ---+
```

### Front Panel Controls

Create the following controls:
- Channel: U32 numeric control
- Charge: Boolean switch
- ON: Boolean switch (ON/OFF toggle)
- Mode: U8 numeric control or enum dropdown
- Range: U8 numeric control (1-4)
- Value: Single (float) numeric control
- Set Error: U32 numeric indicator

---

## Update Rate

**IMPORTANT:** The update speed for setpoints is approximately **once per second**.

---

## Operational Constraints

### Mode Change Requirement

**CRITICAL:** The channel must be **OFF** before changing the operating mode.

```
[Channel ON] --cannot--> [Change Mode]
[Turn Channel OFF] --then--> [Change Mode] --then--> [Turn Channel ON]
```

### Charge/Discharge Transition Requirement

**CRITICAL:** The channel must be **OFF** before switching between charge and discharge.

```
[Charging] --cannot_direct--> [Discharging]
[Turn OFF] --then--> [Switch Direction] --then--> [Turn ON]
```

---

## Error Handling Decision Tree

```
If Error = 0:
    Success - Continue operation
    
If Error = 6 (Illegal channel):
    Check channel number is valid for your system
    
If Error = 7 (Channel not available):
    Wait for channel to become available
    Or check if another process is using it
    
If Error = 8 (Charge/Discharge transition):
    1. Set ON = False
    2. Wait for channel to stop
    3. Retry SetValue with new direction
    
If Error = 9 (Illegal range):
    Verify range is 1, 2, 3, or 4
    
If Error = 10 (Illegal mode):
    Verify mode is 1-6 (avoid mode 0)
    
If Error = 11 (Mode change while ON):
    1. Set ON = False
    2. Wait for channel to stop
    3. Retry SetValue with new mode
    
If Error = 12 (Value out of range):
    Reduce setpoint to within channel capability
    
If Error = 13 (Negative value):
    Use absolute value (positive number)
```

---

## Example Setpoint Configurations

### Constant Current Discharge at 1A

| Parameter | Value |
|-----------|-------|
| Channel | (target channel #) |
| ON | True |
| Mode | 1 (Constant Current) |
| Range | 4 |
| Value | 1.0 |

### Constant Voltage Charge at 4.2V

| Parameter | Value |
|-----------|-------|
| Channel | (target channel #) |
| ON | True |
| Mode | 2 (Constant Voltage) |
| Range | 4 |
| Value | 4.2 |

### Turn Channel Off

| Parameter | Value |
|-----------|-------|
| Channel | (target channel #) |
| ON | False |
| Mode | (any valid) |
| Range | (any valid) |
| Value | 0.0 |

---

## Data Relationships

```
[SetValue Method] --configures--> [Test Channel]
[Channel Input] --specifies--> [Target Test Channel]
[ON Input] --controls--> [Channel Power State]
[Mode Input] --sets--> [Operating Mode (CC/CV/CP/CR)]
[Range Input] --sets--> [Current/Power Range]
[Value Input] --sets--> [Setpoint Magnitude]
[Error Output] --indicates--> [Operation Success/Failure]
```

---

## Safety Considerations

> **WARNING:** When using SetValue through LabView:
> - No automatic safety limits from test procedures apply
> - User must implement all safety checks in LabView code
> - Monitor voltage and current continuously
> - Implement appropriate end conditions

---

## Related Pages

- [[LabView Integration]]
- [[MaccorControl Open Method]]
- [[MaccorControl Close Method]]
- [[MaccorControl GetValue Method]]
- [[Test Channel Modes]]
- [[Channel Range Selection]]
- [[MaccorActiveX DLL]]
- [[External Controllers]]
