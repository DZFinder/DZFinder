import { getCachedCapabilities } from "./capabilities";
import { ProxyProvider } from "./providers/ProxyProvider";
import type { InferenceProvider, ModelConfig } from "./types";

/**
 * Registry that maps model IDs â†’ best available InferenceProvider.
 *
 * Priority chain (per ModelConfig or auto-detected):
 *  1. Proxy endpoint (if configured)
 */
export class InferenceRegistry {
  private readonly providers = new Map<string, InferenceProvider>();
  private activeProvider: InferenceProvider | null = null;

  register(provider: InferenceProvider): void {
    this.providers.set(provider.id, provider);
  }

  /** Returns the best available provider for a given model config */
  async resolve(config: ModelConfig): Promise<InferenceProvider> {
    // Only proxy is supported now
    if (config.backend !== "proxy") {
      throw new Error(`Unsupported backend requested: ${config.backend}. Only 'proxy' is supported locally.`);
    }

    let proxy = this.providers.get("proxy");

    // Create dynamically from Vite-injected env vars (WXT extension build).
    if (!proxy) {
      const env = (import.meta as any).env ?? {};
      let endpointUrl =
        (env.VITE_LLM__API_BASE as string) || (env.LLM__API_BASE as string) || "";
      const apiKey =
        (env.VITE_LLM__API_KEY as string) || (env.LLM__API_KEY as string) || "";
      const modelName =
        (env.VITE_LLM__MODEL as string) || (env.LLM__MODEL as string) || "";

      // External proxy endpoints need a /v1 suffix for OpenAI-compatibility
      if (endpointUrl && !endpointUrl.endsWith("/v1") && !endpointUrl.endsWith("/")) {
        endpointUrl += "/v1";
      }

      if (!endpointUrl) {
        throw new Error(
          "Proxy endpoint is not configured. Set VITE_LLM__API_BASE in .env at the workspace root.",
        );
      }

      proxy = new ProxyProvider({
        id: "proxy",
        endpointUrl,
        apiKey,
        modelName: modelName || config.modelId,
      });
    }

    return proxy;
  }

  /** Load the model into the resolved provider, replacing any active one */
  async load(
    config: ModelConfig,
    onProgress?: Parameters<InferenceProvider["load"]>[1],
  ): Promise<InferenceProvider> {
    if (this.activeProvider?.isLoaded()) {
      await this.activeProvider.unload();
    }

    const provider = await this.resolve(config);
    await provider.load(config, onProgress);
    this.activeProvider = provider;
    return provider;
  }

  getActive(): InferenceProvider | null {
    return this.activeProvider;
  }

  async unloadActive(): Promise<void> {
    if (this.activeProvider) {
      await this.activeProvider.unload();
      this.activeProvider = null;
    }
  }
}

/** Singleton registry — shared across the Service Worker lifetime */
export const inferenceRegistry = new InferenceRegistry();

// Note: ProxyProvider must be registered dynamically if it requires API keys
// or hardcoded below if proxy endpoints are statically known.
