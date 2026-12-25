// The story's own screen: the four chapters as a trail of missions, and a short briefing before each.
import { CHAPTERS, TALES, VOICES, taleOf, isOpen, nextTale, starCount } from "./story.js?v=12";

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export const starRow = (bits, cls = "") => { const r = el("span", "stars " + cls); r.setAttribute("aria-label", [1, 2, 4].filter((b) => bits & b).length + " מתוך 3 כוכבים"); for (const b of [1, 2, 4]) r.append(el("i", bits & b ? "on" : "", "★")); return r; };

/** app: { mine, show(s), home(), go(mission), itemName(key) }. */
export class TaleView {
  constructor(app) { this.app = app; }
  get done() { return (this.app.mine.story ||= {}); }
  open(id) { this.pick = id || null; this.app.show("story"); this.draw(true); }
  back() { if (this.pick) { this.pick = null; this.draw(); } else this.app.home(); }
  draw(jump) {
    const done = this.done, box = $("taleBox"), next = nextTale(done), kids = []; $("taleStars").textContent = `★ ${starCount(done)} מתוך ${TALES.length * 3}`; if (this.pick) return this.brief(box, taleOf(this.pick)); document.body.classList.remove("briefing");
    for (const c of CHAPTERS) {
      const open = isOpen(c.missions[0].id, done), all = c.missions.every((m) => done[m.id]), card = el("section", "chapter" + (open ? "" : " shut")), top = el("header"), trail = el("div", "trail"); card.style.setProperty("--pic", `url(art/map-${c.map}.webp)`); const words = el("div"); words.append(el("small", "", "פרק " + c.id), el("h2", "", c.name)); const won = el("div", "loot" + (all ? " won" : "")); won.append(el("small", "", all ? "הפרס שלך" : "פרס הפרק"), el("b", "", this.app.itemName(c.prize))); top.append(words, won);
      c.missions.forEach((m, i) => { const ok = isOpen(m.id, done), b = el("button", "node" + (done[m.id] ? " done" : "") + (next?.id === m.id ? " now" : "") + (m.boss ? " boss" : "")), dot = el("span", "dot2"); b.disabled = !ok; if (m.boss) { const face = el("img"); face.src = `art/${VOICES[m.boss.who].face}.webp`; face.alt = ""; dot.append(face); } else dot.textContent = String(i + 1); b.append(dot, el("b", "", m.name), starRow(done[m.id] | 0)); b.onclick = () => { this.pick = m.id; this.draw(); }; trail.append(b); });
      card.append(top, trail); kids.push(card); if (next && c.missions.some((m) => m.id === next.id)) this.now = card;
    }
    box.replaceChildren(...kids); if (jump && this.now?.isConnected) box.scrollTop = this.now.offsetTop - 12;
  }
  brief(box, m) {
    document.body.classList.add("briefing"); const bits = this.done[m.id] | 0, sheet = el("section", "brief"), c = m.chapter; sheet.style.setProperty("--pic", `url(art/map-${c.map}.webp)`); const head = el("header"); head.append(el("small", "", `פרק ${c.id}, ${c.name}`), el("h2", "", m.name)); if (m.boss) { const f = el("img", "foe"); f.src = `art/${VOICES[m.boss.who].face}.webp`; f.alt = ""; head.append(f); }
    const talk = el("div", "said"), face = el("img"), words = el("p", "", (m.id.endsWith("a") ? c.text + " " : "") + m.text); face.src = `art/${VOICES.nona.face}.webp`; face.alt = ""; talk.append(face, words); const goals = el("ul", "goals"); for (const [b, t] of [[1, "לסיים את המשימה"], [2, "בלי ליפול אף פעם"], [4, `לסיים בפחות מ־${Math.floor(m.par / 60)}:${String(m.par % 60).padStart(2, "0")} דקות`]]) { const l = el("li", bits & b ? "on" : ""); l.append(el("i", "", "★"), el("span", "", t), el("span", "coin", String(b === 1 ? (m.boss ? 150 : 70) : 50))); goals.append(l); }
    sheet.append(head, talk, goals); if (m.last && !this.app.mine.owned[c.prize]) sheet.append(el("p", "extra", `ובנוסף, פרס הפרק: ${this.app.itemName(c.prize)}`)); const go = el("button", "big shine", "יוצאים לדרך"); go.onclick = () => { document.body.classList.remove("briefing"); this.app.go(m); }; sheet.append(go); box.replaceChildren(sheet); box.scrollTop = 0;
  }
}
const $ = (id) => document.getElementById(id);
