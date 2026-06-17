export interface CapturedImage {
  src: string;
  dataUrl: string;
  alt: string;
  width: number;
  height: number;
  selector: string;
  type: "img" | "svg" | "canvas" | "background";
}

export interface VisualCapture {
  viewportScreenshot: string | null;
  images: CapturedImage[];
  svgCount: number;
  canvasCount: number;
  imgCount: number;
}

const MAX_IMAGE_DIM = 1024;
const MAX_IMAGES = 10;
const MIN_IMAGE_DIM = 50;
const MAX_DATA_URL_LENGTH = 2 * 1024 * 1024;

function generateSelector(el: Element): string {
  if (el.id) return `#${CSS.escape(el.id)}`;
  let selector = el.tagName.toLowerCase();
  const className = (el.className?.toString().trim() ?? "").split(/\s+/)[0];
  if (className) selector += `.${CSS.escape(className)}`;
  return selector;
}

function resizeDataUrl(
  dataUrl: string,
  maxDim: number,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxDim && img.height <= maxDim) {
        resolve(dataUrl);
        return;
      }
      const scale = maxDim / Math.max(img.width, img.height);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function captureImgElements(): Promise<CapturedImage[]> {
  const images: CapturedImage[] = [];
  const imgs = document.querySelectorAll("img");

  for (const img of imgs) {
    if (images.length >= MAX_IMAGES) break;

    const rect = img.getBoundingClientRect();
    if (rect.width < MIN_IMAGE_DIM || rect.height < MIN_IMAGE_DIM) continue;

    let dataUrl = "";
    try {
      if (img.src.startsWith("data:")) {
        dataUrl = img.src;
      } else if (img.src && !img.src.startsWith("blob:")) {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      } else if (img.src.startsWith("blob:")) {
        const res = await fetch(img.src);
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      continue;
    }

    if (!dataUrl || dataUrl.length > MAX_DATA_URL_LENGTH) continue;

    try {
      dataUrl = await resizeDataUrl(dataUrl, MAX_IMAGE_DIM);
    } catch { /* use original */ }

    images.push({
      src: img.src,
      dataUrl,
      alt: img.alt || img.title || "",
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      selector: generateSelector(img),
      type: "img",
    });
  }

  return images;
}

async function captureSvgElements(): Promise<CapturedImage[]> {
  const images: CapturedImage[] = [];
  const svgs = document.querySelectorAll("svg");

  for (const svg of svgs) {
    if (images.length >= MAX_IMAGES) break;

    const rect = svg.getBoundingClientRect();
    if (rect.width < MIN_IMAGE_DIM || rect.height < MIN_IMAGE_DIM) continue;

    try {
      const svgData = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      const rendered = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(MAX_IMAGE_DIM / img.width, MAX_IMAGE_DIM / img.height, 1);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });

      if (rendered) {
        images.push({
          src: "",
          dataUrl: rendered,
          alt: svg.getAttribute("aria-label") || svg.getAttribute("title") || "",
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          selector: generateSelector(svg),
          type: "svg",
        });
      }
    } catch {
      continue;
    }
  }

  return images;
}

async function captureCanvasElements(): Promise<CapturedImage[]> {
  const images: CapturedImage[] = [];
  const canvases = document.querySelectorAll("canvas");

  for (const canvas of canvases) {
    if (images.length >= MAX_IMAGES) break;

    const rect = canvas.getBoundingClientRect();
    if (rect.width < MIN_IMAGE_DIM || rect.height < MIN_IMAGE_DIM) continue;

    try {
      let dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      if (dataUrl.length > MAX_DATA_URL_LENGTH) continue;
      dataUrl = await resizeDataUrl(dataUrl, MAX_IMAGE_DIM);

      images.push({
        src: "",
        dataUrl,
        alt: canvas.getAttribute("aria-label") || "",
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        selector: generateSelector(canvas),
        type: "canvas",
      });
    } catch {
      continue;
    }
  }

  return images;
}

export async function capturePageImages(): Promise<VisualCapture> {
  const allImages: CapturedImage[] = [];

  const imgs = await captureImgElements();
  allImages.push(...imgs);

  const svgs = await captureSvgElements();
  allImages.push(...svgs);

  const canvases = await captureCanvasElements();
  allImages.push(...canvases);

  allImages.sort((a, b) => (b.width * b.height) - (a.width * a.height));

  return {
    viewportScreenshot: null,
    images: allImages.slice(0, MAX_IMAGES),
    svgCount: svgs.length,
    canvasCount: canvases.length,
    imgCount: imgs.length,
  };
}

export function formatVisualCaptureForLLM(capture: VisualCapture): string {
  if (capture.images.length === 0 && !capture.viewportScreenshot) return "";

  const lines: string[] = [];
  lines.push("=== VISUAL ELEMENTS ===");

  if (capture.viewportScreenshot) {
    lines.push("[Viewport screenshot captured — see attached image]");
  }

  for (const img of capture.images) {
    const size = `${img.width}x${img.height}`;
    const label = img.alt ? ` "${img.alt}"` : "";
    lines.push(`[${img.type.toUpperCase()}${label} ${size} → ${img.selector}]`);
  }

  lines.push("=== END VISUAL ELEMENTS ===");
  return lines.join("\n");
}
