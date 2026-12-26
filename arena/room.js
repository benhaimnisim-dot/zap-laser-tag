// Who is in the room, who hosts it, the clock, the teams and the health records.
// No drawing or network here: `send` carries messages out, `receive` takes them in.
import * as clock from "./clock.js?v=15";
import { MODES, cleanMode, decided, order, resultFor, livesFor } from "./modes.js?v=15";
import { crewOf } from "./story.js?v=15";
import { MATCH, Fighter, cleanSummary, table, maxHpFor, BEASTS, HATS, MASKS, CAPES, SHIELDS, GUNS, PAINTS, BIKES } from "./rules.js?v=15";

const BEAT = 900, LOST = 7000, GONE = 25000, RESEND = 260, GIVE_UP = 5000, SETTLE = 1600;
const text = (v, n) => String(v ?? "").slice(0, n), one = (v, set, or) => (Object.hasOwn(set, v) ? v : or);
export const cleanLook = (l) => ({ kind: one(l?.kind, BEASTS, "kerach"), sex: l?.sex === "f" ? "f" : "m", hat: one(l?.hat, HATS, "none"), mask: one(l?.mask, MASKS, "none"), cape: one(l?.cape, CAPES, "none"), gun: one(l?.gun, GUNS, "pulse"), shield: one(l?.shield, SHIELDS, "light"), paint: one(l?.paint, PAINTS, "none"), bike: one(l?.bike, BIKES, "street") });
const BOT_NAMES = ["שאגה", "ניב", "רעם", "טופר", "להב", "סלע", "זאב", "חץ"];
const KINDS = Object.keys(BEASTS), pick = (o, r) => { const k = Object.keys(o); return k[Math.floor(r() * k.length)]; };
export function makeBots(n, taken = [], rand = Math.random) {
  const free = BOT_NAMES.filter((b) => !taken.includes(b));
  return Array.from({ length: n }, (_, i) => ({ id: "bot" + i, bot: true, name: free[i % free.length], level: 1, look: { kind: KINDS[(i * 2 + 1) % 6], sex: i % 2 ? "f" : "m", hat: pick(HATS, rand), mask: pick(MASKS, rand), cape: rand() < 0.6 ? "none" : pick(CAPES, rand), gun: ["pulse", "storm", "burst", "pulse", "storm", "beam"][Math.floor(rand() * 6)], shield: "light", paint: "none", bike: pick(BIKES, rand) } }));
}

export class Room {
  /** me: { id, name, look, level, hpLevel }. on(event, data): "round", "end", "hurt", "score", "feed", "players", "left". */
  constructor(me, send, on, now, host) {
    this.me = me; this.send = send; this.on = on; this.joined = now; this.others = new Map(); this.waiting = new Map(); this.lastBeat = 0; this.hitN = 0;
    this.host = null; if (host) this.lead(host); this.hostSeen = now;
    this.end = 0; this.fight = new Fighter(maxHpFor(me.hpLevel)); this.botFights = new Map(); this.myRound = 0;
  }
  /** Becomes the first host of an empty room. */
  lead(host) {
    this.host = { id: this.me.id, term: 1, cfg: { map: "port", mode: "ffa", bots: 3, skill: 1, ...host.cfg }, phase: "lobby", round: 0, teams: {}, bots: [], final: null };
  }
  get isHost() { return this.host?.id === this.me.id; }
  get cfg() { return this.host?.cfg; }
  get phase() { return this.host?.phase || "wait"; }
  /** Two sides, with or without flags. */
  get teams() { return !this.open && !!MODES[this.cfg?.mode]?.team; }
  /** Everybody together against computer players. */
  get together() { return !this.open && !!MODES[this.cfg?.mode]?.together; }
  /** Where it is played: some modes have a place of their own. */
  get map() { return this.story ? this.story.map : this.open ? this.cfg.map : MODES[this.cfg?.mode]?.map || this.cfg?.map; }
  get length() { return this.open ? 864e5 : MODES[this.cfg?.mode]?.ms || MATCH.ms; }
  get flagged() { return !this.open && this.cfg?.mode === "flag"; }
  get open() { return this.cfg?.map === "valley" || this.cfg?.map === "base"; }
  left(now) { return Math.max(0, this.end - now); }
  /** Everyone in the room, computer players included. */
  roster() {
    const people = [{ id: this.me.id, name: this.me.name, look: this.me.look, level: this.me.level, joined: this.joined }, ...this.others.values()].sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
    return [...people, ...(this.host?.bots || [])].map((p) => ({ ...p, team: this.teamOf(p.id) }));
  }
  teamOf(id) { if (this.open || this.together) return String(id).startsWith("bot") ? 1 : 0; return this.host?.teams[id] ?? 0; }
  foes(a, b) { return a !== b && (this.open || this.teams ? this.teamOf(a) !== this.teamOf(b) : true); }
  fightOf(id) { return id === this.me.id ? this.fight : this.botFights.get(id) || this.others.get(id)?.f; }
  fights() { const m = new Map([[this.me.id, this.fight], ...this.botFights]); for (const p of this.others.values()) if (p.f) m.set(p.id, p.f); return m; }
  score() { return order(this.open ? "ffa" : this.cfg?.mode, this.host, table(this.roster(), this.fights())); }
  /** Who won: { sum, won, tie }. */
  result(rows) { return resultFor(this.cfg.mode, this.host, rows, this.me.id, this.teamOf(this.me.id)); }

