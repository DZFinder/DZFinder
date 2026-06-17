import type { DataFileFormat, DataDescription, DataFileInfo } from "../types.ts";
import type { FileAnalyzer } from "./FileAnalyzers.ts";

/**
 * MATLAB .mat file analyzer using scipy.
 */
export class MatAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "mat";
  
  generateProfileScript(filePath: string): string {
    return `
import json
import sys
import numpy as np

try:
    from scipy.io import loadmat
    
    mat_data = loadmat("${filePath.replace(/\\/g, "\\\\")}", squeeze_me=True, struct_as_record=False)
    
    variables = []
    for key, value in mat_data.items():
        if not key.startswith("__"):
            var_info = {
                "name": key,
                "dtype": str(type(value).__name__),
                "shape": list(value.shape) if hasattr(value, "shape") else None,
                "size": int(np.prod(value.shape)) if hasattr(value, "shape") else 1
            }
            
            if hasattr(value, "dtype"):
                var_info["elementDtype"] = str(value.dtype)
            
            if hasattr(value, "shape") and len(value.shape) <= 2 and np.prod(value.shape) < 100:
                try:
                    var_info["sampleData"] = value.tolist()
                except:
                    var_info["sampleData"] = str(value)[:200]
            
            variables.append(var_info)
    
    result = {
        "variableCount": len(variables),
        "variables": variables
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
        schema: JSON.stringify(data.variables, null, 2),
        rowCount: data.variableCount,
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * MDF4 measurement data file analyzer using asammdf.
 */
export class Mf4Analyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "mf4";
  
  generateProfileScript(filePath: string): string {
    return `
import json
import sys

try:
    from asammdf import MDF
    
    mdf = MDF("${filePath.replace(/\\/g, "\\\\")}")
    
    channels = []
    for i, group in enumerate(mdf.groups):
        for j, channel in enumerate(group.channels):
            ch_info = {
                "name": channel.name,
                "unit": channel.unit if hasattr(channel, "unit") else None,
                "group": i,
                "dtype": str(channel.dtype) if hasattr(channel, "dtype") else None
            }
            channels.append(ch_info)
            
            if len(channels) >= 100:  # Limit for large files
                break
        if len(channels) >= 100:
            break
    
    result = {
        "channelCount": sum(len(g.channels) for g in mdf.groups),
        "groupCount": len(mdf.groups),
        "channels": channels,
        "startTime": str(mdf.start_time) if hasattr(mdf, "start_time") else None
    }
    
    mdf.close()
    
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
        schema: JSON.stringify({ channels: data.channels, startTime: data.startTime }, null, 2),
        rowCount: data.channelCount,
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * PostgreSQL database analyzer.
 */
export class PostgresAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "postgres";
  
  private connectionString: string;
  
  constructor(connectionString: string) {
    this.connectionString = connectionString;
  }
  
  generateProfileScript(_filePath: string): string {
    return `
import json
import sys

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor
    
    conn = psycopg2.connect("${this.connectionString}")
    cur = conn.cursor(cursor_factory=RealDictCursor)
    
    # Get all tables
    cur.execute("""
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
    """)
    tables = [row["table_name"] for row in cur.fetchall()]
    
    table_info = []
    for table in tables[:20]:  # Limit tables
        # Get columns
        cur.execute("""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = %s
            ORDER BY ordinal_position
        """, (table,))
        columns = [dict(row) for row in cur.fetchall()]
        
        # Get row count
        cur.execute(f'SELECT COUNT(*) as cnt FROM "{table}"')
        row_count = cur.fetchone()["cnt"]
        
        # Get sample
        cur.execute(f'SELECT * FROM "{table}" LIMIT 3')
        sample = [dict(row) for row in cur.fetchall()]
        
        table_info.append({
            "name": table,
            "columns": columns,
            "rowCount": row_count,
            "sampleData": sample
        })
    
    conn.close()
    
    result = {
        "tableCount": len(tables),
        "tables": table_info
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
        schema: JSON.stringify(data.tables, null, 2),
        rowCount: data.tableCount,
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * Image file analyzer using PIL and optional LLM description.
 */
export class ImageAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "image";
  
  generateProfileScript(filePath: string): string {
    return `
import json
import sys

try:
    from PIL import Image
    import os
    
    img = Image.open("${filePath.replace(/\\/g, "\\\\")}")
    
    result = {
        "width": img.width,
        "height": img.height,
        "mode": img.mode,
        "format": img.format,
        "sizeBytes": os.path.getsize("${filePath.replace(/\\/g, "\\\\")}"),
        "hasAlpha": img.mode in ("RGBA", "LA", "PA"),
        "isAnimated": getattr(img, "is_animated", False),
        "frameCount": getattr(img, "n_frames", 1)
    }
    
    # Basic color statistics
    if img.mode in ("RGB", "RGBA"):
        import numpy as np
        arr = np.array(img)
        result["meanColor"] = arr.mean(axis=(0,1)).tolist()[:3]
    
    img.close()
    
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
        schema: JSON.stringify(data, null, 2),
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}

/**
 * PDF file analyzer using PyMuPDF.
 */
export class PdfAnalyzer implements FileAnalyzer {
  readonly format: DataFileFormat = "pdf";
  
  generateProfileScript(filePath: string): string {
    return `
import json
import sys

try:
    import fitz  # PyMuPDF
    
    doc = fitz.open("${filePath.replace(/\\/g, "\\\\")}")
    
    # Extract text from first few pages
    text_preview = ""
    for i, page in enumerate(doc):
        if i >= 3:  # First 3 pages only
            break
        text_preview += page.get_text()[:2000]
        text_preview += "\\n---PAGE BREAK---\\n"
    
    # Get metadata
    metadata = doc.metadata
    
    result = {
        "pageCount": doc.page_count,
        "metadata": metadata,
        "textPreview": text_preview[:5000],
        "hasImages": any(page.get_images() for page in doc),
        "hasTables": "table" in text_preview.lower()
    }
    
    doc.close()
    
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
        textContent: data.textPreview,
        rowCount: data.pageCount,
        schema: JSON.stringify(data.metadata, null, 2),
      };
    } catch (e) {
      return { fileInfo, errors: [`JSON parse error: ${e}`] };
    }
  }
}