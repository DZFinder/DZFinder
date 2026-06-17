import { inferenceRegistry } from "@agentix/inference";
import type { SWMessage, UIMessage, ModelConfig } from "@agentix/inference";
import { DEFAULT_MODEL_CONFIG, DEFAULT_GENERATION_CONFIG } from "../genai/default-config";

// Content script → Background messages (not part of SWMessage)
type ContentScriptMessage =
  | { type: "ELEMENT_PICKED"; text: string; tagName: string }
  | { type: "PICK_ELEMENT_DEACTIVATE" }
  | { type: "PAGE_CONTENT"; title: string; url: string; text: string };

type BackgroundMessage = SWMessage | ContentScriptMessage;

// ─── Helper: send message to side panel ──────────────────────────────────────

/** Persistent port opened by the side panel — used for high-frequency streaming. */
let sidePanelPort: chrome.runtime.Port | null = null;

function sendToSidePanel(data: UIMessage) {
  // Prefer the persistent port: avoids the MV3 sendMessage batching issue
  // that causes all tokens to arrive at once instead of one-by-one.
  if (sidePanelPort) {
    try {
      sidePanelPort.postMessage(data);
      return;
    } catch {
      sidePanelPort = null;
    }
  }
  // Fallback for when the port is not yet open (e.g. non-streaming messages).
  try {
    const result = chrome.runtime.sendMessage(data) as Promise<unknown> | undefined;
    result?.catch?.(() => {
      // Side panel may not be open — safe to ignore
    });
  } catch {
    // Side panel not open
  }
}

// ─── State ───────────────────────────────────────────────────────────────────

let currentModelConfig: ModelConfig = DEFAULT_MODEL_CONFIG;
let activeRequestId: string | null = null;

// ─── Download tracking (persisted in chrome.storage.local) ───────────────────

const DOWNLOADS_STORAGE_KEY = "agentix-downloaded-models";

async function getStoredDownloads(): Promise<Record<string, true>> {
  const result = await chrome.storage.local.get(DOWNLOADS_STORAGE_KEY);
  return (result[DOWNLOADS_STORAGE_KEY] as Record<string, true>) ?? {};
}

async function markCached(key: string): Promise<void> {
  const current = await getStoredDownloads();
  await chrome.storage.local.set({ [DOWNLOADS_STORAGE_KEY]: { ...current, [key]: true } });
}

async function unmarkCached(key: string): Promise<void> {
  const current = await getStoredDownloads();
  delete current[key];
  await chrome.storage.local.set({ [DOWNLOADS_STORAGE_KEY]: current });
}

async function startDownload(key: string, repoId: string, dtype: string): Promise<void> {
  // HuggingFace downloader removed.
  // We only support proxy now, which doesn't need to be downloaded.
  throw new Error("Local model downloading is no longer supported.");
}

// ─── Context Menu Registration ───────────────────────────────────────────────

function registerContextMenus() {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: "agentix-ask",
      title: 'Ask AI about "%s"',
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "agentix-explain",
      title: 'Explain "%s"',
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "agentix-summarize",
      title: 'Summarize "%s"',
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "agentix-rewrite",
      title: 'Rewrite "%s"',
      contexts: ["selection"],
    });
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!info.selectionText || !tab?.windowId) return;

    const actions: Record<string, "ask" | "explain" | "summarize" | "rewrite"> = {
      "agentix-ask": "ask",
      "agentix-explain": "explain",
      "agentix-summarize": "summarize",
      "agentix-rewrite": "rewrite",
    };

    const action = actions[info.menuItemId as string];
    if (!action) return;

    // Open side panel first
    await chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});

    // Give the side panel time to mount and register its message listener
    await new Promise((r) => setTimeout(r, 600));

    // Delegate generation entirely to the SidePanel via CONTEXT_INJECT.
    // This ensures currentRequestId is set correctly so TOKEN messages render.
    sendToSidePanel({
      type: "CONTEXT_INJECT",
      action,
      text: info.selectionText,
      url: tab.url ?? "",
      pageTitle: tab.title ?? "",
    });
  });
}

