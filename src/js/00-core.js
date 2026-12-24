/* ===== 00-core: الأساسيات والأدوات ===== */
(function () {
  "use strict";
  const HK = (window.HK = window.HK || {});
  HK.VERSION = "0.3.0";
  HK.W = 480; HK.H = 270; HK.T = 16;

  HK.U = {
    clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    damp(cur, target, lambda, dt) { return cur + (target - cur) * (1 - Math.exp(-lambda * dt)); },
    approach(v, target, delta) {
      if (v < target) return Math.min(v + delta, target);
      if (v > target) return Math.max(v - delta, target);
      return target;
    },
    rand(a = 1, b) { if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    chance(p) { return Math.random() < p; },
    choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    aabb(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; },
    fmtTime(sec) { const m = Math.floor(sec / 60), s = Math.floor(sec % 60); return m + ":" + String(s).padStart(2, "0"); },
  };

  HK.$ = function (id) { return document.getElementById(id); };
  // أعلام العالم (تُحفَظ في حفظ اللاعب)
  HK.Flags = {
    get(k, dflt) { const g = HK.Game; return g && g.flags && g.flags[k] !== undefined ? g.flags[k] : dflt; },
    set(k, v) { if (HK.Game) { HK.Game.flags = HK.Game.flags || {}; HK.Game.flags[k] = v; } },
    has(k) { return !!(HK.Game && HK.Game.flags && HK.Game.flags[k]); },
  };

  HK.Bus = {
    _h: {},
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
    emit(ev, ...args) { (this._h[ev] || []).forEach((fn) => { try { fn(...args); } catch (e) { console.error(e); } }); },
  };
})();
