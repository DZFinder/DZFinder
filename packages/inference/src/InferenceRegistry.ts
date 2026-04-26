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
    
    // If we don't have one registered yet, create one dynamically based on the requested model
      // We can use environment variables through Vite's import.meta.env
      if (!proxy) {
        // Endpoint and key come exclusively from build-time env vars injected by Vite.
        // NEVER fall back to hardcoded values — a missing config should be a visible
        // failure, not a silent credential leak into the built extension bundle.
        let endpointUrl = "";
        let apiKey = "";
        try {
          if (typeof import.meta !== "undefined" && (import.meta as any).env) {
            endpointUrl = ((import.meta as any).env.VITE_LLM__API_BASE as string) || ((import.meta as any).env.LLM__API_BASE as string) || "";
            apiKey = ((import.meta as any).env.VITE_LLM__API_KEY as string) || ((import.meta as any).env.LLM__API_KEY as string) || "";

            // Add /v1 to endpoint if missing, as OpenAI proxy endpoints typically need it
            if (endpointUrl && !endpointUrl.endsWith('/v1') && !endpointUrl.endsWith('/')) {
              endpointUrl += '/v1';
            }
          }
        } catch {
          // Ignore
        }

        if (!endpointUrl) {
          throw new Error(
            "Proxy endpoint is not configured. Set LLM__API_BASE (and optionally LLM__API_KEY) in your .env file."
          );
        }
        
        proxy = new ProxyProvider({
          id: "proxy",
          endpointUrl,
          apiKey,
          modelName: config.modelId
        });
        
        // Don't register it in this.providers if we want to recreate it per model,
        // or just return it directly. Since models change, returning it directly makes sense.
        return proxy;
      }
      
      return proxy;
  }

  /** Load the model into the resolved provider, replacing any active one */
  async load(
    config: ModelConfig,
    onProgress?: Parameters<InferenceProvider["load"]>[1],
  ): Promise<InferenceProvider> {
    console.log("[InferenceRegistry] Attempting to load config:", config);
    if (this.activeProvider?.isLoaded()) {
      await this.activeProvider.unload();
    }

    const provider = await this.resolve(config);
    console.log("[InferenceRegistry] Resolved provider ID:", provider.id);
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
