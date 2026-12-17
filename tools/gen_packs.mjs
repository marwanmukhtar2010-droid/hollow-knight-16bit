// يولّد حزم البيانات (ملفات JS كلاسيكية تعمل من file:// دون fetch)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, "dist");

function writePack(relPath, id, data) {
  const out = path.join(DIST, relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const body = `/* حزمة مولّدة تلقائيًا — لا تعدّلها يدويًا */\nwindow.__PACK__(${JSON.stringify(id)}, ${JSON.stringify(data, null, 2)});\n`;
  fs.writeFileSync(out, body, "utf8");
  console.log("wrote", path.relative(ROOT, out), (body.length / 1024).toFixed(1) + "KB");
}

function makeMap(cols, rows, fn) {
  const g = Array.from({ length: rows }, () => Array(cols).fill("."));
  const api = {
    solid(x, y, w = 1, h = 1) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i >= 0 && i < cols) g[j][i] = "#";
    },
    platform(x, y, w = 1) {
      for (let i = x; i < x + w; i++) if (g[y] && i >= 0 && i < cols) g[y][i] = "=";
    },
    spikes(x, y, w = 1) {
      for (let i = x; i < x + w; i++) if (g[y] && i >= 0 && i < cols) g[y][i] = "^";
    },
  };
  fn(api);
  return g.map((r) => r.join(""));
}

// ---------------------------------------------------------------------------
// الحزمة الأساسية: الفارس، الأعداء، المؤثرات، العناصر البيئية
// ---------------------------------------------------------------------------
const core = {
  id: "core",
  version: 1,
  images: {
    knight: "assets/core/knight.png",
    enemies: "assets/core/enemies.png",
    fx: "assets/core/fx.png",
    props: "assets/core/props.png",
  },
  knight: {
    image: "knight",
    cellW: 32,
    cellH: 40,
    cols: 8,
    footY: 38,
    anims: {
      idle: { frames: [0, 1, 2, 3], fps: 6, loop: true },
      run: { frames: [8, 9, 10, 11, 12, 13], fps: 14, loop: true },
      jump: { frames: [16], fps: 1, loop: false },
      fall: { frames: [17], fps: 1, loop: false },
      dash: { frames: [18], fps: 1, loop: false },
      hurt: { frames: [19], fps: 1, loop: false },
      focus: { frames: [20, 21], fps: 8, loop: true },
      cast: { frames: [22, 23], fps: 14, loop: false },
    },
  },
  enemies: {
    crawler: {
      name: "زاحف",
      hp: 10,
      damage: 1,
      w: 14,
      h: 10,
      speed: 26,
      gravity: true,
      geo: 2,
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [0, 1], fps: 6, anchorX: 12, anchorY: 22 },
    },
    flyer: {
      name: "طنّان",
      hp: 15,
      damage: 1,
      w: 16,
      h: 12,
      speed: 32,
      gravity: false,
      geo: 3,
      range: 54,
      bob: 7,
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [4, 5], fps: 8, anchorX: 12, anchorY: 20 },
    },
  },
  fx: { image: "fx", cell: 48, cols: 3, side: [0, 1, 2], up: [3, 4, 5], down: [6, 7, 8] },
  props: { image: "props", cellW: 32, cellH: 48, bench: 0, gate: 1, sign: 2, lamp: 3 },
};

// ---------------------------------------------------------------------------
// منطقة الاختبار: قاعة الاختبار
// ---------------------------------------------------------------------------
const testMap = makeMap(60, 24, (t) => {
  t.solid(0, 0, 1, 24);
  t.solid(59, 0, 1, 24);
  t.solid(1, 20, 58, 4);
  t.spikes(36, 20, 4);
  // كتل سقف زخرفية
  t.solid(10, 0, 3, 1);
  t.solid(24, 0, 2, 2);
  t.solid(38, 0, 3, 1);
  t.solid(50, 0, 2, 2);
  // منصات
  t.platform(2, 15, 4);
  t.platform(15, 16, 5);
  t.platform(23, 13, 5);
  t.platform(31, 16, 4);
  t.platform(40, 14, 5);
});

