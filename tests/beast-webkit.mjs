// The creature trial in Safari's engine: a head is found in a still picture of people and a creature is drawn on it.
// Usage: beast-webkit.mjs picture.jpg shots-folder [browser]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const [, , picture, shots, engine = "webkit"] = process.argv;
const pw = await import(process.env.PLAYWRIGHT || "playwright");
const root = path.resolve(import.meta.dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
fs.mkdirSync(shots, { recursive: true });
http.createServer((q, r) => {
  const url = new URL(q.url, "http://x").pathname;
  const file = url === "/people.jpg" ? picture : path.join(root, url.endsWith("/") ? url + "index.html" : url);
  if (!fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  r.end(fs.readFileSync(file));
}).listen(8101);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, detail = "") => { console.log(ok ? "PASS" : "FAIL", name, detail); if (!ok) process.exitCode = 1; };
const browser = await pw[engine].launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await (await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 2, hasTouch: true })).newPage(), errors = [];
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") console.log("page says:", m.text().slice(0, 300)); }); // the page tells players only that something did not load
await page.addInitScript(() => {
  const camera = async () => {
    const i = new Image(); i.src = "/people.jpg"; await i.decode();
    const c = Object.assign(document.createElement("canvas"), { width: 720, height: 1280 }), g = c.getContext("2d"), k = 1280 / i.height;
    setInterval(() => g.drawImage(i, -20, 0, i.width * k, 1280), 60); return c.captureStream(20);
  };
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: camera } });
});
const snap = (n) => page.screenshot({ path: `${shots}/${n}.png` });
try {
  await page.goto("http://localhost:8101/beast/"); await snap("beast-1-home"); await page.click("#friend");
  await page.waitForFunction(() => ["play", "problem"].includes(document.body.dataset.screen), null, { timeout: 90000 });
  check("creature trial opens", await page.evaluate(() => document.body.dataset.screen) === "play", await page.textContent("#problemText"));
  await wait(6000); await snap("beast-2-head");
  check("a head is found", await page.evaluate(() => !!document.body.dataset.ms && document.getElementById("hint").hidden), `${await page.evaluate(() => document.body.dataset.ms)} ms a picture`);
  await page.click("#swap"); await wait(1500); await snap("beast-3-other");
  await page.dispatchEvent("#fire", "pointerdown"); await wait(400); await page.click("#flip"); await wait(2500);
  check("the other camera is mirrored", await page.evaluate(() => document.body.classList.contains("mirror"))); await snap("beast-4-me");
} catch (e) { check("creature trial", false, e.message.split("\n").slice(0, 3).join(" ")); await snap("beast-fail"); }
check("no script errors in the trial", !errors.length, errors.join(" | "));
await browser.close(); process.exit(process.exitCode || 0);
