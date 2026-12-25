// A trial: whoever is in the camera picture gets a creature's head. No match, no score, nothing leaves the phone.
import { startCamera, stopCamera, cameraAlive } from "../vision.js?v=12";
import * as fx from "../fx.js?v=12";
import { unlockSound, play } from "../sound.js?v=12";
import { BEASTS, HATS, MASKS } from "../arena/rules.js?v=12";
import { loadPose, findHead, onlyOne } from "./pose.js?v=12";
import { Scene } from "./scene.js?v=12";

const $ = (id) => document.getElementById(id), video = $("cam"), still = document.createElement("canvas"), ink = still.getContext("2d");
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const LASER = { color: "#2ff5e0", bolt: 1 }, HITS = 3, DIZZY_MS = 2600, SLOW_MS = 48;
const LOOKS = [
  { kind: "gachal", sex: "m", hat: "none", mask: "none" }, { kind: "barak", sex: "f", hat: "none", mask: "none" }, { kind: "kerach", sex: "m", hat: "none", mask: "half" }, { kind: "chol", sex: "f", hat: "bandana", mask: "none" },
  { kind: "tzel", sex: "m", hat: "none", mask: "oni" }, { kind: "yaar", sex: "m", hat: "none", mask: "none" }, { kind: "kerach", sex: "f", hat: "crown", mask: "none" }, { kind: "tzel", sex: "f", hat: "none", mask: "visor" },
];
const own = load("zap-arena").look; // the creature built in the arena comes first
if (own && BEASTS[own.kind]) LOOKS.unshift({ kind: own.kind, sex: own.sex === "f" ? "f" : "m", hat: HATS[own.hat] ? own.hat : "none", mask: MASKS[own.mask] ? own.mask : "none", mine: true });

let scene, facing = "environment", running = false, at = 0, seen = null, spot = null, lastFrame = 0, lastSeen = 0, cost = 30, hits = 0, dizzyUntil = 0, nextShot = 0, tick = 0, single = false, began = 0;
const show = (s) => { document.body.dataset.screen = s; }, setText = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
const tiny = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }), tg = tiny.getContext("2d", { willReadFrequently: true });

function wear() { const l = LOOKS[at]; scene.wear(l); setText("who", l.mine ? "היצור שלך" : BEASTS[l.kind].name); hits = 0; dizzyUntil = 0; }
function resize() { fx.resize(); scene?.resize(innerWidth, innerHeight); }

async function enter(side) {
  unlockSound(); facing = side; show("loading"); setText("loadText", "טוענים את היצור…");
  try {
    const camera = startCamera(video, side); camera.catch(() => {});
    await loadPose((k) => { $("loadBar").style.width = k * 100 + "%"; });
    if (!scene) { scene = new Scene($("gl"), still); resize(); wear(); }
    await camera; mirror(); scene.forget(); lastSeen = began = performance.now(); show("play");
    if (!running) { running = true; next(); }
  } catch (e) {
    console.error(e); stopCamera(video);
    setText("problemText", e.name === "NotAllowedError" ? "המצלמה חסומה. צריך לאשר מצלמה בספארי ולנסות שוב." : e.name === "NoCamera" || e.name === "NotFoundError" ? "לא מצאנו מצלמה. כדאי לפתוח את הקישור בספארי." : "משהו לא נטען. כדאי לבדוק את החיבור ולנסות שוב."); show("problem");
  }
}
const mirror = () => document.body.classList.toggle("mirror", facing === "user");

