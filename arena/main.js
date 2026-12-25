import { BEASTS, POWERS, GUNS, GUN_IDS, HATS, MASKS, CAPES, SHIELDS, UPGRADES, UPGRADE_PRICES, MATCH, coinsFor } from "./rules.js?v=8";
import { MAPS } from "./maps.js?v=8";
import { Stage } from "./stage.js?v=8";
import { Showroom } from "./showroom.js?v=8";
import { Room, cleanLook } from "./room.js?v=8";
import { Mesh, randomCode } from "./peers.js?v=8";
import { Battle, TEAM, TEAM_NAMES } from "./battle.js?v=8";
import { Controls } from "./controls.js?v=8";
import { rankOf, levelOf } from "../game.js?v=8";
import { unlockSound, play, music, setMusic, setTalk, say } from "../sound.js?v=8";

const $ = (id) => document.getElementById(id), LTR = "\u200e";
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } };
const hex = (c) => "#" + c.toString(16).padStart(6, "0"), face = (l) => `art/${l.kind}-${l.sex}.webp`;

// ---------- what this phone remembers ----------
const profile = { name: "", music: true, talk: true, xp: 0, ...load("zap-profile") };   // shared with the camera game
const mine = { coins: 100, owned: {}, up: {}, look: null, kills: 0, downs: 0, games: 0, wins: 0, auto: false, saver: false, mode: "team", sense: 5, ...load("zap-arena") };
const SLOTS = { kind: { name: "יצור", list: BEASTS }, gun: { name: "נשק", list: GUNS }, mask: { name: "מסכה", list: MASKS }, hat: { name: "כובע", list: HATS }, cape: { name: "גלימה", list: CAPES }, shield: { name: "מגן", list: SHIELDS }, up: { name: "שדרוג", list: UPGRADES } };
const has = (slot, id) => !SLOTS[slot].list[id].price || !!mine.owned[slot + ":" + id];
let look = cleanLook(mine.look || { kind: "gachal", mask: "none" }); for (const s of ["gun", "mask", "hat", "cape", "shield"]) if (!has(s, look[s])) look[s] = Object.keys(SLOTS[s].list)[0];
const save = () => { mine.look = look; keep("zap-arena", mine); keep("zap-profile", { ...load("zap-profile"), ...profile }); };
const up = (k) => Math.max(0, Math.min(UPGRADE_PRICES.length, mine.up[k] | 0));

const myId = (sessionStorage.zapArenaId ||= randomCode(10));
let stage, showroom, room, link, battle, controls, code, rewarded = 0, run = null;
const screen = () => document.body.dataset.screen, show = (s) => { document.body.dataset.screen = s; };

// ---------- home and the creature ----------
function home() {
  show("home"); music("calm"); const level = levelOf(profile.xp); $("rank").textContent = rankOf(level); $("coins").textContent = mine.coins; showroom.wear(look); $("fight").textContent = hashCode() ? "הצטרפות לקרב" : "קרב";
  $("stats").replaceChildren(...[["חיסולים", mine.kills], ["נפילות", mine.downs], ["קרבות", mine.games], ["ניצחונות", mine.wins]].map(([k, v]) => { const d = el("div"); d.append(el("dt", "", k), el("dd", "", String(v))); return d; }));
}
const hashCode = () => /^#([a-z0-9]{8})$/.exec(location.hash)?.[1];
function first() { show("first"); drawKind(); $("name").value = profile.name; }
function drawKind() { document.querySelector(".kindName").textContent = BEASTS[look.kind].name; document.querySelector(".kindText").textContent = BEASTS[look.kind].text; $("kindPower").textContent = powerText(look.kind); document.querySelectorAll("[data-sex]").forEach((b) => b.classList.toggle("on", b.dataset.sex === look.sex)); showroom.wear(look); }

