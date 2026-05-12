# Active Smart Battery Interface Setup

Detailed setup procedure for configuring the [[Maccor Automated Test System]] to interact with [[Active Smart Battery]] packs via the [[SMB Interface]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 479-480 (Section 11.2.1)]

---

## Prerequisites

Before setting up the Active Smart Battery interface:

1. ✅ [[SMB Circuit Board]] hardware must be physically installed
2. ✅ System must be compatible with SMB modules
3. ✅ Access to Windows Explorer or File Manager
4. ✅ Knowledge of installed SMB board count

---

## System.ini Configuration

The [[System.ini Configuration]] file must be modified to enable SMB interface support.

### Required Setting

```ini
Smart_Battery_Boards=1
```

| Parameter | Value | Description |
|-----------|-------|-------------|
| `Smart_Battery_Boards` | 0 | SMB disabled (default) |
| `Smart_Battery_Boards` | 1 | One SMB module installed |
| `Smart_Battery_Boards` | N | N SMB modules installed |

**Relationship:**
[System.ini] --contains--> [Smart_Battery_Boards=N] --enables--> [N x SMB Modules] --provides--> [N x 12 SMB Positions]

---

## Setup Procedure (Step-by-Step)

### Step 1: Exit Maccor Software
- Close the Maccor Battery Test system software completely
- Ensure no Maccor processes are running

### Step 2: Open Windows Explorer
- Go into Windows® Explorer or File Manager

### Step 3: Navigate to Maccor Folder
- Double-click the **Maccor folder** (or the folder containing the Maccor system)

### Step 4: Open System Folder
- Double-click the **System** folder

### Step 5: Open System Name Folder
- Double-click the **System name** folder

### Step 6: Open System.ini File
- Double-click the **System.ini** file
- This should open the file in Notepad

**⚠️ TROUBLESHOOTING:**
> If double-clicking System.ini does not open it in Notepad:
> 1. Navigate to `C:\Windows`
> 2. Locate `Notepad.exe`
> 3. Double-click on Notepad.exe
> 4. Use File → Open to navigate to the System.ini file
> 5. Open the file

### Step 7: Edit Smart Battery Boards Entry
- Find the line: `Smart_Battery_Boards=0`
- Change the value from `0` to the **correct number of installed SMB boards**
- Example: `Smart_Battery_Boards=1`

### Step 8: Save the File
- Click **File** menu
- Click **Save**

### Step 9: Close Notepad
- Click the **X** in the upper right of Notepad to close the edit screen

### Step 10: Return to Maccor
- Restart the Maccor program
- SMB features will now be available

---

## File Path Structure

```
[Maccor Installation Folder]
    └── System
        └── [System Name]
            └── System.ini    ← Edit this file
```

---

## Verification

After completing setup:

1. Launch Maccor Battery Test software
2. Navigate to **Maintenance** tab
3. **Smart Battery Configuration** option should be available
4. Assigned channels will show **asterisk (*)** on Normal Screen

---

## Configuration Flow Diagram

```
[Exit Maccor Software]
        ↓
[Open Windows Explorer]
        ↓
[Navigate: Maccor → System → [System Name]]
        ↓
[Open System.ini in Notepad]
        ↓
[Set Smart_Battery_Boards=N]
        ↓
[Save and Close]
        ↓
[Restart Maccor Software]
        ↓
[Configure SMB Positions via Maintenance → Smart Battery Configuration]
```

---

## Next Steps

After enabling SMB in System.ini:

1. **Install SMB hardware connections** - See [[Smart Battery Installation]]
2. **Configure SMB positions** - See [[Smart Battery Configuration]]
3. **Assign channels to SMB positions** - See [[Smart Battery Configuration]]

---

## Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| SMB Config not in menu | Smart_Battery_Boards=0 | Edit System.ini, set correct board count |
| Wrong number of positions | Incorrect board count | Verify physical hardware, update System.ini |
| Changes not taking effect | Maccor not restarted | Fully exit and restart Maccor software |
| Cannot save System.ini | File permissions | Run as Administrator or check file attributes |

---

## Related Pages

- [[System.ini Configuration]]
- [[Smart Battery Support]]
- [[Smart Battery Installation]]
- [[Smart Battery Configuration]]
- [[SMB Circuit Board]]
- [[Maccor Advanced Features Overview]]

