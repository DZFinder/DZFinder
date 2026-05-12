import { defineConfig } from "wxt";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  srcDir: "src",
  webExt: {
    disabled: true, // Use manual loading in chrome://extensions
  },
  manifest: {
    name: "Agentic Automation Companion",
    description:
      "Privacy-first AI assistant running locally via WebGPU. No data leaves your device.",
    version: "0.1.0",
    permissions: [
      "sidePanel",
      "storage",
      "activeTab",
      "scripting",
      "contextMenus",
      "unlimitedStorage",
      "identity",
      "clipboardRead"
    ],
    host_permissions: ["<all_urls>"],
    side_panel: {
      default_path: "sidepanel.html",
    },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
    web_accessible_resources: [
      {
        resources: ["*.wasm", "*.onnx", "*.bin"],
        // Empty matches: these files are only needed by extension pages and the service worker.
        // Setting matches:[] prevents any external website from fetching them,
        // blocking extension-presence fingerprinting via chrome-extension:// URLs.
        matches: [],
      },
    ],
  },
  vite: () => ({
    plugins: [react(), tailwindcss()],
    // Load .env from the workspace root (two levels up from apps/wxt/)
    envDir: "../../",
    optimizeDeps: {
      exclude: ["@huggingface/transformers"],
    },
    build: {
      rollupOptions: {
        external: [],
      },
    },
    resolve: {
      alias: {
        // Stubs for Node-only modules referenced in @huggingface/transformers
        sharp: new URL("./src/stubs/sharp.ts", import.meta.url).pathname,
        fs: new URL("./src/stubs/fs.ts", import.meta.url).pathname,
        "node:fs": new URL("./src/stubs/fs.ts", import.meta.url).pathname,
        "onnxruntime-node": new URL("./src/stubs/onnxruntime-node.ts", import.meta.url).pathname,
      },
    },
    worker: {
      format: "es",
    },
  }),
});
