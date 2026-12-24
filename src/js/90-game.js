/* ===== 90-game: الحالة، الحلقة الرئيسية، الانتقالات، الحفظ ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U, T = HK.T;

  const STEP = 1 / 60;
  const EMPTY = new Set();

  const G = (HK.Game = {
    state: "boot",
    room: null, roomId: null, area: null, areaPack: null, areaId: null,
    player: null, enemies: [], pickups: [], projectiles: [], eprojectiles: [],
    // تقدّم اللاعب (يُحفَظ)
    flags: {}, charmOwned: [], charmEquipped: [], nailLevel: 1, notches: 3,
    stationsDiscovered: [],
    vesselFragments: 0, essence: 0, paleOre: 0,
    stats: { deaths: 0, kills: 0, endings: [] },
    bossActive: null, shopOpen: false, mapOpen: false,
    time: 0, playTime: 0, hitstop: 0, flash: 0,
    dialogOpen: false, _dialogQueue: [],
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
      if (this.shopOpen) { HK.NPC.closeShop(); return; }
      if (this.mapOpen) { HK.MapScreen.close(); return; }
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
      if (this.shopOpen) { HK.NPC.closeShop(); return; }
      if (this.mapOpen) { HK.MapScreen.close(); return; }
      if (HK.UI.el["screen-charms"] && !HK.UI.el["screen-charms"].classList.contains("hidden")) { HK.UI.closeCharms(); return; }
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
      if (HK.Input.pressed.has("map")) { HK.MapScreen.toggle(); return; }
      if (this.shopOpen || this.mapOpen) return;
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
      for (const pj of this.eprojectiles) pj.update(dt);
      if (this.pickups.some((pk) => pk.collected)) this.pickups = this.pickups.filter((pk) => !pk.collected);
      if (this.projectiles.some((pj) => pj.dead)) this.projectiles = this.projectiles.filter((pj) => !pj.dead);
      if (this.eprojectiles.some((pj) => pj.dead)) this.eprojectiles = this.eprojectiles.filter((pj) => !pj.dead);
      if (this.bossActive && this.bossActive.alive) {
        HK.UI.showBossBar(this.bossActive.def.name, this.bossActive.hp / this.bossActive.maxHp);
      }
      if (!this.dialogOpen) this._updateInteract();
      if (HK.Charms && HK.Charms.update) HK.Charms.update(dt);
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
      for (const st of room.def.stations || []) check("station", st.col, st.row, st, "رنين جرس الغزال (سفر)", 32);
      for (const g of room.def.gates || []) check("gate", g.col, g.row, g, "المرور: " + g.label, 30);
      for (const n of room.def.npcs || []) check("npc", n.col, n.row, n, "التحدث مع " + n.name, 32);
      for (const pk of room.def.pickups || []) {
        if (this.flags && this.flags["pickup_" + pk.id]) continue;
        const lbl = pk.type === "grub" ? "تحرير اليرقة" : pk.type === "charm" ? "فتح الصندوق" : pk.type === "ability" ? "أخذ القدرة" : pk.type === "spell" ? "تعلم التعويذة" : pk.type === "spellUpgrade" ? "ترقية التعويذة" : "أخذ الغنيمة";
        check("pickup", pk.col, pk.row, pk, lbl, 30);
      }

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
      } else if (it.type === "npc") {
        HK.NPC.interact(it.payload);
      } else if (it.type === "station") {
        HK.NPC.openShop({ id: "station_" + it.payload.id, name: "محطة الغزلان", kind: "station", items: [], lines: [] });
      } else if (it.type === "pickup") {
        this.collectPickup(it.payload);
      }
    },

    collectPickup(pk) {
      const p = this.player;
      if (!p || p.dead || !pk) return;
      this.flags = this.flags || {};
      if (this.flags["pickup_" + pk.id]) return;
      this.flags["pickup_" + pk.id] = true;
      let msg = "";
      if (pk.type === "grub") {
        this.flags["grub_" + pk.id] = true;
        msg = "حرّرت يرقة! أعدها إلى والد اليرقات في كهف اليرقات غرب مفترق الطرق.";
        HK.Audio.sfx("grub");
        HK.Gfx.burst(p.cx, p.cy - 10, 16, { colors: ["#ffe2a8", "#fffdf2", "#a9a37f"], speedMin: 30, speedMax: 110, life: 0.5, size: 2, add: true, gravity: -40 });
      } else if (pk.type === "charm") {
        const d = HK.Charms.def(pk.charm);
        HK.Charms.give(this, pk.charm);
        msg = "حصلت على تميمة «" + (d ? d.name : pk.charm) + "»! " + (d ? d.desc : "") + " جهّزها من قائمة الإيقاف ← التمائم.";
        HK.Audio.sfx("charmGet");
      } else if (pk.type === "mask_shard") {
        p.maxMasks = Math.min(9, p.maxMasks + 1); p.masks = p.maxMasks;
        msg = "شظية قناع! أقنعتك القصوى الآن " + p.maxMasks + ".";
        HK.Audio.sfx("heal");
      } else if (pk.type === "vessel") {
        this.vesselFragments = (this.vesselFragments || 0) + 1;
        p.maxSoul = 99 + this.vesselFragments * 33;
        msg = "قطعة وعاء روح! روحك القصوى الآن " + p.maxSoul + ".";
        HK.Audio.sfx("heal");
      } else if (pk.type === "geo_cache") {
        const amt = pk.amount || 50;
        p.geo += amt;
        msg = "وجدت " + amt + " جيو!";
        HK.Audio.sfx("buy");
      } else if (pk.type === "ability") {
        if (pk.ability === "wallJump" && !p.unlocked.wallJump) {
          p.unlocked.wallJump = true;
          msg = "حصلت على «مخالب السرعوف»! اقفز نحو الجدار لتتسلقه، وحافظ على الاتجاه للانزلاق البطيء، واضغط قفزًا للانطلاق بعيدًا عن الجدار.";
          HK.Audio.sfx("charmGet");
        } else if (pk.ability === "superDash" && !p.unlocked.superDash) {
          p.unlocked.superDash = true;
          msg = "حصلت على «قلب الكريستال»! أمسك زر التعويذة (L) ثم اضغط الاندفاع (K) للاندفاع الفائق — يكسر الجدران المشقوقة.";
          HK.Audio.sfx("charmGet");
        } else {
          msg = "قدرة معروفة لديك أصلًا.";
        }
      } else if (pk.type === "spell") {
        p.spellsState = p.spellsState || { spirit: 1, dive: 0, wraiths: 0 };
        const names = { dive: "«هبوط الانهيار»: تعويذة + أسفل في الهواء — غوص ارتطامي يكسر الأرضية!", wraiths: "«أشباح العواء»: تعويذة + أعلى في الهواء — صرخة روحية تفجر الأعداء حولك!" };
        if (pk.spell && p.spellsState[pk.spell] === 0) {
          p.spellsState[pk.spell] = 1;
          msg = "تعلّمت تعويذة جديدة! " + (names[pk.spell] || "");
          HK.Audio.sfx("charmGet");
        } else msg = "تعويذة معروفة لديك.";
      } else if (pk.type === "spellUpgrade") {
        p.spellsState = p.spellsState || { spirit: 1, dive: 0, wraiths: 0 };
        const names = { spirit: "«روح الظل» ترقّي روحك الأولى: أسرع وأقوى!", dive: "«هبوط الظلام» يرقّي غوصك: أسرع وأقوى!", wraiths: "«صرخة الهاوية» ترقّي صرختك: أوسع وأقوى!" };
        if (pk.spell && p.spellsState[pk.spell] < 2) {
          p.spellsState[pk.spell] = 2;
          msg = "ترقية تعويذة! " + (names[pk.spell] || "");
          HK.Audio.sfx("charmGet");
        } else msg = "هذه التعويذة في أقصى قوتها.";
      } else {
        msg = "وجدت غنيمة!";
      }
      HK.Gfx.burst(p.cx, p.cy - 14, 18, { colors: ["#ffd58a", "#ffffff", "#9fe6f2"], speedMin: 30, speedMax: 130, life: 0.5, size: 2, add: true });
      this.openDialog(msg);
      this.persistSave();
      HK.UI.setPrompt(null);
      this._interact = null;
    },

    openDialog(text) {
      this.dialogOpen = true;
      HK.UI.openDialog(text);
      HK.Audio.sfx("uiClick");
    },

    openDialogLines(first, rest) {
      this._dialogQueue = Array.isArray(rest) ? rest.slice() : [];
      this.openDialog(first);
    },

    closeDialog() {
      if (!this.dialogOpen) return;
      if (this._dialogQueue && this._dialogQueue.length) {
        const next = this._dialogQueue.shift();
        HK.UI.openDialog(next);
        HK.Audio.sfx("uiMove");
        return;
      }
      this.dialogOpen = false;
      HK.UI.closeDialog();
      HK.Audio.sfx("uiMove");
      this.refreshPrompt();
    },

    sitBench() {
      const p = this.player;
      if (!p) return;
      p.masks = p.maxMasks;
      if (HK.Charms && HK.Charms.onBench) HK.Charms.onBench(p);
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
      if (gate.requires && this.player) {
        const req = gate.requires;
        const ok = this.player.unlocked && this.player.unlocked[req];
        if (!ok) {
          const names = { wallJump: "مخالب السرعوف (قفار الفطريات)", superDash: "قلب الكريستال (قمة الكريستال)" };
          HK.UI.toast("تحتاج: " + (names[req] || req) + " لعبور هذه البوابة", 2400);
          HK.Audio.sfx("error");
          return;
        }
      }
      if (this.bossActive && this.bossActive.alive && this.room && this.room.def.bossLock !== false) {
        HK.UI.toast("البوابة مغلقة... اهزم الحارس أولًا!", 2000);
        HK.Audio.sfx("error");
        return;
      }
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
      this.pickups = []; this.projectiles = []; this.eprojectiles = [];
      this.bossActive = null;
      HK.UI.hideBossBar();
      this.flags = this.flags || {};
      this.flags["visited_" + areaId + "/" + roomId] = true;
      // اكتشاف محطات الغزلان في الغرفة
      this.stationsDiscovered = this.stationsDiscovered || [];
      for (const st of room.def.stations || []) {
        if (!this.stationsDiscovered.includes(st.id)) this.stationsDiscovered.push(st.id);
      }

      // زعيم الغرفة (إن لم يُهزَم بعد)
      let bossToPresent = null;
      const spawnBossAt = (bossId, fracX) => {
        const bdef = pack.bosses[bossId];
        const gx = Math.floor(room.cols * fracX), gy = room.rows - 1;
        let groundRow = gy;
        for (let ry = 0; ry < room.rows; ry++) {
          const code = room.tiles[ry * room.cols + gx];
          if (code === 1 || code === 4) { groundRow = ry; break; }
        }
        const bx = gx * T, by = groundRow * T - bdef.h;
        const boss = new HK.Boss(this, bossId, bdef, bx, by);
        boss.locking = room.def.bossLock !== false;
        this.enemies.push(boss);
        return boss;
      };
      if (room.def.bossIds && room.def.bossIds.length) {
        const ids = room.def.bossIds.filter((bid) => pack.bosses && pack.bosses[bid] && !this.flags["boss_" + bid]);
        if (ids.length) {
          const spawned = ids.map((bid, i) => {
            const boss = spawnBossAt(bid, 0.35 + i * 0.22);
            boss._slot = i;
            boss.locking = room.def.bossLock !== false;
            boss._watcherEngaged = false;
            return boss;
          });
          if (room.def.bossLock !== false) {
            this.bossActive = spawned[0];
            this._bossGroup = spawned;
          }
          bossToPresent = spawned[0];
        }
      } else {
        const bossId = room.def.boss;
        if (bossId && pack.bosses && pack.bosses[bossId] && !this.flags["boss_" + bossId]) {
          const boss = spawnBossAt(bossId, room.def.bossHorde ? 0.5 : 0.62);
          if (bossId === "mantis_lords") {
            boss._slot = 0;
            // نسختان إضافيتان بسلوك مختلف (ثلاث سيدات)
            const b2 = spawnBossAt(bossId, 0.4); b2._slot = 1; b2.hp = b2.maxHp;
            const b3 = spawnBossAt(bossId, 0.8); b3._slot = 2; b3.hp = b3.maxHp;
            b2.locking = boss.locking; b3.locking = boss.locking;
            this._bossGroup = [boss, b2, b3];
          }
          if (boss.locking) this.bossActive = boss;
          bossToPresent = boss;
          if (bossId === "mantis_lords") bossToPresent._slot = 0;
        }
      }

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
        const migrated = HK.Save.migrate(st);
        this.applyProgress(migrated);
        p.maxMasks = U.clamp(parseInt(migrated.maxMasks, 10) || 5, 1, 9);
        p.masks = U.clamp(parseInt(migrated.masks, 10) || p.maxMasks, 1, p.maxMasks);
        p.maxSoul = 99 + (this.vesselFragments || 0) * 33;
        p.soul = U.clamp(Number(migrated.soul) || 0, 0, p.maxSoul);
        p.geo = Math.max(0, Math.floor(Number(migrated.geo) || 0));
      } else {
        // تطبيق تقدّم الجلسة الحالي (تمائم/مسمار) عند الانتقالات العادية
        p.maxSoul = 99 + (this.vesselFragments || 0) * 33;
        p.soul = Math.min(p.soul, p.maxSoul);
      }
      if (HK.Charms && HK.Charms.recompute) HK.Charms.recompute(p);
      if (opts.geo !== undefined) p.geo = opts.geo;

      // المؤثرات والكاميرا
      HK.Gfx.reset();
      HK.Gfx.setWeather(pack.area.weather);
      HK.Gfx.updateCamera(0, p.cx, p.cy, room, true);

      if (showedLoading) HK.UI.hideLoading();

      if (bossToPresent) {
        HK.Audio.setMusic("boss");
        HK.Audio.sfx("bossRoar");
        HK.UI.showBanner(bossToPresent.def.name, bossToPresent.locking ? "البوابات مغلقة حتى النهاية" : "", 2400);
        if (bossToPresent.locking) HK.UI.showBossBar(bossToPresent.def.name, 1);
      } else {
        HK.Audio.setMusic(pack.area.music);
      }

      if (opts.banner !== false && !bossToPresent) {
        const title = room.def.name || pack.area.name;
        const sub = title === pack.area.name
          ? (pack.area.subtitle || "")
          : pack.area.name + (pack.area.subtitle ? " — " + pack.area.subtitle : "");
        HK.UI.showBanner(title, sub, 2600);
      }

      if (prevPackId && prevPackId !== areaId) pm.release(prevPackId);
      return room;
    },

    // تطبيق بيانات الحفظ على حالة الجلسة (بعد الترحيل g2)
    applyProgress(save) {
      if (!save) return;
      const s = HK.Save.migrate(save);
      this.flags = s.flags || {};
      this.charmOwned = (s.charms && s.charms.owned) || [];
      this.charmEquipped = (s.charms && s.charms.equipped) || [];
      this.stationsDiscovered = Array.isArray(s.stations) ? s.stations.slice() : [];
      this.nailLevel = U.clamp(parseInt(s.nailLevel, 10) || 1, 1, 4);
      this.notches = Math.max(3, parseInt(s.notches, 10) || 3);
      this.vesselFragments = Math.max(0, parseInt(s.vesselFragments, 10) || 0);
      this.essence = Math.max(0, parseInt(s.essence, 10) || 0);
      this.paleOre = Math.max(0, parseInt(s.paleOre, 10) || 0);
      this.stats = (s.stats && typeof s.stats === "object") ? s.stats : { deaths: 0, kills: 0, endings: [] };
      if (this.player) {
        this.player.nailLevel = this.nailLevel;
        const un = s.unlocked || {};
        this.player.unlocked.wallJump = !!un.wallJump || !!this.flags["ability_wallJump"];
        this.player.unlocked.superDash = !!un.superDash || !!this.flags["ability_superDash"];
        this.player.unlocked.dash = un.dash !== false;
        this.player.unlocked.spell = un.spell !== false;
        if (s.spells && typeof s.spells === "object") this.player.spellsState = Object.assign({ spirit: 1, dive: 0, wraiths: 0 }, s.spells);
        if (HK.Charms && HK.Charms.recompute) HK.Charms.recompute(this.player);
      }
    },

    onBossDefeated(boss) {
      if (!boss) return;
      this.flags = this.flags || {};
      const isNew = !this.flags["boss_" + boss.type];
      this.flags["boss_" + boss.type] = true;
      // مكافآت خاصة بالزعماء
      if (boss.type === "mantis_lords" && !this.flags["ability_wallJump"]) {
        this.flags["ability_wallJump"] = true;
        if (this.player) this.player.unlocked.wallJump = true;
        HK.UI.toast("سقطت سيدات السرعوف! حصلت على «مخالب السرعوف» — قفز جداري!", 3600);
        HK.Audio.sfx("charmGet");
      }
      const wasLocking = this.bossActive === boss;
      // مجموعة زعماء (/watchers): يبقى القفل حتى سقوط الكل
      const groupAlive = this._bossGroup && this._bossGroup.some((b) => b !== boss && b.alive);
      if (wasLocking && !groupAlive) this.bossActive = null;
      else if (groupAlive) {
        const next = this._bossGroup.find((b) => b !== boss && b.alive);
        if (next) this.bossActive = next;
      }
      if (!groupAlive) {
        HK.UI.hideBossBar();
        if (this.area) HK.Audio.setMusic(this.area.music);
        if (this._bossGroup) this._bossGroup = null;
      }
      if (isNew) {
        HK.UI.toast("سقط «" + boss.def.name + "»! + " + (boss.def.geo || 0) + " جيو على الأرض", 3000);
        HK.UI.showBanner(boss.def.name, "هُزم الحارس", 2200);
      }
      this.persistSave();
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
        await this._loadPacks(["core", "area.dirtmouth"]);
        this.state = "loading";
        this.player = null;
        this.flags = {}; this.charmOwned = []; this.charmEquipped = [];
        this.nailLevel = 1; this.notches = 3; this.vesselFragments = 0;
        this.essence = 0; this.paleOre = 0;
        this.stats = { deaths: 0, kills: 0, endings: [] };
        this.bossActive = null; this.shopOpen = false; this.mapOpen = false;
        this.playTime = 0; this.time = 0; this.lastSavedAt = 0;
        this.benchCheckpoint = { area: "area.dirtmouth", room: "town", spawn: "default" };
        this.currentSpawn = "default";
        this.dialogOpen = false; this._dialogQueue = []; this.transitioning = false; this._fadeStep = 0; this.fadeAlpha = 0; this.fadeAlpha = 0;
        this._respawnPending = false;
        await this.enterRoom("area.dirtmouth", "town", "default", { banner: true });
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
      if (this.shopOpen || this.mapOpen) return;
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
      this.stats = this.stats || { deaths: 0, kills: 0, endings: [] };
      this.stats.deaths = (this.stats.deaths || 0) + 1;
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
      const bench = this.benchCheckpoint || { area: "area.dirtmouth", room: "town", spawn: "default" };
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
      const flags = this.flags || {};
      // عدّ الميرقات من الأعلام (مصدر الحقيقة)
      const grubs = Object.keys(flags).filter((k) => k.startsWith("grub_") && flags[k]).map((k) => k.slice(5));
      return {
        game: "hollow16", v: 3,
        savedAt: Date.now(),
        playTime: Math.round(this.playTime || 0),
        area: this.areaId, room: this.roomId, spawn: this.currentSpawn || "default",
        masks: p ? p.masks : 5,
        maxMasks: p ? p.maxMasks : 5,
        soul: p ? Math.floor(p.soul) : 0,
        maxSoul: p ? p.maxSoul : 99,
        geo: p ? p.geo : 0,
        nailLevel: this.nailLevel || 1,
        notches: this.notches || 3,
        unlocked: p ? p.unlocked : { dash: true, spell: true },
        spells: p && p.spellsState ? Object.assign({}, p.spellsState) : { spirit: 1, dive: 0, wraiths: 0 },
        stations: (this.stationsDiscovered || []).slice(),
        charms: {
          owned: (this.charmOwned || []).slice(),
          equipped: (this.charmEquipped || []).slice(),
          fragileBroken: [],
        },
        flags: Object.assign({}, flags),
        bosses: { defeated: Object.keys(flags).filter((k) => k.startsWith("boss_")).reduce((o, k) => { o[k.slice(5)] = true; return o; }, {}), hall: {} },
        colosseum: { warrior: false, conqueror: false, fool: false },
        dreamers: { monomon: false, lurien: false, herah: false },
        grubs,
        essence: this.essence || 0, paleOre: this.paleOre || 0,
        maskShards: Math.max(0, ((p ? p.maxMasks : 5) - 5)),
        vesselFragments: this.vesselFragments || 0,
        map: { discovered: Object.keys(flags).filter((k) => k.startsWith("visited_")).reduce((o, k) => { o[k.slice(8)] = true; return o; }, {}) },
        stats: {
          deaths: (this.stats && this.stats.deaths) || 0,
          kills: (this.stats && this.stats.kills) || 0,
          endings: (this.stats && this.stats.endings) || [],
        },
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

    async importSave(objIn) {
      if (this.busy) return;
      if (!HK.Save.validate(objIn)) {
        HK.UI.toast("ملف الحفظ غير صالح", 2400);
        HK.Audio.sfx("error");
        return;
      }
      const obj = HK.Save.migrate(objIn);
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
      this.player = null; this.enemies = []; this.pickups = []; this.projectiles = []; this.eprojectiles = [];
      this.bossActive = null; this.shopOpen = false; this.mapOpen = false;
      const shopEl = HK.$("screen-shop"); if (shopEl) shopEl.classList.add("hidden");
      const mapEl = HK.$("screen-map"); if (mapEl) mapEl.classList.add("hidden");
      HK.UI.hideBossBar();
      this.dialogOpen = false; this.transitioning = false; this.fadeAlpha = 0; this._fadeStep = 0; this._fadeMid = null;
      this._respawnPending = false; this.busy = false; this.hitstop = 0; this.flash = 0;
      HK.Gfx.reset(); HK.Gfx.weather = [];
      if (prev) HK.PackManager.release(prev);
      HK.Audio.setMusic("menu");
      HK.UI.showTitle();
    },
  });
})();
