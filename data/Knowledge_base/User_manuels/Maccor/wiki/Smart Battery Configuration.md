# Smart Battery Configuration

Complete software configuration guide for [[Smart Battery]] positions, registers, and channel assignments in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 482-486 (Section 11.2.3)]

---

## Overview

The Smart Battery Configuration screen allows operators to:
- Assign [[SMB Position]]s to [[Test Channel]]s
- Configure which [[SMB Register]]s to monitor
- Set display formats for register values
- Define header registers for battery identification

**Access Path:**
```
Maintenance Tab → Smart Battery Configuration
```

**Relationship:**
[Maintenance Tab] --opens--> [Setup Smart Battery Screen] --configures--> [Channel Assignment] + [SB Position Setup] + [SB Header Setup]

---

## Setup Smart Battery Screen

### Visual Description (Page 482)

The "Setup Smart Battery" dialog window contains three main sections:

| Section | Location | Purpose |
|---------|----------|---------|
| **Channel Assignment** | Left panel | Maps SMB positions to test channels |
| **SB Position Setup** | Right panel (Position tab) | Configures monitored registers |
| **SB Header Setup** | Right panel (Header tab) | Configures header registers |
| **SB Module / SB Position** | Top of right panel | Shows currently selected position |

---

## Channel Assignment

### Channel Assignment Table

The Channel Assignment table has three columns:

| Column | Description |
|--------|-------------|
| **SB Module** | Smart Battery module number (hardware) |
| **SB Pos.** | Position number on the module (1-12 per module) |
| **Test Channel** | Assigned test channel (dropdown selection) |

### Example Channel Assignment Table (Page 482-483)

| SB Module | SB Pos. | Test Channel |
|-----------|---------|--------------|
| 1 | 1 | Not assigned |
| 1 | 2 | Not assigned |
| 1 | 3 | Not assigned |
| 1 | 4 | 10 |
| 1 | 5 | Not assigned |
| 1 | 6 | Not assigned |
| 1 | 7 | Not assigned |
| 1 | 8 | Not assigned |
| 1 | 9 | Not assigned |
| 1 | 10 | Not assigned |
| 1 | 11 | Not assigned |
| 1 | 12 | Not assigned |

### Assignment Rules

| Action | Method |
|--------|--------|
| **Assign channel** | Select channel from dropdown (1-12 shown in example) |
| **Unassign position** | Enter "0" or select "Not assigned" |
| **Save assignment** | Click "Save Assignment" button |
| **Channel availability** | Test channels must be in "Available" state to be selectable |

**Relationship:**
[SB Module] --contains--> [12 SB Positions] --each_assignable_to--> [One Test Channel]

### Channel Assignment Dropdown Values (Page 483)

The dropdown shows available channels:
- Not assigned
- 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12

*(Note: Channel 3 may be missing if not in available state)*

---

## SB Position Setup

### Position Tab Overview

The "Position" tab within SB Position Setup configures which [[SMB Register]]s are monitored for the selected SB Position.

### Position Setup Table Columns

| Column | Description | Example Values |
|--------|-------------|----------------|
| **Address** | SMB register address (hex) | 0x01, 0x02, 0x03, etc. |
| **Bytes** | Number of bytes to read | 1, 2, 4, 8, 25 |
| **Type** | Data type | Byte, Word, String |
| **Error val** | Value returned on read error | 0xFFFE |
| **Designator** | Human-readable register name | RemainingCapacityAlarm |
| **Format** | Display format | Unsigned, Binary, Celsius, Float2SD1000 |

### Standard Position Registers (Page 484)

