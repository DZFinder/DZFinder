import * as fsAccess from "../filesystem/fs-access";

export interface FsActionResult {
  success: boolean;
  data?: any;
  error?: string;
}

export async function executeFileSystemAction(action: {
  type: string;
  directoryId: string;
  path?: string;
  content?: string;
  pattern?: string;
}): Promise<FsActionResult> {
  try {
    switch (action.type) {
      case "list":
        return { success: true, data: await fsAccess.listDirectory(action.directoryId, action.path || "") };
      case "read":
        return { success: true, data: await fsAccess.readFile(action.directoryId, action.path || "") };
      case "write":
        await fsAccess.writeFile(action.directoryId, action.path || "", action.content || "");
        return { success: true };
      case "mkdir":
        await fsAccess.createDirectory(action.directoryId, action.path || "");
        return { success: true };
      case "delete":
        await fsAccess.deleteFile(action.directoryId, action.path || "");
        return { success: true };
      case "search":
        return { success: true, data: await fsAccess.searchFiles(action.directoryId, action.pattern || "*") };
      default:
        return { success: false, error: "Unknown fs action type: " + action.type };
    }
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export function parseFileSystemActions(content: string): Array<{
  type: string;
  directoryId: string;
  path?: string;
  content?: string;
  pattern?: string;
}> {
  const fsActionRegex = /```fs-action\s*\n([\s\S]*?)\n```/g;
  const actions: Array<any> = [];
  let match;
  while ((match = fsActionRegex.exec(content)) !== null) {
    try {
      const jsonStr = match[1] ?? "";
      const parsed = JSON.parse(jsonStr);
      if (parsed.type && parsed.directoryId) {
        actions.push(parsed);
      }
    } catch { /* not valid JSON, skip */ }
  }
  return actions;
}

export { requestDirectoryAccess, revokeDirectoryAccess, initFileSystem, getGrantedDirectories } from "../filesystem/fs-access";
