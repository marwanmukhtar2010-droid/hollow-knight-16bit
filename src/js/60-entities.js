/* ===== 60-entities: اللاعب، الأعداء، المقذوفات، الجيو ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U, P = HK.Physics, T = HK.T;

  HK.Player = class Player {
    constructor(game, x, y) {
      this.game = game;
      this.w = 12; this.h = 24;
      this.facing = 1;
      this.baseSpeed = 142; this.accel = 1900; this.airAccel = 1400;
      this.jumpV = 420; this.gravity = 1400; this.maxFall = 760;
      this.dashSpeed = 430; this.dashDur = 0.17; this.dashCdMax = 0.48; this.pogoV = 330;
      this.masks = 5; this.maxMasks = 5; this.soul = 0; this.maxSoul = 99; this.geo = 0;
      this.nailLevel = 1;
      this.mods = (HK.Charms && HK.Charms.defaultMods) ? HK.Charms.defaultMods() : {};
      this.lifeblood = 0; this.lifebloodMax = 0; this.shield = false;
      this.unlocked = { dash: true, spell: true, wallJump: false, superDash: false, doubleJump: false, dreamNail: false, shadeCloak: false };
      this.spellsState = { spirit: 1, dive: 0, wraiths: 0 };
      this.charge = 0; this.diveTimer = 0; this.wraithTimer = 0;
      this.superActive = false;
      this.wallSlide = 0; this.wallDir = 0; this.wallJumpCd = 0;
      this.anim = "idle"; this.animTime = 0;
      this.safeTimer = 0; this.lastSafe = { x: 0, y: 0 };
      this.deathTimer = 0; this.hitstop = 0;
      this.resetState();
      this.placeAt(x, y);
      this.onGround = true;
    }

    resetState() {
      this.vx = 0; this.vy = 0; this.onGround = false; this.onPlatform = false;
      this.coyote = 0; this.jumpBuf = 0; this.jumpHeld = false; this.dropTimer = 0; this.dropThrough = false;
      this.dashTimer = 0; this.dashCd = 0; this.airDash = true; this.dashDir = 1; this.ghostTimer = 0;
      this.attackTimer = 0; this.attackCd = 0; this.attackDir = "side"; this.attackId = 0; this.attackHits = new Set();
      this.slashTimer = 0; this.slashDur = 0.16; this.slashDir = "side"; this.pogoSpikeId = -1;
      this.hurtTimer = 0; this.invuln = 0; this.dead = false; this.deathTimer = 0;
      this.spellCd = 0; this.castAnim = 0; this.casting = null; this.focusing = false;
      this.charge = 0; this.diveTimer = 0; this.wraithTimer = 0;
      this.superActive = false;
      this.wallSlide = 0; this.wallDir = 0; this.wallJumpCd = 0;
      if (this.superCd === undefined) this.superCd = 0;
      if (this.superTimer === undefined) this.superTimer = 0;
      this.healPulse = 0;
    }

    placeAt(x, y) {
      this.x = x - this.w / 2; this.y = y - this.h;
      this.resetState();
      this.anim = "idle"; this.animTime = 0;
      this.lastSafe.x = this.x; this.lastSafe.y = this.y;
    }

    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }
    rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

    gainSoul(n) { this.soul = Math.min(this.maxSoul, this.soul + n); }

    heal(amount) {
      if (this.lifeblood > 0) {
        const use = Math.min(this.lifeblood, amount);
        this.lifeblood -= use; amount -= use;
      }
      if (amount > 0) this.masks = Math.min(this.maxMasks, this.masks + amount);
    }

    totalMasks() { return this.masks + (this.lifeblood || 0); }

    update(dt) {
      const I = HK.Input, room = this.game.room;
      const dec = (k) => { if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); };
      dec("dashCd"); dec("attackCd"); dec("invuln"); dec("spellCd"); dec("hurtTimer");
      dec("attackTimer"); dec("slashTimer"); dec("castAnim"); dec("dropTimer"); dec("healPulse");
      dec("superCd"); dec("superTimer");
      this.jumpBuf = Math.max(0, this.jumpBuf - dt);
      this.coyote = Math.max(0, this.coyote - dt);

      if (this.dead) {
        this.deathTimer -= dt;
        if (this.deathTimer <= 0) this.game.onPlayerDeath();
        return;
      }
      this.animTime += dt;

      const dir = (I.held.has("right") ? 1 : 0) - (I.held.has("left") ? 1 : 0);
      const up = I.held.has("up"), down = I.held.has("down");
      if (I.pressed.has("jump")) this.jumpBuf = 0.13;
      if (this.wallJumpCd > 0) this.wallJumpCd -= dt;

      // ---------- شحن الضربة العظمى (أمسك زر الضربة) ----------
      const chargeMax = (this.mods && this.mods.glory) ? 0.8 : 1.18;
      if (I.held.has("attack") && this.attackCd <= 0 && this.attackTimer <= 0 && this.dashTimer <= 0 && !this.casting && !this.focusing) {
        this.charge = Math.min(chargeMax, this.charge + dt);
      }
      if (I.pressed.has("attack") && this.charge >= chargeMax && this.attackCd <= 0) {
        this.greatSlash();
        this.charge = 0;
      }
      if (this.charge > 0 && !I.held.has("attack")) this.charge = Math.max(0, this.charge - dt * 2);

      // ---------- تعويذة / التركيز ----------
      const spellCost = (this.mods && this.mods.spellCost) || 33;
      const focusNeed0 = (this.mods && this.mods.focusTime) || 1.0;
      const spellsOwned = this.spellsState || { spirit: 1, dive: 0, wraiths: 0 };
      if (I.pressed.has("cast") && this.spellCd <= 0 && this.hurtTimer <= 0) {
        // الغوص والعواء يُطلَقان فورًا عند الضغط مع الاتجاه (لا انتظار للنقر)
        const wantDive = down && spellsOwned.dive > 0 && !this.onGround;
        const wantWraith = up && spellsOwned.wraiths > 0 && !this.onGround;
        if (wantDive || wantWraith) {
          // يُستدعى في نفس الإطار عبر المسار الأسفل (castSpell يقرأ الاتجاه من الإدخال)
          this._castNow = true;
        } else {
          this.casting = { phase: "pending", t: 0, need: focusNeed0 };
          this.dashTimer = 0;
        }
      }
      let focusing = false;
      const upH = I.held.has("up"), downH = I.held.has("down");
      if (this.casting) {
        const c = this.casting;
        if (c.phase === "pending") {
          c.t += dt;
          if (this.hurtTimer > 0) {
            this.casting = null;
          } else if (c.t < 0.22) {
            if (!I.held.has("cast")) this.castSpell(dir);
          } else {
            const canFocus = this.onGround && this.soul >= spellCost && this.masks < this.maxMasks && dir === 0 && this.vy >= -1 && I.held.has("cast");
            if (canFocus) {
              c.phase = "focus"; c.t = 0; c.need = focusNeed0;
              this.focusing = true; this.vx = 0;
              this.attackTimer = 0; this.slashTimer = 0;
              HK.Audio.sfx("focusStart");
            } else {
              this.castSpell(dir);
            }
          }
        }
        if (this.casting && this.casting.phase === "focus") {
          const cf = this.casting;
          const cancel = !this.onGround || dir !== 0 || this.soul < spellCost || this.masks >= this.maxMasks ||
            this.hurtTimer > 0 || this.jumpBuf > 0 || I.pressed.has("dash") || I.pressed.has("attack") || !I.held.has("cast");
          if (cancel) {
            this.casting = null; this.focusing = false; HK.Audio.sfx("focusBreak");
          } else {
            focusing = true;
            cf.t += dt;
            if (cf.t >= cf.need) {
              this.soul -= spellCost; this.masks = Math.min(this.maxMasks, this.masks + 1);
              this.healPulse = 0.5; cf.t = 0; cf.need = focusNeed0 * 0.85;
              HK.Audio.sfx("heal"); HK.Gfx.addShake(1.4);
              HK.Gfx.burst(this.cx, this.cy, 16, { colors: ["#bff4ff", "#6fd6ea", "#ffffff"], speedMin: 10, speedMax: 60, life: 0.5, size: 2, gravity: -50, add: true });
              if (this.soul < spellCost || this.masks >= this.maxMasks) { this.casting = null; }
            }
          }
        }
      }
      if (this._castNow) {
        this._castNow = false;
        this.castSpell(dir);
      }
      this.focusing = focusing;

      // ---------- الاندفاع الفائق (أمسك L ثم اضغط K) ----------
      if (I.pressed.has("dash") && this.unlocked.superDash && I.held.has("cast") && this.superCd <= 0 && (this.onGround || this.airDash) && dir !== 0) {
        const charged1 = this.charge >= chargeMax;
        const dirS = dir;
        this.superActive = true;
        this.superTimer = 0.42;
        this.superCd = 1.4;
        this.dashTimer = 0.42;
        this.dashCd = Math.max(this.dashCd, 0.42);
        this.dashDir = dirS; this.facing = dirS;
        this.vx = dirS * 760; this.vy = 0;
        this.attackTimer = 0; this.slashTimer = 0; this.dashDur = 0.42;
        if (!this.onGround) this.airDash = false;
        this.ghostTimer = 0;
        HK.Audio.sfx("superDash");
        HK.Gfx.addShake(2.5);
        HK.Gfx.burst(this.cx, this.cy, 10, { colors: ["#f0b7d4", "#ffd3e8", "#ffffff"], speedMin: 30, speedMax: 130, life: 0.3, size: 2, add: true });
        // كسر الجدران المشقوقة على الطريق
        const front = { x: dirS > 0 ? this.x + this.w - 4 : this.x - 20, y: this.y, w: 24, h: this.h };
        const broke = P.breakTiles(this.game.room, front, {});
        if (broke > 0) { HK.Gfx.addShake(6); }
        if (charged1) this.charge = 0;
      }

      // ---------- الحركة ----------
      const control = this.hurtTimer <= 0;
      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        if (this.superTimer > 0) this.superTimer -= dt;
        this.vx = this.dashDir * (this.superActive ? 760 : this.dashSpeed); this.vy = this.diveTimer > 0 ? 520 : 0;
        this.ghostTimer -= dt;
        if (this.ghostTimer <= 0) { this.ghostTimer = 0.026; HK.Gfx.spawnGhost(this); }
        if (this.dashTimer <= 0) {
          this.dashTimer = 0; this.superActive = false;
          this.vx = this.dashDir * this.baseSpeed * 0.9;
        }
      } else if (focusing) {
        this.vx = 0;
        this.vy = Math.min(this.vy + this.gravity * dt, this.maxFall);
      } else if (control) {
        // ----- القفز الجداري والانزلاق -----
        this.wallSlide = 0; this.wallDir = 0;
        if (this.unlocked.wallJump && !this.onGround && this.vy > -60) {
          const ws = P.wallTouch(room, this.rect());
          if (ws !== 0 && ((ws > 0 && dir >= 0) || (ws < 0 && dir <= 0))) {
            this.wallSlide = ws; this.wallDir = ws;
            this.vy = Math.min(this.vy, 55);
            this.vx = ws * 14;
            this.facing = ws;
          }
        }
        if (dir !== 0) this.facing = dir;
        const acc = this.onGround ? this.accel : this.airAccel;
        this.vx = U.approach(this.vx, dir * this.baseSpeed * ((this.mods && this.mods.runMult) || 1), acc * dt);
        if (this.wallSlide !== 0 && dir === this.wallSlide) this.vx = this.wallSlide * 20;

        if (this.jumpBuf > 0) {
          if (this.onGround || this.coyote > 0) {
            if (down && this.onPlatform && this.onGround) {
              this.dropTimer = 0.2; this.jumpBuf = 0; this.y += 2; this.onGround = false; this.onPlatform = false; this.vy = 30; this.coyote = 0;
            } else {
              this.vy = -this.jumpV; this.onGround = false; this.onPlatform = false; this.coyote = 0; this.jumpBuf = 0; this.jumpHeld = true;
              HK.Audio.sfx("jump");
              HK.Gfx.burst(this.cx, this.bottom, 5, { colors: ["#8ea3b8", "#c8d8e8"], speedMin: 10, speedMax: 45, life: 0.28, size: 1, gravity: 30 });
            }
          } else if (this.unlocked.wallJump && this.wallSlide !== 0 && this.wallJumpCd <= 0) {
            const away = -this.wallSlide;
            this.vy = -this.jumpV * 0.98;
            this.vx = away * 210;
            this.facing = away;
            this.jumpBuf = 0; this.jumpHeld = false;
            this.wallJumpCd = 0.22;
            this.onGround = false; this.onPlatform = false;
            HK.Audio.sfx("jump");
            HK.Gfx.burst(this.cx + this.wallSlide * 6, this.cy, 5, { colors: ["#c8d8e8"], speedMin: 10, speedMax: 45, life: 0.25, size: 1 });
          }
        }
        if (this.jumpHeld && !I.held.has("jump")) {
          this.jumpHeld = false;
          if (this.vy < -150) this.vy = -150;
        }

        if (I.pressed.has("dash") && this.dashCd <= 0 && (this.onGround || this.airDash) && this.unlocked.dash) {
          // اندفاع سفلي (Dashmaster) — ينزل بسرعة ولا يلغي الاندفاع الجانبي
          if (down && this.mods && this.mods.downDash && !this.onGround) {
            this.dashTimer = 0.16; this.dashCd = this.dashCdMax * ((this.mods && this.mods.dashCdMult) || 1);
            this.diveTimer = 0.16;
            this.vx = 0; this.vy = 520; this.dropTimer = 0;
            if (!this.onGround) this.airDash = false;
            this.ghostTimer = 0; this.attackTimer = 0; this.slashTimer = 0;
            HK.Audio.sfx("dash");
          } else {
            this.dashDir = dir !== 0 ? dir : this.facing; this.facing = this.dashDir;
            this.dashTimer = this.dashDur; this.dashCd = this.dashCdMax * ((this.mods && this.mods.dashCdMult) || 1); this.vy = 0; this.dropTimer = 0;
            this.vx = this.dashDir * this.dashSpeed;
            if (!this.onGround) this.airDash = false;
            this.ghostTimer = 0; this.attackTimer = 0; this.slashTimer = 0;
            HK.Audio.sfx("dash");
            HK.Gfx.burst(this.cx, this.cy, 7, { colors: ["#9fe6f2", "#5f9fb5", "#d8f7ff"], speedMin: 30, speedMax: 110, life: 0.25, size: 2, add: true });
          }
        }
        if (this.dashTimer <= 0) {
          if (this.diveTimer > 0) { /* الغوص يفرض السرعة في قسم التصادم */ }
          else this.vy = Math.min(this.vy + this.gravity * dt, this.maxFall);
        }
        if (this.superActive && this.dashTimer > 0) this.vy = 0;

        if (I.pressed.has("attack") && this.attackCd <= 0 && this.charge < chargeMax) {
          this.attackDir = up ? "up" : (down ? "down" : "side");
          this.attackTimer = 0.14; this.attackCd = 0.33 * ((this.mods && this.mods.attackCdMult) || 1); this.attackId++; this.attackHits.clear();
          this.slashDir = this.attackDir; this.slashTimer = 0.16; this.slashDur = 0.16;
          HK.Audio.sfx("slash");
        }
      } else {
        this.vy = Math.min(this.vy + this.gravity * dt, this.maxFall);
        this.vx = U.approach(this.vx, 0, 260 * dt);
      }

      // ---------- التصادم ----------
      const prevVy = this.vy, wasGround = this.onGround;
      this.dropThrough = this.dropTimer > 0;
      if (this.diveTimer > 0) {
        // الغوص يمنع الجاذبية ويفرض سرعة نزول ثابتة
        this.vy = Math.max(this.vy, 620);
        this.vx = 0;
      }
      P.move(this, room, dt);
      if (this.superActive) {
        // كسر الجدران أثناء الاندفاع الفائق المستمر
        const front = this.facing > 0 ? { x: this.x + this.w - 4, y: this.y + 2, w: 22, h: this.h - 4 } : { x: this.x - 18, y: this.y + 2, w: 22, h: this.h - 4 };
        const broke2 = P.breakTiles(room, front, {});
        if (broke2 > 0) { HK.Gfx.addShake(6); HK.Audio.sfx("slashHit"); }
      }
      if (this.diveTimer > 0) {
        // ضرر الغوص على الأعداء أسفل اللاعب
        if (this._diveHit) {
          for (const e of this.game.enemies) {
            if (!e.alive || e._companion || this._diveHit.has(e)) continue;
            const ey = e.y + e.h;
            if (Math.abs((e.x + e.w / 2) - this.cx) < 34 && ey > this.cy - 6 && ey < this.bottom + 10) {
              this._diveHit.add(e);
              e.takeDamage(this._diveDmg || 15, 1, this);
              HK.Gfx.burst(e.x + e.w / 2, e.y + e.h / 2, 10, { colors: ["#bff4ff", "#ffffff"], speedMin: 30, speedMax: 120, life: 0.3, size: 2, add: true });
            }
          }
        }
        this.diveTimer -= dt;
        if (this.diveTimer <= 0) { this.vy = Math.min(this.vy, 200); this._diveHit = null; }
      }
      if (this.onGround) {
        this.coyote = 0.1;
        if (this.dashTimer <= 0) { this.airDash = true; this.jumpHeld = false; }
        if (!wasGround && prevVy > 260) {
          HK.Audio.sfx("land");
          HK.Gfx.burst(this.cx, this.bottom, 6, { colors: ["#8ea3b8", "#c8d8e8"], speedMin: 15, speedMax: 55, life: 0.26, size: 1 });
        }
      }

      // ---------- آخر أرض آمنة ----------
      if (this.onGround && !this.onPlatform) {
        this.safeTimer -= dt;
        if (this.safeTimer <= 0) {
          const tx = Math.floor(this.cx / T), ty = Math.floor((this.bottom + 2) / T);
          if (P.tileCode(room, tx, ty) === 1 && P.tileCode(room, tx, Math.floor(this.cy / T)) !== 1) {
            this.lastSafe.x = this.x; this.lastSafe.y = this.y; this.safeTimer = 0.2;
          }
        }
      }

      // ---------- الأشواك والحمض ----------
      const hz = P.hazardHit(room, { x: this.x + 2, y: this.y + 4, w: this.w - 4, h: this.h - 4 });
      const az = P.acidHit(room, { x: this.x + 2, y: this.y + 4, w: this.w - 4, h: this.h - 4 });
      const danger = hz || az;
      if (danger && this.invuln <= 0 && this.hurtTimer <= 0) {
        this.takeDamage(1, danger.x + danger.w / 2);
        if (!this.dead) {
          this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = 0; this.vy = 0; this.dashTimer = 0;
          this.superActive = false; this.diveTimer = 0;
          this.invuln = Math.max(this.invuln, 1.3);
          HK.Gfx.burst(this.cx, this.cy, 10, { colors: ["#9fe6f2", "#ffffff"], speedMin: 20, speedMax: 90, life: 0.3, size: 2, add: true });
        }
      }
      if (this.dead) { this.updateAnim(); return; }

      // ---------- كسر الجدران بضربات المسمار ----------
      if (this.attackTimer > 0) {
        const abox = this.attackBox();
        const broke = P.breakTiles(room, abox, {});
        if (broke > 0) { HK.Audio.sfx("slashHit"); this.gainSoul(6); }
      }

      // ---------- الضربة ----------
      if (this.attackTimer > 0) this.resolveAttack();

      // ---------- تلامس الأعداء ----------
      if (this.invuln <= 0 && this.hurtTimer <= 0) {
        const pr = this.rect();
        for (const e of this.game.enemies) {
          if (!e.alive || e._companion) continue;
          if (U.aabb(pr, e.rect())) { this.takeDamage(e.def.damage, e.x + e.w / 2); break; }
        }
      }
      this.updateAnim();
    }

    greatSlash() {
      this.attackCd = 0.5;
      this.attackDir = this.facing > 0 ? "side" : "side";
      this.slashTimer = 0.22; this.slashDur = 0.22; this.slashDir = "side";
      this.attackTimer = 0.18; this.attackId++; this.attackHits.clear();
      this._greatSlash = true;
      const big = { x: this.facing > 0 ? this.x + this.w - 3 : this.x - 59, y: this.y - 8, w: 62, h: 40 };
      const dmg0 = Math.round(((this.mods && this.mods.nailDamage) || 5) * 2.2);
      for (const e of this.game.enemies) {
        if (!e.alive || e._companion || this.attackHits.has(e)) continue;
        if (!U.aabb(big, e.rect())) continue;
        this.attackHits.add(e);
        e.takeDamage(dmg0, this.facing, this);
        this.gainSoul((this.mods && this.mods.soulGain) || 11);
        HK.Gfx.burst(e.x + e.w / 2, e.y + e.h / 2, 14, { colors: ["#ffffff", "#9fe6f2", "#ffd58a"], speedMin: 50, speedMax: 180, life: 0.35, size: 2, add: true });
      }
      P.breakTiles(this.game.room, big, {});
      HK.Gfx.addShake(5); this.game.hitstop = Math.max(this.game.hitstop, 0.08);
      HK.Audio.sfx("slashHit"); HK.Audio.sfx("pogo");
      this.vx += this.facing * 140;
      this._greatSlash = false;
    }

    attackBox() {
      const mult = (this.mods && this.mods.rangeMult) || 1;
      if (this._greatSlash) return this.facing > 0
        ? { x: this.x + this.w - 3, y: this.y - 8, w: 62, h: 40 }
        : { x: this.x - 59, y: this.y - 8, w: 62, h: 40 };
      if (this.attackDir === "up") return { x: this.x - 5, y: this.y - 34, w: this.w + 10, h: 36 };
      if (this.attackDir === "down") return { x: this.x - 5, y: this.y + this.h - 2, w: this.w + 10, h: 36 };
      const w = Math.round(38 * mult);
      return this.facing > 0
        ? { x: this.x + this.w - 3, y: this.y - 4, w, h: 30 }
        : { x: this.x - w + 3, y: this.y - 4, w, h: 30 };
    }

    resolveAttack() {
      const box = this.attackBox();
      for (const e of this.game.enemies) {
        if (!e.alive || this.attackHits.has(e)) continue;
        if (!U.aabb(box, e.rect())) continue;
        this.attackHits.add(e);
        const hx = e.x + e.w / 2, hy = e.y + e.h / 2;
        let dmg = (this.mods && this.mods.nailDamage) || 5;
        if (this.mods && this.mods.fury && this.masks <= 1) dmg = Math.round(dmg * 1.5);
        e.takeDamage(dmg, this.facing, this);
        this.gainSoul((this.mods && this.mods.soulGain) || 11);
        this.game.hitstop = Math.max(this.game.hitstop, 0.045);
        HK.Gfx.addShake(this.attackDir === "down" ? 4.5 : 3);
        HK.Audio.sfx("slashHit");
        HK.Gfx.burst(hx, hy, 9, { colors: ["#ffffff", "#9fe6f2", "#ffd58a"], speedMin: 40, speedMax: 150, life: 0.28, size: 2, add: true });
        if (this.attackDir === "down") { this.pogo(); HK.Audio.sfx("pogo"); }
      }
      if (this.attackDir === "down" && this.pogoSpikeId !== this.attackId) {
        const hz = P.hazardHit(this.game.room, box);
        if (hz) {
          this.pogoSpikeId = this.attackId;
          HK.Gfx.addShake(3.5); HK.Audio.sfx("pogo");
          HK.Gfx.burst(box.x + box.w / 2, box.y + box.h, 8, { colors: ["#ffffff", "#cfe3f2", "#9fe6f2"], speedMin: 30, speedMax: 110, life: 0.25, size: 2, add: true });
          this.pogo();
        }
      }
    }

    pogo() {
      this.vy = -this.pogoV; this.onGround = false; this.onPlatform = false;
      this.coyote = 0; this.jumpHeld = false; this.airDash = true; this.jumpBuf = 0;
    }

    castSpell(dir) {
      this.casting = null; this.focusing = false;
      const cost = (this.mods && this.mods.spellCost) || 33;
      if (this.soul < cost) { HK.Audio.sfx("castFail"); return; }
      const I = HK.Input;
      const up = I.held.has("up"), down = I.held.has("down");
      const spells = this.spellsState || { spirit: 1, dive: 0, wraiths: 0 };
      // تعويذات اتجاهية تُختار عند الاستدعاء (لها أولوية على الجانبية)
      if (down && spells.dive > 0 && !this.onGround) {
        this.soul -= cost; this.spellCd = 0.38; this.castAnim = 0.26;
        this.attackTimer = 0; this.slashTimer = 0;
        if (dir !== 0) this.facing = dir;
        const upg2 = spells.dive >= 2;
        this.vy = upg2 ? 780 : 640; this.vx = 0;
        this.diveTimer = 0.5;
        this._diveDmg = upg2 ? 26 : 15;
        this._diveHit = new Set();
        HK.Audio.sfx("spell"); HK.Gfx.addShake(3);
        HK.Gfx.burst(this.cx, this.cy, 10, { colors: ["#bff4ff", "#6fd6ea", "#ffffff"], speedMin: 30, speedMax: 110, life: 0.3, size: 2, add: true });
        return;
      }
      if (up && spells.wraiths > 0 && !this.onGround) {
        this.soul -= cost; this.spellCd = 0.38; this.castAnim = 0.26;
        this.attackTimer = 0; this.slashTimer = 0;
        const upg = spells.wraiths >= 2;
        const hitDmg = upg ? 24 : 16;
        const range = upg ? 96 : 78;
        let hit = 0;
        for (const e of this.game.enemies) {
          if (!e.alive || e._companion) continue;
          const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
          const dx = Math.abs(ex - this.cx), dy = this.cy - ey;
          if (dx < range && dy > -6 && dy < range) {
            e.takeDamage(hitDmg, ex >= this.cx ? 1 : -1, this);
            hit++;
            HK.Gfx.burst(ex, ey, 8, { colors: ["#7fe0f0", "#ffffff"], speedMin: 30, speedMax: 120, life: 0.3, size: 2, add: true });
          }
        }
        HK.Audio.sfx("spell"); HK.Gfx.addShake(hit ? 4.5 : 2);
        HK.Gfx.burst(this.cx, this.cy - 18, 12, { colors: ["#7fe0f0", "#bff4ff", "#ffffff"], speedMin: 40, speedMax: 140, life: 0.35, size: 2, add: true });
        return;
      }
      this.soul -= cost; this.spellCd = 0.38; this.castAnim = 0.26;
      this.attackTimer = 0; this.slashTimer = 0;
      if (dir !== 0) this.facing = dir;
      const sx = this.cx + this.facing * 14, sy = this.cy - 2;
      let dmg = (this.mods && this.mods.spellDamage) || 15;
      if (this.mods && this.mods.fury && this.masks <= 1) dmg = Math.round(dmg * 1.5);
      this.game.projectiles.push(new HK.Projectile(this.game, sx, sy, this.facing, dmg));
      HK.Audio.sfx("spell"); HK.Gfx.addShake(2.2);
      HK.Gfx.burst(sx, sy, 8, { colors: ["#bff4ff", "#6fd6ea", "#ffffff"], speedMin: 20, speedMax: 90, life: 0.25, size: 2, add: true });
    }

    takeDamage(amount, sourceX) {
      if (this.dead || this.invuln > 0) return;
      // درع بالدر (Baldur Shell): يمتص أول ضربة أثناء التركيز/الشحن
      if (this.mods && this.mods.baldur && (this.focusing || this.charge > 0.35)) {
        this.invuln = Math.max(this.invuln, 0.9);
        this.flashShield = 0.4;
        HK.Gfx.burst(this.cx, this.cy, 12, { colors: ["#ffd58a", "#ffffff"], speedMin: 40, speedMax: 130, life: 0.3, size: 2, add: true });
        HK.Audio.sfx("slashHit");
        if (this.casting) this.casting = null;
        this.focusing = false;
        return;
      }
      // دم الحياة يمتص الضرر أولًا
      if (this.lifeblood > 0) {
        this.lifeblood -= 1;
        this.invuln = (this.mods && this.mods.invulnTime) || 1.35; this.hurtTimer = 0.26;
        this.casting = null; this.focusing = false; this.dashTimer = 0; this.charge = 0;
        this.vx = (this.cx < sourceX ? -1 : 1) * 190 * ((this.mods && this.mods.knockbackMult) || 1); this.vy = -230;
        this.onGround = false; this.onPlatform = false;
        this.game.hitstop = Math.max(this.game.hitstop, 0.06); this.game.flash = 0.2;
        HK.Gfx.addShake(6.5); HK.Audio.sfx("hurt");
        HK.Gfx.burst(this.cx, this.cy, 12, { colors: ["#ff8a8a", "#ffffff", "#cfe3f2"], speedMin: 30, speedMax: 140, life: 0.35, size: 2 });
        if (HK.Charms && HK.Charms.onHurt) HK.Charms.onHurt(this);
        return;
      }
      const wasDead = this.masks <= 0;
      this.masks -= amount; this.invuln = (this.mods && this.mods.invulnTime) || 1.35; this.hurtTimer = 0.26;
      this.casting = null; this.focusing = false; this.dashTimer = 0; this.charge = 0;
      this.superActive = false; this.diveTimer = 0;
      this.attackTimer = 0; this.slashTimer = 0; this.dropTimer = 0;
      const kb = (this.mods && this.mods.knockbackMult) || 1;
      this.vx = (this.cx < sourceX ? -1 : 1) * 190 * kb; this.vy = -230;
      this.onGround = false; this.onPlatform = false;
      this.game.hitstop = Math.max(this.game.hitstop, 0.06); this.game.flash = 0.2;
      HK.Gfx.addShake(6.5); HK.Audio.sfx("hurt");
      HK.Gfx.burst(this.cx, this.cy, 12, { colors: ["#ff8a8a", "#ffffff", "#cfe3f2"], speedMin: 30, speedMax: 140, life: 0.35, size: 2 });
      if (this.masks <= 0) { this.masks = 0; this.die(); }
      else if (HK.Charms && HK.Charms.onHurt) HK.Charms.onHurt(this);
    }

    die() {
      this.dead = true; this.deathTimer = 1.4; this.vx = 0; this.vy = 0; this.dashTimer = 0; this.casting = null; this.focusing = false;
      this.game.onPlayerDying(); HK.Audio.sfx("death"); HK.Gfx.addShake(8);
      HK.Gfx.burst(this.cx, this.cy, 22, { colors: ["#ffffff", "#cfe3f2", "#9fe6f2", "#7fe0f0"], speedMin: 20, speedMax: 130, life: 0.7, size: 2, add: true });
    }

    updateAnim() {
      let a;
      if (this.hurtTimer > 0 || this.dead) a = "hurt";
      else if (this.dashTimer > 0) a = "dash";
      else if (this.focusing) a = "focus";
      else if (this.castAnim > 0) a = "cast";
      else if (!this.onGround) a = this.vy < 0 ? "jump" : "fall";
      else if (Math.abs(this.vx) > 18) a = "run";
      else a = "idle";
      if (a !== this.anim) { this.anim = a; this.animTime = 0; }
    }
  };

  /* ======================= الأعداء ======================= */
  HK.Enemy = class Enemy {
    constructor(game, key, def, x, y) {
      this.game = game; this.type = key; this.def = def;
      this.w = def.w; this.h = def.h; this.maxHp = def.hp; this.hp = def.hp; this.alive = true;
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.dir = U.chance(0.5) ? -1 : 1;
      this.home = { x, y }; this.phase = U.rand(0, 6.28);
      this.t = U.rand(0, 5); this.hitFlash = 0; this.respawnTimer = 0; this.onGround = false;
      this.kindT = U.rand(0.5, 2); this.shootT = U.rand(1, 2.4);
    }
    rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

    update(dt) {
      if (!this.alive) {
        if (this.respawnTimer > 0) {
          this.respawnTimer -= dt;
          if (this.respawnTimer <= 0) this.respawn();
        }
        return;
      }
      this.t += dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      const d = this.def, room = this.game.room;
      const kind = d.kind || (d.gravity ? "walker" : "flyer");
      if (kind === "spitter") {
        this.vx = 0;
        this.vy = Math.min(this.vy + 1200 * dt, 600);
        this.dropThrough = false;
        P.move(this, room, dt);
        this.shootT -= dt;
        const p = this.game.player;
        if (p && !p.dead && this.shootT <= 0) {
          const dx = p.cx - (this.x + this.w / 2), dy = p.cy - (this.y + this.h / 2);
          const dist = Math.hypot(dx, dy);
          if (dist < 250 && Math.abs(dy) < 90) {
            const dir = dx >= 0 ? 1 : -1;
            this.dir = dir;
            const vx = dir * 150, vy = U.clamp(dy * 1.4 - 110, -260, -60);
            this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.x + this.w / 2 + dir * 10, this.y + 4, vx, vy, 1, "#a7d98a"));
            HK.Audio.sfx("spit");
            this.shootT = 2.4;
          } else this.shootT = 0.5;
        }
        return;
      }
      if (kind === "lobber") {
        this.vx = this.dir * d.speed;
        this.vy = Math.min(this.vy + 1200 * dt, 620);
        this.dropThrough = false;
        P.move(this, room, dt);
        if (this.hitWall) this.dir *= -1;
        if (this.onGround) {
          const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 2;
          const c = P.codeAtPx(room, aheadX, this.y + this.h + 3);
          if (c !== 1 && c !== 2) this.dir *= -1;
        }
        this.shootT -= dt;
        const p = this.game.player;
        if (p && !p.dead && this.shootT <= 0) {
          const dx = p.cx - (this.x + this.w / 2);
          const distX = Math.abs(dx);
          if (distX < 230) {
            const dir = dx >= 0 ? 1 : -1;
            this.dir = dir;
            const vx = dir * 165, vy = -330;
            this.game.eprojectiles.push(new HK.EnemyProjectile(this.game, this.x + this.w / 2 + dir * 8, this.y - 2, vx, vy, 1, "#ffb454"));
            HK.Audio.sfx("spit");
            this.shootT = 2.8;
          } else this.shootT = 0.6;
        }
        return;
      }
      if (kind === "bomber") {
        this.vx = this.dir * d.speed;
        this.vy = Math.min(this.vy + 1200 * dt, 620);
        this.dropThrough = false;
        P.move(this, room, dt);
        if (this.hitWall) this.dir *= -1;
        if (this.onGround) {
          const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 2;
          const c = P.codeAtPx(room, aheadX, this.y + this.h + 3);
          if (c !== 1 && c !== 2) this.dir *= -1;
        }
        const p = this.game.player;
        if (p && !p.dead && Math.abs(p.cx - this.x) < 52 && Math.abs(p.cy - this.cy) < 44) this.explodeNear();
        return;
      }
      if (kind === "sniper") {
        this.vx = 0;
        this.vy = Math.min(this.vy + 1200 * dt, 600);
        this.dropThrough = false;
        P.move(this, room, dt);
        this.shootT -= dt;
        const p = this.game.player;
        if (p && !p.dead && this.shootT <= 0) {
          const dx = p.cx - (this.x + this.w / 2), dy = p.cy - (this.y + this.h / 2);
          const dist = Math.hypot(dx, dy);
          if (dist < 300 && Math.abs(dy) < 60) {
            const dir = dx >= 0 ? 1 : -1;
            this.dir = dir;
            const vx = dir * 340, vy = U.clamp(dy * 0.7, -90, 90);
            const proj = new HK.EnemyProjectile(this.game, this.x + this.w / 2 + dir * 12, this.y + 5, vx, vy, 1, "#ffd58a");
            proj.gravity = 60;
            this.game.eprojectiles.push(proj);
            HK.Audio.sfx("spit");
            this.shootT = 3;
          } else this.shootT = 0.7;
        }
        return;
      }
      if (kind === "chargere") {
        if (this.state === "charge") {
          this.vx = this.dir * 300;
          this.vy = Math.min(this.vy + 900 * dt, 500);
          this.dropThrough = false;
          P.move(this, room, dt);
          this._chargeT -= dt;
          if (this.hitWall || this._chargeT <= 0) { this.state = "idle"; this.stunT = 0.9; }
          if (!this.onGround) this.vx = this.dir * 300;
        } else {
          this.vx = this.dir * d.speed;
          this.vy = Math.min(this.vy + 1200 * dt, 620);
          this.dropThrough = false;
          P.move(this, room, dt);
          if (this.hitWall) this.dir *= -1;
          if (this.onGround) {
            const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 2;
            const c = P.codeAtPx(room, aheadX, this.y + this.h + 3);
            if (c !== 1 && c !== 2) this.dir *= -1;
          }
          const p = this.game.player;
          if (p && !p.dead && Math.abs(p.cx - this.x) < 150 && Math.abs(p.cy - this.cy) < 42) {
            this.dir = p.cx > this.x ? 1 : -1;
            this.state = "charge"; this._chargeT = 0.8;
            HK.Audio.sfx("dash");
          }
          if (this.stunT > 0) this.stunT -= dt;
        }
        return;
      }
      if (kind === "hopper") {
        this.kindT -= dt;
        const p = this.game.player;
        if (p && !p.dead && Math.abs(p.cx - this.x) < 170) this.dir = p.cx > this.x ? 1 : -1;
        if (this.onGround && this.kindT <= 0) {
          this.vy = -400; this.vx = this.dir * 130; this.kindT = U.rand(0.8, 1.7);
          HK.Gfx.burst(this.x + this.w / 2, this.bottom || this.y + this.h, 4, { colors: ["#8ea3b8"], speedMin: 10, speedMax: 40, life: 0.25, size: 1 });
        }
        if (!this.onGround) this.vx = this.dir * 130;
        else if (this.kindT > 0.25) this.vx = 0;
        this.vy = Math.min(this.vy + 1200 * dt, 620);
        this.dropThrough = false;
        P.move(this, room, dt);
        if (this.hitWall) this.dir *= -1;
        return;
      }
      if (d.gravity) {
        if (this.onGround) {
          const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 2;
          const c = P.codeAtPx(room, aheadX, this.y + this.h + 3);
          if (c !== 1 && c !== 2) this.dir *= -1;
        }
        this.vx = this.dir * d.speed;
        this.vy = Math.min(this.vy + 1200 * dt, 600);
        this.dropThrough = false;
        P.move(this, room, dt);
        if (this.hitWall) this.dir *= -1;
      } else {
        const range = d.range || 50;
        this.x += this.dir * d.speed * dt;
        if (this.x < this.home.x - range) { this.x = this.home.x - range; this.dir = 1; }
        else if (this.x > this.home.x + range) { this.x = this.home.x + range; this.dir = -1; }
        this.y = this.home.y + Math.sin(this.t * 2.1 + this.phase) * (d.bob || 6);
      }
    }

    explodeNear() {
      if (!this.alive) return;
      this.alive = false; this.respawnTimer = 0;
      const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
      HK.Gfx.burst(cx, cy, 18, { colors: ["#ff9a6c", "#ffd58a", "#ffffff"], speedMin: 40, speedMax: 170, life: 0.4, size: 2, add: true });
      HK.Gfx.addShake(5); HK.Audio.sfx("spellHit");
      const p = this.game.player;
      if (p && !p.dead && Math.hypot(p.cx - cx, p.cy - cy) < 58) p.takeDamage(1, cx);
      for (const e of this.game.enemies) {
        if (e === this || !e.alive || e._companion) continue;
        if (Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy) < 52) e.takeDamage(10, e.x > cx ? 1 : -1, p);
      }
      const rs = this.game.room.def.respawnEnemies;
      if (rs) this.respawnTimer = rs;
    }

    takeDamage(n, dir, player) {
      if (!this.alive) return;
      this.hp -= n; this.hitFlash = 0.12;
      if (this.hp <= 0) this.die(dir);
      else if (this.def.kind === "bomber" && Math.random() < 0.4) this.explodeNear();
    }

    die(dir) {
      this.alive = false; this.hp = 0; this.vx = 0; this.vy = 0;
      if (this.game.stats) this.game.stats.kills = (this.game.stats.kills || 0) + 1;
      if (this.def.kind === "bomber" && this._explodedByPlayer !== false) { /* انفجار صامت عند الموت */ }
      HK.Audio.sfx("enemyDie");
      HK.Gfx.burst(this.x + this.w / 2, this.y + this.h / 2, 14, { colors: ["#d7e0ea", "#8293a8", "#ffb454", "#ffffff"], speedMin: 30, speedMax: 150, life: 0.45, size: 2, gravity: 160 });
      const n = this.def.geo || 2;
      for (let i = 0; i < n; i++) this.game.pickups.push(new HK.Pickup(this.game, this.x + this.w / 2, this.y + this.h / 2, 1));
      const rs = this.game.room.def.respawnEnemies;
      if (rs) this.respawnTimer = rs;
    }

    respawn() {
      this.alive = true; this.hp = this.maxHp; this.x = this.home.x; this.y = this.home.y;
      this.vx = 0; this.vy = 0; this.onGround = false; this.t = U.rand(0, 5); this.dir = U.chance(0.5) ? -1 : 1;
      HK.Gfx.burst(this.x + this.w / 2, this.y + this.h / 2, 10, { colors: ["#9fe6f2", "#ffffff"], speedMin: 10, speedMax: 60, life: 0.35, size: 2, add: true });
    }

    reset() {
      this.alive = true; this.hp = this.maxHp; this.x = this.home.x; this.y = this.home.y;
      this.vx = 0; this.vy = 0; this.onGround = false; this.hitFlash = 0; this.respawnTimer = 0;
    }
  };

  /* ======================= المقذوفات ======================= */
  HK.Projectile = class Projectile {
    constructor(game, x, y, dir, damage) {
      this.game = game; this.w = 16; this.h = 10;
      this.x = x - this.w / 2; this.y = y - this.h / 2;
      this.dir = dir; this.vx = dir * 290; this.damage = damage; this.life = 0.95;
      this.hit = new Set(); this.dead = false; this.t = 0;
    }
    update(dt) {
      if (this.dead) return;
      this.t += dt; this.life -= dt;
      if (this.life <= 0) { this.explode(false); return; }
      this.x += this.vx * dt;
      const tx = Math.floor((this.x + (this.dir > 0 ? this.w : 0)) / T);
      const ty = Math.floor((this.y + this.h / 2) / T);
      if (P.tileCode(this.game.room, tx, ty) === 1) { this.explode(true); return; }
      HK.Gfx.spawnParticle({ x: this.x + this.w / 2 - this.dir * 6, y: this.y + this.h / 2 + U.rand(-3, 3), vx: -this.dir * U.rand(10, 40), vy: U.rand(-15, 15), life: 0.22, size: 2, color: U.chance(0.5) ? "#8fe6f2" : "#ffffff", add: true, gravity: 0, drag: 0 });
      for (const e of this.game.enemies) {
        if (!e.alive || this.hit.has(e)) continue;
        if (U.aabb({ x: this.x, y: this.y, w: this.w, h: this.h }, e.rect())) {
          this.hit.add(e);
          e.takeDamage(this.damage, this.dir, this.game.player);
          this.game.hitstop = Math.max(this.game.hitstop, 0.05);
          HK.Gfx.addShake(4); HK.Audio.sfx("spellHit");
          HK.Gfx.burst(e.x + e.w / 2, e.y + e.h / 2, 12, { colors: ["#bff4ff", "#6fd6ea", "#ffffff"], speedMin: 30, speedMax: 140, life: 0.3, size: 2, add: true });
          this.explode(false);
          return;
        }
      }
    }
    explode(hitWall) {
      if (this.dead) return;
      this.dead = true;
      HK.Gfx.burst(this.x + this.w / 2, this.y + this.h / 2, hitWall ? 9 : 4, { colors: ["#8fe6f2", "#d8f7ff"], speedMin: 20, speedMax: 90, life: 0.25, size: 2, add: true });
    }
  };

  /* ======================= الجيو ======================= */
  HK.Pickup = class Pickup {
    constructor(game, x, y, value) {
      this.game = game; this.x = x; this.y = y; this.value = value || 1;
      this.vx = U.rand(-55, 55); this.vy = U.rand(-170, -80);
      this.life = 16; this.t = 0; this.grounded = false; this.magnet = false; this.collected = false;
    }
    update(dt) {
      if (this.collected) return;
      this.t += dt; this.life -= dt;
      if (this.life <= 0) { this.collected = true; return; }
      const p = this.game.player; if (!p) return;
      const cx = this.x + 3, cy = this.y + 3;
      const dx = p.cx - cx, dy = p.cy - 8 - cy, dist = Math.hypot(dx, dy);
      const magnetR = (p.mods && p.mods.magnetRadius) || 64;
      if (dist < magnetR && !p.dead) this.magnet = true; else if (dist > Math.max(140, magnetR + 60)) this.magnet = false;
      if (this.magnet) {
        const sp = magnetR > 200 ? 420 : 290;
        this.x += (dx / (dist || 1)) * sp * dt; this.y += (dy / (dist || 1)) * sp * dt;
        if (dist < 11) this.collect();
        return;
      }
      if (!this.grounded) {
        this.vy += 760 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= Math.max(0, 1 - 2 * dt);
        const room = this.game.room;
        if (this.vy > 0) {
          const c = P.codeAtPx(room, this.x + 3, this.y + 7);
          if (c === 1 || c === 2) {
            const row = Math.floor((this.y + 7) / T);
            this.y = row * T - 7; this.vy = 0; this.vx = 0; this.grounded = true;
          }
        }
        if (this.y > room.pxH + 20) this.collected = true;
      }
    }
    collect() {
      if (this.collected) return;
      this.collected = true;
      const mult = (this.game.player.mods && this.game.player.mods.geoMult) || 1;
      this.game.player.geo += Math.max(1, Math.round(this.value * mult));
      HK.Audio.sfx("geo");
      HK.Gfx.burst(this.x + 3, this.y + 3, 4, { colors: ["#ffd58a", "#fff3cf"], speedMin: 10, speedMax: 40, life: 0.25, size: 1, add: true });
    }
  };

  /* ======================= مقذوفات الأعداء ======================= */
  HK.EnemyProjectile = class EnemyProjectile {
    constructor(game, x, y, vx, vy, damage, color) {
      this.game = game; this.w = 8; this.h = 8;
      this.x = x - this.w / 2; this.y = y - this.h / 2;
      this.vx = vx; this.vy = vy; this.damage = damage || 1;
      this.color = color || "#a7d98a";
      this.life = 4; this.dead = false; this.t = 0; this.gravity = 420;
    }
    rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    update(dt) {
      if (this.dead) return;
      this.t += dt; this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
      this.vy += this.gravity * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      const tx = Math.floor((this.x + this.w / 2) / T), ty = Math.floor((this.y + this.h / 2) / T);
      const code = P.tileCode(this.game.room, tx, ty);
      if (code === 1 || code === 2) {
        this.dead = true;
        HK.Gfx.burst(this.x + 4, this.y + 4, 6, { colors: [this.color, "#ffffff"], speedMin: 20, speedMax: 80, life: 0.25, size: 2 });
        return;
      }
      const p = this.game.player;
      if (p && !p.dead && p.invuln <= 0 && U.aabb(this.rect(), p.rect())) {
        this.dead = true;
        p.takeDamage(this.damage, this.x + 4);
      }
    }
  };
})();
