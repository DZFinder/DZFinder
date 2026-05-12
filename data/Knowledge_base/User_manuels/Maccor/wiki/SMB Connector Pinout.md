# SMB Connector Pinout

Detailed pin configuration for the [[Smart Battery]] interface connectors on the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 481 - Wiring Diagram]

---

## Overview

Each SMB channel position provides two logical connector groups:
1. **TEST CH: XX** - Standard 4-wire battery test interface
2. **SMB CH: XX** - 4-wire SMB communication interface

These may be physically presented as separate connectors or a combined 8-wire connector.

---

## TEST CH Connector (4-Wire Battery Interface)

Standard Kelvin (4-wire) connection for battery current and voltage sensing.

| Pin Position | Label | Full Name | Color | Function |
|--------------|-------|-----------|-------|----------|
| Top-Left | B+ | Battery Positive | RED | High-current positive terminal |
| Top-Right | B- | Battery Negative | BLK | High-current negative terminal |
| Bottom-Left | S+ | Sense Positive | BLK | Voltage sense positive |
| Bottom-Right | S- | Sense Negative | BLK | Voltage sense negative |

### Connector Layout (TEST CH)

```
┌─────────────────────────┐
│  TEST CH: 01            │
│  MAX I ┌────┬────┐ MAX V│
│        │ B+ │ B- │      │
│        ├────┼────┤      │
│        │ S+ │ S- │      │
│        └────┴────┘      │
└─────────────────────────┘
     (RED) (BLK)(BLK)(BLK)
```

---

## SMB CH Connector (4-Wire SMB Interface)

System Management Bus communication interface for smart battery data exchange.

| Pin Position | Label | Full Name | Color | Function |
|--------------|-------|-----------|-------|----------|
| Top-Left | THM | Thermistor | BLK | Temperature sensing (OPTIONAL) |
| Top-Right | DATA | SMB Data | GRN | Bidirectional data line |
| Bottom-Left | CLK | SMB Clock | BLK | Clock signal for synchronization |
| Bottom-Right | GND | Ground | GRN | Signal ground (tied to B-) |

### Connector Layout (SMB CH)

```
┌─────────────────────────┐
│  SMB CH: 01             │
│        ┌────┬────┐      │
│        │THM │DATA│      │
│        ├────┼────┤      │
│        │CLK │GND │      │
│        └────┴────┘      │
└─────────────────────────┘
     (BLK) (GRN)(BLK)(GRN)
```

---

## Combined 8-Wire Connector Layout

When using a single 8-wire housing:

```
┌───────────────────────────────────────┐
│           8-WIRE COMBINED             │
│  ┌────┬────┬────┬────┬────┬────┬────┬────┐  │
│  │ B+ │ B- │ S+ │ S- │THM │DATA│CLK │GND │  │
│  └────┴────┴────┴────┴────┴────┴────┴────┘  │
│  (RED)(BLK)(BLK)(BLK)(BLK)(GRN)(BLK)(GRN)   │
└───────────────────────────────────────┘
    ←── TEST CH ──→ ←──── SMB CH ────→
```

---

## Wire Color Reference

| Color | Abbreviation | Signals Using This Color |
|-------|--------------|--------------------------|
| Red | RED | B+ (Battery Positive) |
| Black | BLK | B-, S+, S-, THM, CLK |
| Green | GRN | DATA, GND |
| Orange | ORN | (Not used in standard config) |
| Grey | GRY | (Not used in standard config) |
| Yellow | YEL | (Not used in standard config) |

---

## Signal Descriptions

### Battery Interface Signals

| Signal | Type | Description |
|--------|------|-------------|
| **B+** | Power | High-current battery positive; carries charge/discharge current |
| **B-** | Power | High-current battery negative; carries charge/discharge current |
| **S+** | Sense | Voltage sense positive; connected at battery terminal for accurate voltage measurement |
| **S-** | Sense | Voltage sense negative; connected at battery terminal for accurate voltage measurement |

### SMB Interface Signals

| Signal | Type | Description |
|--------|------|-------------|
| **THM** | Analog (Optional) | Thermistor input for battery temperature monitoring |
| **DATA** | Digital | Bidirectional SMB data line; carries command and response data |
| **CLK** | Digital | SMB clock signal; master-generated timing reference |
| **GND** | Reference | Signal ground; **internally tied to B-** behind the interface |

---

## Critical Notes

### Ground Connection
> **GND is tied to B- behind the interface**
> 
> The SMB signal ground is internally connected to the battery negative terminal. This ensures a common reference between the battery and communication signals.

### Thermistor Usage
> **THM is optional**
> 
> The thermistor pin is available for temperature sensing but is not required for basic SMB communication. The Maccor system does not use the internal Active Smart Battery thermistor to determine battery presence.

---

## Connection to Device Under Test

### Device Terminal Mapping

| Device Terminal | Maccor Connection |
|-----------------|-------------------|
| Battery + | TEST CH: B+ and S+ |
| Battery - | TEST CH: B- and S- |
| SMB Clock | SMB CH: CLK |
| SMB Data | SMB CH: DATA |
| SMB Ground | SMB CH: GND |
| Thermistor (if used) | SMB CH: THM |

### Relationship Diagram

```
[Device Under Test]
    │
    ├── [+] ←────────────── [B+] + [S+] (Red + Black)
    │
    ├── [-] ←────────────── [B-] + [S-] (Black + Black)
    │
    ├── [CLK] ←──────────── [CLK] (Black)
    │
    ├── [DATA] ←─────────── [DATA] (Green)
    │
    ├── [GND] ←──────────── [GND] (Green)
    │
    └── [THM] ←──────────── [THM] (Black) [Optional]
```

---

## Powerpole Connector Information

| Specification | Value |
|---------------|-------|
| Connector Type | Anderson Powerpole |
| Housing Options | 4-block or 8-block |
| Standard Configuration | 8 Powerpole blocks per channel |

---

## Troubleshooting

| Symptom | Possible Cause | Check |
|---------|----------------|-------|
| No SMB communication | CLK or DATA disconnected | Verify pin connections |
| Erratic readings | GND floating | Ensure GND connected to device |
| Voltage measurement error | S+ or S- disconnected | Verify sense wire connections |
| No current flow | B+ or B- disconnected | Check power wire connections |
| Temperature not reading | THM not connected | Connect thermistor if required |

---

## Related Pages

- [[Smart Battery Installation]]
- [[Smart Battery Support]]
- [[Smart Battery Configuration]]
- [[SMB Circuit Board]]
- [[Test Channel]]
- [[System Management Bus (SMB)]]

