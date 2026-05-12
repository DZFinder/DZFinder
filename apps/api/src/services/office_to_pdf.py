import sys
import os
import win32com.client
import pythoncom

def convert_to_pdf(input_path, output_path):
    input_path = os.path.abspath(input_path)
    output_path = os.path.abspath(output_path)
    
    ext = os.path.splitext(input_path)[1].lower()
    
    # Initialize COM in this thread
    pythoncom.CoInitialize()
    
    try:
        if ext in ['.doc', '.docx']:
            word = win32com.client.Dispatch("Word.Application")
            word.Visible = False
            doc = word.Documents.Open(input_path)
            # 17 represents wdFormatPDF
            doc.SaveAs(output_path, FileFormat=17)
            doc.Close()
            word.Quit()
            
        elif ext in ['.xls', '.xlsx']:
            excel = win32com.client.Dispatch("Excel.Application")
            excel.Interactive = False
            excel.Visible = False
            wb = excel.Workbooks.Open(input_path)
            # 0 represents xlTypePDF
            wb.ExportAsFixedFormat(0, output_path)
            wb.Close(False)
            excel.Quit()
            
        elif ext in ['.ppt', '.pptx']:
            powerpoint = win32com.client.Dispatch("Powerpoint.Application")
            # For PowerPoint, format type 32 is PDF
            presentation = powerpoint.Presentations.Open(input_path, WithWindow=False)
            presentation.SaveAs(output_path, 32)
            presentation.Close()
            powerpoint.Quit()
        else:
            print(f"Unsupported file format: {ext}")
            sys.exit(1)
            
        print(f"Successfully converted to {output_path}")
    except Exception as e:
        print(f"Error during conversion: {e}")
        sys.exit(1)
    finally:
        pythoncom.CoUninitialize()

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python office_to_pdf.py <input_file> <output_pdf>")
        sys.exit(1)
        
    convert_to_pdf(sys.argv[1], sys.argv[2])
