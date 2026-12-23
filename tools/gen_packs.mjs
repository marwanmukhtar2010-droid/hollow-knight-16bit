// يولّد حزم البيانات (ملفات JS كلاسيكية تعمل من file:// دون fetch) — المرحلة 2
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
    breakable(x, y, w = 1, h = 1) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i >= 0 && i < cols) g[j][i] = "B";
    },
    acid(x, y, w = 1) {
      for (let i = x; i < x + w; i++) if (g[y] && i >= 0 && i < cols) g[y][i] = "~";
    },
  };
  fn(api);
  return g.map((r) => r.join(""));
}

// غرفة أفقية بأرضية كاملة وجدارين جانبيين
function flat(cols, rows, g, extra) {
  return makeMap(cols, rows, (t) => {
    t.solid(0, 0, 1, rows);
    t.solid(cols - 1, 0, 1, rows);
    t.solid(1, g, cols - 2, rows - g);
    if (extra) extra(t);
  });
}

const TILESET = { image: "tiles", cell: 16, top: 0, fill: 1, platform: 2, spikes: 3, breakable: 4, acid: 5, platformH: 4, spikeInset: [2, 5, 12, 11] };
const BG = {
  layers: [
    { image: "bg_far", factorX: 0.16, factorY: 0.08 },
    { image: "bg_mid", factorX: 0.36, factorY: 0.16 },
  ],
};

// ---------------------------------------------------------------------------
// الحزمة الأساسية
// ---------------------------------------------------------------------------
const CHARMS = {
  wayward_compass: { name: "بوصلة الشارد", slots: 1, icon: 0, desc: "سهم على الخريطة يشير إلى موقعك الحالي بدقة." },
  gathering_swarm: { name: "سرب الجمع", slots: 1, icon: 1, desc: "الجيو المتساقط ينجذب إليك من مسافات بعيدة." },
  stalwart_shell: { name: "الصدفة الصلبة", slots: 2, icon: 2, desc: "مناعة أطول بعد تلقّي الضرر." },
  fury_of_fallen: { name: "غضب الساقطين", slots: 2, icon: 3, desc: "+50% ضرر المسمار والتعاويذ عند قناع واحد فقط." },
  soul_catcher: { name: "صائد الروح", slots: 2, icon: 4, desc: "+3 روح إضافية مع كل ضربة مسمار ناجحة." },
  grubsong: { name: "أغنية اليرقات", slots: 1, icon: 5, desc: "+15 روح عند تعرّضك للضرر." },
  thorns_of_agony: { name: "أشواك العذاب", slots: 1, icon: 6, desc: "أشواك تنطلق حولك عند تلقّي الضرر وتجرح الأعداء القريبين." },
  steady_body: { name: "الجسم الثابت", slots: 1, icon: 7, desc: "تراجع أقل بكثير عند تلقّي الضرر." },
  longnail: { name: "المسمار الطويل", slots: 2, icon: 8, desc: "+25% مدى ضربة المسمار." },
  sprintmaster: { name: "سيد العدو", slots: 1, icon: 9, desc: "+20% سرعة الجري." },
  quick_focus: { name: "التركيز السريع", slots: 3, icon: 10, desc: "الشفاء بالتركيز أسرع بنسبة ملحوظة." },
  baldur_shell: { name: "صدفة بالدر", slots: 2, icon: 11, desc: "درع يحميك من أول ضربة أثناء التركيز أو الشحن." },
  lifeblood_heart: { name: "قلب دم الحياة", slots: 2, icon: 12, desc: "+2 من أقنعة دم الحياة عند الجلوس على المقعد." },
  dashmaster: { name: "سيد الاندفاع", slots: 2, icon: 13, desc: "اندفاع أسرع تبريدًا، ويتيح الاندفاع للأسفل." },
  heavy_blow: { name: "الضربة الثقيلة", slots: 2, icon: 14, desc: "ضربات المسمار تدفع الأعداء بقوة أكبر." },
  quick_slash: { name: "القطع السريع", slots: 3, icon: 15, desc: "+25% سرعة ضرب المسمار." },
  mark_of_pride: { name: "وسام الفخر", slots: 3, icon: 16, desc: "+25% مدى ضربة المسمار." },
  spell_twister: { name: "ملتوي التعاويذ", slots: 2, icon: 17, desc: "تكلفة التعاويذ والتركيز 24 روحًا بدل 33." },
  shaman_stone: { name: "حجر الشامان", slots: 3, icon: 18, desc: "+25% ضرر التعاويذ." },
  soul_eater: { name: "آكل الروح", slots: 4, icon: 19, desc: "+6 روح إضافية مع كل ضربة مسمار." },
  glowing_womb: { name: "الرحم المتوهج", slots: 2, icon: 20, desc: "يولّد رضعًا متفجرين يهاجمون أعداءك دوريًا." },
  nailmasters_glory: { name: "مجد سيد المسمار", slots: 1, icon: 21, desc: "شحن الضربة العظمى أسرع." },
};

const core = {
  id: "core",
  version: 2,
  images: {
    knight: "assets/core/knight.png",
    enemies: "assets/core/enemies.png",
    fx: "assets/core/fx.png",
    props: "assets/core/props.png",
    bosses: "assets/core/bosses.png",
    charms: "assets/core/charms.png",
  },
  knight: {
    image: "knight", cellW: 32, cellH: 40, cols: 8, footY: 38,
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
    crawler: { name: "زاحف", hp: 10, damage: 1, w: 14, h: 10, speed: 26, gravity: true, geo: 2, kind: "walker",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [0, 1], fps: 6, anchorX: 12, anchorY: 22 } },
    flyer: { name: "طنّان", hp: 15, damage: 1, w: 16, h: 12, speed: 32, gravity: false, geo: 3, range: 54, bob: 7, kind: "flyer",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [4, 5], fps: 8, anchorX: 12, anchorY: 20 } },
    armored: { name: "الحارس المدرّع", hp: 35, damage: 1, w: 18, h: 16, speed: 15, gravity: true, geo: 6, kind: "walker",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [8, 9], fps: 5, anchorX: 12, anchorY: 22 } },
    hopper: { name: "القافز", hp: 15, damage: 1, w: 16, h: 12, speed: 34, gravity: true, geo: 4, kind: "hopper",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [12, 13], fps: 7, anchorX: 12, anchorY: 22 } },
    spitter: { name: "الباصق", hp: 20, damage: 1, w: 14, h: 16, speed: 0, gravity: true, geo: 5, kind: "spitter",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [14, 15], fps: 5, anchorX: 12, anchorY: 22 } },
    lobber: { name: "القاذف", hp: 22, damage: 1, w: 16, h: 14, speed: 12, gravity: true, geo: 5, kind: "lobber",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [16, 17], fps: 5, anchorX: 12, anchorY: 22 } },
    floater: { name: "العوّام", hp: 18, damage: 1, w: 18, h: 14, speed: 24, gravity: false, geo: 4, range: 64, bob: 9, kind: "flyer",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [18, 19], fps: 6, anchorX: 12, anchorY: 20 } },
    bomber: { name: "المتفجر", hp: 14, damage: 1, w: 14, h: 15, speed: 44, gravity: true, geo: 3, kind: "bomber",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [20, 21], fps: 8, anchorX: 12, anchorY: 22 } },
    sniper: { name: "القنّاص", hp: 18, damage: 1, w: 14, h: 16, speed: 0, gravity: true, geo: 6, kind: "sniper",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [22, 23], fps: 5, anchorX: 12, anchorY: 22 } },
    chargere: { name: "الاندفاعي الكريستالي", hp: 24, damage: 1, w: 18, h: 14, speed: 20, gravity: true, geo: 6, kind: "chargere",
      draw: { image: "enemies", cellW: 24, cellH: 24, cols: 4, frames: [24, 25], fps: 6, anchorX: 12, anchorY: 22 } },
  },
  charms: CHARMS,
  fx: { image: "fx", cell: 48, cols: 3, side: [0, 1, 2], up: [3, 4, 5], down: [6, 7, 8] },
  props: { image: "props", cellW: 32, cellH: 48, bench: 0, gate: 1, sign: 2, lamp: 3, chest: 4, grub: 5, station: 6 },
};

// ---------------------------------------------------------------------------
// ساحة التدريب (قاعة الاختبار سابقًا) — تابعة لديرتموث
// ---------------------------------------------------------------------------
const testMap = makeMap(60, 24, (t) => {
  t.solid(0, 0, 1, 24);
  t.solid(59, 0, 1, 24);
  t.solid(1, 20, 58, 4);
  t.spikes(36, 20, 4);
  t.solid(10, 0, 3, 1); t.solid(24, 0, 2, 2); t.solid(38, 0, 3, 1); t.solid(50, 0, 2, 2);
  t.platform(2, 15, 4); t.platform(15, 16, 5); t.platform(23, 13, 5); t.platform(31, 16, 4); t.platform(40, 14, 5);
});