  // ---------- host's choices ----------
  configure(change) { if (!this.isHost || this.phase === "play") return; Object.assign(this.host.cfg, change); this.balance(); this.beat(true); this.on("players"); }
  /** The host moves anybody; a guest asks to change sides. */
  setTeam(id, team) { if (this.phase === "play") return; if (!this.isHost) { if (id === this.me.id) this.send({ k: "t", team }); return; } this.host.teams[id] = team ? 1 : 0; this.beat(true); this.on("players"); }
  /** Gives a side to whoever has none, keeping both sides even. */
  balance() {
    const h = this.host, ids = [this.me.id, ...this.others.keys(), ...h.bots.map((b) => b.id)], count = [0, 0];
    for (const id of Object.keys(h.teams)) if (!ids.includes(id)) delete h.teams[id];
    for (const id of ids) if (h.teams[id] != null) count[h.teams[id]]++;
    for (const id of ids) if (h.teams[id] == null) { const t = count[1] < count[0] ? 1 : 0; h.teams[id] = t; count[t]++; }
  }
  start(now, rand) {
    if (!this.isHost) return;
    const h = this.host, people = 1 + this.others.size; h.phase = "play"; h.round++; h.seed = 1 + Math.floor((rand || Math.random)() * 1e6); h.final = null; h.flags = null; h.caps = [0, 0]; h.takes = {}; h.zone = null; h.done = []; h.firstAt = 0; h.wave = 1; h.size = people; h.lives = livesFor(people);
    h.story = null; h.bots = this.story ? crewOf(this.story) : makeBots(this.cfg.map === "base" ? 0 : this.open ? 9 : this.together ? 7 : Math.max(0, Math.min(MATCH.seats - people, h.cfg.bots)), this.roster().map((p) => p.name), rand);
    this.balance(); this.end = now + this.length + MATCH.countdownMs; this.enter(now); this.beat(true, now);
  }
  finish(now) { if (this.isHost && this.phase === "play") { this.host.phase = "end"; this.settle = now + SETTLE; this.beat(true, now); this.on("end"); } }
  lobby() { if (this.isHost) { this.host.phase = "lobby"; this.host.bots = []; this.botFights.clear(); this.beat(true); this.on("players"); } }

