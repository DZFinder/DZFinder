---
name: spreadsheets
description: Spreadsheet creation, modification, and analysis for .xlsx/.xls workbooks using openpyxl — covers formulas, formatting, charts, data validation, and structured layout.
domain: data-processing
subdomain: spreadsheets
origin: agentix
tags: [spreadsheets, xlsx, openpyxl, formulas, charts, data-validation, formatting]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Spreadsheet Creation and Manipulation

## When to Activate

Activate when a user requests to create, modify, read, or analyze spreadsheet workbooks (.xlsx, .xls). This includes: building new workbooks with structured data and formulas, editing existing workbooks without breaking references, analyzing tabular data with filters/aggregations, adding charts and visual summaries, or applying professional formatting and validation.

## Workflow

1. **Scope the Task** - Determine whether the request is a new workbook creation, an in-place edit, or a read/analysis task. For edits, load the existing workbook first and inspect its structure before making changes.
2. **Setup** - Use `openpyxl` as the spreadsheet library. Import and initialize:

   ```python
   from openpyxl import Workbook, load_workbook
   from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, numbers
   from openpyxl.utils import get_column_letter
   from openpyxl.chart import BarChart, LineChart, PieChart, Reference
   from openpyxl.worksheet.datavalidation import DataValidation
   ```

   Create new:
   ```python
   wb = Workbook()
   ws = wb.active
   ws.title = "Sheet1"
   ```

   Load existing:
   ```python
   wb = load_workbook("input.xlsx")
   ws = wb["Sheet1"]
   ```

3. **Build Content** - Write headers, data, and formulas in a focused pass. Prefer formula-driven logic over hardcoded values for derived cells. Use absolute references (`$B$3`) for fixed inputs and relative references for fill-down behavior. If writing literal text starting with `=`, prefix with a single quote.
4. **Apply Formatting** - After content is in place, apply styles: headers (bold, fill, borders), number/date formats, column widths, row heights, and conditional formatting. Match existing style when editing uploaded workbooks. Typical defaults:
   - Content columns: ~10-24 characters wide
   - Text-heavy columns: cap ~32-40 characters
   - Row heights: ~15-20 (titles may be larger)
   - Body font: <=12pt
   - Use fill colors, borders, and merged cells judiciously for professional layout
5. **Add Validation and Visuals** - Add data validation for categorical columns (Status, Priority, Owner) where feasible. Add charts, tables, or KPI summary blocks when the request involves tracking, planning, or dashboards.
6. **Verify and Export** - Inspect key ranges for formula errors (#REF!, #DIV/0!, #VALUE!, #NAME?). Verify layout readability. Export as `.xlsx`:

   ```python
   wb.save("output.xlsx")
   ```

## Decision Matrix

| Task Type | Approach | Key Considerations |
|---|---|---|
| New workbook from scratch | Create Workbook, add sheets, bulk-write data and formulas, then format | Structure first, style second |
| Edit existing workbook | load_workbook, inspect structure, patch targeted ranges | Preserve existing formulas, styles, and named ranges |
| Data analysis in-sheet | Load workbook, read ranges into Python, compute metrics, write results back | Use openpyxl for I/O, Python for computation |
| Dashboard/tracker | Build data sheet + summary sheet with KPI block and charts | Separate raw data from presentation |
| Template fill | Load template, identify placeholder cells, fill values only | Never overwrite template structure or formatting |

## Examples

- Creating a project tracker: data sheet with columns (Task, Owner, Status, Priority, Due Date, Completion %), data validation on Status and Priority, conditional formatting on Completion %, and a summary sheet with a pie chart of status distribution.
- Editing a financial model: load existing workbook, locate the assumptions sheet, update input cells, verify that dependent formulas on other sheets recalculate correctly, ensure no #REF! errors after changes.
- Building a KPI dashboard: raw data sheet with monthly metrics, dashboard sheet with calculated KPIs (formulas referencing the data sheet), bar chart for trend visualization, and conditional formatting for threshold alerts.

## Anti-Patterns

- **Hardcoding derived values** - Writing computed results as literals instead of formulas breaks traceability and prevents automatic recalculation when inputs change.
- **Overwriting existing formulas** - Editing a workbook without inspecting its structure first risks destroying formula chains, named ranges, and cross-sheet references.
- **Magic numbers in formulas** - Using `=H6*(1+0.08)` instead of `=H6*(1+$B$3)` hides assumptions and prevents easy parameter changes.
- **Unconstrained autofit** - Applying auto-column-width without caps produces unreadable sheets with extreme column widths; always cap after autofit.
- **Missing safety limits on edits** - Modifying a shared workbook without preserving its existing style, validation rules, or chart data sources causes regressions.
