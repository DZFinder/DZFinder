/**
 * Vision-based file analysis using the configured multimodal model.
 *
 * Exports:
 *  - analyzeImageFile()          — standalone images (JPEG/PNG/WebP/GIF)
 *  - analyzeDocumentWithVision() — documents that have BOTH a text layer AND
 *                                  extracted/rendered visual content (PDFs, DOCX).
 *                                  Sends text + images in a single API call so the
 *                                  model can correlate charts/figures with surrounding
 *                                  prose, maintain reading order, and reason about
 *                                  visual elements that the text layer cannot capture.
 */

const IMAGE_ONLY_PROMPT =
  "Analyse the content of this file thoroughly. " +
  "Extract and describe all visible text, data, charts, tables, diagrams, and visual elements. " +
  "If it contains structured data (tables, lists, key-value pairs) reproduce it faithfully. " +
  "Be precise and comprehensive.";

/** Max raw bytes of a single image sent to the vision model (~8 MB). */
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/**
 * Runtime vision model override.
 * Defaults to VITE_LLM__MODEL (from .env) when not set.
 * Call setVisionModel() to apply a user preference from Settings.
 */
let _visionModelOverride: string | null = null;

/** Set the vision model used for all subsequent analyzeXxx calls. */
export function setVisionModel(modelId: string): void {
  _visionModelOverride = modelId;
}

/** Read back the currently active vision model id. */
export function getVisionModelId(): string {
  const env = (import.meta as any).env ?? {};
  return _visionModelOverride ?? (env.VITE_LLM__MODEL as string) ?? "claude-opus-4-5";
}

function getApiConfig(): { baseUrl: string; apiKey: string; model: string } {
  const env = (import.meta as any).env ?? {};
  let baseUrl: string = (env.VITE_LLM__API_BASE as string) || "";
  const apiKey: string = (env.VITE_LLM__API_KEY as string) || "";
  baseUrl = baseUrl.replace(/\/+$/, "");
  if (!baseUrl.endsWith("/v1")) baseUrl += "/v1";
  return { baseUrl, apiKey, model: getVisionModelId() };
}

async function toBase64DataUrl(buffer: ArrayBuffer, mimeType: string): Promise<string> {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

async function callVisionApi(
  contentParts: Array<{ type: string; [key: string]: any }>,
  label: string,
  maxTokens = 2048,
): Promise<string> {
  const { baseUrl, apiKey, model } = getApiConfig();
  if (!baseUrl) throw new Error("VITE_LLM__API_BASE is not configured");

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: contentParts }],
      max_tokens: maxTokens,
      temperature: 0,
    }),
  });

  if (!res.ok) {
    let errMsg = `Vision API error ${res.status}`;
    try {
      const errData = await res.json();
      if (errData?.error?.message) errMsg += `: ${errData.error.message}`;
    } catch { /* ignore */ }
    throw new Error(errMsg);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error(`Vision model returned no content for "${label}"`);
  }
  return content.trim();
}

/**
 * Analyse a standalone image File with the vision model.
 */
export async function analyzeImageFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `Image "${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB — ` +
        `exceeds the ${MAX_FILE_BYTES / 1024 / 1024} MB vision limit.`,
    );
  }
  const buffer = await file.arrayBuffer();
  const dataUrl = await toBase64DataUrl(buffer, file.type);
  return callVisionApi(
    [
      { type: "text", text: IMAGE_ONLY_PROMPT },
      { type: "image_url", image_url: { url: dataUrl } },
    ],
    file.name,
  );
}

/**
 * Comprehensive document analysis combining text layer + visual content.
 *
 * Strategy (mirrors the "Decomposition" approach):
 *  1. Text blocks  → provided via `extractedText` (already extracted by local parser)
 *  2. Visual assets → provided via `images` (rendered PDF pages or embedded DOCX images)
 *  3. The vision model integrates both, maintaining reading order and linking
 *     figure captions, chart data, and table structure to their prose context.
 *
 * @param fileName      Document file name (for labelling and context).
 * @param extractedText Full text layer from pdfjs / mammoth (may be empty for scanned docs).
 * @param images        Rendered page images (PDF) or embedded images (DOCX).
 */
export async function analyzeDocumentWithVision(
  fileName: string,
  extractedText: string,
  images: Array<{ pageNumber: number; dataUrl: string; mimeType: string }>,
): Promise<string> {
  const hasText = extractedText.trim().length > 0;
  const imageCount = images.length;

  const systemPrompt = [
    `You are analyzing a document called "${fileName}".`,
    ``,
    hasText
      ? `The document's text layer has been extracted and is provided below (${imageCount} rendered page image(s) also attached).`
      : `This appears to be a fully image-based or scanned document (${imageCount} rendered page image(s) attached; no text layer was extractable).`,
    ``,
    `Your task — produce a single unified, coherent extraction:`,
    `1. **Text content**: Use the text layer for precise headings, body paragraphs, and numerical data.`,
    `2. **Charts & plots**: Identify axes labels, units, data series, and describe the key trend or insight shown.`,
    `3. **Tables**: Reconstruct table structure faithfully (Markdown preferred) if not already clear from the text layer.`,
    `4. **Diagrams & schematics**: Describe what each diagram shows and its relevance to the surrounding text.`,
    `5. **Embedded images**: Describe their visual content and how they relate to the document context.`,
    `6. **Reading order**: Maintain the natural reading flow — connect visual elements to the paragraphs that reference them.`,
    `7. **Figures/captions**: Link every figure caption to its associated image rather than treating it as floating text.`,
    ``,
    `Be precise, comprehensive, and structured. Use Markdown headings to separate major sections.`,
    ``,
    hasText
      ? [`--- TEXT LAYER (${fileName}) ---`, extractedText.trim(), `--- END TEXT LAYER ---`].join("\n")
      : `(No extractable text layer — rely on the attached page images.)`,
  ].join("\n");

  const contentParts: Array<{ type: string; [key: string]: any }> = [
    { type: "text", text: systemPrompt },
    ...images.map((img) => ({
      type: "image_url",
      image_url: { url: img.dataUrl },
    })),
  ];

  return callVisionApi(contentParts, fileName, 4096);
}

