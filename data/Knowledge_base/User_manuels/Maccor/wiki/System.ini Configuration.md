# System.ini Configuration

Complete reference for the System.ini configuration file settings used in the [[Maccor Automated Test System]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 476, 479-480 (Sections 10.3.3, 11.2.1)]

---

## Overview

The System.ini file is the primary configuration file for the Maccor Battery Test System. It contains settings that control hardware interfaces, communication parameters, and feature enablement.

**File Location:**
```
[Maccor Installation Folder]\System\[System Name]\System.ini
```

Example path: `C:\Maccor\System\MySystem\System.ini`

---

## Accessing System.ini

### Standard Method

1. **Exit** the Maccor Battery Test system software completely
2. Open **Windows Explorer** or **File Manager**
3. Navigate to: `[Maccor Folder] → System → [System Name]`
4. **Double-click** `System.ini` to open in Notepad
5. Make changes
6. **Save** the file (File → Save)
7. **Close** Notepad
8. **Restart** the Maccor software

### Troubleshooting: Cannot Open in Notepad

If double-clicking System.ini does not open it in Notepad:

1. Navigate to `C:\Windows`
2. Locate `Notepad.exe`
3. Double-click on `Notepad.exe` to open it
4. Use **File → Open** menu
5. Navigate to the System.ini file through the directory dialog
6. Open the file

**Relationship:**
[System.ini Changes] --require--> [Maccor Software Restart] --to--> [Take Effect]

---

## Environmental Chamber Settings (Type 23 Vötsch)

Configuration for [[Vötsch Environmental Chamber Integration]] using the [[Vötsch S!MCOM Controller]].

### Parameters

```ini
Environmental_Chamber=23
Environmental_Chamber_Use_IP=1
Environmental_Chamber_IP=192.168.1.100
Environmental_Chamber_Port=7778
```

### Parameter Details

| Parameter | Value | Description |
|-----------|-------|-------------|
| `Environmental_Chamber` | 23 | Chamber type identifier (23 = Vötsch) |
| `Environmental_Chamber_Use_IP` | 1 | Enable IP-based communication (1 = enabled, 0 = disabled) |
| `Environmental_Chamber_IP` | 192.168.1.100 | **Base IP address** for chamber calculation |
| `Environmental_Chamber_Port` | 7778 | TCP port for communication |

### Chamber IP Address Calculation

The actual chamber IP address is calculated by adding the chamber number to the base IP:

```
Chamber IP = Environmental_Chamber_IP + Chamber Number
```

| Chamber | Calculation | Result IP |
|---------|-------------|-----------|
| Chamber 1 | 192.168.1.100 + 1 | 192.168.1.101 |
| Chamber 2 | 192.168.1.100 + 2 | 192.168.1.102 |
| Chamber 3 | 192.168.1.100 + 3 | 192.168.1.103 |
| Chamber N | 192.168.1.100 + N | 192.168.1.(100+N) |

**⚠️ IMPORTANT:** Be aware of potential IP conflicts with:
- The tester PC itself
- Other network devices
- The base address (192.168.1.100)

**Relationship:**
[Environmental_Chamber_IP] --base_for--> [Chamber IP Calculation] --formula--> [Base + Chamber Number]

### Port Configuration Note

The `Environmental_Chamber_Port` value in System.ini **must match** the port configured on the [[Vötsch S!MCOM Controller]].

---

## Smart Battery Settings

Configuration for [[Smart Battery Support]] and [[Active Smart Battery Interface]].

### Parameters

```ini
Smart_Battery_Boards=1
```

### Parameter Details

| Parameter | Value | Description |
|-----------|-------|-------------|
| `Smart_Battery_Boards` | 0 | SMB support disabled (default) |
| `Smart_Battery_Boards` | 1 | One [[SMB Circuit Board]] module installed |
| `Smart_Battery_Boards` | N | N SMB modules installed |

### Capacity Calculation

Each SMB module provides 12 SMB positions:

| Boards | Positions Available |
|--------|---------------------|
| 0 | 0 (disabled) |
| 1 | 12 |
| 2 | 24 |
| N | N × 12 |

**Relationship:**
[Smart_Battery_Boards=N] --enables--> [N × 12 SMB Positions] --assignable_to--> [Test Channels]

---

## Regime Settings

Configuration for [[Regimes]] feature enablement.

### Parameters

The Regimes feature must be enabled in System.ini. See manual page 471 for the specific setting name.

**Reference:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 477]

---

## Configuration Workflow

### Complete Configuration Process

```
1. [Identify Required Settings]
         ↓
2. [Exit Maccor Software Completely]
         ↓
3. [Navigate to System.ini]
         ↓
4. [Open in Notepad]
         ↓
5. [Modify Parameters]
         ↓
6. [Save File]
         ↓
7. [Close Notepad]
         ↓
8. [Restart Maccor Software]
         ↓
9. [Verify Settings Applied]
```

---

## Quick Reference Table

| Feature | Parameter | Example Value | Description |
|---------|-----------|---------------|-------------|
| Vötsch Chamber Type | `Environmental_Chamber` | 23 | Type 23 = Vötsch |
| Chamber IP Mode | `Environmental_Chamber_Use_IP` | 1 | 1 = Use IP communication |
| Chamber Base IP | `Environmental_Chamber_IP` | 192.168.1.100 | Base address for calculation |
| Chamber Port | `Environmental_Chamber_Port` | 7778 | TCP port |
| SMB Modules | `Smart_Battery_Boards` | 1 | Number of SMB boards |

---

## Common Errors and Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| Settings not applied | Maccor not restarted | Fully exit and restart Maccor |
| Cannot save file | File permissions | Run as Administrator |
| Chamber not connecting | Port mismatch | Verify port matches controller |
| SMB Config not in menu | `Smart_Battery_Boards=0` | Set correct board count |
| IP conflict | Duplicate address | Check all IP addresses on network |

---

## File Format Notes

- System.ini is a plain text file
- Settings are in `Parameter=Value` format
- One setting per line
- No spaces around the equals sign in most cases
- Lines starting with `;` or `#` may be comments (verify for your version)

---

## Related Pages

- [[Vötsch Environmental Chamber Integration]]
- [[Smart Battery Support]]
- [[Active Smart Battery Interface]]
- [[Regimes]]
- [[SMB Circuit Board]]
- [[Maccor Advanced Features Overview]]
