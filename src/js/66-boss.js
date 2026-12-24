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
      this.state = "idle"; this.stun = 0; this.telegraph = false;
      this.mul = def.mul || 1;
      this.enraged = !!def.enraged;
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
      else if (pat === "mantis") this._mantis(dt, p);
      else if (pat === "uumuu") this._uumuu(dt, p);
      else if (pat === "soul_master") this._soulMaster(dt, p);
      else if (pat === "soul_warrior") this._soulWarrior(dt, p);
      else if (pat === "watcher") this._watcher(dt, p);
      else if (pat === "collector") this._collector(dt, p, {});
      else if (pat === "crystal") this._crystal(dt, p);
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
      // درع أومو: محمي حتى تُقتل القناديل الصغيرة المحيطة
      if (this.def.pattern === "uumuu" && this._minionsAlive()) { this.hp += n; this.hitFlash = 0.04; HK.Gfx.burst(this.cx, this.cy, 4, { colors: ["#bfe2f2"], speedMin: 20, speedMax: 60, life: 0.2, size: 1, add: true }); return; }
      if (this.hp <= 0) this.die(dir);
    }

    _minionsAlive() {
      return this.game.enemies.some((e) => e._uumuuMinion && e.alive);
    }

    _hopToward(dt, speed, hopV) {
      if (this.onGround) { this.vy = -hopV; this.vx = this.dir * speed; }
      this.groundMove(dt);
    }

    _mantis(dt, p) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.7); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 55; this.groundMove(dt);
        if (this.stateT <= 0) {
          const d = this.distToPlayer();
          const idx = this._slot || 0;
          if (d < 170) this.setState("thrustWindup", 0.36);
          else if (idx === 2) this.setState("rainCast", 0.5);
          else this.setState("dashWindup", 0.4);
        }
        return;
      }
      if (this.state === "dashWindup" || this.state === "thrustWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.vx = this.dir * 390; this.setState("thrust", 0.22); HK.Audio.sfx("dash"); }
        return;
      }
      if (this.state === "thrust") {
        this.groundMove(dt);
        if (this.stateT <= 0) {
          this.setState("recover", U.rand(0.7, 1.2));
          if (this._slot === 2) this.setState("rainCast", 0.5);
        }
        return;
      }
      if (this.state === "rainCast") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) {
          if (p) {
            this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, p.cx - 30, this.y - 50, 0, 40, 1, "#ffb454"));
            this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, p.cx + 30, this.y - 50, 0, 40, 1, "#ffb454"));
            HK.Audio.sfx("spit");
          }
          this.setState("recover", 0.9);
        }
        return;
      }
      this.vx = 0; this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", U.rand(0.5, 1.1));
    }

    _uumuu(dt, p) {
      const hoverBase = this.home.y - this.h - 60;
      if (this.state === "intro") {
        this._spawnMinions();
        this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) this.setState("hover", 1.2);
        return;
      }
      if (this.state === "hover") {
        this.telegraph = false;
        this.flyMove(dt, hoverBase);
        this.x = U.clamp(this.x + Math.sin(this.t * 0.7) * 40 * dt, 30, this.game.room.pxW - this.w - 30);
        const minions = this.game.enemies.filter((e) => e._uumuuMinion && e.alive);
        for (let i = 0; i < minions.length; i++) {
          const m = minions[i];
          const ang = this.t * 2.2 + (i * Math.PI * 2) / 3;
          m.x = this.cx + Math.cos(ang) * 62 - m.w / 2;
          m.y = this.cy + Math.sin(ang) * 44 - m.h / 2;
          m.dir = Math.cos(ang) >= 0 ? 1 : -1;
          m.t += dt;
        }
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (roll < 0.4) this.setState("dashWindup", 0.5);
          else this.setState("spitWindup", 0.45);
        }
        return;
      }
      if (this.state === "dashWindup") {
        this.telegraph = true; this.flyMove(dt, hoverBase);
        if (this.stateT <= 0 && p) {
          const len = Math.hypot(p.cx - this.cx, p.cy - this.cy) || 1;
          this.diveVX = ((p.cx - this.cx) / len) * 260;
          this.diveVY = ((p.cy - this.cy) / len) * 260;
          this.setState("dive", 0.7); HK.Audio.sfx("dash");
        }
        return;
      }
      if (this.state === "dive") {
        this.x += this.diveVX * dt; this.y += this.diveVY * dt;
        this.x = U.clamp(this.x, 18, this.game.room.pxW - this.w - 18);
        this.y = U.clamp(this.y, 18, this.game.room.pxH - this.h - 20);
        if (this.stateT <= 0) this.setState("hover", 1.4);
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true; this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) {
          this.spitAtPlayer(220, false);
          this.spitAtPlayer(200, true);
          this.setState("hover", 1.3);
        }
        return;
      }
      this.setState("hover", 1);
    }

    _spawnMinions() {
      if (this._minionsSpawned) return;
      this._minionsSpawned = true;
      const core = HK.PackManager.data.get("core");
      const defF = core && core.enemies && core.enemies.floater;
      if (!defF) return;
      for (let i = 0; i < 3; i++) {
        const m = new HK.Enemy(this.game, "floater", defF, this.cx - 9, this.cy - 30);
        m._uumuuMinion = true;
        this.game.enemies.push(m);
      }
    }

    _soulMaster(dt, p) {
      this._soulPhase = this._soulPhase || 1;
      if (this.hp < this.maxHp * 0.55 && this._soulPhase === 1) {
        this._soulPhase = 2;
        HK.UI.toast("سيد الروح يستدعي كل قوته!", 2000);
        HK.Audio.sfx("bossRoar");
      }
      const fast = this._soulPhase === 2 ? 0.62 : 1;
      const hoverBase = this.home.y - this.h - 52;
      if (this.state === "intro") { this.flyMove(dt, hoverBase); if (this.stateT <= 0) this.setState("hover", 0.9 * fast); return; }
      if (this.state === "hover") {
        this.flyMove(dt, hoverBase);
        if (p) this.x += U.clamp((p.cx - this.w / 2) - this.x, -60 * dt, 60 * dt);
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (roll < 0.35) this.setState("slamWindup", 0.5 * fast);
          else if (roll < 0.7) this.setState("spitWindup", 0.4 * fast);
          else this.setState("teleport", 0.35 * fast);
        }
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true; this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) {
          const n = this._soulPhase === 2 ? 3 : 2;
          for (let i = 0; i < n; i++) this.spitAtPlayer(200 + i * 25, i % 2 === 0);
          this.setState("hover", U.rand(1, 1.6) * fast);
        }
        return;
      }
      if (this.state === "teleport") {
        this.telegraph = true;
        if (this.stateT <= 0) {
          HK.Gfx.burst(this.cx, this.cy, 14, { colors: ["#7fe0f0", "#ffffff"], speedMin: 30, speedMax: 110, life: 0.35, size: 2, add: true });
          if (p) {
            const nx = U.clamp(p.cx + (p.cx > this.cx ? -120 : 120), 40, this.game.room.pxW - this.w - 40);
            this.x = nx;
          }
          HK.Gfx.burst(this.cx, this.cy, 14, { colors: ["#7fe0f0", "#ffffff"], speedMin: 30, speedMax: 110, life: 0.35, size: 2, add: true });
          HK.Audio.sfx("dash");
          this.setState("hover", 0.7 * fast);
        }
        return;
      }
      if (this.state === "slamWindup") {
        this.telegraph = true; this.flyMove(dt, hoverBase);
        if (this.stateT <= 0) { this.setState("slam", 0.8); this.diveVY = 520;
          if (p) this.diveVX = U.clamp((p.cx - this.cx) * 1.2, -260, 260);
        }
        return;
      }
      if (this.state === "slam") {
        this.x += (this.diveVX || 0) * dt;
        this.y += (this.diveVY || 520) * dt;
        this.groundMove(dt);
        if (this.onGround) {
          this.shockwave();
          this.setState("hover", 1.1 * fast);
          this.y = hoverBase;
        } else if (this.stateT <= 0) this.setState("hover", 1);
        return;
      }
      this.setState("hover", 1);
    }

    _soulWarrior(dt, p) {
      const m = this.mul || 0.72;
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.6 * m); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 120; this.groundMove(dt);
        if (this.stateT <= 0) {
          const d = this.distToPlayer();
          if (d < 190) this.setState("thrustWindup", 0.3 * m);
          else this.setState("dashWindup", 0.35 * m);
        }
        return;
      }
      if (this.state === "dashWindup" || this.state === "thrustWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.vx = this.dir * 430; this.setState("thrust", 0.2 * m); HK.Audio.sfx("dash"); }
        return;
      }
      if (this.state === "thrust") {
        this.groundMove(dt);
        if (this.stateT <= 0) this.setState("recover", U.rand(0.5, 0.9) * m);
        return;
      }
      this.vx = 0; this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", U.rand(0.35, 0.7) * m);
    }

    _watcher(dt, p) {
      if (this.state === "idle" || this.state === "intro") {
        this.vx = 0; this.groundMove(dt);
        const active = this.game.bossActive === this || this._watcherEngaged;
        if (!active && this.distToPlayer() < 210) {
          this._watcherEngaged = true;
          if (this.game.bossActive !== this) { this.game.bossActive = this; HK.UI.showBossBar(this.def.name, this.hp / this.maxHp); }
          HK.UI.toast("فرسان الحراس يستيقظون!", 1800);
          HK.Audio.sfx("bossRoar");
          if (this.game.area) HK.Audio.setMusic("boss");
          this.setState("idle", 0.7);
        }
        if (this._watcherEngaged && this.stateT <= 0) this.setState("rollWindup", 0.45);
        return;
      }
      if (this.state === "rollWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.setState("roll", 1.6); this._rollDir = this.dir; HK.Audio.sfx("dash"); }
        return;
      }
      if (this.state === "roll") {
        this.vx = (this._rollDir || this.dir) * 270;
        this.groundMove(dt);
        HK.Gfx.burst(this.cx + this._rollDir * -10, this.bottom - 4, 1, { colors: ["#c8d8e8"], speedMin: 10, speedMax: 40, life: 0.2, size: 1 });
        if (this.hitWall || this.stateT <= 0) this.setState("recover", 0.9);
        return;
      }
      if (this.state === "recover") {
        this.telegraph = false; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) this.setState("rollWindup", U.rand(0.4, 0.8));
        return;
      }
      this.setState("idle", 0.5);
    }

    _collector(dt, p, opt) {
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.8); return; }
      if (this.state === "idle") {
        this._hopToward(dt, 90, 420);
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (roll < 0.45 && this.summonCd <= 0) this.setState("summon", 0.45);
          else if (roll < 0.7) this.setState("spitWindup", 0.4);
          else this.setState("idle", U.rand(0.6, 1.1));
        }
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true; this.groundMove(dt);
        if (this.stateT <= 0) { this.spitAtPlayer(190, true); this.setState("idle", U.rand(0.8, 1.3)); }
        return;
      }
      if (this.state === "summon") {
        this.telegraph = true; this.groundMove(dt);
        if (this.stateT <= 0) {
          this.summonCd = 9;
          HK.Audio.sfx("bossRoar");
          const core = HK.PackManager.data.get("core");
          const defs = core && core.enemies;
          const types = ["flyer", "hopper", "crawler"];
          const t = types[Math.floor(Math.random() * types.length)];
          const defE = defs && defs[t];
          if (defE) {
            const e = new HK.Enemy(this.game, t, defE, this.cx - defE.w / 2, this.y - 10);
            e._collectorSummon = true;
            this.game.enemies.push(e);
            HK.Gfx.burst(this.cx, this.cy, 12, { colors: ["#e8d9a8", "#ffffff"], speedMin: 30, speedMax: 100, life: 0.35, size: 2, add: true });
          }
          this.setState("idle", 1.2);
        }
        return;
      }
      this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", 0.9);
    }

    _crystal(dt, p) {
      const enr = this.enraged;
      const speedMul = enr ? 1.4 : 1;
      if (this.state === "intro") { this.groundMove(dt); if (this.stateT <= 0) this.setState("idle", 0.8); return; }
      if (this.state === "idle") {
        this.vx = this.dir * 30; this.groundMove(dt);
        if (this.stateT <= 0) {
          const roll = Math.random();
          if (roll < 0.5) this.setState("beamWindup", 0.6 / speedMul);
          else if (roll < 0.75) this.setState("hopWindup", 0.4 / speedMul);
          else this.setState("spitWindup", 0.4 / speedMul);
        }
        return;
      }
      if (this.state === "beamWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) {
          this.setState("beam", 0.55 / speedMul);
          const n = enr ? 3 : 2;
          if (p) {
            for (let i = 0; i < n; i++) {
              const px = p.cx + (i - (n - 1) / 2) * 46;
              this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, px, this.y - 70, 0, 70, 1, "#ffb7d4"));
            }
          }
          HK.Audio.sfx("spit");
        }
        return;
      }
      if (this.state === "beam") {
        this.groundMove(dt);
        if (this.stateT <= 0) this.setState("idle", U.rand(0.7, 1.2) / speedMul);
        return;
      }
      if (this.state === "hopWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) { this.vy = -560; this.vx = this.dir * 170; this.setState("air", 2); }
        return;
      }
      if (this.state === "air") {
        this.groundMove(dt);
        if (this.onGround && this.vy === 0) {
          HK.Gfx.addShake(5);
          this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.cx - 30, this.bottom - 8, -120, -80, 1, "#ffb7d4"));
          this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.cx + 30, this.bottom - 8, 120, -80, 1, "#ffb7d4"));
          HK.Audio.sfx("land");
          this.setState("idle", 0.9);
        } else if (this.stateT <= 0) this.setState("idle", 0.8);
        return;
      }
      if (this.state === "spitWindup") {
        this.telegraph = true; this.vx = 0; this.groundMove(dt);
        if (this.stateT <= 0) {
          const n = enr ? 3 : 2;
          for (let i = 0; i < n; i++) this.spitAtPlayer(180 + i * 30, i % 2 === 0);
          this.setState("idle", U.rand(0.8, 1.3) / speedMul);
        }
        return;
      }
      this.groundMove(dt);
      if (this.stateT <= 0) this.setState("idle", 0.8);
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
