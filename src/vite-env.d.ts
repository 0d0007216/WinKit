/// <reference types="vite/client" />

interface Window {
  /** Present when the page runs inside a Tauri 2 webview. */
  __TAURI_INTERNALS__?: unknown;
}
