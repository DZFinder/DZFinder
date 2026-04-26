import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error("Usage: node scripts/download-model.mjs <repo_id> <dtype> [out_dir]");
  console.error("Example: node scripts/download-model.mjs onnx-community/Qwen3.5-0.8B-ONNX q4f16 packages/inference/public/models");
  process.exit(1);
}

const [repoId, dtype, customOutDir] = args;
// Default output to apps/nextjs/public/models or somewhere available
// If we want both WXT and Next to access, maybe a shared folder served by an HTTP server,
// but for static assets Next.js /public makes sense. Let's use customOutDir or apps/nextjs/public/models
const rootDir = process.cwd();
const outDir = path.join(rootDir, customOutDir || 'apps/nextjs/public/models', repoId.split('/').pop());

console.log(`Downloading ${repoId} (dtype: ${dtype})`);
console.log(`Output Directory: ${outDir}`);

async function fetchFileInfo(repoId) {
  const url = `https://huggingface.co/api/models/${repoId}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch model info: ${res.statusText}`);
  const data = await res.json();
  // Flatten siblings
  return data.siblings.map(s => s.rfilename);
}

async function downloadFile(url, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (fs.existsSync(outPath)) {
    console.log(`⏭  Skipping (already exists): ${outPath}`);
    return;
  }
  
  console.log(`⬇  Downloading: ${url}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed: ${res.status} ${res.statusText}`);
  
  const fileStream = fs.createWriteStream(outPath);
  await finished(Readable.fromWeb(res.body).pipe(fileStream));
  console.log(`✅ Saved: ${outPath}`);
}

async function run() {
  try {
    const files = await fetchFileInfo(repoId);
    
    // Filter matching files
    const neededFiles = files.filter(name => {
      // Always grab configs, tokenizers, vocab, tokenizer metadata
      if (name.endsWith('.json') || name.endsWith('.txt') || name.endsWith('tokenizer.model')) return true;
      // Grab ONNX matching our dtype
      if (name.endsWith('.onnx') || name.endsWith('.onnx_data')) {
        return name.includes(dtype) || name === 'model.onnx';
      }
      return false;
    });

    console.log(`Found ${neededFiles.length} files to download.`);
    
    for (const file of neededFiles) {
      const encodeParts = file.split('/').map(encodeURIComponent).join('/');
      const url = `https://huggingface.co/${repoId}/resolve/main/${encodeParts}`;
      const outPath = path.join(outDir, file);
      await downloadFile(url, outPath);
    }
    
    console.log('\n🎉 ALL FILES DOWNLOADED SUCCESSFULLY!');
    console.log(`Note: Large ONNX files might take some time to download. Check the size in ${outDir}`);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

run();
