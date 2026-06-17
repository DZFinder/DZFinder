/**
 * Browser Bridge Types
 * 
 * Shared types between frontend and backend for the bidirectional browser bridge.
 * This enables the backend orchestrator to request ANY browser-side operation.
 */

export interface BrowserRequest {
  id: string;
  capability: "fs" | "page" | "audio" | "clipboard" | "storage";
  method: string;
  params: Record<string, unknown>;
}

export interface BrowserResult {
  id: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

// File System types
export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  lastModified?: number;
}

// Page types
export interface PageContent {
  text: string;
  title: string;
  url: string;
}

export interface DomSnapshot {
  title: string;
  url: string;
  text: string;
  elements: Array<{
    selector: string;
    tag: string;
    label?: string;
    value?: string;
    type?: string;
  }>;
  forms: Array<{
    selector: string;
    fields: Array<{ name: string; type: string; selector: string }>;
  }>;
}

export interface PageActionResult {
  success: boolean;
  error?: string;
}

// Audio types
export interface AudioRecordingResult {
  success: boolean;
  audioBase64?: string;
  mimeType?: string;
  durationMs?: number;
  error?: string;
}

// Clipboard types
export interface ClipboardImage {
  base64: string;
  mimeType: string;
  name: string;
}