// ─── Message Handler ──────────────────────────────────────────────────────────

export default defineBackground(() => {
  // Set up side panel behavior (Chrome-only)
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err: unknown) => console.error(err));
  }

  // Register context menus and their handlers
  registerContextMenus();

  // Accept a persistent port from the side panel for live token streaming.
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === "agentix-sidepanel") {
      sidePanelPort = port;
      port.onDisconnect.addListener(() => {
        sidePanelPort = null;
      });
    }
  });

  chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse) => {
    // ── Messages FROM content scripts ────────────────────────────────────────
    if (sender.tab) {
      // Only accept content-script messages from real http/https pages.
      // Reject chrome://, file://, data: and extension pages to prevent spoofing.
      const url = sender.tab.url ?? "";
      if (!url.startsWith("http://") && !url.startsWith("https://")) {
        sendResponse({ error: "Rejected: unsupported origin" });
        return true;
      }

      if (message.type === "ELEMENT_PICKED") {
        sendToSidePanel({
          type: "ELEMENT_PICKED",
          text: message.text,
          tagName: message.tagName,
          url: sender.tab.url ?? "",
        });
      } else if (message.type === "PICK_ELEMENT_DEACTIVATE") {
        // ESC pressed in content script — notify side panel to reset button state
        sendToSidePanel({ type: "STATUS", status: "pick-element-cancelled" });
      }
      sendResponse({ ok: true });
      return true;
    }

    // ── Messages FROM side panel / popup ─────────────────────────────────────
    // At this point, content script messages have been handled above, 
    // so we can safely cast to SWMessage
    handleMessage(message as SWMessage, sendResponse);
    return true; // Keep port open for async response
  });
});

