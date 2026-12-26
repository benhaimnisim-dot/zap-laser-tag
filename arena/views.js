// The clan screen, with its base turning behind it, and the prizes screen.
import { publicUrl } from "../site.js?v=15";
import * as T from "./lib/three.js?v=15";
import { BUILD, DECOR, STYLES, SPOTS, COLORS, EMBLEMS, found, clean, build, give, levelOf, decorAt, styleOf, boxOf, bonusOf, ClanSync, drawEmblem } from "./clan.js?v=15";
import { DECOR_AT, LOOK_AT } from "./base.js?v=15";
import { MAPS } from "./maps.js?v=15";
import { GIFTS, giftOf, dayOf, MISSIONS, missionsOf, TROPHIES, newTrophies, count } from "./prizes.js?v=15";

const $ = (id) => document.getElementById(id), hex = (c) => "#" + c.toString(16).padStart(6, "0"), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
function badge(clan, size = 54) { const c = el("canvas", "badge"), g = c.getContext("2d"); c.width = c.height = size * 2; g.fillStyle = hex(clan.color); g.fillRect(0, 0, size * 2, size * 2); drawEmblem(g, clan.emblem, size * 0.4, size * 0.4, size * 1.2); c.style.width = c.style.height = size + "px"; return c; }
const row = (list) => { const r = el("div", "items"); r.append(...list); return r; }, chip = (name, small, on, fn, coin) => { const b = el("button", on ? "on" : ""); b.append(el("span", "", name)); if (small !== undefined) b.append(el("small", coin ? "coin" : "", String(small))); b.onclick = fn; return b; };

/** app: { mine, uid, name(), save(), show(s), home(), play(s), stage, enterBase(), unlock(slot, id) }. */
export class ClanView {
  constructor(app) { this.app = app; this.tab = "build"; this.pick = "hall"; this.spot = 0; this.look = LOOK_AT.hall.slice(); this.turn = 0; this.draft = { color: COLORS[0], emblem: "bolt" }; }
  get clan() { return this.app.mine.clan; }
  link() { return publicUrl().split("#")[0] + "#clan-" + this.clan.code; }
  /** Talks to the other members for a while, or as long as the screen is open. */
  sync(ms) { if (!this.clan) return; if (!this.net) { this.net = new ClanSync(this.clan, this.app.uid, () => { this.app.save(); this.stale = true; if (document.body.dataset.screen === "clan") this.draw(); }); this.net.open(); } clearTimeout(this.rest); if (ms) this.rest = setTimeout(() => this.quiet(), ms); }
  quiet() { clearTimeout(this.rest); this.net?.close(); this.net = null; }
  open() { this.app.show("clan"); this.sync(); this.stale = true; this.draw(); }
  close() { if (this.net) this.sync(6000); this.app.home(); }
  /** A scanned clan code. */
  invite(code) { history.replaceState(null, "", location.pathname + location.search); if (this.clan?.code === code) return this.open(); this.guest = code; this.app.show("clan"); this.draw(); }
  join() { this.quiet(); this.app.mine.clan = { code: this.guest, name: "", color: COLORS[0], emblem: "bolt", at: 0, gave: {}, built: {} }; this.guest = null; give(this.clan, this.app.uid, this.app.name(), 0, Date.now()); this.app.save(); this.open(); setTimeout(() => { if (this.clan && !this.clan.at) this.draw(true); }, 9000); }
  changed() { this.app.save(); this.stale = true; this.net ? this.net.push() : this.sync(8000); this.draw(); }

