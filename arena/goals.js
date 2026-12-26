// What the newer modes show and tell: the circle, the race gates, the waves and the gun ladder.
import * as T from "./lib/three.js?v=15";
import { HILL, hillsOf, stepHill, RACE, GATES, stepRace, WAVES, waveOf, livesFor, crowdOf, LADDER, ladderGoal, rungOf } from "./modes.js?v=15";
import { Arsenal, GUNS } from "./rules.js?v=15";
import { seeded } from "./build.js?v=15";
import { Saga } from "./saga.js?v=15";
import { sign } from "./flags.js?v=15";

const css = (c) => "#" + new T.Color(c).getHexString(), glow = (color, o) => new T.MeshBasicMaterial({ color, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });
const men = (b) => [...b.actors.values()].map((a) => ({ id: a.id, team: a.team, x: a.x, y: a.y, z: a.z, up: b.up(a) && (b.room.fightOf(a.id)?.hp ?? 1) > 0 }));

class Hill {
  constructor(b, colors) {
    this.b = b; this.colors = colors; this.spots = hillsOf(b.map, seeded((b.room.host.seed || 1) + 5)); const g = (this.g = new T.Group());
    this.ring = new T.Mesh(new T.TorusGeometry(HILL.r, 0.07, 8, 72).rotateX(Math.PI / 2), glow(0xffffff, 0.9)); this.ring.position.y = 0.08; this.wall = new T.Mesh(new T.CylinderGeometry(HILL.r, HILL.r, 1.5, 56, 1, true), glow(0xffffff, 0.12)); this.wall.position.y = 0.78; this.disc = new T.Mesh(new T.CircleGeometry(HILL.r, 48).rotateX(-Math.PI / 2), glow(0xffffff, 0.1)); this.disc.position.y = 0.05; g.add(this.ring, this.wall, this.disc); b.things.add(g);
  }
  get spot() { return this.spots[(this.b.room.host.zone?.at || 0) % this.spots.length]; }
  step(dt, now, live) {
    const h = this.b.room.host; if (this.b.room.isHost && live && stepHill(h, this.spots, men(this.b), now, dt)) this.b.room.beat(true, now);
    const [x, y, z] = this.spot, q = h.zone, owner = q?.owner ?? -1, color = owner === 0 || owner === 1 ? this.colors[owner] : owner === 2 ? 0xffd23d : 0xffffff; this.g.position.set(x, y, z); for (const m of [this.ring, this.wall, this.disc]) m.material.color.set(color); this.wall.material.opacity = 0.12 + Math.sin(now / 260) * 0.04;
    if (q && this.at !== undefined && q.at !== this.at) this.b.tell("העיגול זז!", "beep", "העיגול זז"); if (q && this.owner !== undefined && owner !== this.owner && owner < 2 && owner >= 0) this.b.tell(owner === this.b.me.team ? "העיגול שלנו!" : "הם בעיגול!", owner === this.b.me.team ? "up" : "siren", ""); if (q) { this.at = q.at; this.owner = owner; }
  }
  order(a, i) { const [x, , z] = this.spot, t = this.b.time * 0.3 + i * 1.3, d = Math.hypot(x - a.body.x, z - a.body.z); return { to: [x + Math.sin(t) * 2.4, z + Math.cos(t * 1.2) * 2.4], rush: d > HILL.r && d < 16 }; }
  signs(g, W, H, cam) { const [x, y, z] = this.spot; if (Math.hypot(x - this.b.me.x, z - this.b.me.z) > HILL.r) sign(g, W, H, cam, this.b.me, x, y + 0.6, z, css(this.ring.material.color), "לעיגול"); }
  dots(dot) { const [x, , z] = this.spot; dot(x, z, css(this.ring.material.color) + "88", 8, true); }
  score() { return this.b.room.host.caps.map((v) => Math.floor(v)); }
}

