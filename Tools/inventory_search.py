import argparse
import json
import os
import sys
import pandas as pd
import numpy as np

def search_inventory(volvo_id=None, supplier=None, project=None):
    # Path to the inventory file
    file_path = os.path.abspath(
        os.path.join(
            os.path.dirname(__file__), 
            "..", "data", "cell_inventory", "Cell_Module_Inventory_202308_v2.xlsx"
        )
    )

    if not os.path.exists(file_path):
        print(json.dumps({"success": False, "error": f"Inventory file not found at {file_path}"}))
        sys.exit(1)

    try:
        # Read the Excel file gracefully
        df = pd.read_excel(file_path, engine="openpyxl")
        
        # Clean column names
        df.columns = [str(c).strip() for c in df.columns]
        
        # Filter logic
        if volvo_id:
            df = df[df["Volvo ID"].astype(str).str.contains(volvo_id, case=False, na=False)]
        
        if supplier:
            df = df[df["Supplier"].astype(str).str.contains(supplier, case=False, na=False)]
            
        if project:
            mask_name = df["Project name"].astype(str).str.contains(project, case=False, na=False)
            mask_code = df["Project code"].astype(str).str.contains(project, case=False, na=False)
            df = df[mask_name | mask_code]

        # Convert matches to dictionary
        df = df.replace({np.nan: None})
        records = df.to_dict(orient="records")
        print(json.dumps({
            "success": True,
            "count": len(records),
            "results": records
        }))
        
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Query the Cell/Module Inventory.")
    parser.add_argument("--volvo-id", type=str, help="Search by Volvo ID (partial match)")
    parser.add_argument("--supplier", type=str, help="Search by Supplier (partial match)")
    parser.add_argument("--project", type=str, help="Search by Project Name or Code (partial match)")
    
    args = parser.parse_args()
    search_inventory(volvo_id=args.volvo_id, supplier=args.supplier, project=args.project)
