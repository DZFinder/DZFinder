# Smart Battery Support (SMB)

The [[Maccor Automated Test System]] provides comprehensive support for testing Smart Batteries that comply with the [[System Management Bus (SMB)]] specification.

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 478-485 (Section 11.2)]

---

## Overview

Smart Batteries (or smart devices) contain an internal control circuit or chip that:
- Controls the charge and discharge environment
- Protects the device from excess charge or discharge current
- Monitors internal temperature
- Tracks energy flow (coulomb counting)
- Reports state of charge to host systems

**Key Relationship:**
[Smart Battery] --contains--> [Internal Control Circuit] --monitors--> [Current, Temperature, State of Charge] --communicates_via--> [SMB Interface]

---

## Smart Battery Types

Maccor differentiates between two types of smart batteries:

### 1. Passive Smart Batteries

| Characteristic | Description |
|----------------|-------------|
| **Control Type** | Internal charge/discharge controller protected |
| **Communication** | Limited or no external communication |
| **Protection** | Self-contained protection circuits |
| **Reference** | See manual page 121 for Passive Smart Batt section |

### 2. Active Smart Batteries

| Characteristic | Description |
|----------------|-------------|
| **Control Type** | Full SMB protocol compliance |
| **Communication** | Bidirectional SMB communication |
| **Intelligence** | Reports state of charge, life expectancy, load analysis |
| **Applications** | Cell phones, laptop computers, portable devices |
| **Standard** | Based on Duracell/Intel specifications |

**Relationship:**
[Active Smart Battery] --analyzes--> [Load Conditions] --determines--> [Peak Power Requirements] --estimates--> [Remaining Runtime]

---

## Smart Battery Interface Signals

In addition to standard current and sense lines, the Smart Battery interface includes:

| Signal | Function | Notes |
|--------|----------|-------|
| **Clock (CLK)** | SMB clock signal | Synchronizes data transfer |
| **Data (DATA)** | SMB data signal | Bidirectional communication |
| **Ground (GND)** | Signal ground | Tied to B- behind the interface |
| **Thermistor (THM)** | Temperature sensing | Optional |

**Signal Relationship:**
[Smart Battery] --connects_via--> [4-Wire Current Interface] + [4-Pin SMB Interface (CLK, DATA, GND, THM)]

---

## Maccor SMB Implementation

### Based on Duracell/Intel Specifications

Maccor has developed a Smart Battery interface for communicating with [[System Management Bus (SMB)]] compliant batteries.

### Protocol Emulation

The Maccor Battery Test software emulates a **modified Level 1 SBCharger**.

### Modifications from Standard Level 1 SBCharger

| Modification | Standard Behavior | Maccor Implementation |
|--------------|-------------------|----------------------|
| **Alarm Response** | Always responds to alarms | **Optionally activated** on individual-channel basis |
| **Default Alarm Response** | (Per spec) | **No response** (default, per Section E.23) |
| **Battery Presence Detection** | Uses internal thermistor | **All positions are read** (thermistor not used for presence) |

---

## Hardware Requirements

**CRITICAL:** Special [[SMB Circuit Board]] hardware is required for Smart Battery support.

- SMB module(s) must be physically installed in the system
- Each module provides multiple SMB positions
- Positions must be assigned to [[Test Channel]]s via software configuration

**Relationship:**
[SMB Support] --requires--> [SMB Circuit Board Hardware] --provides--> [SMB Positions] --assigned_to--> [Test Channels]

---

## Setup Overview

Setting up SMB support involves three main steps:

1. **Hardware Installation** - See [[Smart Battery Installation]]
2. **System.ini Configuration** - See [[Active Smart Battery Interface]]
3. **SMB Position Configuration** - See [[Smart Battery Configuration]]

**Setup Workflow:**
[Install SMB Hardware] --then--> [Configure System.ini] --then--> [Assign SMB Positions to Channels] --then--> [Configure SMB Registers]

---

## System.ini Configuration

The [[System.ini Configuration]] file must specify the number of SMB modules installed:

```ini
Smart_Battery_Boards=1
```

- Set value to the correct number of installed SMB boards
- Value of 0 disables SMB support
- See [[Active Smart Battery Interface]] for detailed setup steps

---

## Identifying SMB-Enabled Channels

On the **Normal Screen**, channels with SMB positions assigned will display an **asterisk (*)** in the channel box.

| Display | Meaning |
|---------|---------|
| Channel without * | Standard channel, no SMB |
| Channel with * | SMB position assigned |

---

## Auxiliary Input Limitation

**⚠️ CRITICAL WARNING:**

> Any channel that interacts with an Active Smart Battery **CANNOT** have more than **8 Auxiliary inputs** assigned to it. If this occurs, the **9th Auxiliary Input will write information to the Active Smart Battery**.

**Constraint Relationship:**
[SMB-Enabled Channel] --limited_to--> [8 Auxiliary Inputs Maximum]
[9th Auxiliary Input] --incorrectly_writes_to--> [Active Smart Battery] --causes--> [Data Corruption/Errors]

---

## Device Address

For SMB-compliant batteries following the System Management Bus Specification:

| Parameter | Value |
|-----------|-------|
| **Device Address** | `0x16` |

This is the standard SMB battery address per the specification.

---

## Related Feature Pages

| Feature | Manual Page |
|---------|-------------|
| [[Passive Smart Battery]] | 121 |
| [[Smart Battery Configuration]] (Maintenance Tab) | 91 |
| [[Start Dialog]] | 76 |
| [[Subroutines]] | 149 |
| [[Waveforms]] | 523 |

---

## Related Pages

- [[Active Smart Battery Interface]]
- [[Smart Battery Installation]]
- [[Smart Battery Configuration]]
- [[SMB Connector Pinout]]
- [[System.ini Configuration]]
- [[SMB Circuit Board]]
- [[System Management Bus (SMB)]]
- [[Test Channel]]
- [[Maccor Advanced Features Overview]]
- [[Auxiliary Inputs]]

