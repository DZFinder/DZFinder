export type PageType =
  | "word-online"
  | "google-docs"
  | "google-sheets"
  | "google-slides"
  | "pdf-viewer"
  | "sharepoint-doc"
  | "notion"
  | "confluence"
  | "github"
  | "form-heavy"
  | "article"
  | "generic";

export interface PageDetection {
  type: PageType;
  confidence: number;
  label: string;
  extractorHint: string;
}

const DETECTORS: Array<{
  type: PageType;
  test: () => boolean;
  label: string;
  extractorHint: string;
}> = [
  {
    type: "word-online",
    test: () =>
      location.hostname.includes("office.com") ||
      location.hostname.includes("sharepoint.com") &&
      !!document.querySelector('[data-automation-id="wordApp"], .WACViewPanel, #WACViewPanel'),
    label: "Word Online",
    extractorHint: "word-online",
  },
  {
    type: "google-docs",
    test: () =>
      location.hostname === "docs.google.com" &&
      !!document.querySelector(".kix-appview-editor, .docs-editor"),
    label: "Google Docs",
    extractorHint: "google-docs",
  },
  {
    type: "google-sheets",
    test: () =>
      location.hostname === "docs.google.com" &&
      location.pathname.startsWith("/spreadsheets"),
    label: "Google Sheets",
    extractorHint: "google-sheets",
  },
  {
    type: "google-slides",
    test: () =>
      location.hostname === "docs.google.com" &&
      location.pathname.startsWith("/presentation"),
    label: "Google Slides",
    extractorHint: "google-slides",
  },
  {
    type: "pdf-viewer",
    test: () =>
      !!document.querySelector('embed[type="application/pdf"], iframe[src*=".pdf"]') ||
      location.pathname.endsWith(".pdf") ||
      !!document.querySelector(".pdfViewer, #viewer.pdfViewer"),
    label: "PDF Viewer",
    extractorHint: "pdf",
  },
  {
    type: "sharepoint-doc",
    test: () =>
      location.hostname.includes("sharepoint.com") &&
      !document.querySelector('[data-automation-id="wordApp"]'),
    label: "SharePoint",
    extractorHint: "sharepoint",
  },
  {
    type: "notion",
    test: () =>
      location.hostname === "www.notion.so" || location.hostname === "notion.so",
    label: "Notion",
    extractorHint: "notion",
  },
  {
    type: "confluence",
    test: () =>
      location.hostname.includes("atlassian.net") ||
      !!document.querySelector("#confluence-ui, .confluence-table"),
    label: "Confluence",
    extractorHint: "confluence",
  },
  {
    type: "github",
    test: () => location.hostname === "github.com",
    label: "GitHub",
    extractorHint: "github",
  },
  {
    type: "form-heavy",
    test: () => {
      const inputs = document.querySelectorAll("input, textarea, select");
      const visibleInputs = Array.from(inputs).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      return visibleInputs.length >= 5;
    },
    label: "Form Page",
    extractorHint: "form",
  },
  {
    type: "article",
    test: () =>
      !!document.querySelector("article, [role='article'], .post-content, .entry-content, .article-body"),
    label: "Article",
    extractorHint: "article",
  },
];

export function detectPageType(): PageDetection {
  for (const detector of DETECTORS) {
    try {
      if (detector.test()) {
        return {
          type: detector.type,
          confidence: 0.9,
          label: detector.label,
          extractorHint: detector.extractorHint,
        };
      }
    } catch {
      // detector failed, skip
    }
  }

  return {
    type: "generic",
    confidence: 0.5,
    label: "Web Page",
    extractorHint: "generic",
  };
}