const powerText = (k) => `${POWERS[k].name}: ${POWERS[k].text}`;
let slot = "kind", picked = null;
function shop() {
  show("shop"); $("coins2").textContent = mine.coins; const list = SLOTS[slot].list; picked ??= slot === "up" ? "hp" : look[slot];
  $("slots").replaceChildren(...Object.entries(SLOTS).map(([k, s]) => { const b = el("button", k === slot ? "on" : "", s.name); b.onclick = () => { slot = k; picked = null; shop(); }; return b; }));
  const at = $("items").scrollLeft; $("items").replaceChildren(...Object.entries(list).map(([id, it]) => {
    const b = el("button", id === picked ? "on" : ""); b.append(el("span", "", it.name)); b.append(slot === "up" ? el("small", "", `רמה ${up(id)} מתוך ${UPGRADE_PRICES.length}`) : slot === "kind" || has(slot, id) ? el("small", "", look[slot] === id ? "עליך" : "שלך") : el("small", "coin", String(it.price)));
    b.onclick = () => { picked = id; if (slot !== "up" && (slot === "kind" || has(slot, id))) { look = { ...look, [slot]: id }; save(); play("scan"); } shop(); }; return b;
  })); $("items").scrollLeft = at;
  const it = list[picked], buy = $("buy"), price = slot === "up" ? UPGRADE_PRICES[up(picked)] : it.price; showroom.wear(slot === "up" ? look : { ...look, [slot]: picked }); $("itemText").textContent = slot === "kind" ? powerText(picked) : it.text || ""; buy.disabled = false;
  if (slot === "kind") { buy.textContent = look.sex === "m" ? "מעבר לאישה" : "מעבר לגבר"; buy.onclick = () => { look = { ...look, sex: look.sex === "m" ? "f" : "m" }; save(); shop(); }; return; }
  if (slot !== "up" && has(slot, picked)) { buy.textContent = "עליך"; buy.disabled = true; return; }
  if (price === undefined) { buy.textContent = "הגעת למקסימום"; buy.disabled = true; return; }
  const short = price - mine.coins; buy.textContent = short > 0 ? `חסרים ${short} מטבעות` : slot === "up" ? `שדרוג ב־${price}` : `להשיג ב־${price}`; buy.disabled = short > 0;
  buy.onclick = () => { if (mine.coins < price) return; mine.coins -= price; if (slot === "up") mine.up[picked] = up(picked) + 1; else { mine.owned[slot + ":" + picked] = 1; look = { ...look, [slot]: picked }; } save(); play("level"); shop(); };
}

