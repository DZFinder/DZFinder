/**
 * pdfRenderer.ts — Renders PDF pages to JPEG images via PyMuPDF (Python).
 * This lets Claude's multimodal vision see every schematic, plot, and diagram
 * while using image/jpeg (not application/pdf) which LiteLLM proxies handle correctly.
 */
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const PY_SCRIPT = path.join(__dirname, 'pdf_to_images.py');

/**
 * Renders all pages of a PDF chunk (as Uint8Array bytes) to JPEG base64 strings.
 * Returns one base64 JPEG string per page, in page order.
 */
export async function renderPdfPagesToImages(pdfBytes: Uint8Array): Promise<string[]> {
  // Write PDF bytes to a temp file
  const tmpDir  = await fs.mkdtemp(path.join(os.tmpdir(), 'agentix-pdf-'));
  const pdfPath = path.join(tmpDir, 'chunk.pdf');
  const outDir  = path.join(tmpDir, 'pages');

  try {
    await fs.writeFile(pdfPath, pdfBytes);

    const { stdout, stderr } = await execAsync(
      `python "${PY_SCRIPT}" "${pdfPath}" "${outDir}" 108`
    );

    const result = stdout.trim();
    if (!result.startsWith('OK:')) {
      throw new Error(`pdf_to_images.py failed: ${result || stderr}`);
    }

    const count = parseInt(result.split(':')[1] ?? '0', 10);
    const pageImages: string[] = [];

    for (let i = 1; i <= count; i++) {
      const imgPath = path.join(outDir, `page_${String(i).padStart(4, '0')}.jpg`);
      const buf = await fs.readFile(imgPath);
      pageImages.push(buf.toString('base64'));
    }

    return pageImages;
  } finally {
    // Clean up temp files
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
