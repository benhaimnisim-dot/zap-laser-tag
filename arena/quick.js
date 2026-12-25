// Quick battle: a public hall where rooms with free seats announce themselves. Players appear under a
// nickname, everything goes through the relays (no phone learns another's address), and there is no voice.
import { Link } from "../net.js?v=14";

const NAMES = ["סופה", "נשר", "ברד", "סער", "פנתר", "כוכב", "גל", "רשף", "ינשוף", "דרקון"];
export const nickname = (rand = Math.random) => `${NAMES[Math.floor(rand() * NAMES.length)]} ${10 + Math.floor(rand() * 90)}`;
/** The order of places and modes in quick battles. */
export const TOUR = [["beach", "team"], ["port", "team"], ["village", "hill"], ["city", "gun"], ["port", "flag"], ["village", "ffa"], ["port", "race"], ["city", "team"], ["village", "flag"], ["port", "hill"], ["city", "ffa"]];
const FRESH = 7000;

export class Hall extends Link {
  constructor(myId) { super("quick-hall:10", myId, (m) => this.hear(m)); this.rooms = new Map(); }
  hear(m) { if (m.k === "room" && /^[a-z0-9]{8}$/.test(m.code)) { this.rooms.set(m.code, { code: m.code, people: Math.max(1, Math.min(8, m.people | 0)), at: Date.now() }); if (this.rooms.size > 200) this.rooms.delete(this.rooms.keys().next().value); } if (m.k === "ask") this.next = 0; }
  ask() { this.send({ k: "ask" }); }
  /** The fullest room that still has a seat. */
  best(not = new Set(), now = Date.now()) { return [...this.rooms.values()].filter((r) => now - r.at < FRESH && r.people < 8 && !not.has(r.code)).sort((a, b) => b.people - a.people || (a.code < b.code ? -1 : 1))[0] || null; }
  /** Called often by whoever hosts a quick room. */
  announce(code, people, now) { if (people >= 8 || now < (this.next || 0)) return; this.next = now + 2500; this.send({ k: "room", code, people }); }
}
