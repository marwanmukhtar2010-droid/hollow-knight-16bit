// يبني dist/index.html (ملف واحد يحتوي CSS + الخط + المحرّك + بيانات التعريف)
// بقية الأصول (الحزم، الصور) تبقى ملفات خارجية تُحمَّل عند الطلب.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");

const readText = (p) => fs.readFileSync(p, "utf8");
const readB64 = (p) => fs.readFileSync(p).toString("base64");
const posix = (p) => p.replace(/\\/g, "/");
const exists = (p) => fs.existsSync(p);

function fail(msg) {
  console.error("✗ BUILD FAILED: " + msg);
  process.exit(1);
}

/* ---------- 1) الحزم والأصول ---------- */
const PACKS = {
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
for (const [id, rel] of Object.entries(PACKS)) {
  if (!exists(path.join(DIST, rel))) fail(`missing pack "${id}" at dist/${rel} — run: node tools/gen_packs.mjs`);
}

function walk(dir, out = []) {
  if (!exists(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (/\.(png|js|svg|webmanifest)$/i.test(ent.name)) out.push(posix(path.relative(DIST, full)));
  }
  return out;
}
const offlineAssets = [...new Set([...Object.values(PACKS), ...walk(path.join(DIST, "assets"))])].sort();

/* ---------- 2) الخط ---------- */
function fontCss() {
  const defs = [
    {
      file: "cairo-arabic.woff2",
      range: "U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC",
    },
    {
      file: "cairo-latin.woff2",
      range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ];
  let css = "/* خط Cairo — ترخيص SIL Open Font License 1.1 (مضمّن كـ base64) */\n";
  for (const d of defs) {
    const p = path.join(SRC, "fonts", d.file);
    if (!exists(p)) { console.warn("! font missing, skipped: " + d.file); continue; }
    const b64 = readB64(p);
    css += `@font-face{font-family:'HK Arabic';font-style:normal;font-weight:100 900;font-display:swap;` +
      `src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${d.range};}\n`;
  }
  return css;
}

/* ---------- 3) السكربتات ---------- */
const jsDir = path.join(SRC, "js");
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).sort();
if (!jsFiles.length) fail("no js modules in src/js");
const parts = [];
for (const f of jsFiles) {
  const code = readText(path.join(jsDir, f));
  if (/<\/script/i.test(code)) fail(`${f} contains a literal </script> which would break inline embedding`);
  parts.push(`/* ===== ${f} ===== */\n${code.trimEnd()}`);
}
const scripts = parts.join("\n\n");

const styles = readText(path.join(SRC, "styles.css"));
const fcss = fontCss();

/* ---------- 4) الإصدار (لبصمة التخزين المؤقت) ---------- */
const hash = crypto.createHash("sha1");
hash.update(scripts);
hash.update(styles);
hash.update(fcss);
hash.update(JSON.stringify(PACKS));
hash.update(offlineAssets.join("|"));
const version = hash.digest("hex").slice(0, 10);

const manifestScript =
  "window.__MANIFEST__ = " + JSON.stringify({ version, packs: PACKS }, null, 2) + ";\n" +
  "window.__OFFLINE_ASSETS__ = " + JSON.stringify(offlineAssets, null, 2) + ";\n" +
  "window.__BUILD__ = " + JSON.stringify(version) + ";\n";

/* ---------- 5) القالب ---------- */
let html = readText(path.join(SRC, "index.template.html"));
for (const marker of ["/*__FONT_CSS__*/", "/*__STYLES__*/", "/*__MANIFEST__*/", "/*__SCRIPTS__*/"]) {
  if (!html.includes(marker)) fail("template marker missing: " + marker);
}
html = html.split("/*__FONT_CSS__*/").join(fcss);
html = html.split("/*__STYLES__*/").join(styles);
html = html.split("/*__MANIFEST__*/").join(manifestScript);
html = html.split("/*__SCRIPTS__*/").join(scripts);

const outPath = path.join(DIST, "index.html");
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(outPath, html, "utf8");

const kb = (n) => (n / 1024).toFixed(1) + "KB";
console.log(`✓ built dist/index.html  ${kb(Buffer.byteLength(html, "utf8"))}  (build ${version})`);
console.log(`  scripts: ${jsFiles.length} modules, ${kb(Buffer.byteLength(scripts, "utf8"))}`);
console.log(`  font css: ${kb(Buffer.byteLength(fcss, "utf8"))}, styles: ${kb(Buffer.byteLength(styles, "utf8"))}`);
console.log(`  offline assets listed: ${offlineAssets.length}`);
