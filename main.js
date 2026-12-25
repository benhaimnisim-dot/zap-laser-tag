import { Match, RULES, WEAPONS, HEROES, levelOf, xpForLevel, scoreOf, newStats } from "./game.js?v=2";
import { Link, randomCode } from "./net.js?v=2";
import { loadDetector, startCamera, stopCamera, cameraAlive, grab, findPeople } from "./vision.js?v=2";
import { readLook, hasLegs, packLook, unpackLook, looksGap, SIMILAR } from "./look.js?v=2";
import { Tracker } from "./players.js?v=2";
import { unlockSound, play } from "./sound.js?v=2";
import * as fx from "./fx.js?v=2";

const $ = (id) => document.getElementById(id);
const video = $("cam");
const LOST_MS = 5000, SEAT_MS = 20000;   // silence before we say a player is gone, and before the seat is freed
const RESEND_MS = 300, GIVE_UP_MS = 3000;
const TEAMS = ["קבוצת טורקיז", "קבוצת אלמוג"], SHORT = ["טורקיז", "אלמוג"];
const TARGET = "target";                 // the pretend player in practice

const store = (area, key, value) => {
  try {
    if (value === undefined) return JSON.parse(area.getItem(key));
    area.setItem(key, JSON.stringify(value));
  } catch { return null; }
};
const clampInt = (v, max) => Math.max(0, Math.min(max, Math.trunc(+v) || 0));
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const setText = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const LTR = "\u200e"; // keeps "+20" from flipping inside Hebrew

// ---------- my character ----------
const profile = { name: "", hero: "barak", gun: "pulse", xp: 0, games: 0, wins: 0, shots: 0, hits: 0, downs: 0, ...store(localStorage, "zap-profile") };
if (!profile.name) profile.name = store(localStorage, "zap-name") || "";
if (!HEROES[profile.hero]) profile.hero = "barak";
if (!WEAPONS[profile.gun]) profile.gun = "pulse";
const saveProfile = () => store(localStorage, "zap-profile", profile);
const weapon = () => WEAPONS[profile.gun];

// ---------- room and match state ----------
let role, code, myId, link, practice = false, full = false;
let team = 0, teamPicked = false, myLook = null, mode = "solo";
let hostId = null, seats = [];
let players = new Map();                 // everyone else: id -> last state heard, plus heardAt
let match = new Match();
let pending = new Map(), givenLooks = new Map();
let ammo = 0, reloadUntil = 0, nextShot = 0, holding = false, lastWhiz = 0;
let lastBeep = 0, ended = 0, gain = null, wakeLock, timers = [], noteUntil = 0;
let inviteOpen = false, tracker = new Tracker();

const screen = () => document.body.dataset.screen;
const show = (name) => { document.body.dataset.screen = name; if (name !== "game") { fx.clear(); holding = false; } };
const myName = () => profile.name || "שחקן";
const here = (p) => practice || Date.now() - p.heardAt < LOST_MS;
const others = () => seats.filter((id) => id !== myId).map((id) => players.get(id)).filter(Boolean);
const inMatch = (p) => match.roster.includes(p.id);
const nameOf = (id) => (id === myId ? myName() : players.get(id)?.name || "שחקן");
const teamOf = (id) => (id === myId ? team : players.get(id)?.team);
const ally = (p) => match.teams && p.team === team;
/** Records of who hit whom; a state from another match says nothing about this one. */
const records = () => [match.me.from, ...match.roster.filter((id) => id !== myId).map((id) => players.get(id)).filter((p) => p?.m === match.id).map((p) => p.from)];
const viewsOf = (look) => { let v = viewsOf.memo.get(look); if (!v) viewsOf.memo.set(look, (v = unpackLook(look))); return v; };
viewsOf.memo = new Map();

// ---------- home: the character screen ----------
const hashCode = () => /^#([a-z0-9]{12})$/.exec(location.hash)?.[1];
let tab = "hero", browse = { hero: profile.hero, gun: profile.gun };

