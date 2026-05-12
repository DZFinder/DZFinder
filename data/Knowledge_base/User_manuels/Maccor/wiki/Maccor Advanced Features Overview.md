# Maccor Advanced Features Overview

Overview of advanced and specialized features available in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 476-477, 526-535 (Section 11)]

---

## Overview

The Maccor test system includes several advanced and specialized features that extend beyond basic battery testing capabilities. These features may require:

- Special [[Maccor Hardware]]
- Third-party software integration
- Specific user knowledge and expertise

**Important Note:** Documentation for third-party software interfaces is limited to Maccor's integration points. Users are expected to be fully capable with the third-party software and comfortable with general operation of the [[Maccor Battery Test System]].

---

## Advanced Features List

| Feature | Description | Manual Section | Wiki Page |
|---------|-------------|----------------|-----------|
| [[Regimes]] | Automatic sequential execution of test procedures | 11.1 | [[Regimes]] |
| [[Smart Battery Support]] | SMB interface for intelligent batteries | 11.2 | [[Smart Battery Support]] |
| [[Functions]] | Advanced test functions | 11.3 | (Pending) |
| [[User DLLs]] | Custom dynamic link library integration | 11.4.1 | (Pending) |
| [[Waveform Conversion]] | Convert waveform files to MWF format | 11.4.2 | [[Waveform Conversion]] |
| [[LabView Integration]] | National Instruments LabView interface | 11.5 | [[LabView Integration]] |
| [[CAN Bus Interface]] | Controller Area Network support | 11.6 | (Placeholder in manual) |
| [[File Based Remote Control]] | Automation via instruction files | 11.7 | [[File Based Remote Control]] |

---

## Feature Dependencies

### Hardware Requirements
- [Advanced Features] --may_require--> [Special Maccor Hardware]
- [Smart Battery Support] --requires--> [[SMB Circuit Board]]
- [CAN Bus Interface] --requires--> [CAN Hardware Module]

### Software Requirements
- [[LabView Integration]] --requires--> [[National Instruments LabView]]
- [[LabView Integration]] --requires--> [[MaccorActiveX DLL]] (v2.8.435+)
- [User DLLs] --requires--> [Custom DLL Development]

### Configuration Requirements
- [Regimes] --requires--> [[System.ini Configuration]] --setting--> [Regime Feature Enabled]
- [Smart Battery] --requires--> [[System.ini Configuration]] --setting--> [Smart_Battery_Boards > 0]

---

## Feature Relationship Map

```
[Maccor Test System]
    |
    +--[Advanced Features]
    |      |
    |      +--[Regimes] --extends--> [Test Procedures]
    |      |
    |      +--[Smart Battery Support] --enables--> [SMB Communication]
    |      |      |
    |      |      +--[Active Smart Battery] --uses--> [Level 1 SBCharger Protocol]
    |      |      |
    |      |      +--[Passive Smart Battery] --uses--> [Internal Controller]
    |      |
    |      +--[Waveforms]
    |      |      |
    |      |      +--[Waveform Conversion] --converts--> [External Formats to MWF]
    |      |      |
    |      |      +--[FastWave] --uses--> [MWF Files]
    |      |
    |      +--[Functions] --extends--> [Test Step Capabilities]
    |      |
    |      +--[User DLLs] --enables--> [Custom Logic]
    |      |
    |      +--[External Control]
    |             |
    |             +--[LabView Integration] --via--> [ActiveX/MaccorActiveX.dll]
    |             |
    |             +--[File Based Remote Control] --via--> [C:\Maccor\RemoteCtrl]
    |             |
    |             +--[CAN] --enables--> [Vehicle Bus Communication]
```

---

## External Control Interfaces

The [[Maccor Automated Test System]] supports multiple methods of external control:

### LabView ActiveX Interface

| Property | Details |
|----------|---------|
| Interface Type | [[ActiveX]] DLL |
| DLL Location | `C:\Maccor\MaccorActiveX.dll` |
| Min. Version | 2.8.435 |
| Operations | Read voltage/current, Set mode/value |
| Update Rate | ~1 second |
| Data Recording | **None** - User must implement |

See: [[LabView Integration]], [[MaccorControl SetValue Method]], [[MaccorControl GetValue Method]]

### File Based Remote Control

| Property | Details |
|----------|---------|
| Interface Type | File-based instruction files |
| Directory | `C:\Maccor\RemoteCtrl` |
| Check Interval | 1 second |
| Operations | Start, Suspend, Resume, Clear, Reset |
| Error Handling | RemError.nnn file generated on failure |

See: [[File Based Remote Control]]

---

## Prerequisites for Advanced Features

Before using any advanced feature, ensure:

1. **System Compatibility:** Verify your Maccor system hardware supports the feature
2. **Software Version:** Confirm software version compatibility (e.g., v2.8.435+ for LabView)
3. **Configuration:** Proper [[System.ini Configuration]] settings are in place
4. **Training:** Operator has received appropriate training
5. **Third-Party Software:** If required, third-party software is properly installed and licensed

---

## Safety Considerations

> **WARNING:** When using external control interfaces:
> - [[LabView Integration]] runs in passive mode with **no automatic safety limits**
> - [[File Based Remote Control]] can be triggered remotely - **never share the RemoteCtrl directory**
> - Always implement appropriate safety checks in external control applications

---

## Data and Codes Reference

For understanding test data output, see:
- [[Column Labels and Codes]] - Complete list of data columns in [[View Data]]

---

## Related Pages

- [[Regimes]]
- [[Smart Battery Support]]
- [[System.ini Configuration]]
- [[Maccor Battery Test System]]
- [[Waveform Conversion]]
- [[User DLLs]]
- [[LabView Integration]]
- [[MaccorControl Open Method]]
- [[MaccorControl Close Method]]
- [[MaccorControl GetValue Method]]
- [[MaccorControl SetValue Method]]
- [[File Based Remote Control]]
- [[CAN Bus Interface]]
- [[Functions]]
- [[Column Labels and Codes]]