class Race {
  constructor(b) {
    this.b = b; const w = b.world; this.gates = GATES.map(([x, z]) => { const c = w.nearestOpen(w.cellOf(x, z)), [u, v] = w.cellAt(c % w.n, (c / w.n) | 0); return [u, w.height(u, v), v]; });
    this.lines = this.gates.map(([x, , z], i) => { const [u, , v] = this.gates[(i + 1) % this.gates.length]; return w.path(x, z, u, v); }); // the way from each gate to the next
    const post = new T.CylinderGeometry(0.16, 0.2, 5, 10), bar = new T.BoxGeometry(9.2, 0.5, 0.2), dark = new T.MeshLambertMaterial({ color: 0x8a8f92 });
    this.items = this.gates.map(([x, y, z], i) => { const [u, , v] = this.gates[(i + this.gates.length - 1) % this.gates.length], g = new T.Group(), light = new T.MeshBasicMaterial({ color: 0xffb52e }); g.position.set(x, y, z); g.rotation.y = Math.atan2(x - u, z - v); for (const s of [-1, 1]) { const p = new T.Mesh(post, dark); p.position.set(s * 4.6, 2.2, 0); p.castShadow = true; g.add(p); } const top = new T.Mesh(bar, light), veil = new T.Mesh(new T.PlaneGeometry(9, 4.4), glow(0xffb52e, 0.1)); top.position.y = 4.6; veil.position.y = 2.3; g.add(top, veil); b.things.add(g); return { light, veil }; });
  }
  passed(id) { return Math.floor(this.b.room.host.takes?.[id] || 0); }
  /** Where a fallen or starting rider stands: { x, z, yaw }. */
  spot(a) {
    const n = this.passed(a.id), k = this.gates.length, i = (n + k - 1) % k, line = this.lines[i], [x, , z] = this.gates[i], [u, v] = line[Math.min(3, line.length - 1)] || [this.gates[n % k][0], this.gates[n % k][2]], yaw = Math.atan2(x - u, z - v);
    if (n) return { x, z, yaw }; const ids = [...this.b.actors.keys()].sort(), j = Math.max(0, ids.indexOf(a.id)), side = (j % 4) * 1.9 - 2.85, back = 3 + ((j / 4) | 0) * 3; // the grid behind the start
    return { x: x + Math.sin(yaw) * back + Math.cos(yaw) * side, z: z + Math.cos(yaw) * back - Math.sin(yaw) * side, yaw };
  }
  /** The next point for a computer rider. */
  lead(a) {
    const n = this.passed(a.id), k = this.gates.length, i = (n + k - 1) % k, line = this.lines[i], b = a.body; if (a.leg !== n) { a.leg = n; a.at = 0; let best = 1e9; line.forEach(([x, z], j) => { const d = Math.hypot(x - b.x, z - b.z); if (d < best) { best = d; a.at = j; } }); }
    while (a.at < line.length - 1 && Math.hypot(line[a.at][0] - b.x, line[a.at][1] - b.z) < 4.5) a.at++; const g = this.gates[n % k]; return a.at >= line.length - 1 ? [g[0], g[2]] : line[a.at];
  }
  step(dt, now, live) {
    const h = this.b.room.host; if (this.b.room.isHost && live && stepRace(h, this.gates, men(this.b), now)) this.b.room.beat(true, now);
    const me = this.b.me, n = this.passed(me.id), k = this.gates.length, all = k * RACE.laps; if (this.n !== undefined && n > this.n) { if (n >= all) { const at = h.done.indexOf(me.id) + 1; this.b.tell(at === 1 ? "מקום ראשון!" : `סיימת במקום ${at || ""}`, "win", at === 1 ? "מקום ראשון" : "סיימת"); } else if (n % k === 0) this.b.tell(n / k === RACE.laps - 1 ? "הקפה אחרונה!" : `הקפה ${n / k + 1}`, "level", n / k === RACE.laps - 1 ? "הקפה אחרונה" : ""); else this.b.sound("coin"); } this.n = n;
    this.items.forEach((o, i) => { const next = n < all && i === n % k, after = i === (n + 1) % k; o.light.color.set(next ? 0xffb52e : after ? 0x35d6ff : 0x59605a); o.veil.visible = next; o.veil.material.opacity = 0.1 + Math.sin(now / 180) * 0.05; });
  }
  signs(g, W, H, cam) { const n = this.passed(this.b.me.id); if (n >= this.gates.length * RACE.laps) return; const [x, y, z] = this.gates[n % this.gates.length]; sign(g, W, H, cam, this.b.me, x, y + 2, z, "#ffb52e", "שער"); }
  dots(dot) { const n = this.passed(this.b.me.id), k = this.gates.length; this.gates.forEach(([x, , z], i) => dot(x, z, i === n % k ? "#ffb52e" : "rgba(255,255,255,.4)", i === n % k ? 4.5 : 2.5, i === n % k)); }
  text(rows, i) { const n = this.passed(this.b.me.id), k = this.gates.length; return `מקום ${i + 1} · הקפה ${Math.min(RACE.laps, Math.floor(n / k) + 1)} מתוך ${RACE.laps}`; }
}