// ---------- the room ----------
const inviteLink = () => location.href.split("#")[0] + "#" + code;
function enter(theCode, host, map) {
  save(); leave(true); code = theCode || randomCode(8); rewarded = 0; const now = Date.now(), solo = map === "valley" && !theCode;
  room = new Room({ id: myId, name: profile.name || "שחקן", look, level: levelOf(profile.xp), hpLevel: up("hp") }, (m) => link?.send(m), event, now, host && { cfg: { mode: mine.mode, bots: mine.mode === "flag" ? 5 : 3 } });
  if (!solo) { link = new Mesh(code, myId, (m) => { if (m.k === "p") battle?.receive(m, Date.now()); else room?.receive(m, Date.now()); }); link.open(); }
  if (host) { if (map) room.host.cfg.map = map; room.balance(); history.replaceState(null, "", solo ? location.pathname : "#" + code); } run = { solo, kills: 0, coins: 0, waitFrom: now }; clearInterval(enter.timer); enter.timer = setInterval(tick, 50);
  if (solo) room.start(now); else lobby();
}
function leave(quiet) {
  clearInterval(enter.timer); if (room && battle && screen() === "game") bank(false); room?.leave(); battle?.dispose(); battle = null; controls && (controls.active = false); const l = link; link = null; setTimeout(() => l?.close(), 250); room = null; if (!quiet) { history.replaceState(null, "", location.pathname); home(); }
}
let ticks = 0;
function tick() { if (!room) return; const now = Date.now(); room.tick(now); if (ticks++ % 20 === 0) { link?.meet([...room.others.keys()]); if (screen() === "lobby") lobby(); } if (document.hidden && battle && !room.open) battle.ship(now); }
function event(type, d) {
  if (type === "round") { battle?.dispose(); rewarded = 0; run.kills = run.coins = 0; $("pause").hidden = true; const hud = Object.fromEntries(["over", "red", "clock", "score", "feed", "big", "hpnum", "hpbar", "absorb", "ammo", "gun", "fire", "shield", "zoom", "nade", "nades", "power", "guns", "back", "backnum", "backby"].map((k) => [k, $(k)])), css = getComputedStyle(document.documentElement); hud.safeT = parseFloat(css.getPropertyValue("--top")) || 0; hud.safeR = parseFloat(css.getPropertyValue("--r")) || 0;
    controls ||= new Controls($("touch")); controls.active = true; controls.reset(); controls.sense = 0.5 + mine.sense * 0.1; show("game"); battle = new Battle({ stage, room, controls, hud, settings: mine, speedLevel: up("speed"), reloadLevel: up("reload"), send: (m, now) => (link ? link.sendFast(m, now) : true), onCoins: (n) => { run.coins += n; } }); return; }
  if (type === "end") { if (controls) controls.active = false; document.exitPointerLock?.(); ending(); return; }
  if (type === "final") { if (screen() === "end") ending(); return; }
  if (type === "players" || type === "left") { battle?.sync(); if (screen() === "lobby") lobby(); else if (room?.phase === "lobby" && screen() === "end") { battle?.dispose(); battle = null; lobby(); } else if (screen() === "end") ending(); if (type === "players" && d?.id && screen() === "lobby") play("up"); if (type === "left" && battle && screen() === "game") battle.say(d.name + " יצא", 1500); return; }
  battle?.event(type, d);
}
function lobby() {
  show("lobby"); if (!room) return; const h = room.host, host = room.isHost; music("calm"); $("scan").hidden = !h || (!host && room.phase === "play"); if (h && $("qr").dataset.code !== code) { const q = qrcode(0, "M"); q.addData(inviteLink()); q.make(); $("qr").dataset.code = code; $("qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); } $("setup").hidden = !host || room.open; $("start").hidden = !host; $("lobbyTitle").textContent = host ? "קרב חדש" : h ? "קרב" : "מתחברים לקרב";
  $("lobbyText").textContent = !h ? (Date.now() - run.waitFrom > 12000 ? "עוד אין תשובה. כדאי לבדוק שהחבר שפתח את הקרב עדיין בפנים." : "") : host ? (room.open ? "מתאמנים יחד, בלי שעון, מול מחנות של שחקני מחשב." : room.others.size ? "" : "אפשר להתחיל גם לבד. מי שנכנס באמצע מצטרף לקרב.") + (room.flagged ? " לוקחים את הדגל שלהם ומביאים אותו לבסיס שלכם. שלושה דגלים מנצחים." : "") : `מחכים ש${room.others.get(h.id)?.name || "החבר"} יתחיל. ${room.open ? "עולם פתוח" : { team: "קבוצה נגד קבוצה", flag: "גונבים דגלים" }[h.cfg.mode] || "כולם נגד כולם"}, ${h.cfg.bots} שחקני מחשב.`;
  $("maps").hidden = !h; if (!h) { $("players").replaceChildren(); return; }
  const at = $("maps").scrollLeft; $("maps").replaceChildren(...Object.entries(MAPS).filter(([id]) => host || id === h.cfg.map).map(([id, m]) => { const b = el("button", id === h.cfg.map ? "on" : ""); b.style.backgroundImage = `url(art/map-${id}.webp)`; b.append(el("span", "", m.name)); b.disabled = !host; b.onclick = () => room.configure({ map: id }); return b; })); $("maps").scrollLeft = at;
  document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === h.cfg.mode)); document.querySelectorAll("[data-skill]").forEach((b) => b.classList.toggle("on", +b.dataset.skill === h.cfg.skill)); $("bots").textContent = h.cfg.bots;
  $("players").replaceChildren(...room.roster().filter((p) => !p.bot).map((p) => { const r = el("div", "row" + (p.id === myId ? " me" : "")), i = el("img"), t = el("div"); i.src = face(p.look); i.alt = ""; t.append(el("b", "", p.name + (p.id === myId ? " (אתה)" : "")), el("small", "", rankOf(p.level))); r.append(i, t); if (room.teams) { const b = el("button", "", TEAM_NAMES[p.team]); b.style.background = hex(TEAM[p.team]); b.disabled = !host && p.id !== myId; b.onclick = () => room.setTeam(p.id, 1 - p.team); r.append(b); } return r; }));
}