/** One picture at a time: find the head in it, then show that same picture with the creature on it, so the two never drift apart. */
function look() {
  const w = video.videoWidth, h = video.videoHeight; if (!w || video.readyState < 2) return;
  const t0 = performance.now(), dt = Math.min(0.1, Math.max(0.001, (t0 - lastFrame) / 1000)); lastFrame = t0;
  if (still.width !== w || still.height !== h) { still.width = w; still.height = h; }
  ink.drawImage(video, 0, 0, w, h);
  seen = findHead(still); if (seen) lastSeen = t0;
  if (seen && tick++ % 8 === 0) { // how bright is it around the head
    const s = seen.size * 0.8; tg.drawImage(still, seen.x - s / 2, seen.y - s / 2, s, s, 0, 0, 8, 8); const p = tg.getImageData(0, 0, 8, 8).data; let sum = 0; for (let i = 0; i < 256; i += 4) sum += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    scene.light += (Math.min(1.25, 0.3 + sum / 64 / 135) - scene.light) * 0.3;
  }
  const dizzy = t0 < dizzyUntil; spot = scene.frame(seen, w, h, dt, dizzy);
  if (spot && dizzy) for (let i = 0; i < 5; i++) { const s = $("stars").children[i], a = t0 / 260 + i * 1.257, x = facing === "user" ? innerWidth - spot.x : spot.x; s.style.transform = `translate(${x + Math.cos(a) * spot.r * 1.35}px,${spot.y - spot.r * 1.5 + Math.sin(a) * spot.r * 0.35}px) translate(-50%,-50%) scale(${Math.min(1.6, spot.r / 60) * (1 + Math.sin(a) * 0.25)})`; }
  $("stars").hidden = !spot || !dizzy;
  $("hint").hidden = t0 - lastSeen < 1200; $("cross").classList.toggle("lock", aimed());
  cost += (performance.now() - t0 - cost) * 0.08;
  if (cost > SLOW_MS && !single && t0 - began > 4000) { single = true; onlyOne().catch(() => {}); }
  document.body.dataset.ms = Math.round(cost);
}
function next() {
  if (!running) return;
  const go = () => { next(); if (!document.hidden && document.body.dataset.screen === "play") try { look(); } catch (e) { console.error(e); } };
  const rest = Math.max(0, 33 - (performance.now() - lastFrame));
  setTimeout(() => requestAnimationFrame(go), Math.max(0, rest - 12));
}
function aimed() {
  if (!seen) return false; const x = video.videoWidth / 2, y = video.videoHeight / 2, b = seen.box, r = seen.size * 0.24;
  return (x > b.l && x < b.r && y > b.t && y < b.b) || Math.hypot(x - seen.x, y - seen.y) < r;
}
function fire() {
  const now = performance.now(); if (now < nextShot || document.body.dataset.screen !== "play") return; nextShot = now + 260;
  play("pulse"); fx.bolt({ x: innerWidth * 0.78, y: innerHeight * 0.86 }, LASER);
  $("fire").animate([{ transform: "scale(.88)" }, { transform: "none" }], 180);
  if (!aimed() || now < dizzyUntil) return;
  setTimeout(() => {
    const l = LOOKS[at], c = "#" + BEASTS[l.kind].glow.toString(16).padStart(6, "0"); scene.hit(); play("growl"); hits++;
    if (hits < HITS) return fx.sparks(false, [c, "#fff", "#d8c9b0", "#8a7763"]);
    hits = 0; dizzyUntil = performance.now() + DIZZY_MS; fx.sparks(true, [c, "#fff", "#d8c9b0", "#8a7763"]); play("down");
  }, 90);
}
function paint(now) { requestAnimationFrame(paint); if (document.body.dataset.screen === "play") fx.draw(now); }

$("friend").onclick = () => enter("environment"); $("me").onclick = () => enter("user"); $("retry").onclick = () => enter(facing);
$("flip").onclick = async () => { facing = facing === "user" ? "environment" : "user"; seen = null; try { await startCamera(video, facing); mirror(); scene.forget(); } catch { facing = facing === "user" ? "environment" : "user"; await startCamera(video, facing).catch(() => show("problem")); } };
$("swap").onclick = () => { at = (at + 1) % LOOKS.length; wear(); play("swap"); };
$("fire").addEventListener("pointerdown", (e) => { e.preventDefault(); unlockSound(); fire(); });
addEventListener("resize", resize); for (const e of ["gesturestart", "dblclick", "contextmenu"]) document.addEventListener(e, (ev) => ev.preventDefault());
document.addEventListener("visibilitychange", async () => { if (document.hidden || !running || document.body.dataset.screen !== "play") return; await new Promise((r) => setTimeout(r, 400)); if (!cameraAlive(video)) startCamera(video, facing).catch(() => show("problem")); });
fx.resize(); requestAnimationFrame(paint);
