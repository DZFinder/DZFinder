# SMB Status Word

Complete reference for the [[Smart Battery]] 16-bit Status Word structure including Alarm Bits, Status Bits, and Error Codes used in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 490 (Section 11.2.5)]

---

## Overview

The Smart Battery Status Word is a 16-bit value that contains three types of information:
- **Alarm Bits** (Most Significant Byte, bits 15-8)
- **Status Bits** (bits 7-4 of Least Significant Byte)
- **Error Codes** (bits 3-0 of Least Significant Byte)

This structure is used for [[SMB End Conditions]] and status monitoring in the [[Smart Battery Readings]] screen.

**Relationship:**
[Status Word (16-bit)] --contains--> [Alarm Bits (MSB)] + [Status Bits (Bits 7-4)] + [Error Codes (Bits 3-0)]

---

## 16-Bit Status Word Layout

### Complete Bit Map

```
                    MOST SIGNIFICANT BYTE (MSB)                    LEAST SIGNIFICANT BYTE (LSB)
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ 15  │ 14  │ 13  │ 12  │ 11  │ 10  │  9  │  8  │  7  │  6  │  5  │  4  │  3  │  2  │  1  │  0  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘
│←─────────────── ALARM BITS ───────────────→│←─── STATUS BITS ───→│←── ERROR CODES ──→│
```

---

## Alarm Bits (MSB - Bits 15-8)

The Most Significant Byte contains alarm flags that indicate critical battery conditions.

### Alarm Bits Layout

```
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ 15  │ 14  │ 13  │ 12  │ 11  │ 10  │  9  │  8  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘
  OCA   TCA  Rsv   OTA   TDA  Rsv   RCA   RTA
```

### Complete Alarm Bits Reference

| Bit | Name | Full Name | Set When (1) | Clear When (0) |
|-----|------|-----------|--------------|----------------|
| **15** | OCA | OVER_CHARGED_ALARM | Battery is overcharged | Normal charge state |
| **14** | TCA | TERMINATE_CHARGE_ALARM | Charging should be terminated | Charging may continue |
| **13** | — | Reserved | — | Reserved, always 0 |
| **12** | OTA | OVER_TEMP_ALARM | Battery temperature too high | Temperature normal |
| **11** | TDA | TERMINATE_DISCHARGE_ALARM | Discharging should be terminated | Discharging may continue |
| **10** | — | Reserved | — | Reserved, always 0 |
| **9** | RCA | REMAINING_CAPACITY_ALARM | Capacity below RemainingCapacityAlarm threshold | Capacity above threshold |
| **8** | RTA | REMAINING_TIME_ALARM | Time below RemainingTimeAlarm threshold | Time above threshold |

### Alarm Bits Quick Reference Table

| Bit | Mnemonic | Alarm | Critical Action |
|-----|----------|-------|-----------------|
| 15 | OCA | Over Charged | Stop charging immediately |
| 14 | TCA | Terminate Charge | Stop charging |
| 13 | — | Reserved | — |
| 12 | OTA | Over Temperature | Stop operation, allow cooling |
| 11 | TDA | Terminate Discharge | Stop discharging |
| 10 | — | Reserved | — |
| 9 | RCA | Remaining Capacity | Low capacity warning |
| 8 | RTA | Remaining Time | Low time warning |

**Relationship:**
[Alarm Bit Set (1)] --indicates--> [Critical Condition] --may_trigger--> [Test Step End Condition]

---

## Status Bits (Bits 7-4)

The upper nibble of the LSB contains operational status flags.

### Status Bits Layout

```
┌─────┬─────┬─────┬─────┐
│  7  │  6  │  5  │  4  │
└─────┴─────┴─────┴─────┘
 INIT  DCHG  FC    FD
```

### Complete Status Bits Reference

| Bit | Name | Full Name | Set When (1) | Clear When (0) |
|-----|------|-----------|--------------|----------------|
| **7** | INIT | INITIALIZED | Battery has been initialized | Battery not initialized |
| **6** | DCHG | DISCHARGING | Battery is currently discharging | Battery not discharging (charging or rest) |
| **5** | FC | FULLY_CHARGED | Battery is fully charged | Battery not fully charged |
| **4** | FD | FULLY_DISCHARGED | Battery is fully discharged | Battery not fully discharged |

### Status Bits Quick Reference Table

| Bit | Mnemonic | Status | Meaning When Set |
|-----|----------|--------|------------------|
| 7 | INIT | Initialized | Battery SMB interface is active |
| 6 | DCHG | Discharging | Current is flowing out of battery |
| 5 | FC | Fully Charged | Battery has reached full charge |
| 4 | FD | Fully Discharged | Battery has reached full discharge |

### Status Bit Combinations