// ---------- the end ----------
/** Adds up what this round gave, once. */
function bank(finished, won) {
  if (rewarded === room.myRound) return null; rewarded = room.myRound; const row = room.score().find((r) => r.id === myId) || { kills: 0, downs: 0 }, open = room.open;
  const coins = (open || !finished ? 0 : coinsFor(row.kills, won)) + run.coins + (!open && !finished ? row.kills * 10 : 0), xp = open ? Math.min(150, row.kills * 5) : row.kills * 25 + (finished ? 40 : 0) + (won ? 60 : 0), before = levelOf(profile.xp);
  mine.coins += coins; profile.xp += xp; if (!open) { mine.kills += row.kills; mine.downs += row.downs; if (finished) mine.games++; if (won) mine.wins++; } save(); return { coins, xp, rank: levelOf(profile.xp) > before ? rankOf(levelOf(profile.xp)) : null };
}
let shown = null;
function ending() {
  show("end"); const rows = room.host.final || room.score(), team = room.teams, sum = room.flagged ? room.host.caps : [0, 1].map((t) => rows.filter((r) => r.team === t).reduce((n, r) => n + r.kills, 0)), me = room.teamOf(myId), won = team ? sum[me] > sum[1 - me] : rows[0]?.id === myId && rows[0].kills > 0, tie = team && sum[0] === sum[1];
  $("result").textContent = room.host.final ? (won ? "ניצחת!" : tie ? "תיקו" : team ? `ניצחו ה${TEAM_NAMES[1 - me]}` : !rows[0]?.kills ? "אף אחד לא ניצח" : `המקום הראשון: ${rows[0].name}`) : "סופרים חיסולים"; $("resultText").textContent = team ? `${room.flagged ? "דגלים: " : ""}${TEAM_NAMES[0]} ${sum[0]}, ${TEAM_NAMES[1]} ${sum[1]}` : "";
  if (room.host.final) { const g = bank(true, won); if (g) { shown = g; music(null); play(won ? "win" : tie ? "up" : "lose"); say(won ? "ניצחת" : "הקרב נגמר"); } if (shown) $("gain").replaceChildren(el("span", "coin", LTR + "+" + shown.coins), el("span", "", `${LTR}+${shown.xp} ניסיון`), ...(shown.rank ? [el("span", "", "דרגה חדשה: " + shown.rank)] : [])); } else $("gain").replaceChildren();
  $("table").replaceChildren(...rows.map((r, i) => { const e = el("div", "row" + (r.id === myId ? " me" : "")), p = el("img"), t = el("div"), s = el("strong", "", String(r.kills)); p.src = face(r.look); p.alt = ""; t.append(el("b", "", `${i + 1}. ${r.name}`), el("small", "", `${r.flags ? (r.flags === 1 ? "דגל אחד, " : r.flags + " דגלים, ") : ""}${r.downs} נפילות, דיוק ${r.accuracy}%`)); s.append(el("small", "", "")); s.lastChild.textContent = "חיסולים"; e.append(p, t, s); if (team) e.style.borderInlineStart = `7px solid ${hex(TEAM[r.team])}`; return e; }));
  $("again").textContent = room.isHost ? "קרב נוסף" : "מחכים למארח"; $("again").disabled = !room.isHost || !room.host.final;
}

