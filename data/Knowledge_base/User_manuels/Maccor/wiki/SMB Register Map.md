# SMB Register Map

Complete reference for [[Smart Battery]] register addresses, data types, and formats used in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 484-486 (Sections 11.2.3)]

---

## Overview

The [[System Management Bus (SMB)]] protocol defines a set of standardized registers that smart batteries expose for monitoring and control. The Maccor system can read these registers to obtain real-time battery data.

**Relationship:**
[Smart Battery] --exposes--> [SMB Registers] --read_by--> [Maccor Test System] --displays_in--> [View Data, MIMS, Tester Program]

---

## Device Address

| Parameter | Value | Description |
|-----------|-------|-------------|
| **Standard Device Address** | **0x16** | Required for SMB-compliant batteries |
| **Valid Range** | 0x00 - 0xFF | Per System Management Bus Specification |

**CRITICAL:** The device address must be **0x16** for batteries compliant with the System Management Bus Specification.

---

## Position Registers (Continuously Monitored)

These registers are read continuously during testing (approximately every 2 seconds).

### Core Monitoring Registers

| Address | Bytes | Type | Error val | Designator | Format | Description |
|---------|-------|------|-----------|------------|--------|-------------|
| 0x01 | 2 | Word | 0xFFFE | RemainingCapacityAlarm | Unsigned | Capacity threshold for alarm |
| 0x02 | 2 | Word | 0xFFFE | RemainingTimeAlarm | Unsigned | Time threshold for alarm (minutes) |
| 0x03 | 2 | Word | 0xFFFE | BatteryMode | Binary | Battery operating mode flags |
| 0x04 | 2 | Word | 0xFFFE | AtRate | Unsigned | Discharge rate for calculations |
| 0x05 | 2 | Word | 0xFFFE | AtRateTimeToFull | Unsigned | Minutes to full at AtRate |
| 0x06 | 2 | Word | 0xFFFE | AtRateTimeToEmpty | Unsigned | Minutes to empty at AtRate |
| 0x07 | 2 | Word | 0xFFFE | AtRateOK | Unsigned | Can deliver AtRate for 10 sec |
| 0x08 | 2 | Word | 0xFFFE | Temperature | Celsius | Battery temperature (0.1K units) |
| 0x09 | 2 | Word | 0xFFFE | Voltage | Float2UD1000 | Battery voltage (mV) |
| 0x0A | 2 | Word | 0xFFFE | Current | Float2SD1000 | Instantaneous current (mA, signed) |
| 0x0B | 2 | Word | 0xFFFE | AverageCurrent | Float2SD1000 | Rolling average current (mA) |

### Extended Position Registers

From the Smart Battery Readings screen (Page 488):

| Address | Bytes | Type | Error val | Designator | Format | Typical Value |
|---------|-------|------|-----------|------------|--------|---------------|
| 0x0C | 2 | Word | 0xFFFE | MaxError | Unsigned | 0 |
| 0x0D | 2 | Word | 0xFFFE | RelativeStateOfCharge | Unsigned | 34 (%) |
| 0x0E | 2 | Word | 0xFFFE | AbsoluteStateOfCharge | Unsigned | 36 (%) |
| 0x0F | 2 | Word | 0xFFFE | RemainingCapacity | Unsigned | 2372 (mAh) |
| 0x10 | 2 | Word | 0xFFFE | FullChargeCapacity | Unsigned | 7007 (mAh) |
| 0x11 | 2 | Word | 0xFFFE | RunTimeToEmpty | Unsigned | 65535 (minutes) |

**Note:** Value 65535 typically indicates "not available" or "infinite" time.

---

## Header Registers (Read On-Demand)

These registers are read once when the battery connects or when manually requested via "Get Header" button.

### Manufacturer and Identification Registers

| Address | Bytes | Type | Error val | Designator | Format | Description |
|---------|-------|------|-----------|------------|--------|-------------|
| 0x00 | 2 | Word | 0xFFFE | mfrAccess | Binary | Manufacturer access word |
| 0x01 | 2 | Word | 0xFFFE | AlarmCap | Float2UD1000 | Alarm capacity threshold |
| 0x02 | 2 | Word | 0xFFFE | AlarmTime | Unsigned | Alarm time threshold (minutes) |
| 0x18 | 2 | Word | 0xFFFE | DesignC | Float2UD1000 | Design capacity (mAh/1000) |
| 0x19 | 2 | Word | 0xFFFE | DesignV | Float2UD1000 | Design voltage (mV/1000) |
| 0x1A | 2 | Word | 0xFFFE | SpecInfo | Binary | Specification version info |
| 0x1B | 2 | Word | 0xFFFE | MfrDate | Date | Manufacture date |
| 0x1C | 2 | Word | 0xFFFE | MfrSerial | Unsigned | Serial number |

### String Identification Registers

| Address | Bytes | Type | Error val | Designator | Format | Description |
|---------|-------|------|-----------|------------|--------|-------------|
| 0x20 | 8 | String | 0xFFFE | MfrName | StringASCII | Manufacturer name |
| 0x21 | 4 | String | 0xFFFE | DevName | StringASCII | Device/model name |
| 0x22 | 4 | String | 0xFFFE | DevChem | StringASCII | Chemistry type (LiIon, NiMH, etc.) |
| 0x23 | 25 | String | 0xFFFE | MfrData | StringHEX | Manufacturer-specific data |

