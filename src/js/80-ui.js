/* ===== 80-ui: الإعدادات، الحفظ، والواجهة (DOM فوق اللوحة) ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U, $ = HK.$;

  /* ======================= الإعدادات ======================= */
  const SET_KEY = "hk16.settings.v1";
  HK.Settings = {
    data: { music: 70, sfx: 80, touch: "auto", shake: true, crt: false, fps: false },
    load() {
      try {
        const raw = localStorage.getItem(SET_KEY);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && typeof o === "object") {
            for (const k of Object.keys(this.data)) if (o[k] !== undefined) this.data[k] = o[k];
          }
        }
      } catch (e) { /* تجاهل */ }
      this.data.music = U.clamp(Number(this.data.music) || 0, 0, 100);
      this.data.sfx = U.clamp(Number(this.data.sfx) || 0, 0, 100);
      if (!["auto", "on", "off"].includes(this.data.touch)) this.data.touch = "auto";
      return this.data;
    },
    save() { try { localStorage.setItem(SET_KEY, JSON.stringify(this.data)); } catch (e) { /* تجاهل */ } },
    apply() {
      const d = this.data;
      if (HK.Audio && HK.Audio.setVolumes) HK.Audio.setVolumes(d.music / 100, d.sfx / 100);
      document.body.classList.toggle("crt-on", !!d.crt);
      const fps = $("fps"); if (fps) fps.classList.toggle("hidden", !d.fps);
      HK.Input.configureTouch(d.touch);
    },
  };

  /* ======================= التخزين المحلي ======================= */
  HK.Storage = {
    ok: (function () {
      try { const k = "__hk16_probe__"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return true; }
      catch (e) { return false; }
    })(),
  };

  const SAVE_KEY = "hk16.save.v1";
  HK.Save = {
    key: SAVE_KEY,
    write(obj) {
      if (!HK.Storage.ok) return false;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); return true; }
      catch (e) { console.warn("تعذّر الحفظ:", e); return false; }
    },
    read() {
      if (!HK.Storage.ok) return null;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const o = JSON.parse(raw);
        return this.validate(o) ? this.migrate(o) : null;
      } catch (e) { return null; }
    },
    clear() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* تجاهل */ } },
    validate(o) {
      if (!o || typeof o !== "object") return false;
      if (o.game !== undefined && o.game !== "hollow16") return false;
      if ((o.v || 1) > 3) return false;
      if (typeof o.area !== "string" || typeof o.room !== "string" || !o.area || !o.room) return false;
      if (!/^area\.[a-z0-9_]+$/i.test(o.area)) return false;
      if (o.bench && (typeof o.bench.area !== "string" || typeof o.bench.room !== "string")) return false;
      return true;
    },
    // ترحيل v1 ← v2 (حقول افتراضية آمنة، الأماكن القديمة ما تزال موجودة) + v3 (قدرات ومحطات)
    migrate(o) {
      const s = Object.assign({}, o);
      s.game = "hollow16";
      s.v = 3;
      if (s.nailLevel === undefined) s.nailLevel = 1;
      if (s.notches === undefined) s.notches = 3;
      if (s.maxSoul === undefined) s.maxSoul = 99;
      if (!s.charms || typeof s.charms !== "object") s.charms = { owned: [], equipped: [], fragileBroken: [] };
      s.charms.owned = Array.isArray(s.charms.owned) ? s.charms.owned : [];
      s.charms.equipped = Array.isArray(s.charms.equipped) ? s.charms.equipped : [];
      if (!s.flags || typeof s.flags !== "object") s.flags = {};
      if (!s.bosses || typeof s.bosses !== "object") s.bosses = {};
      if (!s.unlocked || typeof s.unlocked !== "object") s.unlocked = {};
      s.unlocked.dash = s.unlocked.dash !== false;
      s.unlocked.spell = s.unlocked.spell !== false;
      if (!s.spells || typeof s.spells !== "object") s.spells = { spirit: 1, dive: 0, wraiths: 0 };
      if ((o.v || 1) < 3) {
        // ترحيل إلى v3: قدرات جديدة تُكتسب في العالم ولا تُمنح تلقائيًا
        s.unlocked = s.unlocked || {};
        if (s.unlocked.wallJump === undefined) s.unlocked.wallJump = false;
        if (s.unlocked.superDash === undefined) s.unlocked.superDash = false;
        if (s.stations === undefined) s.stations = [];
      }
      if (!Array.isArray(s.stations)) s.stations = [];
      if (!Array.isArray(s.grubs)) s.grubs = [];
      if (s.essence === undefined) s.essence = 0;
      if (s.paleOre === undefined) s.paleOre = 0;
      if (s.maskShards === undefined) s.maskShards = Math.max(0, (parseInt(s.maxMasks, 10) || 5) - 5);
      if (s.vesselFragments === undefined) s.vesselFragments = Math.max(0, Math.round(((parseInt(s.maxSoul, 10) || 99) - 99) / 33));
      if (!s.stats || typeof s.stats !== "object") s.stats = { deaths: 0, kills: 0, endings: [] };
      if (!s.map || typeof s.map !== "object") s.map = { discovered: {} };
      if (!s.colosseum || typeof s.colosseum !== "object") s.colosseum = { warrior: false, conqueror: false, fool: false };
      if (!s.dreamers || typeof s.dreamers !== "object") s.dreamers = { monomon: false, lurien: false, herah: false };
      return s;
    },
  };

  /* ======================= الواجهة ======================= */
  const UIE = (HK.UI = {
    el: {},
    _hud: { masks: -1, maxMasks: -1, soul: -1, geo: -1 },
    _prompt: null,
    _bannerT: null, _bannerH: null, _toastT: null,
    _touchShown: false,
    _offBusy: false,
    settingsOpen: false,

    init() {
      const ids = [
        "hud", "soul-fill", "masks", "geo-count", "btn-touch-pause", "fps", "banner", "banner-title", "banner-sub",
        "toast", "prompt", "touch", "t-act", "dialog", "dialog-text", "death", "loading", "load-title", "load-fill",
        "load-label", "screen-title", "btn-start", "btn-continue", "btn-settings-title", "title-version", "title-storage",
        "screen-pause", "btn-resume", "btn-save-now", "btn-pause-settings", "btn-export", "btn-import", "btn-quit",
        "pause-stats", "screen-settings", "set-music", "val-music", "set-sfx", "val-sfx", "set-touch", "set-shake",
        "btn-charms", "btn-mapopen", "screen-charms", "charms-grid", "charms-slots", "charm-info", "btn-charms-close",
        "screen-shop", "shop-name", "shop-line", "shop-geo", "shop-items", "shop-hint", "btn-shop-close",
        "screen-map", "map-title", "map-content", "map-hint", "btn-map-close",
        "bossbar", "boss-name", "boss-fill",
        "set-crt", "set-fps", "btn-offline", "offline-status", "btn-settings-close", "error-box", "error-text",
        "btn-error-retry", "import-file", "rotate", "btn-retry-boot",
      ];
      for (const id of ids) this.el[id] = $(id);
      const e = this.el;

      e["title-version"].textContent = "الإصدار " + HK.VERSION + " — المرحلة 2";
      e["title-storage"].textContent = HK.Storage.ok ? "الحفظ محلي على جهازك" : "الحفظ غير متاح في هذا المتصفح";

      // ---- شاشة العنوان ----
      e["btn-start"].addEventListener("click", () => { this.sfx("uiClick"); HK.Audio.unlock(); HK.Game.startNew(); });
      e["btn-continue"].addEventListener("click", () => { this.sfx("uiClick"); HK.Audio.unlock(); HK.Game.continueGame(); });
      e["btn-settings-title"].addEventListener("click", () => { this.sfx("uiClick"); HK.Audio.unlock(); this.openSettings(); });

      // ---- الإيقاف ----
      e["btn-resume"].addEventListener("click", () => { this.sfx("uiClick"); HK.Game.togglePause(false); });
      e["btn-save-now"].addEventListener("click", () => { this.sfx("uiClick"); HK.Game.manualSave(); });
      e["btn-pause-settings"].addEventListener("click", () => { this.sfx("uiClick"); this.openSettings(); });
      e["btn-export"].addEventListener("click", () => { this.sfx("uiClick"); HK.Game.exportSave(); });
      e["btn-import"].addEventListener("click", () => { this.sfx("uiClick"); e["import-file"].value = ""; e["import-file"].click(); });
      e["btn-quit"].addEventListener("click", () => { this.sfx("uiClick"); HK.Game.quitToTitle(); });
      e["btn-touch-pause"].addEventListener("click", (ev) => { ev.preventDefault(); HK.Game.togglePause(); });
      if (e["btn-charms"]) e["btn-charms"].addEventListener("click", () => { this.sfx("uiClick"); this.openCharms(); });
      if (e["btn-charms-close"]) e["btn-charms-close"].addEventListener("click", () => { this.sfx("uiClick"); this.closeCharms(); });
      if (e["btn-mapopen"]) e["btn-mapopen"].addEventListener("click", () => { this.sfx("uiClick"); HK.Game.togglePause(false); HK.MapScreen.open(); });
      if (e["btn-map-close"]) e["btn-map-close"].addEventListener("click", () => { this.sfx("uiClick"); HK.MapScreen.close(); });
      if (e["btn-shop-close"]) e["btn-shop-close"].addEventListener("click", () => { this.sfx("uiClick"); HK.NPC.closeShop(); });

      // ---- الإعدادات ----
      e["set-music"].addEventListener("input", () => { HK.Settings.data.music = +e["set-music"].value; e["val-music"].textContent = e["set-music"].value; HK.Settings.apply(); HK.Settings.save(); });
      e["set-sfx"].addEventListener("input", () => {
        HK.Settings.data.sfx = +e["set-sfx"].value; e["val-sfx"].textContent = e["set-sfx"].value; HK.Settings.apply(); HK.Settings.save();
        if (HK.Audio.ready) HK.Audio.sfx("uiClick");
      });
      e["set-sfx"].addEventListener("change", () => { HK.Audio.unlock(); HK.Audio.sfx("uiClick"); });
      e["set-touch"].querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          HK.Settings.data.touch = b.getAttribute("data-v"); HK.Settings.apply(); HK.Settings.save(); this.syncSettingsUI(); this.sfx("uiClick");
        });
      });
      e["set-shake"].addEventListener("change", () => { HK.Settings.data.shake = e["set-shake"].checked; HK.Settings.save(); });
      e["set-crt"].addEventListener("change", () => { HK.Settings.data.crt = e["set-crt"].checked; HK.Settings.apply(); HK.Settings.save(); });
      e["set-fps"].addEventListener("change", () => { HK.Settings.data.fps = e["set-fps"].checked; HK.Settings.apply(); HK.Settings.save(); });
      e["btn-settings-close"].addEventListener("click", () => { this.sfx("uiClick"); this.closeSettings(); });
      e["btn-offline"].addEventListener("click", () => this.cacheOffline());

      // ---- استيراد ملف الحفظ ----
      e["import-file"].addEventListener("change", () => {
        const f = e["import-file"].files && e["import-file"].files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const obj = JSON.parse(String(reader.result));
            HK.Game.importSave(obj);
          } catch (err) {
            this.toast("ملف الحفظ غير صالح", 2400);
            this.sfx("error");
          }
        };
        reader.onerror = () => { this.toast("تعذّر قراءة الملف", 2400); };
        reader.readAsText(f);
      });

      // ---- إغلاق نافذة اللافتة ----
      e["dialog"].addEventListener("pointerdown", (ev) => { ev.preventDefault(); HK.Game.closeDialog(); });

      // ---- زر إعادة المحاولة ----
      if (e["btn-retry-boot"]) e["btn-retry-boot"].addEventListener("click", () => location.reload());
      e["btn-error-retry"].addEventListener("click", () => location.reload());

      // ---- تغيّر وضع اللمس / حجم النافذة ----
      HK.Bus.on("touch-changed", () => { this.checkRotate(); this._prompt = undefined; if (HK.Game && HK.Game.refreshPrompt) HK.Game.refreshPrompt(); });
      window.addEventListener("resize", () => this.checkRotate());
      window.addEventListener("orientationchange", () => setTimeout(() => this.checkRotate(), 60));

      this.syncSettingsUI();
      this.checkRotate();
    },

    sfx(name) { if (HK.Audio && HK.Audio.ready) HK.Audio.sfx(name); },

    syncSettingsUI() {
      const e = this.el, d = HK.Settings.data;
      e["set-music"].value = d.music; e["val-music"].textContent = d.music;
      e["set-sfx"].value = d.sfx; e["val-sfx"].textContent = d.sfx;
      e["set-shake"].checked = !!d.shake; e["set-crt"].checked = !!d.crt; e["set-fps"].checked = !!d.fps;
      e["set-touch"].querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.getAttribute("data-v") === d.touch));
      // زر العمل دون اتصال
      const https = location.protocol === "https:" || location.protocol === "http:";
      if (!https || !("caches" in window)) {
        e["btn-offline"].disabled = true;
        e["offline-status"].textContent = location.protocol === "file:" ? "متاح عند التشغيل عبر خادم HTTPS" : "غير مدعوم في هذا المتصفح";
      } else if (!window.isSecureContext) {
        e["btn-offline"].disabled = true;
        e["offline-status"].textContent = "يتطلب اتصالًا آمنًا (HTTPS)";
      } else {
        e["btn-offline"].disabled = false;
        e["offline-status"].textContent = "";
      }
    },

    openSettings() {
      this.settingsOpen = true;
      this.syncSettingsUI();
      this.el["screen-settings"].classList.remove("hidden");
    },

    closeSettings() {
      this.settingsOpen = false;
      this.el["screen-settings"].classList.add("hidden");
      if (HK.Game && HK.Game.state === "paused") this.renderPauseStats();
    },

    checkRotate() {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      const coarse = HK.Input.isTouchDevice();
      const show = HK.Input.touchOn && coarse && portrait;
      document.body.classList.toggle("rotate-on", show);
    },

    /* ---------- التمائم وشريط الزعيم ---------- */
    openCharms() {
      if (HK.Charms && HK.Charms.renderPanel) HK.Charms.renderPanel();
      this.el["screen-charms"].classList.remove("hidden");
    },
    closeCharms() {
      this.el["screen-charms"].classList.add("hidden");
      if (HK.Game && HK.Game.state === "paused") this.renderPauseStats();
    },
    showBossBar(name, frac) {
      const bar = this.el["bossbar"];
      if (!bar) return;
      bar.classList.remove("hidden");
      if (name) this.el["boss-name"].textContent = name;
      if (frac !== undefined) this.el["boss-fill"].style.width = Math.round(U.clamp(frac, 0, 1) * 100) + "%";
    },
    hideBossBar() {
      const bar = this.el["bossbar"];
      if (bar) bar.classList.add("hidden");
    },

    /* ---------- شاشات ---------- */
    showTitle() {
      const e = this.el;
      e["screen-title"].classList.remove("hidden");
      e["screen-pause"].classList.add("hidden");
      e["screen-settings"].classList.add("hidden");
      e["death"].classList.add("hidden");
      e["hud"].classList.add("hidden");
      this.settingsOpen = false;
      this.updateContinueButton();
      this.setPrompt(null);
      this.setTouchVisible(false);
    },

    updateContinueButton() {
      const save = HK.Save.read();
      const btn = this.el["btn-continue"];
      btn.disabled = !save;
      if (save) {
        const t = new Date(save.savedAt || Date.now());
        btn.textContent = "متابعة الرحلة";
        btn.title = "آخر حفظ: " + t.toLocaleString("ar");
      } else {
        btn.textContent = "متابعة";
        btn.title = "";
      }
    },

    enterPlay() {
      const e = this.el;
      e["screen-title"].classList.add("hidden");
      e["screen-pause"].classList.add("hidden");
      e["screen-settings"].classList.add("hidden");
      e["death"].classList.add("hidden");
      e["error-box"].classList.add("hidden");
      this.settingsOpen = false;
      e["hud"].classList.remove("hidden");
      this._hud = { masks: -1, maxMasks: -1, soul: -1, geo: -1 };
    },

    showPause(show) {
      this.el["screen-pause"].classList.toggle("hidden", !show);
      if (show) this.renderPauseStats();
    },

    showDeath(show) {
      this.el["death"].classList.toggle("hidden", !show);
    },

    renderPauseStats() {
      const g = HK.Game, p = g.player, e = this.el;
      if (!p || !g.room) { e["pause-stats"].textContent = ""; return; }
      const saved = g.lastSavedAt ? new Date(g.lastSavedAt).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }) : "—";
      e["pause-stats"].innerHTML =
        "المنطقة: " + (g.area ? g.area.name : "—") + " • الغرفة: " + (g.room.def.name || g.room.id) + "<br>" +
        "مدة اللعب: " + U.fmtTime(g.playTime) + " • الأقنعة: " + p.masks + "/" + p.maxMasks + " • الروح: " + Math.floor(p.soul) + " • الجيو: " + p.geo + "<br>" +
        "المسمار: مستوى " + (g.nailLevel || 1) + " (ضرر " + ((p.mods && p.mods.nailDamage) || 5) + ") • التمائم: " + ((g.charmEquipped || []).length) + " مجهّزة • اليرقات: " + (HK.NPC ? HK.NPC.grubCount() : 0) + "<br>" +
        "آخر حفظ: " + saved;
    },

    /* ---------- التحميل ---------- */
    showLoading(title) {
      const e = this.el;
      e["load-title"].textContent = title || "جارٍ التحميل...";
      e["load-fill"].style.width = "0%";
      e["load-label"].textContent = "";
      e["loading"].classList.remove("hidden");
    },
    setLoading(frac, label) {
      const e = this.el;
      e["load-fill"].style.width = Math.round(U.clamp(frac, 0, 1) * 100) + "%";
      if (label !== undefined) e["load-label"].textContent = label;
    },
    hideLoading() { this.el["loading"].classList.add("hidden"); },

    /* ---------- الخطأ ---------- */
    showError(msg) {
      this.el["error-text"].textContent = msg || "خطأ غير معروف";
      this.el["error-box"].classList.remove("hidden");
    },
    hideError() { this.el["error-box"].classList.add("hidden"); },

    /* ---------- الترويسة العلوية ---------- */
    updateHud(p) {
      if (!p) return;
      const e = this.el, c = this._hud;
      if (c.maxMasks !== p.maxMasks) {
        let html = "";
        for (let i = 0; i < p.maxMasks; i++) {
          html += '<svg class="mask-ico" viewBox="0 0 16 16" aria-hidden="true">' +
            '<path class="mask-body" d="M8 1.2 5.6 3.1C3.4 3.5 2 5.2 2 7.4c0 3.6 2.6 6.6 6 7 3.4-.4 6-3.4 6-7 0-2.2-1.4-3.9-3.6-4.3L8 1.2Zm-2.9 6.1c.9-.9 2.2-.6 2.7.2-.2 1.5-.6 2.5-1.3 3.1-1.1-.5-1.8-1.7-1.4-3.3Zm5.8 0c.4 1.6-.3 2.8-1.4 3.3-.7-.6-1.1-1.6-1.3-3.1.5-.8 1.8-1.1 2.7-.2Z"/>' +
            "</svg>";
        }
        e["masks"].innerHTML = html;
        c.maxMasks = p.maxMasks; c.masks = -1;
      }
      if (c.masks !== p.masks) {
        const kids = e["masks"].children;
        for (let i = 0; i < kids.length; i++) kids[i].classList.toggle("empty", i >= p.masks);
        c.masks = p.masks;
      }
      const soulPct = Math.round(U.clamp(p.soul / p.maxSoul, 0, 1) * 100);
      if (c.soul !== soulPct) { e["soul-fill"].style.height = soulPct + "%"; c.soul = soulPct; }
      if (c.geo !== p.geo) { e["geo-count"].textContent = p.geo; c.geo = p.geo; }
    },

    /* ---------- لافتة اسم المنطقة ---------- */
    showBanner(title, sub, ms) {
      const e = this.el;
      clearTimeout(this._bannerT); clearTimeout(this._bannerH);
      e["banner-title"].textContent = title || "";
      e["banner-sub"].textContent = sub || "";
      e["banner"].classList.remove("hidden");
      // إعادة تشغيل الانتقال
      e["banner"].classList.remove("show");
      void e["banner"].offsetWidth;
      e["banner"].classList.add("show");
      this._bannerT = setTimeout(() => {
        e["banner"].classList.remove("show");
        this._bannerH = setTimeout(() => e["banner"].classList.add("hidden"), 560);
      }, ms || 2800);
    },

    toast(text, ms) {
      const e = this.el;
      clearTimeout(this._toastT);
      e["toast"].textContent = text;
      e["toast"].classList.remove("hidden");
      this._toastT = setTimeout(() => e["toast"].classList.add("hidden"), ms || 1900);
    },

    /* ---------- تلميح التفاعل ---------- */
    setPrompt(text) {
      const e = this.el;
      const touch = HK.Input.touchOn;
      const key = touch ? "" : '<span class="key">E</span>';
      const html = text ? key + text : null;
      if (this._prompt === html) return;
      this._prompt = html;
      if (!html) {
        e["prompt"].classList.add("hidden");
        e["t-act"].classList.add("hidden");
      } else {
        e["prompt"].innerHTML = html;
        e["prompt"].classList.remove("hidden");
        e["t-act"].classList.toggle("hidden", !touch);
      }
    },

    /* ---------- نافذة اللافتات ---------- */
    openDialog(text) {
      this.el["dialog-text"].textContent = text;
      this.el["dialog"].classList.remove("hidden");
      this.setPrompt(null);
    },
    closeDialog() { this.el["dialog"].classList.add("hidden"); },

    /* ---------- تحكم اللمس ---------- */
    setTouchVisible(show) {
      if (this._touchShown === show) return;
      this._touchShown = show;
      this.el["touch"].classList.toggle("hidden", !show);
      if (!show) this._prompt = undefined;
    },

    /* ---------- تنزيل الكل للعب دون اتصال ---------- */
    async cacheOffline() {
      if (this._offBusy) return;
      const e = this.el, status = e["offline-status"];
      if (!("caches" in window)) { status.textContent = "غير مدعوم"; return; }
      const assets = window.__OFFLINE_ASSETS__ || [];
      if (!assets.length) { status.textContent = "لا توجد ملفات للتنزيل"; return; }
      this._offBusy = true; e["btn-offline"].disabled = true;
      try {
        const cache = await caches.open("hk16-v3");
        const base = location.href.split("#")[0].replace(/[^/]*$/, "");
        const ver = HK.PackManager.manifest.version || "0";
        let done = 0;
        for (const a of assets) {
          // الحزم تُطلب مع بصمة الإصدار مثلما يفعل مدير الحزم تمامًا
          const abs = new URL(a + (/\.pack\.js$/i.test(a) ? "?v=" + encodeURIComponent(ver) : ""), base).href;
          status.textContent = "جارٍ التنزيل... " + done + "/" + assets.length;
          if (!(await cache.match(abs))) {
            const res = await fetch(abs, { cache: "no-cache" });
            if (res && res.ok) await cache.put(abs, res.clone());
          }
          done++;
        }
        status.textContent = "تم! اللعبة جاهزة للعب دون اتصال (" + assets.length + " ملفًا)";
        this.toast("تم حفظ جميع الملفات للعب دون اتصال", 2600);
      } catch (err) {
        console.warn(err);
        status.textContent = "تعذّر التنزيل: " + (err && err.message ? err.message : "خطأ");
      } finally {
        this._offBusy = false; e["btn-offline"].disabled = false;
      }
    },
  });
})();
