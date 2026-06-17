/**
 * Browser Bridge Tool
 * 
 * Enables backend orchestrator to execute browser-side operations.
 * The tool emits requests via a callback, and the frontend executes them
 * and returns results via HTTP POST.
 * 
 * Supported capabilities:
 * - fs: File System Access API (list, read, write, delete, search, etc.)
 * - page: DOM operations (snapshot, click, type, scroll, etc.)
 * - audio: Audio recording (start, stop, get chunks)
 * - clipboard: Clipboard operations (read, write)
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

export type BrowserRequestCallback = (request: BrowserRequest) => void;

// Pending requests waiting for browser response
const pendingRequests = new Map<string, {
  resolve: (result: BrowserResult) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}>();

// Default timeout for browser operations (30 seconds)
const DEFAULT_TIMEOUT_MS = 30000;

/**
 * Generate a unique request ID
 */
function generateRequestId(): string {
  return `br-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Create a browser bridge that can send requests to the frontend
 */
export function createBrowserBridge(emitRequest: BrowserRequestCallback) {
  
  async function sendRequest(
    capability: BrowserRequest["capability"],
    method: string,
    params: Record<string, unknown> = {},
    timeoutMs = DEFAULT_TIMEOUT_MS
  ): Promise<unknown> {
    const id = generateRequestId();
    
    return new Promise((resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        pendingRequests.delete(id);
        reject(new Error(`Browser request timed out: ${capability}.${method}`));
      }, timeoutMs);
      
      // Store pending request
      pendingRequests.set(id, { resolve: (r) => resolve(r.data), reject, timeout });
      
      // Emit request to frontend
      emitRequest({ id, capability, method, params });
    });
  }
  
  return {
    // ─── File System Operations ─────────────────────────────────────────────
    fs: {
      /**
       * List contents of a directory
       */
      async list(directoryId: string, path = ""): Promise<Array<{
        name: string;
        path: string;
        isDirectory: boolean;
        size?: number;
        lastModified?: number;
      }>> {
        return sendRequest("fs", "list", { directoryId, path }) as any;
      },
      
      /**
       * Read file contents as text
       */
      async read(directoryId: string, path: string): Promise<string> {
        return sendRequest("fs", "read", { directoryId, path }) as any;
      },
      
      /**
       * Write text content to a file
       */
      async write(directoryId: string, path: string, content: string): Promise<void> {
        await sendRequest("fs", "write", { directoryId, path, content });
      },
      
      /**
       * Create a directory
       */
      async mkdir(directoryId: string, path: string): Promise<void> {
        await sendRequest("fs", "mkdir", { directoryId, path });
      },
      
      /**
       * Delete a file or directory
       */
      async delete(directoryId: string, path: string, recursive = false): Promise<void> {
        await sendRequest("fs", "delete", { directoryId, path, recursive });
      },
      
      /**
       * Search for files matching a pattern
       */
      async search(directoryId: string, pattern: string, maxResults = 100): Promise<Array<{
        name: string;
        path: string;
        isDirectory: boolean;
      }>> {
        return sendRequest("fs", "search", { directoryId, pattern, maxResults }) as any;
      },
      
      /**
       * Check if a path exists
       */
      async exists(directoryId: string, path: string): Promise<boolean> {
        return sendRequest("fs", "exists", { directoryId, path }) as any;
      },
      
      /**
       * Get file metadata
       */
      async stat(directoryId: string, path: string): Promise<{
        name: string;
        path: string;
        isDirectory: boolean;
        size?: number;
        lastModified?: number;
      } | null> {
        return sendRequest("fs", "stat", { directoryId, path }) as any;
      },
    },
    
    // ─── Page Operations ────────────────────────────────────────────────────
    page: {
      /**
       * Get full page content as text
       */
      async getContent(): Promise<{ text: string; title: string; url: string }> {
        return sendRequest("page", "getContent", {}) as any;
      },
      
      /**
       * Capture DOM snapshot with interactive elements
       */
      async snapshot(): Promise<{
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
      }> {
        return sendRequest("page", "snapshot", {}) as any;
      },
      
      /**
       * Click an element
       */
      async click(selector: string): Promise<{ success: boolean; error?: string }> {
        return sendRequest("page", "click", { selector }) as any;
      },
      
      /**
       * Type text into an element
       */
      async type(selector: string, text: string): Promise<{ success: boolean; error?: string }> {
        return sendRequest("page", "type", { selector, text }) as any;
      },
      
      /**
       * Execute multiple page actions in sequence
       */
      async executeActions(actions: Array<{
        type: string;
        selector?: string;
        value?: string;
        [key: string]: unknown;
      }>): Promise<Array<{ success: boolean; error?: string }>> {
        return sendRequest("page", "executeActions", { actions }) as any;
      },
    },
    
    // ─── Audio Operations ───────────────────────────────────────────────────
    audio: {
      /**
       * Start audio recording
       */
      async startRecording(): Promise<{ success: boolean; error?: string }> {
        return sendRequest("audio", "startRecording", {}) as any;
      },
      
      /**
       * Stop audio recording and get the audio blob
       */
      async stopRecording(): Promise<{ 
        success: boolean; 
        audioBase64?: string;
        mimeType?: string;
        durationMs?: number;
        error?: string;
      }> {
        return sendRequest("audio", "stopRecording", {}, 60000) as any; // 60s timeout for audio
      },
      
      /**
       * Check if currently recording
       */
      async isRecording(): Promise<boolean> {
        return sendRequest("audio", "isRecording", {}) as any;
      },
    },
    
    // ─── Clipboard Operations ───────────────────────────────────────────────
    clipboard: {
      /**
       * Read text from clipboard
       */
      async readText(): Promise<string> {
        return sendRequest("clipboard", "readText", {}) as any;
      },
      
      /**
       * Write text to clipboard
       */
      async writeText(text: string): Promise<void> {
        await sendRequest("clipboard", "writeText", { text });
      },
      
      /**
       * Read images from clipboard
       */
      async readImages(): Promise<Array<{ base64: string; mimeType: string; name: string }>> {
        return sendRequest("clipboard", "readImages", {}) as any;
      },
    },
    
    // ─── Storage Operations ─────────────────────────────────────────────────
    storage: {
      /**
       * Get values from local storage
       */
      async localGet(keys: string[]): Promise<Record<string, unknown>> {
        return sendRequest("storage", "localGet", { keys }) as any;
      },
      
      /**
       * Set values in local storage
       */
      async localSet(items: Record<string, unknown>): Promise<void> {
        await sendRequest("storage", "localSet", { items });
      },
    },
  };
}

/**
 * Handle a browser result from the frontend
 */
export function handleBrowserResult(result: BrowserResult): boolean {
  const pending = pendingRequests.get(result.id);
  if (!pending) {
    console.warn(`[BrowserBridge] Received result for unknown request: ${result.id}`);
    return false;
  }
  
  clearTimeout(pending.timeout);
  pendingRequests.delete(result.id);
  
  if (result.success) {
    pending.resolve(result);
  } else {
    pending.reject(new Error(result.error || "Browser operation failed"));
  }
  
  return true;
}

/**
 * Get the number of pending requests
 */
export function getPendingRequestCount(): number {
  return pendingRequests.size;
}

/**
 * Cancel all pending requests
 */
export function cancelAllPendingRequests(): void {
  pendingRequests.forEach((pending, id) => {
    clearTimeout(pending.timeout);
    pending.reject(new Error("All pending requests cancelled"));
  });
  pendingRequests.clear();
}

export type BrowserBridge = ReturnType<typeof createBrowserBridge>;
