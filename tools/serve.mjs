// خادم ملفات ثابت بسيط (بدون اعتماديات) لمعاينة dist/ محليًا أو على شبكتك المحلية.
// الاستخدام:
//   node tools/serve.mjs                 → http://127.0.0.1:8080
//   node tools/serve.mjs --port 9000
//   node tools/serve.mjs --host 0.0.0.0  → متاح لأجهزة الشبكة (الهاتف) عبر http://<IP-الكمبيوتر>:8080
// ملاحظة: عامل الخدمة (PWA/العمل دون اتصال) يتطلب HTTPS أو localhost.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const PORT = parseInt(arg("--port", process.env.PORT || "8080"), 10);
const HOST = arg("--host", "127.0.0.1");
const DIR = path.resolve(ROOT, arg("--dir", "dist"));

if (!fs.existsSync(path.join(DIR, "index.html"))) {
  console.error("✗ لا يوجد dist/index.html — شغّل أولًا: node tools/build.mjs");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch (e) { res.writeHead(400); res.end("bad request"); return; }
  if (urlPath === "/" || urlPath === "") urlPath = "/index.html";
  const file = path.normalize(path.join(DIR, urlPath));
  if (!file.startsWith(DIR + path.sep) && file !== DIR) { res.writeHead(403); res.end("forbidden"); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("404 — غير موجود"); return; }
    const ext = path.extname(file).toLowerCase();
    const noCache = ext === ".html" || ext === ".webmanifest" || path.basename(file) === "sw.js";
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": noCache ? "no-cache" : "public, max-age=3600",
    });
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") console.error(`✗ المنفذ ${PORT} مستخدم بالفعل. جرّب: node tools/serve.mjs --port ${PORT + 1}`);
  else console.error("✗ خطأ في الخادم:", err.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`✓ خادم هولو نايت 16 يعمل على http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}/`);
  console.log(`  المجلد: ${DIR}`);
  if (HOST === "0.0.0.0") {
    for (const list of Object.values(os.networkInterfaces())) {
      for (const n of list || []) {
        if (n.family === "IPv4" && !n.internal) console.log(`  على الشبكة المحلية (للهاتف): http://${n.address}:${PORT}/`);
      }
    }
    console.log("  ملاحظة: للعب دون اتصال على الهاتف (PWA) يلزم HTTPS؛ عبر localhost يعمل عامل الخدمة مباشرة.");
  }
  console.log("  اضغط Ctrl+C للإيقاف.");
});
