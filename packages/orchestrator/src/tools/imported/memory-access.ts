import type { MemoryManager } from "../../memory/MemoryManager.ts";

let _instance: MemoryManager | null = null;

export function setGlobalMemoryManager(mm: MemoryManager): void {
  _instance = mm;
}

export function getGlobalMemoryManager(): MemoryManager {
  if (!_instance) throw new Error("MemoryManager not initialized. Call setGlobalMemoryManager() first.");
  return _instance;
}