  draw(late) {
    const box = $("clanBox"), kids = [], say = (t) => kids.push(el("p", "", t)); box.dataset.tab = "";
    if (this.guest) {
      kids.push(el("h2", "", "הצטרפות לקלאן")); say(this.clan ? `זה יחליף את הקלאן שלך, ${this.clan.name}. המטבעות שתרמת נשארים בקופה שלו.` : "תראו את אותו בסיס, תבנו אותו יחד ותיפגשו בו."); const yes = el("button", "big", "להצטרף"), no = el("button", "link", "לא עכשיו"); yes.onclick = () => this.join(); no.onclick = () => { this.guest = null; this.clan ? this.open() : this.app.home(); }; kids.push(yes, no);
    } else if (!this.clan) {
      kids.push(el("h2", "", "קלאן חדש")); say("קבוצה של חברים עם שם, דגל ובסיס משותף. אם כבר יש לחברים קלאן, סורקים את הברקוד מהמסך שלהם."); const name = el("input"); name.maxLength = 14; name.placeholder = "שם הקלאן"; name.setAttribute("aria-label", "שם הקלאן"); name.value = this.draft.name || ""; name.oninput = () => (this.draft.name = name.value); kids.push(name, this.colors(this.draft.color, (c) => { this.draft.color = c; this.draw(); }), this.emblems(this.draft, (e) => { this.draft.emblem = e; this.draw(); }));
      const go = el("button", "big", "להקים קלאן"); go.onclick = () => { this.app.mine.clan = found((this.draft.name || "").trim(), this.draft.color, this.draft.emblem, Date.now()); give(this.clan, this.app.uid, this.app.name(), 0, Date.now()); this.app.play("level"); this.app.save(); this.sync(); this.changed(); }; kids.push(go);
    } else if (!this.clan.at) { kids.push(el("h2", "", "מתחברים לקלאן")); say(late || this.net?.met ? "עוד לא קיבלנו תשובה. כדאי שחבר מהקלאן יפתח עכשיו את מסך הקלאן שלו." : "מביאים את הבסיס מהחברים."); const out = el("button", "link", "ביטול"); out.onclick = () => { this.quiet(); this.app.mine.clan = null; this.app.save(); this.app.home(); }; kids.push(out); }
    else this.full(kids);
    const at = [...box.querySelectorAll(".items")].map((e) => e.scrollLeft); box.replaceChildren(...kids); box.querySelectorAll(".items").forEach((e, i) => (e.scrollLeft = at[i] || 0)); $("clanBack").hidden = !!this.guest;
  }
  colors(now, fn) { const r = el("div", "swatches"); for (const c of COLORS) { const b = el("button", c === now ? "on" : ""); b.style.background = hex(c); b.setAttribute("aria-label", "צבע"); b.onclick = () => fn(c); r.append(b); } return r; }
  emblems(q, fn) { const r = el("div", "swatches"); for (const e of EMBLEMS) { const b = el("button", e === q.emblem ? "on" : ""); b.append(badge({ color: q.color, emblem: e }, 42)); b.setAttribute("aria-label", "סמל"); b.onclick = () => fn(e); r.append(b); } return r; }
  full(kids) {
    const c = this.clan, money = boxOf(c), head = el("div", "clanhead"), title = el("div"), members = Object.keys(c.gave).length; title.append(el("b", "", c.name), el("small", "", members === 1 ? "חבר אחד" : members + " חברים")); const purse = el("div", "vault"); purse.append(el("span", "coin", String(money)), el("small", "", "קופת הקלאן")); head.append(badge(c), title, purse); const go = el("button", "big", "כניסה לבסיס"); go.onclick = () => this.app.enterBase(); kids.push(head, go);
    const tabs = el("div", "tabs four"); for (const [k, n] of [["build", "בנייה"], ["decor", "קישוט"], ["style", "עיצוב"], ["people", "חברים"]]) { const b = el("button", this.tab === k ? "on" : "", n); b.onclick = () => { this.tab = k; this.draw(); }; tabs.append(b); } kids.push(tabs);
    const buy = (label, price, key, v, off) => { const short = price - money, b = el("button", "soft", off || (short > 0 ? `חסרים ${short} בקופה` : label)); b.disabled = !!off || short > 0; b.onclick = () => { if (build(c, key, v, Date.now())) { this.app.play("level"); this.changed(); } }; return b; };
    if (this.tab === "build") {
      kids.push(row(Object.entries(BUILD).map(([k, q]) => chip(q.name, `רמה ${levelOf(c, k)} מתוך ${q.prices.length}`, k === this.pick, () => { this.pick = k; this.draw(); })))); const q = BUILD[this.pick], l = levelOf(c, this.pick), price = q.prices[l]; kids.push(el("p", "", q.text), buy(l ? `שדרוג ב־${price}` : `לבנות ב־${price}`, price, this.pick, l + 1, price === undefined ? "הגיע למקסימום" : null)); this.aim(LOOK_AT[this.pick]);
    } else if (this.tab === "decor") {
      const now = decorAt(c, this.spot), spots = el("div", "spots"); for (let i = 0; i < SPOTS; i++) { const b = el("button", (i === this.spot ? "on" : "") + (decorAt(c, i) !== "none" ? " full" : ""), String(i + 1)); b.setAttribute("aria-label", "מקום " + (i + 1)); b.onclick = () => { this.spot = i; this.draw(); }; spots.append(b); } kids.push(el("p", "", "בוחרים מקום בחצר, ואז מה יעמוד בו. מה שמורידים חוזר לקופה."), spots, row(Object.entries(DECOR).map(([k, q]) => chip(q.name, k === now ? "עומד כאן" : q.price || "חינם", k === now, () => { if (k === now) return; if (build(c, "d" + this.spot, k, Date.now())) { this.app.play("swap"); this.changed(); } else { this.app.play("empty"); this.note = "אין מספיק בקופה"; this.draw(); } }, k !== now && q.price)))); if (this.note) { kids.push(el("p", "", this.note)); this.note = null; } const [x, z] = DECOR_AT[this.spot]; this.aim([x, 1.4, z, 11]);
    } else if (this.tab === "style") {
      for (const [k, q] of Object.entries(STYLES)) { const line = el("div", "line"), r = el("div", "chips"); line.append(el("span", "", q.name)); for (const [id, o] of Object.entries(q.list)) { const b = el("button", styleOf(c, k) === id ? "on" : "", o.name); b.onclick = () => { build(c, k, id, Date.now()); this.app.play("scan"); this.changed(); }; r.append(b); } line.append(r); kids.push(line); }
      kids.push(this.colors(c.color, (v) => { c.color = v; c.at = Math.max(Date.now(), c.at + 1); this.changed(); }), this.emblems(c, (v) => { c.emblem = v; c.at = Math.max(Date.now(), c.at + 1); this.changed(); })); this.aim([0, 3, -2, 34]);
    } else {
      const scan = el("div"); scan.id = "scan"; const qr = el("div"); qr.id = "qr"; const q = qrcode(0, "M"); q.addData(this.link()); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); const t = el("div"); t.append(el("b", "", "מצרפים חבר"), el("p", "", "סורק עם מצלמת האייפון ונכנס לקלאן.")); const far = el("button", "link", "חבר רחוק? שליחת קישור"); far.onclick = async () => { const url = this.link(); try { if (navigator.share) await navigator.share({ text: `בואו לקלאן ${c.name} ב־ZAP`, url }); else { await navigator.clipboard.writeText(url); far.textContent = "הקישור הועתק"; } } catch (e) { if (e.name !== "AbortError") prompt("הקישור להעתקה:", url); } }; t.append(far); scan.append(qr, t); kids.push(scan);
      const pay = el("div", "pair"); for (const n of [50, 200]) { const b = el("button", "soft", `לתרום ${n}`); b.disabled = this.app.mine.coins < n; b.onclick = () => { if (this.app.mine.coins < n) return; this.app.mine.coins -= n; give(c, this.app.uid, this.app.name(), n, Date.now()); count(this.app.mine, dayOf(), { clan: n }); this.app.play("coin"); this.changed(); }; pay.append(b); } kids.push(el("p", "", `יש לך ${this.app.mine.coins} מטבעות. הבסיס מוסיף לכל חבר ${bonusOf(c)} מטבעות למתנה היומית.`), pay);
      const list = el("div", "players"); for (const [, g] of Object.entries(c.gave).sort((a, b) => b[1].c - a[1].c)) { const r = el("div", "row two"), n = el("div"); n.append(el("b", "", g.n || "שחקן")); r.append(n, el("span", "coin", String(g.c))); list.append(r); } kids.push(list); const out = el("button", "link", "יציאה מהקלאן"); out.onclick = () => { if (out.dataset.sure) { this.quiet(); this.app.mine.clan = null; this.app.save(); this.app.home(); } else { out.dataset.sure = 1; out.textContent = "בטוח? לחיצה נוספת יוצאת"; } }; kids.push(out); this.aim(LOOK_AT.wall);
    }
  }
  aim(to) { this.to = to; }
  /** One picture of the base from above. */
  frame(dt, ms) {
    const st = this.app.stage, c = this.clan?.at ? this.clan : null; if (this.stale || st.map?.id !== "base") { this.stale = false; MAPS.base.clan = c && clean(c); st.setMap("base", true); }
    const e = Math.min(1, dt * 3), to = this.to || LOOK_AT.hall; this.look = this.look.map((v, i) => v + (to[i] - v) * e); this.turn += dt * 0.12; const [x, y, z, d] = this.look, cam = st.camera, a = Math.sin(this.turn) * 0.75 + (x > 9 ? -0.7 : x < -9 ? 0.7 : 0), drop = cam.aspect < 1 ? d * 0.36 : 0; cam.position.set(x + Math.sin(a) * d, y + d * 0.52, z + Math.cos(a) * d); cam.lookAt(x, y - drop, z); st.zoomed = 1; st.shine(x, 0, z); st.render(ms);
  }
}

