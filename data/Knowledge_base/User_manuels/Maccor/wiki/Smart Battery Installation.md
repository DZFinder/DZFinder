# Smart Battery Installation

Complete hardware installation and wiring guide for [[Smart Battery]] positions on the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 480-481 (Section 11.2.2)]

---

## Overview

Smart Battery (SMB) installation involves both software configuration in [[System.ini Configuration]] and physical wiring connections between the [[SMB Circuit Board]] module and the [[Device Under Test]].

**Prerequisite:** The [[System.ini Configuration]] must specify the number of [[SMB Circuit Board]] modules installed in the system.

---

## System.ini Entry

The [[System.ini Configuration]] file contains an entry specifying the number of SMB modules:

```ini
Smart_Battery_Boards=1
```

| Value | Meaning |
|-------|---------|
| 0 | SMB support disabled |
| 1 | One SMB module installed |
| N | N SMB modules installed |

---

## SMB Config on Maintenance Screen

The **SMB Config** option on the **Maintenance** screen is used to assign SMB positions to [[Test Channel]]s.

### Hardware/Software Assignment Matching

| Step | Description |
|------|-------------|
| 1 | Hardware installation determines which channel the SMB position is physically attached to |
| 2 | Software assignment in SMB Config must match the hardware installation |
| 3 | Assignment determines which data appears in test results |

### Unassigning a Position

| Action | Method |
|--------|--------|
| Unassign position | Enter "0" as the channel number and save |
| Result | "NA" (Not Assigned) will be displayed for that position |

---

## Normal Screen Indication

On the **Normal Screen**, channels with SMB positions assigned will display an **asterisk (*)** in the channel box.

| Display | Meaning |
|---------|---------|
| Channel **without** asterisk | Standard channel, no SMB assigned |
| Channel **with** asterisk (*) | SMB position assigned to this channel |

**Relationship:**
[SMB Position] --assigned_to--> [Test Channel] --displays--> [Asterisk (*) on Normal Screen]

---

## SMB Interface Pin Configuration

In addition to the normal **4-wire battery interface** (current and voltage sense), each Smart Battery interface position has **4 additional pins**:

| Pin | Full Name | Function | Notes |
|-----|-----------|----------|-------|
| **Data** | SMB Data | Bidirectional data communication | Required |
| **Clock** | SMB Clock | Synchronization signal | Required |
| **Ground** | Signal Ground | Reference for communication | Tied to B- behind the interface |
| **Thermistor** | Temperature | Optional temperature sensing | Not used for battery presence detection |

**Relationship:**
[SMB Position] --provides--> [Data (DATA)] + [Clock (CLK)] + [Ground (GND)] + [Thermistor (THM)]

---

## Wiring Diagram Description (Page 481)

The manual provides a detailed wiring diagram showing how the Smart Battery is connected to the interface. This diagram shows two separate 4-wire connectors, though physical implementation is typically a single 8-wire connector per channel.

### Diagram Components

**Left Connector: TEST CH: 01**
- Label at top: "TEST CH: 01"
- Sub-labels: "MAX I" (left side), "MAX V" (right side)
- 4-pin connector block arranged in 2x2 grid:
  - Top row: B+ | B-
  - Bottom row: S+ | S-

**Right Connector: SMB CH: 01**
- Label at top: "SMB CH: 01"
- 4-pin connector block arranged in 2x2 grid:
  - Top row: THM | DATA
  - Bottom row: CLK | GND

### Wire Routing from Connectors to Device

The diagram shows wire routing from both connector blocks down to a "DEVICE UNDER TEST" block:

**TEST CH Connector Wires:**
| Wire Position | Color Code | Device Terminal |
|---------------|------------|-----------------|
| B+ (Battery Positive) | RED | + |
| B- (Battery Negative) | BLK | - |
| S+ (Sense Positive) | ORN (Orange) | (connected to +) |
| S- (Sense Negative) | BLK | (connected to -) |

**SMB CH Connector Wires:**
| Wire Position | Color Code | Device Terminal | Condition |
|---------------|------------|-----------------|-----------|
| GND (Ground) | GRY (Grey) | GND | Always connected |
| DATA | YEL (Yellow) | DATA | Always connected |
| CLK | BLK | CLK | Always connected |
| THM (Thermistor) | GRN (Green) | THM | IF USED (optional) |

**Device Under Test Terminal Labels:**
| Terminal | Connected To |
|----------|--------------|
| + | B+ (Red) and S+ (Orange) from TEST CH |
| - | B- (Black) and S- (Black) from TEST CH |
| THM (Thermistor) | GRY wire - IF USED |
| CLK (Clock) | BLK wire |
| GND (Ground) | GRN wire |
| DATA | YEL wire |

### Schematic ASCII Representation

