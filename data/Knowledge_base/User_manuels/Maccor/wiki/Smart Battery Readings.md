# Smart Battery Readings

Real-time monitoring screen for [[Smart Battery]] data via the [[SMB Interface]] in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 486-489 (Section 11.2.4)]

---

## Overview

The Smart Battery Readings screen (also called SMB Details) displays live data from smart batteries connected to the test system. It shows both continuously-read position data and on-demand header data.

**Access Path:**
```
Main Screen → Tools → SMB Details
```

**Relationship:**
[Tools Menu] --opens--> [SMB Details] --displays--> [Smart Battery Readings Screen]

---

## Accessing SMB Details

### Menu Navigation (Page 487)

From the main test screen Tools menu:

| Menu Item | Description |
|-----------|-------------|
| Build Test | Open test procedure builder |
| MIMS Graph | Open MIMS graphing tool |
| View Data | View test data files |
| Edit Regimes | Edit regime files |
| FRA details | Frequency response analyzer |
| Environmental chamber details | Environmental chamber monitoring |
| **SMB details** | **Smart Battery Readings screen** ← Select this |
| Algorithm details | Algorithm configuration |

---

## Smart Battery Readings Screen Layout (Page 488)

### Visual Description

The screen contains the following sections:

| Section | Location | Description |
|---------|----------|-------------|
| **Channel Selection** | Top bar | Select channel, SB board, SB position |
| **Timing Info** | Top bar | Secs since last read, Secs since last header |
| **Header Table** | Upper section | Header register values |
| **Data Table** | Lower section | Position register values (continuously updated) |
| **Buttons** | Bottom | Close, Get Header |

---

## Channel Selection Controls

### Selection Fields

| Field | Description | Example |
|-------|-------------|---------|
| **Channel** | Test channel number (with spinner) | 10 |
| **SB board** | Smart Battery board number | 1 |
| **SB position** | Position on the SB board | 4 |
| **Secs since last read** | Time since last position data update | 2.06 |
| **Secs since last header** | Time since header was read | 24 |

### Automatic Linking

When changing one field, the others automatically update:
- Change **Channel** → Updates **SB board** and **SB position** to match
- Change **SB board** or **SB position** → Updates **Channel** to match

**Relationship:**
[Channel Selection] --auto_updates--> [SB Board] + [SB Position]
[SB Position Selection] --auto_updates--> [Channel]

---

## Timing Information

### Secs Since Last Read

| Value | Meaning |
|-------|---------|
| ~2 seconds | Normal operation, communication OK |
| Increasing value | Communication interrupted or failed |

**Normal refresh rate:** approximately every **2 seconds**

### Secs Since Last Header

- Shows seconds since header data was manually updated
- Header data is **NOT** automatically refreshed
- Must click "Get Header" button to update

---

## Header Table

The Header section displays static battery identification information.

### Header Table Columns

| Column | Description |
|--------|-------------|
| **Designator** | Register name |
| **Address** | SMB register address (hex) |
| **Data** | Current value (formatted) |
| **Status** | Read status (OK or error) |

### Example Header Data (Page 488)

| Designator | Address | Data | Status |
|------------|---------|------|--------|
| mfrAccess | 0x00 | 0b0000000000011000 | OK |
| AlarmCap | 0x01 | 0.655 | OK |
| AlarmTime | 0x02 | 10 | OK |
| DesignC | 0x18 | 6.552 | OK |

---

## Data Table (Position Registers)

The Data section displays continuously-read operational data.

### Data Table Columns

| Column | Description |
|--------|-------------|
| **Designator** | Register name |
| **Address** | SMB register address (hex) |
| **Data** | Current value (formatted per [[SMB Register Map]]) |
| **Status** | Read status (OK or error) |

### Complete Data Table Example (Page 488)

| Designator | Address | Data | Status |
|------------|---------|------|--------|
| RemainingCapacityAlarm | 0x01 | 655 | OK |
| RemainingTimeAlarm | 0x02 | 10 | OK |
| BatteryMode | 0x03 | 0b1000000000000000 | OK |
| AtRate | 0x04 | 0 | OK |
| AtRateTimeToFull | 0x05 | 65535 | OK |
| AtRate | 0x04 | 0 | OK |
| AtRateTimeToEmpty | 0x06 | 65535 | OK |
| AtRate | 0x04 | 0 | OK |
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

## Buttons

### Get Header Button

| Button | Function |
|--------|----------|
| **Get Header** | Manually reads header registers from the smart battery |

**Usage:**
1. Connect smart battery to an empty position
2. Verify "Secs since last read" is below ~2 seconds (communication OK)
3. Verify all Status columns show "OK"
4. Click "Get Header" to read header data
5. Once header is read successfully, test channel can be started

**Relationship:**
[Get Header Button] --triggers--> [Header Register Read] --updates--> [Header Table]

### Close Button

| Button | Function |
|--------|----------|
| **Close** | Closes the dialog and returns to main screen |

---

## Recommended Connection Workflow

1. **Attach smart battery** to an empty [[SMB Position]]
2. **Open SMB Details** screen (Tools → SMB Details)
3. **Select the channel** associated with the SMB position
4. **Verify communication:**
   - "Secs since last read" should be **approximately 2 seconds**
   - All Status values should show **"OK"**
5. **Click "Get Header"** button to read header data
6. **Verify header read** successful (all Status OK)
7. **Confirm regular data** is being updated (Secs since last read stays around 2)
8. **Close dialog** and start test on the channel

**Relationship:**
[Attach Battery] --then--> [Verify Communication (~2 sec)] --then--> [Get Header] --then--> [Verify OK Status] --then--> [Start Test]

---

## Status Values

| Status | Meaning |
|--------|---------|
| **OK** | Register read successful |
| (Error value displayed) | Read failed, showing error value (typically 0xFFFE) |

---

## Interpreting Common Values

### Special Values

| Value | Typical Meaning |
|-------|-----------------|
| **65535** | Not available, infinite, or not applicable |
| **0** | Zero current, no rate set, or cleared |
| **0b1000000000000000** | BatteryMode bit pattern (see [[SMB End Conditions]]) |

### Unit Interpretations

| Register | Units | Notes |
|----------|-------|-------|
| Temperature | °C | Displayed after Celsius conversion |
| Voltage | V | Displayed after Float2UD1000 conversion (raw in mV) |
| Current | A | Displayed after Float2SD1000 conversion (raw in mA) |
| Capacity | mAh | Unsigned value |
| Time | minutes | Unsigned value |

---

## Troubleshooting

| Symptom | Possible Cause | Solution |
|---------|----------------|----------|
| Secs since last read keeps increasing | Communication failure | Check wiring, verify SMB position assignment |
| Status shows error values | Register not supported | Verify battery SMB compliance; adjust register config |
| Header read fails | Battery not properly connected | Check CLK, DATA, GND connections |
| Data values don't change | Battery at rest | Values update when battery state changes |
| Wrong channel assigned | SMB Config mismatch | Verify [[Smart Battery Configuration]] |

---

## Related Pages

- [[Smart Battery Configuration]]
- [[Smart Battery Support]]
- [[SMB Register Map]]
- [[SMB End Conditions]]
- [[SMB Connector Pinout]]
- [[Active Smart Battery Interface]]
- [[Smart Battery Installation]]
- [[Test Channel]]
- [[Maccor Advanced Features Overview]]