export class PrizeView {
  constructor(app) { this.app = app; }
  /** Is anything waiting to be taken? */
  get waiting() { const m = this.app.mine, day = dayOf(); return !!giftOf(m.gift, day) || newTrophies(m).length > 0 || (m.day?.day === day && missionsOf(day).some((id) => !m.day.got.includes(id) && (m.day.n[id] || 0) >= MISSIONS[id].need)); }
  open() { this.app.show("prizes"); this.draw(); }
  draw() {
    const m = this.app.mine, day = dayOf(), box = $("prizeBox"), kids = [], gift = giftOf(m.gift, day), bonus = bonusOf(m.clan), pay = (n) => { m.coins += n; this.app.play("coin"); this.app.save(); this.draw(); }; count(m, day, {}); $("coins3").textContent = m.coins; const sum = el("dl"); for (const [k, v] of [["חיסולים", m.kills], ["נפילות", m.downs], ["קרבות", m.games], ["ניצחונות", m.wins]]) { const d = el("div"); d.append(el("dt", "", k), el("dd", "", String(v))); sum.append(d); } kids.push(sum);
    kids.push(el("h2", "", "מתנה יומית")); const at = gift ? gift.row : m.gift?.row ?? 0, days = el("div", "days"); GIFTS.forEach((n, i) => { const d = el("div", i < at || (!gift && i === at) ? "done" : i === at ? "on" : ""); d.append(el("small", "", "יום " + (i + 1)), el("b", "", String(n))); days.append(d); }); const take = el("button", "big", gift ? `לקחת ${gift.coins + bonus} מטבעות` : "המתנה הבאה מחר"); take.disabled = !gift; take.onclick = () => { if (!gift) return; m.gift = { day, row: gift.row }; pay(gift.coins + bonus); }; kids.push(days, take); if (bonus) kids.push(el("p", "", `כולל ${bonus} מטבעות מהבסיס של הקלאן.`));
    kids.push(el("h2", "", "משימות להיום")); for (const id of missionsOf(day)) { const q = MISSIONS[id], n = Math.min(q.need, Math.floor(m.day.n[id] || 0)), got = m.day.got.includes(id), r = el("div", "row two"), t = el("div"), bar = el("i"); t.append(el("b", "", q.text), el("small", "", got ? "בוצע" : `${n} מתוך ${q.need}`)); const track = el("div", "track"); bar.style.width = (n / q.need) * 100 + "%"; track.append(bar); t.append(track); const b = el("button", n >= q.need && !got ? "ready coin" : "coin", String(q.coins)); b.disabled = got || n < q.need; b.onclick = () => { m.day.got.push(id); pay(q.coins); }; r.append(t, b); kids.push(r); }
    kids.push(el("h2", "", "גביעים")); for (const [id, q] of Object.entries(TROPHIES)) { const have = m.stats?.[q.stat] || 0, got = !!m.trophies?.[id], full = have >= q.need, r = el("div", "row two" + (got ? " got" : "")), t = el("div"), item = q.item && this.app.itemName(q.item); t.append(el("b", "", q.name), el("small", "", q.text + (item ? `. פרס: ${item}` : ""))); if (!got && q.need > 1) { const track = el("div", "track"), bar = el("i"); bar.style.width = Math.min(100, (have / q.need) * 100) + "%"; track.append(bar); t.append(track); } const b = el("button", got ? "" : full ? "ready coin" : "coin", got ? "אצלך" : String(q.coins)); b.disabled = got || !full; b.onclick = () => { (m.trophies ||= {})[id] = 1; if (q.item) m.owned[q.item] = 1; this.app.play("level"); pay(q.coins); }; r.append(t, b); kids.push(r); }
    const top = box.scrollTop; box.replaceChildren(...kids); box.scrollTop = top;
  }
}
