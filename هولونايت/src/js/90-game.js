/* ===== 90-game: الحالة، الحلقة الرئيسية، الانتقالات، الحفظ ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U, T = HK.T;

  const STEP = 1 / 60;
  const EMPTY = new Set();

  const G = (HK.Game = {
    state: "boot",
    room: null, roomId: null, area: null, areaPack: null, areaId: null,
    player: null, enemies: [], pickups: [], projectiles: [],
    time: 0, playTime: 0, hitstop: 0, flash: 0,
    dialogOpen: false,
    transitioning: false, fadeAlpha: 0, _fadeMid: null, _fadeStep: 0,
    busy: false,
    currentSpawn: "default",
    benchCheckpoint: null,
    lastSavedAt: 0,
    _interact: null,
    _edgeBuf: new Set(),
    _acc: 0, _last: 0,
    _respawnPending: false,
    _fpsAcc: 0, _fpsFrames: 0,

    init() {
      window.addEventListener("keydown", (e) => {
        if (e.code === "Escape" || e.code === "KeyP") {
          if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) {
            if (e.code === "Escape") e.target.blur();
            return;
          }
          e.preventDefault();
          this.onEscape();
        }
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && this.state === "playing" && !this.transitioning && !this.busy) {
          this.togglePause(true);
        }
      });
      const wake = () => { HK.Audio.unlock(); };
      window.addEventListener("pointerdown", wake, { passive: true });
      window.addEventListener("keydown", wake);
      this._last = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));
    },

    /* ======================= الحلقة الرئيسية ======================= */
    _loop(ts) {
      requestAnimationFrame((t) => this._loop(t));
      let dt = (ts - this._last) / 1000;
      this._last = ts;
      if (!(dt > 0)) dt = 1 / 60;
      if (dt > 0.1) dt = 0.1;

      const I = HK.Input;
      I.poll();

      // عدّاد الإطارات
      if (HK.Settings.data.fps) {
        this._fpsAcc += dt; this._fpsFrames++;
        if (this._fpsAcc >= 0.5) {
          const el = HK.UI.el["fps"];
          if (el) el.textContent = Math.round(this._fpsFrames / this._fpsAcc) + " FPS";
          this._fpsAcc = 0; this._fpsFrames = 0;
        }
      }

      // زر الإيقاف في يد التحكم
      if (I.padEdges && I.padEdges.has("pause")) this._padPause();

      if (this.state === "playing") {
        if (this.dialogOpen) {
          if (I.pressed.has("interact") || I.pressed.has("attack") || I.pressed.has("jump") || I.pressed.has("cast")) {
            this.closeDialog();
            this._edgeBuf.clear();
          }
        } else if (!this.transitioning) {
          for (const a of I.pressed) this._edgeBuf.add(a);
        }
        // خطوات فيزياء ثابتة 60Hz
        this._acc += dt;
        let steps = 0;
        while (this._acc >= STEP && steps < 4) {
          let edges;
          if (steps === 0) { edges = this._edgeBuf; this._edgeBuf = new Set(); }
          else edges = EMPTY;
          const savedPressed = I.pressed;
          I.pressed = edges;
          this._update(STEP);
          I.pressed = savedPressed;
          this._acc -= STEP;
          steps++;
        }
        if (steps === 4) this._acc = 0;
      } else {
        this._edgeBuf.clear(); this._acc = 0;
      }

      this._updateFade(dt);
      HK.Gfx.update(dt, this);

      if (this.state === "playing") {
        HK.UI.updateHud(this.player);
        HK.UI.setTouchVisible(I.touchOn && !this.busy);
      } else {
        HK.UI.setTouchVisible(false);
      }

      HK.Gfx.render();
    },

    _padPause() {
      if (this.state === "playing") {
        if (HK.UI.settingsOpen) HK.UI.closeSettings();
        else if (this.dialogOpen) this.closeDialog();
        else if (!this.transitioning && !this.busy) this.togglePause(true);
      } else if (this.state === "paused") {
        if (HK.UI.settingsOpen) HK.UI.closeSettings();
        else this.togglePause(false);
      }
    },

    onEscape() {
      if (this.state === "playing") {
        if (HK.UI.settingsOpen) { HK.UI.closeSettings(); return; }
        if (this.dialogOpen) { this.closeDialog(); return; }
        if (!this.transitioning && !this.busy) this.togglePause(true);
      } else if (this.state === "paused") {
        if (HK.UI.settingsOpen) { HK.UI.closeSettings(); return; }
        this.togglePause(false);
      } else if (this.state === "title") {
        if (HK.UI.settingsOpen) HK.UI.closeSettings();
      }
    },

    /* ======================= خطوة الفيزياء ======================= */
    _update(dt) {
      if (this.transitioning) return;
      if (this.hitstop > 0) { this.hitstop -= dt; return; }
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
      this.time += dt;
      const p = this.player;
      if (!p) return;
      if (p.dead) { p.update(dt); return; }
      this.playTime += dt;
      p.update(dt);
      for (const e of this.enemies) e.update(dt);
      for (const pk of this.pickups) pk.update(dt);
      for (const pj of this.projectiles) pj.update(dt);
      if (this.pickups.some((pk) => pk.collected)) this.pickups = this.pickups.filter((pk) => !pk.collected);
      if (this.projectiles.some((pj) => pj.dead)) this.projectiles = this.projectiles.filter((pj) => !pj.dead);
      if (!this.dialogOpen) this._updateInteract();
      HK.Gfx.updateCamera(dt, p.cx, p.cy, this.room, false);
    },

    /* ======================= التفاعل ======================= */
    _updateInteract() {
      const p = this.player, room = this.room;
      if (!p || p.dead) { this._interact = null; HK.UI.setPrompt(null); return; }
      let best = null, bestD = 31;
      const px = p.cx, pb = p.bottom;
      const check = (type, col, row, payload, label, rangeX) => {
        const x = (col + 0.5) * T, gy = (row + 1) * T;
        if (pb < gy - 38 || pb > gy + 26) return;
        const d = Math.abs(px - x);
        if (d > (rangeX || 29) || d >= bestD) return;
        bestD = d; best = { type, payload, label, x, gy };
      };
      for (const sg of room.def.signs || []) check("sign", sg.col, sg.row, sg, "قراءة اللافتة");
      if (room.def.bench) check("bench", room.def.bench.col, room.def.bench.row, room.def.bench, "الجلوس على المقعد (حفظ)", 32);
      for (const g of room.def.gates || []) check("gate", g.col, g.row, g, "المرور: " + g.label, 30);

      this._interact = best;
      if (!best) { HK.UI.setPrompt(null); return; }
      HK.UI.setPrompt(best.label);
      if (HK.Input.pressed.has("interact")) this._triggerInteract(best);
    },

    refreshPrompt() {
      if (this._interact && this.state === "playing" && !this.dialogOpen) HK.UI.setPrompt(this._interact.label);
    },

    _triggerInteract(it) {
      if (it.type === "sign") {
        this.openDialog(it.payload.text);
      } else if (it.type === "bench") {
        this.sitBench();
      } else if (it.type === "gate") {
        this.useGate(it.payload);
      }
    },

    openDialog(text) {
      this.dialogOpen = true;
      HK.UI.openDialog(text);
      HK.Audio.sfx("uiClick");
    },

    closeDialog() {
      if (!this.dialogOpen) return;
      this.dialogOpen = false;
      HK.UI.closeDialog();
      HK.Audio.sfx("uiMove");
    },

    sitBench() {
      const p = this.player;
      if (!p) return;
      p.masks = p.maxMasks;
      p.healPulse = 0.5;
      p.invuln = Math.max(p.invuln, 0.7);
      this.benchCheckpoint = { area: this.areaId, room: this.roomId, spawn: "bench" };
      this.currentSpawn = "bench";
      HK.Gfx.burst(p.cx, p.cy, 24, { colors: ["#bff4ff", "#6fd6ea", "#ffd58a", "#ffffff"], speedMin: 10, speedMax: 70, life: 0.7, size: 2, gravity: -60, add: true });
      HK.Gfx.addShake(1.5);
      HK.Audio.sfx("bench");
      const ok = this.persistSave();
      HK.UI.toast(ok ? "استراح الفارس: تم الحفظ والشفاء" : "تم الشفاء (تعذّر الحفظ المحلي)", 2200);
      HK.UI.setPrompt(null);
    },

    /* ======================= الانتقال بين الغرف ======================= */
    useGate(gate) {
      if (this.transitioning || this.busy) return;
      const to = gate.to;
      if (!to) return;
      HK.Audio.sfx("gate");
      this.startTransition(async () => {
        await this.enterRoom(to.area, to.room, to.spawn || "default", { invuln: 0.7 });
        this.persistSave();
        HK.UI.toast("تم الحفظ التلقائي", 1500);
      });
    },

    startTransition(midFn) {
      if (this.transitioning) return;
      this.transitioning = true;
      this.fadeAlpha = Math.max(0, this.fadeAlpha);
      this._fadeMid = midFn;
      this._fadeStep = 0;
      this._interact = null;
      HK.UI.setPrompt(null);
      HK.Input.reset();
    },

    _updateFade(dt) {
      if (!this.transitioning) {
        if (this.fadeAlpha > 0) this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 3.2);
        return;
      }
      if (this._fadeStep === 0) {
        this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 5.5);
        if (this.fadeAlpha >= 1) {
          this._fadeStep = 1;
          const fn = this._fadeMid; this._fadeMid = null;
          Promise.resolve().then(() => fn())
            .catch((err) => {
              console.error(err);
              HK.UI.hideLoading();
              HK.UI.toast("تعذّر الانتقال: " + (err && err.message ? err.message : ""), 2800);
            })
            .finally(() => { this._fadeStep = 2; });
        }
      } else if (this._fadeStep === 2) {
        this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 3.2);
        if (this.fadeAlpha <= 0) {
          this.transitioning = false; this._fadeStep = 0; this._acc = 0;
          HK.Input.reset();
        }
      }
    },

    /* ======================= الحزم والغرف ======================= */
    async _loadPacks(ids) {
      const pm = HK.PackManager;
      const need = ids.filter((id) => !pm.has(id));
      if (!need.length) return;
      await pm.ensure(need, (frac, id, data) => {
        const label = id === "core"
          ? "تجهيز الحزمة الأساسية..."
          : "تحميل " + (data && data.area && data.area.name ? "«" + data.area.name + "»" : id) + "...";
        HK.UI.setLoading(0.06 + frac * 0.92, label);
      });
    },

    async enterRoom(areaId, roomId, spawnName, opts = {}) {
      const pm = HK.PackManager;
      let showedLoading = false;
      if (!pm.has("core") || !pm.has(areaId)) {
        showedLoading = true;
        HK.UI.showLoading("عبور...");
        HK.UI.setLoading(0.05, "");
        await this._loadPacks(["core", areaId]);
      }
      const pack = pm.data.get(areaId);
      if (!pack) throw new Error("حزمة المنطقة غير موجودة: " + areaId);
      const room = new HK.Room(pack, roomId);
      const prevPackId = this.areaPack ? this.areaPack.__id : null;

      this.areaPack = pack; this.area = pack.area; this.areaId = areaId;
      this.room = room; this.roomId = roomId;
      this.currentSpawn = spawnName || "default";
      this.dialogOpen = false; HK.UI.closeDialog();
      this._interact = null; HK.UI.setPrompt(null);

      // الأعداء
      const core = pm.data.get("core");
      this.enemies = [];
      for (const ed of room.def.enemies || []) {
        const def = core.enemies[ed.type];
        if (!def) continue;
        let x, y;
        if (def.gravity) { x = ed.col * T + (T - def.w) / 2; y = (ed.row + 1) * T - def.h; }
        else { x = ed.col * T + (T - def.w) / 2; y = ed.row * T + (T - def.h) / 2; }
        this.enemies.push(new HK.Enemy(this, ed.type, def, x, y));
      }
      this.pickups = []; this.projectiles = [];

      // اللاعب
      const sp = room.spawnPoint(spawnName || "default");
      if (!this.player) {
        this.player = new HK.Player(this, sp.x, sp.y);
      } else {
        this.player.placeAt(sp.x, sp.y);
        if (opts.invuln) this.player.invuln = opts.invuln;
      }
      const p = this.player;
      if (opts.stats) {
        const st = opts.stats;
        p.maxMasks = U.clamp(parseInt(st.maxMasks, 10) || 5, 1, 5);
        p.masks = U.clamp(parseInt(st.masks, 10) || p.maxMasks, 1, p.maxMasks);
        p.soul = U.clamp(Number(st.soul) || 0, 0, p.maxSoul);
        p.geo = Math.max(0, Math.floor(Number(st.geo) || 0));
      }
      if (opts.geo !== undefined) p.geo = opts.geo;

      // المؤثرات والكاميرا
      HK.Gfx.reset();
      HK.Gfx.setWeather(pack.area.weather);
      HK.Gfx.updateCamera(0, p.cx, p.cy, room, true);

      if (showedLoading) HK.UI.hideLoading();

      HK.Audio.setMusic(pack.area.music);

      if (opts.banner !== false) {
        const title = room.def.name || pack.area.name;
        const sub = title === pack.area.name
          ? (pack.area.subtitle || "")
          : pack.area.name + (pack.area.subtitle ? " — " + pack.area.subtitle : "");
        HK.UI.showBanner(title, sub, 2600);
      }

      if (prevPackId && prevPackId !== areaId) pm.release(prevPackId);
      return room;
    },

    _finishEnter() {
      this.state = "playing";
      HK.UI.enterPlay();
      HK.Input.enabled = true;
      HK.Input.reset();
      HK.Audio.duck(1);
      this._edgeBuf.clear(); this._acc = 0; this.hitstop = 0; this.flash = 0;
      this.transitioning = false; this._fadeStep = 0;
    },

    async startNew() {
      if (this.busy) return;
      this.busy = true;
      try {
        HK.UI.showLoading("إيقاظ الفارس...");
        HK.UI.setLoading(0.04, "");
        await this._loadPacks(["core", "area.test"]);
        this.state = "loading";
        this.player = null;
        this.playTime = 0; this.time = 0; this.lastSavedAt = 0;
        this.benchCheckpoint = { area: "area.test", room: "test_hall", spawn: "default" };
        this.currentSpawn = "default";
        this.dialogOpen = false; this.transitioning = false; this._fadeStep = 0; this.fadeAlpha = 0; this.fadeAlpha = 0;
        this._respawnPending = false;
        await this.enterRoom("area.test", "test_hall", "default", { banner: true });
        HK.UI.hideLoading();
        this._finishEnter();
        this.busy = false;
        this.persistSave();
      } catch (err) {
        console.error(err);
        HK.UI.hideLoading();
        this.busy = false;
        this.state = "title"; HK.Input.enabled = false;
        HK.UI.showError("تعذّر بدء اللعبة: " + (err && err.message ? err.message : "خطأ غير معروف"));
      }
    },

    async continueGame() {
      if (this.busy) return;
      const save = HK.Save.read();
      if (!save) { HK.UI.toast("لا يوجد حفظ سابق", 1800); return; }
      await this.loadFromSave(save, "استئناف الرحلة...");
    },

    async loadFromSave(save, loadingTitle) {
      if (this.busy) return false;
      this.busy = true;
      try {
        HK.UI.showLoading(loadingTitle || "تحميل الحفظ...");
        HK.UI.setLoading(0.04, "");
        await this._loadPacks(["core", save.area]);
        const bench = (save.bench && save.bench.area && save.bench.room)
          ? { area: save.bench.area, room: save.bench.room, spawn: save.bench.spawn || "default" }
          : { area: save.area, room: save.room, spawn: save.spawn || "default" };
        this.benchCheckpoint = bench;
        this.playTime = Math.max(0, Number(save.playTime) || 0);
        this.lastSavedAt = Number(save.savedAt) || 0;
        this.time = 0;
        this.dialogOpen = false; this.transitioning = false; this._fadeStep = 0; this.fadeAlpha = 0;
        this._respawnPending = false;
        this.player = null;
        this.state = "loading";
        await this.enterRoom(save.area, save.room, save.spawn || "default", { stats: save, invuln: 0.9 });
        HK.UI.hideLoading();
        this._finishEnter();
        this.busy = false;
        HK.UI.toast("تم تحميل الحفظ", 1500);
        return true;
      } catch (err) {
        console.error(err);
        HK.UI.hideLoading();
        this.busy = false;
        this.state = this.room && this.player ? "playing" : "title";
        if (this.state === "playing") { HK.Input.enabled = true; }
        HK.UI.showError("تعذّر تحميل الحفظ: " + (err && err.message ? err.message : "خطأ"));
        return false;
      }
    },

    /* ======================= الإيقاف ======================= */
    togglePause(force) {
      if (this.busy) return;
      const want = force === undefined ? this.state !== "paused" : !!force;
      if (want && this.state !== "playing") return;
      if (!want && this.state !== "paused") return;
      if (want) {
        if (this.dialogOpen) this.closeDialog();
        this.state = "paused";
        HK.Input.enabled = false;
        HK.Input.reset();
        HK.Audio.duck(0.35);
        HK.Audio.sfx("uiClick");
        HK.UI.setPrompt(null);
        HK.UI.showPause(true);
        HK.UI.setTouchVisible(false);
      } else {
        if (HK.UI.settingsOpen) HK.UI.closeSettings();
        this.state = "playing";
        HK.Input.enabled = true;
        HK.Input.reset();
        HK.Audio.duck(1);
        HK.UI.showPause(false);
        this._edgeBuf.clear(); this._acc = 0;
      }
    },

    /* ======================= الموت والعودة ======================= */
    onPlayerDying() {
      this._respawnPending = true;
      HK.UI.showDeath(true);
      HK.UI.setPrompt(null);
    },

    onPlayerDeath() {
      if (!this._respawnPending) return;
      this._respawnPending = false;
      HK.UI.showDeath(false);
      this._respawnAtBench();
    },

    async _respawnAtBench() {
      const bench = this.benchCheckpoint || { area: "area.test", room: "test_hall", spawn: "default" };
      const geo = this.player ? this.player.geo : 0;
      this.busy = true;
      try {
        if (!HK.PackManager.has("core") || !HK.PackManager.has(bench.area)) {
          HK.UI.showLoading("العودة إلى المقعد...");
          await this._loadPacks(["core", bench.area]);
          HK.UI.hideLoading();
        }
        await this.enterRoom(bench.area, bench.room, bench.spawn || "default", { geo, invuln: 1.4, banner: true });
        const p = this.player;
        p.masks = p.maxMasks; p.soul = 0; p.geo = geo;
        p.invuln = 1.4; p.dead = false; p.anim = "idle"; p.animTime = 0;
        this.fadeAlpha = 0; this.transitioning = false; this._fadeStep = 0;
        this.hitstop = 0; this.flash = 0; this._edgeBuf.clear(); this._acc = 0;
        HK.Input.reset();
        HK.Audio.sfx("respawn");
        HK.UI.toast("أشرقت الروح من جديد عند آخر مقعد", 2400);
      } catch (err) {
        console.error(err);
        HK.UI.hideLoading();
        HK.UI.showError("تعذّر العودة إلى المقعد: " + (err && err.message ? err.message : ""));
      } finally {
        this.busy = false;
      }
    },

    /* ======================= الحفظ والتصدير ======================= */
    buildSave() {
      const p = this.player;
      const bench = this.benchCheckpoint || { area: this.areaId, room: this.roomId, spawn: this.currentSpawn };
      return {
        game: "hollow16", v: 1,
        savedAt: Date.now(),
        playTime: Math.round(this.playTime || 0),
        area: this.areaId, room: this.roomId, spawn: this.currentSpawn || "default",
        masks: p ? p.masks : 5, maxMasks: p ? p.maxMasks : 5,
        soul: p ? p.soul : 0, geo: p ? p.geo : 0,
        bench: { area: bench.area, room: bench.room, spawn: bench.spawn || "default" },
      };
    },

    persistSave() {
      if (!this.room || !this.areaId) return false;
      const ok = HK.Save.write(this.buildSave());
      if (ok) {
        this.lastSavedAt = Date.now();
        HK.UI.updateContinueButton();
      }
      return ok;
    },

    manualSave() {
      const ok = this.persistSave();
      HK.UI.toast(ok ? "تم حفظ الحالة" : "تعذّر الحفظ المحلي في هذا المتصفح", 1900);
      if (ok) HK.UI.renderPauseStats();
    },

    exportSave() {
      const data = JSON.stringify(this.buildSave(), null, 2);
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const d = new Date(), pad = (n) => String(n).padStart(2, "0");
      a.href = url;
      a.download = "hollow16-save-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      HK.UI.toast("تم تصدير ملف الحفظ", 2000);
    },

    async importSave(obj) {
      if (this.busy) return;
      if (!HK.Save.validate(obj)) {
        HK.UI.toast("ملف الحفظ غير صالح", 2400);
        HK.Audio.sfx("error");
        return;
      }
      const prev = (this.room && this.player) ? this.buildSave() : null;
      const prevBench = this.benchCheckpoint ? { ...this.benchCheckpoint } : null;
      const prevPlay = this.playTime;
      const wasPaused = this.state === "paused";
      if (wasPaused) { HK.UI.showPause(false); HK.UI.closeSettings(); HK.Audio.duck(1); }
      const bench = (obj.bench && obj.bench.area && obj.bench.room)
        ? { area: obj.bench.area, room: obj.bench.room, spawn: obj.bench.spawn || "default" }
        : { area: obj.area, room: obj.room, spawn: obj.spawn || "default" };
      this.busy = true;
      let ok = false;
      try {
        HK.UI.showLoading("استيراد الحفظ...");
        HK.UI.setLoading(0.04, "");
        await this._loadPacks(["core", obj.area, ...(bench.area !== obj.area ? [bench.area] : [])]);
        this.benchCheckpoint = bench;
        this.playTime = Math.max(0, Number(obj.playTime) || 0);
        this.lastSavedAt = Number(obj.savedAt) || 0;
        this.time = 0; this.dialogOpen = false; this.transitioning = false; this._fadeStep = 0; this.fadeAlpha = 0;
        this._respawnPending = false;
        this.player = null;
        this.state = "loading";
        const norm = { ...obj, area: obj.area, room: obj.room, spawn: obj.spawn || "default" };
        // نتحقق من إمكانية استخدام مقعد الحفظ لاحقًا
        await this.enterRoom(norm.area, norm.room, norm.spawn, { stats: norm, invuln: 0.9 });
        // التحقق من أن مقعد الحفظ موجود في حزمته
        if (bench.area !== norm.area || bench.room !== norm.room) {
          const bpack = HK.PackManager.data.get(bench.area);
          if (!bpack || !bpack.rooms || !bpack.rooms[bench.room]) {
            this.benchCheckpoint = { area: norm.area, room: norm.room, spawn: norm.spawn };
          }
        }
        HK.UI.hideLoading();
        this._finishEnter();
        this.busy = false;
        this.persistSave();
        HK.UI.toast("تم استيراد الحفظ بنجاح", 2200);
        ok = true;
      } catch (err) {
        console.error(err);
        HK.UI.hideLoading();
        this.busy = false;
        HK.UI.toast("تعذّر استيراد الحفظ: " + (err && err.message ? err.message : "ملف غير صالح"), 2800);
        HK.Audio.sfx("error");
        if (prev) {
          // محاولة استعادة الحالة السابقة
          try {
            this.benchCheckpoint = prevBench;
            this.playTime = prevPlay;
            this.player = null;
            await this.enterRoom(prev.area, prev.room, prev.spawn, { stats: prev, invuln: 0.9, banner: false });
            this._finishEnter();
            if (wasPaused) this.togglePause(true);
          } catch (e2) { console.error(e2); }
        } else {
          this.state = "title"; HK.UI.showTitle();
        }
      }
      return ok;
    },

    quitToTitle() {
      if (this.state !== "paused") return;
      this.persistSave();
      HK.UI.showPause(false); HK.UI.closeSettings();
      HK.Audio.duck(1);
      const prev = this.areaPack ? this.areaPack.__id : null;
      this.state = "title";
      HK.Input.enabled = false; HK.Input.reset();
      this.room = null; this.area = null; this.areaPack = null; this.areaId = null; this.roomId = null;
      this.player = null; this.enemies = []; this.pickups = []; this.projectiles = [];
      this.dialogOpen = false; this.transitioning = false; this.fadeAlpha = 0; this._fadeStep = 0; this._fadeMid = null;
      this._respawnPending = false; this.busy = false; this.hitstop = 0; this.flash = 0;
      HK.Gfx.reset(); HK.Gfx.weather = [];
      if (prev) HK.PackManager.release(prev);
      HK.Audio.setMusic("menu");
      HK.UI.showTitle();
    },
  });
})();
