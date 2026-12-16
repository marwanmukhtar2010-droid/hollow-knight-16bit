/* ===== 99-boot: الإقلاع ===== */
(function () {
  "use strict";
  const HK = window.HK;

  function boot() {
    try {
      HK.Gfx.init();
      HK.Input.init();
      HK.Settings.load();
      HK.Settings.apply();
      HK.UI.init();
      HK.Game.init();
      HK.Audio.setMusic("menu");
      HK.Game.state = "title";
      HK.UI.showTitle();
    } catch (err) {
      console.error(err);
      const box = document.getElementById("error-box");
      const txt = document.getElementById("error-text");
      if (box) box.classList.remove("hidden");
      if (txt) txt.textContent = "تعذّر إقلاع اللعبة: " + (err && err.message ? err.message : "خطأ غير معروف");
      return;
    }

    // طبقة PWA (بيان التطبيق + عامل الخدمة) تُضاف فقط عند التشغيل عبر HTTP/HTTPS
    // حتى لا يسجّل المتصفح أخطاء CORS عند فتح index.html مباشرة من file://
    if (location.protocol === "https:" || location.protocol === "http:") {
      const link = document.createElement("link");
      link.rel = "manifest";
      link.href = "manifest.webmanifest";
      document.head.appendChild(link);
      if ("serviceWorker" in navigator && window.isSecureContext) {
        navigator.serviceWorker.register("sw.js").then((reg) => {
          console.log("[SW] تم التسجيل:", reg.scope);
        }).catch((err) => {
          console.warn("[SW] تعذّر التسجيل:", err && err.message ? err.message : err);
        });
      }
    }

    // عند حدوث خطأ غير متوقع نُبقيه في الطرفية فقط كي لا نقطع اللعب
    window.addEventListener("error", (e) => {
      if (e && e.error) console.error("[خطأ]", e.error);
    });
    window.addEventListener("unhandledrejection", (e) => {
      console.error("[وعد مرفوض]", e.reason);
    });

    console.log("[HK16] الإقلاع اكتمل — الإصدار " + HK.VERSION);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
