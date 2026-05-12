# MaccorControl Open Method

Detailed reference for the `Open` method of the [[MaccorActiveX]] interface used in [[LabView Integration]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 530 (Section 11.5.3)]

---

## Overview

The `Open` method initializes the connection between [[LabView]] and the [[Maccor Automated Test System]] via the [[MaccorActiveX DLL]].

---

## Method Signature

**Node Name:** `MaccorControl Open`

---

## Inputs

**None** - The Open method takes no input parameters.

---

## Outputs

### Error

| Property | Value |
|----------|-------|
| Name | Error |
| Format | U32 (unsigned 32-bit integer) |

**Return Values:**

| Value | Meaning |
|-------|---------|
| `0` | **Successful** - Connection established |
| Non-zero | **Fail** - Connection failed |

---

## Usage in LabView

### Wiring Diagram

```
[Automation Refnum] --> [Automation Open] --> [MaccorControl Open Invoke Node]
                                                         |
                                                         +--> [Error Output (U32)]
```

### Front Panel Indicator

Create a U32 digital indicator named "Open Error" and wire it to the Error output.

---

## Error Handling

If the Open method returns a non-zero value:
1. Verify the [[Maccor Test System]] is running
2. Check that [[MaccorActiveX DLL]] is properly registered
3. Ensure Maccor software version is 2.8.435 or higher
4. Verify no other application is using the ActiveX interface

---

## Method Sequence Position

The Open method **MUST** be called:
- **FIRST** - Before any other MaccorControl methods
- **ONCE** - At the beginning of the VI execution

```
[Open] --must_precede--> [SetValue/GetValue] --must_precede--> [Close]
```

---

## Related Pages

- [[LabView Integration]]
- [[MaccorControl Close Method]]
- [[MaccorControl GetValue Method]]
- [[MaccorControl SetValue Method]]
- [[MaccorActiveX DLL]]
- [[ActiveX]]
