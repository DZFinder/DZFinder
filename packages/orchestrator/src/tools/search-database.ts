import type { AgentiXTool } from './imported/types.ts';
import { read, utils } from "xlsx";

export const searchDatabaseTool: AgentiXTool = {
  name: "search_database",
  description: "Search the hardware inventory database by ID, supplier, or project to find battery specifications.",
  inputSchema: {
    type: "object",
    properties: {
      volvo_id: { type: "string", description: "The Volvo ID or test object ID (e.g., 'CELLT505')" },
      supplier: { type: "string", description: "The manufacturer or supplier" },
      project: { type: "string", description: "The project code or name" },
    },
    required: ["volvo_id"],
  },
  handler: async (input: unknown) => {
    const { volvo_id = "", supplier = "", project = "" } = input as { volvo_id: string; supplier?: string; project?: string };

    try {
      const fileRes = await fetch("http://localhost:3000/data/cell_inventory/Cell_Module_Inventory_202308_v2.xlsx");
      const arrayBuf = await fileRes.arrayBuffer();
      const workbook = read(arrayBuf, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
      if (!sheet) throw new Error("No sheet found");
      const records: Record<string, unknown>[] = utils.sheet_to_json(sheet, { defval: null });

      const filtered = records.filter(row => {
        let match = true;
        if (volvo_id && !(row["Volvo ID"] as string)?.toString().toLowerCase().includes(volvo_id.toLowerCase())) match = false;
        if (supplier && match && !(row["Supplier"] as string)?.toString().toLowerCase().includes(supplier.toLowerCase())) match = false;
        if (project && match) {
          const pName = (row["Project name"] as string)?.toString().toLowerCase() || "";
          const pCode = (row["Project code"] as string)?.toString().toLowerCase() || "";
          const searchProj = project.toLowerCase();
          if (!pName.includes(searchProj) && !pCode.includes(searchProj)) match = false;
        }
        return match;
      });

      return { success: true, count: filtered.length, results: filtered };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: `Could not read local Excel file: ${msg}` };
    }
  },
  toolCategory: "built-in",
  category: "database",
  tags: ["database", "inventory", "search", "battery"],
  version: "1.0.0",
};
