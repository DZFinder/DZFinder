export interface PageAction {
  type: "click" | "type" | "type-at-cursor" | "clear" | "select" | "scroll" | "check" | "focus" | "submit" | "highlight" | "remove-highlight" | "hover" | "double-click" | "right-click" | "send-keys" | "upload-file" | "drag" | "wait-for-element" | "scroll-into-view";
  selector: string;
  value?: string;
  options?: string[];
  targetSelector?: string;
  timeout?: number;
}

export interface ActionResult {
  success: boolean;
  error?: string;
  value?: string;
  selector?: string;
}

function resolveElement(selector: string): Element | null {
  try {
    return document.querySelector(selector);
  } catch {
    return null;
  }
}

function simulateInputEvents(el: Element): void {
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur", { bubbles: true }));
}

function simulateClickEvents(el: Element): void {
  el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

const HIGHLIGHT_CLASS = "agentix-highlight";
const HIGHLIGHT_STYLE_ID = "agentix-highlight-style";

function ensureHighlightStyle(): void {
  if (document.getElementById(HIGHLIGHT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = HIGHLIGHT_STYLE_ID;
  style.textContent = `
    .agentix-highlight {
      outline: 2px solid rgba(99, 102, 241, 0.85) !important;
      background: rgba(99, 102, 241, 0.08) !important;
      transition: outline 0.15s ease, background 0.15s ease !important;
    }
  `;
  document.head.appendChild(style);
}

export function executeAction(action: PageAction): ActionResult {
  // type-at-cursor doesn't need a selector - it uses the current cursor position
  if (action.type === "type-at-cursor") {
    const active = document.activeElement as HTMLElement | null;
    if (active && active.getAttribute("contenteditable") === "true") {
      active.focus();
      document.execCommand("insertText", false, action.value ?? "");
      return { success: true, value: action.value ?? "", selector: "cursor" };
    }
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      const start = active.selectionStart ?? active.value.length;
      const val = action.value ?? "";
      active.value = active.value.slice(0, start) + val + active.value.slice(active.selectionEnd ?? start);
      active.selectionStart = active.selectionEnd = start + val.length;
      simulateInputEvents(active);
      return { success: true, value: active.value, selector: "cursor" };
    }
    // Fallback: try to insertText anyway
    document.execCommand("insertText", false, action.value ?? "");
    return { success: true, value: action.value ?? "", selector: "cursor" };
  }

  const el = resolveElement(action.selector);
  if (!el) {
    return { success: false, error: `Element not found: ${action.selector}` };
  }

  switch (action.type) {
    case "click": {
      (el as HTMLElement).focus();
      simulateClickEvents(el);
      return { success: true, selector: action.selector };
    }

    case "type": {
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          "value"
        )?.set;
        if (nativeInputValueSetter) {
          nativeInputValueSetter.call(el, action.value ?? "");
        } else {
          el.value = action.value ?? "";
        }
        simulateInputEvents(el);
        return { success: true, value: el.value, selector: action.selector };
      }

      if (el.getAttribute("contenteditable") === "true") {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
        (el as HTMLElement).focus();
        document.execCommand("insertText", false, action.value ?? "");
        if (!document.execCommand) {
          el.textContent = action.value ?? "";
          simulateInputEvents(el);
        }
        return { success: true, value: action.value ?? "", selector: action.selector };
      }

      return { success: false, error: `Element is not typable: ${action.selector}` };
    }

    // type-at-cursor is handled before element resolution (above)

    case "clear": {
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          "value"
        )?.set;
        if (nativeInputValueSetter) {
          nativeInputValueSetter.call(el, "");
        } else {
          el.value = "";
        }
        simulateInputEvents(el);
        return { success: true, value: "", selector: action.selector };
      }

      if (el.getAttribute("contenteditable") === "true") {
        el.textContent = "";
        simulateInputEvents(el);
        return { success: true, value: "", selector: action.selector };
      }

      return { success: false, error: `Element is not clearable: ${action.selector}` };
    }

    case "select": {
      if (el instanceof HTMLSelectElement) {
        el.value = action.value ?? "";
        simulateInputEvents(el);
        return { success: true, value: el.value, selector: action.selector };
      }
      return { success: false, error: `Element is not a <select>: ${action.selector}` };
    }

    case "check": {
      if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
        el.checked = action.value === "true" || action.value === "1";
        simulateInputEvents(el);
        return { success: true, value: String(el.checked), selector: action.selector };
      }
      return { success: false, error: `Element is not a checkbox/radio: ${action.selector}` };
    }

    case "focus": {
      (el as HTMLElement).focus();
      return { success: true, selector: action.selector };
    }

    case "submit": {
      const form = el.closest("form") ?? (el.tagName === "FORM" ? el : null);
      if (form instanceof HTMLFormElement) {
        form.requestSubmit();
        return { success: true, selector: action.selector };
      }
      return { success: false, error: `No form found for: ${action.selector}` };
    }

    case "scroll": {
      const target = el as HTMLElement;
      const value = action.value ?? "into-view";
      if (value === "into-view") {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (value === "top") {
        target.scrollTo?.({ top: 0, behavior: "smooth" });
      } else if (value === "bottom") {
        target.scrollTo?.({ top: target.scrollHeight, behavior: "smooth" });
      }
      return { success: true, selector: action.selector };
    }

    case "highlight": {
      ensureHighlightStyle();
      el.classList.add(HIGHLIGHT_CLASS);
      (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
      return { success: true, selector: action.selector };
    }

    case "remove-highlight": {
      el.classList.remove(HIGHLIGHT_CLASS);
      return { success: true, selector: action.selector };
    }

    case "hover": {
      const hoverEvents = [
        new MouseEvent("mouseover", { bubbles: true }),
        new MouseEvent("mouseenter", { bubbles: false }),
        new MouseEvent("mousemove", { bubbles: true }),
      ];
      hoverEvents.forEach((e) => el.dispatchEvent(e));
      return { success: true, selector: action.selector };
    }

    case "double-click": {
      (el as HTMLElement).focus();
      el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
      return { success: true, selector: action.selector };
    }

    case "right-click": {
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, button: 2 }));
      return { success: true, selector: action.selector };
    }

    case "send-keys": {
      const keys = action.value ?? "";
      for (const ch of keys) {
        el.dispatchEvent(new KeyboardEvent("keydown", { key: ch, bubbles: true }));
        el.dispatchEvent(new KeyboardEvent("keypress", { key: ch, bubbles: true }));
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          const nativeSetter = Object.getOwnPropertyDescriptor(
            el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
            "value"
          )?.set;
          if (nativeSetter) {
            nativeSetter.call(el, el.value + ch);
          } else {
            el.value += ch;
          }
        }
        el.dispatchEvent(new KeyboardEvent("keyup", { key: ch, bubbles: true }));
      }
      simulateInputEvents(el);
      return { success: true, value: action.value, selector: action.selector };
    }

    case "upload-file": {
      if (el instanceof HTMLInputElement && el.type === "file") {
        const dt = new DataTransfer();
        const file = new File([""], action.value ?? "", { type: "application/octet-stream" });
        dt.items.add(file);
        el.files = dt.files;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return { success: true, value: action.value, selector: action.selector };
      }
      return { success: false, error: `Element is not a file input: ${action.selector}` };
    }

    case "drag": {
      const targetSelector = action.targetSelector;
      if (!targetSelector) {
        return { success: false, error: "targetSelector is required for drag action" };
      }
      const target = resolveElement(targetSelector);
      if (!target) {
        return { success: false, error: `Target element not found: ${targetSelector}` };
      }
      const dragStart = new DragEvent("dragstart", { bubbles: true, dataTransfer: new DataTransfer() });
      const dragOver = new DragEvent("dragover", { bubbles: true, dataTransfer: new DataTransfer() });
      const drop = new DragEvent("drop", { bubbles: true, dataTransfer: new DataTransfer() });
      const dragEnd = new DragEvent("dragend", { bubbles: true, dataTransfer: new DataTransfer() });
      el.dispatchEvent(dragStart);
      target.dispatchEvent(dragOver);
      target.dispatchEvent(drop);
      el.dispatchEvent(dragEnd);
      return { success: true, selector: action.selector };
    }

    case "wait-for-element": {
      const timeout = action.timeout ?? 5000;
      const start = Date.now();
      let found = !!document.querySelector(action.selector);
      while (!found && Date.now() - start < timeout) {
        found = !!document.querySelector(action.selector);
        if (!found) {
          const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
        }
      }
      return { success: found, selector: action.selector, error: found ? undefined : `Element not found within ${timeout}ms` };
    }

    case "scroll-into-view": {
      (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
      return { success: true, selector: action.selector };
    }

    default:
      return { success: false, error: `Unknown action type: ${(action as PageAction).type}` };
  }
}

export function executeActions(actions: PageAction[]): ActionResult[] {
  return actions.map((action) => executeAction(action));
}

export function clearAllHighlights(): void {
  document.querySelectorAll(`.${HIGHLIGHT_CLASS}`).forEach((el) => {
    el.classList.remove(HIGHLIGHT_CLASS);
  });
}
