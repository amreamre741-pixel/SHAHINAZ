const CACHE_NAME = "sok-pwa-v5";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./game.js",
  "./world.js",
  "./manifest.webmanifest",
  "./assets/castle_ground.webp",
  "./assets/world_ground.webp",
  "./assets/keep.webp",
  "./assets/keep_t2.webp",
  "./assets/barracks.webp",
  "./assets/stables.webp",
  "./assets/archery.webp",
  "./assets/siege.webp",
  "./assets/academy.webp",
  "./assets/hospital.webp",
  "./assets/wall.webp",
  "./assets/farm.webp",
  "./assets/sawmill.webp",
  "./assets/ironmine.webp",
  "./assets/treasury.webp",
  "./assets/wm_barbarian.webp",
  "./assets/wm_rival_fort.webp",
  "./assets/wm_citadel.webp",
  "./assets/wm_goldmine.webp",
  "./assets/wm_cavalry.webp",
  "./assets/troop_infantry.webp",
  "./assets/troop_cavalry.webp",
  "./assets/troop_archer.webp",
  "./assets/troop_siege.webp",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
