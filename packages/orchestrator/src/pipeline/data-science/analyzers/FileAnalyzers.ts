import type { DataFileFormat, DataDescription, DataFileInfo, ColumnInfo, ColumnStats } from "../types.ts";

/**
 * Base interface for file format analyzers.
 * Each analyzer generates deterministic Python code to profile a specific file type.
 */
export interface FileAnalyzer {
  readonly format: DataFileFormat;
  
  /**
   * Generate Python code that profiles the file and prints structured JSON output.
   */
  generateProfileScript(filePath: string): string;
  
  /**
   * Parse the stdout from the profile script into a DataDescription.
   */
  parseOutput(stdout: string, fileInfo: DataFileInfo): DataDescription;
}

/**
 * CSV/TSV file analyzer using pandas.
 */
export class CsvAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "csv";
  
  generateProfileScript(filePath: string): string {
    return `
import pandas as pd
import json
import sys

try:
    df = pd.read_csv("${filePath.replace(/\\/g, "\\\\")}")
    
    columns = []
    stats = {}
    
    for col in df.columns:
        col_info = {
            "name": col,
            "dtype": str(df[col].dtype),
            "nullable": bool(df[col].isnull().any()),
            "uniqueCount": int(df[col].nunique()),
            "sampleValues": df[col].dropna().head(5).tolist()
        }
        columns.append(col_info)
        
        if pd.api.types.is_numeric_dtype(df[col]):
            desc = df[col].describe()
            stats[col] = {
                "count": int(desc.get("count", 0)),
                "mean": float(desc.get("mean", 0)) if pd.notna(desc.get("mean")) else None,
                "std": float(desc.get("std", 0)) if pd.notna(desc.get("std")) else None,
                "min": float(desc.get("min", 0)) if pd.notna(desc.get("min")) else None,
                "max": float(desc.get("max", 0)) if pd.notna(desc.get("max")) else None,
                "median": float(df[col].median()) if pd.notna(df[col].median()) else None,
                "missing": int(df[col].isnull().sum()),
                "missingPercent": float(df[col].isnull().sum() / len(df) * 100)
            }
        else:
            stats[col] = {
                "count": int(df[col].count()),
                "missing": int(df[col].isnull().sum()),
                "missingPercent": float(df[col].isnull().sum() / len(df) * 100)
            }
    
    result = {
        "rowCount": len(df),
        "columns": columns,
        "statistics": stats,
        "sampleData": df.head(3).to_dict(orient="records")
    }
    
    print("__PROFILE_START__")
    print(json.dumps(result, default=str))
    print("__PROFILE_END__")
    
except Exception as e:
    print("__PROFILE_START__")
    print(json.dumps({"error": str(e)}))
    print("__PROFILE_END__")
    sys.exit(1)
`;
  }
  
  parseOutput(stdout: string, fileInfo: DataFileInfo): DataDescription {
    const match = stdout.match(/__PROFILE_START__\n([\s\S]*?)\n__PROFILE_END__/);
    if (!match || !match[1]) {
      return { fileInfo, errors: ["Failed to parse profile output"] };
    }
    
    try {
      const data = JSON.parse(match[1]);
      if (data.error) {
        return { fileInfo, errors: [data.error] };
      }
      return {
        fileInfo,
        columns: data.columns,
        rowCount: data.rowCount,
        statistics: data.statistics,
        sampleData: data.sampleData,
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * JSON file analyzer.
 */
export class JsonAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "json";
  
  generateProfileScript(filePath: string): string {
    return `
import json
import sys

try:
    with open("${filePath.replace(/\\/g, "\\\\")}", "r") as f:
        data = json.load(f)
    
    def analyze_structure(obj, depth=0, max_depth=3):
        if depth > max_depth:
            return {"type": "truncated"}
        
        if isinstance(obj, dict):
            return {
                "type": "object",
                "keys": list(obj.keys())[:20],
                "keyCount": len(obj),
                "sample": {k: analyze_structure(v, depth+1) for k, v in list(obj.items())[:5]}
            }
        elif isinstance(obj, list):
            return {
                "type": "array",
                "length": len(obj),
                "itemType": analyze_structure(obj[0], depth+1) if obj else None
            }
        else:
            return {"type": type(obj).__name__, "sample": str(obj)[:100]}
    
    result = {
        "structure": analyze_structure(data),
        "isArray": isinstance(data, list),
        "rowCount": len(data) if isinstance(data, list) else 1,
        "sampleData": data[:3] if isinstance(data, list) else [data]
    }
    
    print("__PROFILE_START__")
    print(json.dumps(result, default=str))
    print("__PROFILE_END__")
    
except Exception as e:
    print("__PROFILE_START__")
    print(json.dumps({"error": str(e)}))
    print("__PROFILE_END__")
    sys.exit(1)
`;
  }
  
  parseOutput(stdout: string, fileInfo: DataFileInfo): DataDescription {
    const match = stdout.match(/__PROFILE_START__\n([\s\S]*?)\n__PROFILE_END__/);
    if (!match || !match[1]) {
      return { fileInfo, errors: ["Failed to parse profile output"] };
    }
    
    try {
      const data = JSON.parse(match[1]);
      if (data.error) {
        return { fileInfo, errors: [data.error] };
      }
      return {
        fileInfo,
        rowCount: data.rowCount,
        sampleData: data.sampleData,
        schema: JSON.stringify(data.structure, null, 2),
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * Parquet file analyzer.
 */
export class ParquetAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "parquet";
  
  generateProfileScript(filePath: string): string {
    return `
import pandas as pd
import json
import sys

try:
    df = pd.read_parquet("${filePath.replace(/\\/g, "\\\\")}")
    
    columns = []
    stats = {}
    
    for col in df.columns:
        col_info = {
            "name": col,
            "dtype": str(df[col].dtype),
            "nullable": bool(df[col].isnull().any()),
            "uniqueCount": int(df[col].nunique()),
            "sampleValues": df[col].dropna().head(5).tolist()
        }
        columns.append(col_info)
        
        if pd.api.types.is_numeric_dtype(df[col]):
            desc = df[col].describe()
            stats[col] = {
                "count": int(desc.get("count", 0)),
                "mean": float(desc.get("mean", 0)) if pd.notna(desc.get("mean")) else None,
                "std": float(desc.get("std", 0)) if pd.notna(desc.get("std")) else None,
                "min": float(desc.get("min", 0)) if pd.notna(desc.get("min")) else None,
                "max": float(desc.get("max", 0)) if pd.notna(desc.get("max")) else None,
                "median": float(df[col].median()) if pd.notna(df[col].median()) else None,
                "missing": int(df[col].isnull().sum()),
                "missingPercent": float(df[col].isnull().sum() / len(df) * 100)
            }
    
    result = {
        "rowCount": len(df),
        "columns": columns,
        "statistics": stats,
        "sampleData": df.head(3).to_dict(orient="records")
    }
    
    print("__PROFILE_START__")
    print(json.dumps(result, default=str))
    print("__PROFILE_END__")
    
except Exception as e:
    print("__PROFILE_START__")
    print(json.dumps({"error": str(e)}))
    print("__PROFILE_END__")
    sys.exit(1)
`;
  }
  
  parseOutput(stdout: string, fileInfo: DataFileInfo): DataDescription {
    // Same parsing logic as CSV
    const match = stdout.match(/__PROFILE_START__\n([\s\S]*?)\n__PROFILE_END__/);
    if (!match || !match[1]) {
      return { fileInfo, errors: ["Failed to parse profile output"] };
    }
    
    try {
      const data = JSON.parse(match[1]);
      if (data.error) {
        return { fileInfo, errors: [data.error] };
      }
      return {
        fileInfo,
        columns: data.columns,
        rowCount: data.rowCount,
        statistics: data.statistics,
        sampleData: data.sampleData,
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * Excel file analyzer.
 */
export class ExcelAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "excel";
  
  generateProfileScript(filePath: string): string {
    return `
import pandas as pd
import json
import sys

try:
    xlsx = pd.ExcelFile("${filePath.replace(/\\/g, "\\\\")}")
    sheets = {}
    
    for sheet_name in xlsx.sheet_names:
        df = pd.read_excel(xlsx, sheet_name=sheet_name)
        columns = []
        
        for col in df.columns:
            col_info = {
                "name": str(col),
                "dtype": str(df[col].dtype),
                "nullable": bool(df[col].isnull().any()),
                "uniqueCount": int(df[col].nunique()),
                "sampleValues": [str(v) for v in df[col].dropna().head(3).tolist()]
            }
            columns.append(col_info)
        
        sheets[sheet_name] = {
            "rowCount": len(df),
            "columns": columns,
            "sampleData": df.head(3).to_dict(orient="records")
        }
    
    result = {
        "sheetNames": xlsx.sheet_names,
        "sheetCount": len(xlsx.sheet_names),
        "sheets": sheets
    }
    
    print("__PROFILE_START__")
    print(json.dumps(result, default=str))
    print("__PROFILE_END__")
    
except Exception as e:
    print("__PROFILE_START__")
    print(json.dumps({"error": str(e)}))
    print("__PROFILE_END__")
    sys.exit(1)
`;
  }
  
  parseOutput(stdout: string, fileInfo: DataFileInfo): DataDescription {
    const match = stdout.match(/__PROFILE_START__\n([\s\S]*?)\n__PROFILE_END__/);
    if (!match || !match[1]) {
      return { fileInfo, errors: ["Failed to parse profile output"] };
    }
    
    try {
      const data = JSON.parse(match[1]);
      if (data.error) {
        return { fileInfo, errors: [data.error] };
      }
      
      // Flatten first sheet for main description
      const firstSheet = data.sheets[data.sheetNames[0]];
      return {
        fileInfo,
        columns: firstSheet?.columns,
        rowCount: firstSheet?.rowCount,
        sampleData: firstSheet?.sampleData,
        schema: JSON.stringify({ sheets: data.sheetNames }, null, 2),
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}