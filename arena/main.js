import * as clock from "./clock.js?v=15";
import { Coach, LESSON_COINS } from "./coach.js?v=15";
import { collect, pack, unpack, restore } from "./backup.js?v=15";
import { BEASTS, POWERS, GUNS, GUN_IDS, HATS, MASKS, CAPES, SHIELDS, PAINTS, BIKES, UPGRADES, UPGRADE_PRICES, MATCH, coinsFor } from "./rules.js?v=15";
import { MODES, WAVES, LADDER } from "./modes.js?v=15";
import { MAPS } from "./maps.js?v=15";
import { Stage } from "./stage.js?v=15";
import { Showroom } from "./showroom.js?v=15";
import { Room, cleanLook } from "./room.js?v=15";
import { Mesh, randomCode } from "./peers.js?v=15";
import { Battle, TEAM, TEAM_NAMES } from "./battle.js?v=15";
import { Controls } from "./controls.js?v=15";
import { Voice, canTalk } from "./voice.js?v=15";
import { Hall, TOUR, nickname } from "./quick.js?v=15";
import { TaleView, starRow } from "./taleview.js?v=15";
import { CHAPTERS, TALES, taleOf, bitsFor, keepTale, nextTale, starCount } from "./story.js?v=15";
import { ClanView, PrizeView } from "./views.js?v=15";
import { TROPHIES, count, dayOf } from "./prizes.js?v=15";
import { publicUrl } from "../site.js?v=15";
import { opened, settle } from "../brand.js?v=15";
import { rankOf, levelOf, xpForLevel } from "../game.js?v=15";
import { unlockSound, play, music, muffle, setMusic, setLevels, setTalk, say } from "../sound.js?v=15";

const $ = (id) => document.getElementById(id), LTR = "\u200e";
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } };
const hex = (c) => "#" + c.toString(16).padStart(6, "0"), face = (l) => `art/${l.kind}-${l.sex}.webp`;

// ---------- what this phone remembers ----------
const profile = { name: "", music: true, talk: true, musicLevel: 10, soundLevel: 10, xp: 0, ...load("zap-profile") };   // shared with the camera game
const mine = { coins: 100, owned: {}, up: {}, look: null, kills: 0, downs: 0, games: 0, wins: 0, auto: false, saver: false, mode: "team", sense: 5, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, gauge: false, map: "port", bots: 5, skill: 1, uid: randomCode(10), hearFriends: true, ...load("zap-arena") }; mine.stats ||= { kills: mine.kills, wins: mine.wins };
const SLOTS = { kind: { name: "יצור", list: BEASTS }, gun: { name: "נשק", list: GUNS }, mask: { name: "מסכה", list: MASKS }, hat: { name: "כובע", list: HATS }, cape: { name: "גלימה", list: CAPES }, shield: { name: "מגן", list: SHIELDS }, paint: { name: "צבע ירי", list: PAINTS }, bike: { name: "אופנוע", list: BIKES }, up: { name: "שדרוג", list: UPGRADES } };
const has = (slot, id) => (!SLOTS[slot].list[id].price && !SLOTS[slot].list[id].prize) || !!mine.owned[slot + ":" + id];
let look = cleanLook(mine.look || { kind: "gachal", mask: "none" }); for (const s of ["gun", "mask", "hat", "cape", "shield", "paint", "bike"]) if (!has(s, look[s])) look[s] = Object.keys(SLOTS[s].list)[0];
const save = () => { mine.look = look; keep("zap-arena", mine); keep("zap-profile", { ...load("zap-profile"), ...profile }); };
const up = (k) => Math.max(0, Math.min(UPGRADE_PRICES.length, mine.up[k] | 0));

const myId = (sessionStorage.zapArenaId ||= randomCode(10));
let voice, hall, search, clans, prizes, tales;
let stage, showroom, room, link, battle, controls, code, rewarded = 0, run = null;
const screen = () => document.body.dataset.screen, show = (s) => { document.body.dataset.screen = s; };

// ---------- home and the creature ----------
/** Where the creature and the buttons stand on the home screen. */
let spot = null;
function place() {
  const wide = innerWidth > innerHeight, box = document.querySelector("#home .deck"), top = $("mark").getBoundingClientRect().bottom, deck = wide ? innerHeight : box.offsetTop;
  spot = wide ? { x: box.offsetLeft / 2, head: innerHeight * 0.2, feet: innerHeight * 1.25 } : { x: innerWidth * 0.42, head: top + (deck - top) * 0.2, feet: deck + (deck - top) * 0.62 };
}
addEventListener("resize", () => { if (screen() === "home") place(); });
function home() {
  show("home"); music("calm"); const level = levelOf(profile.xp); $("myKind").textContent = BEASTS[look.kind].name; $("rank").textContent = rankOf(level); $("toNext").textContent = `עוד ${xpForLevel(level + 1) - profile.xp} לעלייה`; $("xp").style.width = ((profile.xp - xpForLevel(level)) / (xpForLevel(level + 1) - xpForLevel(level))) * 100 + "%"; place(); $("coins").textContent = mine.coins; showroom.ride(null); showroom.wear(look); $("prizesOpen").classList.toggle("dot", prizes.waiting); { const n = nextTale(mine.story); $("taleNext").textContent = n ? `פרק ${n.chapter.id}` : `${starCount(mine.story)} כוכבים`; } const guest = !!hashCode(), mode = MODES[mine.mode] || MODES.team, map = MAPS[mode.map || mine.map] || MAPS.port; $("fight").firstChild.textContent = guest ? "להצטרף" : "קרב"; $("fightText").replaceChildren(...(guest ? ["לקרב של חבר"] : [mode.name, map.name]).map((t) => el("i", "", t))); $("change").hidden = guest;
}
const clanCode = () => /^#clan-([a-z0-9]{16})$/.exec(location.hash)?.[1];
const hashCode = () => /^#([a-z0-9]{8})$/.exec(location.hash)?.[1];
function first() { show("first"); drawKind(); $("name").value = profile.name; }
function drawKind() { document.querySelector(".kindName").textContent = BEASTS[look.kind].name; document.querySelector(".kindText").textContent = BEASTS[look.kind].text; $("kindPower").textContent = powerText(look.kind); document.querySelectorAll("[data-sex]").forEach((b) => b.classList.toggle("on", b.dataset.sex === look.sex)); showroom.wear(look); }