// ---------- buttons ----------
addEventListener("pointerdown", unlockSound);
const tap = (id, fn) => $(id).addEventListener("click", () => { unlockSound(); fn(); });
function buttons() {
  document.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => { const k = Object.keys(BEASTS); look = { ...look, kind: k[(k.indexOf(look.kind) + +b.dataset.kind + k.length) % k.length] }; drawKind(); })); document.querySelectorAll("[data-sex]").forEach((b) => (b.onclick = () => { look = { ...look, sex: b.dataset.sex }; drawKind(); }));
  tap("chosen", () => { profile.name = $("name").value.trim().slice(0, 12) || "שחקן"; save(); setMusic(profile.music); home(); if (hashCode()) enter(hashCode(), false); }); tap("fight", () => (hashCode() ? enter(hashCode(), false) : enter(null, true))); tap("train", () => enter(null, true, "valley")); tap("gear", () => { picked = null; shop(); }); tap("shopBack", home);
  tap("invite", async () => { const url = inviteLink(), text = `${profile.name || "חבר"} מחכה לך בזירה של ZAP`; try { if (navigator.share) return await navigator.share({ text, url }); await navigator.clipboard.writeText(url); $("invite").textContent = "הקישור הועתק"; setTimeout(() => ($("invite").textContent = "חבר רחוק? שליחת קישור"), 1800); } catch (e) { if (e.name !== "AbortError") prompt("הקישור להעתקה:", url); } });
  document.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => { mine.mode = b.dataset.mode; save(); room.configure({ mode: mine.mode, ...(mine.mode === "flag" ? { bots: Math.max(room.cfg.bots, Math.min(5, MATCH.seats - 1 - room.others.size)) } : {}) }); })); document.querySelectorAll("[data-skill]").forEach((b) => (b.onclick = () => room.configure({ skill: +b.dataset.skill }))); const bots = (d) => room.configure({ bots: Math.max(0, Math.min(MATCH.seats - 1, room.cfg.bots + d)) }); $("less").onclick = () => bots(-1); $("plus").onclick = () => bots(1);
  tap("start", () => room.start(Date.now())); tap("again", () => { battle?.dispose(); battle = null; room.lobby(); lobby(); }); document.querySelectorAll(".leave").forEach((b) => (b.onclick = () => leave()));
  const settings = () => { $("auto").setAttribute("aria-checked", mine.auto); $("music").setAttribute("aria-checked", profile.music); $("saver").setAttribute("aria-checked", mine.saver); stage.save(mine.saver); $("sense").textContent = mine.sense; if (controls) controls.sense = 0.5 + mine.sense * 0.1; save(); }; tap("menu", () => { $("pause").hidden = false; controls.active = false; controls.reset(); settings(); }); tap("resume", () => { $("pause").hidden = true; controls.active = true; });
  tap("auto", () => { mine.auto = !mine.auto; settings(); }); tap("saver", () => { mine.saver = !mine.saver; settings(); }); tap("music", () => { profile.music = !profile.music; setMusic(profile.music); settings(); }); const turn = (d) => { mine.sense = Math.max(1, Math.min(12, mine.sense + d)); settings(); }; $("slower").onclick = () => turn(-1); $("faster").onclick = () => turn(1); tap("quit", () => leave());
  const view = $("view"); view.addEventListener("pointerdown", (e) => { showroom.held = e.clientX; view.setPointerCapture(e.pointerId); }); view.addEventListener("pointermove", (e) => { if (showroom.held) { showroom.turn += (e.clientX - showroom.held) * 0.011; showroom.held = e.clientX; } }); for (const t of ["pointerup", "pointercancel"]) view.addEventListener(t, () => { showroom.held = 0; });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { unlockSound(); link?.wake(); awake(); } }); addEventListener("pagehide", () => room?.leave()); addEventListener("hashchange", () => { if (hashCode() && hashCode() !== code) location.reload(); });
}
const awake = () => navigator.wakeLock?.request("screen").catch(() => {});

let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const ms = t - last, s = screen(); if (ms < (s === "game" && !mine.saver ? 12 : 30)) return; last = t; const dt = Math.min(0.05, Math.max(0.001, ms / 1000)); // calmer outside a battle, so the phone cools down
  if (battle && (s === "game" || s === "end")) { battle.frame(dt, s === "end"); stage.render(ms); }
  else if (["first", "home", "shop"].includes(s)) { stage.renderer.shadowMap.enabled = stage.renderer.shadowMap.needsUpdate = true; showroom.frame(dt, stage.camera, s === "shop" && ["mask", "hat"].includes(slot) ? 1 : 0, Math.max(0.5, stage.fur)); stage.renderer.render(showroom.scene, stage.camera); }
}
try {
  stage = new Stage($("view")); showroom = new Showroom(); showroom.wear(look); setTalk(profile.talk); buttons(); setMusic(profile.music); awake();
  if (location.search === "?test") window.arena = { get room() { return room; }, get battle() { return battle; }, get link() { return link; }, stage, mine, showroom };
  stage.save(mine.saver); requestAnimationFrame(loop); if (!mine.look) first(); else if (hashCode()) enter(hashCode(), false); else home(); // a scanned code leads straight into the room
} catch (e) { console.error(e); $("loadText").textContent = "הטלפון הזה לא הצליח לפתוח את העולם. כדאי לסגור לשוניות אחרות ולנסות שוב."; }
