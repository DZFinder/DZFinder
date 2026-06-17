import type { AgentiXTool, ToolContext } from './imported/types.ts';

const BROWSER_SERVICE_URL = process.env.BROWSER_SERVICE_URL ?? "http://127.0.0.1:8766";

async function callBrowserService(endpoint: string, body: unknown, signal?: AbortSignal): Promise<any> {
  const resp = await fetch(`${BROWSER_SERVICE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({ detail: `HTTP ${resp.status}` }))) as { detail?: string };
    throw new Error(err.detail ?? `HTTP ${resp.status}`);
  }
  return resp.json();
}

export const browserNavigateTool: AgentiXTool = {
  name: "browser_navigate",
  description:
    "Navigate the browser to a URL. Optionally open in a new tab. " +
    "Use this to go to a specific website or page.",
  inputSchema: {
    type: "object",
    properties: {
      url: { type: "string", description: "The URL to navigate to" },
      newTab: { type: "boolean", description: "Open in a new tab (default: false)" },
    },
    required: ["url"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { url, newTab } = input as { url: string; newTab?: boolean };
    try {
      const result = await callBrowserService("/navigate", { url, new_tab: newTab ?? false }, context?.signal);
      return { success: true, url: result.url, title: result.title, tabId: result.tab_id };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "navigation"],
  version: "1.0.0",
};

export const browserGoBackTool: AgentiXTool = {
  name: "browser_go_back",
  description: "Navigate back in browser history. Equivalent to clicking the browser back button.",
  inputSchema: {
    type: "object",
    properties: {},
  },
  handler: async (_input: unknown, context?: ToolContext) => {
    try {
      const result = await callBrowserService("/go-back", {}, context?.signal);
      return { success: true, url: result.url, title: result.title };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "navigation"],
  version: "1.0.0",
};

export const browserSearchTool: AgentiXTool = {
  name: "browser_search",
  description:
    "Search the web using a search engine (DuckDuckGo by default, also supports Google and Bing). " +
    "Returns the search results page URL and title.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "The search query" },
      engine: {
        type: "string",
        description: "Search engine: duckduckgo, google, or bing",
        enum: ["duckduckgo", "google", "bing"],
      },
    },
    required: ["query"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { query, engine } = input as { query: string; engine?: string };
    try {
      const result = await callBrowserService("/search", { query, engine: engine ?? "duckduckgo" }, context?.signal);
      return { success: true, url: result.url, title: result.title };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "search"],
  version: "1.0.0",
};

export const browserGetStateTool: AgentiXTool = {
  name: "browser_get_state",
  description:
    "Get the current browser page state including URL, title, interactive elements, forms, " +
    "headings, links, and text content. This is the primary tool for understanding what's on the page " +
    "before taking actions. Returns a structured DOM snapshot with CSS selectors for each element.",
  inputSchema: {
    type: "object",
    properties: {
      includeText: { type: "boolean", description: "Include page text content (default: true)" },
      maxElements: { type: "number", description: "Max interactive elements to return (default: 100)" },
    },
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { includeText = true, maxElements = 100 } = input as { includeText?: boolean; maxElements?: number };
    try {
      const result = await callBrowserService("/get-state", { include_text: includeText, max_elements: maxElements }, context?.signal);
      return { success: true, state: result.state, llmFormatted: result.llm_formatted };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "observation"],
  version: "1.0.0",
};

export const browserClickTool: AgentiXTool = {
  name: "browser_click",
  description:
    "Click an element on the page by its CSS selector. Use browser_get_state first to find the selector. " +
    "Supports clicking buttons, links, checkboxes, and any clickable element.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the element to click" },
      index: { type: "number", description: "0-based index if multiple elements match (default: 0)" },
    },
    required: ["selector"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector, index } = input as { selector: string; index?: number };
    try {
      const result = await callBrowserService("/click", { selector, index: index ?? 0 }, context?.signal);
      return { success: true, clicked: result.clicked, newUrl: result.new_url };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserTypeTool: AgentiXTool = {
  name: "browser_type",
  description:
    "Type text into an input field, textarea, or contenteditable element. " +
    "Optionally clear the field first before typing. " +
    "Use browser_get_state to find the correct CSS selector for the input element.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the input element" },
      text: { type: "string", description: "Text to type into the element" },
      clear: { type: "boolean", description: "Clear the field before typing (default: true)" },
      pressEnter: { type: "boolean", description: "Press Enter after typing (default: false)" },
    },
    required: ["selector", "text"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector, text, clear, pressEnter } = input as { selector: string; text: string; clear?: boolean; pressEnter?: boolean };
    try {
      const result = await callBrowserService("/type", {
        selector,
        text,
        clear: clear ?? true,
        press_enter: pressEnter ?? false,
      }, context?.signal);
      return { success: true, value: result.value };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserSelectTool: AgentiXTool = {
  name: "browser_select_option",
  description:
    "Select an option in a dropdown (<select>) element by its visible text. " +
    "Use browser_get_dropdown_options first to see available options.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the <select> element" },
      option: { type: "string", description: "Visible text of the option to select" },
    },
    required: ["selector", "option"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector, option } = input as { selector: string; option: string };
    try {
      const result = await callBrowserService("/select", { selector, option }, context?.signal);
      return { success: true, value: result.value };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserScrollTool: AgentiXTool = {
  name: "browser_scroll",
  description:
    "Scroll the page up or down. Can scroll by pages (0.5 = half page, 1 = full page, 10 = to bottom). " +
    "Optionally scroll within a specific element by providing a selector.",
  inputSchema: {
    type: "object",
    properties: {
      direction: { type: "string", description: "Scroll direction: down or up", enum: ["down", "up"] },
      pages: { type: "number", description: "Amount to scroll in pages (0.5=half, 1=full, 10=to end). Default: 1" },
      selector: { type: "string", description: "Optional CSS selector to scroll within a specific element" },
    },
    required: ["direction"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { direction, pages, selector } = input as { direction: string; pages?: number; selector?: string };
    try {
      const result = await callBrowserService("/scroll", {
        direction,
        pages: pages ?? 1,
        selector: selector ?? null,
      }, context?.signal);
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserHoverTool: AgentiXTool = {
  name: "browser_hover",
  description: "Hover over an element by its CSS selector. Useful for revealing dropdown menus or tooltips.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the element to hover over" },
    },
    required: ["selector"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector } = input as { selector: string };
    try {
      const result = await callBrowserService("/hover", { selector }, context?.signal);
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserSendKeysTool: AgentiXTool = {
  name: "browser_send_keys",
  description:
    "Press keyboard keys or shortcuts. Supports single keys (Enter, Escape, Tab, Backspace) " +
    "and combinations (Control+a, Control+c, Control+v, Shift+Tab). " +
    "Use this for keyboard shortcuts or when no specific element is targeted.",
  inputSchema: {
    type: "object",
    properties: {
      keys: {
        type: "string",
        description: "Keys to press. Use + for combinations: 'Control+a', 'Enter', 'Escape', 'Tab'",
      },
    },
    required: ["keys"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { keys } = input as { keys: string };
    try {
      const result = await callBrowserService("/send-keys", { keys }, context?.signal);
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserUploadFileTool: AgentiXTool = {
  name: "browser_upload_file",
  description: "Upload a file to a file input element. The element must be a <input type='file'>.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the file input element" },
      filePath: { type: "string", description: "Absolute path to the file to upload" },
    },
    required: ["selector", "filePath"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector, filePath } = input as { selector: string; filePath: string };
    try {
      const result = await callBrowserService("/upload-file", { selector, file_path: filePath }, context?.signal);
      return { success: true, files: result.files };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "interaction"],
  version: "1.0.0",
};

export const browserScreenshotTool: AgentiXTool = {
  name: "browser_screenshot",
  description:
    "Take a screenshot of the current browser page. Returns a base64-encoded PNG image. " +
    "Use this to visually verify page state when text-based state is insufficient.",
  inputSchema: {
    type: "object",
    properties: {
      savePath: { type: "string", description: "Optional file path to save the screenshot" },
      fullPage: { type: "boolean", description: "Capture full page instead of viewport (default: false)" },
    },
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { savePath, fullPage } = input as { savePath?: string; fullPage?: boolean };
    try {
      const result = await callBrowserService("/screenshot", {
        save_path: savePath ?? null,
        full_page: fullPage ?? false,
      }, context?.signal);
      return { success: true, imageBase64: result.image_base64, path: result.path };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "observation"],
  version: "1.0.0",
};

export const browserExtractTool: AgentiXTool = {
  name: "browser_extract",
  description:
    "Extract structured data from the current page using an LLM. " +
    "Provide a query describing what to extract and optionally a JSON schema for structured output. " +
    "Supports extracting text, links, images, and tabular data.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "What to extract from the page" },
      outputSchema: {
        type: "object",
        description: "Optional JSON Schema for structured extraction output",
        additionalProperties: true,
      },
      extractLinks: { type: "boolean", description: "Include URLs in extraction (default: false)" },
      extractImages: { type: "boolean", description: "Include image URLs in extraction (default: false)" },
    },
    required: ["query"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { query, outputSchema, extractLinks, extractImages } = input as {
      query: string; outputSchema?: Record<string, unknown>; extractLinks?: boolean; extractImages?: boolean;
    };
    try {
      const result = await callBrowserService("/extract", {
        query,
        output_schema: outputSchema ?? null,
        extract_links: extractLinks ?? false,
        extract_images: extractImages ?? false,
      }, context?.signal);
      return { success: true, data: result.data };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "extraction"],
  version: "1.0.0",
};

export const browserFindElementsTool: AgentiXTool = {
  name: "browser_find_elements",
  description:
    "Find elements on the page by CSS selector. Returns matching elements with their selectors, " +
    "text content, and attributes. Useful for locating specific elements before interacting with them.",
  inputSchema: {
    type: "object",
    properties: {
      cssSelector: { type: "string", description: "CSS selector to search for" },
      maxResults: { type: "number", description: "Maximum number of results (default: 20)" },
    },
    required: ["cssSelector"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { cssSelector, maxResults } = input as { cssSelector: string; maxResults?: number };
    try {
      const result = await callBrowserService("/find-elements", {
        css_selector: cssSelector,
        max_results: maxResults ?? 20,
      }, context?.signal);
      return { success: true, elements: result.elements, count: result.count };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "observation"],
  version: "1.0.0",
};

export const browserGetDropdownOptionsTool: AgentiXTool = {
  name: "browser_get_dropdown_options",
  description: "Get all available options in a dropdown (<select>) element. Returns option texts and values.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the <select> element" },
    },
    required: ["selector"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector } = input as { selector: string };
    try {
      const result = await callBrowserService("/get-dropdown-options", { selector }, context?.signal);
      return { success: true, options: result.options, currentValue: result.current_value };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "observation"],
  version: "1.0.0",
};

export const browserSearchPageTool: AgentiXTool = {
  name: "browser_search_page",
  description:
    "Search for text or a regex pattern within the current page content. " +
    "Returns matches with surrounding context and element locations.",
  inputSchema: {
    type: "object",
    properties: {
      pattern: { type: "string", description: "Text or regex pattern to search for" },
      maxResults: { type: "number", description: "Maximum number of matches (default: 10)" },
    },
    required: ["pattern"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { pattern, maxResults } = input as { pattern: string; maxResults?: number };
    try {
      const result = await callBrowserService("/search-page", {
        pattern,
        max_results: maxResults ?? 10,
      }, context?.signal);
      return { success: true, matches: result.matches, count: result.count };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "observation"],
  version: "1.0.0",
};

export const browserListTabsTool: AgentiXTool = {
  name: "browser_list_tabs",
  description: "List all open browser tabs with their IDs, URLs, and titles.",
  inputSchema: {
    type: "object",
    properties: {},
  },
  handler: async (_input: unknown, context?: ToolContext) => {
    try {
      const result = await callBrowserService("/tabs", {}, context?.signal);
      return { success: true, tabs: result.tabs, activeTab: result.active_tab };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "tabs"],
  version: "1.0.0",
};

export const browserSwitchTabTool: AgentiXTool = {
  name: "browser_switch_tab",
  description: "Switch to a different browser tab by its tab ID.",
  inputSchema: {
    type: "object",
    properties: {
      tabId: { type: "string", description: "The tab ID to switch to" },
    },
    required: ["tabId"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { tabId } = input as { tabId: string };
    try {
      const result = await callBrowserService("/tab/switch", { tab_id: tabId }, context?.signal);
      return { success: true, url: result.url, title: result.title };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "tabs"],
  version: "1.0.0",
};

export const browserCloseTabTool: AgentiXTool = {
  name: "browser_close_tab",
  description: "Close a browser tab by its tab ID. If no tabId is provided, closes the current tab.",
  inputSchema: {
    type: "object",
    properties: {
      tabId: { type: "string", description: "The tab ID to close (default: current tab)" },
    },
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { tabId } = input as { tabId?: string };
    try {
      const result = await callBrowserService("/tab/close", { tab_id: tabId ?? null }, context?.signal);
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "tabs"],
  version: "1.0.0",
};

export const browserWaitTool: AgentiXTool = {
  name: "browser_wait",
  description:
    "Wait for a condition before proceeding. Can wait for a duration (seconds), " +
    "for an element to appear (by CSS selector), or for a navigation to complete.",
  inputSchema: {
    type: "object",
    properties: {
      seconds: { type: "number", description: "Wait for this many seconds (max 30)" },
      selector: { type: "string", description: "Wait for element matching this CSS selector to appear" },
      navigation: { type: "boolean", description: "Wait for page navigation to complete" },
    },
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { seconds, selector, navigation } = input as { seconds?: number; selector?: string; navigation?: boolean };
    try {
      const result = await callBrowserService("/wait", {
        seconds: seconds ?? null,
        selector: selector ?? null,
        navigation: navigation ?? false,
      }, context?.signal);
      return { success: true, condition: result.condition };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "control"],
  version: "1.0.0",
};

export const browserSavePdfTool: AgentiXTool = {
  name: "browser_save_pdf",
  description: "Save the current page as a PDF file.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "File path to save the PDF" },
    },
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { path } = input as { path?: string };
    try {
      const result = await callBrowserService("/save-pdf", { path: path ?? null }, context?.signal);
      return { success: true, path: result.path };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "export"],
  version: "1.0.0",
};

export const browserHighlightTool: AgentiXTool = {
  name: "browser_highlight",
  description:
    "Highlight an element on the page with a visual indicator. Useful for debugging " +
    "to confirm you're targeting the correct element before clicking or typing.",
  inputSchema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector of the element to highlight" },
      remove: { type: "boolean", description: "Remove highlight instead of adding (default: false)" },
    },
    required: ["selector"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { selector, remove } = input as { selector: string; remove?: boolean };
    try {
      const result = await callBrowserService("/highlight", { selector, remove: remove ?? false }, context?.signal);
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  toolCategory: "built-in",
  category: "browser",
  tags: ["browser", "debug"],
  version: "1.0.0",
};

export const allBrowserTools: AgentiXTool[] = [
  browserNavigateTool,
  browserGoBackTool,
  browserSearchTool,
  browserGetStateTool,
  browserClickTool,
  browserTypeTool,
  browserSelectTool,
  browserScrollTool,
  browserHoverTool,
  browserSendKeysTool,
  browserUploadFileTool,
  browserScreenshotTool,
  browserExtractTool,
  browserFindElementsTool,
  browserGetDropdownOptionsTool,
  browserSearchPageTool,
  browserListTabsTool,
  browserSwitchTabTool,
  browserCloseTabTool,
  browserWaitTool,
  browserSavePdfTool,
  browserHighlightTool,
];
