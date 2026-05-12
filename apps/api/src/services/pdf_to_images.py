"""
pdf_to_images.py — Renders PDF pages to JPEG using PyMuPDF (fitz).
Usage: python pdf_to_images.py <pdf_path> <output_dir> [dpi]
Each page is written as page_001.jpg, page_002.jpg, ...
Prints "OK:<count>" on success or "ERROR:<message>" on failure.
"""
import sys
import os
import fitz  # PyMuPDF

def main():
    if len(sys.argv) < 3:
        print("ERROR:Usage: pdf_to_images.py <pdf_path> <output_dir> [dpi]")
        sys.exit(1)

    pdf_path = sys.argv[1]
    out_dir = sys.argv[2]
    dpi = int(sys.argv[3]) if len(sys.argv) > 3 else 108  # 1.5x 72dpi default

    os.makedirs(out_dir, exist_ok=True)

    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        print(f"ERROR:{e}")
        sys.exit(1)

    mat = fitz.Matrix(dpi / 72, dpi / 72)  # scale matrix
    count = 0
    for i, page in enumerate(doc):
        pix = page.get_pixmap(matrix=mat, colorspace=fitz.csRGB)
        out_path = os.path.join(out_dir, f"page_{i+1:04d}.jpg")
        pix.save(out_path, jpg_quality=85)
        count += 1

    doc.close()
    print(f"OK:{count}")

if __name__ == "__main__":
    main()
