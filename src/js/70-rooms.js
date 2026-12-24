/* ===== 70-rooms: تمثيل الغرفة ===== */
(function () {
  "use strict";
  const HK = window.HK, T = HK.T;

  HK.Room = class Room {
    constructor(pack, roomId) {
      const def = pack.rooms[roomId];
      if (!def) throw new Error("الغرفة غير موجودة: " + roomId);
      this.pack = pack;
      this.area = pack.area;
      this.def = def;
      this.id = roomId;
      this.cols = def.cols;
      this.rows = def.rows;
      this.pxW = this.cols * T;
      this.pxH = this.rows * T;
      this.tiles = new Uint8Array(this.cols * this.rows);
      for (let y = 0; y < this.rows; y++) {
        const row = def.map[y] || "";
        for (let x = 0; x < this.cols; x++) {
          const ch = row[x];
          this.tiles[y * this.cols + x] = ch === "#" ? 1 : ch === "=" ? 2 : ch === "^" ? 3 : ch === "B" ? 4 : ch === "~" ? 5 : 0;
        }
      }
    }

    // نقطة ظهور بالبكسل (أسفل نقطة التمركز فوق الأرض)
    spawnPoint(name) {
      const def = this.def;
      if (name === "bench" && def.bench) return { x: (def.bench.col + 0.5) * T, y: (def.bench.row + 1) * T };
      const spawns = def.spawns || {};
      const s = spawns[name] || spawns.default || { col: 2, row: this.rows - 5 };
      return { x: (s.col + 0.5) * T, y: (s.row + 1) * T };
    }
  };
})();