function drawHome() {
  const level = levelOf(profile.xp), from = xpForLevel(level), to = xpForLevel(level + 1);
  setText("level", "רמה " + level);
  setText("xpText", `עוד ${to - profile.xp} נקודות לרמה ${level + 1}`);
  $("xpBar").style.width = ((profile.xp - from) / (to - from)) * 100 + "%";
  const list = tab === "hero" ? HEROES : WEAPONS, id = browse[tab], item = list[id], locked = item.level > level;
  $("stageImg").src = `art/${id}.webp`;
  document.querySelector(".stage").classList.toggle("locked", locked);
  setText("itemName", item.name);
  setText("itemInfo", locked ? "נפתח ברמה " + item.level : item.text || "");
  $("itemInfo").hidden = !locked && !item.text;
  document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const accuracy = profile.shots ? Math.round((profile.hits / profile.shots) * 100) + "%" : "0%";
  $("stats").replaceChildren(...[["נקודות", profile.xp], ["משחקים", profile.games], ["ניצחונות", profile.wins], ["דיוק", accuracy]].map(([k, v]) => {
    const d = el("div"); d.append(el("dt", "", k), el("dd", "", String(v))); return d;
  }));
}
function step(by) {
  const ids = Object.keys(tab === "hero" ? HEROES : WEAPONS), list = tab === "hero" ? HEROES : WEAPONS;
  const id = ids[(ids.indexOf(browse[tab]) + by + ids.length) % ids.length];
  browse[tab] = id;
  if (list[id].level <= levelOf(profile.xp)) { profile[tab] = id; saveProfile(); }
  drawHome();
}
function home() {
  const joining = hashCode();
  $("start").textContent = joining ? "הצטרפות למשחק" : "פתיחת משחק";
  $("practice").hidden = !!joining;
  browse = { hero: profile.hero, gun: profile.gun };
  drawHome();
  show("home");
}
function problem(title, body, button, action) {
  setText("probTitle", title); setText("probText", body); setText("probBtn", button);
  $("probBtn").onclick = action;
  show("problem");
}
async function enter(asPractice) {
  practice = asPractice;
  saveProfile();
  navigator.storage?.persist?.().catch(() => {}); // ask Safari to keep the points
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
  look();
  if (practice) {
    myId = "me"; team = 0; seats = ["me", TARGET]; match = new Match();
    players = new Map([[TARGET, { id: TARGET, name: "מטרה", hero: "tzel", team: 1, m: 1, ...newStats() }]]);
    return beginMatch(1, RULES.countdownMs, RULES.countdownMs + RULES.matchMs, seats, false);
  }
  openRoom();
}

