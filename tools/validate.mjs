// مدقّق اتساق المحتوى: يقرأ حزم dist الجاهزة ويتحقق من سلامة المراجع والاتصال
// الاستخدام: node tools/gen_packs.mjs && node tools/validate.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, "dist");

const PACK_FILES = {
  core: "assets/packs/core.pack.js",
  "area.test": "assets/areas/test/area.pack.js",
  "area.dirtmouth": "assets/areas/dirtmouth/area.pack.js",
  "area.crossroads": "assets/areas/crossroads/area.pack.js",
  "area.greenpath": "assets/areas/greenpath/area.pack.js",
  "area.fungal": "assets/areas/fungal/area.pack.js",
  "area.fogcanyon": "assets/areas/fogcanyon/area.pack.js",
  "area.city": "assets/areas/city/area.pack.js",
  "area.crystal": "assets/areas/crystal/area.pack.js",
};

const errors = [];
const fail = (m) => errors.push(m);

function loadPack(id) {
  const rel = PACK_FILES[id];
  const file = path.join(DIST, rel);
  if (!fs.existsSync(file)) { fail(`missing pack file: ${rel}`); return null; }
  const code = fs.readFileSync(file, "utf8");
  let captured = null;
  const ctx = { window: {}, console };
  ctx.window.__PACK__ = (pid, data) => { captured = data; };
  vm.createContext(ctx);
  vm.runInContext(code, ctx, { filename: rel });
  if (!captured) { fail(`pack did not register: ${id}`); return null; }
  return captured;
}

const packs = {};
for (const id of Object.keys(PACK_FILES)) packs[id] = loadPack(id);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const core = packs.core;
const enemyTypes = new Set(Object.keys(core.enemies || {}));
const charmIds = Object.keys(core.charms || {});
if (charmIds.length !== 22) fail(`expected 22 charms (phase 3), got ${charmIds.length}`);
for (const [id, c] of Object.entries(core.charms || {})) {
  if (!c.name || !c.desc) fail(`charm ${id} missing name/desc`);
  if (!(c.slots >= 1 && c.slots <= 4)) fail(`charm ${id} bad slots ${c.slots}`);
}

// الزعماء: العدد الكلي في كل الحزم
let bossCount = 0;
const bossPatterns = new Set(["false_knight", "gruz", "mawlek", "vengefly", "hornet", "charger",
  "mantis", "uumuu", "soul_master", "soul_warrior", "watcher", "collector", "crystal"]);
const allBossIds = new Set();
for (const [pid, pack] of Object.entries(packs)) {
  for (const [bid, b] of Object.entries(pack.bosses || {})) {
    bossCount++;
    if (allBossIds.has(bid)) fail(`duplicate boss id: ${bid}`);
    allBossIds.add(bid);
    if (!bossPatterns.has(b.pattern)) fail(`boss ${bid}: unknown pattern ${b.pattern}`);
    if (!(b.hp > 0)) fail(`boss ${bid}: bad hp`);
    if (!b.draw || !b.draw.image) fail(`boss ${bid}: missing draw`);
  }
}
if (bossCount !== 14) fail(`expected 14 bosses (phase 3), got ${bossCount}`);

// الغرف والخرائط والمراجع
const roomGraph = new Map(); // "area/room" -> Set(targets)
function roomKey(area, room) { return area + "/" + room; }
for (const [pid, pack] of Object.entries(packs)) {
  if (!pack.rooms) continue;
  for (const [rid, room] of Object.entries(pack.rooms)) {
    const key = roomKey(pid, rid);
    if (!roomGraph.has(key)) roomGraph.set(key, new Set());
    if (!Array.isArray(room.map) || room.map.length !== room.rows) fail(`${key}: map rows ${room.map && room.map.length} != rows ${room.rows}`);
    (room.map || []).forEach((row, i) => {
      if (row.length !== room.cols) fail(`${key} row ${i}: length ${row.length} != cols ${room.cols}`);
    });
    // نقاط الظهور ليست داخل صلبة
    for (const [sname, sp] of Object.entries(room.spawns || {})) {
      const ch = (room.map[sp.row] || "")[sp.col];
      if (ch === "#") fail(`${key} spawn ${sname} inside solid at ${sp.col},${sp.row}`);
    }
    if (room.bench) {
      const ch = (room.map[room.bench.row] || "")[room.bench.col];
      if (ch === "#") fail(`${key} bench inside solid`);
    }
    for (const e of room.enemies || []) {
      if (!enemyTypes.has(e.type)) fail(`${key}: unknown enemy type ${e.type}`);
    }
    if (room.boss && !(pack.bosses && pack.bosses[room.boss])) fail(`${key}: boss ${room.boss} not defined in pack`);
    for (const bid of room.bossIds || []) {
      if (!(pack.bosses && pack.bosses[bid])) fail(`${key}: bossIds entry ${bid} not defined in pack`);
    }
    for (const g of room.gates || []) {
      const to = g.to || {};
      const tpack = packs[to.area];
      if (!tpack) { fail(`${key} gate ${g.label}: unknown area ${to.area}`); continue; }
      const troom = tpack.rooms && tpack.rooms[to.room];
      if (!troom) { fail(`${key} gate ${g.label}: unknown room ${to.area}/${to.room}`); continue; }
      const spawn = to.spawn || "default";
      if (spawn !== "bench" && !(troom.spawns && troom.spawns[spawn])) {
        fail(`${key} gate ${g.label}: spawn ${spawn} missing in ${to.area}/${to.room}`);
      }
      roomGraph.get(key).add(roomKey(to.area, to.room));
    }
    for (const pk of room.pickups || []) {
      if (pk.type === "charm" && !charmIds.includes(pk.charm)) fail(`${key}: pickup charm ${pk.charm} undefined`);
      if (!pk.id) fail(`${key}: pickup without id`);
    }
    for (const n of room.npcs || []) {
      for (const item of n.items || []) {
        if (item.action && item.action.type === "charm" && !charmIds.includes(item.action.charm)) {
          fail(`${key} npc ${n.id}: shop charm ${item.action.charm} undefined`);
        }
      }
    }
  }
}

// الاتصال: كل الغرف قابلة للوصول من town
const start = "area.dirtmouth/town";
const seen = new Set([start]);
const queue = [start];
while (queue.length) {
  const cur = queue.shift();
  for (const nx of roomGraph.get(cur) || []) {
    if (!seen.has(nx)) { seen.add(nx); queue.push(nx); }
  }
}
for (const key of roomGraph.keys()) {
  if (!seen.has(key)) fail(`unreachable room from ${start}: ${key}`);
}

const roomTotal = [...roomGraph.keys()].length;
console.log(`validate: ${Object.keys(packs).length} packs, ${roomTotal} rooms, ${bossCount} bosses, ${charmIds.length} charms`);
if (errors.length) {
  console.error(`✗ validate failed (${errors.length}):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
console.log("✓ validate passed");
