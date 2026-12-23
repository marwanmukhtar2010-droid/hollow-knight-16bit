/* ===== 65-charms: نظام التمائم (المرحلة 2: 10 تمائم) ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  const NAIL_DMG = [5, 8, 11, 15];

  HK.Charms = {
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
    onBench(player) { /* لا تأثيرات مقعد في تمائم المرحلة 2 */ },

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