const testPack = {
  id: "area.test", version: 2, deps: ["core"],
  area: { id: "test", name: "ساحة التدريب", subtitle: "تحت ديرتموث", music: "cavern", weather: "dust", baseColor: "#070e1a", vignette: 0.4 },
  images: { tiles: "assets/areas/test/tiles.png", bg_far: "assets/areas/test/bg_far.png", bg_mid: "assets/areas/test/bg_mid.png" },
  tileset: TILESET, background: BG,
  rooms: {
    test_hall: {
      name: "ساحة التدريب", subtitle: "تحت ديرتموث", cols: 60, rows: 24, map: testMap, respawnEnemies: 7,
      mapPos: { x: 0, y: 1 },
      spawns: { default: { col: 4, row: 19 }, from_town: { col: 52, row: 19 }, from_grove: { col: 51, row: 19 } },
      bench: { col: 7, row: 19 },
      lamps: [{ col: 2, row: 19 }, { col: 52, row: 19 }],
      signs: [
        { col: 11, row: 19, text: "ساحة تدريب الفارس تحت ديرتموث: تحرّك بالأسهم أو WASD، اقفز بالمسافة، اضرب بـ J، اندفع بـ K، واطلق الروح بـ L. أثناء الضرب وجّه الأعلى أو الأسفل، وفي الهواء اضغط ↓ لتنطّط على الأعداء والأشواك. على الهاتف استخدم العصا والأزرار على الشاشة." },
        { col: 49, row: 19, text: "البوابة تقود إلى ديرتموث. من هناك يمكنك النزول عبر البئر إلى مفترق الطرق المنسي." },
      ],
      gates: [
        { col: 55, row: 19, label: "الصعود إلى ديرتموث", to: { area: "area.dirtmouth", room: "town", spawn: "from_training" } },
      ],
      enemies: [
        { type: "crawler", col: 17, row: 15 }, { type: "crawler", col: 25, row: 12 }, { type: "crawler", col: 42, row: 13 },
        { type: "crawler", col: 28, row: 19 }, { type: "crawler", col: 33, row: 19 }, { type: "crawler", col: 46, row: 19 },
        { type: "flyer", col: 22, row: 7 }, { type: "flyer", col: 37, row: 8 }, { type: "flyer", col: 47, row: 7 },
      ],
    },
  },
};

// ---------------------------------------------------------------------------
// ديرتموث
// ---------------------------------------------------------------------------
const dirtPack = {
  id: "area.dirtmouth", version: 2, deps: ["core"],
  area: { id: "dirtmouth", name: "ديرتموث", subtitle: "بلدة على فوهة الهاوية", music: "town", weather: "dust", baseColor: "#0c0e13", vignette: 0.36 },
  images: { tiles: "assets/areas/dirtmouth/tiles.png", bg_far: "assets/areas/dirtmouth/bg_far.png", bg_mid: "assets/areas/dirtmouth/bg_mid.png" },
  tileset: TILESET, background: BG,
  rooms: {
    town: {
      name: "ديرتموث", subtitle: "بلدة على فوهة الهاوية", cols: 54, rows: 18,
      map: flat(54, 18, 14, (t) => { t.platform(6, 9, 5); t.platform(24, 10, 5); t.platform(40, 9, 6); t.solid(18, 0, 2, 2); t.solid(33, 0, 3, 1); }),
      respawnEnemies: 0, mapPos: { x: 1, y: 1 },
      spawns: { default: { col: 10, row: 13 }, from_training: { col: 4, row: 13 }, from_road: { col: 49, row: 13 }, from_cliff: { col: 28, row: 13 }, station: { col: 20, row: 13 } },
      bench: { col: 8, row: 13 },
      stations: [{ id: "dirt", col: 20, row: 13 }],
      lamps: [{ col: 5, row: 13 }, { col: 22, row: 13 }, { col: 38, row: 13 }, { col: 50, row: 13 }],
      npcs: [
        { id: "elder", name: "الشيخ", col: 16, row: 13, kind: "dialog", color: "#b9d6a0",
          lines: ["أهلًا بك في ديرتموث، أيها الفارس الصغير.", "تحتنا يمتدّ مفترق الطرق المنسي... وأنفاق أعمق لا يعرف نهايتها أحد.", "اجلس على المقعد لتستريح وتُحفَظ رحلتك. واحذر: الموت هنا لا يرحم، لكن روحك ستعود إلى المقعد."] },
        { id: "iselda", name: "إيزيلدا — الخرائط", col: 26, row: 13, kind: "shop", color: "#8fe6f2",
          lines: ["خرائط؟ عندي خرائط لكل منطقة... إن دفعتَ الجيو طبعًا."],
          items: [
            { id: "map_dirt", label: "خريطة ديرتموث", price: 30, desc: "تكشف خريطة البلدة.", action: { type: "map", area: "area.dirtmouth" } },
            { id: "map_cross", label: "خريطة مفترق الطرق", price: 40, desc: "تكشف خريطة مفترق الطرق المنسي.", action: { type: "map", area: "area.crossroads" } },
            { id: "map_green", label: "خريطة غرينباث", price: 40, desc: "تكشف خريطة غرينباث.", action: { type: "map", area: "area.greenpath" } },
          ] },
        { id: "sly", name: "سلي — متجر التمائم", col: 35, row: 13, kind: "shop", color: "#ffd58a",
          lines: ["آه، زبون! تمائم رائعة هنا... اختر بحكمة، ففتحاتك محدودة."],
          items: [
            { id: "buy_soul_catcher", label: "تميمة: صائد الروح", price: 100, desc: "«صائد الروح» — +3 روح لكل ضربة.", action: { type: "charm", charm: "soul_catcher" } },
            { id: "buy_steady_body", label: "تميمة: الجسم الثابت", price: 60, desc: "«الجسم الثابت» — تراجع أقل.", action: { type: "charm", charm: "steady_body" } },
            { id: "buy_notch_1", label: "ترقية فتحات التمائم (+2)", price: 200, desc: "يضيف فتحتين إلى حامل التمائم.", action: { type: "notch" } },
          ] },
        { id: "nailsmith", name: "سيد المسمار — الحداد", col: 44, row: 13, kind: "shop", color: "#cfe3f2",
          lines: ["مسمارك هشّ يا صغير. أستطيع تقويته... مقابل الجيو والعرق."],
          items: [
            { id: "nail_up_1", label: "ترقية المسمار (مستوى 2)", price: 250, desc: "يرفع ضرر المسمار من 5 إلى 8.", action: { type: "nail" } },
            { id: "buy_glory", label: "تميمة: مجد سيد المسمار", price: 150, desc: "«مجد سيد المسمار» — شحن الضربة العظمى أسرع.", action: { type: "charm", charm: "nailmasters_glory" } },
          ] },
      ],
      signs: [
        { col: 12, row: 13, text: "تحكم: الأسهم/WASD حركة • المسافة قفز • J ضربة مسمار • K اندفاع • L تعويذة/شفاء بالتركيز • E تفاعل • M الخريطة • Esc/P إيقاف. افتح قائمة الإيقاف للتمائم." },
        { col: 51, row: 13, text: "الطريق الغربي ينزل إلى «طريق البئر» ثم إلى مفترق الطرق المنسي. البئر قديم... وقديم جدًا." },
      ],
      gates: [
        { col: 2, row: 13, label: "النزول إلى ساحة التدريب", to: { area: "area.test", room: "test_hall", spawn: "from_town" } },
        { col: 52, row: 13, label: "طريق البئر إلى مفترق الطرق", to: { area: "area.dirtmouth", room: "road", spawn: "from_town" } },
        { col: 28, row: 15, label: "الصعود إلى الجرف", to: { area: "area.dirtmouth", room: "cliff", spawn: "default" } },
      ],
      enemies: [{ type: "flyer", col: 30, row: 6 }],
    },
    road: {
      name: "طريق البئر", subtitle: "نزول إلى الأعماق", cols: 40, rows: 16,
      map: flat(40, 16, 12, (t) => { t.platform(8, 9, 4); t.platform(20, 8, 5); t.platform(30, 9, 4); t.spikes(15, 12, 3); }),
      respawnEnemies: 7, mapPos: { x: 2, y: 1 },
      spawns: { default: { col: 4, row: 11 }, from_town: { col: 4, row: 11 }, from_cross: { col: 35, row: 11 } },
      lamps: [{ col: 4, row: 11 }, { col: 35, row: 11 }],
      signs: [{ col: 10, row: 11, text: "طريق البئر: أنفاق مظلمة تنتهي بمفترق الطرق المنسي. الأشواك في وسط الطريق — اقفز فوقها أو اندفع." }],
      gates: [
        { col: 2, row: 11, label: "العودة إلى ديرتموث", to: { area: "area.dirtmouth", room: "town", spawn: "from_road" } },
        { col: 37, row: 11, label: "النزول عبر فتحة البئر", to: { area: "area.crossroads", room: "hub", spawn: "from_dirt" } },
      ],
      enemies: [
        { type: "crawler", col: 14, row: 11 }, { type: "crawler", col: 24, row: 11 },
        { type: "flyer", col: 28, row: 5 }, { type: "hopper", col: 33, row: 11 },
      ],
    },
    cliff: {
      name: "جرف ديرتموث", subtitle: "رياح عاتية", cols: 36, rows: 16,
      map: flat(36, 16, 12, (t) => { t.platform(6, 9, 4); t.platform(16, 8, 5); t.platform(26, 9, 4); }),
      respawnEnemies: 7, mapPos: { x: 1, y: 0 },
      spawns: { default: { col: 4, row: 11 }, from_town: { col: 4, row: 11 } },
      signs: [{ col: 8, row: 11, text: "جرف ديرتموث: الرياح تعصف هنا. يقول الشيخ إن شيئًا ثمينًا سقط من عربة مسافر قديم..." }],
      gates: [
        { col: 2, row: 11, label: "النزول إلى ديرتموث", to: { area: "area.dirtmouth", room: "town", spawn: "from_cliff" } },
      ],
      pickups: [
        { type: "mask_shard", id: "mask_cliff", col: 30, row: 11 },
        { type: "grub", id: "grub_cliff", col: 18, row: 7 },
      ],
      enemies: [{ type: "flyer", col: 18, row: 4 }, { type: "flyer", col: 28, row: 5 }],
    },
  },
};

