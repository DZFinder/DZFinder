# API Reference: openpyxl

## Core Classes

| Class | Description |
|-------|-------------|
| `Workbook` | Root spreadsheet object. `Workbook.create()` for new, `load_workbook(path)` for existing |
| `Worksheet` | Individual sheet. Access via `wb["Sheet1"]` or `wb.active` |
| `Cell` | Single cell. Access via `ws["A1"]` or `ws.cell(row=1, column=1)` |
| `Font` | Text styling (name, size, bold, italic, color) |
| `PatternFill` | Cell background fill (fill_type, fgColor, bgColor) |
| `Alignment` | Text alignment (horizontal, vertical, wrap_text, shrink_to_fit) |
| `Border` / `Side` | Cell borders (left, right, top, bottom, diagonal) |
| `DataValidation` | Input validation rules (type, formula1, formula2, allow_blank) |
| `ConditionalFormatting` | Rule-based formatting via `ws.conditional_formatting.add()` |

## Workbook Operations

| Operation | Method |
|-----------|--------|
| Create new | `Workbook()` |
| Load existing | `load_workbook("file.xlsx")` |
| Save | `wb.save("file.xlsx")` |
| Add sheet | `wb.create_sheet("Name")` |
| Remove sheet | `del wb["Name"]` |
| Copy sheet | `wb.copy_worksheet(ws)` |
| Sheet names | `wb.sheetnames` |
| Active sheet | `wb.active` |

## Cell Operations

| Operation | Code |
|-----------|------|
| Read value | `ws["A1"].value` |
| Write value | `ws["A1"] = 42` |
| Write formula | `ws["A1"] = "=SUM(B1:B10)"` |
| Number format | `ws["A1"].number_format = "#,##0.00"` |
| Date format | `ws["A1"].number_format = "YYYY-MM-DD"` |
| Merge cells | `ws.merge_cells("A1:D1")` |
| Unmerge | `ws.unmerge_cells("A1:D1")` |
| Column width | `ws.column_dimensions["A"].width = 20` |
| Row height | `ws.row_dimensions[1].height = 25` |
| Auto-filter | `ws.auto_filter.ref = "A1:D100"` |

## Styling

```python
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

header_font = Font(name="Calibri", bold=True, size=11)
header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
thin_border = Border(
    left=Side(style="thin"), right=Side(style="thin"),
    top=Side(style="thin"), bottom=Side(style="thin")
)

ws["A1"].font = header_font
ws["A1"].fill = header_fill
ws["A1"].alignment = center_align
ws["A1"].border = thin_border
```

## Charts

| Chart Type | Class |
|------------|-------|
| Bar | `BarChart()` |
| Line | `LineChart()` |
| Pie | `PieChart()` |
| Area | `AreaChart()` |
| Scatter | `ScatterChart()` |

```python
from openpyxl.chart import BarChart, Reference

chart = BarChart()
chart.title = "Sales by Quarter"
chart.y_axis.title = "Revenue"
chart.x_axis.title = "Quarter"
data = Reference(ws, min_col=2, min_row=1, max_col=5, max_row=5)
cats = Reference(ws, min_col=1, min_row=2, max_row=5)
chart.add_data(data, titles_from_data=True)
chart.set_categories(cats)
ws.add_chart(chart, "A10")
```

## Data Validation

```python
from openpyxl.worksheet.datavalidation import DataValidation

dv = DataValidation(type="list", formula1='"Not Started,In Progress,Done"', allow_blank=True)
dv.error = "Please select a valid status"
dv.errorTitle = "Invalid Status"
ws.add_data_validation(dv)
dv.add("C2:C100")
```

## References

- openpyxl documentation: https://openpyxl.readthedocs.io/
- openpyxl PyPI: https://pypi.org/project/openpyxl/
