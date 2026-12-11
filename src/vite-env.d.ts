/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Cloudflare Turnstile site key. Without it, uploads skip the human check. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
