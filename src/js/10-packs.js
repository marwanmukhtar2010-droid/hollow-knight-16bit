/* ===== 10-packs: مدير الحزم والتحميل الكسول (بدون fetch — يعمل من file://) ===== */
(function () {
  "use strict";
  const HK = window.HK;

  window.__PACK__ = function (id, data) { HK.PackManager.define(id, data); };

  HK.PackManager = {
    manifest: window.__MANIFEST__ || { version: "0", packs: {} },
    data: new Map(),
    pending: new Map(),

    define(id, data) {
      data.__id = id;
      this.data.set(id, data);
      HK.Bus.emit("pack-defined", id);
    },

    _imgReady(data) {
      const keys = Object.keys(data.images || {});
      return !!(data.__img && keys.every((k) => data.__img[k]));
    },

    has(id) {
      const d = this.data.get(id);
      return !!(d && this._imgReady(d));
    },

    url(id) {
      const u = this.manifest.packs[id];
      if (!u) throw new Error("حزمة غير معروفة: " + id);
      return u + "?v=" + encodeURIComponent(this.manifest.version || "0");
    },

    _injectScript(src) {
      return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        let done = false;
        s.onload = () => { if (done) return; done = true; resolve(); };
        s.onerror = () => { if (done) return; done = true; s.remove(); reject(new Error("تعذّر تحميل الملف: " + src)); };
        document.head.appendChild(s);
      });
    },

    _loadImage(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("تعذّر تحميل الصورة: " + src));
        img.src = src;
      });
    },

    async load(id, onProgress) {
      if (this.has(id)) return this.data.get(id);
      if (this.pending.has(id)) return this.pending.get(id);
      const task = (async () => {
        if (!this.data.has(id)) {
          const src = this.url(id);
          const t0 = performance.now();
          await this._injectScript(src);
          if (!this.data.has(id)) throw new Error("الحزمة لم تُسجّل نفسها: " + id);
          console.log("[PackManager] حُمّلت البيانات: " + id + " (" + Math.round(performance.now() - t0) + "ms)");
        }
        const data = this.data.get(id);
        if (data.deps && data.deps.length) {
          for (const dep of data.deps) await this.load(dep, null);
        }
        const imgs = data.images || {};
        const keys = Object.keys(imgs);
        data.__img = data.__img || {};
        let done = 0;
        await Promise.all(keys.map(async (k) => {
          if (data.__img[k]) { done++; if (onProgress) onProgress(done, keys.length, data); return; }
          data.__img[k] = await this._loadImage(imgs[k]);
          done++;
          if (onProgress) onProgress(done, keys.length, data);
        }));
        console.log("[PackManager] الحزمة جاهزة: " + id + " (" + keys.length + " صور)");
        return data;
      })();
      this.pending.set(id, task);
      try { return await task; } finally { this.pending.delete(id); }
    },

    async ensure(ids, onProgress) {
      const total = ids.length;
      for (let i = 0; i < ids.length; i++) {
        await this.load(ids[i], (d, t, data) => {
          if (onProgress) onProgress((i + d / Math.max(1, t)) / total, ids[i], data);
        });
      }
    },

    release(id) {
      if (id === "core") return;
      const d = this.data.get(id);
      if (d && d.__img) {
        d.__img = null;
        console.log("[PackManager] حُرّرت صور الحزمة من الذاكرة: " + id);
      }
    },
  };
})();