const testPack = {
  id: "area.test",
  version: 1,
  deps: ["core"],
  area: {
    id: "test",
    name: "قاعة الاختبار",
    subtitle: "أنفاق تحت البلدة",
    music: "cavern",
    weather: "dust",
    baseColor: "#070e1a",
    vignette: 0.4,
  },
  images: {
    tiles: "assets/areas/test/tiles.png",
    bg_far: "assets/areas/test/bg_far.png",
    bg_mid: "assets/areas/test/bg_mid.png",
  },
  tileset: { image: "tiles", cell: 16, top: 0, fill: 1, platform: 2, spikes: 3, platformH: 4, spikeInset: [2, 5, 12, 11] },
  background: {
    layers: [
      { image: "bg_far", factorX: 0.16, factorY: 0.08 },
      { image: "bg_mid", factorX: 0.36, factorY: 0.16 },
    ],
  },
  rooms: {
    test_hall: {
      name: "قاعة الاختبار",
      subtitle: "أنفاق تحت البلدة",
      cols: 60,
      rows: 24,
      map: testMap,
      respawnEnemies: 7,
      spawns: {
        default: { col: 4, row: 19 },
        from_grove: { col: 51, row: 19 },
      },
      bench: { col: 7, row: 19 },
      lamps: [{ col: 2, row: 19 }, { col: 52, row: 19 }],
      signs: [
        {
          col: 11,
          row: 19,
          text: "مرحبًا بك في قاعة الاختبار! تحرّك بالأسهم أو WASD، اقفز بالمسافة، اضرب بـ J، اندفع بـ K، واطلق الروح بـ L. أثناء الضرب وجّه الأعلى أو الأسفل، وفي الهواء اضغط ↓ لتنطّط على الأعداء والأشواك. على الهاتف استخدم العصا والأزرار على الشاشة.",
        },
        {
          col: 49,
          row: 19,
          text: "هذه البوابة تقود إلى «معاينة غرينباث». اقترب واضغط زر التفاعل (E) — ستُحمَّل حزمة المنطقة الجديدة عند الطلب.",
        },
      ],
      gates: [
        {
          col: 55,
          row: 19,
          label: "معاينة غرينباث",
          to: { area: "area.greenpath", room: "grove", spawn: "from_test" },
        },
      ],
      enemies: [
        { type: "crawler", col: 17, row: 15 },
        { type: "crawler", col: 25, row: 12 },
        { type: "crawler", col: 42, row: 13 },
        { type: "crawler", col: 28, row: 19 },
        { type: "crawler", col: 33, row: 19 },
        { type: "crawler", col: 46, row: 19 },
        { type: "flyer", col: 22, row: 7 },
        { type: "flyer", col: 37, row: 8 },
        { type: "flyer", col: 47, row: 7 },
      ],
    },
  },
};

// ---------------------------------------------------------------------------
// منطقة المعاينة: غرينباث
// ---------------------------------------------------------------------------
const groveMap = makeMap(48, 20, (t) => {
  t.solid(0, 0, 1, 20);
  t.solid(47, 0, 1, 20);
  t.solid(1, 16, 46, 4);
  t.spikes(22, 16, 3);
  t.solid(14, 0, 2, 1);
  t.solid(30, 0, 3, 1);
  t.platform(10, 13, 4);
  t.platform(18, 10, 5);
  t.platform(27, 13, 4);
  t.platform(34, 10, 4);
});

const grovePack = {
  id: "area.greenpath",
  version: 1,
  deps: ["core"],
  area: {
    id: "greenpath",
    name: "معاينة غرينباث",
    subtitle: "حدائق مورقة وأحماض هادئة",
    music: "grove",
    weather: "spores",
    baseColor: "#04100f",
    vignette: 0.34,
  },
  images: {
    tiles: "assets/areas/greenpath/tiles.png",
    bg_far: "assets/areas/greenpath/bg_far.png",
    bg_mid: "assets/areas/greenpath/bg_mid.png",
  },
  tileset: { image: "tiles", cell: 16, top: 0, fill: 1, platform: 2, spikes: 3, platformH: 4, spikeInset: [2, 5, 12, 11] },
  background: {
    layers: [
      { image: "bg_far", factorX: 0.16, factorY: 0.08 },
      { image: "bg_mid", factorX: 0.36, factorY: 0.16 },
    ],
  },
  rooms: {
    grove: {
      name: "معاينة غرينباث",
      subtitle: "حدائق مورقة وأحماض هادئة",
      cols: 48,
      rows: 20,
      map: groveMap,
      respawnEnemies: 7,
      spawns: {
        default: { col: 4, row: 15 },
        from_test: { col: 4, row: 15 },
      },
      bench: { col: 6, row: 15 },
      lamps: [{ col: 1, row: 15 }, { col: 42, row: 15 }],
      signs: [
        {
          col: 9,
          row: 15,
          text: "هذه معاينة لمنطقة غرينباث: ألوان خضراء، أبواغ متطايرة، وأشواك نباتية. عُد من البوابة إلى قاعة الاختبار لمتابعة التجربة.",
        },
      ],
      gates: [
        {
          col: 2,
          row: 15,
          label: "العودة إلى قاعة الاختبار",
          to: { area: "area.test", room: "test_hall", spawn: "from_grove" },
        },
      ],
      enemies: [
        { type: "crawler", col: 15, row: 15 },
        { type: "crawler", col: 20, row: 9 },
        { type: "crawler", col: 29, row: 12 },
        { type: "crawler", col: 38, row: 15 },
        { type: "flyer", col: 16, row: 6 },
        { type: "flyer", col: 32, row: 8 },
        { type: "flyer", col: 40, row: 6 },
      ],
    },
  },
};

writePack("assets/packs/core.pack.js", "core", core);
writePack("assets/areas/test/area.pack.js", "area.test", testPack);
writePack("assets/areas/greenpath/area.pack.js", "area.greenpath", grovePack);
