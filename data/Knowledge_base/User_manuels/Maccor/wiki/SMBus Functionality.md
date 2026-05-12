# SMBus Functionality

Complete reference for [[Smart Battery]] SMBus functions, including register codes, access types, data units, logging behavior, and step termination control parameters for the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 491-493 (Section 11.2.6)]

---

## Overview

The SMBus Functionality table defines which [[SMB Register Map|SMB functions]] need to be read and logged during battery testing. It also specifies which values can be used as **step termination control parameters** in [[Build Test]] procedures.

**Key Relationships:**
- [SMBus Function] --has--> [Register Code] --returns--> [Data Units]
- [Log Flag] --determines--> [Data Collection Behavior]
- [Control Flag] --enables--> [Step Termination Conditions]

---

## Error Codes (Preceding the Function Table)

The following error codes are documented on page 491:

| Error Name | Binary Code | Decimal |
|------------|-------------|---------|
| **BAD SIZE** | 0110 | 6 |
| **UNKNOWN ERROR** | 0111 | 7 |

These extend the [[SMB Status Word]] error code table.

---

## Column Definitions

### Column Heading Descriptions

| Column | Description |
|--------|-------------|
| **Function** | The name of the function as per SMB specification |
| **Code** | The sub-address of the function in the battery controller (hex and decimal) |
| **Access** | Indicates if function is Read-only or Read/Write. Write capability is for reference only—tester does not require write commands |
| **Units** | The units for the returned value or the type of data returned |
| **Log** | Indicates which values should be logged at each data collection (D) and which can be read once and placed in a header of a data file (H) |
| **Control** | Indicates which values can be used as step termination control parameters |

### Log and Control Designations

| Designation | Meaning |
|-------------|---------|
| **D** | Data collected and placed in the data file (logged at each data collection point) |
| **H** | Header information read from the pack and placed in the header of the data file (read once) |
| **Y** | These functions can be used as End Conditions in [[Build Test]] |
| **O†** | Optional pack status bit map (see [[SMB Status Word]]) |
| **D†** | Data logged with special notes—see "If writing commands not supported" note |
| **Y†** | Can be used as End Condition with special handling (bit field comparison) |

---

## Complete SMBus Function Register Table

### Read/Write Registers

| Function | Code (Hex) | Code (Dec) | Access | Units | Log | Control |
|----------|------------|------------|--------|-------|-----|---------|
| [[ManufacturerAccess]] | 0x00 | 0 | Read/Write | NA | H | — |
| [[RemainingCapacityAlarm]] | 0x01 | 1 | Read/Write | mAh, 10mWh | D† | — |
| [[RemainingTimeAlarm]] | 0x02 | 2 | Read/Write | minutes | D† | — |
| [[BatteryMode]] | 0x03 | 3 | Read/Write | Bit field | D† | — |
| [[AtRate]] | 0x04 | 4 | Read/Write | mA, 10mW | D† | — |

**⚠️ IMPORTANT NOTE:** If writing of commands is not supported, then [[RemainingCapacityAlarm]], [[RemainingTimeAlarm]], [[BatteryMode]], and [[AtRate]] are fixed and can be placed in the header rather than in the data.

### Read-Only Data Registers

| Function | Code (Hex) | Code (Dec) | Access | Units | Log | Control |
|----------|------------|------------|--------|-------|-----|---------|
| [[AtRateTimeToFull]] | 0x05 | 5 | Read | minutes | D | — |
| [[AtRateTimeToEmpty]] | 0x06 | 6 | Read | minutes | D | — |
| [[AtRateOK]] | 0x07 | 7 | Read | Boolean | D | — |
| [[Temperature]] | 0x08 | 8 | Read | 0.1°K | D | Y |
| [[Voltage]] | 0x09 | 9 | Read | mV | D | Y |
| [[Current]] | 0x0a | 10 | Read | mA | D | Y |
| [[AverageCurrent]] | 0x0b | 11 | Read | mA | D | Y |
| [[MaxError]] | 0x0c | 12 | Read | percent | D | — |
| [[RelativeStateOfCharge]] | 0x0d | 13 | Read | percent | D | Y |
| [[AbsoluteStateOfCharge]] | 0x0e | 14 | Read | percent | D | Y |
| [[RemainingCapacity]] | 0x0f | 15 | Read | mA, 10mW | D | Y |
| [[FullChargeCapacity]] | 0x10 | 16 | Read | mA, 10mW | D | Y |
| [[RunTimeToEmpty]] | 0x11 | 17 | Read | minutes | D | — |
| [[AverageTimeToEmpty]] | 0x12 | 18 | Read | minutes | D | — |
| [[AverageTimeToFull]] | 0x13 | 19 | Read | minutes | D | — |
| [[ChargingCurrent]] | 0x14 | 20 | Read | mA | D | Y |
| [[ChargingVoltage]] | 0x15 | 21 | Read | mV | D | Y |
| [[BatteryStatus]] | 0x16 | 22 | Read | bit field | D | Y† |
| [[CycleCount]] | 0x17 | 23 | Read | Cycles | D | Y |
| [[DesignCapacity]] | 0x18 | 24 | Read | mA, 10mW | H | — |
| [[DesignVoltage]] | 0x19 | 25 | Read | mV | H | — |
| [[SpecificationInfo]] | 0x1a | 26 | Read | NA | H | — |
| [[ManufactureDate]] | 0x1b | 27 | Read | NA | H | — |
| [[SerialNumber]] | 0x1c | 28 | Read | Integer | H | — |

### String/Identification Registers