const powerText = (k) => `${POWERS[k].name}: ${POWERS[k].text}`;
let slot = "kind", picked = null;
function shop() {
  show("shop"); $("coins2").textContent = mine.coins; const list = SLOTS[slot].list; picked ??= slot === "up" ? "hp" : look[slot];
  $("slots").replaceChildren(...Object.entries(SLOTS).map(([k, s]) => { const b = el("button", k === slot ? "on" : "", s.name); b.onclick = () => { slot = k; picked = null; shop(); }; return b; }));
  const at = $("items").scrollLeft; $("items").replaceChildren(...Object.entries(list).map(([id, it]) => {
    const b = el("button", id === picked ? "on" : ""); b.append(el("span", "", it.name)); b.append(slot === "up" ? el("small", "", `רמה ${up(id)} מתוך ${UPGRADE_PRICES.length}`) : slot === "kind" || has(slot, id) ? el("small", "", look[slot] === id ? "עליך" : "שלך") : it.prize ? el("small", "", "פרס") : el("small", "coin", String(it.price)));
    b.onclick = () => { picked = id; if (slot !== "up" && (slot === "kind" || has(slot, id))) { look = { ...look, [slot]: id }; save(); play("scan"); } shop(); }; return b;
  })); $("items").scrollLeft = at;
  const it = list[picked], buy = $("buy"), price = slot === "up" ? UPGRADE_PRICES[up(picked)] : it.price; showroom.ride(slot === "bike" ? picked : null); showroom.wear(slot === "up" ? look : { ...look, [slot]: picked }); $("itemText").textContent = slot === "kind" ? powerText(picked) : it.text || ""; buy.disabled = false;
  if (slot === "kind") { buy.textContent = look.sex === "m" ? "מעבר לאישה" : "מעבר לגבר"; buy.onclick = () => { look = { ...look, sex: look.sex === "m" ? "f" : "m" }; save(); shop(); }; return; }
  if (slot !== "up" && has(slot, picked)) { buy.textContent = "עליך"; buy.disabled = true; return; }
  if (/^tale/.test(it.prize)) { const c = CHAPTERS[+it.prize.slice(4) - 1]; $("itemText").textContent = `פרס על סיום פרק ${c.id} בסיפור: ${c.name}`; buy.textContent = "אי אפשר לקנות, רק לזכות"; buy.disabled = true; return; }
  if (it.prize) { $("itemText").textContent = `פרס על הגביע "${TROPHIES[it.prize].name}": ${TROPHIES[it.prize].text}`; buy.textContent = "אי אפשר לקנות, רק לזכות"; buy.disabled = true; return; }
  if (price === undefined) { buy.textContent = "הגעת למקסימום"; buy.disabled = true; return; }
  const short = price - mine.coins; buy.textContent = short > 0 ? `חסרים ${short} מטבעות` : slot === "up" ? `שדרוג ב־${price}` : `להשיג ב־${price}`; buy.disabled = short > 0;
  buy.onclick = () => { if (mine.coins < price) return; mine.coins -= price; if (slot === "up") mine.up[picked] = up(picked) + 1; else { mine.owned[slot + ":" + picked] = 1; look = { ...look, [slot]: picked }; } save(); play("level"); shop(); };
}

