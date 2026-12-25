/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional authorised HTTPS URL for the map soundtrack. */
  readonly VITE_SOUNDTRACK_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
