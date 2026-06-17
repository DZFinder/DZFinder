/**
 * Browser Bridge Handler
 * 
 * Executes browser-side operations requested by the backend orchestrator.
 * This is the frontend half of the bidirectional browser bridge.
 */

import type { BrowserRequest, BrowserResult } from "./types";
import * as fsAccess from "../filesystem/fs-access";

let audioRecorderRef: {
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<Blob | null>;
  isRecording: boolean;
  duration: number;
} | null = null;

export function setAudioRecorder(recorder: typeof audioRecorderRef) {
  audioRecorderRef = recorder;
}

export async function executeBrowserRequest(request: BrowserRequest): Promise<BrowserResult> {
  console.log("[BrowserBridge] Executing:", request.capability, request.method, request.params);
  
  try {
    let data: unknown;
    
    switch (request.capability) {
      case "fs":
        data = await executeFileSystemRequest(request.method, request.params);
        break;
      case "page":
        data = await executePageRequest(request.method, request.params);
        break;
      case "audio":
        data = await executeAudioRequest(request.method, request.params);
        break;
      case "clipboard":
        data = await executeClipboardRequest(request.method, request.params);
        break;
      case "storage":
        data = await executeStorageRequest(request.method, request.params);
        break;
      default:
        throw new Error("Unknown capability: " + request.capability);
    }
    
    return { id: request.id, success: true, data };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[BrowserBridge] Error:", errorMessage);
    return { id: request.id, success: false, error: errorMessage };
  }
}

export async function postBrowserResult(
  apiBase: string,
  sessionId: string,
  result: BrowserResult
): Promise<void> {
  try {
    const response = await fetch(apiBase + "/api/agent/browser-result", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, result }),
    });
    
    if (!response.ok) {
      console.error("[BrowserBridge] Failed to post result:", response.status);
    }
  } catch (error) {
    console.error("[BrowserBridge] Failed to post result:", error);
  }
}

async function executeFileSystemRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
  const directoryId = params.directoryId as string;
  const path = (params.path as string) || "";
  
  switch (method) {
    case "list": return await fsAccess.listDirectory(directoryId, path);
    case "read": return await fsAccess.readFile(directoryId, path);
    case "write": {
      await fsAccess.writeFile(directoryId, path, params.content as string);
      return { written: true };
    }
    case "mkdir": {
      await fsAccess.createDirectory(directoryId, path);
      return { created: true };
    }
    case "delete": {
      const info = await fsAccess.getFileInfo(directoryId, path);
      if (info?.isDirectory) {
        await fsAccess.deleteDirectory(directoryId, path, params.recursive as boolean || false);
      } else {
        await fsAccess.deleteFile(directoryId, path);
      }
      return { deleted: true };
    }
    case "search": return await fsAccess.searchFiles(directoryId, params.pattern as string, params.maxResults as number || 100);
    case "exists": return await fsAccess.exists(directoryId, path);
    case "stat": return await fsAccess.getFileInfo(directoryId, path);
    default: throw new Error("Unknown fs method: " + method);
  }
}

async function executePageRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("No active tab found");
  
  switch (method) {
    case "getContent": return await chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_CONTENT" });
    case "snapshot": return await chrome.tabs.sendMessage(tab.id, { type: "GET_DOM_SNAPSHOT" });
    case "click": return await chrome.tabs.sendMessage(tab.id, { type: "EXECUTE_PAGE_ACTION", action: { type: "click", selector: params.selector } });
    case "type": return await chrome.tabs.sendMessage(tab.id, { type: "EXECUTE_PAGE_ACTION", action: { type: "type", selector: params.selector, value: params.text } });
    case "executeActions": {
      const results = [];
      for (const action of params.actions as Array<Record<string, unknown>>) {
        results.push(await chrome.tabs.sendMessage(tab.id, { type: "EXECUTE_PAGE_ACTION", action }));
      }
      return results;
    }
    default: throw new Error("Unknown page method: " + method);
  }
}

async function executeAudioRequest(method: string, _params: Record<string, unknown>): Promise<unknown> {
  if (!audioRecorderRef) throw new Error("Audio recorder not available");
  
  switch (method) {
    case "startRecording": { await audioRecorderRef.startRecording(); return { success: true }; }
    case "stopRecording": {
      const blob = await audioRecorderRef.stopRecording();
      if (!blob) return { success: false, error: "No audio recorded" };
      const arrayBuffer = await blob.arrayBuffer();
      const base64 = btoa(new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ""));
      return { success: true, audioBase64: base64, mimeType: blob.type, durationMs: audioRecorderRef.duration * 1000 };
    }
    case "isRecording": return audioRecorderRef.isRecording;
    default: throw new Error("Unknown audio method: " + method);
  }
}

async function executeClipboardRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
  switch (method) {
    case "readText": return await navigator.clipboard.readText();
    case "writeText": { await navigator.clipboard.writeText(params.text as string); return { written: true }; }
    case "readImages": {
      try {
        const items = await navigator.clipboard.read();
        const images: Array<{ base64: string; mimeType: string; name: string }> = [];
        for (const item of items) {
          for (const type of item.types) {
            if (type.startsWith("image/")) {
              const blob = await item.getType(type);
              const ab = await blob.arrayBuffer();
              images.push({ 
                base64: btoa(new Uint8Array(ab).reduce((d, b) => d + String.fromCharCode(b), "")), 
                mimeType: type, 
                name: "clipboard-" + Date.now() + "." + type.split("/")[1] 
              });
            }
          }
        }
        return images;
      } catch { return []; }
    }
    default: throw new Error("Unknown clipboard method: " + method);
  }
}

async function executeStorageRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
  switch (method) {
    case "localGet": return await chrome.storage.local.get(params.keys as string[]);
    case "localSet": { await chrome.storage.local.set(params.items as Record<string, unknown>); return { set: true }; }
    default: throw new Error("Unknown storage method: " + method);
  }
}
