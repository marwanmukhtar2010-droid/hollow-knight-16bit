/* ===== 75-map: خريطة العالم وضباب الاستكشاف ===== */
(function () {
  "use strict";
  const HK = window.HK;

  HK.MapScreen = {
    open() {
      const g = HK.Game;
      if (!g || !g.areaId) return;
      g.mapOpen = true;
      this.render();
      const el = HK.$("screen-map");
      if (el) el.classList.remove("hidden");
      HK.UI.setPrompt(null);
      HK.Audio.sfx("uiClick");
    },
    close() {
      const g = HK.Game;
      if (g) g.mapOpen = false;
      const el = HK.$("screen-map");
      if (el) el.classList.add("hidden");
      HK.Audio.sfx("uiMove");
      if (g) g.refreshPrompt();
    },
    toggle() {
      const g = HK.Game;
      if (g && g.mapOpen) this.close(); else this.open();
    },
    render() {
      const g = HK.Game;
      const content = HK.$("map-content");
      const title = HK.$("map-title");
      if (!content || !g) return;
      const pm = HK.PackManager;
      const curArea = g.areaId;
      const hasMapCur = !!(g.flags && g.flags["map_" + curArea]);
      const compass = g.player && g.player.mods && g.player.mods.compass;
      if (title) title.textContent = (g.area ? g.area.name : curArea) + (hasMapCur ? " — خريطة المنطقة" : " — منطقة غير مُخرَطة");
      content.innerHTML = "";

      const areaIds = [];
      for (const id of pm.data.keys()) if (id.startsWith("area.")) areaIds.push(id);
      areaIds.sort();
      let anySection = false;
      for (const aid of areaIds) {
        const pack = pm.data.get(aid);
        if (!pack || !pack.rooms) continue;
        const rooms = Object.entries(pack.rooms);
        const hasMap = !!(g.flags && g.flags["map_" + aid]) || aid === curArea && hasMapCur;
        const visible = rooms.filter(([rid]) => {
          const visited = !!(g.flags && g.flags["visited_" + aid + "/" + rid]);
          return hasMap || visited || (aid === curArea && rid === g.roomId);
        });
        if (!visible.length) continue;
        anySection = true;
        const sec = document.createElement("div");
        sec.className = "map-section";
        const h = document.createElement("h3");
        h.textContent = (pack.area && pack.area.name ? pack.area.name : aid) + (hasMap ? "" : " (ضباب)");
        sec.appendChild(h);

        let maxX = 0, maxY = 0;
        for (const [rid, def] of visible) {
          const mp = def.mapPos || { x: 0, y: 0 };
          maxX = Math.max(maxX, mp.x); maxY = Math.max(maxY, mp.y);
        }
        const grid = document.createElement("div");
        grid.className = "map-grid";
        grid.style.gridTemplateColumns = "repeat(" + (maxX + 1) + ", 1fr)";
        const cellMap = {};
        for (const [rid, def] of visible) {
          const mp = def.mapPos || { x: 0, y: 0 };
          cellMap[mp.y * 100 + mp.x] = { rid, def };
        }
        for (let y = 0; y <= maxY; y++) {
          for (let x = 0; x <= maxX; x++) {
            const cell = document.createElement("div");
            cell.className = "map-cell";
            const ent = cellMap[y * 100 + x];
            if (ent) {
              const visited = !!(g.flags && g.flags["visited_" + aid + "/" + ent.rid]);
              const isCur = aid === curArea && ent.rid === g.roomId;
              cell.classList.add(visited || hasMap ? "seen" : "fog");
              if (isCur) cell.classList.add("current");
              let label = ent.def.name || ent.rid;
              if (ent.def.bench) label += " ⌂";
              if (ent.def.boss && g.flags && g.flags["boss_" + ent.def.boss]) label += " ✦";
              if (isCur && (compass || hasMap)) label += " ← أنت هنا";
              cell.textContent = label;
              cell.title = label;
              if (isCur) cell.dataset.current = "1";
            } else {
              cell.classList.add("empty");
            }
            grid.appendChild(cell);
          }
        }
        sec.appendChild(grid);
        content.appendChild(sec);
      }
      if (!anySection) {
        content.textContent = "لا توجد مناطق مُكتشفة بعد. استكشف العالم أولًا.";
      }
      const hint = HK.$("map-hint");
      if (hint) {
        hint.textContent = hasMapCur
          ? "⌂ مقعد • ✦ هُزم زعيمه • اضغط M أو Esc للإغلاق"
          : "اشترِ خريطة المنطقة من إيزيلدا في ديرتموث لكشفها كاملة. M للإغلاق.";
      }
    },
  };
})();