| Address | Bytes | Type | Error val | Designator | Format |
|---------|-------|------|-----------|------------|--------|
| 0x01 | 2 | Word | 0xFFFE | RemainingCapacityAlarm | Unsigned |
| 0x02 | 2 | Word | 0xFFFE | RemainingTimeAlarm | Unsigned |
| 0x03 | 2 | Word | 0xFFFE | BatteryMode | Binary |
| 0x04 | 2 | Word | 0xFFFE | AtRate | Unsigned |
| 0x05 | 2 | Word | 0xFFFE | AtRateTimeToFull | Unsigned |
| 0x04 | 2 | Word | 0xFFFE | AtRate | Unsigned |
| 0x06 | 2 | Word | 0xFFFE | AtRateTimeToEmpty | Unsigned |
| 0x04 | 2 | Word | 0xFFFE | AtRate | Unsigned |
| 0x07 | 2 | Word | 0xFFFE | AtRateOK | Unsigned |
| 0x08 | 2 | Word | 0xFFFE | Temperature | Celsius |
| 0x09 | 2 | Word | 0xFFFE | Voltage | Float2UD1000 |
| 0x0A | 2 | Word | 0xFFFE | Current | Float2SD1000 |
| 0x0B | 2 | Word | 0xFFFE | AverageCurrent | Float2SD1000 |

### Device Address Setting

| Parameter | Value | Description |
|-----------|-------|-------------|
| **Device address** | 0x16 | Standard SMB device address per System Management Bus Specification |

**Valid Range:** 0x00 - 0xFF

**Note:** The device address **must be 0x16** for smart batteries compliant with the System Management Bus Specification.

---

## Register Configuration Details

### Address Column

- Enter the [[SMB Register]] address directly in HEX format
- Valid range: 0x00 - 0xFF
- Addresses correspond to SMB specification registers

### Bytes Column

Specifies the number of bytes to read from the register:

| Type | Bytes Allowed | Notes |
|------|---------------|-------|
| **Byte** | 1 | Single byte read |
| **Word** | 2 | Must be exactly 2 bytes |
| **String** | Variable | Depends on actual device; refer to battery documentation |

### Type Column

| Type | Description |
|------|-------------|
| **Byte** | 1-byte value |
| **Word** | 2-byte value (16-bit) |
| **String** | Variable-length character string |

### Error Value Column

- Value returned when a register read fails
- Typical value: **0xFFFE**
- Allows software to detect read failures

### Designator Column

- Human-readable description of the register
- Used for display in:
  - Tester program
  - View Data
  - MIMS

### Format Column - Display Formats

| Format | Description | Example |
|--------|-------------|---------|
| **Hex** | Hexadecimal with '0x' prefix | 0x1234 |
| **Binary** | Binary with '0b' prefix | 0b1001000000000000 |
| **Unsigned** | Unsigned decimal | 65535 |
| **Signed** | Signed decimal | -1 |
| **StringASCII** | ASCII character string | "MACCOR" |
| **StringHEX** | Individual bytes as two-digit hex | "4D 41 43" |
| **Float2SD10** | Signed divided by 10 | 123.4 |
| **Float2SD100** | Signed divided by 100 | 12.34 |
| **Float2SD1000** | Signed divided by 1000 | 1.234 |
| **Float2UD10** | Unsigned divided by 10 | 123.4 |
| **Float2UD100** | Unsigned divided by 100 | 12.34 |
| **Float2UD1000** | Unsigned divided by 1000 | 1.234 |
| **Celsius** | Temperature in Celsius | 20.4°C |

### Celsius Format Calculation

```
Temperature (°C) = (unsigned_value / 10) - 273.15
```

Example: Raw value 2934 → 2934/10 - 273.15 = 293.4 - 273.15 = **20.25°C**

---

## SB Position Setup Buttons

| Button | Function | Description |
|--------|----------|-------------|
| **Add** | Add new entry | Adds a new register entry at the end of the table |
| **Insert** | Insert before | Adds new entry before currently highlighted register |
| **Delete** | Remove entry | Deletes the currently highlighted register |
| **Move Up** | Reorder up | Moves highlighted register one position up |
| **Move Down** | Reorder down | Moves highlighted register one position down |
| **Copy from** | Clone setup | Copies entire position setup from another Smart Battery position |
| **Std. setup** | Load defaults | Sets up position with default selection of registers (same as legacy fixed-style SMB support) |
| **Save Position** | Save & download | Saves the configuration and downloads it to the hardware |

