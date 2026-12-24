// اختبار طرف-لطرف عبر CDP على متصفح Chromium بلا واجهة (Edge/Chrome)
// الاستخدام:  node tools/e2e.mjs smoke|deep|touch|http  [--http] [--url <url>]
//   smoke  : فحص أساسي (عنوان → بدء → حركة → قتال → مقعد → بوابة → إعدادات → متابعة) — يعمل من file://
//   deep   : فحص معمّق (صوت، أعداء، نطّ، أشواك، ضرر، موت/عودة، تصدير/استيراد)
//   touch  : محاكاة هاتف (لمس متعدد، عصا افتراضية، أزرار، تدوير الشاشة)
//   http   : يُشغّل مع --http لفحص PWA (manifest، عامل الخدمة، العمل دون اتصال)
//   --url  : يفحص عنوانًا مباشرًا بدل الخادم المحلي (مثل نسخة GitHub Pages المنشورة)
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";

const BROWSER_CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const EDGE = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!EDGE) { console.error("لم يُعثر على متصفح Chromium. عيّن المسار في المتغير BROWSER_PATH."); process.exit(2); }
const ROOT = path.resolve(import.meta.dirname, "..");
const SHOTS = path.join(ROOT, "tools", "_shots");
fs.mkdirSync(SHOTS, { recursive: true });

const KEYS = {
  ArrowLeft: ["ArrowLeft", 37], ArrowRight: ["ArrowRight", 39], ArrowUp: ["ArrowUp", 38], ArrowDown: ["ArrowDown", 40],
  Space: [" ", 32], KeyW: ["w", 87], KeyA: ["a", 65], KeyS: ["s", 83], KeyD: ["d", 68],
  KeyJ: ["j", 74], KeyK: ["k", 75], KeyL: ["l", 76], KeyE: ["e", 69], KeyP: ["p", 80], Escape: ["Escape", 27],
  KeyM: ["m", 77],
};

class Browser {
  constructor() { this.id = 0; this.pending = new Map(); this.logs = []; this.errors = []; this.requests = []; this.failed = []; }
  async launch({ port = 9333, width = 1280, height = 720, profileName = "hk16-edge-" } = {}) {
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), profileName));
    this.proc = spawn(EDGE, [
      "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
      `--remote-debugging-port=${port}`, `--user-data-dir=${this.profile}`,
      `--window-size=${width},${height}`, "--autoplay-policy=no-user-gesture-required",
      "--hide-scrollbars", "--mute-audio", "about:blank",
    ], { stdio: "ignore" });
    let wsUrl = null;
    for (let i = 0; i < 100; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = list.find((t) => t.type === "page");
        if (page && page.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
      } catch (e) { /* retry */ }
      await sleep(150);
    }
    if (!wsUrl) throw new Error("no CDP target");
    this.ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      } else if (msg.method) this._event(msg);
    };
    for (const d of ["Page", "Runtime", "Log", "Network"]) await this.send(d + ".enable");
    return this;
  }
  _event(msg) {
    const m = msg.method, p = msg.params;
    if (m === "Runtime.consoleAPICalled") {
      const text = p.args.map((a) => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(" ");
      this.logs.push({ type: p.type, text });
      if (p.type === "error") this.errors.push("console.error: " + text);
    } else if (m === "Runtime.exceptionThrown") {
      const d = p.exceptionDetails;
      this.errors.push("exception: " + (d.exception && d.exception.description ? d.exception.description : d.text));
    } else if (m === "Log.entryAdded") {
      if (p.entry.level === "error") this.errors.push("log: " + p.entry.text + " " + (p.entry.url || ""));
    } else if (m === "Network.requestWillBeSent") {
      this.requests.push(p.request.url);
    } else if (m === "Network.loadingFailed") {
      this.failed.push(p.errorText + " " + (p.requestId || ""));
    }
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id; this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
    await sleep(600);
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error("eval failed: " + (d.exception && d.exception.description ? d.exception.description : d.text));
    }
    return r.result.value;
  }
  async waitFor(expr, timeout = 8000, label = "") {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { const v = await this.eval(expr); if (v) return v; } catch (e) { /* retry */ }
      await sleep(80);
    }
    throw new Error("waitFor timeout: " + (label || expr));
  }
  async shot(name) {
    const r = await this.send("Page.captureScreenshot", { format: "png" });
    const file = path.join(SHOTS, name + ".png");
    fs.writeFileSync(file, Buffer.from(r.data, "base64"));
    return file;
  }
  async keyDown(code) { const [key, vk] = KEYS[code]; await this.send("Input.dispatchKeyEvent", { type: "rawKeyDown", code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); }
  async keyUp(code) { const [key, vk] = KEYS[code]; await this.send("Input.dispatchKeyEvent", { type: "keyUp", code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); }
  async tapKey(code, hold = 70) { await this.keyDown(code); await sleep(hold); await this.keyUp(code); }
  async click(x, y, opts = {}) {
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1, ...opts });
    await sleep(40);
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1, ...opts });
  }
  async clickSel(sel) {
    const r = await this.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, hidden: el.offsetParent === null }; })()`);
    if (!r) throw new Error("element not found: " + sel);
    await this.click(r.x, r.y);
    return r;
  }
  async touchStart(points) { await this.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points }); }
  async touchMove(points) { await this.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points }); }
  async touchEnd() { await this.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
  async setViewport(width, height, { mobile = false, touch = false, dpr = 1, landscape = true } = {}) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile, screenOrientation: { type: landscape ? "landscapePrimary" : "portraitPrimary", angle: landscape ? 90 : 0 } });
    await this.send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: 5 });
  }
  async close() {
    try { this.ws.close(); } catch (e) { /* ignore */ }
    try { this.proc.kill(); } catch (e) { /* ignore */ }
    await sleep(300);
    try { fs.rmSync(this.profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

/* ======================= السيناريو ======================= */
const mode = process.argv[2] || "smoke";
const useHttp = process.argv.includes("--http");
const urlArgIdx = process.argv.indexOf("--url");
const customUrl = urlArgIdx >= 0 ? process.argv[urlArgIdx + 1] : null;
let server = null;
let baseUrl = pathToFileURL(path.join(ROOT, "dist", "index.html")).href;

if (useHttp) {
  const http = await import("node:http");
  const DIST = path.join(ROOT, "dist");
  const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml" };
  server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split("?")[0]);
    if (u === "/") u = "/index.html";
    const f = path.join(DIST, u);
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  baseUrl = `http://127.0.0.1:${server.address().port}/index.html`;
}
if (customUrl) baseUrl = customUrl;

