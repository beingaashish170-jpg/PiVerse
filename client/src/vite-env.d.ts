/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Base URL of the PIVERSE API, e.g. https://api.piverse.app. Leave unset to use the local mock. */
  readonly VITE_API_URL?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv; }
