/// <reference types="@webgpu/types" />
import type { HardwareCapabilities } from "./types";

/**
 * Detects WebGPU support and preferred dtype.
 * Fallback chain: WebGPU fp16 → WebGPU fp32 → WASM CPU
 */
export async function detectCapabilities(): Promise<HardwareCapabilities> {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) {
    return { backend: "wasm", dtype: "fp32", supportsF16: false };
  }

  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (!gpu) {
    return { backend: "wasm", dtype: "fp32", supportsF16: false };
  }

  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return { backend: "wasm", dtype: "fp32", supportsF16: false };
    }

    const supportsF16 = adapter.features.has("shader-f16");
    const adapterInfo = adapter.info;

    return {
      backend: "webgpu",
      dtype: supportsF16 ? "fp16" : "fp32",
      supportsF16,
      adapterInfo,
    };
  } catch {
    return { backend: "wasm", dtype: "fp32", supportsF16: false };
  }
}

/** Cached result — capabilities are stable for the lifetime of the SW */
let cachedCapabilities: HardwareCapabilities | null = null;

export async function getCachedCapabilities(): Promise<HardwareCapabilities> {
  if (!cachedCapabilities) {
    cachedCapabilities = await detectCapabilities();
  }
  return cachedCapabilities;
}
