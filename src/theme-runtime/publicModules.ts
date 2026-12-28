// Absolute same-origin URLs keep these browser-native public modules out of Vite's
// source import transform (?import). The iframe runtimes use the same modules.
export function loadPublicModule(path: '/theme-runtime/message-runtime.js' | '/theme-runtime/runtime.js' | '/theme-runtime/gift-media.js' | '/theme-runtime/shared-memory.js') {
  const url = new URL(path, window.location.origin).href;
  return import(/* @vite-ignore */ url);
}
