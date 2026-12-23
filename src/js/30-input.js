/* ===== 30-input: إدخال موحّد (لوحة مفاتيح + يد تحكم + لمس متعدد) ===== */
(function () {
  "use strict";
  const HK = window.HK, U = HK.U;

  const KEYMAP = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    Space: "jump", KeyZ: "jump", KeyJ: "attack", KeyX: "attack",
    KeyK: "dash", KeyC: "dash", ShiftLeft: "dash", ShiftRight: "dash",
    KeyL: "cast", KeyV: "cast", KeyF: "cast", KeyE: "interact", Enter: "interact",
    KeyM: "map", Tab: "map",
  };

  const I = (HK.Input = {
    enabled: false,
    held: new Set(), pressed: new Set(), released: new Set(),
    kb: new Set(), touchHeld: new Set(), padHeld: new Set(), padEdges: new Set(), _padPrev: new Set(),
    queue: new Set(), prev: new Set(),
    touchOn: false, _joy: null, _btnPointers: new Map(), _bound: false,

    init() {
      if (this._bound) return;
      this._bound = true;
      window.addEventListener("keydown", (e) => {
        const t = e.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
        const act = KEYMAP[e.code];
        if (!act || !this.enabled) return;
        e.preventDefault();
        if (!this.kb.has(act)) { this.kb.add(act); this.queue.add(act); }
      });
      window.addEventListener("keyup", (e) => {
        const act = KEYMAP[e.code];
        if (!act) return;
        this.kb.delete(act);
      });
      window.addEventListener("blur", () => this.reset());
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.reset(); });
      this._bindTouch();
    },

    reset() {
      this.kb.clear(); this.touchHeld.clear(); this.padHeld.clear(); this.queue.clear(); this.prev.clear(); this.held.clear();
      this._joy = null; this._btnPointers.clear();
      const base = HK.$("stick-base"), knob = HK.$("stick-knob");
      if (base) { base.style.left = ""; base.style.top = ""; }
      if (knob) knob.style.transform = "";
      document.querySelectorAll(".tbtn.pressed").forEach((b) => b.classList.remove("pressed"));
    },

    isTouchDevice() {
      return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    },

    configureTouch(mode) {
      if (mode === "on") this.touchOn = true;
      else if (mode === "off") this.touchOn = false;
      else this.touchOn = this.isTouchDevice();
      document.body.classList.toggle("touch-on", this.touchOn);
      HK.Bus.emit("touch-changed");
    },

    _bindTouch() {
      const stick = HK.$("stick"), base = HK.$("stick-base"), knob = HK.$("stick-knob");
      if (!stick) return;

      const setBase = (rect, clientX, clientY) => {
        const size = base.offsetWidth || 64;
        base.style.left = (clientX - rect.left - size / 2) + "px";
        base.style.top = (clientY - rect.top - size / 2) + "px";
      };
      const applyJoy = (clientX, clientY) => {
        const j = this._joy; if (!j) return;
        let dx = clientX - j.ox, dy = clientY - j.oy;
        const max = j.max;
        const len = Math.hypot(dx, dy);
        if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
        knob.style.transform = "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px))";
        this.touchHeld.delete("left"); this.touchHeld.delete("right"); this.touchHeld.delete("up"); this.touchHeld.delete("down");
        if (dx < -max * 0.34) this.touchHeld.add("left");
        if (dx > max * 0.34) this.touchHeld.add("right");
        if (dy < -max * 0.4) this.touchHeld.add("up");
        if (dy > max * 0.4) this.touchHeld.add("down");
      };
      const endJoy = (e) => {
        const j = this._joy; if (!j || (e && e.pointerId !== j.id)) return;
        this.touchHeld.delete("left"); this.touchHeld.delete("right"); this.touchHeld.delete("up"); this.touchHeld.delete("down");
        base.style.left = ""; base.style.top = "";
        knob.style.transform = "";
        this._joy = null;
      };

      stick.addEventListener("pointerdown", (e) => {
        if (!this.touchOn) return;
        e.preventDefault();
        if (this._joy) return;
        const rect = stick.getBoundingClientRect();
        const size = base.offsetWidth || 64;
        const ox = e.clientX, oy = e.clientY;
        this._joy = { id: e.pointerId, rect, ox, oy, max: size * 0.34 };
        try { stick.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setBase(rect, ox, oy);
        knob.style.transform = "translate(-50%, -50%)";
      });
      stick.addEventListener("pointermove", (e) => {
        if (this._joy && e.pointerId === this._joy.id) { e.preventDefault(); applyJoy(e.clientX, e.clientY); }
      });
      stick.addEventListener("pointerup", endJoy);
      stick.addEventListener("pointercancel", endJoy);
      stick.addEventListener("lostpointercapture", endJoy);

      document.querySelectorAll(".tbtn[data-act]").forEach((btn) => {
        const act = btn.getAttribute("data-act");
        btn.addEventListener("pointerdown", (e) => {
          if (!this.touchOn) return;
          e.preventDefault();
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          this._btnPointers.set(e.pointerId, act);
          this.touchHeld.add(act);
          this.queue.add(act);
          btn.classList.add("pressed");
        });
        const release = (e) => {
          const a = this._btnPointers.get(e.pointerId);
          if (!a) return;
          this._btnPointers.delete(e.pointerId);
          // keep action held if another pointer still holds it
          let still = false;
          for (const v of this._btnPointers.values()) if (v === a) still = true;
          if (!still) this.touchHeld.delete(a);
          btn.classList.remove("pressed");
        };
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("lostpointercapture", release);
        btn.addEventListener("contextmenu", (e) => e.preventDefault());
      });
    },

    _pollPad() {
      const padHeld = new Set(), edges = new Set();
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (const p of pads) if (p && p.connected) { pad = p; break; }
      if (pad) {
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
        if (ax < -0.38) padHeld.add("left");
        if (ax > 0.38) padHeld.add("right");
        if (ay < -0.45) padHeld.add("up");
        if (ay > 0.45) padHeld.add("down");
        const b = (i) => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5));
        const map = {
          0: "jump", 2: "attack", 1: "dash", 5: "dash", 3: "cast", 7: "cast",
          4: "interact", 8: "interact", 9: "pause", 12: "up", 13: "down", 14: "left", 15: "right",
        };
        for (const k in map) if (b(+k)) padHeld.add(map[k]);
        for (const a of padHeld) if (!this._padPrev.has(a)) edges.add(a);
      }
      this._padPrev = new Set(padHeld);
      this.padEdges = edges;
      this.padHeld = new Set([...padHeld].filter((a) => a !== "pause"));
    },

    poll() {
      this._pollPad();
      const queue = new Set(this.queue);
      this.queue.clear();
      if (!this.enabled) {
        this.held = new Set(); this.prev = new Set(); this.pressed = new Set(); this.released = new Set();
        return;
      }
      const nowHeld = new Set();
      for (const a of this.kb) nowHeld.add(a);
      for (const a of this.touchHeld) nowHeld.add(a);
      for (const a of this.padHeld) nowHeld.add(a);
      for (const a of nowHeld) if (!this.prev.has(a)) queue.add(a);
      for (const a of this.padEdges) if (a !== "pause") queue.add(a);
      this.pressed = queue;
      this.released = new Set();
      for (const a of this.prev) if (!nowHeld.has(a)) this.released.add(a);
      this.held = nowHeld;
      this.prev = new Set(nowHeld);
    },
  });
})();
