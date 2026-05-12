# Maccor Automated Test System Wiki - Index

This is the central catalog for the Maccor Battery Test System knowledge base.

---

## Core Pages

### Environmental Chamber Integration
- [[Vötsch Environmental Chamber Integration]] - Type 23 Vötsch S!MCOM controller configuration

### Advanced Features
- [[Maccor Advanced Features Overview]] - Overview of advanced and specialized test system features
- [[Regimes]] - Automatic sequential test procedure execution
- [[Regime Editor]] - Tool for creating and editing regime files

### Smart Battery (SMB) Support
- [[Smart Battery Support]] - SMB interface overview for intelligent battery testing
- [[Active Smart Battery Interface]] - Setup and configuration for SMB compliant batteries
- [[Smart Battery Installation]] - Hardware installation and wiring for SMB
- [[Smart Battery Configuration]] - Software configuration for SMB positions and registers
- [[Smart Battery Readings]] - Real-time SMB data monitoring (SMB Details screen)
- [[SMB Register Map]] - Complete register addresses, types, and display formats
- [[SMB End Conditions]] - Using SMB registers as test step end conditions (alarm bits, status bits, error codes)
- [[SMB Status Word]] - **NEW** - Complete 16-bit status word structure (Alarm Bits, Status Bits, Error Codes)
- [[SMB Connector Pinout]] - Pin configuration for SMB interface

### Waveform Features
- [[Waveform Conversion]] - Converting waveform files to MWF format using ConvertWF.exe

### LabView Integration
- [[LabView Integration]] - National Instruments LabView interface via ActiveX
- [[MaccorControl Open Method]] - Initialize ActiveX connection
- [[MaccorControl Close Method]] - Terminate ActiveX connection
- [[MaccorControl GetValue Method]] - Read channel voltage, current, mode, state
- [[MaccorControl SetValue Method]] - Set channel mode, range, and setpoint

### Remote Control & Automation
- [[File Based Remote Control]] - Control Maccor via instruction files for automation integration

### Configuration Files
- [[System.ini Configuration]] - System configuration file settings and parameters

### Hardware Components
- [[SMB Circuit Board]] - Smart Battery interface hardware module

### Data and Codes
- [[Column Labels and Codes]] - Test data column labels for View Data screen

---

## Quick Reference Tables

### SMB Register Quick Lookup

| Address (Hex) | Address (Dec) | Register | Format |
|---------------|---------------|----------|--------|
| 0x01 | 1 | RemainingCapacityAlarm | Unsigned |
| 0x08 | 8 | Temperature | Celsius |
| 0x09 | 9 | Voltage | Float2UD1000 |
| 0x0A | 10 | Current | Float2SD1000 |
| 0x0D | 13 | RelativeStateOfCharge | Unsigned |
| 0x0F | 15 | RemainingCapacity | Unsigned |

See [[SMB Register Map]] for complete reference.

### SMB Alarm Bits Quick Reference

| Bit | Alarm |
|-----|-------|
| 15 | OVER_CHARGED_ALARM |
| 14 | TERMINATE_CHARGE_ALARM |
| 12 | OVER_TEMP_ALARM |
| 11 | TERMINATE_DISCHARGE_ALARM |
| 9 | REMAINING_CAPACITY_ALARM |
| 8 | REMAINING_TIME_ALARM |

See [[SMB Status Word]] and [[SMB End Conditions]] for complete reference.

### SMB Status Bits Quick Reference

| Bit | Status |
|-----|--------|
| 7 | INITIALIZED |
| 6 | DISCHARGING |
| 5 | FULLY_CHARGED |
| 4 | FULLY_DISCHARGED |

See [[SMB Status Word]] for complete reference.

### SMB Error Codes Quick Reference

| Code | Binary | Error |
|------|--------|-------|
| 0 | 0000 | OK |
| 1 | 0001 | BUSY |
| 2 | 0010 | RESERVED_COMMAND |
| 3 | 0011 | UNSUPPORTED_COMMAND |
| 4 | 0100 | ACCESS_DENIED |
| 5 | 0101 | OVERFLOW/UNDERFLOW |
| 6 | 0110 | BADSIZE |
| 7 | 0111 | UNKNOWN_ERROR |

See [[SMB Status Word]] for complete reference.

### System.ini Quick Reference

| Parameter | Example Value | Purpose |
|-----------|---------------|---------|
| `Environmental_Chamber` | 23 | Chamber type (23=Vötsch) |
| `Environmental_Chamber_Use_IP` | 1 | Enable IP mode |
| `Environmental_Chamber_IP` | 192.168.1.100 | Base IP address |
| `Environmental_Chamber_Port` | 7778 | TCP port |
| `Smart_Battery_Boards` | 1 | Number of SMB modules |

See [[System.ini Configuration]] for complete reference.

---

## Page Status Log

| Page | Status | Last Updated |
|------|--------|--------------|
| Vötsch Environmental Chamber Integration | Created | Initial Ingest |
| Maccor Advanced Features Overview | Updated | Second Ingest |
| Regimes | Created | Initial Ingest |
| Regime Editor | Created | Initial Ingest |
| Smart Battery Support | Created | Initial Ingest |
| Active Smart Battery Interface | Created | Initial Ingest |
| Smart Battery Installation | **Updated** | Fourth Ingest |
| Smart Battery Configuration | Created | Third Ingest |
| Smart Battery Readings | Created | Third Ingest |
| SMB Register Map | Created | Third Ingest |
| SMB End Conditions | Created | Third Ingest |
| SMB Status Word | **Created** | Fourth Ingest |
| SMB Connector Pinout | Created | Initial Ingest |
| System.ini Configuration | **Updated** | Fourth Ingest |
| Waveform Conversion | Created | Second Ingest |
| LabView Integration | Created | Second Ingest |
| MaccorControl Open Method | Created | Second Ingest |
| MaccorControl Close Method | Created | Second Ingest |
| MaccorControl GetValue Method | Created | Second Ingest |
| MaccorControl SetValue Method | Created | Second Ingest |
| File Based Remote Control | Created | Second Ingest |
| Column Labels and Codes | Created | Second Ingest |

---

*This index is automatically maintained. See [[log]] for change history.*
