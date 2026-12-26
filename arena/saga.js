// One mission of the story while it is played: its places, its radio, and when each step is done.
import * as clock from "./clock.js?v=15";
import * as T from "./lib/three.js?v=15";
import { LIVES, VOICES, comesOut } from "./story.js?v=15";
import { GATES } from "./modes.js?v=15";
import { seeded } from "./build.js?v=15";
import { sign } from "./flags.js?v=15";

const LIGHT = 0x2ff5e0, glow = (color, o) => new T.MeshBasicMaterial({ color, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });
const WORD = { go: "לכאן", hold: "לעיגול", free: "הכלוב", pick: "רסיס", ride: "שער" };

export class Saga {
  constructor(b) {
    this.b = b; this.m = b.room.story; this.at = -1; this.falls = 0; this.lives = LIVES; this.lines = []; this.extra = 0; this.rand = seeded(this.m.id.charCodeAt(0) * 97 + this.m.id.charCodeAt(1)); this.last = b.map.spawns[0][0]; this.free = !!this.m.pal; this.start = 0; this.quiet = true;
    const g = (this.g = new T.Group()), R = 3; b.things.add(g); this.ring = new T.Mesh(new T.TorusGeometry(R, 0.07, 8, 64).rotateX(Math.PI / 2), glow(LIGHT, 0.9)); this.ring.position.y = 0.08; this.wall = new T.Mesh(new T.CylinderGeometry(R, R, 1.4, 48, 1, true), glow(LIGHT, 0.14)); this.wall.position.y = 0.75; this.pillar = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 26, 16, 1, true), glow(LIGHT, 0.16)); this.pillar.position.y = 13;
    this.core = new T.Group(); this.core.add(new T.Mesh(new T.IcosahedronGeometry(0.34), new T.MeshBasicMaterial({ color: 0xbffff6, toneMapped: false })), new T.Mesh(new T.IcosahedronGeometry(0.62), glow(LIGHT, 0.35))); this.core.position.y = 1.15;
    this.gate = new T.Group(); const post = new T.CylinderGeometry(0.16, 0.2, 5, 10), dark = new T.MeshLambertMaterial({ color: 0x8a8f92 }); for (const s of [-1, 1]) { const p = new T.Mesh(post, dark); p.position.set(s * 4.6, 2.2, 0); this.gate.add(p); } const bar = new T.Mesh(new T.BoxGeometry(9.2, 0.5, 0.2), new T.MeshBasicMaterial({ color: 0xffb52e })), veil = new T.Mesh(new T.PlaneGeometry(9, 4.4), glow(0xffb52e, 0.12)); bar.position.y = 4.6; veil.position.y = 2.3; this.gate.add(bar, veil);
    this.cage = new T.Group(); const rod = new T.CylinderGeometry(0.045, 0.045, 2.6, 8), iron = new T.MeshLambertMaterial({ color: 0x50565c }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, p = new T.Mesh(rod, iron); p.position.set(Math.cos(a) * 1.05, 1.3, Math.sin(a) * 1.05); this.cage.add(p); } for (const y of [0.06, 2.6]) { const p = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 0.1, 24), iron); p.position.y = y; this.cage.add(p); }
    g.add(this.ring, this.wall, this.pillar, this.core, this.gate, this.cage); g.visible = false; this.cage.visible = false; for (const p of [this.gate, this.cage]) p.traverse((o) => { o.castShadow = true; });
  }
  get step_() { return this.m.steps[this.at]; }
  get secs() { return this.start ? ((this.ended || clock.now()) - this.start) / 1000 : 0; }
  downs() { let n = 0; for (const [id, f] of this.b.room.fights()) if (id.startsWith("bot") && !(this.m.boss && id === "bot0")) n += f.downs; return n; }

  // ---------- places ----------
  /** An open place at a good walking distance from the last one, the same every time this mission is played. */
  pickPlace() {
    const w = this.b.world, [lx, lz] = this.last, far = this.b.room.map === "valley", lo = far ? 20 : 13, hi = far ? 38 : 28; let best = null, bs = -1;
    for (let i = 0; i < 260 && bs < 12; i++) { const [x, z] = w.randomOpen(this.rand), d = Math.hypot(x - lx, z - lz); if (d < lo || d > hi || Math.hypot(x, z) > w.half * 0.8 || w.height(x, z) > (far ? 99 : 1.2)) continue; let free = 0; for (let k = 0; k < 12; k++) { const a = k * 0.5236, r = k % 2 ? 2.8 : 1.5; free += w.open[w.cellOf(x + Math.cos(a) * r, z + Math.sin(a) * r)] ? 1 : 0; } if (free > bs && w.path(lx, lz, x, z).length) { best = [x, z]; bs = free; } }
    const [x, z] = best || this.last; return this.put(x, z);
  }
  put(x, z) { return [x, this.b.world.floor(x, z, this.b.world.height(x, z) + 0.5), z]; }
  gateAt(i) { const w = this.b.world, [x, z] = GATES[i % GATES.length], c = w.nearestOpen(w.cellOf(x, z)); return this.put(...w.cellAt(c % w.n, (c / w.n) | 0)); }
  show(kind) { const p = this.place, circle = ["go", "hold", "free"].includes(kind); this.g.visible = !!p; if (!p) return; this.g.position.set(...p); this.ring.visible = this.wall.visible = circle; this.pillar.visible = kind !== "ride"; this.core.visible = kind === "pick"; this.gate.visible = kind === "ride"; this.cage.visible = kind === "free"; }
  begin(now) {
    const s = this.m.steps[++this.at]; this.base = this.downs(); this.got = 0; this.time = 0; this.extra = 0; this.stepAt = now; this.place = null; if (s.say) this.lines.push(...s.say);
    if (["go", "hold", "free", "pick"].includes(s.do)) this.place = this.pickPlace(); if (s.do === "ride") this.saddle(now); this.show(s.do); if (this.at) this.b.sound("level"); else this.next = now + 600;
  }
  /** To the start of the ride, on a motorcycle. */
  saddle(now) { const b = this.b, me = b.me, from = this.gateAt(GATES.length - 1), to = this.gateAt(0), k = b.bikes.list.find((o) => !o.rider) || b.bikes.list[0], yaw = Math.atan2(from[0] - to[0], from[2] - to[2]); if (me.ride) b.bikes.leave(me); this.got = 0; this.limit = now + this.step_.secs * 1000; this.place = to; me.body.x = me.x = k.x = from[0]; me.body.z = me.z = k.z = from[2]; me.body.y = me.y = k.y = from[1]; me.lastX = me.x; me.lastZ = me.z; k.yaw = k.was = b.view.yaw = me.yaw = yaw; b.bikes.mount(me, k); this.last = [from[0], from[2]]; this.show("ride"); }

  // ---------- every picture ----------
  step(dt, now, live) {
    const b = this.b, room = b.room, me = b.me; this.radio(now); if (!live) { if (now < b.startAt) return; if (!this.ended) this.ended = now; return; } if (this.ended) { if (now > this.ended + (this.won ? this.tail : 1500)) room.host.story = this.won ? "won" : "lost"; return; }
    if (this.at < 0) { this.start = now; this.begin(now); } const s = this.step_, up = room.fight.hp > 0;
    if (room.fight.downs > this.falls) { this.falls = room.fight.downs; if (this.loseLife(now)) return; }
    for (const a of b.actors.values()) if (a.bot) { const f = room.botFights.get(a.id); a.big = this.m.boss && a.id === "bot0" ? this.m.boss.big : 1; if (f && f.downs > (a.fell || 0)) { a.fell = f.downs; a.outAt = now + (s.do === "beat" ? 1200 : 6500); } }
    const p = this.place, near = p && up && Math.hypot(me.x - p[0], me.z - p[2]) < (s.do === "pick" ? 1.4 : s.do === "ride" ? 7 : 3) && Math.abs(me.y - p[1]) < 3; let done = false;
    this.core.rotation.y += dt * 1.6; this.core.position.y = 1.15 + Math.sin(now / 420) * 0.12; this.wall.material.opacity = (near ? 0.26 : 0.13) + Math.sin(now / 260) * 0.04;
    if (s.do === "go") done = near;
    if (s.do === "beat") { this.got = this.downs() - this.base; done = this.got >= s.n; }
    if (s.do === "pick" && near) { this.got++; b.sound("coin"); b.fx.spray(new T.Vector3(p[0], p[1] + 1.1, p[2]), LIGHT, 40, 5); b.say(`${this.got} מתוך ${s.n}`, 1000); room.fight.heal(20); this.last = [p[0], p[2]]; if (this.got >= s.n) done = true; else { this.place = this.pickPlace(); this.show("pick"); } }
    if (s.do === "hold" || s.do === "free") { if (near) this.time += dt; done = this.time >= s.secs; }
    if (s.do === "ride") { if (near) { this.got++; b.sound("coin"); this.last = [p[0], p[2]]; if (this.got >= s.gates) done = true; else { this.place = this.gateAt(this.got); this.show("ride"); } } else if (now > this.limit) { b.tell("הזמן נגמר!", "lose", "הזמן נגמר"); if (this.loseLife(now)) return; this.saddle(now); } const q = this.gateAt((this.got + GATES.length - 1) % GATES.length); this.gate.rotation.y = Math.atan2(p[0] - q[0], p[2] - q[2]); }
    if (s.do === "boss") { const f = room.botFights.get("bot0"), a = b.actors.get("bot0"); if (f && a) { a.charge = Math.min(1, a.charge + dt / 11); const k = f.hp / f.maxHp, stage = k < 0.33 ? 2 : k < 0.66 ? 1 : 0; if (f.hp > 0 && a.y > -40 && stage > this.extra) { this.extra = stage; b.tell("תגבורת!", "siren", "תגבורת"); } done = f.downs > 0; if (done) { b.explode(new T.Vector3(a.x, a.y + 1, a.z), me, 0, now, 1); b.shake = 1; } } }
    if (done) this.finish(s, now);
  }
  /** True when that was the last one. */
  loseLife(now) { this.lives--; if (this.lives > 0) return false; this.ended = now; this.won = false; this.lines = [["nona", "לא נורא, קרה גם לי. ננסה שוב."]]; this.next = 0; return true; }
  finish(s, now) {
    if (s.do === "free") { this.free = true; this.cage.visible = false; } if (this.place) this.last = [this.place[0], this.place[2]]; if (s.end) { this.lines = [...s.end]; this.next = 0; } this.b.room.fight.heal(35);
    if (this.at + 1 < this.m.steps.length) return this.begin(now); this.ended = now; this.won = true; this.g.visible = false; this.tail = s.end ? 2600 + s.end.reduce((n, l) => n + wait(l[1]), 0) : 1400; this.b.tell("המשימה הושלמה!", "win", "המשימה הושלמה");
  }
  /** One line at a time, with the speaker's face. */
  radio(now) {
    const box = this.b.hud.radio; if (!box || now < (this.next || 0)) return; const l = this.lines.shift(); box.hidden = !l; if (!l) { this.next = now + 200; return; } const who = VOICES[l[0]]; box.children[0].src = `art/${who.face}.webp`; box.children[1].firstChild.textContent = who.name; box.children[1].lastChild.textContent = l[1]; this.b.sound("beep"); this.next = now + wait(l[1]);
  }

  // ---------- the creatures ----------
  /** true: stays out. "still": stands in the cage. */
  hold(a, now) {
    if (a.id === "pal0") { a.caged = !this.free; if (this.free) return false; const p = this.step_?.do === "free" && this.place; if (!p) return true; const b = a.body; a.x = b.x = p[0]; a.z = b.z = p[2]; a.y = b.y = p[1] + 0.1; a.flags = 0; a.yaw = Math.atan2(p[0] - this.b.me.x, p[2] - this.b.me.z); return "still"; }
    return this.at < 0 || !!this.ended || now < (a.outAt || 0) || !comesOut(this.m, this.step_, +a.id.slice(3), this.step_.do === "boss" ? this.b.room.botFights.get("bot0")?.downs || 0 : this.got, this.extra);
  }
  arm(a) { const f = a.fight, boss = this.m.boss && a.id === "bot0"; f.maxHp = boss ? this.m.boss.hp : a.id === "pal0" ? 130 : 50 + this.m.chapter.id * 8; f.hp = f.maxHp; if (boss) a.gun = a.main = this.m.boss.gun; }
  get hurt() { return this.m.chapter.hurt; }
  order(a, i) { const me = this.b.me, d = Math.hypot(me.x - a.body.x, me.z - a.body.z); if (a.id === "pal0") return { to: [me.x + Math.cos(me.yaw) * 2.2, me.z - Math.sin(me.yaw) * 2.2], rush: d > 13 }; const p = this.place; return p && i % 2 && this.step_.do !== "ride" ? { to: [p[0] + Math.sin(i * 2.1) * 2.6, p[2] + Math.cos(i * 2.1) * 2.6], rush: false } : { to: [me.x, me.z], rush: false }; }
  /** Where somebody comes in: I at the last place reached, the others out of my sight but not far. */
  home(a) {
    if (a.me) return this.at < 0 ? null : this.last; const w = this.b.world, me = this.b.me, eye = [me.x, me.y + 1.5, me.z], pal = a.id === "pal0"; if (pal && this.cagedAt === undefined && this.place) { this.cagedAt = 1; if (!this.m.pal) return [this.place[0], this.place[2]]; }
    for (let i = 0; i < 90; i++) { const [x, z] = w.randomOpen(), d = Math.hypot(x - me.x, z - me.z); if (pal ? d < 8 && d > 2 : d > 14 && d < 30 && (i > 60 || !w.sees(eye, [x, w.height(x, z) + 1.4, z]))) return [x, z]; } return null;
  }
  signs(g, W, H, cam) {
    const s = this.step_, me = this.b.me; if (!s || this.ended) return; if (s.do === "boss") { const a = this.b.actors.get("bot0"); if (a && this.b.up(a)) sign(g, W, H, cam, me, a.x, a.y + 2.6 * a.big, a.z, "#ff5a4a", a.name); return; }
    if (this.place && Math.hypot(me.x - this.place[0], me.z - this.place[2]) > 3) sign(g, W, H, cam, me, this.place[0], this.place[1] + 1.4, this.place[2], s.do === "ride" ? "#ffb52e" : "#2ff5e0", s.word?.[1] || WORD[s.do]);
  }
  dots(dot) { if (this.place && !this.ended) dot(this.place[0], this.place[2], this.step_.do === "ride" ? "#ffb52e" : "#2ff5e0", 5.5, true); const a = this.m.boss && this.b.actors.get("bot0"); if (a && this.b.up(a)) dot(a.x, a.z, "#ff5a4a", 5, true); }
  text() {
    const s = this.step_, life = ` · חיים ${this.lives}`; if (!s) return this.m.name; if (this.ended) return ""; const left = (n) => Math.max(0, Math.ceil(n));
    if (s.do === "boss") { const f = this.b.room.botFights.get("bot0"); return `${VOICES[this.m.boss.who].name} ${f ? Math.ceil((f.hp / f.maxHp) * 100) : 100}%${life}`; }
    return { go: "להגיע לעיגול", beat: s.n - this.got === 1 ? "נשאר יריב אחד" : `נשארו ${s.n - this.got} יריבים`, pick: `${s.word?.[0] || "רסיסים"} ${this.got} מתוך ${s.n}`, hold: `בעיגול עוד ${left(s.secs - this.time)} שניות`, free: `לפתוח את הכלוב, ${left(s.secs - this.time)}`, ride: `שערים ${this.got} מתוך ${s.gates}, ${left((this.limit - clock.now()) / 1000)} שניות` }[s.do] + life;
  }
}
const wait = (t) => 1700 + t.length * 52;
