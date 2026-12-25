import { Match, RULES, scoreFrom, newStats } from "./game.js";
import { Link, randomCode } from "./net.js";
import { loadDetector, startCamera, stopCamera, cameraAlive, grab, findTarget } from "./vision.js";
import { unlockSound, play } from "./sound.js";
import * as fx from "./fx.js";

const $ = (id) => document.getElementById(id);
const video = $("cam");
const LOST_MS = 5000;      // silence after which we say the friend is gone
const RESEND_MS = 300, GIVE_UP_MS = 3000;

const store = (area, key, value) => {
  try {
    if (value === undefined) return JSON.parse(area.getItem(key));
    area.setItem(key, JSON.stringify(value));
  } catch { return null; }
};

let role, code, myId, link, match = new Match();
let other = null;          // last state heard from the friend
let heardAt = 0, want = 0, practice = false, full = false;
let pending = new Map();   // hits not confirmed yet
let ammo = RULES.ammo, reloadUntil = 0, nextShot = 0;
let lastBeep = 0, ended = 0, wakeLock, timers = [], noteUntil = 0;

const screen = () => document.body.dataset.screen;
const show = (name) => { document.body.dataset.screen = name; if (name !== "game") fx.clear(); };
const myName = () => $("name").value.trim() || (role === "guest" ? "שחקן 2" : "שחקן 1");
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const names = (sel, v) => document.querySelectorAll(sel).forEach((e) => { e.textContent = v; });
const opponentHere = () => practice || (other && Date.now() - heardAt < LOST_MS);

// ---------- getting in ----------
const hashCode = () => /^#([a-z0-9]{12})$/.exec(location.hash)?.[1];