  /** A new round begins on this phone. */
  enter(now) {
    this.myRound = this.host.round; this.fight = new Fighter(maxHpFor(this.me.hpLevel)); this.waiting.clear(); this.botFights.clear();
    for (const b of this.host.bots) this.botFights.set(b.id, new Fighter(this.open ? 80 : 100));
    for (const p of this.others.values()) { p.f = null; p.downs = 0; }
    this.ended = false; this.on("round");
  }
  beat(force, now = clock.now()) {
    if (!force && now - this.lastBeat < BEAT) return;
    this.lastBeat = now;
    const m = { k: "s", me: { name: this.me.name, look: this.me.look, level: this.me.level, joined: this.joined }, r: this.myRound, f: this.fight.summary() };
    if (this.isHost) m.h = { ...this.host, left: this.left(now), fights: Object.fromEntries([...this.botFights].map(([id, f]) => [id, f.summary()])) };
    this.send(m);
  }
  leave() { this.send({ k: "bye" }); }

  // ---------- hits ----------
  /** Somebody on this phone (me, or a computer player when hosting) hit somebody. */
  hit(by, to, damage, now, fx = 0) {
    const id = this.me.id + ":" + ++this.hitN;
    if (to === this.me.id || (this.isHost && this.botFights.has(to))) return this.apply(id, by, to, damage, now, fx);
    this.waiting.set(id, { to, at: now, sent: now, msg: { k: "x", id, to, by, dmg: damage, fx, r: this.myRound } }); this.send(this.waiting.get(id).msg);
  }
  apply(id, by, to, damage, now, fx) {
    const f = to === this.me.id ? this.fight : this.botFights.get(to);
    if (!f || !this.foes(by, to) || this.phase !== "play") return;
    const what = f.takeHit(id, by, damage, now);
    if (what === "repeat") return this.beat(true, now);
    if (to === this.me.id) this.on("hurt", { what, by, fx }); else this.on("bothurt", { what, by, id: to, fx });
    if (what === "down") this.on("feed", { by, id: to });
    if (by === this.me.id && what !== "ignored") this.on("score", { to, what });
    if (to === this.me.id || !this.botFights.has(by)) this.soon = Math.min(this.soon || Infinity, now + 70);
  }
  settleAcks(list, from) {
    for (const [id, dealt, down] of list) {
      const w = this.waiting.get(id); if (!w) continue;
      this.waiting.delete(id); if (w.msg.by === this.me.id) this.on("score", { to: w.to, what: down ? "down" : dealt ? "hit" : "blocked", confirmed: true });
    }
  }

