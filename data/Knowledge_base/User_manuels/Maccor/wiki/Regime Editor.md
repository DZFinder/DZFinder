# Regime Editor

The Regime Editor is a tool within the [[Maccor Automated Test System]] for creating, editing, and managing [[Regimes]] (*.MRF files).

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Pages 477-478 (Section 11.1.1)]

---

## Accessing the Regime Editor

**Navigation Path:**
```
Main Test Screen → Tools → Edit Regimes
```

### Menu Screenshot Description (Page 477)

The Tools menu in the main test screen contains the following options:
- Build Test
- MIMS Graph
- View Data
- **Edit Regimes** ← Select this option
- FRA details
- Environmental chamber details
- SMB details
- Algorithm details

---

## Regime Editor Interface

### Visual Description (Page 478)

The Regime Editor window contains the following elements:

| Element | Location | Description |
|---------|----------|-------------|
| **Regime file name** | Top of window | Shows currently loaded regime file name (e.g., "Pulse_Charge.MRF") |
| **Procedure List** | Center | Table with columns: #, Procedure, Description |
| **Control Buttons** | Left and Right sides | File and procedure manipulation buttons |
| **Close Button** | Bottom center | Exits the editor |

---

## Control Buttons Reference

### File Operations (Left Column)

| Button | Function | Description |
|--------|----------|-------------|
| **New regime** | Create new | Clears all fields and allows entry of a new regime |
| **Open regime** | Load existing | Opens file dialog to select and open existing regime files |
| **Save regime** | Save current | Opens save dialog to save the entered regime |
| **Delete regime** | Remove file | Opens dialog to delete existing regime files |

**WARNING:** Once deleted, regime files **cannot be retrieved**.

### Procedure Operations (Right Column)

| Button | Function | Description |
|--------|----------|-------------|
| **Insert procedure** | Add before selected | Opens dialog with all existing [[Test Procedures]]; selected procedure is inserted **before** the procedure currently in focus |
| **Remove procedure** | Delete selected | Removes the procedure currently in focus from the regime |
| **Move up** | Reorder up | Moves the focused procedure one position up in the list |
| **Move down** | Reorder down | Moves the focused procedure one position down in the list |

---

## Procedure List Columns

| Column | Description |
|--------|-------------|
| **#** | Sequence number (execution order) |
| **Procedure** | Procedure filename (e.g., "0000crashtest.000") |
| **Description** | Procedure comment/description from the procedure file |

---

## Workflow: Creating a New Regime

1. **Click "New regime"** to clear all fields
2. **Click "Insert procedure"** to add the first procedure
3. Select a procedure from the dialog showing all existing [[Test Procedures]]
4. **Repeat** "Insert procedure" for each additional procedure
5. **Use "Move up" / "Move down"** to reorder procedures as needed
6. **Click "Save regime"** when complete
7. Enter a filename (will be saved with `.MRF` extension)
8. **Click "Close"** to exit the editor

**Relationship:**
[User] --opens--> [Regime Editor] --creates--> [Regime File] --contains--> [Ordered Procedure List]

---

## Workflow: Editing an Existing Regime

1. **Click "Open regime"** 
2. Select the `.MRF` file to edit
3. Make modifications:
   - **Insert procedure**: Add new procedures
   - **Remove procedure**: Delete unwanted procedures
   - **Move up/down**: Reorder procedures
4. **Click "Save regime"** to save changes
5. **Click "Close"** to exit

---

## Workflow: Deleting a Regime

1. **Click "Delete regime"**
2. Select the regime file to delete from the dialog
3. Confirm deletion

**⚠️ CAUTION:** Deleted regime files **cannot be recovered**. Ensure you have backups if needed.

---

## Example Regime Content

From the manual screenshot (Page 478), example regime file "Pulse_Charge.MRF":

| # | Procedure | Description |
|---|-----------|-------------|
| 1 | 0000crashtest.000 | Modifide to crash controller board |
| 2 | C1-0%.000 | |
| 3 | P1-0%.000 | |
| 4 | C2-75%.000 | |
| 5 | P2-75%.000 | |

---

## Keyboard/Mouse Interaction

- **Click on row** to select/focus a procedure
- **Dropdown menus** in Insert procedure dialog for procedure selection
- **Single-click buttons** for all operations

---

## File System Information

| Property | Value |
|----------|-------|
| File Extension | `.MRF` |
| File Location | Procedure directory (same as test procedures) |
| File Format | Plain text, one procedure name per line |

---

## Error Conditions

| Error | Cause | Resolution |
|-------|-------|------------|
| Procedure not found | Referenced procedure deleted | Remove from regime or recreate procedure |
| Cannot save | File permissions or disk full | Check write permissions and disk space |
| Empty regime | No procedures added | Add at least one procedure before saving |

---

## Related Pages

- [[Regimes]]
- [[Test Procedures]]
- [[Maccor Advanced Features Overview]]
- [[Start Dialog]]
- [[System.ini Configuration]]

