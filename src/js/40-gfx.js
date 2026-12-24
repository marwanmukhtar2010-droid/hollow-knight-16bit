/* ===== 40-gfx: الرسم، الكاميرا، الجسيمات، الخلفيات ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  const G = (HK.Gfx = {
    canvas: null, ctx: null,
    cam: { x: 0, y: 0, shake: 0 },
    particles: [], ghosts: [], weather: [], weatherType: "dust",
    attractT: 0,

    init() {
      this.canvas = HK.$("game");
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
    },

    addShake(n) {
      if (HK.Settings && HK.Settings.data && HK.Settings.data.shake === false) return;
      this.cam.shake = Math.min(11, Math.max(this.cam.shake, n));
    },

    reset() { this.particles.length = 0; this.ghosts.length = 0; this.cam.shake = 0; this.cam.x = 0; this.cam.y = 0; },

    spawnParticle(p) {
      if (this.particles.length > 420) this.particles.shift();
      const life = p.life === undefined ? 0.5 : p.life;
      this.particles.push({
        x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, life, max: life,
        size: p.size || 2, color: p.color || "#ffffff", gravity: p.gravity || 0,
        drag: p.drag || 0, add: !!p.add,
      });
    },

    burst(x, y, n, o = {}) {
      const colors = o.colors || ["#ffffff"];
      for (let i = 0; i < n; i++) {
        let ang = U.rand(0, Math.PI * 2);
        if (o.dir !== undefined) ang = Math.atan2(o.dir === 1 ? 1 : 0, o.dir === 1 ? 0 : o.dir) + U.rand(-(o.spread || 0.6), (o.spread || 0.6));
        const spd = U.rand(o.speedMin === undefined ? 20 : o.speedMin, o.speedMax === undefined ? 90 : o.speedMax);
        this.spawnParticle({
          x: x + U.rand(-2, 2), y: y + U.rand(-2, 2),
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: U.rand(0.6, 1) * (o.life || 0.4), size: o.size || 2,
          color: U.choice(colors), gravity: o.gravity === undefined ? 120 : o.gravity,
          drag: o.drag === undefined ? 1.5 : o.drag, add: !!o.add,
        });
      }
    },

    spawnGhost(p) {
      const core = HK.PackManager.data.get("core");
      const frame = this.knightFrame(core.knight, "dash", 0);
      this.ghosts.push({ x: p.cx, y: p.y, h: p.h, facing: p.facing, frame, life: 0.22, max: 0.22 });
      if (this.ghosts.length > 12) this.ghosts.shift();
    },

    setWeather(type) {
      if (this.weatherType === type && this.weather.length) return;
      this.weatherType = type || "dust";
      this.weather = [];
      const n = this.weatherType === "spores" ? 42 : 38;
      for (let i = 0; i < n; i++) {
        const w = { x: U.rand(0, 480), y: U.rand(0, 270), size: U.randInt(1, 2), phase: U.rand(0, 6.28), t: U.rand(0.5, 1) };
        if (this.weatherType === "spores") {
          w.vx = U.rand(-14, -4); w.vy = U.rand(-8, 5);
          w.color = U.choice(["#7fe3c9", "#e6a6c8", "#b9e59a", "#d8fff4"]);
        } else {
          w.vx = U.rand(-5, 9); w.vy = U.rand(-4, 4);
          w.color = U.choice(["#9fc5dd", "#c8dcec", "#6f93b0"]);
        }
        this.weather.push(w);
      }
    },

    update(dt, game) {
      if (this.cam.shake > 0) this.cam.shake = Math.max(0, this.cam.shake - dt * (15 + this.cam.shake * 5));
      if (game && (game.state === "title" || game.state === "boot")) this.attractT += dt;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        this.ghosts[i].life -= dt;
        if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
      }
      if (game && game.state === "playing" && !game.dialogOpen) {
        for (const w of this.weather) {
          w.x += w.vx * dt + Math.sin(w.phase + performance.now() * 0.0006) * 4 * dt;
          w.y += w.vy * dt;
          if (w.x < -4) w.x = 484; else if (w.x > 484) w.x = -4;
          if (w.y < -4) w.y = 274; else if (w.y > 274) w.y = -4;
        }
      }
    },

    knightFrame(kdef, anim, t) {
      const a = kdef.anims[anim] || kdef.anims.idle;
      let idx = Math.floor(t * a.fps);
      if (a.loop) idx = ((idx % a.frames.length) + a.frames.length) % a.frames.length;
      else idx = Math.min(idx, a.frames.length - 1);
      return a.frames[idx];
    },

    drawSheetFrame(img, fw, fh, cols, frame, dx, dy, flip) {
      const ctx = this.ctx;
      const sx = (frame % cols) * fw, sy = Math.floor(frame / cols) * fh;
      if (flip) {
        ctx.save(); ctx.translate(dx + fw, dy); ctx.scale(-1, 1);
        ctx.drawImage(img, sx, sy, fw, fh, 0, 0, fw, fh);
        ctx.restore();
      } else {
        ctx.drawImage(img, sx, sy, fw, fh, dx, dy, fw, fh);
      }
    },

    updateCamera(dt, tx, ty, room, snap) {
      const c = this.cam;
      const maxX = Math.max(0, room.pxW - HK.W), maxY = Math.max(0, room.pxH - HK.H);
      let nx = U.clamp(tx - HK.W / 2, 0, maxX);
      let ny = U.clamp(ty - HK.H / 2 - 12, 0, maxY);
      if (snap) { c.x = nx; c.y = ny; }
      else { c.x = U.clamp(U.damp(c.x, nx, 7, dt), 0, maxX); c.y = U.clamp(U.damp(c.y, ny, 5.5, dt), 0, maxY); }
    },

    /* ---------- المشهد الافتتاحي (مرسوم برمجيًا) ---------- */
    drawAttract() {
      const ctx = this.ctx, t = this.attractT, W = HK.W, H = HK.H;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#02060d"); g.addColorStop(0.5, "#0a1a2c"); g.addColorStop(1, "#12263a");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // نجوم بعيدة خافتة
      for (let i = 0; i < 80; i++) {
        const sx = ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1 * W;
        const sy = ((Math.sin(i * 37.3) * 12543.123) % 1 + 1) % 1 * 150;
        const tw = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * (0.7 + (i % 5) * 0.25) + i));
        ctx.globalAlpha = tw;
        ctx.fillStyle = i % 7 === 0 ? "#8fe6f2" : "#cfe3f2";
        ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
      }
      ctx.globalAlpha = 1;

      // الهالة البيضوية البعيدة (البيضة/القمر)
      const ex = 112 + Math.sin(t * 0.17) * 3, ey = 86 + Math.cos(t * 0.13) * 2;
      for (let i = 4; i >= 1; i--) {
        ctx.globalAlpha = 0.035 + (5 - i) * 0.012;
        ctx.fillStyle = "#cfe6ef";
        ctx.beginPath(); ctx.ellipse(ex, ey, 40 + i * 16, 52 + i * 20, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.92; ctx.fillStyle = "#dbe7ec";
      ctx.beginPath(); ctx.ellipse(ex, ey, 40, 52, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.32; ctx.fillStyle = "#94aebc";
      ctx.beginPath(); ctx.ellipse(ex - 11, ey + 8, 15, 21, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 15, ey - 17, 8, 12, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.2; ctx.strokeStyle = "#5b7285"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ex + 6, ey - 49); ctx.lineTo(ex - 2, ey - 28); ctx.lineTo(ex + 8, ey - 11); ctx.lineTo(ex + 2, ey + 6); ctx.stroke();
      ctx.globalAlpha = 1;

      // أبراج المدينة البعيدة
      const towers = [[188, 174, 24, 100], [218, 158, 16, 116], [242, 184, 30, 90], [280, 168, 18, 106], [306, 186, 26, 88], [444, 162, 18, 112], [466, 178, 20, 96]];
      ctx.fillStyle = "#0a1828";
      for (const [x, y, w, h] of towers) {
        ctx.fillRect(x, y, w, h);
        if (x === 218 || x === 444) { ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x + w / 2, y - 22); ctx.lineTo(x + w + 2, y); ctx.fill(); }
      }
      // نوافذ متوهجة
      for (let i = 0; i < 28; i++) {
        const tx = towers[i % towers.length];
        const wx = tx[0] + 3 + ((i * 7) % Math.max(4, tx[2] - 7));
        const wy = tx[1] + 10 + ((i * 23) % (tx[3] - 22));
        const fl = 0.55 + 0.45 * Math.sin(t * 1.6 + i * 2.1);
        ctx.globalAlpha = 0.3 + 0.5 * fl;
        ctx.fillStyle = i % 5 === 0 ? "#8fe6f2" : "#f2b35c";
        ctx.fillRect(wx, wy, 2, 3);
      }
      ctx.globalAlpha = 1;

      // ضباب منخفض
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.045 + i * 0.014;
        ctx.fillStyle = "#7fb6cc";
        const yy = 196 + i * 13 + Math.sin(t * 0.5 + i) * 2;
        ctx.beginPath(); ctx.ellipse(240 + i * 26, yy, 270, 9, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // الجرف الأيمن الذي يقف عليه الفارس
      ctx.fillStyle = "#050c17";
      ctx.beginPath();
      ctx.moveTo(292, 270); ctx.quadraticCurveTo(330, 194, 380, 187); ctx.quadraticCurveTo(436, 180, 480, 190);
      ctx.lineTo(480, 270); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#03080f";
      ctx.beginPath(); ctx.moveTo(320, 270); ctx.quadraticCurveTo(360, 224, 420, 208); ctx.quadraticCurveTo(452, 204, 480, 212); ctx.lineTo(480, 270); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(127,224,240,0.26)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(298, 248); ctx.quadraticCurveTo(336, 194, 380, 187.5); ctx.quadraticCurveTo(436, 181, 480, 191); ctx.stroke();

      // فارس صامت يطل على المدينة
      const kx = 396, ky = 188, br = 0.5 + 0.5 * Math.sin(t * 1.1);
      ctx.fillStyle = "rgba(127,224,240,0.07)";
      ctx.beginPath(); ctx.ellipse(kx, ky - 34, 42, 48, 0, 0, Math.PI * 2); ctx.fill();
      // عباءة
      ctx.fillStyle = "#101a2c";
      ctx.beginPath();
      ctx.moveTo(kx - 12, ky - 30); ctx.lineTo(kx - 23, ky - 5); ctx.lineTo(kx - 18, ky + 1);
      ctx.lineTo(kx - 11, ky - 4); ctx.lineTo(kx - 5, ky + 2); ctx.lineTo(kx, ky - 3);
      ctx.lineTo(kx + 5, ky + 2); ctx.lineTo(kx + 11, ky - 4); ctx.lineTo(kx + 18, ky + 1);
      ctx.lineTo(kx + 23, ky - 5); ctx.lineTo(kx + 12, ky - 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#243654";
      ctx.beginPath(); ctx.moveTo(kx - 12, ky - 29); ctx.lineTo(kx - 21, ky - 7); ctx.lineTo(kx - 12, ky - 5); ctx.lineTo(kx - 6, ky - 25); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(127,224,240,0.24)";
      ctx.beginPath(); ctx.moveTo(kx - 21, ky - 7); ctx.lineTo(kx - 23, ky - 5); ctx.lineTo(kx - 18, ky + 1); ctx.lineTo(kx - 14, ky - 4); ctx.closePath(); ctx.fill();
      // قرون
      ctx.fillStyle = "#f0eee6";
      ctx.beginPath(); ctx.moveTo(kx - 9, ky - 49); ctx.lineTo(kx - 17, ky - 73); ctx.lineTo(kx - 6, ky - 62); ctx.lineTo(kx - 2, ky - 53); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(kx + 9, ky - 49); ctx.lineTo(kx + 17, ky - 73); ctx.lineTo(kx + 6, ky - 62); ctx.lineTo(kx + 2, ky - 53); ctx.closePath(); ctx.fill();
      // قناع
      ctx.fillStyle = "#f0eee6";
      ctx.beginPath(); ctx.ellipse(kx, ky - 39, 14, 15.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0a1019";
      ctx.beginPath(); ctx.ellipse(kx - 5.5, ky - 39, 3.1, 5.6, 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(kx + 5.5, ky - 39, 3.1, 5.6, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(127,224,240," + (0.35 + 0.35 * br).toFixed(2) + ")";
      ctx.fillRect(kx - 6, ky - 43, 2, 2); ctx.fillRect(kx + 4.5, ky - 43, 2, 2);

      // أبواغ متطايرة
      for (let i = 0; i < 54; i++) {
        const px = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * W;
        const baseY = (Math.sin(i * 78.233) * 12543.123 % 1 + 1) % 1 * H;
        const py = (baseY + t * (4 + (i % 5) * 2) + Math.sin(t * 1.3 + i) * 6) % H;
        const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 1.9));
        ctx.globalAlpha = 0.18 + 0.4 * pulse;
        ctx.fillStyle = i % 4 === 0 ? "#7fe0f0" : i % 4 === 1 ? "#cfe3f2" : "#8fb2c7";
        const sz = i % 6 === 0 ? 2 : 1;
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      }
      ctx.globalAlpha = 1;
    },

    /* ---------- رسم اللعبة ---------- */
    render() {
      const ctx = this.ctx;
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.imageSmoothingEnabled = false;
      const game = HK.Game;
      if (!game || !game.room || game.state === "title" || game.state === "boot" || game.state === "loading") { this.drawAttract(); return; }
      const core = HK.PackManager.data.get("core");
      if (!core || !core.__img) { ctx.fillStyle = "#050a12"; ctx.fillRect(0, 0, HK.W, HK.H); return; }
      const room = game.room, pack = game.areaPack, area = game.area;
      const cam = this.cam;
      const s = cam.shake > 0.05 ? cam.shake : 0;
      const ox = Math.round(cam.x + (s ? U.rand(-s, s) : 0));
      const oy = Math.round(cam.y + (s ? U.rand(-s, s) : 0));

      // 1) الخلفية
      ctx.fillStyle = area.baseColor || "#070e1a";
      ctx.fillRect(0, 0, HK.W, HK.H);
      for (const layer of pack.background.layers) {
        const img = pack.__img[layer.image];
        if (!img) continue;
        const w = img.width, h = img.height;
        const sx = cam.x * (layer.factorX || 0.2), sy = cam.y * (layer.factorY || 0.1);
        const x0 = -(((sx % w) + w) % w), y0 = -(((sy % h) + h) % h);
        for (let yy = y0; yy < HK.H; yy += h) for (let xx = x0; xx < HK.W; xx += w) ctx.drawImage(img, Math.round(xx), Math.round(yy));
      }

      ctx.save();
      ctx.translate(-ox, -oy);

      // 2) البلاطات
      const ts = pack.tileset, tImg = pack.__img[ts.image], cell = ts.cell;
      const tx0 = Math.max(0, Math.floor(ox / cell)), tx1 = Math.min(room.cols - 1, Math.floor((ox + HK.W) / cell));
      const ty0 = Math.max(0, Math.floor(oy / cell)), ty1 = Math.min(room.rows - 1, Math.floor((oy + HK.H) / cell));
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const code = room.tiles[ty * room.cols + tx];
          if (!code) continue;
          let idx;
          if (code === 1) {
            const above = ty > 0 ? room.tiles[(ty - 1) * room.cols + tx] : 0;
            idx = above === 1 ? ts.fill : ts.top;
          } else if (code === 2) idx = ts.platform;
          else if (code === 4) idx = ts.breakable !== undefined ? ts.breakable : ts.top;
          else if (code === 5) idx = ts.acid !== undefined ? ts.acid : ts.spikes;
          else idx = ts.spikes;
          ctx.drawImage(tImg, idx * cell, 0, cell, cell, tx * cell, ty * cell, cell, cell);
        }
      }

      // 3) العناصر البيئية
      const pr = core.props, prImg = core.__img[pr.image];
      const drawProp = (name, col, row) => {
        const frame = pr[name];
        const dx = Math.round((col + 0.5) * HK.T - pr.cellW / 2), dy = Math.round((row + 1) * HK.T - pr.cellH);
        ctx.drawImage(prImg, frame * pr.cellW, 0, pr.cellW, pr.cellH, dx, dy, pr.cellW, pr.cellH);
        return { dx, dy };
      };
      const time = game.time;
      for (const l of room.def.lamps || []) {
        const p = drawProp("lamp", l.col, l.row);
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.13 + 0.05 * Math.sin(time * 3 + l.col);
        ctx.fillStyle = "#f2b35c";
        ctx.beginPath(); ctx.ellipse(p.dx + 16, p.dy + 19, 15, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const g of room.def.gates || []) {
        const p = drawProp("gate", g.col, g.row);
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.2 + 0.09 * Math.sin(time * 3.4 + g.col);
        ctx.fillStyle = "#6fd6ea";
        ctx.beginPath(); ctx.ellipse(p.dx + 16, p.dy + 27, 9, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (room.def.bench) drawProp("bench", room.def.bench.col, room.def.bench.row);
      for (const sg of room.def.signs || []) drawProp("sign", sg.col, sg.row);
      for (const st of room.def.stations || []) {
        drawProp("station", st.col, st.row);
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.16 + 0.08 * Math.sin(time * 2.6 + st.col);
        ctx.fillStyle = "#ffd58a";
        ctx.beginPath(); ctx.ellipse((st.col + 0.5) * HK.T, (st.row + 1) * HK.T - 24, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // الشخصيات (NPC): أشكال مقنّعة ملوّنة
      for (const npc of room.def.npcs || []) {
        const nx = Math.round((npc.col + 0.5) * HK.T), ny = Math.round((npc.row + 1) * HK.T);
        const bobN = Math.round(Math.sin(time * 2 + npc.col) * 1);
        ctx.save();
        ctx.fillStyle = "#101a2c";
        ctx.beginPath();
        ctx.moveTo(nx - 9, ny); ctx.lineTo(nx - 7, ny - 18 + bobN); ctx.lineTo(nx + 7, ny - 18 + bobN); ctx.lineTo(nx + 9, ny); ctx.closePath(); ctx.fill();
        ctx.fillStyle = npc.color || "#8fb2c7";
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.ellipse(nx, ny - 21 + bobN, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#0a1019";
        ctx.beginPath(); ctx.ellipse(nx - 2.5, ny - 21 + bobN, 1.6, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(nx + 2.5, ny - 21 + bobN, 1.6, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // مقتنيات تفاعلية: صناديق وتمائم ويرقات وشظايا
      for (const pk of room.def.pickups || []) {
        const claimed = !!(game.flags && game.flags["pickup_" + pk.id]);
        if (claimed) continue;
        if (pk.type === "grub") {
          drawProp("grub", pk.col, pk.row - 0.4);
        } else {
          drawProp("chest", pk.col, pk.row);
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.18 + 0.1 * Math.sin(time * 3 + pk.col);
          ctx.fillStyle = "#ffd58a";
          ctx.beginPath(); ctx.ellipse((pk.col + 0.5) * HK.T, (pk.row + 1) * HK.T - 22, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // 4) المقتنيات
      for (const pk of game.pickups) {
        if (pk.collected) continue;
        const bob = Math.round(Math.sin(pk.t * 6) * 1.5);
        const x = Math.round(pk.x + 3), y = Math.round(pk.y + 3 + (pk.grounded ? bob : 0));
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25; ctx.fillStyle = "#ffd58a";
        ctx.fillRect(x - 4, y - 4, 10, 10); ctx.restore();
        ctx.fillStyle = "#ffd58a";
        ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff3cf"; ctx.fillRect(x - 1, y - 2, 2, 2);
      }

      // 5) الأعداء
      for (const e of game.enemies) {
        if (!e.alive) continue;
        // تنبيه الزعيم قبل الهجمة
        if (e.isBoss && e.telegraph) {
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.22 + 0.16 * Math.sin(time * 14);
          ctx.fillStyle = "#ff8a5c";
          ctx.beginPath(); ctx.ellipse(e.x + e.w / 2, e.y + e.h / 2, e.w * 0.85, e.h * 0.85, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        if (e.isBoss && e.stun > 0) {
          ctx.save();
          ctx.fillStyle = "#ffd58a";
          ctx.font = "10px monospace"; ctx.textAlign = "center";
          ctx.fillText("✦", e.x + e.w / 2, e.y - 6);
          ctx.restore();
        }
        const d = e.def.draw, img = core.__img[d.image];
        const frame = d.frames[Math.floor(e.t * d.fps) % d.frames.length];
        const dx = Math.round(e.x + e.w / 2 - d.anchorX), dy = Math.round(e.y + e.h - d.anchorY);
        const flip = e.dir < 0;
        if (e.hitFlash > 0) ctx.globalAlpha = 0.85;
        this.drawSheetFrame(img, d.cellW, d.cellH, d.cols, frame, dx, dy, flip);
        if (e.hitFlash > 0) {
          ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.7;
          this.drawSheetFrame(img, d.cellW, d.cellH, d.cols, frame, dx, dy, flip);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // 6) أشباح الاندفاع
      const kd = core.knight, kImg = core.__img[kd.image];
      for (const gh of this.ghosts) {
        const a = Math.max(0, gh.life / gh.max) * 0.45;
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a;
        this.drawSheetFrame(kImg, kd.cellW, kd.cellH, kd.cols, gh.frame, Math.round(gh.x - kd.cellW / 2), Math.round(gh.y + gh.h - kd.footY), gh.facing < 0);
        ctx.restore();
      }

      // 7) المقذوفات
      for (const pj of game.projectiles) {
        if (pj.dead) continue;
        const cx = pj.x + pj.w / 2, cy = pj.y + pj.h / 2;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.28; ctx.fillStyle = "#6fd6ea";
        ctx.beginPath(); ctx.ellipse(cx, cy, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.fillStyle = "#bff4ff";
        ctx.beginPath(); ctx.ellipse(cx, cy, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(cx - 2), Math.round(cy - 1), 5, 3);
        ctx.restore();
      }

      // 7ب) مقذوفات الأعداء
      for (const pj of game.eprojectiles || []) {
        if (pj.dead) continue;
        const cx = pj.x + pj.w / 2, cy = pj.y + pj.h / 2;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.3; ctx.fillStyle = pj.color || "#a7d98a";
        ctx.beginPath(); ctx.ellipse(cx, cy, 9, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.95; ctx.fillStyle = pj.color || "#a7d98a";
        ctx.beginPath(); ctx.ellipse(cx, cy, 5, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(cx - 1), Math.round(cy - 2), 2, 2);
        ctx.restore();
      }

      // 8) اللاعب
      const pl = game.player;
      if (pl) {
        const frame = this.knightFrame(kd, pl.anim, pl.animTime);
        const dx = Math.round(pl.cx - kd.cellW / 2), dy = Math.round(pl.y + pl.h - kd.footY);
        ctx.save();
        if (pl.dead) ctx.globalAlpha = Math.max(0, Math.min(1, pl.deathTimer / 1.35));
        else if (pl.invuln > 0 && pl.hurtTimer <= 0 && Math.floor(pl.invuln * 18) % 2 === 0) ctx.globalAlpha = 0.4;
        // توهج التركيز
        if (pl.focusing) {
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          const c = pl.casting;
          const prog = c ? Math.min(1, c.t / c.need) : 0;
          ctx.globalAlpha = 0.12 + 0.22 * prog; ctx.fillStyle = "#6fd6ea";
          ctx.beginPath(); ctx.ellipse(pl.cx, pl.cy, 16 + prog * 8, 20 + prog * 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        this.drawSheetFrame(kImg, kd.cellW, kd.cellH, kd.cols, frame, dx, dy, pl.facing < 0);
        ctx.restore();
        this.drawSlash(ctx, pl, core);
      }

      // 9) الجسيمات
      for (const p of this.particles) {
        if (p.add) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
        ctx.fillStyle = p.color;
        const sz = Math.max(1, Math.round(p.size * Math.min(1, p.life / p.max + 0.3)));
        ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      }
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const p of this.particles) {
        if (!p.add) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
        ctx.fillStyle = p.color;
        const sz = Math.max(1, Math.round(p.size));
        ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      ctx.restore(); // end camera

      // 10) جسيمات الطقس (شاشة)
      for (const w of this.weather) {
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + w.phase));
        ctx.globalAlpha = (this.weatherType === "spores" ? 0.5 : 0.32) * pulse * w.t + 0.08;
        ctx.fillStyle = w.color;
        ctx.fillRect(Math.round(w.x), Math.round(w.y), w.size, w.size);
      }
      ctx.globalAlpha = 1;

      // 11) وميض الإصابة
      if (game.flash > 0) {
        ctx.fillStyle = "rgba(255,120,120," + Math.min(0.35, game.flash * 1.6).toFixed(3) + ")";
        ctx.fillRect(0, 0, HK.W, HK.H);
      }
      // توهج التركيز عند الاكتمال
      if (pl && pl.healPulse > 0) {
        ctx.fillStyle = "rgba(180,244,255," + Math.min(0.25, pl.healPulse * 0.5).toFixed(3) + ")";
        ctx.fillRect(0, 0, HK.W, HK.H);
      }
      // ستارة الانتقال بين الغرف
      if (game.fadeAlpha > 0) {
        ctx.fillStyle = "rgba(2,5,10," + Math.min(1, game.fadeAlpha).toFixed(3) + ")";
        ctx.fillRect(0, 0, HK.W, HK.H);
      }
    },

    drawSlash(ctx, p, core) {
      if (p.slashTimer <= 0) return;
      const fx = core.fx, img = core.__img[fx.image];
      const frames = fx[p.slashDir] || fx.side;
      const prog = 1 - p.slashTimer / p.slashDur;
      const frame = frames[Math.max(0, Math.min(2, Math.floor(prog * 3)))];
      const cell = fx.cell;
      let dx, dy, flip = false;
      if (p.slashDir === "side") {
        dx = p.cx + p.facing * 20 - cell / 2; dy = p.cy - cell / 2; flip = p.facing < 0;
      } else if (p.slashDir === "up") {
        dx = p.cx - cell / 2; dy = p.y - 42;
      } else {
        dx = p.cx - cell / 2; dy = p.y + p.h - 24;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0.1, 1 - prog * 0.55);
      this.drawSheetFrame(img, cell, cell, fx.cols, frame, Math.round(dx), Math.round(dy), flip);
      ctx.restore();
    },
  });
})();
