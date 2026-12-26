// A trial: whoever is in the camera picture gets a creature's head. No match, no score, nothing leaves the phone.
import { startCamera, stopCamera, cameraAlive } from "../vision.js?v=15";
import * as fx from "../fx.js?v=15";
import { unlockSound, play } from "../sound.js?v=15";
import { BEASTS, HATS, MASKS } from "../arena/rules.js?v=15";
import { Finder } from "./pose.js?v=15";
import { Scene } from "./scene.js?v=15";

const $ = (id) => document.getElementById(id), video = $("cam"), still = document.createElement("canvas"), ink = still.getContext("2d");
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const LASER = { color: "#2ff5e0", bolt: 1 }, HITS = 3, DIZZY_MS = 2600, SLOW_MS = 48, WHO = "friend", finder = new Finder();
const LOOKS = [
  { kind: "gachal", sex: "m", hat: "none", mask: "none" }, { kind: "barak", sex: "f", hat: "none", mask: "none" }, { kind: "kerach", sex: "m", hat: "none", mask: "half" }, { kind: "chol", sex: "f", hat: "bandana", mask: "none" },
  { kind: "tzel", sex: "m", hat: "none", mask: "oni" }, { kind: "yaar", sex: "m", hat: "none", mask: "none" }, { kind: "kerach", sex: "f", hat: "crown", mask: "none" }, { kind: "tzel", sex: "f", hat: "none", mask: "visor" },
];
const own = load("zap-arena").look; // the creature built in the arena comes first
if (own && BEASTS[own.kind]) LOOKS.unshift({ kind: own.kind, sex: own.sex === "f" ? "f" : "m", hat: HATS[own.hat] ? own.hat : "none", mask: MASKS[own.mask] ? own.mask : "none", mine: true });

let scene, facing = "environment", running = false, at = 0, seen = null, lastFrame = 0, lastSeen = 0, cost = 30, hits = 0, dizzyUntil = 0, nextShot = 0, single = false, began = 0;
const show = (s) => { document.body.dataset.screen = s; }, setText = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };

function wear() { const l = LOOKS[at]; scene.wear(WHO, l); setText("who", l.mine ? "היצור שלך" : BEASTS[l.kind].name); hits = 0; dizzyUntil = 0; }
function resize() { fx.resize(); scene?.resize(innerWidth, innerHeight); }

async function enter(side) {
  unlockSound(); facing = side; show("loading"); setText("loadText", "טוענים את היצור…");
  try {
    const camera = startCamera(video, side); camera.catch(() => {});
    if (!finder.finder) await finder.load((k) => { $("loadBar").style.width = k * 100 + "%"; }, 2);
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
  seen = finder.search(still); if (seen) lastSeen = t0;
  scene.frame(new Map(seen ? [[WHO, { head: seen, dizzy: t0 < dizzyUntil }]] : []), dt);
  $("hint").hidden = t0 - lastSeen < 1200; $("cross").classList.toggle("lock", aimed());
  cost += (performance.now() - t0 - cost) * 0.08;
  if (cost > SLOW_MS && !single && t0 - began > 4000) { single = true; finder.onlyOne().catch(() => {}); }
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
    const l = LOOKS[at], c = "#" + BEASTS[l.kind].glow.toString(16).padStart(6, "0"); scene.hit(WHO); play("growl"); hits++;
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
