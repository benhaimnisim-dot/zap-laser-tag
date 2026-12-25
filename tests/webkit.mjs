// Two phones play a short match in Safari's engine, through the real relays.
// The camera is replaced by a still picture of people. Usage: webkit.mjs picture.jpg shots-folder [browser]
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
  const file = url === "/people.jpg" ? picture : path.join(root, url === "/" ? "index.html" : url);
  if (!fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  r.end(path.basename(file) === "game.js" ? fs.readFileSync(file, "utf8").replace("matchMs: 180000", "matchMs: 40000") : fs.readFileSync(file));
}).listen(8100);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, detail = "") => { console.log(ok ? "PASS" : "FAIL", name, detail); if (!ok) process.exitCode = 1; };
const browser = await pw[engine].launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
async function phone(name) {
  const c = await browser.newContext({ ...(engine === "webkit" ? pw.devices["iPhone 15"] : { viewport: { width: 393, height: 659 }, hasTouch: true, isMobile: true }) });
  await c.addInitScript((name) => {
    if (!localStorage["zap-profile"]) localStorage["zap-profile"] = JSON.stringify({ name, beasts: name === "נועם" }); // the test machine is too slow for creatures on both
    const cv = document.createElement("canvas"); cv.width = 720; cv.height = 1280;
    const g = cv.getContext("2d"), im = new Image(); im.src = "/people.jpg"; let k = 0;
    // The man in the light coat, whole body, moving a little.
    setInterval(() => { k++; g.fillStyle = "#777"; g.fillRect(0, 0, 720, 1280); if (im.width) g.drawImage(im, 0, 370, 330, 587, Math.sin(k / 9) * 14, 0, 720, 1280); }, 60);
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => cv.captureStream(15) } });
  }, name);
  const p = await c.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/XNNPACK|odml\.pa/.test(m.text())) console.log(name, "console:", m.text().slice(0, 300)); });
  return p;
}
const at = (p, s, ms = 30000) => p.waitForSelector(`body[data-screen=${s}]`, { timeout: ms });
const snap = (p, n) => p.screenshot({ path: `${shots}/${n}.png` });
const a = await phone("נועם"), b = await phone("דניאל");
try {
  await a.goto("http://localhost:8100/?test"); await wait(800); await snap(a, "1-home");
  let t = Date.now(); await a.click("#start"); await at(a, "lobby", 60000);
  check("camera and person finder start", true, `${Date.now() - t} ms`);
  await b.goto(a.url()); await b.click("#start"); await at(b, "lobby", 60000);
  await a.waitForFunction(() => document.querySelectorAll("#players .row").length === 2, null, { timeout: 25000 });
  check("two phones meet through the real relays", true);
  await a.locator("#players .row button", { hasText: "סריקה" }).first().click(); await wait(2500); await snap(a, "2-scan");
  await at(a, "lobby", 25000); check("scan finishes", true);
  await wait(1500); await snap(a, "3-lobby");
  await a.click("#ready"); await at(a, "game"); await at(b, "game", 8000);
  await wait(5200); await snap(a, "4-game");
  check("the friend wears a creature", await a.evaluate(() => document.body.classList.contains("beasts") && getComputedStyle(document.getElementById("gl")).visibility === "visible"));
  t = Date.now();
  for (let i = 0; i < 6; i++) { await a.locator("#fire").dispatchEvent("pointerdown"); await a.locator("#fire").dispatchEvent("pointerup"); await wait(i ? 480 : 160); if (!i) await snap(a, "5-shot"); }
  await snap(b, "6-hurt");
  for (let i = 0; i < 20 && +(await a.textContent("#myScore")) < 100; i++) { await a.locator("#fire").dispatchEvent("pointerdown"); await a.locator("#fire").dispatchEvent("pointerup"); await wait(700); }
  await wait(2500);
  const mine = await a.textContent("#myScore"), seen = await b.textContent("#opScore");
  check("hits count and both phones agree", +mine >= 100 && mine === seen, `${mine} / ${seen}`);
  check("sound engine", await a.evaluate(() => !!(window.AudioContext || window.webkitAudioContext)));
  await at(a, "end", 50000); await at(b, "end", 8000); await wait(2200); await snap(a, "7-end");
  check("match ends with points", /\d/.test(await a.textContent("#gainText")), await a.textContent("#gainText"));
} catch (e) { check("flow", false, e.message.split("\n").slice(0, 3).join(" ")); await snap(a, "fail-a"); await snap(b, "fail-b"); }
check("no script errors", !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join(" | "));
await browser.close();
process.exit(process.exitCode || 0);
