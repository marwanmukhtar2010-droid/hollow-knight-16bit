/* ===== 65-charms: نظام التمائم (المرحلة 2: 10 تمائم) ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  const NAIL_DMG = [5, 8, 11, 15];

  HK.Charms = {
    _wombT: 0,
    defs() {
      const core = HK.PackManager && HK.PackManager.data.get("core");
      return (core && core.charms) || {};
    },
    def(id) { return this.defs()[id] || null; },
    defaultMods() {
      return {
        nailDamage: 5, spellDamage: 15, spellCost: 33, focusTime: 1.0,
        soulGain: 11, runMult: 1, dashCdMult: 1, attackCdMult: 1, rangeMult: 1,
        invulnTime: 1.35, knockbackMult: 1, magnetRadius: 64, geoMult: 1,
        compass: false, fury: false, thorns: false, grubsong: false,
        baldur: false, lifebloodHeart: false, dashmaster: false,
        spellTwister: false, shaman: false, glowingWomb: false, glory: false,
        downDash: false,
      };
    },
    slotsUsed(game) {
      const g = game || HK.Game;
      if (!g || !g.charmEquipped) return 0;
      return g.charmEquipped.reduce((s, id) => s + ((this.def(id) || {}).slots || 0), 0);
    },
    recompute(player) {
      const p = player || (HK.Game && HK.Game.player);
      if (!p) return;
      const g = HK.Game;
      const m = this.defaultMods();
      p.nailLevel = U.clamp(parseInt(g && g.nailLevel, 10) || 1, 1, 4);
      m.nailDamage = NAIL_DMG[p.nailLevel - 1];
      const eq = (g && g.charmEquipped) || [];
      for (const id of eq) {
        if (id === "soul_catcher") m.soulGain += 3;
        else if (id === "longnail") m.rangeMult = 1.25;
        else if (id === "sprintmaster") m.runMult = 1.2;
        else if (id === "steady_body") m.knockbackMult = 0.3;
        else if (id === "stalwart_shell") m.invulnTime = 2.2;
        else if (id === "gathering_swarm") m.magnetRadius = 9999;
        else if (id === "wayward_compass") m.compass = true;
        else if (id === "fury_of_fallen") m.fury = true;
        else if (id === "grubsong") m.grubsong = true;
        else if (id === "thorns_of_agony") m.thorns = true;
        else if (id === "quick_focus") m.focusTime = 0.72;
        else if (id === "baldur_shell") m.baldur = true;
        else if (id === "lifeblood_heart") m.lifebloodHeart = true;
        else if (id === "dashmaster") { m.dashCdMult = 0.65; m.downDash = true; m.dashmaster = true; }
        else if (id === "heavy_blow") m.knockbackMult = 2.2;
        else if (id === "quick_slash") m.attackCdMult = 0.8;
        else if (id === "mark_of_pride") m.rangeMult = Math.max(m.rangeMult, 1.25);
        else if (id === "spell_twister") { m.spellCost = 24; m.spellTwister = true; }
        else if (id === "shaman_stone") { m.spellDamage = Math.round(m.spellDamage * 1.25); m.shaman = true; }
        else if (id === "soul_eater") m.soulGain += 6;
        else if (id === "glowing_womb") m.glowingWomb = true;
        else if (id === "nailmasters_glory") m.glory = true;
      }
      p.mods = m;
      return m;
    },
    give(game, id) {
      const g = game || HK.Game;
      if (!g || !this.def(id)) return false;
      g.charmOwned = g.charmOwned || [];
      if (g.charmOwned.includes(id)) return false;
      g.charmOwned.push(id);
      this.recompute(g.player);
      return true;
    },
    toggleEquip(id) {
      const g = HK.Game;
      if (!g || !g.player) return;
      g.charmOwned = g.charmOwned || []; g.charmEquipped = g.charmEquipped || [];
      if (!g.charmOwned.includes(id)) { HK.UI.toast("لم تمتلك هذه التميمة بعد", 1600); return; }
      const i = g.charmEquipped.indexOf(id);
      if (i >= 0) {
        g.charmEquipped.splice(i, 1);
      } else {
        const need = (this.def(id) || {}).slots || 0;
        if (this.slotsUsed(g) + need > (g.notches || 3)) {
          HK.UI.toast("لا توجد فتحات كافية — انزع تميمة أخرى أولًا", 2000);
          HK.Audio.sfx("error");
          return;
        }
        g.charmEquipped.push(id);
      }
      this.recompute(g.player);
      HK.Audio.sfx("uiClick");
      this.renderPanel();
    },
    onHurt(player) {
      const m = player.mods || {};
      if (m.grubsong) player.gainSoul(15);
      if (m.thorns && HK.Game) {
        const g = HK.Game;
        HK.Gfx.burst(player.cx, player.cy, 14, { colors: ["#f3a7c8", "#ffffff", "#e58bb4"], speedMin: 60, speedMax: 170, life: 0.3, size: 2, add: true });
        for (const e of g.enemies) {
          if (!e.alive) continue;
          const dx = (e.x + e.w / 2) - player.cx, dy = (e.y + e.h / 2) - player.cy;
          if (Math.hypot(dx, dy) < 58) e.takeDamage(8, dx >= 0 ? 1 : -1, player);
        }
      }
    },
    onBench(player) {
      if (!player) return;
      if (player.mods && player.mods.lifebloodHeart) {
        player.lifeblood = Math.min(2, player.lifebloodMax || 0);
      }
    },
    update(dt) {
      const g = HK.Game;
      if (!g || !g.player || g.player.dead) return;
      const p = g.player;
      if (p.mods && p.mods.glowingWomb) {
        this._wombT -= dt;
        if (this._wombT <= 0 && p.soul >= 9) {
          p.soul -= 9; this._wombT = 4.5;
          const core = HK.PackManager.data.get("core");
          const defF = core && core.enemies && core.enemies.floater;
          if (defF) {
            const e = new HK.Enemy(g, "floater", Object.assign({}, defF, { hp: 12, damage: 1, geo: 0 }), p.cx - 9, p.y - 20);
            e._companion = true; e._compT = 8;
            g.enemies.push(e);
            HK.Gfx.burst(p.cx, p.cy, 10, { colors: ["#f3a7c8", "#ffffff"], speedMin: 20, speedMax: 80, life: 0.35, size: 2, add: true });
          }
        }
      } else this._wombT = 0;
      // رفقاء الرحم يطاردون الأعداء ثم يختفون
      for (let i = g.enemies.length - 1; i >= 0; i--) {
        const e = g.enemies[i];
        if (!e._companion || !e.alive) continue;
        e._compT -= dt;
        if (e._compT <= 0) { e.alive = false; continue; }
        let best = null, bestD = 1e9;
        for (const o of g.enemies) {
          if (o === e || o._companion || !o.alive) continue;
          const dd = Math.hypot((o.x + o.w / 2) - (e.x + e.w / 2), (o.y + o.h / 2) - (e.y + e.h / 2));
          if (dd < bestD) { bestD = dd; best = o; }
        }
        if (best && bestD < 200) {
          const tx = best.x + best.w / 2, ty = best.y + best.h / 2;
          const dx = tx - (e.x + e.w / 2), dy = ty - (e.y + e.h / 2);
          const len = Math.hypot(dx, dy) || 1;
          e.x += (dx / len) * 120 * dt; e.y += (dy / len) * 120 * dt;
          e.dir = dx >= 0 ? 1 : -1;
          if (bestD < 20 && e._hitCd <= 0) { best.takeDamage(6, dx >= 0 ? 1 : -1, p); e._hitCd = 1; e.alive = false; }
        } else {
          e.x += U.clamp(p.cx - (e.x + e.w / 2), -70 * dt, 70 * dt);
          e.y += U.clamp((p.cy - 30) - (e.y + e.h / 2), -70 * dt, 70 * dt);
        }
        if (e._hitCd > 0) e._hitCd -= dt;
      }
    },

    /* ---------- واجهة التمائم ---------- */
    renderPanel() {
      const grid = HK.$("charms-grid");
      if (!grid) return;
      const g = HK.Game;
      const owned = (g && g.charmOwned) || [];
      const eq = (g && g.charmEquipped) || [];
      const slotsEl = HK.$("charms-slots");
      if (slotsEl) slotsEl.textContent = "الفتحات المستخدمة: " + this.slotsUsed(g) + " / " + ((g && g.notches) || 3);
      const defs = this.defs();
      grid.innerHTML = "";
      const ids = Object.keys(defs);
      for (const id of ids) {
        const d = defs[id];
        const has = owned.includes(id);
        const on = eq.includes(id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "charm-btn" + (on ? " on" : "") + (has ? "" : " locked");
        btn.dataset.charm = id;
        const ico = document.createElement("span");
        ico.className = "charm-ico";
        ico.style.backgroundPositionX = "-" + ((d.icon || 0) * 1.6) + "em";
        const nm = document.createElement("span");
        nm.className = "charm-name";
        nm.textContent = has ? d.name : "؟؟؟";
        const sl = document.createElement("span");
        sl.className = "charm-slots";
        sl.textContent = "●".repeat(d.slots || 1);
        btn.appendChild(ico); btn.appendChild(nm); btn.appendChild(sl);
        btn.addEventListener("click", () => {
          const info = HK.$("charm-info");
          if (info) info.textContent = has ? d.desc : "تميمة لم تُكتشف بعد — واصل الاستكشاف.";
          if (has) this.toggleEquip(id);
          else HK.Audio.sfx("error");
        });
        grid.appendChild(btn);
      }
      const info = HK.$("charm-info");
      if (info && !info.textContent) info.textContent = "اختر تميمة لعرض وصفها. التمائم المجهزة تمنح تأثيرات فورية.";
    },
  };
})();
