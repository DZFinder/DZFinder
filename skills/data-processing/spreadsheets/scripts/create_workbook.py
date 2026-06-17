#!/usr/bin/env python3
"""Helper for creating and modifying spreadsheet workbooks with openpyxl."""

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, numbers
from openpyxl.utils import get_column_letter
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.worksheet.datavalidation import DataValidation
from pathlib import Path


HEADER_FONT = Font(name="Calibri", bold=True, size=11)
HEADER_FILL = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
HEADER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)
THIN_BORDER = Border(
    left=Side(style="thin"), right=Side(style="thin"),
    top=Side(style="thin"), bottom=Side(style="thin"),
)


class SpreadsheetHelper:
    def __init__(self, filepath=None):
        if filepath and Path(filepath).exists():
            self.wb = load_workbook(filepath)
            self.ws = self.wb.active
        else:
            self.wb = Workbook()
            self.ws = self.wb.active
            self.ws.title = "Sheet1"

    def add_sheet(self, name):
        self.ws = self.wb.create_sheet(name)
        return self.ws

    def set_sheet(self, name):
        self.ws = self.wb[name]

    def write_headers(self, headers, row=1, style=True):
        for col, header in enumerate(headers, 1):
            cell = self.ws.cell(row=row, column=col, value=header)
            if style:
                cell.font = HEADER_FONT
                cell.fill = HEADER_FILL
                cell.alignment = HEADER_ALIGN
                cell.border = THIN_BORDER

    def write_row(self, data, row, start_col=1):
        for col, value in enumerate(data, start_col):
            self.ws.cell(row=row, column=col, value=value).border = THIN_BORDER

    def write_data(self, rows, start_row=2, start_col=1):
        for i, row_data in enumerate(rows):
            self.write_row(row_data, start_row + i, start_col)

    def set_column_widths(self, widths):
        for col, width in enumerate(widths, 1):
            self.ws.column_dimensions[get_column_letter(col)].width = width

    def add_data_validation(self, cell_range, options_list):
        dv = DataValidation(type="list", formula1=f'"{",".join(options_list)}"', allow_blank=True)
        self.ws.add_data_validation(dv)
        dv.add(cell_range)

    def add_bar_chart(self, title, data_ref, cat_ref, anchor_cell):
        chart = BarChart()
        chart.title = title
        chart.add_data(data_ref, titles_from_data=True)
        chart.set_categories(cat_ref)
        self.ws.add_chart(chart, anchor_cell)

    def save(self, filepath):
        self.wb.save(filepath)


if __name__ == "__main__":
    import sys
    output = sys.argv[1] if len(sys.argv) > 1 else "output.xlsx"

    helper = SpreadsheetHelper()
    helper.write_headers(["Task", "Owner", "Status", "Priority", "Due Date"])
    helper.write_data([
        ["Design API", "Alice", "In Progress", "High", "2026-07-01"],
        ["Write tests", "Bob", "Not Started", "Medium", "2026-07-15"],
        ["Deploy v2", "Alice", "Not Started", "High", "2026-08-01"],
    ])
    helper.set_column_widths([20, 12, 15, 12, 15])
    helper.add_data_validation("C2:C100", ["Not Started", "In Progress", "Done"])
    helper.add_data_validation("D2:D100", ["Low", "Medium", "High", "Critical"])
    helper.save(output)
    print(f"Saved to {output}")
