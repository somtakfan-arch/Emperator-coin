const CACHE = "hapuga-v24";
const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./game.js",
  "./net.js", "./post.js", "./neon.js", "./hub.js",
  "./render3d.js",
  "./city.js",
  "./world.js",
  "./story.js", "./cityart.js", "./phone.js", "./fashion.js",
  "./geo.js", "./citymesh.js", "./pirogovka.js", "./pirdata.js", "./human.js", "./carmesh.js", "./interior.js", "./fitting.js", "./life.js", "./online.js", "./crowd.js", "./extras.js", "./econ.js",
  "./bags.js", "./items.js", "./bag.js", "./guns.js", "./shopint.js", "./market.js",
  "./hud.js", "./mapview.js", "./knock.js", "./salon.js", "./carbody.js", "./props.js", "./motors.js", "./meters.js", "./station.js", "./dots.js",
  // общий план карты; куски Москвы кэшируются сами, когда по ним прошёл
  "./map/index.txt", "./map/graph.txt", "./map/addr.txt",
  "./textures.js",
  "./firebase-config.js", "./account.js", "./signs.js", "./gtiles.js", "./google-key.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Сначала сеть (чтобы обновления доходили сразу), без сети — из кэша.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // код и стили сверяем с сервером каждый раз, иначе новый модуль может встретиться со старым из кэша браузера
  const fresh = /\.(js|css|html|json)$/.test(new URL(req.url).pathname) && req.mode !== "navigate";
  e.respondWith(
    fetch(req, fresh ? { cache: "no-cache" } : undefined)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req))
  );
});
