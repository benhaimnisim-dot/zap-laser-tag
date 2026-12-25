// A clan: friends who share a name, a flag, a money box and a base. There is no server that keeps it.
// Every member's phone holds a full copy, and copies are joined whenever they meet. An encrypted
// copy also waits on the public relays, for members who are not online at the same time.
import { Link, randomCode } from "../net.js?v=14";

const text = (v, n) => String(v ?? "").replace(/[<>]/g, "").slice(0, n), num = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0)), CODE = /^[a-z0-9]{16}$/;
export const COLORS = [0xf2542f, 0xffb52e, 0x3fa85a, 0x2f8fd0, 0x7a52c7, 0xd6417f, 0x23272a], EMBLEMS = ["bolt", "horns", "flame", "star", "claw", "moon"];

/** Buildings: price of every next level. The money box pays. */
export const BUILD = {
  hall: { name: "מפקדה", text: "הלב של הבסיס. גדלה לארמון", prices: [0, 300, 800, 1800], first: 1 }, wall: { name: "חומה", text: "מגדר עץ ועד חומת פלדה", prices: [100, 350, 900] }, tower: { name: "מגדלים", text: "עולים למעלה ורואים הכול", prices: [150, 400, 800] },
  garage: { name: "מוסך", text: "עוד אופנועים לרכוב עליהם", prices: [150, 350, 700] }, range: { name: "מטווח", text: "מטרות לאימון", prices: [120, 300] }, light: { name: "תאורה", text: "אורות בחצר ובשער", prices: [80, 200, 450] },
};
export const DECOR = { none: { name: "ריק", price: 0 }, palm: { name: "דקל", price: 40 }, crates: { name: "ארגזים", price: 40 }, fire: { name: "מדורה", price: 80 }, garden: { name: "ערוגה", price: 80 }, neon: { name: "שלט ניאון", price: 150 }, fountain: { name: "מזרקה", price: 250 }, statue: { name: "פסל", price: 400 }, cup: { name: "גביע ענק", price: 700 } };
export const STYLES = {
  walls: { name: "קירות", list: { sand: { name: "חול", color: 0xdcc096 }, stone: { name: "אבן", color: 0xa7a59c }, dark: { name: "לילה", color: 0x4a4f5c }, brick: { name: "אדום", color: 0xb0604a }, snow: { name: "לבן", color: 0xe8e6df } } },
  floor: { name: "רצפה", list: { sand: { name: "חול" }, grass: { name: "דשא" }, stone: { name: "אבן" } } }, sky: { name: "שעה", list: { noon: { name: "צהריים" }, sunset: { name: "שקיעה" }, night: { name: "לילה" } } },
};
export const SPOTS = 8;

export function found(name, color, emblem, now) { return { code: randomCode(16), name: text(name, 14) || "הקלאן", color, emblem, at: now, gave: {}, built: {} }; }
/** Only what a clan may hold, whatever came in. */
export function clean(c) {
  if (!c || !CODE.test(c.code)) return null; const out = { code: c.code, name: text(c.name, 14), color: COLORS.includes(c.color) ? c.color : COLORS[0], emblem: EMBLEMS.includes(c.emblem) ? c.emblem : EMBLEMS[0], at: +c.at || 0, gave: {}, built: {} };
  for (const [id, g] of Object.entries(c.gave || {}).slice(0, 60)) if (/^[a-z0-9]{6,12}$/.test(id)) out.gave[id] = { n: text(g?.n, 14), c: num(g?.c, 1e6), t: +g?.t || 0 };
  for (const [k, b] of Object.entries(c.built || {})) { let v = b?.v; if (Object.hasOwn(BUILD, k)) v = num(v, BUILD[k].prices.length); else if (/^d[0-7]$/.test(k)) v = Object.hasOwn(DECOR, v) ? v : "none"; else if (Object.hasOwn(STYLES, k)) { if (!Object.hasOwn(STYLES[k].list, v)) continue; } else continue; out.built[k] = { v, t: +b?.t || 0 }; }
  return out;
}
/** Joins two copies. The order does not matter, and joining twice changes nothing. */
export function merge(a, b) {
  const later = b.at > a.at || (b.at === a.at && b.name > a.name) ? b : a, out = { code: a.code, name: later.name, color: later.color, emblem: later.emblem, at: later.at, gave: {}, built: {} };
  for (const id of [...new Set([...Object.keys(a.gave), ...Object.keys(b.gave)])].sort()) { const p = a.gave[id], q = b.gave[id]; out.gave[id] = !p ? q : !q ? p : { n: q.t > p.t || (q.t === p.t && q.n > p.n) ? q.n : p.n, c: Math.max(p.c, q.c), t: Math.max(p.t, q.t) }; }
  for (const k of [...new Set([...Object.keys(a.built), ...Object.keys(b.built)])].sort()) { const p = a.built[k], q = b.built[k]; out.built[k] = !p ? q : !q ? p : q.t > p.t || (q.t === p.t && String(q.v) > String(p.v)) ? q : p; }
  return out;
}
export const levelOf = (c, k) => Math.max(BUILD[k].first || 0, c?.built?.[k]?.v || 0);
export const decorAt = (c, i) => c?.built?.["d" + i]?.v || "none";
export const styleOf = (c, k) => c?.built?.[k]?.v || Object.keys(STYLES[k].list)[k === "sky" ? 1 : 0];
/** What stands in the base is worth this much; taking a decoration down gives its price back. */
export function worth(c) { let n = 0; for (const k of Object.keys(BUILD)) for (let i = BUILD[k].first || 0; i < levelOf(c, k); i++) n += BUILD[k].prices[i]; for (let i = 0; i < SPOTS; i++) n += DECOR[decorAt(c, i)].price; return n; }
export const boxOf = (c) => Math.max(0, Object.values(c.gave).reduce((n, g) => n + g.c, 0) - worth(c));
/** Coins the base adds to every member's daily gift. */
export const bonusOf = (c) => (c ? 5 * Object.keys(BUILD).reduce((n, k) => n + levelOf(c, k), 0) : 0);
/** Changes one thing if the money box can pay. Returns false when it cannot. */
export function build(c, key, v, now) { const next = { ...c, built: { ...c.built, [key]: { v, t: Math.max(now, (c.built[key]?.t || 0) + 1) } } }; const cost = worth(next) - worth(c); if (cost > boxOf(c)) return false; c.built = next.built; return true; }
export function give(c, id, name, coins, now) { const g = c.gave[id] || { c: 0 }; c.gave[id] = { n: text(name, 14), c: g.c + coins, t: now }; }