const b = new Browser();
await b.launch({ port: 9300 + Math.floor(Math.random() * 400) });
if (mode === "touch") {
  await b.setViewport(844, 390, { mobile: true, touch: true, dpr: 2, landscape: true });
  await b.send("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
}
await b.navigate(baseUrl);
await sleep(900);

const results = [];
const check = (name, cond, detail = "") => { results.push({ name, ok: !!cond, detail }); console.log((cond ? "PASS " : "FAIL ") + name + (detail ? "  [" + detail + "]" : "")); };

try {
  if (mode === "smoke") {
    await b.waitFor("window.HK && HK.Game && HK.Game.state === 'title'", 8000, "title state");
    check("title state", true);
    check("no pack requests before start", b.requests.filter((u) => u.includes(".pack.js")).length === 0, "packs=" + b.requests.filter((u) => u.includes(".pack.js")).length);
    await sleep(500);
    await b.shot("01_title");
    await b.clickSel("#btn-start");
    await b.waitFor("HK.Game.state === 'playing'", 8000, "playing");
    check("started game", true);
    check("packs loaded after start", b.requests.filter((u) => u.includes(".pack.js")).length === 2, "packs=" + b.requests.filter((u) => u.includes(".pack.js")).map((u) => u.split("/").slice(-2).join("/")).join(","));
    await sleep(700);
    await b.shot("02_game");

    const p0 = await b.eval("({x: HK.Game.player.x, y: HK.Game.player.y, room: HK.Game.roomId, area: HK.Game.areaId, enemies: HK.Game.enemies.length, masks: HK.Game.player.masks})");
    check("spawn info", p0.room === "town" && p0.area === "area.dirtmouth" && p0.enemies === 1, JSON.stringify(p0));

    // حركة يمين
    await b.keyDown("ArrowRight"); await sleep(600); await b.keyUp("ArrowRight"); await sleep(100);
    const p1 = await b.eval("({x: HK.Game.player.x, fx: HK.Gfx.cam.x})");
    check("moves right", p1.x > p0.x + 40, `dx=${(p1.x - p0.x).toFixed(1)} cam=${p1.fx.toFixed(1)}`);

    // قفز
    await b.keyDown("Space"); await sleep(120);
    const pj = await b.eval("({y: HK.Game.player.y, vy: HK.Game.player.vy, ground: HK.Game.player.onGround, anim: HK.Game.player.anim})");
    await b.keyUp("Space");
    check("jump leaves ground", pj.y < p0.y - 8 && !pj.ground, JSON.stringify(pj));
    await sleep(600);
    const pl = await b.eval("({ground: HK.Game.player.onGround, y: HK.Game.player.y})");
    check("lands back", pl.ground === true, JSON.stringify(pl));

    // اندفاع
    const xBeforeDash = await b.eval("HK.Game.player.x");
    await b.tapKey("KeyK", 60); await sleep(120);
    const dash = await b.eval("({dashTimer: HK.Game.player.dashTimer, dashCd: HK.Game.player.dashCd, x: HK.Game.player.x})");
    check("dash triggers", dash.dashCd > 0, JSON.stringify(dash));

    // ضربة
    await b.tapKey("KeyJ", 50); await sleep(60);
    const atk = await b.eval("({attackTimer: HK.Game.player.attackTimer, slashTimer: HK.Game.player.slashTimer, slashDir: HK.Game.player.slashDir})");
    check("attack triggers", atk.slashTimer > 0, JSON.stringify(atk));
    await b.shot("03_attack");

    // انتقل إلى ساحة التدريب لاختبار القتال على الزواحف (نفس إحداثيات المرحلة الأولى)
    await b.eval("HK.Game.enterRoom('area.test', 'test_hall', 'default', { banner: false })");
    await b.waitFor("HK.Game.areaId === 'area.test' && !HK.Game.busy", 9000, "training hall");
    await sleep(400);

    // هجوم بالسيف على عدو قريب
    await b.eval("(() => { const g = HK.Game, e = g.enemies.find(e => e.type === 'crawler' && e.alive); g.player.x = e.x - 14; g.player.y = e.y + e.h - g.player.h; g.player.vy = 0; g.player.facing = 1; g.player.placeAt ? 0 : 0; e.dir = 1; })()");
    await sleep(100);
    const before = await b.eval("(() => { const e = HK.Game.enemies.find(e => e.type === 'crawler' && e.alive); return e ? { hp: e.hp, x: e.x, y: e.y, px: HK.Game.player.x, py: HK.Game.player.y } : null; })()");
    await b.tapKey("KeyJ", 50); await sleep(180);
    const after = await b.eval("(() => { const e = HK.Game.enemies.slice().sort((a,b) => Math.abs(a.x - HK.Game.player.x) - Math.abs(b.x - HK.Game.player.x))[0]; return { hp: e.hp, alive: e.alive, soul: HK.Game.player.soul }; })()");
    check("slash damages enemy", after.soul > 0 || after.hp < 10, JSON.stringify({ before, after }));
    await b.shot("04_combat");

    // لافتة + حوار
    await b.eval("(() => { const g = HK.Game, sg = g.room.def.signs[0]; g.player.placeAt((sg.col + 0.5) * 16, (sg.row + 1) * 16); })()");
    await sleep(150);
    const promptShown = await b.eval("!document.getElementById('prompt').classList.contains('hidden') && document.getElementById('prompt').textContent");
    check("sign prompt shows", !!promptShown, String(promptShown));
    await b.tapKey("KeyE", 50); await sleep(200);
    const dlg = await b.eval("({open: HK.Game.dialogOpen, hidden: document.getElementById('dialog').classList.contains('hidden'), len: document.getElementById('dialog-text').textContent.length})");
    check("dialog opens", dlg.open && !dlg.hidden && dlg.len > 30, JSON.stringify(dlg));
    await b.shot("05_dialog");
    await b.tapKey("KeyE", 50); await sleep(150);
    const dlg2 = await b.eval("HK.Game.dialogOpen");
    check("dialog closes", dlg2 === false);

    // المقعد: حفظ وشفاء
    await b.eval("(() => { const g = HK.Game, bn = g.room.def.bench; g.player.masks = 2; g.player.soul = 40; g.player.placeAt((bn.col + 0.5) * 16, (bn.row + 1) * 16); })()");
    await sleep(150);
    await b.tapKey("KeyE", 50); await sleep(250);
    const bench = await b.eval("({masks: HK.Game.player.masks, save: JSON.parse(localStorage.getItem('hk16.save.v1') || 'null'), toast: document.getElementById('toast').textContent})");
    check("bench heals", bench.masks === 5, JSON.stringify({ masks: bench.masks, toast: bench.toast }));
    check("bench saves", !!(bench.save && bench.save.area === 'area.test' && bench.save.bench && bench.save.bench.spawn === 'bench'), JSON.stringify(bench.save && { area: bench.save.area, room: bench.save.room, bench: bench.save.bench }));

    // التركيز: استهلاك 33 روح وشفاء قناع
    await b.eval("(() => { const g = HK.Game, p = g.player; p.masks = 3; p.soul = 66; p.invuln = 0; })()");
    await b.keyDown("KeyL"); await sleep(1500); await b.keyUp("KeyL"); await sleep(150);
    const focus = await b.eval("({masks: HK.Game.player.masks, soul: HK.Game.player.soul, focusing: HK.Game.player.focusing})");
    check("focus heals a mask with 33 soul", focus.masks === 4 && focus.soul === 33, JSON.stringify(focus));

    // التعويذة: نقرة قصيرة مع 40 روح
    await b.eval("(() => { const p = HK.Game.player; p.soul = 40; p.spellCd = 0; p.hurtTimer = 0; })()");
    await b.tapKey("KeyL", 60); await sleep(250);
    const spell = await b.eval("({soul: HK.Game.player.soul, proj: HK.Game.projectiles.length})");
    check("spell cast consumes 33 soul and spawns projectile", spell.soul === 7 && spell.proj >= 1, JSON.stringify(spell));
    await b.shot("06_spell");

    // البوابات: ساحة التدريب ← ديرتموث ← طريق البئر ← مفترق الطرق (تحميل كسول)
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[0]; g.projectiles = []; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200);
    const gprompt = await b.eval("document.getElementById('prompt').textContent");
    check("gate prompt shows", gprompt.includes("المرور"), gprompt);
    const packsBefore = b.requests.filter((u) => u.includes(".pack.js")).length;
    await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.dirtmouth' && HK.Game.roomId === 'town' && !HK.Game.transitioning && !HK.Game.busy", 9000, "dirt town loaded");
    await sleep(700);
    const gp = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, px: HK.Game.player.x, masks: HK.Game.player.masks, hasDirt: HK.PackManager.has('area.dirtmouth'), hasTest: HK.PackManager.has('area.test'), save: JSON.parse(localStorage.getItem('hk16.save.v1')).area, enemies: HK.Game.enemies.length})");
    check("gate transitions to dirt town (test released)", gp.area === "area.dirtmouth" && gp.room === "town" && gp.hasDirt && !gp.hasTest, JSON.stringify(gp));
    const packsMid = b.requests.filter((u) => u.includes(".pack.js")).length;
    check("dirt pack data cached (images reloaded, no refetch)", packsMid === packsBefore, `${packsBefore} -> ${packsMid}`);
    check("gate autosaves v2", gp.save === "area.dirtmouth");
    await b.shot("07_greenpath");

    // بوابة طريق البئر ثم النزول إلى مفترق الطرق
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[1]; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'road' && !HK.Game.transitioning && !HK.Game.busy", 9000, "road loaded");
    await sleep(400);
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[1]; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.crossroads' && HK.Game.roomId === 'hub' && !HK.Game.transitioning && !HK.Game.busy", 9000, "crossroads loaded");
    await sleep(600);
    const cross = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, hasCross: HK.PackManager.has('area.crossroads'), hasDirt: HK.PackManager.has('area.dirtmouth'), enemies: HK.Game.enemies.length})");
    check("gate transitions to crossroads hub", cross.area === "area.crossroads" && cross.room === "hub" && cross.hasCross && !cross.hasDirt && cross.enemies === 7, JSON.stringify(cross));
    const packsAfter = b.requests.filter((u) => u.includes(".pack.js")).length;
    check("crossroads pack lazy-loaded on demand", packsAfter === packsMid + 1, `${packsMid} -> ${packsAfter}`);

    // البوابة الخلفية: المفترق ← طريق البئر
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[0]; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.dirtmouth' && HK.Game.roomId === 'road' && !HK.Game.transitioning && !HK.Game.busy", 9000, "back to road");
    await sleep(500);
    const back = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, spawn: HK.Game.currentSpawn, x: HK.Game.player.x})");
    check("gate returns to road via from_cross", back.area === "area.dirtmouth" && back.room === "road" && back.spawn === "from_cross" && back.x > 400, JSON.stringify(back));
    check("dirt pack reloaded after release", await b.eval("HK.PackManager.has('area.dirtmouth')"));

    // الإيقاف المؤقت
    await b.tapKey("Escape", 50); await sleep(250);
    const paused = await b.eval("({state: HK.Game.state, hidden: document.getElementById('screen-pause').classList.contains('hidden')})");
    check("escape pauses", paused.state === "paused" && !paused.hidden, JSON.stringify(paused));
    await b.shot("08_pause");
    await b.tapKey("Escape", 50); await sleep(200);
    check("escape resumes", (await b.eval("HK.Game.state")) === "playing");

    // التصدير/الاستيراد عبر الدوال مباشرة
    const exportTest = await b.eval("JSON.stringify(HK.Game.buildSave())");
    check("buildSave valid", await b.eval(`HK.Save.validate(JSON.parse(${JSON.stringify(exportTest)}))`));

    // إعدادات
    await b.tapKey("Escape", 50); await sleep(200);
    await b.clickSel("#btn-pause-settings"); await sleep(250);
    const setOpen = await b.eval("!document.getElementById('screen-settings').classList.contains('hidden')");
    check("settings opens from pause", setOpen);
    await b.eval("(() => { const el = document.getElementById('set-music'); el.value = 40; el.dispatchEvent(new Event('input', { bubbles: true })); const c = document.getElementById('set-crt'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await sleep(150);
    const settings = await b.eval("({music: HK.Settings.data.music, crt: HK.Settings.data.crt, stored: JSON.parse(localStorage.getItem('hk16.settings.v1')).music, crtClass: document.body.classList.contains('crt-on')})");
    check("settings persisted & applied", settings.music === 40 && settings.stored === 40 && settings.crt === true && settings.crtClass, JSON.stringify(settings));
    await b.shot("09_settings");
    await b.clickSel("#btn-settings-close"); await sleep(150);
    // استعادة الإعدادات
    await b.eval("(() => { HK.Settings.data.music = 70; HK.Settings.data.crt = false; HK.Settings.apply(); HK.Settings.save(); })()");

    // الخروج للقائمة ثم المتابعة
    await b.clickSel("#btn-quit"); await sleep(500);
    const title2 = await b.eval("({state: HK.Game.state, contDisabled: document.getElementById('btn-continue').disabled, titleShown: !document.getElementById('screen-title').classList.contains('hidden'), hasDirt: HK.PackManager.has('area.dirtmouth')})");
    check("quit to title releases pack & enables continue", title2.state === "title" && !title2.contDisabled && title2.titleShown && !title2.hasDirt, JSON.stringify(title2));
    await b.shot("10_title_continue");
    await b.clickSel("#btn-continue");
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy", 9000, "continued");
    await sleep(400);
    const cont = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, spawn: HK.Game.currentSpawn, x: HK.Game.player.x, masks: HK.Game.player.masks})");
    check("continue restores saved location", cont.area === "area.dirtmouth" && cont.room === "road" && cont.x > 400, JSON.stringify(cont));

    console.log("\n--- console logs (important) ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|SW|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }

  if (mode === "deep") {
    const dlDir = path.join(SHOTS, "downloads");
    fs.rmSync(dlDir, { recursive: true, force: true }); fs.mkdirSync(dlDir, { recursive: true });
    await b.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: dlDir });

    // بدء لعبة جديدة
    await b.waitFor("window.HK && HK.Game.state === 'title'", 8000);
    await b.eval("document.getElementById('btn-start').click()");
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy", 9000);
    await sleep(900);

    // ===== الصوت =====
    await b.waitFor("HK.Audio.ready && HK.Audio.ctx && HK.Audio.ctx.state === 'running'", 5000, "audio running");
    const au = await b.eval("({ready: HK.Audio.ready, state: HK.Audio.ctx && HK.Audio.ctx.state, cur: HK.Audio.currentId, active: HK.Audio.active.map(s => s.id + (s.fading ? ':fade' : '')), step: HK.Audio.active.filter(s=>!s.fading).map(s=>s.step)})");
    await sleep(300);
    const s0 = await b.eval("({step: (HK.Audio.active.find(s => !s.fading) || { step: -1 }).step, ct: HK.Audio.ctx.currentTime})");
    await sleep(900);
    const au2 = await b.eval("({active: HK.Audio.active.map(s => s.id + (s.fading ? ':fade' : '')), step: HK.Audio.active.filter(s=>!s.fading).map(s=>s.step), ct: HK.Audio.ctx.currentTime, musicGain: HK.Audio.musicBus && HK.Audio.musicBus.gain.value})");
    check("audio unlocked & context running", au.ready && au.state === "running", JSON.stringify({ ready: au.ready, state: au.state }));
    const advanced = au2.step[0] !== s0.step || (s0.step === 0 && au2.step[0] > 0);
    check("town track active and sequencing", au2.active.includes("town") && !au2.active.includes("menu:fade") && au2.ct > s0.ct + 0.5 && advanced, JSON.stringify({ s0, active: au2.active, step: au2.step, ct: au2.ct }));

    // انتقل إلى ساحة التدريب لبقية اختبارات القتال (إحداثيات المرحلة الأولى)
    await b.eval("HK.Game.enterRoom('area.test', 'test_hall', 'default', { banner: false })");
    await b.waitFor("HK.Game.areaId === 'area.test' && !HK.Game.busy", 9000, "training hall deep");
    await sleep(400);

    // ===== WASD + اتجاهات الضربة =====
    await b.eval("(() => { const g = HK.Game; g.enemies.forEach(e => { e.alive = false; e.respawnTimer = 0; }); g.player.placeAt(18 * 16 + 8, 20 * 16); })()");
    await sleep(120);
    const xw0 = await b.eval("HK.Game.player.x");
    await b.keyDown("KeyD"); await sleep(350); await b.keyUp("KeyD"); await sleep(80);
    const xw1 = await b.eval("HK.Game.player.x");
    check("WASD D moves right", xw1 > xw0 + 25, `${xw0.toFixed(1)} -> ${xw1.toFixed(1)}`);
    await b.keyDown("KeyA"); await sleep(300); await b.keyUp("KeyA"); await sleep(80);
    const xw2 = await b.eval("HK.Game.player.x");
    check("WASD A moves left", xw2 < xw1 - 20, `${xw1.toFixed(1)} -> ${xw2.toFixed(1)}`);

    // ضربة لأعلى
    await b.keyDown("ArrowUp"); await sleep(50); await b.tapKey("KeyJ", 50); await sleep(50);
    const upDir = await b.eval("HK.Game.player.slashDir");
    await b.shot("d01_up_slash");
    await b.keyUp("ArrowUp"); await sleep(400);
    check("up attack direction", upDir === "up", upDir);

    // ===== الأعداء: قتل، جيو، إعادة ظهور =====
    const setupSlash = async (fresh) => b.eval(`(() => { const g = HK.Game, p = g.player; g.room.def.respawnEnemies = 0.6; const e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); ${fresh ? "e.reset(); e.dir = 1;" : "e.x = e.home.x; e.y = e.home.y; e.dir = 1;"} p.placeAt(e.x - 15, e.y + e.h); p.facing = 1; p.invuln = 5; p.hurtTimer = 0; p.attackCd = 0; p.masks = 5; return { hp: e.hp, x: e.x, px: p.x }; })()`);
    await b.eval("HK.Game.room.def.respawnEnemies = 0.6; HK.Game.player.soul = 0; HK.Game.player.geo = 0;");
    await setupSlash(true);
    await b.tapKey("KeyJ", 50); await sleep(420);
    const hit1 = await b.eval("(() => { const g = HK.Game, e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); return { hp: e.hp, soul: g.player.soul, alive: e.alive }; })()");
    await setupSlash(false);
    await b.tapKey("KeyJ", 50); await sleep(220);
    const kill = await b.eval("(() => { const g = HK.Game; const e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); return { alive: e.alive, hp: e.hp, respawn: e.respawnTimer, pickups: g.pickups.length, geo: g.player.geo, soul: g.player.soul }; })()");
    check("two slashes kill crawler & spawn geo", hit1.hp === 5 && !kill.alive && kill.pickups + kill.geo >= 2 && kill.soul >= 22, JSON.stringify({ hit1, kill }));
    await sleep(1000);
    const geoGot = await b.eval("({geo: HK.Game.player.geo, pickups: HK.Game.pickups.filter(p=>!p.collected).length})");
    check("geo pickups collected", geoGot.geo >= 2, JSON.stringify(geoGot));
    const respawned = await b.eval("(() => { const e = HK.Game.enemies.find(e => e.type === 'crawler' && e.home.x < 320); return { alive: e.alive, hp: e.hp }; })()");
    check("enemy respawns after timer", respawned.alive && respawned.hp === 10, JSON.stringify(respawned));

    // ===== الطنّان يتحرك =====
    const fl0 = await b.eval("(() => { const f = HK.Game.enemies.find(e => e.type === 'flyer'); f.reset(); return { x: f.x, y: f.y }; })()");
    await sleep(450);
    const fl1 = await b.eval("(() => { const f = HK.Game.enemies.find(e => e.type === 'flyer'); return { x: f.x, y: f.y, alive: f.alive }; })()");
    check("flyer patrols & bobs", fl1.x !== fl0.x && fl1.y !== fl0.y, JSON.stringify({ fl0, fl1 }));

    // ===== النطّ على عدو =====
    // نوقف الطنانات والأعداء الآخرين مؤقتًا لبيئة مضبوطة
    const prePogo = await b.eval("(() => { const g = HK.Game; const e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); e.reset(); e.dir = 1; g.player.placeAt(e.x + e.w / 2, e.y - 20); g.player.facing = 1; g.player.vy = 0; g.player.attackCd = 0; g.player.airDash = false; g.player.invuln = 0; g.player.masks = 5; g._pogoTestEnemy = e; return { px: g.player.x, py: g.player.y, pb: g.player.bottom, ex: e.x, ey: e.y, eh: e.h, hp: e.hp }; })()");
    await b.keyDown("ArrowDown"); await sleep(20); await b.keyDown("KeyJ"); await sleep(40); await b.keyUp("KeyJ"); await sleep(45);
    const pogo = await b.eval("(() => { const g = HK.Game, e = g._pogoTestEnemy, p = g.player; return { vy: p.vy, airDash: p.airDash, dir: p.attackDir, hp: e.hp, alive: e.alive, masks: p.masks, bottom: p.bottom }; })()");
    await b.shot("d02_pogo");
    await b.keyUp("ArrowDown");
    check("down-slash pogo bounces off enemy", pogo.dir === "down" && pogo.vy < -120 && pogo.hp === 5 && pogo.airDash === true, JSON.stringify({ prePogo, pogo }));
    await sleep(500);

    // ===== النطّ على الأشواك =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.placeAt(37 * 16 + 8, 20 * 16 - 24); p.vy = 0; p.vx = 0; p.attackCd = 0; p.invuln = 0; p.masks = 5; p.airDash = false; })()");
    await b.keyDown("ArrowDown"); await b.keyDown("KeyJ"); await sleep(50); await b.keyUp("KeyJ"); await sleep(50);
    const sp = await b.eval("({vy: HK.Game.player.vy, masks: HK.Game.player.masks, dir: HK.Game.player.slashDir, airDash: HK.Game.player.airDash, bottom: HK.Game.player.bottom, invuln: HK.Game.player.invuln})");
    await b.keyUp("ArrowDown");
    check("down-slash pogo on spikes (no damage)", sp.dir === "down" && sp.airDash === true && sp.masks === 5 && sp.invuln === 0 && sp.bottom < 318, JSON.stringify(sp));
    await sleep(600);

    // ===== ضرر الأشواك =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.placeAt(37 * 16 + 8, 20 * 16); p.masks = 5; p.invuln = 0; p.hurtTimer = 0; p.vy = 0; p.vx = 0; p.lastSafe.x = 34 * 16; p.lastSafe.y = 20 * 16 - p.h; p.dashTimer = 0; })()");
    // نضعه داخل الأشواك مباشرة (المنطقة الخطرة تبدأ من +5px تحت السطح)
    await b.eval("(() => { const p = HK.Game.player; p.y = 20 * 16 + 6 - p.h; p.vy = 0; })()");
    await sleep(120);
    const spikeHurt = await b.eval("({masks: HK.Game.player.masks, x: HK.Game.player.x, invuln: HK.Game.player.invuln, flashes: HK.Game.flash})");
    check("spikes damage & teleport to last safe spot", spikeHurt.masks === 4 && Math.abs(spikeHurt.x - 34 * 16) < 2 && spikeHurt.invuln > 0.5, JSON.stringify(spikeHurt));

    // ===== ضرر العدو + المناعة المؤقتة =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.placeAt(20 * 16 + 8, 20 * 16); p.masks = 5; p.invuln = 0; p.hurtTimer = 0; })()");
    await sleep(60);
    await b.eval("(() => { const g = HK.Game, p = g.player, e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); e.reset(); p.x = e.x - 1; p.y = e.y + e.h - p.h; p.invuln = 0; p.hurtTimer = 0; })()");
    await sleep(90);
    const hurt1 = await b.eval("({masks: HK.Game.player.masks, invuln: HK.Game.player.invuln, hurtTimer: HK.Game.player.hurtTimer, vy: HK.Game.player.vy})");
    await sleep(120);
    const hurt2 = await b.eval("({masks: HK.Game.player.masks, invuln: HK.Game.player.invuln})");
    check("enemy contact hurts once with i-frames", hurt1.masks === 4 && hurt1.invuln > 0.5 && hurt2.masks === 4, JSON.stringify({ hurt1, hurt2 }));
    await sleep(1500);

    // ===== تعويذة تصيب عدوًا =====
    await b.eval("(() => { const g = HK.Game, p = g.player, e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); e.reset(); e.dir = 1; p.placeAt(e.x - 24, e.y + e.h); p.facing = 1; p.soul = 60; p.spellCd = 0; p.hurtTimer = 0; p.invuln = 5; p.attackCd = 0; p.masks = 5; })()");
    await sleep(60);
    const preSpell = await b.eval("(() => { const g = HK.Game, p = g.player, e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); return { ground: p.onGround, px: p.x, pb: p.bottom, ex: e.x, ey: e.y, eh: e.h, hp: e.hp }; })()");
    await b.tapKey("KeyL", 60); await sleep(450);
    const spellHit = await b.eval("(() => { const g = HK.Game, e = g.enemies.find(e => e.type === 'crawler' && e.home.x < 320); return { alive: e.alive, hp: e.hp, soul: g.player.soul, proj: g.projectiles.length }; })()");
    check("Vengeful Spirit hits & kills crawler", spellHit.soul === 27 && spellHit.alive === false && spellHit.hp === 0, JSON.stringify({ preSpell, spellHit }));

    // ===== حفظ عند المقعد ثم الموت في غرينباث والعودة =====
    await b.eval("(() => { const g = HK.Game, bn = g.room.def.bench; g.player.placeAt((bn.col + 0.5) * 16, (bn.row + 1) * 16); g.player.masks = 2; })()");
    await sleep(150); await b.tapKey("KeyE", 50); await sleep(250);
    const benchOk = await b.eval("HK.Game.benchCheckpoint && HK.Game.benchCheckpoint.spawn === 'bench' && HK.Game.player.masks === 5");
    check("bench checkpoint set", benchOk === true);
    // اذهب إلى غرينباث (مباشرة — اختبار الموت والعودة للمقعد)
    await b.eval("HK.Game.enterRoom('area.greenpath', 'grove', 'from_entry', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.greenpath' && !HK.Game.transitioning && !HK.Game.busy", 9000, "greenpath for death test");
    await sleep(400);
    const groveAudio = await b.eval("({cur: HK.Audio.currentId, active: HK.Audio.active.map(s => s.id + (s.fading ? ':fade' : ''))})");
    check("music switches to grove", groveAudio.cur === "grove" && groveAudio.active.includes("grove"), JSON.stringify(groveAudio));
    await b.eval("(() => { const g = HK.Game, p = g.player; p.geo = 42; p.masks = 1; p.soul = 33; p.invuln = 0; p.hurtTimer = 0; p.takeDamage(1, p.cx + 5); })()");
    await sleep(250);
    const dying = await b.eval("({dead: HK.Game.player.dead, deathShown: !document.getElementById('death').classList.contains('hidden')})");
    check("death overlay shows", dying.dead && dying.deathShown, JSON.stringify(dying));
    await b.shot("d03_death");
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy && HK.Game.player && !HK.Game.player.dead && HK.Game.areaId === 'area.test'", 9000, "respawn at bench");
    await sleep(400);
    const resp = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, spawn: HK.Game.currentSpawn, x: HK.Game.player.x, masks: HK.Game.player.masks, soul: HK.Game.player.soul, geo: HK.Game.player.geo, invuln: HK.Game.player.invuln, deathHidden: document.getElementById('death').classList.contains('hidden'), hasGreen: HK.PackManager.has('area.greenpath')})");
    check("respawn at bench in test_hall (full masks, 0 soul, geo kept)", resp.area === "area.test" && resp.spawn === "bench" && Math.abs(resp.x - 120) < 8 && resp.masks === 5 && resp.soul === 0 && resp.geo === 42 && resp.deathHidden && !resp.hasGreen, JSON.stringify(resp));
    await b.shot("d04_respawn");

    // ===== الإيقاف بـ P + خفض الصوت =====
    await b.tapKey("KeyP", 50);
    await b.waitFor("HK.Game.state === 'paused'", 1500, "pause via P");
    await sleep(120);
    const pauseP = await b.eval("({state: HK.Game.state, duck: HK.Audio.duckFactor})");
    check("P pauses & ducks music", pauseP.state === "paused" && pauseP.duck < 0.5, JSON.stringify(pauseP));
    let resumed = false;
    for (let i = 0; i < 3 && !resumed; i++) {
      await b.tapKey("KeyP", 50);
      resumed = await b.waitFor("HK.Game.state === 'playing'", 700, "resume via P").then(() => true).catch(() => false);
    }
    check("P resumes", resumed);

    // ===== تصدير الحفظ من الواجهة =====
    await b.eval("HK.Game.player.geo = 123; HK.Game.player.soul = 22;");
    await b.tapKey("Escape", 50);
    await b.waitFor("HK.Game.state === 'paused' && !document.getElementById('screen-pause').classList.contains('hidden')", 1500, "pause menu via Escape");
    await sleep(200);
    await b.clickSel("#btn-export");
    let exported = null;
    for (let i = 0; i < 40; i++) {
      const files = fs.readdirSync(dlDir).filter((f) => f.endsWith(".json"));
      if (files.length) { exported = path.join(dlDir, files[0]); break; }
      await sleep(120);
    }
    check("export downloads a JSON save file", !!exported, exported ? path.basename(exported) : "none");
    let expObj = null;
    if (exported) { expObj = JSON.parse(fs.readFileSync(exported, "utf8")); check("exported save contains live state", expObj.geo === 123 && expObj.soul === 22 && expObj.area === "area.test", JSON.stringify({ geo: expObj.geo, soul: expObj.soul, area: expObj.area, bench: expObj.bench })); }

    // ===== استيراد حفظ معدّل عبر حقل الملفات =====
    const importPath = path.join(dlDir, "import-me.json");
    const importObj = {
      game: "hollow16", v: 1, savedAt: Date.now(), playTime: 321,
      area: "area.greenpath", room: "grove", spawn: "from_test",
      masks: 3, maxMasks: 5, soul: 44, geo: 777,
      bench: { area: "area.test", room: "test_hall", spawn: "bench" },
    };
    fs.writeFileSync(importPath, JSON.stringify(importObj), "utf8");
    await b.send("DOM.enable"); await b.send("DOM.getDocument", { depth: -1 });
    const doc = await b.send("DOM.getDocument", { depth: -1 });
    const q = await b.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#import-file" });
    await b.send("DOM.setFileInputFiles", { files: [importPath], nodeId: q.nodeId });
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy && HK.Game.areaId === 'area.greenpath' && !HK.Game.transitioning", 9000, "import applied");
    await sleep(600);
    const imp = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, masks: HK.Game.player.masks, soul: HK.Game.player.soul, geo: HK.Game.player.geo, playTime: Math.round(HK.Game.playTime), bench: HK.Game.benchCheckpoint, saved: JSON.parse(localStorage.getItem('hk16.save.v1')).geo, pauseHidden: document.getElementById('screen-pause').classList.contains('hidden')})");
    check("import applies stats & location", imp.area === "area.greenpath" && imp.room === "grove" && imp.masks === 3 && imp.soul === 44 && imp.geo === 777 && imp.bench.area === "area.test" && imp.bench.spawn === "bench" && imp.saved === 777 && imp.pauseHidden, JSON.stringify(imp));
    await b.shot("d05_imported");

    // ===== رفض ملف غير صالح =====
    const badPath = path.join(dlDir, "bad.json");
    fs.writeFileSync(badPath, JSON.stringify({ hello: "world" }), "utf8");
    const doc2 = await b.send("DOM.getDocument", { depth: -1 });
    const q2 = await b.send("DOM.querySelector", { nodeId: doc2.root.nodeId, selector: "#import-file" });
    await b.send("DOM.setFileInputFiles", { files: [badPath], nodeId: q2.nodeId });
    await sleep(500);
    const bad = await b.eval("({area: HK.Game.areaId, toast: document.getElementById('toast').textContent, toastShown: !document.getElementById('toast').classList.contains('hidden'), state: HK.Game.state})");
    check("invalid import rejected with toast", bad.area === "area.greenpath" && bad.state === "playing" && bad.toastShown && bad.toast.includes("غير صالح"), JSON.stringify(bad));

    console.log("\n--- console logs (important) ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|SW|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }

  if (mode === "p2") {
    await b.waitFor("window.HK && HK.Game.state === 'title'", 8000);
    await b.clickSel("#btn-start");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.dirtmouth' && !HK.Game.busy", 9000, "p2 start dirt");
    await sleep(600);
    await b.eval("HK.Game.player.geo = 500; HK.Game.player.masks = HK.Game.player.maxMasks;");

    // حوار NPC متعدد الأسطر (الشيخ)
    await b.eval("(() => { const g = HK.Game, n = g.room.def.npcs.find(x => x.id === 'elder'); g.player.placeAt((n.col + 0.5) * 16, (n.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50); await sleep(200);
    let dlg = await b.eval("({open: HK.Game.dialogOpen, text: document.getElementById('dialog-text').textContent})");
    check("NPC dialog opens with elder line 1", dlg.open && dlg.text.includes("ديرتموث"), JSON.stringify({ open: dlg.open, t: dlg.text.slice(0, 40) }));
    await b.tapKey("KeyE", 50); await sleep(150);
    dlg = await b.eval("({open: HK.Game.dialogOpen, text: document.getElementById('dialog-text').textContent})");
    check("NPC dialog advances to line 2", dlg.open && dlg.text.includes("مفترق"), JSON.stringify({ open: dlg.open, t: dlg.text.slice(0, 40) }));
    await b.tapKey("KeyE", 50); await sleep(120);
    await b.tapKey("KeyE", 50); await sleep(150);
    check("NPC dialog closes after last line", (await b.eval("HK.Game.dialogOpen")) === false);

    // متجر سلي: شراء صائد الروح
    await b.eval("(() => { const g = HK.Game, n = g.room.def.npcs.find(x => x.id === 'sly'); g.player.placeAt((n.col + 0.5) * 16, (n.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50); await sleep(300);
    const shop = await b.eval("({open: HK.Game.shopOpen, shown: !document.getElementById('screen-shop').classList.contains('hidden'), items: document.querySelectorAll('#shop-items .shop-item').length})");
    check("shop opens at Sly", shop.open && shop.shown && shop.items >= 2, JSON.stringify(shop));
    await b.eval("(() => { const btns = document.querySelectorAll('#shop-items .shop-item button'); btns[0].click(); })()");
    await sleep(250);
    const bought = await b.eval("({owned: HK.Game.charmOwned, geo: HK.Game.player.geo})");
    check("buying Soul Catcher charm", bought.owned.includes("soul_catcher") && bought.geo === 400, JSON.stringify(bought));
    await b.clickSel("#btn-shop-close"); await sleep(200);
    check("shop closes", (await b.eval("HK.Game.shopOpen")) === false);

    // تجهيز التميمة من شاشة الإيقاف
    await b.tapKey("Escape", 50); await sleep(250);
    await b.clickSel("#btn-charms"); await sleep(300);
    const charmsShown = await b.eval("!document.getElementById('screen-charms').classList.contains('hidden')");
    check("charms screen opens from pause", charmsShown === true);
    await b.eval("document.querySelector('[data-charm=\"soul_catcher\"]').click()");
    await sleep(200);
    const eq = await b.eval("({equipped: HK.Game.charmEquipped, soulGain: HK.Game.player.mods.soulGain, slots: HK.Charms.slotsUsed()})");
    check("equipping Soul Catcher modifies soul gain", eq.equipped.includes("soul_catcher") && eq.soulGain === 14 && eq.slots === 2, JSON.stringify(eq));
    await b.clickSel("#btn-charms-close"); await sleep(200);
    await b.clickSel("#btn-resume"); await sleep(250);
    check("resume after charms", (await b.eval("HK.Game.state")) === "playing");

    // الخريطة بمفتاح M
    await b.tapKey("KeyM", 60); await sleep(300);
    const mapSt = await b.eval("({open: HK.Game.mapOpen, shown: !document.getElementById('screen-map').classList.contains('hidden'), hasTown: document.getElementById('map-content').textContent.includes('ديرتموث')})");
    check("map opens with M and shows Dirtmouth", mapSt.open && mapSt.shown && mapSt.hasTown, JSON.stringify(mapSt));
    await b.tapKey("KeyM", 60); await sleep(200);
    check("map closes with M", (await b.eval("HK.Game.mapOpen")) === false);

    // يرقة قابلة للجمع (كهف اليرقات)
    await b.eval("HK.Game.enterRoom('area.crossroads', 'west', 'from_hub', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'west' && !HK.Game.busy", 9000, "west grub cave");
    await sleep(400);
    await b.eval("(() => { const g = HK.Game, pk = g.room.def.pickups.find(x => x.id === 'grub_west1'); g.player.placeAt((pk.col + 0.5) * 16, (pk.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50); await sleep(250);
    const grub = await b.eval("({flag: !!HK.Game.flags['grub_grub_west1'], count: HK.NPC.grubCount(), dlg: document.getElementById('dialog-text').textContent})");
    check("grub rescued & counted", grub.flag && grub.count >= 1 && grub.dlg.includes("يرقة"), JSON.stringify(grub));

    // زعيم: الفارس الزائف (قفل ساحة + شريط صحة + هزيمة)
    await b.eval("HK.Game.dialogOpen && HK.Game.closeDialog(); HK.Game.enterRoom('area.crossroads', 'false_arena', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'false_arena' && HK.Game.bossActive && HK.Game.bossActive.alive && !HK.Game.busy", 9000, "false knight arena");
    await sleep(500);
    const bossSt = await b.eval("({barShown: !document.getElementById('bossbar').classList.contains('hidden'), name: document.getElementById('boss-name').textContent, hp: HK.Game.bossActive.hp})");
    check("boss bar shows False Knight", bossSt.barShown && bossSt.name.includes("الفارس الزائف") && bossSt.hp === 95, JSON.stringify(bossSt));
    await b.eval("(() => { const g = HK.Game, b = g.bossActive; b.hp = 5; const p = g.player; p.placeAt(b.x - 20, b.y + b.h); p.facing = 1; p.invuln = 5; p.attackCd = 0; })()");
    await sleep(120);
    await b.tapKey("KeyJ", 50); await sleep(300);
    await b.eval("(() => { const g = HK.Game, b = g.enemies.find(e => e.isBoss); if (b && b.alive) b.takeDamage(99, 1, g.player); })()");
    await sleep(350);
    const bossAfter = await b.eval("({flag: !!HK.Game.flags['boss_false_knight'], active: HK.Game.bossActive, barHidden: document.getElementById('bossbar').classList.contains('hidden')})");
    check("boss defeated sets flag & unlocks", bossAfter.flag && bossAfter.active === null && bossAfter.barHidden, JSON.stringify(bossAfter));

    // ترحيل حفظ v1 ← v2 (دون تحميل فعلي)
    const mig = await b.eval("(() => { const m = HK.Save.migrate({game:'hollow16', v:1, area:'area.test', room:'test_hall', masks:3, maxMasks:5, soul:10, geo:50}); return {v: m.v, nail: m.nailLevel, notches: m.notches, charms: !!m.charms, flags: !!m.flags, area: m.area}; })()");
    check("v1 save migrates to v2 defaults", mig.v === 3 && mig.nail === 1 && mig.notches === 3 && mig.charms && mig.flags && mig.area === "area.test", JSON.stringify(mig));

    // حفظ v2 يحتوي الحقول الجديدة
    const sv = await b.eval("JSON.stringify(HK.Game.buildSave())");
    const svObj = JSON.parse(sv);
    check("buildSave emits v2 with charms/bosses", svObj.v === 3 && svObj.charms.owned.includes("soul_catcher") && svObj.bosses.defeated.false_knight === true && svObj.flags["boss_false_knight"] === true, JSON.stringify({ v: svObj.v, owned: svObj.charms.owned, defeated: svObj.bosses.defeated }));

    console.log("\n--- p2 logs ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }

  if (mode === "p3") {
    await b.waitFor("window.HK && HK.Game.state === 'title'", 8000);
    await b.clickSel("#btn-start");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.dirtmouth' && !HK.Game.busy", 9000, "p3 start");
    await sleep(500);
    await b.eval("HK.Game.player.geo = 900; HK.Game.player.masks = HK.Game.player.maxMasks; HK.Game.player.soul = 66;");

    // ===== القفز الجداري =====
    await b.eval("(() => { const g = HK.Game; g.player.unlocked.wallJump = true; })()");
    await b.eval("HK.Game.enterRoom('area.test', 'test_hall', 'default', { banner: false })");
    await b.waitFor("HK.Game.areaId === 'area.test' && !HK.Game.busy", 9000, "training for wall");
    await sleep(300);
    await b.eval("(() => { const g = HK.Game, p = g.player; p.placeAt(59 * 16 - 20, 14 * 16); p.vy = 40; p.vx = 60; })()");
    await b.keyDown("ArrowRight"); await sleep(160);
    const wallSt = await b.eval("(() => { const p = HK.Game.player; return { slide: p.wallSlide, vy: p.vy, ground: p.onGround }; })()");
    await b.keyDown("Space"); await sleep(90);
    const wallJump = await b.eval("(() => { const p = HK.Game.player; return { vy: p.vy, vx: p.vx, ground: p.onGround }; })()");
    await b.keyUp("Space"); await b.keyUp("ArrowRight");
    check("wall slide engages near right wall", wallSt.slide === 1 || wallSt.vy < 90, JSON.stringify({ wallSt, wallJump }));
    check("wall jump launches up-left", wallJump.vy < -180 && wallJump.vx < 0, JSON.stringify(wallJump));
    await sleep(600);

    // ===== الاندفاع الفائق =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.unlocked.superDash = true; p.placeAt(10 * 16, 20 * 16); p.superCd = 0; p.dashCd = 0; p.airDash = true; })()");
    await sleep(150);
    await b.keyDown("KeyL"); await sleep(60);
    await b.keyDown("ArrowRight"); await sleep(20);
    await b.tapKey("KeyK", 50);
    await sleep(110);
    const sd = await b.eval("(() => { const p = HK.Game.player; return { timer: p.dashTimer, super: p.superActive, vx: p.vx }; })()");
    await b.keyUp("KeyL"); await b.keyUp("ArrowRight");
    check("super dash activates (hold L + K)", sd.super === true && Math.abs(sd.vx) > 600, JSON.stringify(sd));
    await sleep(600);

    // ===== كسر الجدار المشقوق =====
    await b.eval("HK.Game.enterRoom('area.crystal', 'entrance', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'entrance' && !HK.Game.busy", 9000, "crystal entrance");
    await sleep(300);
    const wallBefore = await b.eval("HK.Physics.tileCode(HK.Game.room, 30, 13)");
    await b.eval("(() => { const g = HK.Game, p = g.player; p.placeAt(29 * 16 + 6, 14 * 16); p.facing = 1; p.attackCd = 0; p.charge = 0; })()");
    await sleep(100);
    await b.tapKey("KeyJ", 50); await sleep(180);
    const wallAfter = await b.eval("HK.Physics.tileCode(HK.Game.room, 30, 13)");
    check("nail slash breaks cracked wall tile", wallBefore === 4 && wallAfter === 0, JSON.stringify({ wallBefore, wallAfter }));

    // ===== الحمض =====
    await b.eval("HK.Game.enterRoom('area.fungal', 'entry', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'entry' && !HK.Game.busy", 9000, "fungal acid");
    await sleep(300);
    await b.eval("(() => { const g = HK.Game, p = g.player; p.masks = 5; p.invuln = 0; p.placeAt(21 * 16 + 8, 16 * 16); p.y = 16 * 16 + 6 - p.h; p.vy = 0; })()");
    await sleep(150);
    const acid = await b.eval("(() => { const p = HK.Game.player; return { masks: p.masks, invuln: p.invuln }; })()");
    check("acid damages and uses i-frames", acid.masks === 4 && acid.invuln > 0.5, JSON.stringify(acid));

    // ===== تعويذة الغوص =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.spellsState.dive = 1; p.soul = 66; p.spellCd = 0; p.hurtTimer = 0; p.placeAt(20 * 16, 8 * 16); p.vy = 0; p.vx = 0; p.onGround = false; })()");
    await sleep(80);
    const divePre = await b.eval("(() => { const p = HK.Game.player; return { ground: p.onGround, vy: p.vy, y: p.y, spells: p.spellsState.dive }; })()");
    await b.keyDown("ArrowDown"); await sleep(40);
    await b.tapKey("KeyL", 60);
    await sleep(90);
    const diveMid = await b.eval("(() => { const p = HK.Game.player; return { vy: p.vy, dive: p.diveTimer }; })()");
    await sleep(160);
    const dive = await b.eval("(() => { const p = HK.Game.player; return { vy: p.vy, soul: p.soul, dive: p.diveTimer, ground: p.onGround }; })()");
    await b.keyUp("ArrowDown");
    check("dive spell accelerates downward", (diveMid.vy > 300 || dive.vy > 300) && dive.soul === 33, JSON.stringify({ divePre, diveMid, dive }));
    await sleep(500);

    // ===== تعويذة العواء =====
    await b.eval("(() => { const g = HK.Game, p = g.player; p.spellsState.wraiths = 1; p.soul = 66; p.spellCd = 0; p.hurtTimer = 0; p.placeAt(20 * 16, 8 * 16); p.vy = 0; p.onGround = false; const e = g.enemies.find(x => x.type === 'crawler'); if (e) { e.reset(); e.x = p.cx - 10; e.y = p.cy - 60; } })()");
    await sleep(100);
    const wraithPre = await b.eval("(() => { const p = HK.Game.player; return { ground: p.onGround, vy: p.vy, spells: p.spellsState.wraiths, casting: p.casting ? p.casting.phase : null, heldUp: HK.Input.held.has('up') }; })()");
    await b.keyDown("ArrowUp"); await sleep(60);
    const wraithPre2 = await b.eval("(() => { const p = HK.Game.player; return { ground: p.onGround, heldUp: HK.Input.held.has('up'), vy: p.vy }; })()");
    await b.tapKey("KeyL", 60); await sleep(180);
    const wraith = await b.eval("(() => { const g = HK.Game; const e = g.enemies.find(x => x.type === 'crawler'); return { hp: e ? e.hp : -1, soul: g.player.soul, diveTimer: g.player.diveTimer }; })()");
    await b.keyUp("ArrowUp");
    check("wraiths scream hits enemy above", wraith.hp < 10 && wraith.soul === 33, JSON.stringify({ wraithPre, wraithPre2, wraith }));
    await sleep(400);

    // ===== محطة غزلان: اكتشاف + سفر =====
    await b.eval("HK.Game.enterRoom('area.dirtmouth', 'town', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'town' && !HK.Game.busy", 9000, "town station");
    await sleep(300);
    const disc = await b.eval("({has: (HK.Game.stationsDiscovered || []).includes('dirt')})");
    check("station discovered on room entry", disc.has === true, JSON.stringify(disc));
    await b.eval("HK.Game.enterRoom('area.crossroads', 'hub', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'hub' && !HK.Game.busy", 9000, "hub station");
    await sleep(300);
    await b.eval("(() => { const g = HK.Game, st = g.room.def.stations[0]; g.player.placeAt((st.col + 0.5) * 16, (st.row + 1) * 16); })()");
    await sleep(200);
    await b.tapKey("KeyE", 50); await sleep(300);
    const stag = await b.eval("({open: HK.Game.shopOpen, shown: !document.getElementById('screen-shop').classList.contains('hidden')})");
    check("stag station opens travel shop", stag.open && stag.shown, JSON.stringify(stag));
    await b.eval("(() => { const btns = [...document.querySelectorAll('#shop-items .shop-travel button')]; const b = btns.find(x => x.textContent.includes('ديرتموث')); if (b) b.click(); })()");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'town' && !HK.Game.busy && !HK.Game.transitioning", 9000, "stag travel to dirt");
    await sleep(400);
    const afterTravel = await b.eval("({area: HK.Game.areaId, spawn: HK.Game.currentSpawn})");
    check("stag travel returns to Dirtmouth station", afterTravel.area === "area.dirtmouth" && afterTravel.spawn === "station", JSON.stringify(afterTravel));

    // ===== زعيم متعدد الأجزاء: سيدات السرعوف (3 نسخ) =====
    await b.eval("HK.Game.enterRoom('area.fungal', 'mantis_arena', 'default', { banner: false })");
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'mantis_arena' && HK.Game.bossActive && HK.Game.bossActive.alive && !HK.Game.busy", 9000, "mantis arena");
    await sleep(500);
    const mant = await b.eval("({group: (HK.Game._bossGroup || []).length, bar: !document.getElementById('bossbar').classList.contains('hidden'), name: document.getElementById('boss-name').textContent})");
    check("mantis lords spawn as 3 sisters with lock", mant.group === 3 && mant.bar && mant.name.includes("السرعوف"), JSON.stringify(mant));
    await b.eval("(() => { const g = HK.Game; g._bossGroup.forEach(b => { if (b.alive) b.takeDamage(9999, 1, g.player); }); })()");
    await sleep(350);
    const mantAfter = await b.eval("({flag: !!HK.Game.flags['boss_mantis_lords'], wallJump: !!HK.Game.player.unlocked.wallJump, active: HK.Game.bossActive})");
    check("defeating mantis grants wall jump", mantAfter.flag && mantAfter.wallJump && mantAfter.active === null, JSON.stringify(mantAfter));

    // ===== حفظ v3 =====
    const sv = await b.eval("JSON.stringify(HK.Game.buildSave())");
    const svObj = JSON.parse(sv);
    check("buildSave emits v3 with stations", svObj.v === 3 && Array.isArray(svObj.stations) && svObj.stations.includes("dirt") && svObj.unlocked.wallJump === true, JSON.stringify({ v: svObj.v, stations: svObj.stations, wall: svObj.unlocked.wallJump }));

    console.log("\n--- p3 logs ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }

  if (mode === "touch") {
    const centerOf = async (sel) => b.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, display: cs.display, vis: cs.visibility }; })()`);
    const tapAt = async (x, y, hold = 55) => {
      await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 11, radiusX: 4, radiusY: 4, force: 1 }] });
      await sleep(hold);
      await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const tapSel = async (sel, hold = 55) => { const c = await centerOf(sel); if (!c) throw new Error("tapSel missing " + sel); await tapAt(c.x, c.y, hold); return c; };

    await b.waitFor("window.HK && HK.Game.state === 'title'", 8000);
    const coarse = await b.eval("({coarse: matchMedia('(pointer: coarse)').matches, touchOn: HK.Input.touchOn, body: document.body.classList.contains('touch-on')})");
    check("coarse pointer detected & touch controls auto-on", coarse.coarse && coarse.touchOn && coarse.body, JSON.stringify(coarse));
    await sleep(400);
    await b.shot("t01_title_mobile");
    await tapSel("#btn-start", 60);
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy", 9000, "mobile start");
    await sleep(700);
    const touchVis = await b.eval("({touchHidden: document.getElementById('touch').classList.contains('hidden'), hud: !document.getElementById('hud').classList.contains('hidden'), touchOn: HK.Input.touchOn})");
    check("touch controls visible in play", !touchVis.touchHidden && touchVis.hud && touchVis.touchOn, JSON.stringify(touchVis));
    await b.shot("t02_game_touch");

    // العصا الافتراضية: اسحب لليمين
    const base = await centerOf("#stick-base");
    const jumpC = await centerOf(".tbtn-jump");
    check("touch buttons are finger-sized", base.w >= 44 && jumpC.w >= 44, JSON.stringify({ stick: Math.round(base.w), jump: Math.round(jumpC.w) }));
    // نزيح اللاعب لمنطقة خالية أولًا
    await b.eval("(() => { const g = HK.Game; g.enemies.forEach(e => { e.alive = false; e.respawnTimer = 0; }); g.player.placeAt(15 * 16, 14 * 16); })()");
    await sleep(100);
    const jx0 = await b.eval("HK.Game.player.x");
    const sx = base.x, sy = base.y;
    await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: sx, y: sy, id: 21, radiusX: 4, radiusY: 4, force: 1 }] });
    await sleep(60);
    const joyActive = await b.eval("HK.Input._joy ? {id: HK.Input._joy.id, max: HK.Input._joy.max} : null");
    await b.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: sx + 34, y: sy, id: 21, radiusX: 4, radiusY: 4, force: 1 }] });
    await sleep(420);
    const heldRight = await b.eval("HK.Input.touchHeld.has('right')");
    await b.shot("t03_joystick");
    const jx1 = await b.eval("HK.Game.player.x");
    await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(350);
    const jx2 = await b.eval("HK.Game.player.x");
    await sleep(300);
    const jx3 = await b.eval("HK.Game.player.x");
    check("virtual joystick engages & moves right", !!joyActive && heldRight && jx1 > jx0 + 25, JSON.stringify({ joyActive, heldRight, jx0, jx1 }));
    check("releasing joystick stops movement", Math.abs(jx3 - jx2) < 12, JSON.stringify({ jx2, jx3 }));

    // زر القفز
    await b.eval("HK.Game.player.placeAt(15 * 16, 14 * 16)");
    await sleep(120);
    const jc = await centerOf(".tbtn-jump");
    await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: jc.x, y: jc.y, id: 22, radiusX: 4, radiusY: 4, force: 1 }] });
    await sleep(110);
    const jumpState = await b.eval("({ground: HK.Game.player.onGround, vy: HK.Game.player.vy, anim: HK.Game.player.anim, held: HK.Input.touchHeld.has('jump')})");
    await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check("touch jump button makes knight jump", !jumpState.ground && jumpState.anim === "jump", JSON.stringify(jumpState));
    await sleep(650);

    // زر الضربة
    await b.eval("HK.Game.player.placeAt(15 * 16, 14 * 16)");
    await sleep(100);
    const ac = await tapSel(".tbtn-atk", 50);
    await sleep(40);
    const slash = await b.eval("({slash: HK.Game.player.slashTimer, dir: HK.Game.player.slashDir})");
    check("touch attack button slashes", slash.slash > 0 || slash.dir === "side", JSON.stringify({ slash, ac: Math.round(ac.w) }));
    await sleep(450);

    // زر الاندفاع
    await b.eval("HK.Game.player.placeAt(15 * 16, 14 * 16)");
    await sleep(100);
    await tapSel(".tbtn-dash", 50);
    await sleep(60);
    const dashT = await b.eval("({cd: HK.Game.player.dashCd, dash: HK.Game.player.dashTimer})");
    check("touch dash button dashes", dashT.cd > 0, JSON.stringify(dashT));
    await sleep(600);

    // زر التفاعل السياقي
    await b.eval("(() => { const g = HK.Game, sg = g.room.def.signs[0]; g.player.placeAt((sg.col + 0.5) * 16, (sg.row + 1) * 16); })()");
    await sleep(200);
    const actVis = await b.eval("({actHidden: document.getElementById('t-act').classList.contains('hidden'), promptHidden: document.getElementById('prompt').classList.contains('hidden'), prompt: document.getElementById('prompt').textContent})");
    check("contextual interact button appears near sign", !actVis.actHidden && !actVis.promptHidden, JSON.stringify(actVis));
    await b.shot("t04_prompt_touch");
    await tapSel("#t-act", 50); await sleep(220);
    const dlgOpen = await b.eval("({open: HK.Game.dialogOpen, hidden: document.getElementById('dialog').classList.contains('hidden')})");
    check("touch interact opens dialog", dlgOpen.open && !dlgOpen.hidden, JSON.stringify(dlgOpen));
    await b.shot("t05_dialog_touch");
    await tapSel("#dialog", 50); await sleep(200);
    check("tapping dialog closes it", (await b.eval("HK.Game.dialogOpen")) === false);

    // زر الإيقاف اللمسي
    const pauseC = await centerOf("#btn-touch-pause");
    check("touch pause button visible", pauseC && pauseC.display !== "none" && pauseC.w > 10, JSON.stringify(pauseC));
    await tapSel("#btn-touch-pause", 60); await sleep(300);
    const pState = await b.eval("({state: HK.Game.state, pauseShown: !document.getElementById('screen-pause').classList.contains('hidden')})");
    check("touch pause button pauses", pState.state === "paused" && pState.pauseShown, JSON.stringify(pState));
    await b.shot("t06_pause_touch");
    await tapSel("#btn-resume", 60); await sleep(250);
    check("touch resume works", (await b.eval("HK.Game.state")) === "playing");

    // تلميح تدوير الهاتف في الوضع الرأسي
    await b.setViewport(390, 844, { mobile: true, touch: true, dpr: 2, landscape: false });
    await sleep(500);
    const rot = await b.eval("({rot: document.body.classList.contains('rotate-on'), display: getComputedStyle(document.getElementById('rotate')).display})");
    check("portrait shows rotate hint overlay", rot.rot && rot.display === "flex", JSON.stringify(rot));
    await b.shot("t07_portrait_rotate");
    await b.setViewport(844, 390, { mobile: true, touch: true, dpr: 2, landscape: true });
    await sleep(400);
    check("landscape hides rotate hint", (await b.eval("document.body.classList.contains('rotate-on')")) === false);

    console.log("\n--- touch logs ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }

  if (mode === "http") {
    await b.waitFor("window.HK && HK.Game.state === 'title'", 8000);
    const head = await b.eval("({manifest: !!document.querySelector('link[rel=manifest]'), href: document.querySelector('link[rel=manifest]') && document.querySelector('link[rel=manifest]').href, secure: window.isSecureContext, sw: 'serviceWorker' in navigator})");
    check("manifest injected & secure context over http", head.manifest && head.secure && head.sw && head.href.endsWith("manifest.webmanifest"), JSON.stringify(head));
    await b.waitFor("navigator.serviceWorker && navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(() => false)", 4000).catch(() => {});
    let ctrl = await b.eval("!!navigator.serviceWorker.controller");
    if (!ctrl) { await b.send("Page.reload"); await sleep(1200); ctrl = await b.eval("!!navigator.serviceWorker.controller"); }
    check("service worker registered and controlling", ctrl === true);
    const man = await b.eval("fetch('manifest.webmanifest').then(r => r.json()).then(j => ({name: j.name, display: j.display, orientation: j.orientation, icons: j.icons.length}))");
    check("manifest fetched with Arabic name & icons", man.name.includes("هولو") && man.display === "fullscreen" && man.orientation === "landscape" && man.icons === 3, JSON.stringify(man));
    const iconOk = await b.eval("Promise.all(['assets/icons/icon-192.png','assets/icons/icon-512.png','assets/icons/icon-maskable-512.png'].map(u => fetch(u).then(r => r.ok && r.headers.get('content-type'))))");
    check("all icons reachable over http", iconOk.every((v) => v && /image\/png/.test(v)), JSON.stringify(iconOk));
    check("packs not requested before start over http", b.requests.filter((u) => u.includes(".pack.js")).length === 0, "packs=" + b.requests.filter((u) => u.includes(".pack.js")).length);

    // تنزيل الكل للعب دون اتصال من الإعدادات
    await b.clickSel("#btn-settings-title"); await sleep(250);
    const off = await b.eval("({disabled: document.getElementById('btn-offline').disabled, status: document.getElementById('offline-status').textContent})");
    check("offline button enabled on http", off.disabled === false, JSON.stringify(off));
    await b.clickSel("#btn-offline");
    await b.waitFor("document.getElementById('offline-status').textContent.includes('تم!') || /تعذّر|غير/.test(document.getElementById('offline-status').textContent)", 12000, "offline cache done");
    const offDone = await b.eval("(async () => { const k = await (await caches.open('hk16-v3')).keys(); const urls = k.map(r => r.url); return { status: document.getElementById('offline-status').textContent, keys: k.length, packKeys: urls.filter(u => u.includes('.pack.js')).length, imgKeys: urls.filter(u => u.includes('.png')).length, hasIndex: urls.some(u => u.endsWith('/index.html')) }; })()");
    check("offline cache contains all packs & images", offDone.status.includes("تم!") && offDone.packKeys === 9 && offDone.imgKeys >= 9 && offDone.hasIndex, JSON.stringify(offDone));
    await b.shot("h01_offline_done");
    await b.clickSel("#btn-settings-close"); await sleep(200);

    // ابدأ لعبة ثم اقعد على المقعد (حفظ) ثم جرّب البوابة
    const packReqsBeforeStart = b.requests.filter((u) => u.includes(".pack.js")).length;
    await b.clickSel("#btn-start");
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy", 9000, "http start");
    await sleep(500);
    const packReqsAfterStart = b.requests.filter((u) => u.includes(".pack.js")).length;
    check("starting game fetches only core + test packs (greenpath stays lazy)", packReqsAfterStart === packReqsBeforeStart + 2 && !b.requests.some((u) => u.includes("greenpath") && b.requests.indexOf(u) >= b.requests.length - 2), `${packReqsBeforeStart} -> ${packReqsAfterStart}`);
    await b.eval("(() => { const g = HK.Game, bn = g.room.def.bench; g.player.placeAt((bn.col + 0.5) * 16, (bn.row + 1) * 16); })()");
    await sleep(180); await b.tapKey("KeyE", 50); await sleep(300);

    // وضع عدم الاتصال ثم إعادة التحميل
    await b.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await b.send("Page.reload");
    await sleep(1200);
    await b.waitFor("window.HK && HK.Game.state === 'title'", 10000, "title offline reload");
    const offTitle = await b.eval("({state: HK.Game.state, cont: !document.getElementById('btn-continue').disabled, sw: !!navigator.serviceWorker.controller})");
    check("page reloads offline from service worker cache", offTitle.state === "title" && offTitle.sw, JSON.stringify(offTitle));
    await sleep(400);
    await b.shot("h02_offline_title");
    await b.clickSel("#btn-continue");
    await b.waitFor("HK.Game.state === 'playing' && !HK.Game.busy", 9000, "offline continue");
    await sleep(500);
    const offPlay = await b.eval("({area: HK.Game.areaId, masks: HK.Game.player.masks, imgs: [...HK.PackManager.data.get('core').__img && Object.values(HK.PackManager.data.get('core').__img)].every(i => i.complete && i.naturalWidth > 0)})");
    check("continue works offline (packs & images from cache)", offPlay.area === "area.dirtmouth" && offPlay.masks === 5 && offPlay.imgs, JSON.stringify(offPlay));
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[1]; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200); await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.roomId === 'road' && !HK.Game.transitioning && !HK.Game.busy", 9000, "offline road");
    await sleep(300);
    await b.eval("(() => { const g = HK.Game, gt = g.room.def.gates[1]; g.player.placeAt((gt.col + 0.5) * 16, (gt.row + 1) * 16); })()");
    await sleep(200); await b.tapKey("KeyE", 50);
    await b.waitFor("HK.Game.state === 'playing' && HK.Game.areaId === 'area.crossroads' && HK.Game.roomId === 'hub' && !HK.Game.transitioning && !HK.Game.busy", 9000, "offline crossroads");
    await sleep(600);
    const offGreen = await b.eval("({area: HK.Game.areaId, room: HK.Game.roomId, imgs: Object.values(HK.PackManager.data.get('area.crossroads').__img).every(i => i.complete && i.naturalWidth > 0), enemies: HK.Game.enemies.length})");
    check("lazy area transition works offline from cache", offGreen.area === "area.crossroads" && offGreen.room === "hub" && offGreen.imgs && offGreen.enemies === 7, JSON.stringify(offGreen));
    await b.shot("h03_offline_greenpath");
    await b.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

    console.log("\n--- http logs ---");
    for (const l of b.logs.filter((l) => /PackManager|HK16|SW|error|warn/i.test(l.text))) console.log("  [" + l.type + "] " + l.text);
  }
} catch (err) {
  console.error("TEST CRASH:", err && err.stack ? err.stack : err);
  results.push({ name: "test crash", ok: false, detail: String(err) });
  try { await b.shot("zz_crash"); } catch (e) { /* ignore */ }
}

console.log("\n--- errors captured (" + b.errors.length + ") ---");
for (const e of b.errors.slice(0, 30)) console.log("  " + e);
const failed = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed, ${b.errors.length} console errors`);
await b.close();
if (server) server.close();
process.exit(failed.length || b.errors.length ? 1 : 0);