// ---------------------------------------------------------------------------
// مفترق الطرق المنسي
// ---------------------------------------------------------------------------
const crossBosses = {
  false_knight: { name: "الفارس الزائف", hp: 95, w: 40, h: 46, damage: 1, geo: 130, pattern: "false_knight",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [0, 1], fps: 4, anchorX: 24, anchorY: 47 } },
  gruz_mother: { name: "أم الجروز", hp: 70, w: 44, h: 36, damage: 1, geo: 80, pattern: "gruz",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [2, 3], fps: 6, anchorX: 24, anchorY: 40 } },
  mawlek: { name: "المفترس الكئيب", hp: 115, w: 44, h: 38, damage: 1, geo: 120, pattern: "mawlek",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [4, 5], fps: 5, anchorX: 24, anchorY: 42 } },
};

const crossPack = {
  id: "area.crossroads", version: 2, deps: ["core"],
  area: { id: "crossroads", name: "مفترق الطرق المنسي", subtitle: "قلب المملكة القديم", music: "crossroads", weather: "dust", baseColor: "#081120", vignette: 0.42 },
  images: { tiles: "assets/areas/crossroads/tiles.png", bg_far: "assets/areas/crossroads/bg_far.png", bg_mid: "assets/areas/crossroads/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: crossBosses,
  rooms: {
    hub: {
      name: "مفترق الطرق", subtitle: "المحور المركزي", cols: 58, rows: 22,
      map: flat(58, 22, 18, (t) => {
        t.platform(6, 14, 5); t.platform(16, 12, 6); t.platform(28, 14, 5); t.platform(40, 12, 6);
        t.spikes(33, 18, 3); t.solid(48, 0, 2, 2);
      }),
      respawnEnemies: 7, mapPos: { x: 2, y: 2 },
      spawns: { default: { col: 8, row: 17 }, from_dirt: { col: 8, row: 17 }, from_east: { col: 52, row: 17 }, from_west: { col: 8, row: 17 }, from_gruz: { col: 30, row: 17 }, from_mawlek: { col: 18, row: 17 }, from_lower: { col: 24, row: 17 }, station: { col: 20, row: 17 } },
      bench: { col: 10, row: 17 },
      stations: [{ id: "cross", col: 20, row: 17 }],
      lamps: [{ col: 6, row: 17 }, { col: 28, row: 17 }, { col: 52, row: 17 }],
      signs: [{ col: 14, row: 17, text: "مفترق الطرق المنسي: شرقًا إلى غرينباث، غربًا إلى عشّ اليرقات، وفي الأعماق... الفارس الزائف ينتظر في الساحة الشرقية." }],
      gates: [
        { col: 2, row: 17, label: "الصعود إلى ديرتموث", to: { area: "area.dirtmouth", room: "road", spawn: "from_cross" } },
        { col: 55, row: 17, label: "شرقًا إلى غرينباث", to: { area: "area.crossroads", room: "east", spawn: "from_hub" } },
        { col: 5, row: 11, label: "غربًا: كهف اليرقات", to: { area: "area.crossroads", room: "west", spawn: "from_hub" } },
        { col: 30, row: 17, label: "عشّ أم الجروز", to: { area: "area.crossroads", room: "gruz_nest", spawn: "default" } },
        { col: 18, row: 17, label: "حفرة المفترس", to: { area: "area.crossroads", room: "mawlek_pit", spawn: "default" } },
        { col: 24, row: 15, label: "النزول إلى البئر السفلي", to: { area: "area.crossroads", room: "lower", spawn: "from_hub" } },
      ],
      enemies: [
        { type: "crawler", col: 16, row: 17 }, { type: "crawler", col: 22, row: 17 }, { type: "hopper", col: 27, row: 17 },
        { type: "armored", col: 38, row: 17 }, { type: "flyer", col: 20, row: 9 }, { type: "flyer", col: 45, row: 8 },
        { type: "spitter", col: 46, row: 17 },
      ],
    },
    east: {
      name: "الجناح الشرقي", subtitle: "طريق غرينباث", cols: 48, rows: 20,
      map: flat(48, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(38, 12, 5); t.spikes(30, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 3, y: 2 },
      spawns: { default: { col: 6, row: 15 }, from_hub: { col: 6, row: 15 }, from_false: { col: 24, row: 15 }, from_green: { col: 42, row: 15 }, from_fungal: { col: 42, row: 15 } },
      bench: { col: 8, row: 15 },
      lamps: [{ col: 6, row: 15 }, { col: 42, row: 15 }],
      npcs: [
        { id: "merchant_east", name: "التاجر المسافر", col: 16, row: 15, kind: "shop", color: "#f3a7c8",
          lines: ["تمائم وخرائط وأسرار... كل شيء له ثمن يا فارس."],
          items: [
            { id: "buy_gathering", label: "تميمة: سرب الجمع", price: 120, desc: "«سرب الجمع» — جيو ينجذب إليك.", action: { type: "charm", charm: "gathering_swarm" } },
            { id: "buy_compass", label: "تميمة: بوصلة الشارد", price: 60, desc: "«بوصلة الشارد» — موقعك على الخريطة.", action: { type: "charm", charm: "wayward_compass" } },
          ] },
      ],
      signs: [{ col: 12, row: 15, text: "الجناح الشرقي: بوابة غرينباث في الطرف الشرقي. وساحة الفارس الزائف خلف البوابة في الأعلى." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى المفترق", to: { area: "area.crossroads", room: "hub", spawn: "from_east" } },
        { col: 45, row: 15, label: "إلى غرينباث", to: { area: "area.greenpath", room: "entry", spawn: "from_cross" } },
        { col: 24, row: 11, label: "ساحة الفارس الزائف", to: { area: "area.crossroads", room: "false_arena", spawn: "default" } },
        { col: 46, row: 15, label: "إلى قفار الفطريات", to: { area: "area.fungal", room: "entry", spawn: "from_cross" } },
      ],
      pickups: [{ type: "charm", id: "chest_stalwart", col: 41, row: 11, charm: "stalwart_shell" }],
      enemies: [
        { type: "crawler", col: 14, row: 15 }, { type: "armored", col: 28, row: 15 },
        { type: "hopper", col: 36, row: 15 }, { type: "flyer", col: 20, row: 7 },
      ],
    },
    west: {
      name: "كهف اليرقات", subtitle: "أصوات صغيرة", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(20, 11, 5); t.platform(32, 12, 5); t.spikes(26, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 1, y: 2 },
      spawns: { default: { col: 6, row: 15 }, from_hub: { col: 6, row: 15 } },
      lamps: [{ col: 6, row: 15 }, { col: 40, row: 15 }],
      npcs: [
        { id: "grubfather", name: "والد اليرقات", col: 12, row: 15, kind: "grubfather", color: "#ffe2a8",
          lines: ["يرقاتي الصغيرة ضائعة في الأنفاق... أنقذها وأعدها إليّ، وسأكافئك بسخاء."] },
      ],
      gates: [{ col: 2, row: 15, label: "العودة إلى المفترق", to: { area: "area.crossroads", room: "hub", spawn: "from_west" } },
        { col: 42, row: 15, label: "إلى وادي الضباب", to: { area: "area.fogcanyon", room: "entry", spawn: "from_cross" } }],
      pickups: [
        { type: "grub", id: "grub_west1", col: 22, row: 15 },
        { type: "grub", id: "grub_west2", col: 35, row: 11 },
        { type: "charm", id: "chest_fury", col: 41, row: 15, charm: "fury_of_fallen" },
      ],
      enemies: [{ type: "crawler", col: 18, row: 15 }, { type: "flyer", col: 28, row: 7 }, { type: "hopper", col: 33, row: 15 }],
    },
    lower: {
      name: "البئر السفلي", subtitle: "هواء رطب", cols: 40, rows: 24,
      map: flat(40, 24, 20, (t) => { t.platform(8, 16, 5); t.platform(18, 13, 5); t.platform(28, 16, 5); t.spikes(14, 20, 3); t.spikes(24, 20, 3); }),
      respawnEnemies: 7, mapPos: { x: 2, y: 3 },
      spawns: { default: { col: 6, row: 19 }, from_hub: { col: 6, row: 19 } },
      gates: [{ col: 2, row: 19, label: "الصعود إلى المفترق", to: { area: "area.crossroads", room: "hub", spawn: "from_lower" } }],
      pickups: [
        { type: "vessel", id: "vessel_lower", col: 31, row: 19 },
        { type: "grub", id: "grub_lower", col: 20, row: 12 },
        { type: "geo_cache", id: "geo_lower", col: 35, row: 19, amount: 100 },
      ],
      enemies: [{ type: "armored", col: 20, row: 19 }, { type: "spitter", col: 30, row: 19 }, { type: "flyer", col: 18, row: 10 }],
    },
    gruz_nest: {
      name: "عشّ أم الجروز", subtitle: "أجنحة وغضب", cols: 36, rows: 18,
      map: flat(36, 18, 14, (t) => { t.platform(8, 10, 5); t.platform(22, 10, 5); }),
      respawnEnemies: 0, mapPos: { x: 2, y: 1 }, boss: "gruz_mother",
      spawns: { default: { col: 5, row: 13 } },
      signs: [{ col: 8, row: 13, text: "عشّ أم الجروز: ذبابة ضخمة تحمي صغارها. ستغلق البوابة خلفك حتى تنهي القتال... أو تسقط." }],
      gates: [{ col: 2, row: 13, label: "العودة إلى المفترق", to: { area: "area.crossroads", room: "hub", spawn: "from_gruz" } }],
      enemies: [],
    },
    mawlek_pit: {
      name: "حفرة المفترس", subtitle: "جوع أعمى", cols: 40, rows: 20,
      map: flat(40, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(24, 12, 5); t.spikes(18, 16, 4); }),
      respawnEnemies: 0, mapPos: { x: 2, y: 4 }, boss: "mawlek",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "حفرة المفترس الكئيب: يبصق كتلًا لزجة ويقفز بعنف. قاتله من المنصات." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى المفترق", to: { area: "area.crossroads", room: "hub", spawn: "from_mawlek" } }],
      enemies: [],
    },
    false_arena: {
      name: "ساحة الفارس الزائف", subtitle: "مطرقة الحارس", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(20, 11, 6); t.platform(32, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 3, y: 3 }, boss: "false_knight",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "ساحة الفارس الزائف: حارسٌ عملاق بمطرقة مرعبة. ارتقِ المنصات حين يضرب الأرض." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى الجناح الشرقي", to: { area: "area.crossroads", room: "east", spawn: "from_false" } }],
      enemies: [],
    },
  },
};

// ---------------------------------------------------------------------------
// غرينباث (موسّعة)
// ---------------------------------------------------------------------------
const greenBosses = {
  vengefly_king: { name: "ملك الذباب المنتقم", hp: 55, w: 36, h: 32, damage: 1, geo: 70, pattern: "vengefly",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [6, 7], fps: 7, anchorX: 24, anchorY: 36 } },
  hornet: { name: "هورنت", hp: 125, w: 30, h: 40, damage: 1, geo: 150, pattern: "hornet",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [8, 9], fps: 6, anchorX: 24, anchorY: 44 } },
  moss_charger: { name: "حامل الطحالب الضخم", hp: 105, w: 44, h: 34, damage: 1, geo: 110, pattern: "charger",
    draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [10, 11], fps: 5, anchorX: 24, anchorY: 40 } },
};