// ---------- room ----------
function openRoom() {
  const saved = store(sessionStorage, "zap-room2"), joining = hashCode();
  players = new Map(); seats = []; hostId = null; inviteOpen = false;
  if (saved && saved.code === joining) {
    ({ role, code, myId, team, teamPicked, myLook, mode, hostId, seats } = saved);
    match = new Match(saved.match);
    ended = saved.ended || 0;
    for (const p of saved.players) players.set(p.id, p);
  } else {
    role = joining ? "guest" : "host"; code = joining || randomCode(); myId = randomCode();
    team = 0; teamPicked = role === "host"; myLook = null; mode = "solo"; match = new Match(); ended = 0;
    if (role === "host") { hostId = myId; seats = [myId]; }
  }
  history.replaceState(null, "", "#" + code);
  link = new Link(code, myId, receive);
  link.open();
  const qr = qrcode(0, "M");
  qr.addData(location.href); qr.make();
  $("qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  save();
  const phase = match.phase(Date.now());
  if (phase === "countdown" || phase === "play") { equip(); show("game"); } else show("lobby");
}
const save = () => {
  if (!practice && code) store(sessionStorage, "zap-room2", { role, code, myId, team, teamPicked, myLook, mode, hostId, seats, match, ended, players: [...players.values()] });
};
function leave() {
  if (link) { const l = link; l.send({ t: "bye" }); setTimeout(() => l.close(), 400); }
  link = null; code = null; full = false; practice = false;
  players.clear(); seats = []; pending.clear(); givenLooks.clear();
  timers.forEach(clearInterval); timers = [];
  match = new Match();
  stopCamera(video);
  wakeLock?.release().catch(() => {}); wakeLock = null;
  try { sessionStorage.removeItem("zap-room2"); } catch {}
  history.replaceState(null, "", location.pathname + location.search);
  home();
}

// ---------- the live link ----------
function sendState() {
  if (!link || full) return;
  const now = Date.now(), { hp, from, downs, lastBy, acks } = match.me;
  if (role === "host" && !["countdown", "play"].includes(match.phase(now))) {
    seats = seats.filter((id) => id === myId || now - (players.get(id)?.heardAt || 0) < SEAT_MS);
  }
  link.send({
    t: "s", role, name: myName(), hero: profile.hero, lvl: levelOf(profile.xp), team, picked: teamPicked, look: myLook,
    m: match.id, hp, hitBy: from, downs, lastBy, acks, down: match.isDown(now), shield: match.isShielded(now),
    ...(role === "host" && { seats, mode, roster: match.roster, teams: match.teams, startIn: match.startAt - now, left: match.endAt - now }),
  });
  for (const [id, g] of givenLooks) { // keep handing over a scan until its owner shows it
    if (players.get(id)?.look === g.look || now - g.at > 12000) givenLooks.delete(id);
    else link.send({ t: "look", to: id, look: g.look });
  }
}
function clean(m) {
  const hitBy = {};
  for (const [id, r] of Object.entries(m.hitBy || {}).slice(0, 16)) hitBy[id] = [clampInt(r?.[0], 99999), clampInt(r?.[1], 999)];
  return {
    id: String(m.from), n: +m.n, name: String(m.name ?? "").slice(0, 12) || "שחקן", hero: HEROES[m.hero] ? m.hero : "barak",
    lvl: clampInt(m.lvl, 999) || 1, team: m.team ? 1 : 0, picked: !!m.picked, look: typeof m.look === "string" && unpackLook(m.look) ? m.look : null,
    m: clampInt(m.m, 1e6), hp: clampInt(m.hp, RULES.hp), from: hitBy, downs: clampInt(m.downs, 999), lastBy: m.lastBy,
    down: !!m.down, shield: !!m.shield, acks: Array.isArray(m.acks) ? m.acks.slice(-24) : [], heardAt: Date.now(),
  };
}
function receive(msg) {
  const now = Date.now(), old = players.get(msg.from);
  if (msg.t === "s") {
    if (old && msg.n <= old.n) return;
    if (msg.role === "host") {
      if (role === "host" || (hostId && hostId !== msg.from)) return;
      const list = Array.isArray(msg.seats) ? msg.seats.map(String).slice(0, RULES.seats) : [];
      hostId = msg.from; mode = msg.mode === "teams" ? "teams" : "solo";
      if (list.length >= RULES.seats && !list.includes(myId)) {
        if (!full) { full = true; problem("המשחק מלא", `יש כבר ${RULES.seats} שחקנים. אפשר לפתוח משחק חדש.`, "למסך הראשי", leave); }
        return;
      }
      seats = list;
    } else if (role === "host" && !seats.includes(msg.from)) {
      if (seats.length >= RULES.seats) return sendState();
      seats.push(msg.from);
    }
    const p = clean(msg);
    players.set(p.id, p);
    if (inMatch(p) && p.m === match.id) { confirmHits(p); feed(p, old); }
    if (!teamPicked && role === "guest" && seats.includes(myId)) { // join the smaller side
      const known = others().filter((o) => o.picked);
      if (known.some((o) => o.id === hostId)) { team = known.filter((o) => o.team).length < known.length / 2 ? 1 : 0; teamPicked = true; }
    }
    if (p.id === hostId && role === "guest" && clampInt(msg.m, 1e6) > match.id && Array.isArray(msg.roster) && msg.roster.includes(myId) && msg.left > 0)
      beginMatch(p.m, +msg.startIn || 0, +msg.left, msg.roster.map(String).slice(0, RULES.seats), !!msg.teams);
    if (!old || now - old.heardAt > LOST_MS) sendState();
    save();
  } else if (msg.t === "look" && msg.to === myId) {
    if (typeof msg.look === "string" && msg.look !== myLook && unpackLook(msg.look)) { myLook = msg.look; sendState(); save(); }
  } else if (!old) {
    return;
  } else if (msg.t === "x") {
    old.heardAt = now;
    if (!msg.to) { if (msg.m === match.id && match.phase(now) === "play") play("whiz"); return; }
    if (msg.to !== myId || (match.teams && old.team === team)) return;
    const result = match.takeHit(String(msg.id), msg.m, msg.from, msg.dmg, now);
    if (result === "hit" || result === "down") hurt(result, old.name);
    if (result !== "repeat" || now - (receive.reply || 0) > 200) { receive.reply = now; sendState(); }
    save();
  } else if (msg.t === "bye") {
    old.heardAt = 0;
    if (role === "host" && match.phase(now) !== "play") seats = seats.filter((id) => id !== msg.from);
    note(old.name + " מחוץ למשחק", 3000);
  }
}
function confirmHits(p) {
  for (const a of p.acks) {
    if (!pending.delete(a?.id)) continue;
    if (!a.dealt) pop(p.shield ? "מגן!" : "");
    else if (a.down) knockout(p.name, a.dealt);
    else pop(LTR + "+" + a.dealt);
  }
}
function knockout(name, dealt) {
  pop("נוק־אאוט! " + LTR + "+" + (dealt + RULES.knockoutPoints)); fx.sparks(true); play("up");
  if (!practice) profile.downs++;
}
function feed(p, old) {
  if (old?.m === p.m && p.downs > old.downs && p.lastBy !== myId) note(`נוק־אאוט: ${p.name}, על ידי ${nameOf(p.lastBy)}`, 2500);
}
function resend(now) {
  for (const [id, s] of pending) {
    if (now - s.first > GIVE_UP_MS) { pending.delete(id); note("הפגיעה לא הגיעה. בודקים חיבור", 2500); }
    else if (now - s.last > RESEND_MS) { s.last = now; link.send(s.msg); }
  }
}

// ---------- match ----------
function equip() {
  ammo = weapon().ammo; reloadUntil = 0; nextShot = 0;
  $("gunImg").src = `art/${profile.gun}.webp`; $("gunGlow").src = `art/${profile.gun}-glow.webp`;
  drawAmmo();
}
function beginMatch(id, startIn, left, roster, teams) {
  const now = Date.now();
  match.begin(id, now + startIn, now + left, roster, teams);
  pending.clear(); tracker = new Tracker();
  lastBeep = 0; ended = 0; gain = null; beginMatch.shots = beginMatch.hits = 0;
  equip(); show("game");
  sendState(); save();
}
beginMatch.shots = beginMatch.hits = 0;

function sides() {
  const all = records(), score = (id) => scoreOf(id, all);
  const mine = score(myId);
  if (match.teams) {
    const total = (t) => match.roster.filter((id) => teamOf(id) === t).reduce((s, id) => s + score(id), 0);
    return { mine: total(team), theirs: total(1 - team), rival: null, meLabel: SHORT[team], opLabel: SHORT[1 - team], score };
  }
  const rival = match.roster.filter((id) => id !== myId).map((id) => players.get(id)).filter(Boolean).sort((a, b) => score(b.id) - score(a.id))[0];
  return { mine, theirs: rival ? score(rival.id) : 0, rival, meLabel: myName(), opLabel: rival?.name || "", score };
}
function tick() {
  const now = Date.now(), phase = match.phase(now), where = screen();
  if (where === "lobby") return drawLobby();
  if (where === "end") return drawEnd();
  if (where !== "game") return;

  if (match.tick(now)) { play("up"); sendState(); }
  if (reloadUntil && now >= reloadUntil) { reloadUntil = 0; ammo = weapon().ammo; drawAmmo(); }
  if (link) resend(now);
  if (practice) {
    const t = players.get(TARGET);
    if (t.hp === 0 && now > t.downUntil) t.hp = RULES.hp;
    t.down = t.hp === 0;
  }
  const down = match.isDown(now), n = Math.min(3, Math.ceil((match.startAt - now) / 1000));
  $("cover").classList.toggle("on", phase === "countdown" || down);
  $("coverBig").classList.toggle("long", phase !== "countdown");
  if (phase === "countdown") {
    setText("coverBig", String(n)); setText("coverText", "מתרחקים כמה צעדים ומתכוננים");
    if (lastBeep !== n) { lastBeep = n; play("beep"); }
  } else {
    if (lastBeep > 0) { lastBeep = 0; play("go"); }
    if (down) { setText("coverBig", "נוק־אאוט"); setText("coverText", `על ידי ${nameOf(match.me.lastBy)}. חוזרים בעוד ${Math.ceil((match.me.downUntil - now) / 1000)}`); }
  }
  $("fire").classList.toggle("off", phase !== "play" || down || !!reloadUntil);

  const left = Math.max(0, Math.ceil((match.endAt - Math.max(now, match.startAt)) / 1000));
  setText("clock", Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
  $("clock").classList.toggle("low", left <= 15);
  const s = sides();
  setText("myScore", String(s.mine)); setText("opScore", String(s.theirs));
  document.querySelector(".side.me .n").textContent = s.meLabel;
  document.querySelector(".side.op .n").textContent = s.opLabel;
  const mineTeal = !match.teams || team === 0;
  document.querySelector(".side.me").classList.toggle("alt", !mineTeal);
  document.querySelector(".side.op").classList.toggle("alt", !mineTeal);
  $("myHp").style.width = match.me.hp + "%";
  $("opHp").parentNode.classList.toggle("none", !s.rival);
  if (s.rival) $("opHp").style.width = (s.rival.m === match.id ? s.rival.hp : RULES.hp) + "%";

  if (now > noteUntil) {
    const gone = match.roster.filter((id) => id !== myId && !(players.has(id) && here(players.get(id))));
    banner(!practice && !link?.online ? "אין חיבור. מנסים להתחבר שוב"
      : gone.length ? `אין קשר עם ${nameOf(gone[0])}. מחכים`
      : phase === "play" && match.isShielded(now) ? "יש לך מגן לכמה שניות"
      : practice && phase === "play" ? "אימון: יורים על כל מי שמולך" : "");
  }
  if (phase === "over" && ended !== match.id) finish();
}
function finish() {
  ended = match.id;
  finish.at = Date.now();
  show("end"); drawEnd();
  const s = sides();
  play(s.mine >= s.theirs ? "win" : "lose");
  sendState(); save();
}
/** Points go to the character once, a moment after the end so late hits are counted. */
function award() {
  const s = sides(), own = s.score(myId), before = levelOf(profile.xp);
  const won = !practice && s.mine > s.theirs;
  const points = practice ? Math.round(own / 4) : own + 50 + (won ? 100 : 0);
  profile.xp += points;
  profile.shots += beginMatch.shots; profile.hits += beginMatch.hits;
  if (!practice) { profile.games++; if (won) profile.wins++; }
  saveProfile();
  const level = levelOf(profile.xp);
  const fresh = [...Object.values(HEROES), ...Object.values(WEAPONS)].filter((i) => i.level > before && i.level <= level).map((i) => i.name);
  gain = { points, level, up: level > before, fresh };
  if (gain.up) play("level");
}
function banner(v) {
  const e = $("notice");
  if (e.textContent === v) return;
  e.textContent = "";
  if (v) e.appendChild(el("span", "", v));
}
function note(v, ms) { noteUntil = Date.now() + ms; if (screen() === "game") banner(v); }

// ---------- lobby ----------
/** Rebuilds part of the page only when something in it changed, so taps are never lost. */
function redraw(id, key, build) {
  const e = $(id), k = JSON.stringify(key);
  if (e.dataset.key === k) return;
  e.dataset.key = k;
  e.replaceChildren(...build());
}
function row(hero, teamNo, title, small) {
  const r = el("div", "row" + (teamNo === null ? "" : " t" + teamNo)), img = el("img"), mid = el("div");
  img.src = `art/${hero}.webp`; img.alt = "";
  mid.append(el("b", "", title));
  if (small) mid.append(el("small", "", small));
  r.append(img, mid);
  return r;
}
const gapMemo = new Map();
function twins(list) {
  const dressed = list.filter((p) => p.look);
  for (let i = 0; i < dressed.length; i++) for (let j = i + 1; j < dressed.length; j++) {
    const a = dressed[i], b = dressed[j], key = a.look + "|" + b.look;
    if (!gapMemo.has(key)) gapMemo.set(key, looksGap(viewsOf(a.look), viewsOf(b.look)));
    if (gapMemo.get(key) < SIMILAR) return [a, b];
  }
  return null;
}
function drawLobby() {
  const teams = mode === "teams", present = others().filter(here), host = role === "host";
  const everyone = [...(seats.includes(myId) ? [{ id: myId, name: myName(), hero: profile.hero, lvl: levelOf(profile.xp), team, look: myLook }] : []), ...present];
  const alone = !present.length;
  $("invite").hidden = !(host && alone) && !inviteOpen;
  $("more").hidden = alone || inviteOpen || everyone.length >= RULES.seats;
  setText("lobbyTitle", alone ? (host ? "מזמינים חברים" : "מצטרפים למשחק") : `${everyone.length} שחקנים בחדר`);
  $("mode").hidden = alone;
  document.querySelectorAll("[data-mode]").forEach((b) => { b.classList.toggle("on", b.dataset.mode === mode); b.disabled = !host; });

  redraw("players", [teams, everyone.map((p) => [p.id, p.name, p.hero, p.lvl, p.team, p.look])], () => {
    const make = (p) => {
      const mine = p.id === myId;
      const r = row(p.hero, teams ? p.team : null, mine ? p.name + " (אני)" : p.name,
        `רמה ${p.lvl} · ` + (p.look ? "סריקה מוכנה" : mine ? "מבקשים מחבר לסרוק אותך" : "עוד אין סריקה"));
      if (!mine) {
        const b = el("button", p.look ? "done" : "", p.look ? "סריקה חוזרת" : "סריקה");
        b.onclick = () => startScan(p.id);
        r.append(b);
      } else if (teams) {
        const b = el("button", "", "החלפה");
        b.onclick = () => { team = 1 - team; teamPicked = true; sendState(); save(); drawLobby(); };
        r.append(b);
      }
      return r;
    };
    if (!teams) return everyone.map(make);
    return [0, 1].flatMap((t) => { const list = everyone.filter((p) => p.team === t); return [el("div", "teamhead", `${TEAMS[t]} (${list.length})`), ...list.map(make)]; });
  });

  const missing = everyone.filter((p) => !p.look), same = twins(everyone);
  const running = !host && players.get(hostId)?.m > match.id;
  const emptySide = teams && [0, 1].some((t) => !everyone.some((p) => p.team === t));
  const mustScan = everyone.length > 2 && missing.length > 0;
  $("ready").hidden = !host;
  $("ready").disabled = alone || emptySide || mustScan;
  setText("lobbyText", !link?.online ? "מתחברים…"
    : alone ? (host ? "" : "מחפשים את המשחק. הוא צריך להיות פתוח אצל מי שהזמין אותך.")
    : running ? "המשחק כבר רץ. נכנסים בסיבוב הבא."
    : emptySide ? "צריך לפחות שחקן אחד בכל קבוצה."
    : mustScan ? "לפני שמתחילים, סורקים את " + missing.map((p) => p.name).join(", ") + "."
    : same ? `${same[0].name} ו${LTR}-${same[1].name} לבושים דומה, והמשחק עלול להתבלבל. כדאי להוריד מעיל או להוסיף משהו צבעוני, ולסרוק שוב.`
    : missing.length ? "בלי סריקה, כל אדם שעל הכוונת נחשב פגיעה."
    : host ? "הכול מוכן." : `מחכים להתחלה אצל ${nameOf(hostId)}.`);
}
function startMatch() {
  unlockSound();
  if (practice) {
    Object.assign(players.get(TARGET), newStats(), { m: match.id + 1 });
    return beginMatch(match.id + 1, RULES.countdownMs, RULES.countdownMs + RULES.matchMs, seats, false);
  }
  const roster = [myId, ...others().filter(here).map((p) => p.id)];
  beginMatch(match.id + 1, RULES.countdownMs, RULES.countdownMs + RULES.matchMs, roster, mode === "teams");
}

// ---------- scanning a player's clothes ----------
let scanning = null;
const SCANS = 12, KEEP = 6;
function startScan(id) {
  unlockSound();
  scanning = { id, views: [], next: 0, since: Date.now() };
  setText("scanTitle", "סריקה: " + nameOf(id)); setText("scanText", "עומדים במרחק 3 צעדים, כך שרואים את כל הגוף.");
  $("scanBar").style.width = "0";
  show("scan");
}
function scanStep(people, now) {
  const p = people[0], s = scanning;
  const ok = p?.aimed && p.look && p.raw.h > 110 && p.score > 0.45;
  // In a small room the legs may never fit, so after a while the shirt alone will do.
  const legs = ok && (hasLegs(p.look) || now - s.since > 9000);
  $("scan").classList.toggle("good", !!legs);
  if (!ok) return setText("scanText", people.length && !p.aimed ? `מכוונים את המסגרת ל${LTR}${nameOf(s.id)}.` : "מחפשים שחקן. צריך לראות את כל הגוף, באור טוב.");
  if (!legs) return setText("scanText", "צריך לראות גם את הרגליים. עוד צעד אחורה.");
  if (now < s.next) return;
  s.next = now + 380;
  // Darker and brighter copies help when the light changes during the game.
  s.views.push([1, 0.72, 1.3].map((light) => readLook(p.img, p.raw, light)));
  play("scan");
  setText("scanText", `מעולה. עכשיו להסתובב לאט במקום.`);
  $("scanBar").style.width = (s.views.length / SCANS) * 100 + "%";
  if (s.views.length < SCANS) return;
  const kept = Array.from({ length: KEEP }, (_, i) => s.views[Math.floor((i * SCANS) / KEEP)]).flat();
  givenLooks.set(s.id, { look: packLook(kept), at: now });
  scanning = null; play("up"); sendState();
  show("lobby");
}

// ---------- end ----------
function drawEnd() {
  if (!gain && Date.now() - (finish.at || 0) > 1200) award();
  const s = sides(), host = role === "host";
  const list = match.roster.filter((id) => id !== TARGET).map((id) => ({ id, name: nameOf(id), hero: id === myId ? profile.hero : players.get(id)?.hero || "barak", team: teamOf(id), score: s.score(id) })).sort((a, b) => b.score - a.score);
  setText("endTitle", practice ? "סוף האימון" : s.mine > s.theirs ? "ניצחון!" : s.mine === s.theirs ? "תיקו!" : match.teams ? "ניצחון ל" + TEAMS[1 - team] : "מקום ראשון: " + s.opLabel);
  redraw("table", [match.teams, list], () => {
    const make = (p, i) => { const r = row(p.hero, match.teams ? p.team : null, (match.teams ? "" : i + 1 + ". ") + p.name); r.append(el("strong", "", String(p.score))); return r; };
    if (!match.teams) return list.map(make);
    return [0, 1].sort((a, b) => (a === team ? s.mine : s.theirs) < (b === team ? s.mine : s.theirs) ? 1 : -1).flatMap((t) => {
      const h = el("div", "teamhead", TEAMS[t]); h.append(el("span", "", String(t === team ? s.mine : s.theirs)));
      return [h, ...list.filter((p) => p.team === t).map(make)];
    });
  });
  if (gain) {
    const from = xpForLevel(gain.level), to = xpForLevel(gain.level + 1);
    setText("gainText", (gain.up ? `עלית לרמה ${gain.level}! ` : "") + `${LTR}+${gain.points} נקודות לדמות`);
    $("gainBar").style.width = ((profile.xp - from) / (to - from)) * 100 + "%";
    setText("gainInfo", gain.fresh.length ? "נפתחו: " + gain.fresh.join(", ") : `עוד ${to - profile.xp} נקודות לרמה ${gain.level + 1}`);
  } else { setText("gainText", "סופרים נקודות…"); setText("gainInfo", ""); }
  $("again").hidden = !practice && !host;
  $("again").disabled = !gain || (!practice && !others().some(here));
  $("toLobby").hidden = practice;
  setText("endText", practice || host ? "" : `סיבוב נוסף מתחילים אצל ${nameOf(hostId)}.`);
}

// ---------- seeing and shooting ----------
/** Whose clothes to compare with, or null when anyone on the crosshair counts. */
function candidates() {
  const list = match.roster.filter((id) => id !== myId).map((id) => players.get(id)).filter(Boolean);
  if (practice || !list.length || list.some((p) => !p.look)) return null;
  return new Map(list.map((p) => [p.id, viewsOf(p.look)]));
}
function identify(people, known) {
  tracker.update(people, known || new Map(), performance.now());
  if (known) return people;
  // Not everyone was scanned: only a two-player game gets here, so the person on the crosshair is the opponent.
  const only = match.roster.find((id) => id !== myId);
  if (people[0]) people[0].who = only;
  return people;
}
function showTags(people) {
  fx.setTags(people.filter((p) => p.who).map((p) => {
    const s = players.get(p.who) || {}, now = s.m === match.id;
    return { key: p.who, x: p.x, y: p.y, w: p.w, h: p.h, name: s.name, hp: now ? s.hp : RULES.hp, shield: now && s.shield, ally: ally(s) };
  }), video);
  const t = people[0]?.aimed && people[0].who ? players.get(people[0].who) : null;
  $("cross").classList.toggle("lock", !!t && !ally(t)); $("cross").classList.toggle("ally", !!t && ally(t));
}

let lookCanvas, lookTimer, turns = 0, goodZoom = 0, misses = 0;
function look() {
  clearTimeout(lookTimer);
  let rest = 200;
  const playing = screen() === "game" && match.phase(Date.now()) === "play", scan = screen() === "scan" && scanning;
  if ((playing || scan) && !document.hidden) {
    const t0 = performance.now();
    try {
      // Alternate near and far looks, unless someone was just found at one of them.
      const zoom = scan ? 1 : goodZoom || (turns++ % 2 ? 2 : 1), shot = grab(video, zoom, lookCanvas);
      lookCanvas = shot?.canvas;
      const known = playing && candidates(), people = findPeople(shot, !!known || !!scan);
      if (scan) scanStep(people, Date.now());
      else {
        if (people.length) { goodZoom = zoom; misses = 0; } else if (++misses > 1) goodZoom = 0;
        if (people.length || misses > 2) showTags(identify(people, known));
      }
    } catch (e) { console.error(e); }
    rest = Math.max(110, (performance.now() - t0) * 2); // leave most of the time to the picture
  }
  if (timers.length) lookTimer = setTimeout(look, rest);
}

function fire() {
  const now = Date.now(), w = weapon();
  if (screen() !== "game" || match.phase(now) !== "play" || match.isDown(now) || reloadUntil || now < nextShot) return;
  if (ammo === 0) return reload();
  nextShot = now + w.cooldownMs;
  ammo--; drawAmmo(); beginMatch.shots++;
  const first = goodZoom || 1, shots = [grab(video, first), grab(video, 3 - first)]; // the picture at the moment of the press
  play(profile.gun);
  const r = $("gun").getBoundingClientRect();
  fx.bolt({ x: r.x + r.width * w.muzzle[0], y: r.y + r.height * w.muzzle[1] }, w);
  if (!fx.calm) $("gun").animate([{ transform: "none" }, { transform: `translate(${8 * w.bolt}px,${22 * w.bolt}px) rotate(${4 * w.bolt}deg)` }, { transform: "none" }], Math.min(420, w.cooldownMs * 0.8));
  $("gunGlow").animate([{ opacity: 1, filter: "brightness(2)" }, {}], 200);
  const m = match.id;
  // Let the laser appear before the phone gets busy looking for a person.
  requestAnimationFrame(() => setTimeout(() => {
    const known = candidates();
    let people = findPeople(shots[0], !!known);
    if (!people[0]?.aimed) { const far = findPeople(shots[1], !!known); if (far[0]?.aimed || !people.length) people = far; }
    if (m !== match.id || screen() !== "game") return;
    showTags(identify(people, known));
    landed(people[0]?.aimed ? people[0] : null, m, w);
  }));
  if (ammo === 0) setTimeout(reload, 250);
}
function landed(person, m, w) {
  const now = Date.now(), target = person?.who && players.get(person.who);
  if (!target || ally(target)) {
    if (target) pop("זה מהקבוצה שלך!");
    else if (person) pop("לא מהמשחק");
    if (link && now - lastWhiz > 1000) { lastWhiz = now; link.send({ t: "x", m }); }
    return;
  }
  beginMatch.hits++;
  fx.sparks(false); play("hit");
  if (practice) {
    if (target.hp === 0) return;
    const dealt = Math.min(target.hp, w.damage), record = (target.from[myId] ||= [0, 0]);
    target.hp -= dealt; record[0] += dealt;
    if (target.hp === 0) { record[1]++; target.downUntil = now + 1500; knockout("", dealt); }
    else pop(LTR + "+" + dealt);
    return;
  }
  const id = randomCode(10), msg = { t: "x", id, m, to: target.id, dmg: w.damage };
  pending.set(id, { first: now, last: now, msg });
  link.send(msg);
}
function reload() {
  if (reloadUntil || ammo === weapon().ammo || screen() !== "game") return;
  reloadUntil = Date.now() + weapon().reloadMs;
  play("reload");
  const gun = $("gun");
  gun.style.animationDuration = weapon().reloadMs + "ms";
  gun.classList.remove("reload"); void gun.offsetWidth; gun.classList.add("reload");
}
function drawAmmo() {
  setText("ammo", String(ammo));
  $("gunGlow").style.opacity = 0.25 + (0.75 * ammo) / weapon().ammo;
}
function pop(v) {
  if (!v) return;
  setText("pop", v);
  $("pop").animate([{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1.15)", offset: 0.2 }, { opacity: 1, transform: "scale(1)", offset: 0.7 }, { opacity: 0, transform: "translateY(-30px)" }], 800);
}
function hurt(result, by) {
  play(result === "down" ? "down" : "hurt");
  if (result === "hit") note("פגיעה מ" + LTR + by, 1200);
  navigator.vibrate?.(result === "down" ? [200, 80, 200] : 150); // not available in Safari
  const now = Date.now();
  if (result === "hit" && now - (hurt.at || 0) < 400) return; // rapid fire must not turn into a strobe
  hurt.at = now;
  $("hurt").animate([{ opacity: 0.95 }, { opacity: 0 }], result === "down" ? 900 : 450);
  if (!fx.calm) video.animate([{ transform: "none" }, { transform: "translate(-14px,8px) scale(1.05)" }, { transform: "translate(12px,-8px) scale(1.05)" }, { transform: "none" }], 260);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (screen() !== "game") return;
  if (holding && weapon().auto) fire();
  fx.draw(now);
}

// ---------- phone things ----------
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
}
document.addEventListener("visibilitychange", async () => {
  holding = false;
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
fireBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); holding = true; fireBtn.classList.add("down"); unlockSound(); fire(); });
for (const e of ["pointerup", "pointercancel", "pointerleave"]) fireBtn.addEventListener(e, () => { holding = false; fireBtn.classList.remove("down"); });
$("reload").onclick = reload;
$("start").onclick = () => enter(false);
$("practice").onclick = () => enter(true);
$("ready").onclick = $("again").onclick = startMatch;
$("toLobby").onclick = () => show("lobby");
$("more").onclick = () => { inviteOpen = true; drawLobby(); };
$("scanStop").onclick = () => { scanning = null; show("lobby"); };
$("name").oninput = () => { profile.name = $("name").value.trim(); saveProfile(); };
document.querySelectorAll(".leave").forEach((b) => { b.onclick = leave; });
document.querySelectorAll(".step").forEach((b) => { b.onclick = () => step(+b.dataset.step); });
document.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { tab = b.dataset.tab; drawHome(); }; });
document.querySelectorAll("[data-mode]").forEach((b) => { b.onclick = () => { if (role === "host") { mode = b.dataset.mode; sendState(); save(); drawLobby(); } }; });
$("share").onclick = async () => {
  const url = location.href;
  try {
    if (navigator.share) await navigator.share({ title: "זאפ! לייזר טאג", text: "מזמינים אותך לקרב לייזר טאג!", url });
    else { await navigator.clipboard.writeText(url); setText("share", "הקישור הועתק"); }
  } catch (e) { if (e.name !== "AbortError") setText("share", "לא הצלחנו לשתף. אפשר לסרוק את הריבוע"); }
};

$("name").value = profile.name;
fx.resize(); home(); requestAnimationFrame(frame);