// ---------- the room ----------
const inviteLink = () => publicUrl().split("#")[0] + "#" + code;
/** quick: a public room. base: the clan's own place. */
function enter(theCode, host, map, { quick = false, base = false, tale = null, go = false, lesson = false } = {}) {
  save(); leave(true); showroom.ride(null); code = theCode || randomCode(8); rewarded = 0; const now = clock.now(), solo = !!tale || (map === "valley" && !theCode);
  room = new Room({ id: myId, name: quick ? nickname() : profile.name || "שחקן", look, level: levelOf(profile.xp), hpLevel: up("hp") }, (m) => link?.send(m), event, now, host && { cfg: tale ? { map: "port", mode: "story", bots: 0, skill: tale.chapter.skill } : quick ? { ...tour(), quick: true, bots: 5 } : { mode: mine.mode, bots: Math.max(0, Math.min(MATCH.seats - 1, mine.bots ?? 5)), skill: mine.skill ?? 1 } });
  if (!solo) { link = new Mesh(code, myId, (m) => { if (m.k === "p") battle?.receive(m, clock.now()); else if (m.k === "vox") voice?.receive(m); else room?.receive(m, clock.now()); }, { relayOnly: quick }); link.open(); if (!quick && canTalk()) { voice = new Voice(myId, (m) => link?.send(m), voices); voice.mute(!mine.hearFriends); } }
  room.story = tale; if (host) { if (map) room.host.cfg.map = map; if (!quick && !tale) room.host.cfg.mode = MODES[mine.mode] ? mine.mode : "team"; room.balance(); history.replaceState(null, "", solo || quick || base ? location.pathname : "#" + code); } else if (quick) history.replaceState(null, "", location.pathname); run = { solo, quick, base, tale, lesson, kills: 0, coins: 0, waitFrom: now }; clearInterval(enter.timer); enter.timer = setInterval(tick, 50);
  voices(); if (base) { room.clan = mine.clan.name; show("load"); $("loadText").textContent = "נכנסים לבסיס של " + mine.clan.name; } else if (solo || go) room.start(now); else lobby();
}
function leave(quiet) {
  clearInterval(enter.timer); if (room && battle && screen() === "game") bank(false); room?.leave(); battle?.dispose(); battle = null; coach?.end(false); coach = null; $("pause").hidden = true; muffle(false); clock.reset(); controls && (controls.active = false); const l = link; link = null; setTimeout(() => l?.close(), 250); voice?.close(); voice = null; hall?.close(); hall = null; clearInterval(search); room = null; if (!quiet) { history.replaceState(null, "", location.pathname); if (run?.tale) { run = null; tales.open(); } else home(); }
}
// ---------- the clan's base, quick battles and talking ----------
function enterBase() { clans.quiet(); MAPS.base.clan = clans.clan; enter("clan." + clans.clan.code, false, null, { base: true }); }
const tour = () => { const [map, mode] = TOUR[(mine.tour = ((mine.tour | 0) + 1) % TOUR.length)]; return { map, mode }; };
/** Looks for a public room with a free seat, or opens one. */
function quick(not = new Set()) {
  save(); leave(true); show("search"); music("calm"); hall = new Hall(myId); hall.open(); const from = Date.now(); let asked = false; clearInterval(search);
  search = setInterval(() => {
    const now = Date.now(); if (screen() !== "search") return; if (hall.online && !asked) { asked = now; hall.ask(); } const best = hall.best(not); if (best && asked && now - asked > 1500) { clearInterval(search); const h = hall; hall = null; h.close(); run = null; enter(best.code, false, null, { quick: true }); run.not = not; return; }
    if (asked && now - asked > 3600) { clearInterval(search); const h = hall; hall = null; enter(null, true, null, { quick: true }); hall = h; run.not = not; run.startAt = now + 9000; } else if (now - from > 14000) { clearInterval(search); $("searchText").textContent = "אין חיבור כרגע. כדאי לבדוק את האינטרנט ולנסות שוב."; }
  }, 200); $("searchText").textContent = "מחפשים שחקנים";
}
/** Runs a public room: tells the hall, starts rounds by itself, and joins a fuller room while nobody came. */
function runQuick(now) {
  if (!room.isHost) { if (hall) { hall.close(); hall = null; } if (!room.host && now - run.waitFrom > 9000) { const not = new Set(run.not).add(code); quick(not); return; } const people = room.roster().filter((p) => !p.bot); if (people.findIndex((p) => p.id === myId) >= MATCH.seats) quick(new Set(run.not).add(code)); return; }
  if (!hall) { hall = new Hall(myId); hall.open(); } hall.announce(code, 1 + room.others.size, now);
  if (!room.others.size && room.phase !== "play") { const b = hall.best(new Set(run.not).add(code), now); if (b && (b.people > 1 || b.code < code)) { enter(b.code, false, null, { quick: true }); return; } }
  if (room.phase === "lobby") { run.startAt ||= now + 5000; if (now >= run.startAt) { run.startAt = 0; room.start(now); } } else if (room.phase === "end" && room.host.final) { run.nextAt ||= now + 11000; if (now >= run.nextAt) { run.nextAt = 0; battle?.dispose(); battle = null; room.lobby(); room.configure(tour()); run.startAt = now + 4000; lobby(); } }
}
function voices() { const can = !!voice && !run?.quick; for (const id of ["mic", "mic2"]) { $(id).hidden = !can; $(id).classList.toggle("on", !!voice?.on); } if (can) $("mic2").lastChild.textContent = voice.on ? "המיקרופון פתוח, לחיצה סוגרת" : "לדבר עם החברים"; if (screen() === "lobby") lobby(); }
async function talk() {
  if (!voice) return; if (voice.on) return voice.shut(); try { await voice.open([...room.others.keys()]); if (battle) battle.say("המיקרופון פתוח", 1400); } catch (e) { const t = e.name === "NotAllowedError" ? "צריך לאשר מיקרופון לאתר בהגדרות של ספארי" : "המיקרופון לא נפתח"; if (screen() === "game") battle?.say(t, 2600); else $("mic2").lastChild.textContent = t; }
}
let ticks = 0;
/** Nobody else is in this match, so it can wait for me. */
const alone = () => !!room && !run.quick && !run.base && !room.others.size;
function pause(on) {
  if (on && (screen() !== "game" || !battle)) return; const wait = on && alone(); clock.hold(wait); muffle(on ? wait : room?.fight.hp <= 0); $("pause").hidden = !on; $("quit").textContent = "יציאה מהקרב"; delete $("quit").dataset.sure;
  if (on) { $("prefsInGame").append($("prefs")); $("pauseText").textContent = wait ? "הקרב עצר ומחכה לך." : "הקרב ממשיך, כי יש בו שחקנים נוספים."; document.exitPointerLock?.(); settings(); } controls.reset(); controls.active = !on;
}
function tick() { if (!room) return; if (clock.held()) { if (!room.others.size) return; clock.hold(false); $("pauseText").textContent = "חבר הצטרף, ולכן הקרב ממשיך."; } const now = clock.now(); room.tick(now); coach?.step(); if (run.quick) { runQuick(now); if (!room) return; } if (run.base && !room.host && now - run.waitFrom > 3500) { room.lead({ cfg: { map: "base", mode: "ffa", bots: 0 } }); room.start(now - 3000); } if (ticks++ % 20 === 0) { const ids = [...room.others.keys()]; link?.meet(ids); voice?.meet(ids); if (screen() === "lobby") lobby(); } if (document.hidden && battle && !room.open) battle.ship(now); }
function event(type, d) {
  if (type === "round") { if (run.base) MAPS.base.clan = mine.clan; battle?.dispose(); rewarded = 0; run.kills = run.coins = 0; $("pause").hidden = true; pace.reset(); $("score").className = ""; delete $("score").dataset.n; const hud = Object.fromEntries(["over", "red", "clock", "score", "feed", "big", "hpnum", "hpbar", "absorb", "ammo", "gun", "fire", "shield", "zoom", "nade", "nades", "radio", "bike", "power", "guns", "back", "backnum", "backby"].map((k) => [k, $(k)])), css = getComputedStyle(document.documentElement); hud.safeT = parseFloat(css.getPropertyValue("--top")) || 0; hud.safeR = parseFloat(css.getPropertyValue("--r")) || 0;
    controls ||= new Controls($("touch")); controls.active = true; controls.reset(); controls.sense = 0.5 + mine.sense * 0.1; show("game"); battle = new Battle({ stage, room, controls, hud, settings: mine, speedLevel: up("speed"), reloadLevel: up("reload"), send: (m, now) => (link ? link.sendFast(m, now) : true), onCoins: (n) => { run.coins += n; } }); if (run.lesson) coach = new Coach(battle, $("coach"), $, taught); return; }
  if (type === "end") { pause(false); if (controls) controls.active = false; document.exitPointerLock?.(); ending(); return; }
  if (type === "final") { if (screen() === "end" && !room.story) ending(); return; }
  if (type === "players" || type === "left") { battle?.sync(); if (screen() === "lobby") lobby(); else if (room?.phase === "lobby" && screen() === "end") { battle?.dispose(); battle = null; lobby(); } else if (screen() === "end") ending(); if (type === "players" && d?.id && screen() === "lobby") play("up"); if (type === "left" && battle && screen() === "game") battle.say(d.name + " יצא", 1500); return; }
  battle?.event(type, d);
}
function lobby() {
  show("lobby"); if (!room) return; const h = room.host, host = room.isHost && !run.quick; music("calm"); $("scan").hidden = !h || run.quick || (!host && room.phase === "play"); if (h && $("qr").dataset.code !== code) { const q = qrcode(0, "M"); q.addData(inviteLink()); q.make(); $("qr").dataset.code = code; $("qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); } $("setup").hidden = !host || room.open; $("start").hidden = !host; $("quick").hidden = !host || room.others.size > 0; $("lobbyTitle").textContent = run.quick ? "קרב מהיר" : host ? "קרב חדש" : h ? "קרב" : "מתחברים לקרב";
  $("lobbyText").textContent = run.quick ? `${h ? `${MODES[h.cfg.mode].name}: ${MODES[h.cfg.mode].text} ` : ""}מתחילים עוד רגע. בקרב מהיר רואים כינוי ולא את השם שלך, ואין צ׳אט קולי.` : !h ? (clock.now() - run.waitFrom > 12000 ? "עוד אין תשובה. כדאי לבדוק שהחבר שפתח את הקרב עדיין בפנים." : "") : host ? (room.open ? "מתאמנים יחד, בלי שעון, מול מחנות של שחקני מחשב." : room.others.size ? "" : "אפשר להתחיל גם לבד. מי שנכנס באמצע מצטרף לקרב.") : `מחכים ש${room.others.get(h.id)?.name || "החבר"} יתחיל. ${room.open ? "עולם פתוח" : MODES[h.cfg.mode].name + ": " + MODES[h.cfg.mode].text}`;
  $("maps").hidden = !h; if (!h) { $("players").replaceChildren(); return; }
  const at = $("maps").scrollLeft; $("maps").replaceChildren(...Object.entries(MAPS).filter(([id, m]) => !m.hidden && (MODES[h.cfg.mode].map && !room.open ? id === room.map : host || id === h.cfg.map)).map(([id, m]) => { const b = el("button", id === room.map ? "on" : ""); b.style.backgroundImage = `url(art/map-${id}.webp)`; b.append(el("span", "", m.name)); b.disabled = !host; b.onclick = () => { mine.map = id; save(); room.configure({ map: id }); }; return b; })); $("maps").scrollLeft = at;
  document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === h.cfg.mode)); $("modeText").textContent = MODES[h.cfg.mode].text; $("botLine").hidden = room.together; document.querySelectorAll("[data-skill]").forEach((b) => b.classList.toggle("on", +b.dataset.skill === h.cfg.skill)); $("bots").textContent = h.cfg.bots;
  $("players").replaceChildren(...room.roster().filter((p) => !p.bot).map((p) => { const r = el("div", "row" + (p.id === myId ? " me" : "")), i = el("img"), t = el("div"); i.src = face(p.look); i.alt = ""; t.append(el("b", "", p.name + (p.id === myId ? " (אתה)" : "")), el("small", "", rankOf(p.level) + (voice?.hears(p.id) || (p.id === myId && voice?.on) ? " · מיקרופון פתוח" : ""))); r.append(i, t); if (room.teams && !room.together) { const b = el("button", "", TEAM_NAMES[p.team]); b.style.background = hex(TEAM[p.team]); b.disabled = run.quick || (!host && p.id !== myId); b.onclick = () => room.setTeam(p.id, 1 - p.team); r.append(b); } return r; }));
}