  receive(m, now) {
    const old = this.others.get(m.from);
    if (m.k === "bye") { if (old) { this.others.delete(m.from); this.on("left", old); if (this.host?.id === m.from) this.hostSeen = now - LOST + 400; this.on("players"); } return; }
    if (m.k === "x") { if (m.r === this.myRound && (m.by === m.from || (this.host?.id === m.from && this.botFights.has(m.by)))) this.apply(String(m.id), m.by, m.to, m.dmg, now, m.fx | 0); return; }
    if (m.k === "t") { if (this.isHost && old) this.setTeam(m.from, m.team); return; }
    if (m.k !== "s" || (old && m.n <= old.n)) return;
    const p = old || { id: m.from, downs: 0 };
    Object.assign(p, { n: m.n, last: now, name: text(m.me?.name, 14) || "שחקן", look: cleanLook(m.me?.look), level: Math.min(99, m.me?.level | 0) || 1, joined: +m.me?.joined || now });
    this.others.set(m.from, p);
    if (!old) { if (this.isHost) this.balance(); this.beat(true, now); this.on("players", p); }
    if (m.h) this.hear(m.from, m.h, now);
    if (m.r === this.myRound && this.host) { p.f = cleanSummary(m.f); if (p.f.downs > p.downs) this.on("feed", { by: p.f.by, id: p.id }); p.downs = p.f.downs; this.settleAcks(p.f.acks, p.id); }
  }
  /** News from a host. The higher term wins; between equals, the smaller id. */
  hear(from, h, now) {
    const mine = this.host;
    if (mine && mine.id !== from && (h.term < mine.term || (h.term === mine.term && from > mine.id))) return;
    if (h.id !== from) return;
    const was = mine?.phase, had = mine?.final; this.hostSeen = now;
    this.host = { id: from, term: h.term | 0, cfg: { map: text(h.cfg?.map, 12), mode: cleanMode(h.cfg?.mode), bots: h.cfg?.bots | 0, skill: h.cfg?.skill | 0, quick: !!h.cfg?.quick }, phase: ["lobby", "play", "end"].includes(h.phase) ? h.phase : "lobby", round: h.round | 0, seed: h.seed | 0 || 1, teams: Object(h.teams), bots: (h.bots || []).slice(0, 12).map((b) => ({ id: text(b.id, 6), bot: true, name: text(b.name, 14), level: 1, look: cleanLook(b.look) })), final: h.final, caps: [+h.caps?.[0] || 0, +h.caps?.[1] || 0], takes: Object(h.takes), zone: h.zone ? { at: h.zone.at | 0, since: +h.zone.since || 0, owner: h.zone.owner | 0 } : null, done: Array.isArray(h.done) ? h.done.slice(0, 16).map((v) => text(v, 12)) : [], firstAt: +h.firstAt || 0, wave: h.wave | 0, size: h.size | 0, lives: h.lives | 0, flags: Array.isArray(h.flags) && h.flags.length === 2 ? h.flags.map((f) => ({ at: ["carried", "down"].includes(f?.at) ? f.at : "base", by: f?.by == null ? null : text(f.by, 12), x: +f?.x || 0, y: +f?.y || 0, z: +f?.z || 0, since: +f?.since || 0 })) : null };
    const end = now + (+h.left || 0);
    if (!this.end || Math.abs(end - this.end) > 1500 || end < this.end) this.end = end; // the quickest message has the truest clock
    if (this.host.phase === "play" && this.host.round !== this.myRound) { this.end = end; this.enter(now); }
    for (const b of this.host.bots) { const s = cleanSummary(h.fights?.[b.id]), had = this.botFights.get(b.id); if (had && s.downs > had.downs) this.on("feed", { by: s.by, id: b.id }); const f = new Fighter(s.max || 100, s); f.lastBy = s.by; this.botFights.set(b.id, f); this.settleAcks(s.acks, b.id); }
    if (this.host.phase === "end" && was === "play" && this.myRound === this.host.round && !this.ended) { this.ended = true; this.on("end"); }
    if (this.host.final && !had) this.on("final");
    if (this.host.phase !== was || this.host.phase === "lobby") this.on("players");
  }

  tick(now) {
    if (this.soon && now >= this.soon) { this.soon = 0; this.beat(true, now); }
    this.beat(false, now);
    for (const p of this.others.values()) if (now - p.last > GONE) { this.others.delete(p.id); this.on("left", p); this.on("players"); }
    for (const [id, w] of this.waiting) { if (now - w.at > GIVE_UP) this.waiting.delete(id); else if (now - w.sent > RESEND) { w.sent = now; this.send(w.msg); } }
    if (this.host && !this.isHost && now - this.hostSeen > LOST) { // the one who has been here longest takes over
      const next = [{ id: this.me.id, joined: this.joined }, ...[...this.others.values()].filter((p) => p.id !== this.host.id && now - p.last < 4000)].sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1))[0];
      if (next.id === this.me.id) { this.host = { ...this.host, id: this.me.id, term: this.host.term + 1 }; if (this.phase === "end") this.settle = now; this.beat(true, now); this.on("players"); }
    }
    if (this.isHost) {
      if (this.phase === "play" && (now >= this.end || (now > this.end - this.length && !this.open && decided(this.cfg.mode, this.host, this.score(), now, [this.me.id, ...this.others.keys()])))) this.finish(now);
      if (this.phase === "end" && !this.host.final && now >= this.settle) { this.host.final = this.score().map(({ id, name, look, team, kills, damage, downs, accuracy, points, bot }) => ({ id, name, look, team, kills, damage, downs, accuracy, points, bot: !!bot })); this.beat(true, now); this.on("final"); }
    }
  }
}
