# MaccorControl Close Method

Detailed reference for the `Close` method of the [[MaccorActiveX]] interface used in [[LabView Integration]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 530 (Section 11.5.4)]

---

## Overview

The `Close` method terminates the connection between [[LabView]] and the [[Maccor Automated Test System]] via the [[MaccorActiveX DLL]].

---

## Method Signature

**Node Name:** `MaccorControl Close`

---

## Inputs

**None** - The Close method takes no input parameters.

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
| `0` | **Successful** - Connection closed properly |
| Non-zero | **Fail** - Close operation failed |

---

## Usage in LabView

### Wiring Diagram

```
[Previous Invoke Node (GetValue)] --> [MaccorControl Close Invoke Node] --> [Automation Close]
                                                    |
                                                    +--> [Error Output (U32)]
```

### Front Panel Indicator

Create a U32 digital indicator named "Close Error" and wire it to the Error output.

---

## Method Sequence Position

The Close method **MUST** be called:
- **LAST** - After all other MaccorControl methods
- **ONCE** - At the end of the VI execution

```
[Open] --must_precede--> [SetValue/GetValue] --must_precede--> [Close]
```

---

## Best Practices

1. **Always close the connection** when done to free system resources
2. Wire the Close method to execute even if errors occur in SetValue/GetValue
3. Follow the Close Invoke Node with `Automation Close` function

---

## Related Pages

- [[LabView Integration]]
- [[MaccorControl Open Method]]
- [[MaccorControl GetValue Method]]
- [[MaccorControl SetValue Method]]
- [[MaccorActiveX DLL]]
- [[ActiveX]]
