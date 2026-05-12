# Column Labels and Codes

Reference for test data column labels available on the [[View Data]] screen in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 535 (Section 12.1)]

---

## Overview

The [[View Data]] screen displays test data in columnar format. The specific columns available depend on:
- The capabilities of the test system generating the data
- The type of test being performed

---

## Standard Column Labels

The following is the complete list of test column labels that are possible on the [[View Data]] screen:

### Timing and Identification Columns

| Column Label | Description | Category |
|--------------|-------------|----------|
| `Rec` | Record number | Identification |
| `Cycle` | Cycle number | Identification |
| `Step` | Step number within test procedure | Identification |
| `Test Time` | Total elapsed test time | Timing |
| `Step Time` | Time elapsed within current step | Timing |
| `DPt Time` | Data point time | Timing |

### Electrical Measurement Columns

| Column Label | Description | Units | Category |
|--------------|-------------|-------|----------|
| `Amp Hrs` | Cumulative amp-hours | Ah | Capacity |
| `Watt Hrs` | Cumulative watt-hours | Wh | Energy |
| `Amps` | Current measurement | A | Electrical |
| `Voltage` | Voltage measurement | V | Electrical |
| `ACImp/Ohms` | AC impedance measurement | Ω | Impedance |

### Status Columns

| Column Label | Description | Category |
|--------------|-------------|----------|
| `Md` | Mode code | Status |
| `Es` | End status/Event status | Status |

### Smart Battery / BMS Columns

| Column Label | Description | Category |
|--------------|-------------|----------|
| `RemCapAl` | Remaining Capacity Alarm | [[Smart Battery]] |
| `RemTimAl` | Remaining Time Alarm | [[Smart Battery]] |
| `Cap` | Capacity | [[Smart Battery]] |
| `Chr` | Charge | [[Smart Battery]] |
| `PB` | Pack Battery | [[Smart Battery]] |
| `CCE` | Charging Current Error | [[Smart Battery]] |
| `Con` | Condition | [[Smart Battery]] |
| `PBS` | Pack Battery Status | [[Smart Battery]] |
| `ICC` | Internal Charge Current | [[Smart Battery]] |
| `Battery Mode` | Smart Battery operating mode | [[Smart Battery]] |

---

## Column Availability

**Note:** Not all columns are available for all tests. Column availability depends on:

1. **System Capabilities:**
   - Basic channels may not have impedance measurement
   - [[Smart Battery Support]] columns require [[SMB Circuit Board]]

2. **Test Type:**
   - Standard charge/discharge tests show basic columns
   - [[Smart Battery]] tests show additional SMB data columns
   - Impedance tests show ACImp/Ohms column

3. **Configuration:**
   - Data recording settings in [[Build Test]]
   - Column selection in [[View Data]] settings

---

## Column Data Relationships

```
[Rec] --identifies--> [Data Record] --contains--> [All Other Columns]
[Cycle] --groups--> [Multiple Steps] --within--> [Test Procedure]
[Step] --references--> [Test Procedure Step] --defined_in--> [[Build Test]]
[Test Time] --accumulates--> [Total Duration] --since--> [Test Start]
[Step Time] --resets--> [Each Step Change]
```

---

## Smart Battery Column Details

These columns are available when testing [[Smart Battery]] compliant batteries with the [[SMB Circuit Board]] installed:

| Column | SMB Register | Description |
|--------|--------------|-------------|
| `RemCapAl` | RemainingCapacityAlarm | Low capacity warning threshold |
| `RemTimAl` | RemainingTimeAlarm | Low remaining time warning |
| `Cap` | Capacity | Battery capacity value |
| `Chr` | ChargingCurrent | Target charging current |
| `Battery Mode` | BatteryMode | Operating mode flags |
| `PBS` | PackStatus | Pack-level status bits |

For complete [[Smart Battery]] register information, see [[Smart Battery Support]] and [[Active Smart Battery Interface]].

---

## Mode (Md) Column Values

The `Md` column displays the operating mode. Common values include:

| Value | Mode |
|-------|------|
| C | Charge |
| D | Discharge |
| R | Rest |

For detailed mode codes, see [[Test Channel Modes]].

---

## End Status (Es) Column Values

The `Es` column indicates how a step ended or current event status.

For detailed end status codes, see [[End Status Codes]].

---

## Data Export Considerations

When exporting data for analysis:

1. **All columns** may be exported regardless of display
2. **Column order** follows the list above
3. **Empty columns** may contain null/zero values
4. **Time columns** may be in different formats (seconds, HH:MM:SS)

---

## Related Pages

- [[View Data]]
- [[Test Data Files]]
- [[Build Test]]
- [[Smart Battery Support]]
- [[Test Channel Modes]]
- [[End Status Codes]]
- [[Data Export]]
- [[Maccor Advanced Features Overview]]
