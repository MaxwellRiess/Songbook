const CACHE_NAME = "songbook-v30";
const APP_SHELL = [
  "./",
  "index.html",
  "styles.css",
  "appearance.js",
  "app.js",
  "backup.js",
  "clip-import.js",
  "chord-utils.js",
  "chord-voicings.js",
  "chord-diagram.js",
  "chord-explorer.js",
  "chord-popover.js",
  "reharmonize.js",
  "chord-audio.js",
  "palette.js",
  "song-key.js",
  "approach.js",
  "db.js",
  "library-model.js",
  "song-model.js",
  "song-renderer.js",
  "song-sync.js",
  "tuner.js",
  "tour.js",
  "sync-config.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-1024.png",
  "apple-touch-icon.png",
  "themes/pebble.css"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin || event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || Response.error()))
  );
});