| DCHG (6) | FC (5) | FD (4) | Battery State |
|----------|--------|--------|---------------|
| 0 | 0 | 0 | Charging or rest, not full |
| 0 | 1 | 0 | Fully charged, not discharging |
| 1 | 0 | 0 | Discharging, not depleted |
| 1 | 0 | 1 | Fully discharged |
| 0 | 0 | 1 | Fully discharged, not discharging (rest) |

---

## Error Codes (Bits 3-0)

The lower nibble of the LSB contains the error code field.

### Error Codes Layout

```
┌─────┬─────┬─────┬─────┐
│  3  │  2  │  1  │  0  │
└─────┴─────┴─────┴─────┘
│←─── ERROR CODE ───→│
```

### Complete Error Codes Reference

| Binary | Decimal | Error Name | Description |
|--------|---------|------------|-------------|
| **0000** | 0 | OK | No error, operation successful |
| **0001** | 1 | BUSY | Battery is busy processing a previous command |
| **0010** | 2 | RESERVED_COMMAND | Received a reserved/unknown command |
| **0011** | 3 | UNSUPPORTED_COMMAND | Command not supported by this battery |
| **0100** | 4 | ACCESS_DENIED | Access to the requested function is denied |
| **0101** | 5 | OVERFLOW/UNDERFLOW | Data overflow or underflow occurred |
| **0110** | 6 | BADSIZE | Invalid data size for the command |
| **0111** | 7 | UNKNOWN_ERROR | Unknown or unspecified error condition |

### Error Code Quick Reference

| Code | Name | User Action |
|------|------|-------------|
| 0 | OK | None - normal operation |
| 1 | BUSY | Wait and retry |
| 2 | RESERVED_COMMAND | Check command validity |
| 3 | UNSUPPORTED_COMMAND | Use different command |
| 4 | ACCESS_DENIED | Check permissions/state |
| 5 | OVERFLOW/UNDERFLOW | Check data range |
| 6 | BADSIZE | Check data size |
| 7 | UNKNOWN_ERROR | Investigate battery/system |

---

## Using Status Word in End Conditions

The status word structure is designed for byte-by-byte comparison in [[SMB End Conditions]].

### Why Byte-by-Byte Operation

Per the manual (Page 489-490):
1. Maccor already has proven byte-based code for digital End Conditions
2. The significant information is broken down to each byte

### Example: PackStatus End Condition

**Goal:** End step when battery is Not Discharging, Fully Charged, and Not Fully Discharged

```
End Condition: SMB = 47/X010XXXX
```

**Bit Pattern Interpretation:**
| Bit | Position | Value | Meaning |
|-----|----------|-------|---------|
| 7 | Status | X | Don't care (INITIALIZED state) |
| 6 | Status | 0 | Not Discharging |
| 5 | Status | 1 | Fully Charged |
| 4 | Status | 0 | Not Fully Discharged |
| 3-0 | Error | XXXX | Don't care (error code ignored) |

**Relationship:**
[Bit Pattern X010XXXX] --matches--> [Not Discharging + Fully Charged + Not Fully Discharged] --triggers--> [End Step]

---

## Complete Status Word Example

### Example Battery Reading: 0b1000000000100000

Breaking down the value:

| Bits | Value | Field | Interpretation |
|------|-------|-------|----------------|
| 15-8 | 10000000 | Alarm Bits | Bit 15 set: OVER_CHARGED_ALARM |
| 7-4 | 0010 | Status Bits | Bit 5 set: FULLY_CHARGED |
| 3-0 | 0000 | Error Code | 0 = OK |

**Reading:** Battery is fully charged AND has an overcharge alarm active.

### Example: 0b0000000001100000

| Bits | Value | Field | Interpretation |
|------|-------|-------|----------------|
| 15-8 | 00000000 | Alarm Bits | No alarms active |
| 7-4 | 0110 | Status Bits | DISCHARGING + FULLY_CHARGED = Invalid combination |
| 3-0 | 0000 | Error Code | 0 = OK |

---

## BatteryMode Register (0x03)

The BatteryMode register at address 0x03 uses this same bit structure. Example from [[Smart Battery Readings]]:

| Designator | Address | Data | Interpretation |
|------------|---------|------|----------------|
| BatteryMode | 0x03 | 0b1000000000000000 | Bit 15 set (MSB only) |

---

## Relationship to Other Pages

**Data Flow:**
```
[Smart Battery]
      ↓
[Status Word (16-bit)]
      ↓
[Read via SMB Interface]
      ↓
[Displayed in Smart Battery Readings]
      ↓
[Used as End Condition in Build Test]
```

**Relationship Chain:**
[BatteryMode Register (0x03)] --contains--> [16-bit Status Word] --evaluated_by--> [SMB End Conditions] --using--> [Bit Pattern Matching]

---

## Related Pages

- [[SMB End Conditions]]
- [[Smart Battery Readings]]
- [[SMB Register Map]]
- [[Smart Battery Support]]
- [[Smart Battery Configuration]]
- [[Build Test]]
- [[Maccor Advanced Features Overview]]