const greenPack = {
  id: "area.greenpath", version: 2, deps: ["core"],
  area: { id: "greenpath", name: "غرينباث", subtitle: "حدائق مورقة على أطراف المملكة", music: "grove", weather: "spores", baseColor: "#04100f", vignette: 0.34 },
  images: { tiles: "assets/areas/greenpath/tiles.png", bg_far: "assets/areas/greenpath/bg_far.png", bg_mid: "assets/areas/greenpath/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: greenBosses,
  rooms: {
    entry: {
      name: "مدخل غرينباث", subtitle: "أوراق وأحماض", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(34, 12, 5); t.spikes(20, 16, 3); t.solid(14, 0, 2, 1); }),
      respawnEnemies: 7, mapPos: { x: 4, y: 2 }, boss: "vengefly_king", bossLock: false,
      spawns: { default: { col: 6, row: 15 }, from_cross: { col: 6, row: 15 }, from_grove: { col: 40, row: 15 } },
      bench: { col: 8, row: 15 },
      lamps: [{ col: 6, row: 15 }, { col: 40, row: 15 }],
      signs: [{ col: 12, row: 15, text: "غرينباث: حدائق خضراء متوهجة. ملك الذباب المنتقم يحرس المدخل — قاتله أو تجاوزه بسرعة." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى مفترق الطرق", to: { area: "area.crossroads", room: "east", spawn: "from_green" } },
        { col: 42, row: 15, label: "داخل الغابة: البستان", to: { area: "area.greenpath", room: "grove", spawn: "from_entry" } },
      ],
      pickups: [
        { type: "charm", id: "chest_thorns", col: 26, row: 10, charm: "thorns_of_agony" },
        { type: "grub", id: "grub_entry", col: 36, row: 11 },
      ],
      enemies: [
        { type: "hopper", col: 16, row: 15 }, { type: "spitter", col: 30, row: 15 },
        { type: "flyer", col: 22, row: 7 }, { type: "crawler", col: 38, row: 15 },
      ],
    },
    grove: {
      name: "بستان غرينباث", subtitle: "قلب الغابة", cols: 54, rows: 22,
      map: flat(54, 22, 18, (t) => {
        t.platform(8, 14, 5); t.platform(18, 12, 6); t.platform(30, 14, 5); t.platform(42, 12, 6);
        t.spikes(24, 18, 4); t.spikes(40, 18, 3); t.solid(14, 0, 2, 1); t.solid(36, 0, 3, 1);
      }),
      respawnEnemies: 7, mapPos: { x: 5, y: 2 },
      spawns: { default: { col: 6, row: 17 }, from_entry: { col: 6, row: 17 }, from_test: { col: 6, row: 17 }, from_hornet: { col: 30, row: 17 }, from_moss: { col: 48, row: 17 } },
      bench: { col: 8, row: 17 },
      lamps: [{ col: 6, row: 17 }, { col: 50, row: 17 }],
      signs: [
        { col: 14, row: 17, text: "بستان غرينباث: الأشواك النباتية في كل مكان. هورنت تتربص في الساحة العليا، وحامل الطحالب الضخم في العرين الشرقي." },
        { col: 44, row: 17, text: "عرين حامل الطحالب الضخم شرقًا. يندفع بجنون... اجعله يرتطم بالجدار ثم اضرب." },
      ],
      gates: [
        { col: 2, row: 17, label: "العودة إلى مدخل غرينباث", to: { area: "area.greenpath", room: "entry", spawn: "from_grove" } },
        { col: 30, row: 13, label: "ساحة هورنت", to: { area: "area.greenpath", room: "hornet_arena", spawn: "default" } },
        { col: 51, row: 17, label: "عرين حامل الطحالب", to: { area: "area.greenpath", room: "moss_den", spawn: "default" } },
      ],
      pickups: [
        { type: "charm", id: "chest_longnail", col: 45, row: 11, charm: "longnail" },
        { type: "grub", id: "grub_grove", col: 20, row: 11 },
        { type: "geo_cache", id: "geo_grove", col: 27, row: 17, amount: 80 },
      ],
      enemies: [
        { type: "crawler", col: 16, row: 17 }, { type: "armored", col: 26, row: 17 }, { type: "hopper", col: 34, row: 17 },
        { type: "spitter", col: 44, row: 17 }, { type: "flyer", col: 22, row: 8 }, { type: "flyer", col: 46, row: 7 },
      ],
    },
    hornet_arena: {
      name: "ساحة هورنت", subtitle: "اختبار الفارس", cols: 40, rows: 20,
      map: flat(40, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(18, 11, 6); t.platform(28, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 5, y: 1 }, boss: "hornet",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "ساحة هورنت: حارسة غرينباث تختبر جدارتك. رمحها سريع وخيوطها أسرع. لا تتوقف عن الحركة." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى البستان", to: { area: "area.greenpath", room: "grove", spawn: "from_hornet" } }],
      enemies: [],
    },
    moss_den: {
      name: "عرين حامل الطحالب", subtitle: "اندفاع أعمى", cols: 46, rows: 20,
      map: flat(46, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 6); t.platform(36, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 6, y: 2 }, boss: "moss_charger",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "عرين حامل الطحالب الضخم: يندفع في الأنفاق ويتوقف لحظة بعد الارتطام. تلك لحظتك للضرب." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى البستان", to: { area: "area.greenpath", room: "grove", spawn: "from_moss" } },
        { col: 43, row: 15, label: "شرقًا إلى البحيرة", to: { area: "area.greenpath", room: "lake", spawn: "from_moss" } },
      ],
      enemies: [],
    },
    lake: {
      name: "بحيرة غرينباث", subtitle: "مياه ساكنة", cols: 42, rows: 20,
      map: flat(42, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(20, 11, 5); t.platform(30, 12, 5); t.spikes(16, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 7, y: 2 },
      spawns: { default: { col: 6, row: 15 }, from_moss: { col: 6, row: 15 } },
      bench: { col: 8, row: 15 },
      lamps: [{ col: 6, row: 15 }, { col: 38, row: 15 }],
      signs: [{ col: 14, row: 15, text: "بحيرة غرينباث: هدوء قبل العواصف القادمة. المرحلة التالية ستفتح قفار الفطريات ومدينة الدموع." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى العرين", to: { area: "area.greenpath", room: "moss_den", spawn: "default" } }],
      pickups: [{ type: "grub", id: "grub_lake", col: 32, row: 11 }],
      enemies: [{ type: "hopper", col: 18, row: 15 }, { type: "flyer", col: 26, row: 7 }, { type: "spitter", col: 34, row: 15 }],
    },
  },
};

// ---------------------------------------------------------------------------
// المرحلة 3: قفار الفطريات
// ---------------------------------------------------------------------------
const fungalPack = {
  id: "area.fungal", version: 3, deps: ["core"],
  area: { id: "fungal", name: "قفار الفطريات", subtitle: "فطر عملاق وأبواغ بنفسجية", music: "fungal", weather: "spores", baseColor: "#120818", vignette: 0.4 },
  images: { tiles: "assets/areas/fungal/tiles.png", bg_far: "assets/areas/fungal/bg_far.png", bg_mid: "assets/areas/fungal/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: {
    mantis_lords: { name: "سيدات السرعوف", hp: 185, w: 34, h: 42, damage: 1, geo: 180, pattern: "mantis",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [12, 13], fps: 6, anchorX: 24, anchorY: 46 } },
  },
  rooms: {
    entry: {
      name: "مدخل قفار الفطريات", subtitle: "رائحة الأبواغ", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(34, 12, 5); t.acid(20, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 4, y: 2 },
      spawns: { default: { col: 6, row: 15 }, from_cross: { col: 6, row: 15 }, from_village: { col: 40, row: 15 } },
      lamps: [{ col: 6, row: 15 }, { col: 40, row: 15 }],
      signs: [{ col: 12, row: 15, text: "قفار الفطريات: برك الحمض الأخضر تحرق الأقدام. اقفز فوقها، أو اندفع عبرها بسرعة." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى مفترق الطرق", to: { area: "area.crossroads", room: "east", spawn: "from_fungal" } },
        { col: 42, row: 15, label: "إلى قرية الفطريات", to: { area: "area.fungal", room: "village", spawn: "from_entry" } },
      ],
      enemies: [
        { type: "hopper", col: 16, row: 15 }, { type: "lobber", col: 28, row: 15 },
        { type: "flyer", col: 22, row: 7 }, { type: "crawler", col: 36, row: 15 },
      ],
    },
    village: {
      name: "قرية الفطريات", subtitle: "بيوت على سيقان", cols: 50, rows: 22,
      map: flat(50, 22, 18, (t) => { t.platform(8, 14, 5); t.platform(22, 13, 6); t.platform(38, 14, 5); t.spikes(30, 18, 3); }),
      respawnEnemies: 7, mapPos: { x: 5, y: 2 },
      spawns: { default: { col: 8, row: 17 }, from_entry: { col: 8, row: 17 }, from_fields: { col: 44, row: 17 }, from_secret: { col: 48, row: 17 }, from_fog: { col: 46, row: 17 } },
      bench: { col: 10, row: 17 },
      stations: [{ id: "fungal", col: 14, row: 17 }],
      lamps: [{ col: 8, row: 17 }, { col: 44, row: 17 }],
      npcs: [
        { id: "fungal_merchant", name: "تاجر الفطريات", col: 20, row: 17, kind: "shop", color: "#f0a8c8",
          lines: ["فطر طازج وتمائم... كل شيء ينمو هنا بسرعة، حتى الأسعار."],
          items: [
            { id: "buy_womb", label: "تميمة: الرحم المتوهج", price: 150, desc: "«الرحم المتوهج» — رضع متفجرون يهاجمون الأعداء.", action: { type: "charm", charm: "glowing_womb" } },
          ] },
        { id: "mantis_elder", name: "شيخ السرعوف", col: 34, row: 17, kind: "dialog", color: "#e8d9a8",
          lines: ["سيدات السرعوف حارسات هذه القفار منذ الأزل.", "اهزمهنّ في الساحة الشرقية... وستنال «مخالب السرعوف»: قفزًا على الجدران وانزلاقًا عليها.", "اضغط باتجاه الجدار واقفز لتسلّقه، وحافظ على الاتجاه للانزلاق البطيء."] },
      ],
      signs: [{ col: 16, row: 17, text: "قرية الفطريات: محطة الغزلان هنا تنقلك بين ديرتموث ومفترق الطرق ومدينة الدموع بعد اكتشافها." }],
      gates: [
        { col: 2, row: 17, label: "العودة إلى المدخل", to: { area: "area.fungal", room: "entry", spawn: "from_village" } },
        { col: 47, row: 17, label: "إلى حقول الأبواغ", to: { area: "area.fungal", room: "fields", spawn: "from_village" } },
        { col: 48, row: 13, label: "غرفة سرية (تحتاج مخالب السرعوف)", requires: "wallJump", to: { area: "area.fungal", room: "secret", spawn: "default" } },
        { col: 46, row: 17, label: "إلى كوخ الشامان في وادي الضباب", to: { area: "area.fogcanyon", room: "hut", spawn: "from_fungal" } },
      ],
      pickups: [{ type: "grub", id: "grub_fungal_village", col: 24, row: 12 }],
      enemies: [{ type: "floater", col: 28, row: 9 }, { type: "crawler", col: 36, row: 17 }],
    },
    fields: {
      name: "حقول الأبواغ", subtitle: "ساحة السرعوف شرقًا", cols: 52, rows: 22,
      map: flat(52, 22, 18, (t) => {
        t.platform(8, 14, 5); t.platform(20, 13, 6); t.platform(34, 14, 5);
        t.acid(14, 18, 4); t.acid(28, 18, 4); t.spikes(42, 18, 3);
      }),
      respawnEnemies: 7, mapPos: { x: 6, y: 2 },
      spawns: { default: { col: 6, row: 17 }, from_village: { col: 6, row: 17 }, from_mantis: { col: 26, row: 17 }, from_city: { col: 48, row: 17 } },
      bench: { col: 8, row: 17 },
      lamps: [{ col: 6, row: 17 }, { col: 48, row: 17 }],
      signs: [{ col: 14, row: 17, text: "حقول الأبواغ: برك حمض وأشواك. ساحة سيدات السرعوف في المنتصف — البوابة العلوية. وشرقًا طريق إلى مدينة الدموع." }],
      gates: [
        { col: 2, row: 17, label: "العودة إلى القرية", to: { area: "area.fungal", room: "village", spawn: "from_fields" } },
        { col: 26, row: 13, label: "ساحة سيدات السرعوف", to: { area: "area.fungal", room: "mantis_arena", spawn: "default" } },
        { col: 49, row: 17, label: "إلى مدينة الدموع", to: { area: "area.city", room: "entrance", spawn: "from_fungal" } },
      ],
      pickups: [
        { type: "charm", id: "chest_dashmaster", col: 37, row: 13, charm: "dashmaster" },
        { type: "grub", id: "grub_fields", col: 22, row: 12 },
      ],
      enemies: [
        { type: "bomber", col: 18, row: 17 }, { type: "lobber", col: 32, row: 17 }, { type: "armored", col: 40, row: 17 },
        { type: "floater", col: 24, row: 8 }, { type: "hopper", col: 46, row: 17 },
      ],
    },
    mantis_arena: {
      name: "ساحة سيدات السرعوف", subtitle: "ثلاثة في واحد", cols: 42, rows: 20,
      map: flat(42, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(19, 11, 6); t.platform(30, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 6, y: 1 }, boss: "mantis_lords",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "ساحة سيدات السرعوف: ثلاث مقاتلات في جسد واحد. اندفاعات ثلاثية ومطر رماح. كافأتهنّ: «مخالب السرعوف» للقفز الجداري!" }],
      gates: [{ col: 2, row: 15, label: "العودة إلى الحقول", to: { area: "area.fungal", room: "fields", spawn: "from_mantis" } }],
      enemies: [],
    },
    secret: {
      name: "غرفة الفطريات السرية", subtitle: "صدفة قديمة", cols: 36, rows: 18,
      map: flat(36, 18, 14, (t) => { t.platform(8, 10, 5); t.platform(22, 10, 5); t.spikes(16, 14, 4); }),
      respawnEnemies: 7, mapPos: { x: 5, y: 3 },
      spawns: { default: { col: 5, row: 13 } },
      gates: [{ col: 2, row: 13, label: "العودة إلى القرية", to: { area: "area.fungal", room: "village", spawn: "from_secret" } }],
      pickups: [
        { type: "charm", id: "chest_baldur", col: 24, row: 9, charm: "baldur_shell" },
        { type: "grub", id: "grub_fungal_secret", col: 10, row: 9 },
      ],
      enemies: [{ type: "armored", col: 20, row: 13 }, { type: "bomber", col: 28, row: 13 }],
    },
  },
};

// ---------------------------------------------------------------------------
// المرحلة 3: وادي الضباب
// ---------------------------------------------------------------------------
const fogPack = {
  id: "area.fogcanyon", version: 3, deps: ["core"],
  area: { id: "fogcanyon", name: "وادي الضباب", subtitle: "قناديل عائمة وضباب أخضر", music: "fog", weather: "dust", baseColor: "#071410", vignette: 0.44 },
  images: { tiles: "assets/areas/fogcanyon/tiles.png", bg_far: "assets/areas/fogcanyon/bg_far.png", bg_mid: "assets/areas/fogcanyon/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: {
    uumuu: { name: "أومو", hp: 150, w: 48, h: 40, damage: 1, geo: 140, pattern: "uumuu",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [14, 15], fps: 5, anchorX: 24, anchorY: 44 } },
  },
  rooms: {
    entry: {
      name: "مدخل وادي الضباب", subtitle: "ضباب كثيف", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(34, 12, 5); t.acid(20, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 1, y: 3 },
      spawns: { default: { col: 6, row: 15 }, from_cross: { col: 6, row: 15 }, from_lake: { col: 22, row: 15 }, from_hut: { col: 40, row: 15 }, from_gorge: { col: 42, row: 15 } },
      signs: [{ col: 12, row: 15, text: "وادي الضباب: الضباب يخفي الأعداء والطريق. القناديل العائمة ليست كلها أصدقاء..." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى مفترق الطرق", to: { area: "area.crossroads", room: "west", spawn: "default" } },
        { col: 22, row: 15, label: "بحيرة أومو", to: { area: "area.fogcanyon", room: "lake", spawn: "default" } },
        { col: 40, row: 15, label: "كوخ الشامان", to: { area: "area.fogcanyon", room: "hut", spawn: "from_entry" } },
        { col: 42, row: 11, label: "مضيق الأصداء", to: { area: "area.fogcanyon", room: "gorge", spawn: "default" } },
      ],
      enemies: [
        { type: "floater", col: 18, row: 9 }, { type: "lobber", col: 26, row: 15 },
        { type: "flyer", col: 32, row: 7 }, { type: "hopper", col: 36, row: 15 },
      ],
    },
    lake: {
      name: "بحيرة أومو", subtitle: "قنديل عملاق", cols: 42, rows: 20,
      map: flat(42, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(19, 11, 6); t.platform(30, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 1, y: 4 }, boss: "uumuu",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 8, row: 15, text: "بحيرة أومو: قنديل عملاق تحميه قناديل صغيرة تدور حوله. اقتل الحراس أولًا... أو تجرّب ضرب الدرع." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى المدخل", to: { area: "area.fogcanyon", room: "entry", spawn: "from_lake" } }],
      enemies: [],
    },
    hut: {
      name: "كوخ الشامان", subtitle: "حجر وحكمة", cols: 38, rows: 18,
      map: flat(38, 18, 14, (t) => { t.platform(10, 10, 5); t.platform(24, 11, 5); }),
      respawnEnemies: 7, mapPos: { x: 2, y: 3 },
      spawns: { default: { col: 5, row: 13 }, from_entry: { col: 5, row: 13 }, from_fungal: { col: 33, row: 13 } },
      lamps: [{ col: 5, row: 13 }, { col: 33, row: 13 }],
      npcs: [
        { id: "shaman", name: "الشامان", col: 16, row: 13, kind: "shop", color: "#b7e878",
          lines: ["الروح تتدفق في كل شيء... حتى في مسمارك الصغير.", "اشترِ «حجر الشامان» وستقوى تعاويذك كثيرًا."],
          items: [
            { id: "buy_shaman", label: "تميمة: حجر الشامان", price: 220, desc: "«حجر الشامان» — +25% ضرر التعاويذ.", action: { type: "charm", charm: "shaman_stone" } },
          ] },
      ],
      gates: [
        { col: 2, row: 13, label: "العودة إلى المدخل", to: { area: "area.fogcanyon", room: "entry", spawn: "from_hut" } },
        { col: 35, row: 13, label: "إلى قرية الفطريات", to: { area: "area.fungal", room: "village", spawn: "from_fog" } },
      ],
      pickups: [{ type: "grub", id: "grub_fog_hut", col: 26, row: 10 }],
      enemies: [{ type: "floater", col: 20, row: 7 }, { type: "crawler", col: 28, row: 13 }],
    },
    gorge: {
      name: "مضيق الأصداء", subtitle: "أشباح الضباب", cols: 46, rows: 22,
      map: flat(46, 22, 18, (t) => {
        t.platform(8, 14, 5); t.platform(18, 12, 6); t.platform(30, 14, 5);
        t.acid(14, 18, 4); t.spikes(36, 18, 4);
      }),
      respawnEnemies: 7, mapPos: { x: 2, y: 4 },
      spawns: { default: { col: 5, row: 17 } },
      signs: [{ col: 10, row: 17, text: "مضيق الأصداء: صرخة الأشباح هنا... تعلّم «أشباح العواء» (اضغط تعويذة + أعلى) لتفجر الأعداء فوقك." }],
      gates: [{ col: 2, row: 17, label: "العودة إلى المدخل", to: { area: "area.fogcanyon", room: "entry", spawn: "from_gorge" } }],
      pickups: [
        { type: "spell", id: "spell_wraiths", col: 32, row: 13, spell: "wraiths" },
        { type: "charm", id: "chest_twister", col: 21, row: 11, charm: "spell_twister" },
        { type: "grub", id: "grub_gorge", col: 44, row: 17 },
      ],
      enemies: [
        { type: "sniper", col: 28, row: 17 }, { type: "floater", col: 20, row: 8 }, { type: "bomber", col: 38, row: 17 },
      ],
    },
  },
};

// ---------------------------------------------------------------------------
// المرحلة 3: مدينة الدموع
// ---------------------------------------------------------------------------
const cityPack = {
  id: "area.city", version: 3, deps: ["core"],
  area: { id: "city", name: "مدينة الدموع", subtitle: "أبراج زرقاء ومطر دائم", music: "city", weather: "dust", baseColor: "#0a1420", vignette: 0.38 },
  images: { tiles: "assets/areas/city/tiles.png", bg_far: "assets/areas/city/bg_far.png", bg_mid: "assets/areas/city/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: {
    soul_master: { name: "سيد الروح", hp: 175, w: 38, h: 42, damage: 1, geo: 200, pattern: "soul_master",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [16, 17], fps: 5, anchorX: 24, anchorY: 46 } },
    soul_warrior: { name: "محارب الروح", hp: 95, w: 32, h: 40, damage: 1, geo: 100, pattern: "soul_warrior", mul: 0.72,
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [18, 19], fps: 7, anchorX: 24, anchorY: 44 } },
    watcher_knights: { name: "فرسان الحراس", hp: 85, w: 36, h: 38, damage: 1, geo: 60, pattern: "watcher", group: "watcher_knights",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [20, 21], fps: 6, anchorX: 24, anchorY: 42 } },
    collector: { name: "الجامع", hp: 155, w: 36, h: 44, damage: 1, geo: 170, pattern: "collector",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [22, 23], fps: 5, anchorX: 24, anchorY: 47 } },
  },
  rooms: {
    entrance: {
      name: "بوابة مدينة الدموع", subtitle: "نحو الأبراج", cols: 46, rows: 20,
      map: flat(46, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(36, 12, 5); t.spikes(28, 16, 3); }),
      respawnEnemies: 7, mapPos: { x: 7, y: 2 },
      spawns: { default: { col: 8, row: 15 }, from_fungal: { col: 8, row: 15 }, from_plaza: { col: 42, row: 15 }, station: { col: 12, row: 15 } },
      bench: { col: 10, row: 15 },
      stations: [{ id: "city", col: 12, row: 15 }],
      lamps: [{ col: 6, row: 15 }, { col: 42, row: 15 }],
      signs: [{ col: 16, row: 15, text: "مدينة الدموع: عاصمة هالونست السابقة. المطر لا يتوقف هنا أبدًا. البرج الشرقي يضم سيد الروح... ومكان روحك المظلمة شرقي الساحة." }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى قفار الفطريات", to: { area: "area.fungal", room: "fields", spawn: "from_city" } },
        { col: 44, row: 15, label: "إلى ساحة المدينة", to: { area: "area.city", room: "plaza", spawn: "from_entrance" } },
      ],
      pickups: [{ type: "grub", id: "grub_city_gate", col: 38, row: 11 }],
      enemies: [
        { type: "floater", col: 20, row: 8 }, { type: "armored", col: 26, row: 15 },
        { type: "sniper", col: 34, row: 15 }, { type: "flyer", col: 30, row: 6 },
      ],
    },
    plaza: {
      name: "ساحة المدينة", subtitle: "أسواق مبللة", cols: 54, rows: 22,
      map: flat(54, 22, 18, (t) => { t.platform(8, 14, 5); t.platform(22, 13, 6); t.platform(40, 14, 5); t.spikes(30, 18, 3); }),
      respawnEnemies: 7, mapPos: { x: 8, y: 2 },
      spawns: { default: { col: 8, row: 17 }, from_entrance: { col: 8, row: 17 }, from_tower: { col: 30, row: 17 }, from_archives: { col: 16, row: 17 }, from_sanctum: { col: 46, row: 17 }, from_crystal: { col: 50, row: 17 } },
      bench: { col: 10, row: 17 },
      lamps: [{ col: 8, row: 17 }, { col: 50, row: 17 }],
      npcs: [
        { id: "blacksmith", name: "الحداد الكبير", col: 20, row: 17, kind: "shop", color: "#ffd58a",
          lines: ["مسمارك يبكي صدأً في هذا المطر... دعني أصلحه وأعظم قوته."],
          items: [
            { id: "nail_up_2", label: "ترقية المسمار (مستوى 3)", price: 400, desc: "يرفع ضرر المسمار من 8 إلى 11.", action: { type: "nail" } },
          ] },
        { id: "city_merchant", name: "تاجر المدينة", col: 28, row: 17, kind: "shop", color: "#8fe6f2",
          lines: ["تمائم من زمن العاصمة... أسعار تليق بالملوك."],
          items: [
            { id: "buy_lifeblood", label: "تميمة: قلب دم الحياة", price: 180, desc: "«قلب دم الحياة» — +2 دم حياة عند المقعد.", action: { type: "charm", charm: "lifeblood_heart" } },
            { id: "buy_heavy", label: "تميمة: الضربة الثقيلة", price: 200, desc: "«الضربة الثقيلة» — دفع أكبر للأعداء.", action: { type: "charm", charm: "heavy_blow" } },
          ] },
      ],
      signs: [{ col: 14, row: 17, text: "ساحة المدينة: البرج شمالًا (يحتاج مخالب السرعوف)، الأرشيف غربًا، ومرقد الروح شرقيًّا. وقمة الكريستال في الطرف الشرقي." }],
      gates: [
        { col: 2, row: 17, label: "العودة إلى بوابة المدينة", to: { area: "area.city", room: "entrance", spawn: "from_plaza" } },
        { col: 30, row: 13, label: "برج سيد الروح (تحتاج مخالب السرعوف)", requires: "wallJump", to: { area: "area.city", room: "tower", spawn: "default" } },
        { col: 16, row: 17, label: "الأرشيف", to: { area: "area.city", room: "archives", spawn: "default" } },
        { col: 46, row: 17, label: "مرقد الروح", to: { area: "area.city", room: "sanctum", spawn: "default" } },
        { col: 51, row: 17, label: "إلى قمة الكريستال", to: { area: "area.crystal", room: "entrance", spawn: "from_city" } },
      ],
      pickups: [
        { type: "spell", id: "spell_dive", col: 44, row: 13, spell: "dive" },
        { type: "geo_cache", id: "geo_plaza", col: 24, row: 12, amount: 120 },
        { type: "grub", id: "grub_plaza", col: 42, row: 13 },
      ],
      enemies: [
        { type: "floater", col: 24, row: 8 }, { type: "armored", col: 34, row: 17 },
        { type: "sniper", col: 44, row: 17 }, { type: "bomber", col: 18, row: 17 },
      ],
    },
    tower: {
      name: "برج سيد الروح", subtitle: "كرات روحية", cols: 42, rows: 22,
      map: flat(42, 22, 18, (t) => { t.platform(8, 14, 5); t.platform(19, 12, 6); t.platform(30, 14, 5); }),
      respawnEnemies: 0, mapPos: { x: 8, y: 1 }, boss: "soul_master",
      spawns: { default: { col: 5, row: 17 }, from_watchers: { col: 38, row: 17 } },
      signs: [{ col: 9, row: 17, text: "برج سيد الروح: ينتقل بين الأبراج ويغرقك بكرات الروح. في النصف الثاني يسرع كثيرًا. شرقًا: فرسان الحراس." }],
      gates: [
        { col: 2, row: 17, label: "العودة إلى الساحة", to: { area: "area.city", room: "plaza", spawn: "from_tower" } },
        { col: 39, row: 17, label: "قاعة فرسان الحراس", to: { area: "area.city", room: "watchers", spawn: "default" } },
      ],
      pickups: [
        { type: "charm", id: "chest_quickfocus", col: 22, row: 11, charm: "quick_focus" },
      ],
      enemies: [],
    },
    watchers: {
      name: "قاعة فرسان الحراس", subtitle: "ثلاثة يتدحرجون", cols: 46, rows: 20,
      map: flat(46, 20, 16, (t) => { t.platform(10, 12, 5); t.platform(22, 11, 6); t.platform(34, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 9, y: 1 }, bossIds: ["watcher_knights", "watcher_knights", "watcher_knights"],
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 9, row: 15, text: "قاعة فرسان الحراس: ثلاثة فرسان يتدحرجون واحدًا تلو الآخر. اقفز فوق تدحرجهم واضرب حين يتوقفون." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى البرج", to: { area: "area.city", room: "tower", spawn: "from_watchers" } }],
      enemies: [],
    },
    archives: {
      name: "أرشيف المدينة", subtitle: "جرار مكسورة", cols: 42, rows: 20,
      map: flat(42, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(20, 11, 6); t.platform(32, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 7, y: 3 }, boss: "collector",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 9, row: 15, text: "أرشيف المدينة: الجامع يجمع اليرقات في جراره... ويستدعي الأعداء لحمايته. حرّر طريقك بالقضاء عليهم." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى الساحة", to: { area: "area.city", room: "plaza", spawn: "from_archives" } }],
      pickups: [
        { type: "charm", id: "chest_pride", col: 35, row: 11, charm: "mark_of_pride" },
        { type: "grub", id: "grub_archives", col: 12, row: 11 },
      ],
      enemies: [],
    },
    sanctum: {
      name: "مرقد الروح", subtitle: "روح مظلمة", cols: 40, rows: 20,
      map: flat(40, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(19, 11, 6); t.platform(30, 12, 5); }),
      respawnEnemies: 0, mapPos: { x: 9, y: 2 }, boss: "soul_warrior",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 9, row: 15, text: "مرقد الروح: محارب روح سريع كهورنت. خلفه ستجد «روح الظل» — تعويذتك الأولى أقوى وأسرع الآن." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى الساحة", to: { area: "area.city", room: "plaza", spawn: "from_sanctum" } }],
      pickups: [
        { type: "spellUpgrade", id: "upgrade_shade", col: 33, row: 11, spell: "spirit" },
        { type: "charm", id: "chest_souleater", col: 22, row: 10, charm: "soul_eater" },
      ],
      enemies: [],
    },
  },
};

