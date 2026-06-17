/**
 * File System Access API integration for browser-based file/folder access.
 */

// Extend FileSystemDirectoryHandle with permission methods (not yet in standard TS DOM types)
declare global {
  interface FileSystemDirectoryHandle {
    queryPermission(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
    requestPermission(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
  }
}

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  lastModified?: number;
}

export interface DirectoryGrant {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  grantedAt: number;
}

const grantedDirectories: Map<string, DirectoryGrant> = new Map();
const DB_NAME = "agentix-fs";
const DB_VERSION = 1;
const STORE_NAME = "directory-handles";

async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
}

async function saveHandleToDB(grant: DirectoryGrant): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({ id: grant.id, name: grant.name, handle: grant.handle, grantedAt: grant.grantedAt });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function loadHandlesFromDB(): Promise<DirectoryGrant[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

async function removeHandleFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function initFileSystem(): Promise<DirectoryGrant[]> {
  try {
    const stored = await loadHandlesFromDB();
    for (const grant of stored) {
      try {
        const permission = await grant.handle.queryPermission({ mode: "readwrite" });
        if (permission === "granted") grantedDirectories.set(grant.id, grant);
      } catch {}
    }
    return Array.from(grantedDirectories.values());
  } catch { return []; }
}

export async function requestDirectoryAccess(): Promise<DirectoryGrant | null> {
  try {
    // @ts-expect-error
    const handle: FileSystemDirectoryHandle = await window.showDirectoryPicker({ mode: "readwrite" });
    const id = crypto.randomUUID();
    const grant: DirectoryGrant = { id, name: handle.name, handle, grantedAt: Date.now() };
    grantedDirectories.set(id, grant);
    await saveHandleToDB(grant);
    return grant;
  } catch (err: any) {
    if (err.name === "AbortError") return null;
    throw err;
  }
}

export async function reRequestPermission(id: string): Promise<boolean> {
  const grant = grantedDirectories.get(id);
  if (!grant) return false;
  try {
    return (await grant.handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch { return false; }
}

export async function revokeDirectoryAccess(id: string): Promise<void> {
  grantedDirectories.delete(id);
  await removeHandleFromDB(id);
}

export function getGrantedDirectories(): DirectoryGrant[] {
  return Array.from(grantedDirectories.values());
}

export async function listDirectory(id: string, subPath = ""): Promise<FileEntry[]> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  let targetHandle = grant.handle;
  if (subPath) for (const part of subPath.split("/").filter(Boolean)) targetHandle = await targetHandle.getDirectoryHandle(part);
  const entries: FileEntry[] = [];
  // @ts-expect-error
  for await (const [name, handle] of targetHandle.entries()) {
    const isDir = handle.kind === "directory";
    const entry: FileEntry = { name, path: subPath ? subPath + "/" + name : name, isDirectory: isDir };
    if (!isDir) try { const f = await (handle as FileSystemFileHandle).getFile(); entry.size = f.size; entry.lastModified = f.lastModified; } catch {}
    entries.push(entry);
  }
  return entries.sort((a, b) => a.isDirectory !== b.isDirectory ? (a.isDirectory ? -1 : 1) : a.name.localeCompare(b.name));
}

export async function readFile(id: string, filePath: string): Promise<string> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Invalid path");
  let dirHandle = grant.handle;
  for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part);
  return await (await (await dirHandle.getFileHandle(fileName)).getFile()).text();
}

export async function readFileBinary(id: string, filePath: string): Promise<ArrayBuffer> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Invalid path");
  let dirHandle = grant.handle;
  for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part);
  return await (await (await dirHandle.getFileHandle(fileName)).getFile()).arrayBuffer();
}

export async function writeFile(id: string, filePath: string, content: string): Promise<void> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Invalid path");
  let dirHandle = grant.handle;
  for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part, { create: true });
  const writable = await (await dirHandle.getFileHandle(fileName, { create: true })).createWritable();
  await writable.write(content);
  await writable.close();
}

