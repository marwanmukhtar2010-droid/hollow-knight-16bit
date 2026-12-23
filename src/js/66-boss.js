/* ===== 66-boss: إطار الزعماء بأنماط هجمات قابلة لإعادة الاستخدام ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U, P = HK.Physics, T = HK.T;

  HK.Boss = class Boss {
    constructor(game, id, def, x, y) {
      this.game = game; this.type = id; this.def = def; this.isBoss = true;
      this.w = def.w; this.h = def.h; this.maxHp = def.hp; this.hp = def.hp; this.alive = true;
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.dir = -1; this.home = { x, y: y + def.h };
      this.t = 0; this.hitFlash = 0; this.onGround = false; this.hitWall = 0;
      this.state = "intro"; this.stateT = 0.7; this.atkCd = 1.4;
      this.phase = U.rand(0, 6.28); this.summonCd = 6; this.stun = 0;
      this.telegraph = false; this.diveVX = 0; this.diveVY = 0; this.grounded = false;
      this.locking = true; this.floatY = y;
    }
    rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }

    setState(s, dur) { this.state = s; this.stateT = dur; this.telegraph = (s === "telegraph" || s === "windup"); }
    facePlayer() {
      const p = this.game.player;
      if (p) this.dir = p.cx >= this.cx ? 1 : -1;
      return p;
    }
    distToPlayer() {
      const p = this.game.player;
      if (!p) return 9999;
      return Math.hypot(p.cx - this.cx, p.cy - this.cy);
    }
    spitAtPlayer(speed, arc) {
      const p = this.game.player; if (!p) return;
      const dx = p.cx - this.cx, dy = p.cy - this.cy;
      const dir = dx >= 0 ? 1 : -1;
      const vx = dir * speed;
      const vy = arc ? -250 : U.clamp(dy * 0.9, -220, 180);
      this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.cx + dir * (this.w / 2), this.y + 6, vx, vy, 1, "#ffb454"));
      HK.Audio.sfx("spit");
    }
    shockwave() {
      for (const dir of [-1, 1]) {
        this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.cx + dir * (this.w / 2 + 6), this.bottom - 10, dir * 170, -40, 1, "#ffd58a"));
      }
      HK.Gfx.addShake(7);
      HK.Gfx.burst(this.cx, this.bottom - 4, 18, { colors: ["#ffd58a", "#c8d8e8", "#8ea3b8"], speedMin: 40, speedMax: 160, life: 0.4, size: 2, gravity: 200 });
      HK.Audio.sfx("land");
    }
    groundMove(dt) {
      this.vy = Math.min(this.vy + 1400 * dt, 760);
      this.dropThrough = false;
      P.move(this, this.game.room, dt);
      this.grounded = this.onGround;
    }
    flyMove(dt, hoverY) {
      this.y = hoverY + Math.sin(this.t * 2.4 + this.phase) * 6;
    }

    update(dt) {
      if (!this.alive) return;
      this.t += dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.atkCd > 0) this.atkCd -= dt;
      if (this.summonCd > 0) this.summonCd -= dt;
      if (this.stun > 0) { this.stun -= dt; this.vx = 0; this.groundMove(dt); return; }
      this.stateT -= dt;
      const pat = this.def.pattern || "";
      const p = this.facePlayer();
      if (pat === "false_knight") this._falseKnight(dt, p);
      else if (pat === "gruz") this._flyerBoss(dt, p, { diveSpeed: 280, spit: true, summon: false });
      else if (pat === "vengefly") this._flyerBoss(dt, p, { diveSpeed: 320, spit: false, summon: true });
      else if (pat === "mawlek") this._mawlek(dt, p);
      else if (pat === "hornet") this._hornet(dt, p);
      else if (pat === "charger") this._charger(dt, p);
      else this.groundMove(dt);
    }

    _falseKnight(dt, p) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.8); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 42; this.groundMove(dt);
        if (this.stateT <= 0) {
          const d = this.distToPlayer();
          if (d < 95) this.setState("telegraph", 0.55);
          else this.setState("leap", 0.01);
        }
        return;
      }
      if (this.state === "telegraph") {
        this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.shockwave(); this.setState("recover", 0.9); }
        return;
      }
      if (this.state === "leap") {
        this.vy = -560; this.vx = this.dir * 190; this.setState("air", 2);
        HK.Audio.sfx("jump");
        return;
      }
      if (this.state === "air") {
        this.groundMove(dt);
        if (this.onGround && this.vy === 0) { this.shockwave(); this.setState("recover", 1.1); }
        else if (this.stateT <= 0) this.setState("recover", 0.8);
        return;
      }
      // recover
      this.vx = 0; this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", U.rand(0.4, 0.9));
    }

    _mawlek(dt, p) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.8); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 26; this.groundMove(dt);
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (roll < 0.45) { this.setState("spitWindup", 0.5); }
          else { this.vy = -520; this.vx = this.dir * 180; this.setState("air", 2); }
        }
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true;
        this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) {
          this.spitAtPlayer(190, true);
          this.setState("recover", U.rand(0.7, 1.1));
        }
        return;
      }
      if (this.state === "air") {
        this.groundMove(dt);
        if (this.onGround) { HK.Gfx.addShake(4); this.setState("recover", 0.9); }
        else if (this.stateT <= 0) this.setState("recover", 0.8);
        return;
      }
      this.vx = 0; this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", U.rand(0.5, 1));
    }

    _flyerBoss(dt, p, opt) {
      const hoverBase = this.home.y - this.h - 46;
      if (this.state === "intro") { this.x += this.dir * 30 * dt; this.flyMove(dt, hoverBase); if (this.stateT <= 0) this.setState("hover", 1); return; }
      if (this.state === "hover") {
        this.flyMove(dt, hoverBase);
        if (p) {
          const tx = p.cx - this.w / 2;
          this.x += U.clamp(tx - this.x, -70 * dt, 70 * dt);
        }
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (opt.summon && this.summonCd <= 0 && p && this.distToPlayer() > 130) {
            this.setState("summon", 0.45);
          } else if (opt.spit && roll < 0.4) this.setState("spitWindup", 0.45);
          else this.setState("telegraph", 0.42);
        }
        return;
      }
      if (this.state === "telegraph") {
        this.flyMove(dt, hoverBase);
        if (this.stateT <= 0 && p) {
          const dx = p.cx - this.cx, dy = p.cy - this.cy;
          const len = Math.hypot(dx, dy) || 1;
          this.diveVX = (dx / len) * opt.diveSpeed; this.diveVY = (dy / len) * opt.diveSpeed;
          this.setState("dive", 0.75);
          HK.Audio.sfx("dash");
        }
        return;
      }
      if (this.state === "dive") {
        this.x += this.diveVX * dt; this.y += this.diveVY * dt;
        this.x = U.clamp(this.x, 18, this.game.room.pxW - this.w - 18);
        this.y = U.clamp(this.y, 18, this.game.room.pxH - this.h - 20);
        HK.Gfx.spawnParticle({ x: this.cx, y: this.cy, vx: -this.diveVX * 0.1, vy: 0, life: 0.25, size: 2, color: "#bfe2e6", add: true, gravity: 0, drag: 0 });
        if (this.stateT <= 0) this.setState("hover", U.rand(0.9, 1.6));
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true;
        this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) { this.spitAtPlayer(210, false); this.setState("hover", 1.1); }
        return;
      }
      if (this.state === "summon") {
        this.telegraph = true;
        this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) {
          this.summonCd = 7;
          HK.Audio.sfx("bossRoar");
          const core = HK.PackManager.data.get("core");
          const defF = core && core.enemies && core.enemies.flyer;
          if (defF) {
            for (let i = 0; i < 2; i++) {
              const e = new HK.Enemy(this.game, "flyer", defF, this.cx - 8 + (i === 0 ? -40 : 40), this.y - 18);
              this.game.enemies.push(e);
            }
            HK.Gfx.burst(this.cx, this.cy, 14, { colors: ["#e8b7b0", "#ffffff"], speedMin: 30, speedMax: 110, life: 0.35, size: 2, add: true });
          }
          this.setState("hover", 1.2);
        }
        return;
      }
      this.setState("hover", 1);
    }

    _hornet(dt, p) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.7); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 60; this.groundMove(dt);
        if (this.stateT <= 0) {
          const d = this.distToPlayer();
          const roll = Math.random();
          if (d < 150) this.setState("thrustWindup", 0.38);
          else if (roll < 0.45) { this.vy = -600; this.vx = -this.dir * 120; this.setState("rainAir", 2); }
          else this.setState("thrustWindup", 0.38);
        }
        return;
      }
      if (this.state === "thrustWindup") {
        this.telegraph = true;
        this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.vx = this.dir * 430; this.setState("thrust", 0.24); HK.Audio.sfx("dash"); }
        return;
      }
      if (this.state === "thrust") {
        this.groundMove(dt);
        if (this.stateT <= 0) this.setState("recover", U.rand(0.6, 1));
        return;
      }
      if (this.state === "rainAir") {
        this.groundMove(dt);
        if (this.onGround && this.vy === 0) {
          this.setState("rainCast", 0.5);
        } else if (this.stateT <= 0) this.setState("recover", 0.8);
        return;
      }
      if (this.state === "rainCast") {
        this.telegraph = true;
        this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) {
          if (p) {
            for (let i = -1; i <= 1; i++) {
              const px = p.cx + i * 42;
              this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, px, this.y - 60, 0, 60, 1, "#ff8a8a"));
            }
            HK.Audio.sfx("spit");
          }
          this.setState("recover", 1);
        }
        return;
      }
      this.vx = 0; this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", U.rand(0.4, 0.9));
    }

    _charger(dt, p) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.9); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 22; this.groundMove(dt);
        if (this.stateT <= 0) this.setState("telegraph", 0.55);
        return;
      }
      if (this.state === "telegraph") {
        this.vx = 0; this.groundMove(dt);
        HK.Gfx.burst(this.cx + this.dir * this.w / 2, this.bottom - 2, 1, { colors: ["#8ea3b8"], speedMin: 5, speedMax: 25, life: 0.2, size: 1 });
        if (this.stateT <= 0) { this.vx = this.dir * 315; this.setState("charge", 2.2); HK.Audio.sfx("dash"); }
        return;
      }
      if (this.state === "charge") {
        this.vx = this.dir * 315; this.groundMove(dt);
        if (this.hitWall) {
          this.stun = 1.7; this.vx = 0;
          HK.Gfx.addShake(8); HK.Audio.sfx("land");
          HK.Gfx.burst(this.cx + this.dir * this.w / 2, this.cy, 16, { colors: ["#ffd58a", "#ffffff"], speedMin: 40, speedMax: 140, life: 0.4, size: 2 });
          this.setState("idle", 0.6);
        } else if (this.stateT <= 0) this.setState("idle", 0.7);
        return;
      }
      this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", 0.8);
    }

    takeDamage(n, dir, player) {
      if (!this.alive) return;
      this.hp -= n; this.hitFlash = 0.12;
      if (this.hp <= 0) this.die(dir);
    }

    die(dir) {
      this.alive = false; this.hp = 0; this.vx = 0; this.vy = 0;
      const geo = this.def.geo || 50;
      const n = Math.max(6, Math.round(geo / 3));
      for (let i = 0; i < n; i++) this.game.pickups.push(new HK.Pickup(this.game, this.cx, this.cy, 3));
      HK.Audio.sfx("bossDie"); HK.Audio.sfx("enemyDie");
      HK.Gfx.addShake(9);
      HK.Gfx.burst(this.cx, this.cy, 34, { colors: ["#ffffff", "#ffd58a", "#9fe6f2", "#cfe3f2"], speedMin: 30, speedMax: 200, life: 0.7, size: 2, gravity: 140, add: true });
      if (this.game.stats) this.game.stats.kills = (this.game.stats.kills || 0) + 1;
      if (this.game.onBossDefeated) this.game.onBossDefeated(this);
    }

    reset() { this.alive = true; this.hp = this.maxHp; this.x = this.home.x; this.y = this.home.y - this.h; this.vx = 0; this.vy = 0; this.setState("intro", 0.7); }
  };
})();
