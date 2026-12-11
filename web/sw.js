/* Spot Showdown — service worker for desktop and mobile web install.
 *
 * Strategy: network-first for the game files, with the cache as the offline
 * fallback. Players always get the newest build when they are online, and the
 * game still starts with no connection. Bump CACHE_NAME with every release (a
 * test checks it matches the Android versionName) so old caches are dropped.
 */
(function () {
  "use strict";
  const CACHE_NAME = "spot-showdown-v1.10";
  const ASSETS = [
    "./",
    "./index.html",
    "./style.css",
    "./manifest.webmanifest",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./pixel.js",
    "./audio.js",
    "./version.js",
    "./progress.js",
    "./i18n.js",
    "./core.js",
    "./menu.js",
    "./extra.js",
    "./rules.js",
    "./match.js",
    "./matchdraw.js",
    "./multiplayer-config.js",
    "./multiplayer.js",
    "./main.js"
  ];

  self.addEventListener("install", function (event) {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.addAll(ASSETS);
      }).then(function () {
        return self.skipWaiting();
      })
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            if (key !== CACHE_NAME) return caches.delete(key);
            return null;
          })
        );
      }).then(function () {
        return self.clients.claim();
      })
    );
  });

  self.addEventListener("fetch", function (event) {
    const req = event.request;
    if (req.method !== "GET") return;
    if (new URL(req.url).origin !== self.location.origin) return;
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match("./index.html");
        });
      })
    );
  });
})();