// ---------- the end ----------
/** Adds up what this round gave, once. */
function bank(finished, won) {
  if (rewarded === room.myRound) return null; rewarded = room.myRound; const row = room.score().find((r) => r.id === myId) || { kills: 0, downs: 0 }, open = room.open;
  const coins = (open || !finished ? 0 : room.story ? row.kills * 6 : coinsFor(row.kills, won)) + run.coins + (!open && !finished ? row.kills * 10 : 0), xp = open ? Math.min(150, row.kills * 5) : row.kills * 25 + (finished ? 40 : 0) + (won ? 60 : 0), before = levelOf(profile.xp);
  mine.coins += coins; profile.xp += xp; if (!open) { mine.kills += row.kills; mine.downs += row.downs; if (finished) mine.games++; if (won) mine.wins++; count(mine, dayOf(), { kills: row.kills, games: finished ? 1 : 0, wins: won ? 1 : 0, ...extras(row, won) }); } if (open) count(mine, dayOf(), extras(row, false)); save(); return { coins, xp, rank: levelOf(profile.xp) > before ? rankOf(levelOf(profile.xp)) : null };
}
/** What the newer modes add to missions and trophies. */
function extras(row, won) {
  const mode = room.open ? "" : room.cfg.mode, n = row.points || 0, out = { ride: Math.floor(battle?.me.driven || 0), nades: battle?.thrown || 0, powers: battle?.used || 0 }; if (mode === "flag") out.flags = n; if (mode === "hill") out.hill = n; if (mode === "waves") { out.waves = Math.max(0, room.host.wave - 1); out.cleared = won ? 1 : 0; } if (mode === "race" && room.host.done?.includes(myId)) { out.races = 1; out.raceWins = won ? 1 : 0; } return out;
}
let shown = null, kept = null;
/** The end of a story mission: stars, what they gave, and on to the next. */
function taleEnding() {
  const m = room.story, won = room.host.story === "won", goal = battle.goal, falls = goal.falls, secs = goal.secs, last = won && m.id === TALES.at(-1).id, next = TALES[TALES.findIndex((t) => t.id === m.id) + 1];
  if (rewarded !== room.myRound) { const bits = won ? bitsFor(m, falls, secs) : 0; kept = { bits, ...(won ? keepTale(mine, m, bits) : { stars: 0, coins: 0, item: null }) }; mine.coins += kept.coins; const g = bank(true, won); g.coins += kept.coins; shown = g; count(mine, dayOf(), { story: won ? 1 : 0, stars: kept.stars }); save(); music(null); play(won ? "win" : "lose"); }
  $("result").textContent = won ? (last ? "האור חזר לזירה!" : m.name + " הושלמה") : "עוד ניסיון?"; if (won && !last) $("result").textContent = "המשימה הושלמה!"; $("resultText").textContent = won ? `${m.name}, ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")} דקות, ${falls ? (falls === 1 ? "נפילה אחת" : falls + " נפילות") : "בלי נפילות"}` : "נגמרו החיים. כל ניסיון מביא עוד מטבעות וניסיון.";
  $("gain").replaceChildren(el("span", "coin", LTR + "+" + shown.coins), el("span", "", `${LTR}+${shown.xp} ניסיון`), ...(shown.rank ? [el("span", "", "דרגה חדשה: " + shown.rank)] : [])); $("table").replaceChildren(); const box = $("starList"), list = won ? [starRow(kept.bits, "huge")] : []; if (won && kept.bits !== 7) list.push(el("p", "", [kept.bits & 2 ? "" : "כוכב נוסף: בלי ליפול", kept.bits & 4 ? "" : `כוכב נוסף: בפחות מ־${Math.floor(m.par / 60)}:${String(m.par % 60).padStart(2, "0")}`].filter(Boolean).join(". ")));
  if (kept.item) { const p = el("div", "prize", "פרס חדש אצלך"), [s, id] = kept.item.split(":"); p.append(el("b", "", SLOTS[s].list[id].name)); const wear = el("button", "link", "לשים עליי עכשיו"); wear.onclick = () => { look = { ...look, [s]: id }; save(); wear.textContent = "עליך"; wear.disabled = true; play("swap"); }; p.append(wear); list.push(p); } box.replaceChildren(...list); $("again").disabled = false; $("again").textContent = !won ? "לנסות שוב" : last ? "למפת הסיפור" : "למשימה הבאה";
}
function ending() {
  show("end"); $("pace").textContent = mine.gauge ? pace.text() : ""; if (room.story) return taleEnding(); $("starList").replaceChildren(); const rows = room.host.final || room.score(), mode = room.cfg.mode, all = room.together, team = room.teams && !all, me = room.teamOf(myId), { sum, won, tie } = room.result(rows);
  $("result").textContent = room.host.final ? (all ? (won ? "ניצחתם!" : "הגלים ניצחו") : won ? "ניצחת!" : tie ? "תיקו" : team ? `ניצחו ה${TEAM_NAMES[1 - me]}` : !rows[0]?.kills && !rows[0]?.points ? "אף אחד לא ניצח" : `המקום הראשון: ${rows[0].name}`) : "סופרים נקודות"; $("resultText").textContent = all ? `${won ? "עברתם את כל ששת הגלים" : `הגעתם לגל ${Math.min(WAVES.last, room.host.wave)} מתוך ${WAVES.last}`}` : team ? `${{ flag: "דגלים: ", hill: "נקודות: " }[mode] || ""}${TEAM_NAMES[0]} ${sum[0]}, ${TEAM_NAMES[1]} ${sum[1]}` : "";
  if (room.host.final) { const g = bank(true, won); if (g) { shown = g; music(null); play(won ? "win" : tie ? "up" : "lose"); say(won ? "ניצחת" : "הקרב נגמר"); } if (shown) $("gain").replaceChildren(el("span", "coin", LTR + "+" + shown.coins), el("span", "", `${LTR}+${shown.xp} ניסיון`), ...(shown.rank ? [el("span", "", "דרגה חדשה: " + shown.rank)] : [])); } else $("gain").replaceChildren();
  $("table").replaceChildren(...rows.map((r, i) => { const e = el("div", "row" + (r.id === myId ? " me" : "")), p = el("img"), t = el("div"), s = el("strong", "", String(mode === "race" ? r.points : r.kills)); p.src = face(r.look); p.alt = ""; t.append(el("b", "", `${i + 1}. ${r.name}`), el("small", "", `${!r.points ? "" : mode === "flag" ? (r.points === 1 ? "דגל אחד, " : r.points + " דגלים, ") : mode === "hill" ? r.points + " שניות בעיגול, " : ""}${r.downs} נפילות, דיוק ${r.accuracy}%`)); s.append(el("small", "", "")); s.lastChild.textContent = mode === "race" ? "שערים" : "חיסולים"; e.append(p, t, s); if (team) e.style.borderInlineStart = `7px solid ${hex(TEAM[r.team])}`; return e; }));
  $("again").textContent = run.quick ? "הקרב הבא מתחיל עוד רגע" : room.isHost ? "קרב נוסף" : "מחכים למארח"; $("again").disabled = run.quick || !room.isHost || !room.host.final;
}