async function handleMessage(
  message: SWMessage,
  sendResponse: (response: unknown) => void,
): Promise<void> {
  console.log("[BG] handleMessage type:", message.type);
  switch (message.type) {
    case "LOAD_MODEL": {
      console.log("[Background] Received LOAD_MODEL:", message.payload);
      currentModelConfig = message.payload;
      try {
        sendToSidePanel({ type: "STATUS", status: "loading" });
        const start = performance.now();

        await inferenceRegistry.load(message.payload, (event) => {
          sendToSidePanel({ type: "MODEL_PROGRESS", event });
        });

        const loadTimeMs = performance.now() - start;
        sendToSidePanel({
          type: "MODEL_LOADED",
          modelId: message.payload.modelId,
          loadTimeMs,
        });
        sendResponse({ ok: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        sendToSidePanel({ type: "MODEL_ERROR", error: msg });
        sendResponse({ error: msg });
      }
      break;
    }

    case "UNLOAD_MODEL": {
      await inferenceRegistry.unloadActive();
      sendToSidePanel({ type: "STATUS", status: "idle" });
      sendResponse({ ok: true });
      break;
    }

    case "GENERATE": {
      activeRequestId = message.requestId;
      try {
        // Map ChatMessage to simple format expected by runGeneration
        const simpleMessages = message.payload.messages.map((m: { role: string; content: string | unknown[] }) => ({
          role: m.role,
          content: typeof m.content === "string" 
            ? m.content 
            : (m.content as Array<{ type: string; text?: string }>).filter(p => p.type === "text").map(p => p.text ?? "").join("\n"),
        }));
        const result = await runGeneration(
          simpleMessages,
          message.requestId,
          message.payload.signal,
        );
        sendResponse(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const userMsg = msg.includes("Not enough memory")
          ? "Not enough GPU memory. Try a smaller model or quantization."
          : msg;
        sendToSidePanel({ type: "MODEL_ERROR", error: userMsg });
        sendResponse({ error: userMsg });
      }
      break;
    }

    case "ABORT": {
      inferenceRegistry.getActive()?.abort();
      activeRequestId = null;
      sendResponse({ ok: true });
      break;
    }

    case "GET_STATUS": {
      const provider = inferenceRegistry.getActive();
      sendResponse({
        isLoaded: provider?.isLoaded() ?? false,
        metrics: provider?.getMetrics() ?? null,
      });
      break;
    }

    case "GET_METRICS": {
      const provider = inferenceRegistry.getActive();
      sendResponse({ metrics: provider?.getMetrics() ?? null });
      break;
    }

    // ── Download management ──────────────────────────────────────────────────

    case "DOWNLOAD_MODEL": {
      const { key, dtype, huggingFaceRepo } = message.payload;
      sendResponse({ ok: true }); // ACK immediately; progress arrives via sendToSidePanel
      void startDownload(key, huggingFaceRepo, dtype);
      break;
    }

    case "CANCEL_DOWNLOAD": {
      sendResponse({ ok: true });
      break;
    }

    case "DELETE_MODEL": {
      const { key, repoId } = message.payload;
      await unmarkCached(key);
      sendToSidePanel({ type: "DELETE_COMPLETE", key, repoId });
      sendResponse({ ok: true });
      break;
    }

    case "GET_CACHED_MODELS": {
      const stored = await getStoredDownloads();
      sendResponse({ cachedKeys: Object.keys(stored) });
      break;
    }

    // ── Page context ──────────────────────────────────────────────────────────

    case "SET_PAGE_CONTEXT_ENABLED": {
      await chrome.storage.local.set({ "agentix-page-context-enabled": message.enabled });
      sendResponse({ ok: true });
      break;
    }

    case "GET_PAGE_CONTENT": {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) { sendResponse({ error: "No active tab" }); break; }
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_CONTENT" }) as { text: string; title: string; url: string };
        sendToSidePanel({ type: "PAGE_CONTENT", text: res.text, title: res.title, url: res.url });
        sendResponse({ ok: true });
      } catch {
        sendResponse({ error: "Could not read page — content script may not be active on this page." });
      }
      break;
    }

    case "PICK_ELEMENT_ACTIVATE": {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        chrome.tabs.sendMessage(tab.id, { type: "PICK_ELEMENT_ACTIVATE" }).catch(() => {});
      }
      sendResponse({ ok: true });
      break;
    }

    case "PICK_ELEMENT_DEACTIVATE": {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        chrome.tabs.sendMessage(tab.id, { type: "PICK_ELEMENT_DEACTIVATE" }).catch(() => {});
      }
      sendResponse({ ok: true });
      break;
    }

    default:
      sendResponse({ error: "Unknown message type" });
  }
}

async function runGeneration(
  messages: Array<{ role: string; content: string }>,
  requestId?: string,
  signal?: AbortSignal,
): Promise<{ cleanedOutput: string; tps: number }> {
  const provider = inferenceRegistry.getActive();
  if (!provider?.isLoaded()) {
    // Auto-load default model if none loaded
    await inferenceRegistry.load(currentModelConfig, (event) => {
      sendToSidePanel({ type: "MODEL_PROGRESS", event });
    });
  }

  const activeProvider = inferenceRegistry.getActive()!;
  let cleanedOutput = "";
  let tps = 0;

  const chatMessages = messages.map((m, i) => ({
    id: String(i),
    role: m.role as "user" | "assistant" | "system",
    content: m.content,
    timestamp: Date.now(),
  }));

  const generator = activeProvider.generate({
    messages: chatMessages,
    config: DEFAULT_GENERATION_CONFIG,
    signal,
  });

  for await (const token of generator) {
    if (requestId && requestId !== activeRequestId) break;
    if (token.isFinal) {
      tps = token.tps ?? tps;
      const metrics = activeProvider.getMetrics();
      if (requestId) {
        sendToSidePanel({ type: "GENERATION_END", metrics, requestId, cleanedOutput });
      }
      break;
    }
    cleanedOutput += token.text;
    if (requestId) {
      console.log("[BG] sending TOKEN", { reqId: requestId, len: token.text.length, preview: token.text.slice(0, 30) });
      sendToSidePanel({ type: "TOKEN", text: token.text, state: token.state, requestId });
    }
  }

  console.log("[BG] runGeneration done, cleanedOutput length:", cleanedOutput.length);
  return { cleanedOutput, tps };
}