---

## Data Types

| Type | Size | Description |
|------|------|-------------|
| **Byte** | 1 byte | Single 8-bit value |
| **Word** | 2 bytes | 16-bit value (little-endian per SMB spec) |
| **String** | Variable | Character array; length specified in Bytes column |

---

## Display Formats Reference

### Numeric Formats

| Format | Description | Formula | Example |
|--------|-------------|---------|---------|
| **Hex** | Hexadecimal | Prefix '0x' + hex digits | 0x1234 |
| **Binary** | Binary | Prefix '0b' + binary digits | 0b1001000000000000 |
| **Unsigned** | Unsigned decimal | Direct value | 65535 |
| **Signed** | Signed decimal | Two's complement | -1 |

### Floating Point Formats (Scaled)

| Format | Description | Formula | Example Raw → Display |
|--------|-------------|---------|----------------------|
| **Float2SD10** | Signed ÷ 10 | value/10 | 1234 → 123.4 |
| **Float2SD100** | Signed ÷ 100 | value/100 | 1234 → 12.34 |
| **Float2SD1000** | Signed ÷ 1000 | value/1000 | 1234 → 1.234 |
| **Float2UD10** | Unsigned ÷ 10 | value/10 | 1234 → 123.4 |
| **Float2UD100** | Unsigned ÷ 100 | value/100 | 1234 → 12.34 |
| **Float2UD1000** | Unsigned ÷ 1000 | value/1000 | 1234 → 1.234 |

### Special Formats

| Format | Description | Formula | Example |
|--------|-------------|---------|---------|
| **Celsius** | Temperature in °C | (unsigned_value/10) - 273.15 | 2934 → 20.25°C |
| **Date** | Manufacture date | SMB date encoding | Platform-specific |
| **StringASCII** | ASCII text | Direct character mapping | "MACCOR" |
| **StringHEX** | Bytes as hex pairs | Each byte as 2-digit hex | "4D 41 43" |

### Celsius Conversion Detail

```
Input: Raw register value (unsigned, in 0.1 Kelvin units)
Formula: Temperature (°C) = (raw_value / 10) - 273.15

Example:
  Raw value: 2934
  Step 1: 2934 / 10 = 293.4 K
  Step 2: 293.4 - 273.15 = 20.25°C
  Result: 20.25°C
```

---

## Error Value

| Error Value | Meaning |
|-------------|---------|
| **0xFFFE** | Register read error occurred |

When a register cannot be read (communication failure, unsupported register, etc.), the Error val (typically 0xFFFE) is returned instead of actual data.

---

## Register Address Ranges

### Standard SMB Specification Addresses

| Range | Purpose |
|-------|---------|
| 0x00 - 0x1F | Standard data registers |
| 0x20 - 0x2F | String identification registers |
| 0x30 - 0x3F | Extended/optional registers |
| 0x40 - 0xFF | Manufacturer-specific registers |

---

## Example Live Readings (Page 488)

From the Smart Battery Readings screen example:

### Header Section

| Designator | Address | Data | Status |
|------------|---------|------|--------|
| mfrAccess | 0x00 | 0b0000000000011000 | OK |
| AlarmCap | 0x01 | 0.655 | OK |
| AlarmTime | 0x02 | 10 | OK |
| DesignC | 0x18 | 6.552 | OK |

### Data Section

| Designator | Address | Data | Status |
|------------|---------|------|--------|
| RemainingCapacityAlarm | 0x01 | 655 | OK |
| RemainingTimeAlarm | 0x02 | 10 | OK |
| BatteryMode | 0x03 | 0b1000000000000000 | OK |
| AtRate | 0x04 | 0 | OK |
| AtRateTimeToFull | 0x05 | 65535 | OK |
| AtRateTimeToEmpty | 0x06 | 65535 | OK |
| AtRateOK | 0x07 | 65535 | OK |
| Temperature | 0x08 | 20.4 | OK |
| Voltage | 0x09 | 12.115 | OK |
| Current | 0x0A | 0.000 | OK |
| AverageCurrent | 0x0B | 0.000 | OK |
| MaxError | 0x0C | 0 | OK |
| RelativeStateOfCharge | 0x0D | 34 | OK |
| AbsoluteStateOfCharge | 0x0E | 36 | OK |
| RemainingCapacity | 0x0F | 2372 | OK |
| FullChargeCapacity | 0x10 | 7007 | OK |
| RunTimeToEmpty | 0x11 | 65535 | OK |

---

## Relationship Diagram

```
[SMB Register Address]
        ↓
[Read by Maccor at Device Address 0x16]
        ↓
[Raw Bytes Received]
        ↓
[Interpreted by Type (Byte/Word/String)]
        ↓
[Converted by Format (Unsigned/Float2SD1000/Celsius/etc.)]
        ↓
[Displayed with Designator Label]
```

**Relationship Chain:**
[Register Address] --read_as--> [Data Type] --formatted_by--> [Display Format] --labeled_with--> [Designator]

---

## Related Pages

- [[Smart Battery Configuration]]
- [[Smart Battery Support]]
- [[SMB End Conditions]]
- [[Smart Battery Readings]]
- [[System Management Bus (SMB)]]
- [[Active Smart Battery Interface]]
- [[Maccor Advanced Features Overview]]
