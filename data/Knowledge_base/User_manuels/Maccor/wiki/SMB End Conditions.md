# SMB End Conditions

Complete reference for using [[Smart Battery]] register values as test step end conditions in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 489-490 (Section 11.2.5)]

---

## Overview

Smart Battery registers can be used as end conditions for test steps in [[Build Test]]. This allows tests to respond to battery-reported values like state of charge, voltage, capacity, and status flags.

**Prerequisite:** Before a [[SMB Register]] address can be used as an end condition, it **must be configured** to be monitored by the test channel. See [[Smart Battery Configuration]] (manual page 482).

**Relationship:**
[SMB Register] --must_be--> [Configured for Monitoring] --before_use_as--> [End Condition]

---

## End Condition Types

The SMB End Conditions support two comparison types:

| Type | Operator | Use Case |
|------|----------|----------|
| **Analog Compare** | `<=` or `>=` | Numeric threshold comparisons |
| **Bit Mapped** | `=` | Exact status flag matching |

---

## Analog Compare End Conditions

### Syntax

```
SMB <= address/value
SMB >= address/value
```

### Components

| Component | Description | Format |
|-----------|-------------|--------|
| **SMB** | Keyword for SMB end condition | Text |
| **Operator** | `<=` (less than or equal) or `>=` (greater than or equal) | Symbol |
| **address** | SMB register address | **Decimal** (not hex!) |
| **value** | Threshold value to compare | Numeric |

**IMPORTANT:** All SMB sheets and configuration screens show addresses in **hexadecimal**, but addresses in Build Test are entered in **decimal**.

### Hex to Decimal Conversion for Common Addresses

| Hex Address | Decimal | Register Name |
|-------------|---------|---------------|
| 0x01 | 1 | RemainingCapacityAlarm |
| 0x09 | 9 | Voltage |
| 0x0A | 10 | Current |
| 0x0D | 13 | RelativeStateOfCharge |
| 0x0F | 15 | RemainingCapacity |
| 0x2F | 47 | PackStatus |
| 0x3D | 61 | VCELL3 |

### Examples

**Example 1: End step when VCELL3 voltage drops below 3600mV**
```
End Condition: SMB <= 61/3600
```
- Address 61 (decimal) = 0x3D (hex) = VCELL3
- Step ends when VCELL3 ≤ 3600mV

**Example 2: End step when RemainingCapacity drops below 3500mAh**
```
End Condition: SMB <= 15/3500
```
- Address 15 (decimal) = 0x0F (hex) = RemainingCapacity
- Step ends when RemainingCapacity ≤ 3500mAh

---

## Bit Mapped End Conditions

### Syntax

```
SMB = address/XhhhhXXXX
```

### Components

| Component | Description | Format |
|-----------|-------------|--------|
| **SMB** | Keyword for SMB end condition | Text |
| **=** | Exact match operator | Symbol |
| **address** | SMB register address | **Decimal** |
| **value** | Bit pattern with don't cares | See format below |

### Bit Pattern Format

The bit-mapped value uses a byte-by-byte comparison with "don't care" markers:

| Character | Meaning |
|-----------|---------|
| **0** | Bit must be 0 |
| **1** | Bit must be 1 |
| **X** | Don't care (any value accepted) |

### Example

