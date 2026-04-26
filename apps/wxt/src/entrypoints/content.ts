// Content script — runs in page context
// Handles text selection injection, page reading, element picker, and SAM activation

const PAGE_CONTEXT_KEY = "agentix-page-context-enabled";
const MAX_PAGE_TEXT = 60_000; // ~60 KB cap for full-page extraction

/** Extract the most meaningful text from the page (article/main first, then body). */
function extractPageText(): string {
  const el =
    document.querySelector<HTMLElement>("article, main, [role='main'], #content, #main") ??
    document.body;
  const raw = el.innerText ?? "";
  return raw.length > MAX_PAGE_TEXT ? raw.slice(0, MAX_PAGE_TEXT) + "\n…[truncated]" : raw;
}

export default defineContentScript({
  matches: ["<all_urls>"],
  main() {
    // ── Page context toggle (read from storage, watch changes) ─────────────────
    let pageContextEnabled = false;

    chrome.storage.local
      .get(PAGE_CONTEXT_KEY)
      .then((res) => { pageContextEnabled = !!(res[PAGE_CONTEXT_KEY]); })
      .catch(() => {});

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[PAGE_CONTEXT_KEY]) {
        pageContextEnabled = !!(changes[PAGE_CONTEXT_KEY].newValue);
      }
    });

    // ── Text selection → side panel ────────────────────────────────────────────
    let selectionTimeout: ReturnType<typeof setTimeout> | null = null;

    document.addEventListener("mouseup", () => {
      if (!pageContextEnabled) return;
      if (selectionTimeout) clearTimeout(selectionTimeout);
      selectionTimeout = setTimeout(() => {
        const selection = window.getSelection()?.toString().trim();
        if (!selection) return;
        chrome.runtime
          .sendMessage({ type: "CONTEXT_SELECTION", text: selection })
          .catch(() => {});
      }, 300);
    });

    // ── Element picker ─────────────────────────────────────────────────────────
    let pickerCanvas: HTMLCanvasElement | null = null;
    let pickerActive = false;
    let pickerHighlight: HTMLElement | null = null;

    function activatePicker() {
      if (pickerActive) return;
      pickerActive = true;

      // Highlight overlay div
      pickerHighlight = document.createElement("div");
      pickerHighlight.style.cssText = `
        position: fixed; pointer-events: none; z-index: 2147483646;
        outline: 2px dashed rgba(99,102,241,0.85); background: rgba(99,102,241,0.07);
        border-radius: 3px; transition: all 0.08s ease; box-sizing: border-box;
      `;
      document.body.appendChild(pickerHighlight);

      // Transparent capture canvas
      pickerCanvas = document.createElement("canvas");
      pickerCanvas.style.cssText = `
        position: fixed; top: 0; left: 0;
        width: 100vw; height: 100vh;
        z-index: 2147483647; cursor: crosshair; pointer-events: all;
      `;
      pickerCanvas.width = window.innerWidth;
      pickerCanvas.height = window.innerHeight;
      document.body.appendChild(pickerCanvas);

      pickerCanvas.addEventListener("mousemove", onPickerHover);
      pickerCanvas.addEventListener("click", onPickerClick);
      document.addEventListener("keydown", onPickerEsc);
    }

    function deactivatePicker() {
      if (!pickerActive) return;
      pickerActive = false;
      pickerCanvas?.removeEventListener("mousemove", onPickerHover);
      pickerCanvas?.removeEventListener("click", onPickerClick);
      document.removeEventListener("keydown", onPickerEsc);
      pickerCanvas?.remove();
      pickerHighlight?.remove();
      pickerCanvas = null;
      pickerHighlight = null;
    }

    function onPickerHover(e: MouseEvent) {
      if (!pickerHighlight) return;
      // Temporarily hide canvas so elementFromPoint hits the real page
      pickerCanvas!.style.pointerEvents = "none";
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      pickerCanvas!.style.pointerEvents = "all";
      if (!el || el === document.body) {
        pickerHighlight.style.display = "none";
        return;
      }
      const rect = el.getBoundingClientRect();
      pickerHighlight.style.cssText += `
        display: block;
        top: ${rect.top + window.scrollY}px;
        left: ${rect.left + window.scrollX}px;
        width: ${rect.width}px;
        height: ${rect.height}px;
      `;
    }

    function onPickerClick(e: MouseEvent) {
      pickerCanvas!.style.pointerEvents = "none";
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      pickerCanvas!.style.pointerEvents = "all";
      if (el) {
        const MAX_PICK_TEXT = 5_000;
        let text = (el as HTMLElement).innerText?.trim() ?? el.textContent?.trim() ?? "";
        if (text.length > MAX_PICK_TEXT) text = text.slice(0, MAX_PICK_TEXT) + "…";
        if (text) {
          chrome.runtime
            .sendMessage({ type: "ELEMENT_PICKED", text, tagName: el.tagName.toLowerCase() })
            .catch(() => {});
        }
      }
      deactivatePicker();
    }

    function onPickerEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        deactivatePicker();
        chrome.runtime.sendMessage({ type: "PICK_ELEMENT_DEACTIVATE" }).catch(() => {});
      }
    }

    // ── SAM canvas overlay ─────────────────────────────────────────────────────
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let samActive = false;

    function activateSam() {
      if (samActive) return;
      samActive = true;

      canvas = document.createElement("canvas");
      canvas.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 2147483647;
        cursor: crosshair;
        pointer-events: all;
      `;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      document.body.appendChild(canvas);
      ctx = canvas.getContext("2d");

      canvas.addEventListener("click", onCanvasClick);
      canvas.addEventListener("mousemove", onCanvasHover);

      document.addEventListener("keydown", onEscKey);
    }

    function deactivateSam() {
      if (!samActive) return;
      samActive = false;

      canvas?.removeEventListener("click", onCanvasClick);
      canvas?.removeEventListener("mousemove", onCanvasHover);
      canvas?.remove();
      canvas = null;
      ctx = null;

      document.removeEventListener("keydown", onEscKey);
    }

    function onCanvasClick(e: MouseEvent) {
      const x = e.clientX;
      const y = e.clientY;
      const element = document.elementFromPoint(x, y);

      if (element instanceof HTMLImageElement) {
        captureImage(element, x, y);
      }

      deactivateSam();
    }

    function onCanvasHover(e: MouseEvent) {
      if (!ctx || !canvas) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el instanceof HTMLImageElement) {
        const rect = el.getBoundingClientRect();
        ctx.strokeStyle = "rgba(99, 102, 241, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
        ctx.fillStyle = "rgba(99, 102, 241, 0.1)";
        ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
      }
    }

    function onEscKey(e: KeyboardEvent) {
      if (e.key === "Escape") deactivateSam();
    }

    function captureImage(img: HTMLImageElement, _x: number, _y: number) {
      const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
      const offCtx = offscreen.getContext("2d")!;
      offCtx.drawImage(img, 0, 0);

      offscreen.convertToBlob({ type: "image/jpeg", quality: 0.85 }).then((blob) => {
        const reader = new FileReader();
        reader.onload = () => {
          chrome.runtime
            .sendMessage({ type: "SAM_IMAGE", dataUrl: reader.result })
            .catch(() => {});
        };
        reader.readAsDataURL(blob);
      }).catch(() => {});
    }

    // ── Listen for activation messages ─────────────────────────────────────────
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg.type === "SAM_ACTIVATE") { activateSam(); sendResponse({ ok: true }); return; }
      if (msg.type === "SAM_DEACTIVATE") { deactivateSam(); sendResponse({ ok: true }); return; }
      if (msg.type === "PICK_ELEMENT_ACTIVATE") { activatePicker(); sendResponse({ ok: true }); return; }
      if (msg.type === "PICK_ELEMENT_DEACTIVATE") { deactivatePicker(); sendResponse({ ok: true }); return; }
      if (msg.type === "GET_PAGE_CONTENT") {
        sendResponse({
          text: extractPageText(),
          title: document.title,
          url: location.href,
        });
        return;
      }
    });
  },
});
