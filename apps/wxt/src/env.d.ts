/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LLM__API_BASE: string;
  readonly VITE_LLM__API_KEY: string;
  readonly VITE_LLM__MODEL: string;
  readonly VITE_IDP_URL: string;
  readonly VITE_CLIENT_ID: string;
  readonly VITE_SCOPE: string;
  readonly VITE_WEB_APP_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