class Waves {
  constructor(b) { this.b = b; this.restUntil = 0; }
  get people() { return Math.max(1, this.b.room.host.size | 0); }
  step(dt, now, live) {
    const room = this.b.room, h = room.host; let bots = 0, us = 0; for (const [id, f] of room.fights()) if (id.startsWith("bot")) bots += f.downs; else us += f.downs;
    const w = (this.now = waveOf(bots, this.people)), left = Math.max(0, livesFor(this.people) - us); this.left = left; if (room.isHost && live) { if (h.wave !== w.n || h.lives !== left) { h.wave = w.n; h.lives = left; room.beat(true, now); } }
    if (live && w.n !== this.n) { if (w.n <= WAVES.last) { this.restUntil = now + (this.n ? WAVES.pause : 0); this.b.tell(w.n === WAVES.last ? "הגל האחרון. הענק מגיע!" : `גל ${w.n}`, w.n === WAVES.last ? "siren" : "go", w.n === WAVES.last ? "הענק מגיע" : "גל " + w.n); if (this.n) { room.fight.heal(200); this.b.onCoins(15, "wave"); } } this.n = w.n; }
    for (const a of this.b.actors.values()) a.big = a.id === "bot0" && w.n === WAVES.last ? 1.7 : 1;
  }
  /** Should this creature wait outside? */
  hold(a, now) { const w = this.now; if (!w) return false; const i = +a.id.slice(3), left = w.need - w.got; return now < this.restUntil || i >= crowdOf(w.n) || w.n > WAVES.last || (i >= left && w.n < WAVES.last); }
  /** Sets strength when a creature comes in. */
  arm(a) { const f = a.fight, boss = a.id === "bot0" && this.now?.n === WAVES.last; f.maxHp = boss ? 380 + 60 * this.people : 55 + 8 * (this.now?.n || 1); f.hp = f.maxHp; if (boss) a.gun = a.main = "boom"; }
  get hurt() { return 0.5 + 0.08 * (this.now?.n || 1); }
  order(a) { let best = null, d = 1e9; for (const o of this.b.actors.values()) if (!o.bot && this.b.up(o)) { const q = Math.hypot(o.x - a.body.x, o.z - a.body.z); if (q < d) { d = q; best = o; } } return best && { to: [best.x, best.z], rush: false }; }
  text() { const w = this.now; return !w ? "" : w.n > WAVES.last ? "ניצחתם" : `גל ${w.n} מתוך ${WAVES.last} · נשארו ${w.need - w.got} · חיים ${this.left}`; }
}

class Ladder {
  constructor(b) { this.b = b; }
  gun(id) { return LADDER.guns[rungOf(this.kills?.get(id) || 0)]; }
  step(dt, now) {
    if (now < (this.next || 0)) return; this.next = now + 120; this.kills = new Map(this.b.room.score().map((r) => [r.id, r.kills])); const me = this.b.me, id = this.gun(me.id);
    if (me.arms.held.id !== id) { me.arms = new Arsenal(id); this.b.hold(now); if (this.n !== undefined) this.b.tell(GUNS[id].name + "!", "level", GUNS[id].name); } this.n = this.kills.get(me.id);
    for (const a of this.b.actors.values()) if (a.bot && this.b.room.isHost) { const g = this.gun(a.id); if (a.main !== g) { a.main = a.gun = g; if (a.brain) a.brain.ammo = GUNS[g].ammo; } }
  }
  text(rows, i) { return `מקום ${i + 1} · ${rows[i]?.kills || 0} מתוך ${ladderGoal}`; }
}

export const makeGoal = (b, colors) => (b.room.open ? null : { hill: () => new Hill(b, colors), race: () => new Race(b), waves: () => new Waves(b), gun: () => new Ladder(b), story: () => new Saga(b) }[b.room.cfg.mode]?.() || null);
