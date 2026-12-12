// App resources only. Business data stays in IndexedDB, never HTTP caches.
const VERSION = 'cm-pro-shell-a2e4f8a99c7e4c64af7c';
const ASSETS = ["./", "assets/AssetManifest.bin", "assets/AssetManifest.bin.json", "assets/FontManifest.json", "assets/NOTICES", "assets/assets/branding/am_plomberie/logo.png", "assets/assets/branding/cm_pro/app_icon.png", "assets/assets/branding/cm_pro/logo.png", "assets/assets/fonts/DejaVuSans-Bold.ttf", "assets/assets/fonts/DejaVuSans.ttf", "assets/assets/fonts/LICENSE-DejaVu.txt", "assets/assets/technical/catalogue.json", "assets/assets/technical-library/v445/catalogue.json", "assets/assets/technical-library/v449/catalogue.json", "assets/fonts/MaterialIcons-Regular.otf", "assets/fonts/fallback/Roboto-Regular.ttf", "assets/packages/cupertino_icons/assets/CupertinoIcons.ttf", "assets/shaders/ink_sparkle.frag", "assets/shaders/stretch_effect.frag", "canvaskit/canvaskit.js", "canvaskit/canvaskit.js.symbols", "canvaskit/canvaskit.wasm", "canvaskit/chromium/canvaskit.js", "canvaskit/chromium/canvaskit.js.symbols", "canvaskit/chromium/canvaskit.wasm", "canvaskit/skwasm.js", "canvaskit/skwasm.js.symbols", "canvaskit/skwasm.wasm", "canvaskit/skwasm_heavy.js", "canvaskit/skwasm_heavy.js.symbols", "canvaskit/skwasm_heavy.wasm", "canvaskit/webparagraph/canvaskit.js", "canvaskit/webparagraph/canvaskit.js.symbols", "canvaskit/webparagraph/canvaskit.wasm", "canvaskit/wimp.js", "canvaskit/wimp.js.symbols", "canvaskit/wimp.wasm", "cm_pro_update.js", "docs/zena-hx64-7217494.pdf", "favicon.png", "flutter.js", "flutter_bootstrap.js", "icons/Icon-192.png", "icons/Icon-512.png", "icons/Icon-maskable-192.png", "icons/Icon-maskable-512.png", "icons/apple-touch-icon.png", "index.html", "main.dart.js", "manifest.json", "ocr/LICENSE-tesseract-core", "ocr/LICENSE-tesseract-js.md", "ocr/cm_plate.js", "ocr/eng.traineddata.gz", "ocr/tesseract-core-lstm.js", "ocr/tesseract-core-lstm.wasm", "ocr/tesseract.min.js", "ocr/worker.min.js", "sqflite_sw.js", "sqlite3.wasm", "version.json"];
// prepare_pwa.py pins the boot files to the published version. If the CDN
// still serves an older file, keep the previous active worker and retry later.
const BOOT_INTEGRITY = {"./": "sha256-aJdgxma3XRGws5WqdF5GBSJ0kqZFehJZ+CZBul5nHIo=", "index.html": "sha256-aJdgxma3XRGws5WqdF5GBSJ0kqZFehJZ+CZBul5nHIo=", "flutter_bootstrap.js": "sha256-mO3GArSQ5sN415gGF2mpuiZ/4ohzumkknUkG6mol0ZI=", "main.dart.js": "sha256-bOXeZXbU9XEYGS9j/vqdilwHqRCDX+qqsV1bfGUdFns=", "cm_pro_update.js": "sha256-eV6QwPpOqeKHbpk/C4SKwyUH1q4kazYCnPxVvFuaBQ4="};

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(ASSETS.map(path => new Request(new URL(path, self.location.href), {
    cache: 'no-cache',
    ...(BOOT_INTEGRITY[path] ? {integrity: BOOT_INTEGRITY[path]} : {}),
  })));
  self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('cm-pro-shell-') && key !== VERSION) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.pathname.startsWith(new URL('./', self.location.href).pathname) ||
      url.pathname.includes('/auth/') || url.pathname.includes('/rest/') ||
      url.pathname.includes('/storage/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    try {
      const response = await fetch(event.request);
      if (response.ok && ASSETS.some(path => new URL(path, self.location.href).href === url.href)) {
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      if (event.request.mode === 'navigate') return await cache.match('./');
      throw error;
    }
  })());
});