**End step when PackStatus equals specific flags:**
```
End Condition: SMB = 47/X010XXXX
```
- Address 47 (decimal) = 0x2F (hex) = PackStatus
- Pattern interpretation:
  - Bit 7: X (don't care)
  - Bit 6: 0 (must be 0 = Not Discharging)
  - Bit 5: 1 (must be 1 = Fully Charged)
  - Bit 4: 0 (must be 0 = Not Fully Discharged)
  - Bits 3-0: X (don't care)

---

## Why Byte-by-Byte Operation

The bit-mapped code operates by byte rather than word because:

1. Maccor already has proven byte-based code for digital End Conditions
2. The significant information in status words is broken down to each byte (see Status word info below)

---

## Smart Battery Status Word Structure

### 16-Bit Status Word Layout

The status word is divided into two bytes:

**Most Significant Byte (MSB) - Bits 15-8: ALARM BITS**

```
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ 15  │ 14  │ 13  │ 12  │ 11  │ 10  │  9  │  8  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘
```

| Bit | Name | Description |
|-----|------|-------------|
| **15** | OVER_CHARGED_ALARM | Battery is overcharged |
| **14** | TERMINATE_CHARGE_ALARM | Charging should be terminated |
| **13** | Reserved | Not used |
| **12** | OVER_TEMP_ALARM | Battery temperature too high |
| **11** | TERMINATE_DISCHARGE_ALARM | Discharging should be terminated |
| **10** | Reserved | Not used |
| **9** | REMAINING_CAPACITY_ALARM | Capacity below threshold |
| **8** | REMAINING_TIME_ALARM | Time below threshold |

**Least Significant Byte (LSB) - Bits 7-0: STATUS BITS and ERROR CODES**

```
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│  7  │  6  │  5  │  4  │  3  │  2  │  1  │  0  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘
```

**Status Bits (Bits 7-4):**

| Bit | Name | Description |
|-----|------|-------------|
| **7** | INITIALIZED | Battery is initialized |
| **6** | DISCHARGING | Battery is discharging |
| **5** | FULLY_CHARGED | Battery is fully charged |
| **4** | FULLY_DISCHARGED | Battery is fully discharged |

**Error Codes (Bits 3-0):**

| Bits 3-0 | Binary | Decimal | Error Name |
|----------|--------|---------|------------|
| 0000 | 0000 | 0 | OK |
| 0001 | 0001 | 1 | BUSY |
| 0010 | 0010 | 2 | RESERVED_COMMAND |
| 0011 | 0011 | 3 | UNSUPPORTED_COMMAND |
| 0100 | 0100 | 4 | ACCESS_DENIED |
| 0101 | 0101 | 5 | OVERFLOW/UNDERFLOW |
| 0110 | 0110 | 6 | BADSIZE |
| 0111 | 0111 | 7 | UNKNOWN_ERROR |

---

## Complete Alarm Bits Table

| Bit Position | Alarm Name | Set When |
|--------------|------------|----------|
| 15 | OVER_CHARGED_ALARM | Battery voltage or charge exceeds safe limits |
| 14 | TERMINATE_CHARGE_ALARM | Charging should stop immediately |
| 13 | Reserved | — |
| 12 | OVER_TEMP_ALARM | Temperature exceeds maximum safe limit |
| 11 | TERMINATE_DISCHARGE_ALARM | Discharging should stop immediately |
| 10 | Reserved | — |
| 9 | REMAINING_CAPACITY_ALARM | Capacity dropped below RemainingCapacityAlarm threshold |
| 8 | REMAINING_TIME_ALARM | Time dropped below RemainingTimeAlarm threshold |

---

## Complete Status Bits Table

| Bit Position | Status Name | Meaning When Set (1) |
|--------------|-------------|---------------------|
| 7 | INITIALIZED | Battery has been initialized |
| 6 | DISCHARGING | Battery is currently discharging |
| 5 | FULLY_CHARGED | Battery is fully charged |
| 4 | FULLY_DISCHARGED | Battery is fully discharged |

---

## Complete Error Codes Table

| Binary (Bits 3-0) | Decimal | Error Name | Description |
|-------------------|---------|------------|-------------|
| 0000 | 0 | OK | No error |
| 0001 | 1 | BUSY | Battery is busy processing |
| 0010 | 2 | RESERVED_COMMAND | Reserved command received |
| 0011 | 3 | UNSUPPORTED_COMMAND | Command not supported |
| 0100 | 4 | ACCESS_DENIED | Access to function denied |
| 0101 | 5 | OVERFLOW/UNDERFLOW | Data overflow or underflow |
| 0110 | 6 | BADSIZE | Invalid data size |
| 0111 | 7 | UNKNOWN_ERROR | Unknown error condition |

---

## Practical Examples

### Example 1: End on Low Cell Voltage

**Goal:** End discharge step when cell 3 voltage drops to 3.6V

```
End Condition: SMB <= 61/3600
```

**Interpretation:**
- Register 0x3D (61 decimal) = VCELL3
- Value 3600 = 3600mV = 3.6V
- Step ends when VCELL3 ≤ 3600mV

### Example 2: End on Low Remaining Capacity

**Goal:** End step when remaining capacity falls below 3500mAh

```
End Condition: SMB <= 15/3500
```

**Interpretation:**
- Register 0x0F (15 decimal) = RemainingCapacity
- Value 3500 = 3500mAh
- Step ends when RemainingCapacity ≤ 3500mAh

### Example 3: End on Specific Pack Status

**Goal:** End step when pack is not discharging, is fully charged, and not fully discharged

```
End Condition: SMB = 47/X010XXXX
```

**Interpretation:**
- Register 0x2F (47 decimal) = PackStatus
- Bit 6 = 0: Not Discharging
- Bit 5 = 1: Fully Charged
- Bit 4 = 0: Not Fully Discharged
- Other bits: Don't care

---

## Configuration Requirement

**⚠️ CRITICAL:** Before any SMB address can be used as an end condition, the address must be configured in [[Smart Battery Configuration]] to be monitored by the test channel.

**Relationship:**
[Test Procedure] --uses--> [SMB End Condition] --requires--> [Register Configured in Smart Battery Configuration] --enabled_by--> [SMB Position Assigned to Channel]

---

## Software Requirement

**Requires:** Latest Build Test version

SMB End Conditions using both analog compare and bit mapped formats require the latest version of Build Test software.

---

## SMBus Functionality Reference

For a complete list of available SMB registers and their functions, refer to:
- [[SMB Register Map]]
- [[Smart Battery Configuration]]
- SMBus Functionality chart in the Maccor Help Manual

---

## Related Pages

- [[Smart Battery Support]]
- [[Smart Battery Configuration]]
- [[SMB Register Map]]
- [[Smart Battery Readings]]
- [[Build Test]]
- [[Test Procedures]]
- [[Active Smart Battery Interface]]
- [[Maccor Advanced Features Overview]]
