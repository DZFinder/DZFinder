# Regimes

Regimes is an advanced feature where a [[Test Channel]] automatically executes a sequence of [[Test Procedures]] in order.

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 477-478 (Section 11.1)]

---

## Overview

A regime is essentially a playlist of test procedures that execute sequentially on a single test channel. The regime file is a simple text file that lists existing test procedures to be run in order.

### Key Characteristics

| Property | Description |
|----------|-------------|
| **File Extension** | `*.MRF` (Maccor Regime File) |
| **File Format** | Plain text file |
| **Content** | One procedure name per line |
| **Execution** | Sequential, automatic |
| **Data Output** | Separate data file per procedure |

**Relationship:**
[Regime File (*.MRF)] --contains--> [Test Procedure Names] --executes_on--> [Test Channel] --generates--> [Multiple Data Files]

---

## Data File Naming Convention

When a regime runs, each test procedure in the regime creates its own data file with a specific naming pattern:

### Naming Pattern
```
FNAME_XXX.YYY
```

Where:
- `FNAME` = User-specified base file name
- `XXX` = Procedure sequence number (000, 001, 002, etc.)
- `YYY` = Channel number (e.g., 004 for channel 4)

### Example Data Files

For a regime started on channel 4 with filename "FNAME":

| Procedure Order | Data File Name |
|-----------------|----------------|
| 1st procedure | FNAME_000.004 |
| 2nd procedure | FNAME_001.004 |
| 3rd procedure | FNAME_002.004 |
| Nth procedure | FNAME_(N-1).004 |

---

## Reasons to Use Regimes

### 1. Limit Data File Size

**Problem:** Lengthy tests or tests generating huge amounts of data create very large data files.

**Solution:** Split the test procedure into multiple smaller procedures in a regime file.

**Benefit:** Result data is equally split into multiple smaller, more manageable data files.

**Relationship:**
[Large Test] --split_into--> [Multiple Procedures] --via--> [Regime File] --produces--> [Multiple Smaller Data Files]

### 2. Allow More Test Steps

**Problem:** A normal [[Test Procedure]] is limited to **127 steps maximum**.

**Solution:** Use a regime file to chain multiple procedures together.

**Benefit:** Unlimited total steps across all procedures in the regime.

**Alternative Methods:**
- [[Subroutines]] (see manual page 149)
- [[Waveforms]] in some cases (see manual page 523)

**Relationship:**
[Single Procedure] --limited_to--> [127 Steps]
[Regime File] --chains--> [Multiple Procedures] --bypasses--> [127 Step Limit]

---

## Enabling Regimes

Regimes must be enabled in the [[System.ini Configuration]] file before use.

### Configuration Steps

1. Exit the Maccor Battery Test System software
2. Navigate to the [[System.ini Configuration]] file
3. Enable the regime feature (see System.ini section, manual page 471)
4. Save the file
5. Restart the Maccor software

---

## Starting a Regime

1. Regimes appear in the [[Start Dialog]] alongside normal test procedures
2. Regimes are visually distinguished by their procedure comment being **clearly marked as a regime file**
3. Start a regime the same way you start a normal test procedure
4. Each procedure in the regime executes automatically in sequence

**Workflow:**
[User] --selects--> [Regime in Start Dialog] --starts_on--> [Test Channel] --executes--> [Procedure 1] --then--> [Procedure 2] --then--> [...] --until--> [Last Procedure]

---

## Regime File Structure

### Example Regime File Content (Pulse_Charge.MRF)

Based on the screenshot from the manual (Page 478):

```
0000crashtest.000
C1-0%.000
P1-0%.000
C2-75%.000
P2-75%.000
```

| Line # | Procedure Name | Description |
|--------|----------------|-------------|
| 1 | 0000crashtest.000 | Modifide to crash controller board |
| 2 | C1-0%.000 | (No description shown) |
| 3 | P1-0%.000 | (No description shown) |
| 4 | C2-75%.000 | (No description shown) |
| 5 | P2-75%.000 | (No description shown) |

---

## Creating and Editing Regimes

Use the [[Regime Editor]] tool to create and manage regime files.

**Access Path:**
```
Main Test Screen → Tools → Edit Regimes
```

See [[Regime Editor]] for detailed instructions.

---

## Limitations and Considerations

| Consideration | Details |
|---------------|---------|
| **Procedure Dependency** | All procedures listed in the regime must exist |
| **Channel Availability** | Test channel must be available to start |
| **Data Management** | Multiple data files generated may require organization |
| **Error Handling** | Behavior on procedure failure (see advanced documentation) |

---

## Related Pages

- [[Regime Editor]]
- [[Test Procedures]]
- [[Test Channel]]
- [[System.ini Configuration]]
- [[Subroutines]]
- [[Waveforms]]
- [[Start Dialog]]
- [[Maccor Advanced Features Overview]]