// ---------- buttons ----------
addEventListener("pointerdown", unlockSound);
const tap = (id, fn) => $(id).addEventListener("click", () => { unlockSound(); fn(); });
function buttons() {
  $("mode").replaceChildren(...Object.entries(MODES).filter(([, m]) => !m.hidden).map(([k, m]) => { const b = el("button", "", m.name); b.dataset.mode = k; return b; }));
  document.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => { const k = Object.keys(BEASTS); look = { ...look, kind: k[(k.indexOf(look.kind) + +b.dataset.kind + k.length) % k.length] }; drawKind(); })); document.querySelectorAll("[data-sex]").forEach((b) => (b.onclick = () => { look = { ...look, sex: b.dataset.sex }; drawKind(); }));
  tap("chosen", () => { profile.name = $("name").value.trim().slice(0, 12) || "שחקן"; save(); setMusic(profile.music); if (clanCode()) clans.invite(clanCode()); else if (hashCode()) enter(hashCode(), false); else if (mine.taught || mine.games) home(); else lesson(); }); tap("fight", () => (hashCode() ? enter(hashCode(), false) : enter(null, true, mine.map, { go: true }))); tap("change", () => enter(null, true, mine.map)); tap("train", () => enter(null, true, "valley")); tap("gear", () => { picked = null; shop(); }); tap("shopBack", home); tap("quick", () => quick()); tap("searchBack", () => leave()); tap("taleOpen", () => tales.open()); tap("taleBack", () => tales.back()); tap("clanOpen", () => clans.open()); tap("clanBack", () => { history.replaceState(null, "", location.pathname); clans.close(); }); tap("prizesOpen", () => prizes.open()); tap("prizesBack", home); tap("mic", talk); tap("mic2", talk);
  tap("invite", async () => { const url = inviteLink(), text = `${profile.name || "חבר"} מחכה לך בזירה של ZAP`; try { if (navigator.share) return await navigator.share({ text, url }); await navigator.clipboard.writeText(url); $("invite").textContent = "הקישור הועתק"; setTimeout(() => ($("invite").textContent = "חבר רחוק? שליחת קישור"), 1800); } catch (e) { if (e.name !== "AbortError") prompt("הקישור להעתקה:", url); } });
  document.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => { mine.mode = b.dataset.mode; save(); room.configure({ mode: mine.mode, ...(room.cfg.bots ? { bots: Math.max(room.cfg.bots, Math.min(MODES[mine.mode].bots, MATCH.seats - 1 - room.others.size)) } : {}) }); })); document.querySelectorAll("[data-skill]").forEach((b) => (b.onclick = () => { mine.skill = +b.dataset.skill; save(); room.configure({ skill: mine.skill }); })); const bots = (d) => { mine.bots = Math.max(0, Math.min(MATCH.seats - 1, room.cfg.bots + d)); save(); room.configure({ bots: mine.bots }); }; $("less").onclick = () => bots(-1); $("plus").onclick = () => bots(1);
  tap("start", () => room.start(clock.now())); tap("again", () => { if (room.story) { const m = room.story, won = room.host.story === "won", next = TALES[TALES.findIndex((t) => t.id === m.id) + 1]; leave(true); battle = null; return won ? tales.open(next?.id) : enter(null, true, null, { tale: m }); } battle?.dispose(); battle = null; room.lobby(); if (alone()) room.start(clock.now()); else lobby(); }); document.querySelectorAll(".leave").forEach((b) => (b.onclick = () => leave()));
  tap("menu", () => pause(true)); tap("resume", () => pause(false)); tap("skip", () => coach?.end(false));
  tap("quit", () => { const b = $("quit"); if (b.dataset.sure || run.lesson || room.open) return leave(); b.dataset.sure = 1; b.textContent = "בטוח? לחיצה נוספת יוצאת"; });
  const flip = (id, fn) => tap(id, () => { fn(); settings(); play("scan"); }); flip("auto", () => (mine.auto = !mine.auto)); flip("saver", () => (mine.saver = !mine.saver)); flip("hear", () => (mine.hearFriends = !mine.hearFriends)); flip("calm", () => (mine.calm = !mine.calm)); flip("gauge", () => (mine.gauge = !mine.gauge)); flip("talk", () => (profile.talk = !profile.talk));
  const turn = (d) => { mine.sense = Math.max(1, Math.min(12, mine.sense + d)); settings(); }; $("slower").onclick = () => turn(-1); $("faster").onclick = () => turn(1);
  document.querySelectorAll("[data-vol]").forEach((box) => { const key = box.dataset.vol === "music" ? "musicLevel" : "soundLevel", go = (d) => { profile[key] = Math.max(0, Math.min(10, (key === "musicLevel" && !profile.music ? 0 : profile[key]) + d)); if (key === "musicLevel") profile.music = profile[key] > 0; settings(); play("hit"); }; box.firstElementChild.onclick = () => go(-1); box.lastElementChild.onclick = () => go(1); });
  tap("setOpen", () => { $("prefsAtHome").append($("prefs")); show("settings"); settings(); }); tap("setBack", home); tap("lesson", lesson); tap("backupOpen", () => { show("backup"); $("backupText").textContent = ""; $("backupCode").value = ""; found = null; $("backupLoad").textContent = "בדיקת הקוד"; }); tap("backupBack", () => $("setOpen").click()); tap("backupSave", keepCode); tap("backupLoad", openCode); $("backupCode").oninput = () => { found = null; $("backupLoad").textContent = "בדיקת הקוד"; };
  const view = $("view"); view.addEventListener("pointerdown", (e) => { showroom.held = e.clientX; view.setPointerCapture(e.pointerId); }); view.addEventListener("pointermove", (e) => { if (showroom.held) { showroom.turn += (e.clientX - showroom.held) * 0.011; showroom.held = e.clientX; } }); for (const t of ["pointerup", "pointercancel"]) view.addEventListener(t, () => { showroom.held = 0; });
  document.addEventListener("visibilitychange", () => { if (document.hidden && alone() && screen() === "game" && $("pause").hidden) pause(true); if (!document.hidden) { unlockSound(); link?.wake(); awake(); } }); addEventListener("pagehide", () => room?.leave()); addEventListener("hashchange", () => { if ((hashCode() && hashCode() !== code) || clanCode()) location.reload(); });
}
/** Shows every setting as it is now, and puts it to work. */
function settings(keepIt = true) {
  for (const [id, on] of [["auto", mine.auto], ["saver", mine.saver], ["hear", mine.hearFriends], ["calm", mine.calm], ["gauge", mine.gauge], ["talk", profile.talk]]) $(id).setAttribute("aria-checked", !!on);
  for (const [k, v] of [["music", profile.music ? profile.musicLevel : 0], ["sfx", profile.soundLevel]]) { const box = document.querySelector(`[data-vol=${k}]`); box.children[1].textContent = v || "כבוי"; box.firstElementChild.disabled = v <= 0; box.lastElementChild.disabled = v >= 10; }
  $("hearLine").hidden = !voice; $("sense").textContent = mine.sense; $("meter").hidden = !mine.gauge; document.body.classList.toggle("calm", !!mine.calm);
  voice?.mute(!mine.hearFriends); stage.save(mine.saver); if (controls) controls.sense = 0.5 + mine.sense * 0.1; setTalk(profile.talk); setLevels(profile.musicLevel / 10, profile.soundLevel / 10); setMusic(profile.music); if (keepIt) save();
}
// ---------- the first lesson ----------
let coach = null;
function lesson() { enter(null, true, "valley", { lesson: true }); }
/** The lesson is over, by finishing it or by skipping. */
function taught(finished) {
  coach = null; const firstTime = !mine.taught; mine.taught = 1; save(); if (!finished) { if (screen() === "game" && run?.lesson) leave(); return; } const gift = firstTime ? LESSON_COINS : 0; mine.coins += gift; save(); battle?.tell("מוכנים לקרב!", "level", "מוכנים לקרב"); setTimeout(() => { if (run?.lesson && screen() === "game") leave(); }, 2600);
}
// ---------- the backup code ----------
let found = null;
async function keepCode() {
  save(); const note = $("backupText"); try { const text = await pack(collect(localStorage)); try { if (navigator.share) { await navigator.share({ text }); note.textContent = "הקוד מוכן. כדאי לוודא שהוא נשמר בפתקים."; return; } await navigator.clipboard.writeText(text); note.textContent = "הקוד הועתק. עכשיו מדביקים אותו בפתקים."; } catch (e) { if (e.name === "AbortError") return; $("backupCode").value = text; $("backupCode").select(); note.textContent = "הקוד מופיע בתיבה. מסמנים ומעתיקים."; } } catch { note.textContent = "לא הצלחנו להכין קוד. כדאי לנסות שוב."; }
}
/** First shows what is inside; only a second press replaces what is here. */
async function openCode() {
  const note = $("backupText"); if (found) { restore(localStorage, found); location.reload(); return; }
  try { const d = await unpack($("backupCode").value), p = d["zap-profile"], a = d["zap-arena"]; found = d; note.textContent = `בקוד: ${p.name || "שחקן"}, ${rankOf(levelOf(p.xp || 0))}, ${a.coins ?? 0} מטבעות. כאן עכשיו: ${rankOf(levelOf(profile.xp))}, ${mine.coins} מטבעות. ההחלפה מוחקת את מה שיש כאן.`; $("backupLoad").textContent = "להחליף למה שבקוד"; } catch (e) { note.textContent = e.message === "old" ? "צריך לעדכן את האייפון כדי לפתוח את הקוד הזה." : "הקוד לא שלם. כדאי להעתיק אותו שוב מההתחלה ועד הסוף."; }
}
// ---------- how smooth it runs ----------
const pace = { reset() { this.n = this.all = this.secs = 0; this.low = 999; this.from = 0; }, add(t) { this.from ||= t; this.n++; const d = t - this.from; if (d < 1000) return; const v = Math.round((this.n * 1000) / d); this.from = t; this.n = 0; if (d > 1500) return; this.all += v; this.secs++; if (this.secs > 3) this.low = Math.min(this.low, v); if (mine.gauge) $("meter").textContent = `${v} תמונות, איכות ${5 - stage.level} מתוך 5`; }, text() { return this.secs > 5 ? `חלקוּת: בממוצע ${Math.round(this.all / this.secs)} תמונות בשנייה, הכי נמוך ${this.low}, איכות ${5 - stage.level} מתוך 5` : ""; } };
const awake = () => navigator.wakeLock?.request("screen").catch(() => {});

