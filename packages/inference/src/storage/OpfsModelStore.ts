/**
 * OPFS-backed model weight store.
 * Models are cached after first download; subsequent loads are instant.
 * Supports multi-GB files — unlike localStorage or Cache API.
 */
export class OpfsModelStore {
  private readonly rootDirName = "agentix-models";

  private async getRoot(): Promise<FileSystemDirectoryHandle> {
    const opfsRoot = await navigator.storage.getDirectory();
    return opfsRoot.getDirectoryHandle(this.rootDirName, { create: true });
  }

  async has(modelId: string): Promise<boolean> {
    try {
      const root = await this.getRoot();
      const safeId = this.sanitizeId(modelId);
      await root.getDirectoryHandle(safeId);
      return true;
    } catch {
      return false;
    }
  }

  async save(modelId: string, shards: ArrayBuffer[]): Promise<void> {
    const root = await this.getRoot();
    const safeId = this.sanitizeId(modelId);
    const dir = await root.getDirectoryHandle(safeId, { create: true });

    for (let i = 0; i < shards.length; i++) {
      const fileName = `shard-${i}.bin`;
      const fileHandle = await dir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(shards[i]!);
      await writable.close();
    }

    // Write metadata
    const metaHandle = await dir.getFileHandle("meta.json", { create: true });
    const metaWritable = await metaHandle.createWritable();
    await metaWritable.write(
      JSON.stringify({ modelId, shardCount: shards.length, savedAt: Date.now() }),
    );
    await metaWritable.close();
  }

  async load(modelId: string): Promise<ArrayBuffer[]> {
    const root = await this.getRoot();
    const safeId = this.sanitizeId(modelId);
    const dir = await root.getDirectoryHandle(safeId);

    const metaHandle = await dir.getFileHandle("meta.json");
    const metaFile = await metaHandle.getFile();
    const meta = JSON.parse(await metaFile.text()) as { shardCount: number };

    const shards: ArrayBuffer[] = [];
    for (let i = 0; i < meta.shardCount; i++) {
      const fileHandle = await dir.getFileHandle(`shard-${i}.bin`);
      const file = await fileHandle.getFile();
      shards.push(await file.arrayBuffer());
    }
    return shards;
  }

  async delete(modelId: string): Promise<void> {
    try {
      const root = await this.getRoot();
      const safeId = this.sanitizeId(modelId);
      await root.removeEntry(safeId, { recursive: true });
    } catch {
      // Not found — safe to ignore
    }
  }

  async totalSizeGB(): Promise<number> {
    try {
      const estimate = await navigator.storage.estimate();
      return ((estimate.usage ?? 0) / 1e9);
    } catch {
      return 0;
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const root = await this.getRoot();
      const ids: string[] = [];
      for await (const [name] of (root as unknown as AsyncIterable<[string, FileSystemHandle]>)) {
        ids.push(name);
      }
      return ids;
    } catch {
      return [];
    }
  }

  private sanitizeId(modelId: string): string {
    return modelId.replace(/[^a-zA-Z0-9_-]/g, "_");
  }
}
