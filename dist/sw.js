/* عامل الخدمة (Service Worker) — طبقة PWA اختيارية تعمل عند التقديم عبر HTTPS أو localhost فقط */
const CACHE = "hk16-v3";
const PRECACHE = ["./", "./index.html", "./manifest.webmanifest", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch((err) => console.warn("[SW] precache failed:", err))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");

  if (isNavigation) {
    // صفحات HTML: الشبكة أولًا ثم النسخة المخزّنة (حتى تصل التحديثات عند الاتصال)
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          cache.put("./index.html", res.clone());
          return res;
        }
        throw new Error("bad response");
      } catch (err) {
        const cached = (await cache.match("./index.html")) || (await cache.match("./"));
        if (cached) return cached;
        return new Response("اللعبة غير متاحة دون اتصال بعد. افتحها مرة واحدة وأنت متصل ثم أعد المحاولة.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })());
    return;
  }

  // بقية الأصول (حزم، صور، أيقونات): المخزّن أولًا ثم الشبكة مع تخزين تلقائي
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok && (res.type === "basic" || res.type === "default")) {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      return new Response("", { status: 504, statusText: "offline" });
    }
  })());
});
