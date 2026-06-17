/**
 * Browser Tools Factory
 * Creates AgentiXTool definitions that use the browser bridge.
 */

import type { AgentiXTool } from "./imported/types";
import type { BrowserBridge } from "./browser-bridge";

export function createFilesystemTools(
  bridge: BrowserBridge,
  grantedFolders: Array<{ id: string; name: string }>
): AgentiXTool[] {
  const folderDesc = grantedFolders.map(f => f.name + " (id: " + f.id + ")").join(", ");

  return [
    {
      name: "browser/fs/list",
      description: "List directory contents. Folders: " + folderDesc,
      category: "browser",
      tags: ["filesystem", "browser"],
      inputSchema: {
        type: "object",
        properties: {
          directoryId: { type: "string", description: "Folder ID" },
          path: { type: "string", description: "Relative path" }
        },
        required: ["directoryId"]
      },
      handler: async (input: unknown) => {
        const { directoryId, path } = input as { directoryId: string; path?: string };
        return await bridge.fs.list(directoryId, path || "");
      }
    },
    {
      name: "browser/fs/read",
      description: "Read file contents as text",
      category: "browser",
      tags: ["filesystem", "browser"],
      inputSchema: {
        type: "object",
        properties: {
          directoryId: { type: "string" },
          path: { type: "string" }
        },
        required: ["directoryId", "path"]
      },
      handler: async (input: unknown) => {
        const { directoryId, path } = input as { directoryId: string; path: string };
        return await bridge.fs.read(directoryId, path);
      }
    },
    {
      name: "browser/fs/write",
      description: "Write text to file",
      category: "browser",
      tags: ["filesystem", "browser"],
      inputSchema: {
        type: "object",
        properties: {
          directoryId: { type: "string" },
          path: { type: "string" },
          content: { type: "string" }
        },
        required: ["directoryId", "path", "content"]
      },
      handler: async (input: unknown) => {
        const { directoryId, path, content } = input as { directoryId: string; path: string; content: string };
        await bridge.fs.write(directoryId, path, content);
        return { success: true };
      }
    },
    {
      name: "browser/fs/search",
      description: "Search files by glob pattern",
      category: "browser",
      tags: ["filesystem", "browser"],
      inputSchema: {
        type: "object",
        properties: {
          directoryId: { type: "string" },
          pattern: { type: "string" }
        },
        required: ["directoryId", "pattern"]
      },
      handler: async (input: unknown) => {
        const { directoryId, pattern } = input as { directoryId: string; pattern: string };
        return await bridge.fs.search(directoryId, pattern);
      }
    }
  ];
}

export function createPageTools(bridge: BrowserBridge): AgentiXTool[] {
  return [
    {
      name: "browser/page/getContent",
      description: "Get page text, title, URL",
      category: "browser",
      tags: ["page", "browser"],
      inputSchema: { type: "object", properties: {} },
      handler: async () => bridge.page.getContent()
    },
    {
      name: "browser/page/snapshot",
      description: "Get DOM snapshot with elements",
      category: "browser",
      tags: ["page", "browser"],
      inputSchema: { type: "object", properties: {} },
      handler: async () => bridge.page.snapshot()
    },
    {
      name: "browser/page/click",
      description: "Click element by selector",
      category: "browser",
      tags: ["page", "browser"],
      inputSchema: {
        type: "object",
        properties: { selector: { type: "string" } },
        required: ["selector"]
      },
      handler: async (input: unknown) => {
        const { selector } = input as { selector: string };
        return bridge.page.click(selector);
      }
    },
    {
      name: "browser/page/type",
      description: "Type text into input",
      category: "browser",
      tags: ["page", "browser"],
      inputSchema: {
        type: "object",
        properties: { selector: { type: "string" }, text: { type: "string" } },
        required: ["selector", "text"]
      },
      handler: async (input: unknown) => {
        const { selector, text } = input as { selector: string; text: string };
        return bridge.page.type(selector, text);
      }
    }
  ];
}

export function createClipboardTools(bridge: BrowserBridge): AgentiXTool[] {
  return [
    {
      name: "browser/clipboard/read",
      description: "Read clipboard text",
      category: "browser",
      tags: ["clipboard", "browser"],
      inputSchema: { type: "object", properties: {} },
      handler: async () => bridge.clipboard.readText()
    },
    {
      name: "browser/clipboard/write",
      description: "Write text to clipboard",
      category: "browser",
      tags: ["clipboard", "browser"],
      inputSchema: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"]
      },
      handler: async (input: unknown) => {
        const { text } = input as { text: string };
        await bridge.clipboard.writeText(text);
        return { success: true };
      }
    }
  ];
}

export function createAudioTools(bridge: BrowserBridge): AgentiXTool[] {
  return [
    {
      name: "browser/audio/start",
      description: "Start audio recording",
      category: "browser",
      tags: ["audio", "browser"],
      inputSchema: { type: "object", properties: {} },
      handler: async () => bridge.audio.startRecording()
    },
    {
      name: "browser/audio/stop",
      description: "Stop recording and get audio",
      category: "browser",
      tags: ["audio", "browser"],
      inputSchema: { type: "object", properties: {} },
      handler: async () => bridge.audio.stopRecording()
    }
  ];
}

export function createBrowserTools(
  bridge: BrowserBridge,
  capabilities: {
    grantedFolders?: Array<{ id: string; name: string }>;
    pageContextEnabled?: boolean;
  }
): AgentiXTool[] {
  const tools: AgentiXTool[] = [];

  if (capabilities.grantedFolders?.length) {
    tools.push(...createFilesystemTools(bridge, capabilities.grantedFolders));
  }

  if (capabilities.pageContextEnabled) {
    tools.push(...createPageTools(bridge));
  }

  tools.push(...createClipboardTools(bridge));
  tools.push(...createAudioTools(bridge));

  return tools;
}