/** Keeps this phone's copy and everybody else's the same. */
export class ClanSync extends Link {
  constructor(clan, myId, change) { super("clan:" + clan.code, myId, (m) => this.hear(m)); this.keep = true; this.clan = clan; this.change = change; }
  async open() { await super.open(); this.timer = setTimeout(() => this.push(), 2600); this.asking = setInterval(() => { if (this.clan.at) clearInterval(this.asking); else if (this.online) this.send({ k: "ask" }); }, 2000); }
  hear(m) {
    if (m.k === "ask") { if (this.clan.at && !this.answer) this.answer = setTimeout(() => { this.answer = null; this.push(); }, 100 + Math.random() * 600); return; } // a newcomer the relays gave no copy to
    if (m.k !== "clan") return; const theirs = clean(m.clan); if (!theirs || theirs.code !== this.clan.code) return; this.met = true; const mine = clean(this.clan), all = merge(mine, theirs), now = JSON.stringify(all);
    if (now !== JSON.stringify(theirs)) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 400 + Math.random() * 1200); } else if (this.timer && !this.dirty) { clearTimeout(this.timer); this.timer = null; }
    if (now !== JSON.stringify(mine)) { Object.assign(this.clan, all); this.change(); }
  }
  /** Tells everybody, and leaves a copy for those who come later. */
  push() { this.timer = null; this.dirty = false; if (!this.clan.at) return; if (!this.online) { this.dirty = true; this.timer = setTimeout(() => this.push(), 1500); return; } this.hold({ k: "clan", clan: clean(this.clan) }); }
  close() { clearInterval(this.asking); clearTimeout(this.answer); clearTimeout(this.timer); super.close(); }
}

const SHAPES = {
  bolt: (g) => { g.moveTo(58, 6); g.lineTo(22, 56); g.lineTo(46, 56); g.lineTo(38, 94); g.lineTo(78, 40); g.lineTo(53, 40); g.closePath(); },
  horns: (g) => { g.moveTo(8, 14); g.quadraticCurveTo(10, 58, 38, 60); g.lineTo(50, 92); g.lineTo(62, 60); g.quadraticCurveTo(90, 58, 92, 14); g.quadraticCurveTo(80, 40, 62, 38); g.lineTo(38, 38); g.quadraticCurveTo(20, 40, 8, 14); },
  flame: (g) => { g.moveTo(54, 4); g.quadraticCurveTo(60, 30, 78, 48); g.quadraticCurveTo(94, 84, 50, 96); g.quadraticCurveTo(8, 84, 24, 46); g.quadraticCurveTo(32, 56, 36, 58); g.quadraticCurveTo(32, 24, 54, 4); },
  star: (g) => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 19 : 46; g[i ? "lineTo" : "moveTo"](50 + Math.sin(a) * r, 52 - Math.cos(a) * r); } g.closePath(); },
  claw: (g) => { for (const x of [18, 43, 68]) { g.moveTo(x + 14, 8); g.quadraticCurveTo(x + 18, 60, x - 8, 94); g.quadraticCurveTo(x + 2, 50, x + 14, 8); } },
  moon: (g) => { g.arc(50, 50, 42, 0.75, 5.1); g.quadraticCurveTo(30, 50, 81, 79); },
};
/** Draws the clan's sign into a square of a canvas. */
export function drawEmblem(g, id, x, y, size, color = "#fff") { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.beginPath(); SHAPES[id](g); g.fillStyle = color; g.fill(); g.restore(); }
