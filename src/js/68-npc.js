/* ===== 68-npc: الشخصيات والمتاجر ووالد اليرقات ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  HK.NPC = {
    interact(npc) {
      const g = HK.Game;
      if (!npc || !g) return;
      if (npc.kind === "shop") this.openShop(npc);
      else if (npc.kind === "grubfather") this.grubfather(npc);
      else {
        this._cur = npc;
        if (npc.lines && npc.lines.length) g.openDialogLines(npc.name + ": " + npc.lines[0], npc.lines.slice(1));
        else g.openDialog(npc.name);
      }
    },

    grubCount() {
      const g = HK.Game;
      if (!g || !g.flags) return 0;
      return Object.keys(g.flags).filter((k) => k.startsWith("grub_") && g.flags[k]).length;
    },

    grubfather(npc) {
      const g = HK.Game;
      const count = this.grubCount();
      const lines = (npc.lines || []).slice();
      let reward = null;
      if (count >= 8 && !g.flags["grub_reward_8"]) {
        g.flags["grub_reward_8"] = true;
        HK.Charms.give(g, "sprintmaster");
        reward = "كل يرقاتي الثماني عادت! خذ تميمة «سيد العدو».";
      } else if (count >= 5 && !g.flags["grub_reward_5"]) {
        g.flags["grub_reward_5"] = true;
        HK.Charms.give(g, "grubsong");
        reward = "خمس يرقات! اسمع أغنيتها... خذ تميمة «أغنية اليرقات».";
      } else if (count >= 3 && !g.flags["grub_reward_3"]) {
        g.flags["grub_reward_3"] = true;
        if (g.player) g.player.geo += 100;
        reward = "ثلاث يرقات على الأقل! خذ هذا الجيو... 100 قطعة.";
      }
      lines.push("لديك الآن " + count + " يرقات مُنقذة.");
      if (reward) lines.push(reward);
      else if (count < 3) lines.push("ابحث عن اليرقات المحبوسة في الأنفاق واضغط E بجانبها.");
      else if (count < 5) lines.push("تحتاج 5 يرقات لمكافأة خاصة...");
      else if (count < 8) lines.push("تحتاج كل اليرقات الثماني لمكافأتي الأخيرة...");
      else lines.push("أنت بطل اليرقات!");
      g.openDialogLines(npc.name + ": " + lines[0], lines.slice(1));
      if (reward) HK.Audio.sfx("charmGet");
    },

    itemOwned(item) {
      const g = HK.Game;
      if (!g || !item) return false;
      const soldFlag = "shop_" + item.id;
      if (g.flags && g.flags[soldFlag]) return true;
      const a = item.action || {};
      if (a.type === "charm") return (g.charmOwned || []).includes(a.charm);
      if (a.type === "map") return !!(g.flags && g.flags["map_" + a.area]);
      if (a.type === "nail") return ((g.nailLevel || 1) >= 2);
      if (a.type === "notch") return !!(g.flags && g.flags[soldFlag]);
      return false;
    },

    applyAction(item, npc) {
      const g = HK.Game, p = g.player;
      const a = item.action || {};
      let msg = null;
      if (a.type === "charm") {
        if (HK.Charms.give(g, a.charm)) { msg = "حصلت على تميمة «" + (HK.Charms.def(a.charm) || {}).name + "»! جهّزها من قائمة الإيقاف ← التمائم."; HK.Audio.sfx("charmGet"); }
      } else if (a.type === "map") {
        g.flags["map_" + a.area] = true; msg = "حصلت على خريطة جديدة! اضغط M لعرض الخريطة."; HK.Audio.sfx("charmGet");
      } else if (a.type === "nail") {
        g.nailLevel = Math.min(4, (g.nailLevel || 1) + 1);
        HK.Charms.recompute(p);
        msg = "تُرقّي المسمار إلى المستوى " + g.nailLevel + "! ضرر الضربة " + p.mods.nailDamage + "."; HK.Audio.sfx("charmGet");
      } else if (a.type === "notch") {
        g.notches = (g.notches || 3) + 2;
        msg = "فتحات تمائم +2! لديك الآن " + g.notches + " فتحات."; HK.Audio.sfx("charmGet");
      } else if (a.type === "mask") {
        if (p) { p.maxMasks = Math.min(9, p.maxMasks + 1); p.masks = p.maxMasks; }
        msg = "قناع إضافي! أقنعتك الآن " + p.maxMasks + "."; HK.Audio.sfx("heal");
      } else if (a.type === "vessel") {
        g.vesselFragments = (g.vesselFragments || 0) + 1;
        if (p) p.maxSoul = 99 + g.vesselFragments * 33;
        msg = "وعاء روح! روحك القصوى الآن " + (p ? p.maxSoul : 0) + "."; HK.Audio.sfx("heal");
      }
      if (g.flags) g.flags["shop_" + item.id] = true;
      return msg;
    },

    openShop(npc) {
      const g = HK.Game;
      this._shopNpc = npc;
      const nameEl = HK.$("shop-name"), itemsEl = HK.$("shop-items"), geoEl = HK.$("shop-geo");
      if (!nameEl || !itemsEl) return;
      g.shopOpen = true;
      HK.UI.setPrompt(null);
      nameEl.textContent = npc.name;
      if (npc.kind === "station") {
        const q = HK.$("shop-line");
        if (q) q.textContent = "جرس الغزال يرن... اختر محطة للسفر إليها. المحطات المكتشفة فقط.";
      } else if (npc.lines && npc.lines[0]) {
        const q = HK.$("shop-line"); if (q) q.textContent = npc.lines[0];
      }
      this.renderShopItems();
      HK.$("screen-shop").classList.remove("hidden");
      HK.Audio.sfx("uiClick");
    },

    renderShopItems() {
      const g = HK.Game, p = g.player, npc = this._shopNpc;
      const itemsEl = HK.$("shop-items"), geoEl = HK.$("shop-geo");
      if (!itemsEl || !npc) return;
      if (geoEl) geoEl.textContent = "جيوك: " + (p ? p.geo : 0);
      itemsEl.innerHTML = "";
      // أزرار سفر الغزال (تظهر في أي متجر/محطة)
      const travelWrap = document.createElement("div");
      travelWrap.className = "shop-travel";
      const names = { dirt: "ديرتموث", cross: "مفترق الطرق", fungal: "قفار الفطريات", city: "مدينة الدموع" };
      const known = ["dirt", "cross", "fungal", "city"].filter((s) => (g.stationsDiscovered || []).includes(s));
      if (known.length) {
        const lbl = document.createElement("div");
        lbl.className = "shop-desc";
        lbl.textContent = "سفر الغزال إلى:";
        travelWrap.appendChild(lbl);
        for (const sid of known) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "btn small";
          b.textContent = names[sid];
          b.addEventListener("click", () => this.travelStag(sid));
          travelWrap.appendChild(b);
        }
        itemsEl.appendChild(travelWrap);
      }
      for (const item of npc.items || []) {
        const owned = this.itemOwned(item);
        const afford = p && p.geo >= item.price;
        const row = document.createElement("div");
        row.className = "shop-item";
        const info = document.createElement("div");
        info.className = "shop-info";
        const t = document.createElement("div"); t.className = "shop-label"; t.textContent = item.label;
        const d = document.createElement("div"); d.className = "shop-desc"; d.textContent = item.desc || "";
        info.appendChild(t); info.appendChild(d);
        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "btn small";
        btn.textContent = owned ? "تم الشراء" : (item.price + " جيو");
        btn.disabled = owned || !afford;
        btn.addEventListener("click", () => this.buy(item));
        row.appendChild(info); row.appendChild(btn);
        itemsEl.appendChild(row);
      }
      const closeHint = HK.$("shop-hint");
      if (closeHint) closeHint.textContent = "اضغط Esc أو زر الإغلاق للخروج من المتجر.";
    },

    buy(item) {
      const g = HK.Game, p = g.player;
      if (!p || this.itemOwned(item)) return;
      if (p.geo < item.price) { HK.UI.toast("لا يكفي الجيو!", 1800); HK.Audio.sfx("error"); return; }
      p.geo -= item.price;
      const msg = this.applyAction(item, this._shopNpc);
      HK.Audio.sfx("buy");
      if (msg) HK.UI.toast(msg, 2800);
      this.renderShopItems();
      if (HK.UI.updateHud) HK.UI.updateHud(p);
      g.persistSave();
    },

    // ---------- محطات الغزلان ----------
    travelStag(toId) {
      const g = HK.Game;
      const STATION_ROOMS = {
        dirt: { area: "area.dirtmouth", room: "town", spawn: "station" },
        cross: { area: "area.crossroads", room: "hub", spawn: "station" },
        fungal: { area: "area.fungal", room: "village", spawn: "station" },
        city: { area: "area.city", room: "entrance", spawn: "station" },
      };
      const known = STATION_ROOMS[toId];
      if (!known) return;
      const owned = (g.stationsDiscovered || []).includes(toId);
      if (!owned) { HK.UI.toast("لم تكتشف هذه المحطة بعد — زرها سيرًا على الأقدام أولًا!", 2200); HK.Audio.sfx("error"); return; }
      if (g.bossActive && g.bossActive.alive && g.bossActive.locking) { HK.UI.toast("لا سفر أثناء قتال الزعيم!", 1800); return; }
      g.shopOpen = false;
      this.closeShop();
      g.startTransition(async () => {
        await g.enterRoom(known.area, known.room, known.spawn, { invuln: 0.7 });
        g.persistSave();
        HK.UI.toast("وصلت عبر الغزال إلى المحطة", 1800);
      });
    },

    closeShop() {
      const g = HK.Game;
      if (g) g.shopOpen = false;
      const el = HK.$("screen-shop");
      if (el) el.classList.add("hidden");
      this._shopNpc = null;
      HK.Audio.sfx("uiMove");
      if (g) g.refreshPrompt();
    },
  };
})();