| Function | Code (Hex) | Code (Dec) | Access | Units | Log | Control |
|----------|------------|------------|--------|-------|-----|---------|
| [[ManufacturerName]] | 0x20 | 29 | Read | string | H | — |
| [[DeviceName]] | 0x21 | 30 | Read | string | H | — |
| [[DeviceChemistry]] | 0x22 | 31 | Read | string | H | — |
| [[ManufacturerData]] | 0x23 | 32 | Read | string (hex) | H | — |

### Pack Status and Cell Voltage Registers

| Function | Code (Hex) | Code (Dec) | Access | Units | Log | Control |
|----------|------------|------------|--------|-------|-----|---------|
| [[PackStatus]] | 0x2f | LSB(47) | Read | bit field | D | O† |
| [[VCELL4]] | 0x3c | 60 | Read | mV | D | Y |
| [[VCELL3]] | 0x3d | 61 | Read | mV | D | Y |
| [[VCELL2]] | 0x3e | 62 | Read | mV | D | Y |
| [[VCELL1]] | 0x3f | 63 | Read | mV | D | Y |

---

## Control Parameter Usage

### Standard Comparison-Based Termination

Most values marked with **Y** in the Control column can be used to control step termination in the same manner as regular channel parameters. The step can be terminated by using a specified comparison (`<`, `=`, `>`) of the returned value to a specified constant.

**Example Applications:**
- Terminate charge when [[Voltage]] > 4200 mV
- Terminate discharge when [[RelativeStateOfCharge]] < 20%
- Terminate step when [[Temperature]] > 318 K (45°C)

**Relationship:**
[SMB Function Value] --compared_with--> [Specified Constant] --triggers--> [Step Termination]

### BatteryStatus Bit Field Termination (Special Handling)

**⚠️ CRITICAL:** [[BatteryStatus]] returns a **bit field**. Normal arithmetic comparisons are **not meaningful**.

**General Case Implementation:**

1. Specify a **bit mask constant** that is logically ANDed with the returned value
2. The step terminates if the logical result matches a selected true or false state

**Example: Fully Discharged (FD) Flag Detection**

| Parameter | Value | Description |
|-----------|-------|-------------|
| **Target Flag** | Fully Discharged (FD) | Bit 4 of BatteryStatus |
| **Bit Mask** | 0x010 | Binary: 0000000000010000 |
| **AND Operation** | BatteryStatus AND 0x010 | Isolates bit 4 |
| **Result if FD set** | Non-zero (true) | Flag is active |
| **Result if FD clear** | Zero (false) | Flag is not active |

**Implementation:**
1. AND the bit mask `0x010` with the returned BatteryStatus value
2. If FD flag is set → result is non-zero (true)
3. If FD flag is clear → result is zero (false)
4. Set step termination condition to true or false based on desired state of FD flag

**Relationship:**
[BatteryStatus Return Value] --AND_with--> [Bit Mask 0x010] --produces--> [Isolated Bit Value] --compared_to--> [True/False Termination Condition]

### PackStatus Optional Implementation

If [[BatteryStatus]] bit field termination is implemented, the optional (O) [[PackStatus]] function should also be included in the control parameters using the same bit field scheme.

**Minimum Acceptable Implementation:**

The minimum implementation would include step termination conditions for specific flags in the [[BatteryStatus]] return value:

| Flag | Description | Can Terminate |
|------|-------------|---------------|
| **FD** | Fully Discharged | Yes |
| **FC** | Fully Charged | Yes |

In this minimum case, [[PackStatus]] would not be implemented as a control parameter because its bit meanings are not standardized.

---

## Manufacturer Data Warning

**⚠️ NOTE:** The format of Manufacturer Data is **not defined** and **varies from chip to chip**. It would be best to display the result as a **hexadecimal string**.

---

## Data Logging Behavior

### "D" Logged Values

Values marked with **D** are collected at each data point during the test and written to the data file.

**Typical logging frequency:** Every data record (per channel data logging settings)

### "H" Header Values

Values marked with **H** are read once (typically at test start or on battery connection) and stored in the data file header.

**Relationship:**
[Test Start] --triggers--> [Header Read] --stores--> [H-marked values in file header]
[Data Collection Point] --triggers--> [D-marked values written to data records]

---

## Quick Reference: Registers Available for End Conditions

| Register | Code | Units | Typical Use |
|----------|------|-------|-------------|
| Temperature | 0x08 | 0.1°K | Over-temperature protection |
| Voltage | 0x09 | mV | Voltage limits |
| Current | 0x0a | mA | Current monitoring |
| AverageCurrent | 0x0b | mA | Smoothed current monitoring |
| RelativeStateOfCharge | 0x0d | % | SOC-based termination |
| AbsoluteStateOfCharge | 0x0e | % | SOC-based termination |
| RemainingCapacity | 0x0f | mA/10mW | Capacity-based termination |
| FullChargeCapacity | 0x10 | mA/10mW | Full charge detection |
| ChargingCurrent | 0x14 | mA | CC phase monitoring |
| ChargingVoltage | 0x15 | mV | CV phase monitoring |
| BatteryStatus | 0x16 | bit field | Flag-based termination (special) |
| CycleCount | 0x17 | Cycles | Cycle-based termination |
| VCELL4 | 0x3c | mV | Individual cell voltage |
| VCELL3 | 0x3d | mV | Individual cell voltage |
| VCELL2 | 0x3e | mV | Individual cell voltage |
| VCELL1 | 0x3f | mV | Individual cell voltage |

---

## Related Pages

- [[SMB Register Map]]
- [[Smart Battery Support]]
- [[Smart Battery Configuration]]
- [[SMB End Conditions]]
- [[BatteryStatus]]
- [[BatteryMode]]
- [[Build Test]]
- [[Step Termination]]
- [[Maccor Advanced Features Overview]]
- [[Standard Duracell Intel Data]]
