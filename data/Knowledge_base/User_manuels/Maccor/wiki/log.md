# Wiki Change Log

Chronological, append-only record of all source ingestion and page updates.

---

## [Initial Ingest] Ingest | Maccor_Help_Manual_Advanced_Features.pdf (Pages 1-10 of 60)

**Source:** Maccor Automated Test System Help Manual, © 2011 Maccor, Inc  
**Pages Processed:** 476-485 (PDF pages 1-10)  
**Sections Covered:**
- Section 10.3.2: Type 22 Maccor details (placeholder only)
- Section 10.3.3: Type 23 Vötsch details
- Section 11: Advanced features overview
- Section 11.1: Regimes
- Section 11.1.1: Regime editor
- Section 11.2: Smart Battery (SMB) support
- Section 11.2.1: Setting up system for Active Smart Battery (SMB) Interface
- Section 11.2.2: Smart Battery (SMB) Installation
- Section 11.2.3: Smart Battery Configuration

**Pages Created:**
- [[index]] - Central wiki index
- [[Vötsch Environmental Chamber Integration]]
- [[Maccor Advanced Features Overview]]
- [[Regimes]]
- [[Regime Editor]]
- [[Smart Battery Support]]
- [[Active Smart Battery Interface]]
- [[Smart Battery Installation]]
- [[Smart Battery Configuration]]
- [[System.ini Configuration]]
- [[SMB Connector Pinout]]

**Relationships Extracted:**
- [Vötsch S!MCOM Controller] --uses_protocol--> [J-Bus TCP/IP]
- [System.ini] --configures--> [Environmental Chamber]
- [Regime File] --contains--> [Test Procedures] --generates--> [Data Files]
- [Smart Battery] --communicates_via--> [SMB Interface] --requires--> [Special Hardware]
- [SMB Position] --assigned_to--> [Test Channel]
- [SMB Connector] --contains--> [Clock, Data, Ground, Thermistor Pins]

---

## [Second Ingest] Ingest | Maccor_Help_Manual_Advanced_Features.pdf (Pages 51-60 of 60)

**Source:** Maccor Automated Test System Help Manual, © 2011 Maccor, Inc  
**Pages Processed:** 526-535 (PDF pages 51-60)  
**Sections Covered:**
- Section 11.4.2: Conversion of other formats (ConvertWF.exe)
- Section 11.5: LabView
- Section 11.5.1: LabView setup
- Section 11.5.2: Example
- Section 11.5.3: Open
- Section 11.5.4: Close
- Section 11.5.5: GetValue
- Section 11.5.6: SetValue
- Section 11.6: CAN (placeholder only - "Enter topic text here")
- Section 11.6.1: CAN details (placeholder only)
- Section 11.7: File based remote control
- Section 11.7.1: File description
- Section 12: Codes
- Section 12.1: Column Labels

**Pages Created:**
- [[Waveform Conversion]] - ConvertWF.exe utility for MWF file conversion
- [[LabView Integration]] - National Instruments LabView ActiveX interface
- [[MaccorControl Open Method]] - ActiveX Open method reference
- [[MaccorControl Close Method]] - ActiveX Close method reference
- [[MaccorControl GetValue Method]] - ActiveX GetValue method reference with full mode/state codes
- [[MaccorControl SetValue Method]] - ActiveX SetValue method reference with full error codes
- [[File Based Remote Control]] - Automation via instruction files in C:\Maccor\RemoteCtrl
- [[Column Labels and Codes]] - Test data column labels for View Data screen

**Pages Updated:**
- [[index]] - Added new pages to catalog
- [[Maccor Advanced Features Overview]] - Already contained references to new sections

**Relationships Extracted:**
- [ConvertWF.exe] --converts--> [Input File] --to--> [MWF Format]
- [Value Scale] --multiplies--> [Input Setpoints]
- [Compression Option] --merges--> [Consecutive Steps]
- [LabView Program] --calls--> [MaccorActiveX.dll] --controls--> [Test Channel]
- [MaccorActiveX.dll] --located_at--> [C:\Maccor\MaccorActiveX.dll]
- [Open Method] --initializes--> [ActiveX Connection]
- [SetValue Method] --configures--> [Test Channel] --sets--> [Mode, Range, Value]
- [GetValue Method] --reads--> [Test Channel] --returns--> [Voltage, Current, Mode, State]
- [Close Method] --terminates--> [ActiveX Connection]
- [RemStart.nnn] --triggers--> [Start Test Operation]
- [RemSuspend.nnn] --triggers--> [Suspend Operation]
- [RemResume.nnn] --triggers--> [Resume Operation]
- [RemClear.nnn] --triggers--> [Clear Operation]
- [RemReset.nnn] --triggers--> [Reset Operation]
- [Failed Operation] --generates--> [RemError.nnn] --blocks--> [New Remote Start]

**Key Technical Details Extracted:**

### ConvertWF Supported File Types:
- 2 TAB columns, 1 header line
- 3rd column, COMMA columns, no header
- 2 TAB columns, no header line

### LabView ActiveX Interface:
- DLL: MaccorActiveX.dll at C:\Maccor\
- Library: MaccorActiveX Library Version 1.0
- Object: MaccorControl (MaccorActiveX.MaccorControl)
- Requires: Maccor software v2.8.435+
- Update Rate: ~1 second

### GetValue Mode Codes (U8):
- 0: Available, 1: Charge, 2: Discharge, 4: Rest
- 29: Problem, 30: Suspended, 31: Complete

### GetValue State Codes (U8):
- 0: Available, 1: Selected, 2: Active, 3: Suspended
- 4: Completed, 5: Problem, 6: Not/Avl, 7: Reset
- 8: Start, 9: PWR Fail, 10: No Cntllr, 11: ShutDown
- 12: Starting, 13: Blocked, 14: Waiting, 15: FRA
- 16: Rem Maint, 17: Bad n COM, 18: N/A

### SetValue Mode Codes (U8):
- 0: Constant unregulated current (DO NOT USE)
- 1: Constant current, 2: Constant voltage
- 3: Constant power, 4: Constant resistance
- 5: ECC (External Charge Controller)
- 6: ELC (External Load Controller)

### SetValue Error Codes (U32):
- 0: Successful
- 1: Cannot create form
- 2: Cannot close form
- 3: Form not created
- 4: Could not create shared memory
- 5: Could not close shared memory
- 6: Illegal channel
- 7: Channel not available
- 8: Must be OFF before shifting between charge and discharge
- 9: Illegal range
- 10: Illegal mode
- 11: Must be off before mode change
- 12: Value out of range
- 13: Negative value

### Remote Control Files:
- Directory: C:\Maccor\RemoteCtrl
- Check Interval: 1 second
- RemStart.nnn: INI format with [StartData] section
- RemSuspend/Resume/Clear/Reset.nnn: Empty files, presence triggers action
- RemError.nnn: Generated on failure, blocks new remote starts

### Column Labels for View Data:
- Timing: Rec, Cycle, Step, Test Time, Step Time, DPt Time
- Electrical: Amp Hrs, Watt Hrs, Amps, Voltage, ACImp/Ohms
- Status: Md, Es
- Smart Battery: RemCapAl, RemTimAl, Cap, Chr, PB, CCE, Con, PBS, ICC, Battery Mode

**Safety Warnings Noted:**
- Remote control directory should NEVER be generally shared
- No test procedure runs in LabView passive mode - program must implement safety
- SetValue Mode 0 (unregulated current) should NOT be used

---
