/* ===== 50-physics: تصادم AABB مع شبكة البلاطات ===== */
(function () {
  "use strict";
  const HK = window.HK, T = HK.T;

  HK.Physics = {
    tileCode(room, tx, ty) {
      if (tx < 0 || tx >= room.cols || ty < 0 || ty >= room.rows) return 0;
      return room.tiles[ty * room.cols + tx];
    },

    solidAt(room, tx, ty) {
      if (tx < 0 || tx >= room.cols || ty >= room.rows) return true;
      if (ty < 0) return false;
      const c = room.tiles[ty * room.cols + tx];
      return c === 1 || c === 4;
    },

    codeAtPx(room, px, py) {
      return this.tileCode(room, Math.floor(px / T), Math.floor(py / T));
    },

    // body: {x,y,w,h,vx,vy,onGround,onPlatform,dropThrough}
    move(body, room, dt) {
      body.hitWall = 0;
      // أفقي
      const dx = body.vx * dt;
      if (dx !== 0) {
        body.x += dx;
        const top = Math.floor(body.y / T), bot = Math.floor((body.y + body.h - 0.01) / T);
        if (dx > 0) {
          const col = Math.floor((body.x + body.w - 0.01) / T);
          for (let ty = top; ty <= bot; ty++) {
            if (this.solidAt(room, col, ty)) { body.x = col * T - body.w; body.vx = 0; body.hitWall = 1; break; }
          }
        } else {
          const col = Math.floor(body.x / T);
          for (let ty = top; ty <= bot; ty++) {
            if (this.solidAt(room, col, ty)) { body.x = (col + 1) * T; body.vx = 0; body.hitWall = -1; break; }
          }
        }
      }
      // رأسي
      const prevBottom = body.y + body.h;
      const dy = body.vy * dt;
      body.onGround = false; body.onPlatform = false;
      body.y += dy;
      const left = Math.floor(body.x / T), right = Math.floor((body.x + body.w - 0.01) / T);
      if (dy > 0) {
        const row = Math.floor((body.y + body.h - 0.01) / T);
        for (let tx = left; tx <= right; tx++) {
          const c = this.tileCode(room, tx, row);
          let land = false;
          if (c === 1 || c === 4) land = true;
          else if (c === 2 && !body.dropThrough && prevBottom <= row * T + 0.6) { land = true; body.onPlatform = true; }
          if (land) { body.y = row * T - body.h; body.vy = 0; body.onGround = true; break; }
        }
      } else if (dy < 0) {
        const row = Math.floor(body.y / T);
        for (let tx = left; tx <= right; tx++) {
          if (this.solidAt(room, tx, row)) { body.y = (row + 1) * T; body.vy = 0; break; }
        }
      }
      return body;
    },

    // يعيد أول تقاطع مع بلاطة أشواك داخل المستطيل
    hazardHit(room, rect, inset) {
      const ins = inset || [2, 5, 12, 11];
      const tx0 = Math.floor(rect.x / T), tx1 = Math.floor((rect.x + rect.w - 0.01) / T);
      const ty0 = Math.floor(rect.y / T), ty1 = Math.floor((rect.y + rect.h - 0.01) / T);
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          if (this.tileCode(room, tx, ty) !== 3) continue;
          const hz = { x: tx * T + ins[0], y: ty * T + ins[1], w: ins[2], h: ins[3], tx, ty };
          if (HK.U.aabb(rect, hz)) return hz;
        }
      }
      return null;
    },

  // كسر بلاطة قابلة للكسر (B) عند ضربها بضربة مسمار/اندفاع فائق — تُستبدل بهواء
  breakTiles(room, rect, opts) {
    const o = opts || {};
    const tx0 = Math.floor(rect.x / T), tx1 = Math.floor((rect.x + rect.w - 0.01) / T);
    const ty0 = Math.floor(rect.y / T), ty1 = Math.floor((rect.y + rect.h - 0.01) / T);
    let broke = 0;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (tx < 0 || tx >= room.cols || ty < 0 || ty >= room.rows) continue;
        const idx = ty * room.cols + tx;
        if (room.tiles[idx] !== 4) continue;
        const cell = { x: tx * T, y: ty * T, w: T, h: T };
        if (!HK.U.aabb(rect, cell)) continue;
        room.tiles[idx] = 0;
        broke++;
        HK.Gfx.burst(tx * T + 8, ty * T + 8, 8, { colors: ["#c8d8e8", "#8ea3b8", "#5c7492"], speedMin: 30, speedMax: 110, life: 0.35, size: 2, gravity: 220 });
        if (o.onBreak) o.onBreak(tx, ty);
      }
    }
    return broke;
  },

  // أخضر: الحمض يضرّ مثل الأشواك لكن بمنطقة أكواد 5
  acidHit(room, rect) {
    const tx0 = Math.floor(rect.x / T), tx1 = Math.floor((rect.x + rect.w - 0.01) / T);
    const ty0 = Math.floor(rect.y / T), ty1 = Math.floor((rect.y + rect.h - 0.01) / T);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (this.tileCode(room, tx, ty) !== 5) continue;
        const hz = { x: tx * T + 2, y: ty * T + 5, w: 12, h: 11, tx, ty };
        if (HK.U.aabb(rect, hz)) return hz;
      }
    }
    return null;
  },

  // إلصاق بالجدار: هل يوجد بلاطة صلبة بجانب المستطيل في اتجاه ما؟
  wallTouch(room, rect) {
    const midY = rect.y + rect.h * 0.5;
    const ty = Math.floor(midY / T);
    const rightTx = Math.floor((rect.x + rect.w + 1) / T);
    const leftTx = Math.floor((rect.x - 1) / T);
    let side = 0;
    if (this.solidAt(room, rightTx, ty)) side = 1;
    else if (this.solidAt(room, leftTx, ty)) side = -1;
    return side;
  },
  };
})();