let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const ms = t - last, s = screen(); if (ms < (s === "game" && !mine.saver ? 12 : 30)) return; last = t; const dt = Math.min(0.05, Math.max(0.001, ms / 1000)); // calmer outside a battle, so the phone cools down
  if (battle && s === "game" && clock.held()) { if ((loop.still = (loop.still || 0) + ms) > 250) { loop.still = 0; stage.renderer.render(stage.scene, stage.camera); } pace.from = 0; pace.n = 0; }
  else if (battle && (s === "game" || s === "end")) { if (s === "game") pace.add(t); battle.frame(dt, s === "end"); stage.render(ms); }
  else if (s === "clan" && clans.clan?.at) { stage.renderer.shadowMap.enabled = true; clans.frame(dt, 0); }
  else if (["load", "first", "home", "shop", "clan", "prizes", "search", "settings", "backup"].includes(s) && !battle) { stage.renderer.shadowMap.enabled = stage.renderer.shadowMap.needsUpdate = true; showroom.frame(dt, stage.camera, s === "shop" && ["mask", "hat"].includes(slot) ? 1 : 0, Math.max(0.5, stage.fur), s === "home" ? spot : null); stage.renderer.render(showroom.scene, stage.camera); }
}
try {
  stage = new Stage($("view")); showroom = new Showroom(); showroom.wear(look); buttons(); settings(false); awake(); navigator.storage?.persist?.().catch(() => {});
  const app = { mine, uid: mine.uid, name: () => profile.name || "שחקן", save, show, home, play, stage, enterBase, itemName: (k) => { const [s, id] = k.split(":"); return SLOTS[s].list[id].name; } }; clans = new ClanView(app); prizes = new PrizeView(app); tales = new TaleView({ ...app, go: (m) => enter(null, true, null, { tale: m }) }); if (mine.clan) setTimeout(() => { if (!clans.net && !room) clans.sync(12000); }, 2500);
  if (location.search === "?test") window.arena = { get room() { return room; }, get battle() { return battle; }, get link() { return link; }, stage, mine, showroom, clans, prizes, tales, get voice() { return voice; }, get hall() { return hall; } };
  stage.save(mine.saver); requestAnimationFrame(loop); opened.then(() => { if (!mine.look) first(); else if (clanCode()) { save(); clans.invite(clanCode()); } else if (hashCode()) enter(hashCode(), false); else home(); const at = screen() === "home"; settle(at ? $("slot") : null, () => document.body.classList.add("ready")); }); // a scanned code leads straight into the room
} catch (e) { console.error(e); $("brand")?.remove(); $("loadText").textContent = "הטלפון הזה לא הצליח לפתוח את העולם. כדאי לסגור לשוניות אחרות ולנסות שוב."; }