```
┌─────────────────────┐       ┌─────────────────────┐
│   TEST CH: 01       │       │    SMB CH: 01       │
│MAX I ┌────┬────┐MAX V│       │   ┌────┬────┐      │
│      │ B+ │ B- │    │       │   │THM │DATA│      │
│      ├────┼────┤    │       │   ├────┼────┤      │
│      │ S+ │ S- │    │       │   │CLK │GND │      │
│      └────┴────┘    │       │   └────┴────┘      │
└───────┬──┬──┬──┬────┘       └─────┬──┬──┬──┬─────┘
        │  │  │  │                  │  │  │  │
       RED ORN BLK BLK             GRY YEL BLK GRN
        │  │  │  │                  │  │  │  │
        │  │  │  │                  │IF │  │  │
        │  │  │  │                  │U  │  │  │
        │  │  │  │                  │S  │  │  │
        │  │  │  │                  │E  │  │  │
        │  │  │  │                  │D  │  │  │
        ↓  ↓  ↓  ↓                  ↓  ↓  ↓  ↓
┌───────────────────────────────────────────────────┐
│           DEVICE UNDER TEST                       │
│                                                   │
│   ┌───┐       ┌───┐     ┌───┐  ┌───┐  ┌───┐ ┌───┐│
│   │ + │       │ - │     │THM│  │CLK│  │GND│ │DAT││
│   └───┘       └───┘     └───┘  └───┘  └───┘ └───┘│
└───────────────────────────────────────────────────┘
```

---

## Connector Physical Configuration

### Standard Configuration Options

| Option | Description |
|--------|-------------|
| **Two 4-wire connectors** | Separate TEST CH and SMB CH connectors (as shown in diagram) |
| **Single 8-wire connector** | Combined connector with all 8 signals |

> **Note (Page 480):** "This figure shows 2 separate, 4-wire connectors; however, it is more likely that you will find a single 8-wire connector for each channel. The interface pin out will be the same, however, the 8 Powerpole blocks will be in a single housing."

### Powerpole Connector Details

| Property | Value |
|----------|-------|
| Connector Type | Anderson Powerpole |
| Standard Configuration | 8 blocks in single housing |
| Pin arrangement | Same as diagram pinout |

---

## Complete Connection Table

### Combined 8-Wire Connection Summary

| Pin # | Signal | Color | Purpose | Connects To |
|-------|--------|-------|---------|-------------|
| 1 | B+ | RED | High current positive | Device + terminal |
| 2 | B- | BLK | High current negative | Device - terminal |
| 3 | S+ | ORN | Voltage sense positive | Device + terminal |
| 4 | S- | BLK | Voltage sense negative | Device - terminal |
| 5 | THM | GRY | Thermistor (optional) | Device THM terminal |
| 6 | DATA | YEL | SMB data line | Device DATA terminal |
| 7 | CLK | BLK | SMB clock line | Device CLK terminal |
| 8 | GND | GRN | Signal ground | Device GND terminal |

---

## Critical Notes

### Ground Connection

> **IMPORTANT:** The SMB GND signal is **tied to B- behind the interface**. This ensures common ground reference between the battery power circuit and communication signals.

**Relationship:**
[GND Pin] --internally_tied_to--> [B- Behind Interface] --ensures--> [Common Ground Reference]

### Thermistor Usage

> **Note (Page 481):** The Maccor system does **NOT** use the internal Active Smart Battery thermistor to determine battery presence. All positions are read regardless of thermistor connection.

---

## Auxiliary Input Limitation

**⚠️ CRITICAL WARNING (Page 480):**

> Any channel that interacts with an Active Smart Battery **CANNOT** have more than **8 Auxiliary inputs** assigned to it. If this occurs, the **9th Auxiliary Input will write information to the Active Smart Battery**.

| Constraint | Value |
|------------|-------|
| Maximum Auxiliary Inputs on SMB Channel | **8** |
| Result of exceeding limit | 9th input writes to SMB, causing data corruption |

**Relationship:**
[SMB-Enabled Channel] --limited_to--> [Maximum 8 Auxiliary Inputs]
[9th Auxiliary Input] --incorrectly_writes_to--> [Active Smart Battery] --causes--> [Data Corruption]

---

## Installation Verification Steps

1. **Physical Connection**
   - Verify all 8 wires securely connected
   - Check connector seating
   - Confirm correct color-to-terminal mapping

2. **Software Configuration**
   - Open [[Smart Battery Configuration]] via Maintenance tab
   - Assign SMB position to correct test channel
   - Save assignment

3. **Communication Verification**
   - Open [[Smart Battery Readings]] (Tools → SMB Details)
   - Select the assigned channel
   - Verify "Secs since last read" is approximately 2 seconds
   - Confirm all Status values show "OK"

4. **Header Read Test**
   - Click "Get Header" button
   - Verify header data is read successfully
   - All status values should remain "OK"

---

## Related Pages

- [[Smart Battery Support]]
- [[Active Smart Battery Interface]]
- [[Smart Battery Configuration]]
- [[Smart Battery Readings]]
- [[SMB Connector Pinout]]
- [[SMB Circuit Board]]
- [[System.ini Configuration]]
- [[Test Channel]]
- [[Auxiliary Inputs]]
- [[Maccor Advanced Features Overview]]