// ---------------------------------------------------------------------------
// المرحلة 3: قمة الكريستال
// ---------------------------------------------------------------------------
const crystalPack = {
  id: "area.crystal", version: 3, deps: ["core"],
  area: { id: "crystal", name: "قمة الكريستال", subtitle: "كريستالات متلألئة", music: "crystal", weather: "dust", baseColor: "#180a14", vignette: 0.36 },
  images: { tiles: "assets/areas/crystal/tiles.png", bg_far: "assets/areas/crystal/bg_far.png", bg_mid: "assets/areas/crystal/bg_mid.png" },
  tileset: TILESET, background: BG,
  bosses: {
    crystal_guardian: { name: "حارس الكريستال", hp: 145, w: 38, h: 44, damage: 1, geo: 160, pattern: "crystal",
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [24, 25], fps: 5, anchorX: 24, anchorY: 47 } },
    enraged_guardian: { name: "الحارس الغاضب", hp: 185, w: 38, h: 44, damage: 1, geo: 200, pattern: "crystal", enraged: true,
      draw: { image: "bosses", cellW: 48, cellH: 48, cols: 6, frames: [26, 27], fps: 6, anchorX: 24, anchorY: 47 } },
  },
  rooms: {
    entrance: {
      name: "مدخل قمة الكريستال", subtitle: "بريق وردي", cols: 44, rows: 20,
      map: flat(44, 20, 16, (t) => {
        t.platform(10, 12, 5); t.platform(24, 11, 5); t.platform(36, 12, 5);
        t.breakable(30, 13, 1, 3); t.spikes(18, 16, 3);
      }),
      respawnEnemies: 7, mapPos: { x: 9, y: 2 },
      spawns: { default: { col: 6, row: 15 }, from_city: { col: 6, row: 15 }, from_caverns: { col: 40, row: 15 } },
      lamps: [{ col: 6, row: 15 }, { col: 40, row: 15 }],
      signs: [{ col: 12, row: 15, text: "قمة الكريستال: الجدار المشقوق في المنتصف يُكسر بضربات المسمار. خلفه يرقات مختبئة!" }],
      gates: [
        { col: 2, row: 15, label: "العودة إلى مدينة الدموع", to: { area: "area.city", room: "plaza", spawn: "from_crystal" } },
        { col: 42, row: 15, label: "إلى كهوف الكريستال", to: { area: "area.crystal", room: "caverns", spawn: "from_entrance" } },
      ],
      pickups: [{ type: "grub", id: "grub_crystal_entry", col: 32, row: 15 }],
      enemies: [
        { type: "chargere", col: 20, row: 15 }, { type: "sniper", col: 38, row: 15 },
        { type: "floater", col: 26, row: 7 }, { type: "lobber", col: 14, row: 15 },
      ],
    },
    caverns: {
      name: "كهوف الكريستال", subtitle: "حارس الكريستال", cols: 48, rows: 22,
      map: flat(48, 22, 18, (t) => { t.platform(8, 14, 5); t.platform(20, 13, 6); t.platform(34, 14, 5); t.breakable(44, 16, 1, 2); }),
      respawnEnemies: 0, mapPos: { x: 10, y: 2 }, boss: "crystal_guardian",
      spawns: { default: { col: 5, row: 17 }, from_entrance: { col: 5, row: 17 }, from_peak: { col: 45, row: 17 } },
      signs: [{ col: 9, row: 17, text: "كهوف الكريستال: حارس الكريستال يمطرك بشظايا متوهجة. الجدار المشقوق شرقًا يخفي طريق الذروة." }],
      gates: [
        { col: 2, row: 17, label: "العودة إلى المدخل", to: { area: "area.crystal", room: "entrance", spawn: "from_caverns" } },
        { col: 45, row: 17, label: "إلى الذروة", to: { area: "area.crystal", room: "peak", spawn: "from_caverns" } },
      ],
      enemies: [],
    },
    peak: {
      name: "ذروة الكريستال", subtitle: "قلب الكريستال", cols: 46, rows: 24,
      map: flat(46, 24, 20, (t) => {
        t.platform(8, 16, 5); t.platform(18, 13, 5); t.platform(28, 16, 5); t.platform(36, 10, 5);
        t.spikes(14, 20, 4); t.acid(30, 20, 4);
      }),
      respawnEnemies: 7, mapPos: { x: 10, y: 1 },
      spawns: { default: { col: 5, row: 19 }, from_caverns: { col: 5, row: 19 }, from_lower: { col: 43, row: 19 } },
      bench: { col: 7, row: 19 },
      lamps: [{ col: 5, row: 19 }, { col: 43, row: 19 }],
      signs: [{ col: 11, row: 19, text: "ذروة الكريستال: هنا «قلب الكريستال» للاندفاع الفائق (أمسك زر التعويذة L ثم اضغط الاندفاع K) — يكسر الجدران المشقوقة. و«هبوط الظلام» يرقّي غوصك الارتطامي." }],
      gates: [
        { col: 2, row: 19, label: "العودة إلى الكهوف", to: { area: "area.crystal", room: "caverns", spawn: "from_peak" } },
        { col: 44, row: 15, label: "عميقًا إلى الحارس الغاضب (تحتاج قلب الكريستال)", requires: "superDash", to: { area: "area.crystal", room: "lower", spawn: "default" } },
      ],
      pickups: [
        { type: "ability", id: "ability_super", col: 38, row: 9, ability: "superDash" },
        { type: "spellUpgrade", id: "upgrade_dark", col: 31, row: 15, spell: "dive" },
        { type: "charm", id: "chest_quickslash", col: 20, row: 12, charm: "quick_slash" },
        { type: "grub", id: "grub_peak", col: 44, row: 19 },
      ],
      enemies: [
        { type: "chargere", col: 22, row: 19 }, { type: "sniper", col: 34, row: 19 }, { type: "floater", col: 16, row: 9 },
      ],
    },
    lower: {
      name: "أعماق الكريستال", subtitle: "غضب وردي", cols: 42, rows: 20,
      map: flat(42, 20, 16, (t) => { t.platform(8, 12, 5); t.platform(19, 11, 6); t.platform(30, 12, 5); t.breakable(38, 14, 1, 2); }),
      respawnEnemies: 0, mapPos: { x: 10, y: 3 }, boss: "enraged_guardian",
      spawns: { default: { col: 5, row: 15 } },
      signs: [{ col: 9, row: 15, text: "أعماق الكريستال: الحارس الغاضب أسرع وأشرس من أخيه. شظايا مضاعفة لا ترحم." }],
      gates: [{ col: 2, row: 15, label: "العودة إلى الذروة", to: { area: "area.crystal", room: "peak", spawn: "from_lower" } }],
      enemies: [],
    },
  },
};

writePack("assets/packs/core.pack.js", "core", core);
writePack("assets/areas/test/area.pack.js", "area.test", testPack);
writePack("assets/areas/dirtmouth/area.pack.js", "area.dirtmouth", dirtPack);
writePack("assets/areas/crossroads/area.pack.js", "area.crossroads", crossPack);
writePack("assets/areas/greenpath/area.pack.js", "area.greenpath", greenPack);
writePack("assets/areas/fungal/area.pack.js", "area.fungal", fungalPack);
writePack("assets/areas/fogcanyon/area.pack.js", "area.fogcanyon", fogPack);
writePack("assets/areas/city/area.pack.js", "area.city", cityPack);
writePack("assets/areas/crystal/area.pack.js", "area.crystal", crystalPack);