function home() {
  const joining = hashCode();
  $("start").textContent = joining ? "הצטרפות למשחק" : "פתיחת משחק";
  $("practice").hidden = !!joining;
  $("homeText").textContent = joining ? "הזמינו אותך לקרב לייזר! מכוונים את הטלפון לחבר ויורים." : "לייזר טאג לשניים. מכוונים את הטלפון לחבר ויורים.";
  show("home");
}
function problem(title, body, button, action) {
  text("probTitle", title); text("probText", body); text("probBtn", button);
  $("probBtn").onclick = action;
  show("problem");
}
async function enter(asPractice) {
  practice = asPractice;
  store(localStorage, "zap-name", $("name").value.trim());
  unlockSound();
  show("loading");
  const retry = () => enter(asPractice);
  const models = loadDetector((p) => { $("loadBar").style.width = p * 100 + "%"; });
  models.catch(() => {});
  try { await startCamera(video); }
  catch (e) {
    if (e.name === "NoCamera") return problem("צריך לפתוח בספארי", "הדפדפן הזה לא נותן גישה למצלמה. מעתיקים את הקישור ופותחים אותו בספארי.", "ניסיון נוסף", retry);
    if (e.name === "NotAllowedError") return problem("צריך אישור למצלמה", "לוחצים על ניסיון נוסף ומאשרים. אם לא מופיעה שאלה, סוגרים את הדף ופותחים את הקישור מחדש.", "ניסיון נוסף", retry);
    return problem("המצלמה לא נפתחה", "כדאי לסגור אפליקציות אחרות שמשתמשות במצלמה ולנסות שוב.", "ניסיון נוסף", retry);
  }
  try { await models; }
  catch (e) {
    console.error(e);
    return problem("הטעינה נעצרה", "כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.", "ניסיון נוסף", retry);
  }
  keepAwake();
  timers = [setInterval(tick, 100), setInterval(sendState, 1000)];
  scan();
  if (practice) {
    other = { name: "מטרה", ...newStats() };
    names(".me .n, .n.me", myName()); names(".op .n, .n.op", other.name);
    match = new Match();
    return beginMatch(1, RULES.countdownMs, RULES.countdownMs + RULES.matchMs);
  }
  openRoom();
}
function openRoom() {
  const saved = store(sessionStorage, "zap-room");
  const joining = hashCode();
  if (saved && saved.code === joining) {
    ({ role, code, myId, want } = saved);
    match = new Match(saved.match);
    other = saved.other;
  } else {
    role = joining ? "guest" : "host";
    code = joining || randomCode();
    myId = randomCode(); want = 0; match = new Match(); other = null;
  }
  history.replaceState(null, "", "#" + code);
  link = new Link(code, myId, receive);
  link.open();
  if (role === "host") {
    const qr = qrcode(0, "M");
    qr.addData(location.href); qr.make();
    $("qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  }
  names(".me .n, .n.me", myName());
  text("meName", myName());
  save();
  const phase = match.phase(Date.now());
  ended = phase === "over" ? match.id : 0;
  show(phase === "countdown" || phase === "play" ? "game" : "lobby");
}
const save = () => { if (!practice && code) store(sessionStorage, "zap-room", { role, code, myId, want, match, other }); };

function leave() {
  if (link) { const l = link; l.send({ t: "bye" }); setTimeout(() => l.close(), 400); }
  link = null; other = null; code = null; full = false; practice = false; want = 0; pending.clear();
  timers.forEach(clearInterval); timers = [];
  match = new Match();
  stopCamera(video);
  wakeLock?.release().catch(() => {}); wakeLock = null;
  try { sessionStorage.removeItem("zap-room"); } catch {}
  history.replaceState(null, "", location.pathname + location.search);
  home();
}

// ---------- the live link ----------
function sendState() {
  if (!link || full) return;
  const now = Date.now(), { lives, taken, downs, acks } = match.me;
  link.send({
    t: "s", role, name: myName(), want, m: match.id, lives, taken, downs, acks,
    down: match.isDown(now), shield: match.isShielded(now),
    ...(role === "host" && { peer: other?.from || null, startIn: match.startAt - now, left: match.endAt - now }),
  });
}
function clean(m) {
  const num = (v, max) => Math.max(0, Math.min(max, Math.trunc(+v) || 0));
  return {
    from: String(m.from), n: +m.n, name: String(m.name ?? "").slice(0, 12), want: num(m.want, 1e6), m: num(m.m, 1e6),
    lives: num(m.lives, RULES.lives), taken: num(m.taken, 9999), downs: num(m.downs, 9999),
    down: !!m.down, shield: !!m.shield, acks: Array.isArray(m.acks) ? m.acks.slice(-12) : [],
  };
}
function receive(msg) {
  const now = Date.now();
  const known = other?.from === msg.from;
  if (msg.t === "s") {
    if (msg.role === role) return;
    if (other && !known) {
      // Only a free seat can be taken: the old friend is gone and no match is running.
      if (role === "guest" || now - heardAt < 20000 || ["countdown", "play"].includes(match.phase(now))) return;
    }
    if (known && msg.n <= other.n) return;
    if (role === "guest" && msg.peer && msg.peer !== myId) {
      if (!full) { full = true; problem("המשחק מלא", "כבר יש שני שחקנים. אפשר לפתוח משחק חדש.", "למסך הראשי", leave); }
      return;
    }
    const isNew = !known, back = now - heardAt > LOST_MS;
    other = clean(msg); heardAt = now;
    names(".op .n, .n.op", other.name);
    confirmHits();
    if (role === "guest" && other.m > match.id) beginMatch(other.m, +msg.startIn || 0, +msg.left || 0);
    if (role === "host" && want > match.id && other.want >= want && match.phase(now) !== "play")
      beginMatch(want, RULES.countdownMs, RULES.countdownMs + RULES.matchMs);
    if (isNew || back) sendState();
    save();
  } else if (!known) {
    return;
  } else if (msg.t === "x") {
    heardAt = now;
    if (!msg.hit) { if (msg.m === match.id && match.phase(now) === "play") play("whiz"); return; }
    const result = match.takeHit(String(msg.id), msg.m, now);
    if (result === "hit" || result === "down") hurt(result);
    sendState(); save();
  } else if (msg.t === "bye") {
    heardAt = 0; note("החבר יצא מהמשחק", 4000);
  }
}
function confirmHits() {
  for (const a of other.acks) {
    if (!pending.delete(a?.id)) continue;
    if (!a.counts) pop("מגן!");
    else if (other.down) { pop("בול! \u200e+" + (RULES.hitPoints + RULES.knockoutPoints)); fx.sparks(true); play("up"); }
    else pop("\u200e+" + RULES.hitPoints);
  }
}
function resend(now) {
  for (const [id, p] of pending) {
    if (now - p.first > GIVE_UP_MS) { pending.delete(id); note("הפגיעה לא הגיעה לחבר. בודקים חיבור", 2500); }
    else if (now - p.last > RESEND_MS) { p.last = now; link.send({ t: "x", id, m: p.m, hit: true }); }
  }
}

// ---------- match ----------
function beginMatch(id, startIn, left) {
  const now = Date.now();
  match.begin(id, now + startIn, now + left);
  want = Math.max(want, id);
  if (other) Object.assign(other, newStats(), { down: false, shield: false });
  pending.clear();
  ammo = RULES.ammo; reloadUntil = 0; lastBeep = 0; ended = 0;
  drawAmmo();
  show("game");
  sendState(); save();
}
function tick() {
  const now = Date.now(), phase = match.phase(now), where = screen();
  if (where === "lobby") return drawLobby();
  if (where === "end") return drawEnd();
  if (where !== "game") return;

  if (match.tick(now)) { play("up"); sendState(); }
  if (reloadUntil && now >= reloadUntil) { reloadUntil = 0; ammo = RULES.ammo; drawAmmo(); }
  if (link) resend(now);
  if (practice && other.lives === 0 && now > other.downUntil) other.lives = RULES.lives;
  if (practice) other.down = other.lives === 0;

  const down = match.isDown(now), secs = Math.ceil((match.startAt - now) / 1000);
  $("cover").classList.toggle("on", phase === "countdown" || down);
  if (phase === "countdown") {
    const n = Math.min(3, secs);
    text("coverBig", String(n)); text("coverText", "מתרחקים כמה צעדים ומתכוננים");
    if (lastBeep !== n) { lastBeep = n; play("beep"); }
  } else if (lastBeep > 0) { lastBeep = 0; play("go"); }
  if (phase !== "countdown" && down) {
    text("coverBig", "אאוץ'!");
    text("coverText", "חוזרים למשחק בעוד " + Math.ceil((match.me.downUntil - now) / 1000));
  }
  $("fire").classList.toggle("off", phase !== "play" || down || !!reloadUntil);

  const left = Math.max(0, Math.ceil((match.endAt - Math.max(now, match.startAt)) / 1000));
  text("clock", Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
  $("clock").classList.toggle("low", left <= 15);
  // A state from the previous match says nothing about this one.
  const theirs = practice || other?.m === match.id ? other : null;
  text("myScore", String(scoreFrom(theirs))); text("opScore", String(scoreFrom(match.me)));
  hearts("myHearts", match.me.lives); hearts("opHearts", theirs ? theirs.lives : RULES.lives);

  if (!opponentHere()) banner(link?.online ? "החבר התנתק. מחכים שיחזור" : "אין חיבור. מנסים להתחבר שוב");
  else if (now > noteUntil) banner(match.isShielded(now) && phase === "play" ? "יש לך מגן לכמה שניות" : practice && phase === "play" ? "אימון: יורים על כל מי שמולך" : "");

  if (phase === "over" && ended !== match.id) {
    ended = match.id;
    show("end"); drawEnd();
    play(scoreFrom(theirs) >= scoreFrom(match.me) ? "win" : "lose");
    sendState(); save();
  }
}
function hearts(id, n) {
  const e = $(id);
  if (e.dataset.n === String(n)) return;
  e.dataset.n = n;
  e.innerHTML = Array.from({ length: RULES.lives }, (_, i) => `<i${i < n ? ' class="on"' : ""}></i>`).join("");
}
function banner(v) {
  const e = $("notice");
  if (e.textContent === v) return;
  e.textContent = "";
  if (v) e.appendChild(document.createElement("span")).textContent = v;
}
function note(v, ms) { noteUntil = Date.now() + ms; banner(v); }

function drawLobby() {
  const here = opponentHere(), waiting = want > match.id;
  $("invite").hidden = role === "guest" || !!here;
  text("lobbyTitle", here ? "החבר כאן!" : role === "host" ? "מזמינים את החבר" : "מצטרפים למשחק");
  text("opName", here ? other.name : "מחכים…");
  $("ready").disabled = !here || waiting;
  text("lobbyText", !link?.online ? "מתחברים…" : !here ? (role === "guest" ? "מחפשים את החבר. המשחק צריך להיות פתוח אצלו." : "")
    : waiting ? "מחכים שגם החבר ילחץ." : other.want > match.id ? "החבר כבר מוכן, רק חסר אותך." : "כששניכם לוחצים, מתחילה ספירה לאחור.");
}
function drawEnd() {
  const mine = scoreFrom(practice || other?.m === match.id ? other : null), theirs = scoreFrom(match.me);
  const waiting = !practice && want > match.id;
  text("endTitle", practice ? "סוף האימון" : mine > theirs ? "ניצחת!" : mine < theirs ? "הפעם החבר ניצח" : "תיקו!");
  text("endMe", String(mine)); text("endOp", String(theirs));
  $("again").disabled = waiting || !opponentHere();
  text("endText", practice ? "" : !opponentHere() ? "החבר לא מחובר כרגע." : waiting ? "מחכים שגם החבר ילחץ." : other.want > match.id ? "החבר רוצה עוד סיבוב!" : "");
}
function askForMatch() {
  unlockSound();
  if (practice) { other = { name: "מטרה", ...newStats() }; return beginMatch(match.id + 1, RULES.countdownMs, RULES.countdownMs + RULES.matchMs); }
  want = match.id + 1;
  if (role === "host" && other?.want >= want) beginMatch(want, RULES.countdownMs, RULES.countdownMs + RULES.matchMs);
  sendState(); save();
}

// ---------- shooting ----------
function fire() {
  unlockSound();
  const now = Date.now();
  if (screen() !== "game" || match.phase(now) !== "play" || match.isDown(now) || reloadUntil || now < nextShot) return;
  if (ammo === 0) return reload();
  nextShot = now + RULES.cooldownMs;
  ammo--; drawAmmo();
  const wide = grab(video, 1), far = grab(video, 2); // the picture at the moment of the press
  play("zap");
  const r = $("tip").getBoundingClientRect();
  fx.bolt({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  if (!fx.calm) $("gun").animate([{ transform: "none" }, { transform: "translate(10px,26px) rotate(7deg)" }, { transform: "none" }], 190);
  const m = match.id;
  // Let the laser appear before the phone gets busy looking for a person.
  requestAnimationFrame(() => setTimeout(() => {
    let t = findTarget(wide);
    if (!t?.aimed) t = findTarget(far);
    landed(!!t?.aimed, m);
  }));
  if (ammo === 0) setTimeout(reload, 250);
}
function landed(hit, m) {
  if (m !== match.id || screen() !== "game") return;
  if (hit) { fx.sparks(false); play("hit"); }
  if (practice) {
    if (!hit || other.lives === 0) return;
    other.lives--; other.taken++;
    if (other.lives === 0) { other.downs++; other.downUntil = Date.now() + 1500; pop("בול! \u200e+60"); fx.sparks(true); play("up"); }
    else pop("\u200e+" + RULES.hitPoints);
    return;
  }
  if (!link) return;
  const id = randomCode(10), now = Date.now();
  if (hit) pending.set(id, { first: now, last: now, m });
  link.send({ t: "x", id, m, hit });
}
function reload() {
  if (reloadUntil || ammo === RULES.ammo || screen() !== "game") return;
  reloadUntil = Date.now() + RULES.reloadMs;
  play("reload");
  const gun = $("gun");
  gun.classList.remove("reload"); void gun.offsetWidth; gun.classList.add("reload");
}
function drawAmmo() {
  text("ammo", String(ammo));
  $("cells").querySelectorAll("path").forEach((p, i) => p.classList.toggle("on", ammo / RULES.ammo > i / 4));
}
function pop(v) {
  text("pop", v);
  $("pop").animate([{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1.15)", offset: 0.2 }, { opacity: 1, transform: "scale(1)", offset: 0.7 }, { opacity: 0, transform: "translateY(-30px)" }], 800);
}
function hurt(result) {
  play(result === "down" ? "down" : "hurt");
  navigator.vibrate?.(result === "down" ? [200, 80, 200] : 150); // not available in Safari
  $("hurt").animate([{ opacity: 0.95 }, { opacity: 0 }], result === "down" ? 900 : 450);
  if (!fx.calm) video.animate([{ transform: "none" }, { transform: "translate(-14px,8px) scale(1.05)" }, { transform: "translate(12px,-8px) scale(1.05)" }, { transform: "none" }], 260);
}

// ---------- aiming help ----------
let scanCanvas, scanTimer, scans = 0;
function scan() {
  clearTimeout(scanTimer);
  let rest = 250;
  if (screen() === "game" && match.phase(Date.now()) === "play" && !document.hidden) {
    const t0 = performance.now();
    // Alternate near and far looks, unless someone was just found at one of them.
    const zoom = scan.zoom || (scans++ % 2 ? 2 : 1);
    const shot = grab(video, zoom, scanCanvas);
    let t = null;
    try { t = findTarget(shot); } catch (e) { console.error(e); }
    scanCanvas = shot?.canvas;
    if (t) { scan.zoom = zoom; scan.misses = 0; } else if ((scan.misses = (scan.misses || 0) + 1) > 1) scan.zoom = 0;
    if (t || scan.misses > 2) { fx.setTag(t, video); $("cross").classList.toggle("lock", !!t?.aimed); }
    rest = Math.max(110, (performance.now() - t0) * 2); // leave most of the time to the picture
  }
  if (timers.length) scanTimer = setTimeout(scan, rest);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (screen() === "game") fx.draw(now, other);
}

// ---------- phone things ----------
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
}
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !timers.length) return;
  keepAwake(); link?.wake();
  await new Promise((r) => setTimeout(r, 400));
  if (timers.length && !cameraAlive(video)) await startCamera(video).catch(() => note("המצלמה נעצרה. כדאי לרענן את הדף", 6000));
});
document.addEventListener("pointerdown", () => { if (timers.length) unlockSound(); });
for (const e of ["gesturestart", "dblclick", "contextmenu"]) document.addEventListener(e, (ev) => ev.preventDefault());
addEventListener("resize", fx.resize);
addEventListener("hashchange", () => { if (screen() === "home") home(); });

const fireBtn = $("fire");
fireBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); fireBtn.classList.add("down"); fire(); });
for (const e of ["pointerup", "pointercancel", "pointerleave"]) fireBtn.addEventListener(e, () => fireBtn.classList.remove("down"));
$("reload").onclick = reload;
$("start").onclick = () => enter(false);
$("practice").onclick = () => enter(true);
$("ready").onclick = $("again").onclick = askForMatch;
document.querySelectorAll(".leave").forEach((b) => { b.onclick = leave; });
$("share").onclick = async () => {
  const url = location.href;
  try {
    if (navigator.share) await navigator.share({ title: "זאפ! לייזר טאג", text: "מזמינים אותך לקרב לייזר טאג!", url });
    else { await navigator.clipboard.writeText(url); text("share", "הקישור הועתק"); }
  } catch (e) { if (e.name !== "AbortError") text("share", "לא הצלחנו לשתף. אפשר לסרוק את הריבוע"); }
};

$("name").value = store(localStorage, "zap-name") || "";
fx.resize(); drawAmmo(); home(); requestAnimationFrame(frame);