export async function writeFileBinary(id: string, filePath: string, content: ArrayBuffer | Uint8Array): Promise<void> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Invalid path");
  let dirHandle = grant.handle;
  for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part, { create: true });
  const writable = await (await dirHandle.getFileHandle(fileName, { create: true })).createWritable();
  // Convert to Blob to satisfy TypeScript's FileSystemWriteChunkType
  // For Uint8Array, we need to create a proper ArrayBuffer copy
  let arrayBuffer: ArrayBuffer;
  if (content instanceof ArrayBuffer) {
    arrayBuffer = content;
  } else {
    // content is Uint8Array - copy to new ArrayBuffer to avoid SharedArrayBuffer issues
    arrayBuffer = new ArrayBuffer(content.byteLength);
    new Uint8Array(arrayBuffer).set(content);
  }
  await writable.write(new Blob([arrayBuffer]));
  await writable.close();
}

export async function createDirectory(id: string, dirPath: string): Promise<void> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  let dirHandle = grant.handle;
  for (const part of dirPath.split("/").filter(Boolean)) dirHandle = await dirHandle.getDirectoryHandle(part, { create: true });
}

export async function deleteFile(id: string, filePath: string): Promise<void> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Invalid path");
  let dirHandle = grant.handle;
  for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part);
  await dirHandle.removeEntry(fileName);
}

export async function deleteDirectory(id: string, dirPath: string, recursive = false): Promise<void> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const parts = dirPath.split("/").filter(Boolean);
  const dirName = parts.pop();
  if (!dirName) throw new Error("Invalid path");
  let parentHandle = grant.handle;
  for (const part of parts) parentHandle = await parentHandle.getDirectoryHandle(part);
  await parentHandle.removeEntry(dirName, { recursive });
}

export async function exists(id: string, path: string): Promise<boolean> {
  const grant = grantedDirectories.get(id);
  if (!grant) return false;
  const parts = path.split("/").filter(Boolean);
  const targetName = parts.pop();
  if (!targetName) return true;
  try {
    let dirHandle = grant.handle;
    for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part);
    try { await dirHandle.getFileHandle(targetName); return true; } catch { await dirHandle.getDirectoryHandle(targetName); return true; }
  } catch { return false; }
}

export async function getFileInfo(id: string, filePath: string): Promise<FileEntry | null> {
  const grant = grantedDirectories.get(id);
  if (!grant) return null;
  const parts = filePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) return null;
  try {
    let dirHandle = grant.handle;
    for (const part of parts) dirHandle = await dirHandle.getDirectoryHandle(part);
    try {
      const file = await (await dirHandle.getFileHandle(fileName)).getFile();
      return { name: fileName, path: filePath, isDirectory: false, size: file.size, lastModified: file.lastModified };
    } catch {
      await dirHandle.getDirectoryHandle(fileName);
      return { name: fileName, path: filePath, isDirectory: true };
    }
  } catch { return null; }
}

export async function searchFiles(id: string, pattern: string, maxResults = 100): Promise<FileEntry[]> {
  const grant = grantedDirectories.get(id);
  if (!grant) throw new Error("No access: " + id);
  const results: FileEntry[] = [];
  const regex = new RegExp(pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, "."), "i");
  async function search(handle: FileSystemDirectoryHandle, currentPath: string) {
    if (results.length >= maxResults) return;
    // @ts-expect-error
    for await (const [name, entryHandle] of handle.entries()) {
      if (results.length >= maxResults) return;
      const entryPath = currentPath ? currentPath + "/" + name : name;
      if (entryHandle.kind === "directory") await search(entryHandle as FileSystemDirectoryHandle, entryPath);
      else if (regex.test(name) || regex.test(entryPath)) {
        try { const f = await (entryHandle as FileSystemFileHandle).getFile(); results.push({ name, path: entryPath, isDirectory: false, size: f.size, lastModified: f.lastModified }); }
        catch { results.push({ name, path: entryPath, isDirectory: false }); }
      }
    }
  }
  await search(grant.handle, "");
  return results;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + " MB";
  return (bytes / 1073741824).toFixed(1) + " GB";
}
