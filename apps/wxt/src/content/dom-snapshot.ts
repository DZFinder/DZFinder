import type { PageDetection } from "./page-detector";

export interface InteractiveElement {
  selector: string;
  tag: string;
  type?: string;
  label?: string;
  placeholder?: string;
  value?: string;
  checked?: boolean;
  href?: string;
  disabled?: boolean;
  required?: boolean;
  options?: string[];
  rect: { x: number; y: number; w: number; h: number };
}

export interface DomSnapshot {
  title: string;
  url: string;
  pageType: PageDetection;
  textContent: string;
  interactiveElements: InteractiveElement[];
  forms: Array<{
    id?: string;
    name?: string;
    action?: string;
    fields: InteractiveElement[];
  }>;
  headings: Array<{ level: number; text: string }>;
  links: Array<{ text: string; href: string }>;
  meta: {
    charCount: number;
    elementCount: number;
    formCount: number;
    inputCount: number;
    truncated: boolean;
  };
}

const MAX_TEXT = 80_000;
const MAX_INTERACTIVE = 200;
const MAX_HEADINGS = 50;
const MAX_LINKS = 100;

function generateSelector(el: Element): string {
  if (el.id) return `#${CSS.escape(el.id)}`;

  const parts: string[] = [];
  let current: Element | null = el;

  for (let depth = 0; depth < 4 && current && current !== document.body; depth++) {
    let selector = current.tagName.toLowerCase();
    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }
    const parent: Element | null = current.parentElement;
    if (parent) {
      const currentTagName = current.tagName;
      const siblings = Array.from(parent.children).filter(
        (c: Element) => c.tagName === currentTagName
      );
      if (siblings.length > 1) {
        const idx = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${idx})`;
      }
    }
    parts.unshift(selector);
    current = parent;
  }

  return parts.join(" > ");
}

function findLabel(input: Element): string | undefined {
  if (input.id) {
    const label = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
    if (label) return label.textContent?.trim();
  }

  const parent = input.closest("label");
  if (parent) {
    const clone = parent.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("input, textarea, select").forEach((el) => el.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }

  const ariaLabel = input.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;

  const ariaLabelledBy = input.getAttribute("aria-labelledby");
  if (ariaLabelledBy) {
    const labelEl = document.getElementById(ariaLabelledBy);
    if (labelEl) return labelEl.textContent?.trim();
  }

  const title = input.getAttribute("title");
  if (title) return title;

  const prevSibling = input.previousElementSibling;
  if (prevSibling?.tagName === "LABEL") {
    return prevSibling.textContent?.trim();
  }

  return undefined;
}

function extractInteractiveElements(): InteractiveElement[] {
  const elements: InteractiveElement[] = [];
  const selector = [
    "input:not([type='hidden'])",
    "textarea",
    "select",
    "button",
    '[role="button"]',
    '[role="link"]',
    '[role="textbox"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="combobox"]',
    '[role="searchbox"]',
    '[role="switch"]',
    "a[href]",
    "[contenteditable='true']",
    "[data-testid]",
  ].join(", ");

  const found = document.querySelectorAll(selector);

  found.forEach((el) => {
    if (elements.length >= MAX_INTERACTIVE) return;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const htmlEl = el as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inputType = el.getAttribute("type") ?? undefined;

    const entry: InteractiveElement = {
      selector: generateSelector(el),
      tag,
      type: inputType,
      label: findLabel(el),
      placeholder: el.getAttribute("placeholder") ?? undefined,
      value: undefined,
      href: undefined,
      disabled: (htmlEl as HTMLInputElement).disabled || undefined,
      required: (htmlEl as HTMLInputElement).required || undefined,
      rect: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      },
    };

    if (tag === "input" || tag === "textarea") {
      const inputEl = el as HTMLInputElement | HTMLTextAreaElement;
      if (inputType === "password") {
        entry.value = "••••••••";
      } else if (inputType === "checkbox" || inputType === "radio") {
        entry.checked = (inputEl as HTMLInputElement).checked;
      } else {
        const val = inputEl.value;
        if (val) entry.value = val.length > 200 ? val.slice(0, 200) + "…" : val;
      }
    }

    if (tag === "select") {
      const selectEl = el as HTMLSelectElement;
      entry.value = selectEl.value || undefined;
      entry.options = Array.from(selectEl.options)
        .map((o) => o.text)
        .filter(Boolean)
        .slice(0, 20);
    }

    if (tag === "a") {
      entry.href = (el as HTMLAnchorElement).href;
    }

    elements.push(entry);
  });

  return elements;
}

function extractForms(interactiveElements: InteractiveElement[]) {
  const formElements = document.querySelectorAll("form");
  const forms: DomSnapshot["forms"] = [];

  formElements.forEach((form) => {
    const formSelector = generateSelector(form);
    const fields = interactiveElements.filter((ie) => {
      const el = document.querySelector(ie.selector);
      return el && form.contains(el);
    });

    if (fields.length > 0) {
      forms.push({
        id: form.id || undefined,
        name: form.getAttribute("name") || undefined,
        action: form.getAttribute("action") || undefined,
        fields,
      });
    }
  });

  if (forms.length === 0 && interactiveElements.some((ie) => ie.tag === "input" || ie.tag === "textarea" || ie.tag === "select")) {
    forms.push({
      fields: interactiveElements.filter((ie) =>
        ie.tag === "input" || ie.tag === "textarea" || ie.tag === "select"
      ),
    });
  }

  return forms;
}

function extractHeadings(): DomSnapshot["headings"] {
  const headings: DomSnapshot["headings"] = [];
  document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
    if (headings.length >= MAX_HEADINGS) return;
    const text = el.textContent?.trim();
    if (text) {
      headings.push({
        level: parseInt(el.tagName[1] ?? "1"),
        text: text.length > 200 ? text.slice(0, 200) + "…" : text,
      });
    }
  });
  return headings;
}

function extractLinks(): DomSnapshot["links"] {
  const links: DomSnapshot["links"] = [];
  document.querySelectorAll("a[href]").forEach((el) => {
    if (links.length >= MAX_LINKS) return;
    const a = el as HTMLAnchorElement;
    const text = a.textContent?.trim();
    if (text && a.href && !a.href.startsWith("javascript:")) {
      links.push({
        text: text.length > 100 ? text.slice(0, 100) + "…" : text,
        href: a.href,
      });
    }
  });
  return links;
}

function extractTextContent(): string {
  const el =
    document.querySelector<HTMLElement>("article, main, [role='main'], #content, #main") ??
    document.body;
  const raw = el.innerText ?? "";
  return raw.length > MAX_TEXT ? raw.slice(0, MAX_TEXT) + "\n…[truncated]" : raw;
}

function extractDocumentText(): string {
  const wordEditor = document.querySelector(
    '.WACViewPanel, [data-automation-id="wordApp"], #WACViewPanel'
  );
  if (wordEditor) {
    return wordEditor.textContent ?? "";
  }

  const gdocEditor = document.querySelector(
    ".kix-appview-editor, .docs-editor, .kix-lineview"
  );
  if (gdocEditor) {
    const lines = gdocEditor.querySelectorAll(".kix-lineview-text-block, .kix-lineview");
    if (lines.length > 0) {
      return Array.from(lines)
        .map((l) => l.textContent?.trim() ?? "")
        .filter(Boolean)
        .join("\n");
    }
    return gdocEditor.textContent ?? "";
  }

  const pdfTextLayer = document.querySelector(".textLayer, .pdfViewer");
  if (pdfTextLayer) {
    const spans = pdfTextLayer.querySelectorAll("span");
    if (spans.length > 0) {
      return Array.from(spans)
        .map((s) => s.textContent ?? "")
        .join(" ");
    }
  }

  return "";
}

export function captureDomSnapshot(pageType: PageDetection): DomSnapshot {
  const textContent = pageType.extractorHint !== "generic"
    ? extractDocumentText() || extractTextContent()
    : extractTextContent();

  const interactiveElements = extractInteractiveElements();
  const forms = extractForms(interactiveElements);
  const headings = extractHeadings();
  const links = extractLinks();

  return {
    title: document.title,
    url: location.href,
    pageType,
    textContent:
      textContent.length > MAX_TEXT
        ? textContent.slice(0, MAX_TEXT) + "\n…[truncated]"
        : textContent,
    interactiveElements,
    forms,
    headings,
    links,
    meta: {
      charCount: textContent.length,
      elementCount: interactiveElements.length,
      formCount: forms.length,
      inputCount: interactiveElements.filter(
        (ie) => ie.tag === "input" || ie.tag === "textarea" || ie.tag === "select"
      ).length,
      truncated: textContent.length > MAX_TEXT,
    },
  };
}

export function formatSnapshotForLLM(snapshot: DomSnapshot): string {
  const lines: string[] = [];

  lines.push("=== PAGE SNAPSHOT ===");
  lines.push(`Title: ${snapshot.title}`);
  lines.push(`URL: ${snapshot.url}`);
  lines.push(`Page Type: ${snapshot.pageType.label}`);
  lines.push("");

  if (snapshot.headings.length > 0) {
    lines.push("--- HEADINGS ---");
    for (const h of snapshot.headings.slice(0, 20)) {
      lines.push(`${"#".repeat(h.level)} ${h.text}`);
    }
    lines.push("");
  }

  if (snapshot.forms.length > 0) {
    lines.push("--- FORMS ---");
    for (const form of snapshot.forms) {
      lines.push(`Form: ${form.name ?? form.id ?? "(unnamed)"}`);
      for (const field of form.fields) {
        const label = field.label ?? field.placeholder ?? "(unlabeled)";
        const value = field.value ? ` [current: "${field.value}"]` : "";
        const checked = field.checked !== undefined ? ` [${field.checked ? "checked" : "unchecked"}]` : "";
        const opts = field.options ? ` [options: ${field.options.join(", ")}]` : "";
        const req = field.required ? " (required)" : "";
        const dis = field.disabled ? " (disabled)" : "";
        lines.push(
          `  ${field.tag}<${field.type ?? ""}> "${label}"${value}${checked}${opts}${req}${dis} → ${field.selector}`
        );
      }
      lines.push("");
    }
  }

  if (snapshot.interactiveElements.length > 0 && snapshot.forms.length === 0) {
    lines.push("--- INTERACTIVE ELEMENTS ---");
    for (const ie of snapshot.interactiveElements.slice(0, 50)) {
      const label = ie.label ?? ie.placeholder ?? "(unlabeled)";
      const value = ie.value ? ` = "${ie.value}"` : "";
      lines.push(
        `${ie.tag}<${ie.type ?? ""}> "${label}"${value} → ${ie.selector}`
      );
    }
    lines.push("");
  }

  lines.push("--- PAGE TEXT ---");
  lines.push(snapshot.textContent.slice(0, 30_000));
  if (snapshot.textContent.length > 30_000) {
    lines.push("…[text truncated for context window]");
  }
  lines.push("");
  lines.push("=== END SNAPSHOT ===");

  return lines.join("\n");
}