### Close Button

- Closes the dialog and returns to the Maintenance form

---

## SB Header Setup

### Header Tab Overview (Page 486)

The "Header" tab configures header registers that are read once when the battery connects, rather than continuously.

### Position vs Header Data Reading

| Data Type | Read Frequency | Purpose |
|-----------|----------------|---------|
| **Position Data** | Continuously | Real-time monitoring during test |
| **Header Data** | On request only | Battery identification and static info |

**Relationship:**
[Position Registers] --read--> [Continuously During Test]
[Header Registers] --read--> [Once on "Get Header" Request]

### Standard Header Registers (Page 486)

| Address | Bytes | Type | Error val | Designator | Format |
|---------|-------|------|-----------|------------|--------|
| 0x00 | 2 | Word | 0xFFFE | mfrAccess | Binary |
| 0x01 | 2 | Word | 0xFFFE | AlarmCap | Float2UD1000 |
| 0x02 | 2 | Word | 0xFFFE | AlarmTime | Unsigned |
| 0x18 | 2 | Word | 0xFFFE | DesignC | Float2UD1000 |
| 0x19 | 2 | Word | 0xFFFE | DesignV | Float2UD1000 |
| 0x1A | 2 | Word | 0xFFFE | SpecInfo | Binary |
| 0x1B | 2 | Word | 0xFFFE | MfrDate | Date |
| 0x1C | 2 | Word | 0xFFFE | MfrSerial | Unsigned |
| 0x20 | 8 | String | 0xFFFE | MfrName | StringASCII |
| 0x21 | 4 | String | 0xFFFE | DevName | StringASCII |
| 0x22 | 4 | String | 0xFFFE | DevChem | StringASCII |
| 0x23 | 25 | String | 0xFFFE | MfrData | StringHEX |

### Header Configuration Notes

- Header configuration is identical to Position configuration except:
  - Different "Std. setup" default values
  - Data is read on-demand, not continuously

---

## Auxiliary Input Limitation

**⚠️ CRITICAL WARNING (Page 480, 486):**

> Any channel that has an assigned Active Smart Battery **CANNOT** have more than **8 Auxiliary inputs** assigned to it. If this occurs, the **9th Auxiliary Input will overwrite information from the Active Smart Battery**.

**Relationship:**
[SMB Channel] --maximum--> [8 Auxiliary Inputs]
[9th Auxiliary Input] --overwrites--> [Active Smart Battery Data] --causes--> [Data Corruption]

---

## Configuration Workflow

### Initial Setup

```
1. [Open Maintenance Tab]
        ↓
2. [Click Smart Battery Configuration]
        ↓
3. [Assign Channels to SMB Positions]
        ↓
4. [Click Save Assignment]
        ↓
5. [Select SB Position to Configure]
        ↓
6. [Configure Position Registers (or click Std. setup)]
        ↓
7. [Click Save Position]
        ↓
8. [Configure Header Registers (or click Std. setup)]
        ↓
9. [Click Save Position]
        ↓
10. [Click Close]
```

### Using Copy From

To copy configuration from one position to another:
1. Select the destination SB Position
2. Click "Copy from"
3. Select source SB Position
4. Click "Save Position"

---

## Related Pages

- [[Smart Battery Support]]
- [[Active Smart Battery Interface]]
- [[Smart Battery Installation]]
- [[SMB Register Map]]
- [[SMB End Conditions]]
- [[Smart Battery Readings]]
- [[SMB Connector Pinout]]
- [[System.ini Configuration]]
- [[Test Channel]]
- [[Auxiliary Inputs]]
- [[Maccor Advanced Features Overview]]
