// Grenades and special powers: flying, landing, hurting, and how other phones see them.
import * as T from "./lib/three.js?v=12";
import { BLASTS, POWERS, FX, NADE_MS } from "./rules.js?v=12";
import { BALL, fly } from "./physics.js?v=12";
import { makeNade } from "./gear.js?v=12";
import { play } from "../sound.js?v=12";

const v3 = (x, y, z) => new T.Vector3(x, y, z), KINDS = Object.keys(POWERS), cm = (v) => Math.round(v * 100);
let proto;
const ahead = (a) => [-Math.sin(a.yaw), -Math.cos(a.yaw)];

export class Moves {
  constructor(battle) { this.b = battle; this.nades = []; this.out = []; this.shown = []; }

  // ---------- grenades ----------
  launch(a, p, v, now, mine) { const m = (proto ||= makeNade()).clone(); m.position.copy(p); this.b.things.add(m); this.nades.push({ a, p, v, m, mine, rest: 0, until: now + NADE_MS + (mine ? 0 : 900) }); a.beast.toss = 1; play("throw", this.b.near(a)); }
  /** v: speed in every direction. */
  toss(a, v, now, hurt = 1) {
    const [x, z] = ahead(a), w = this.b.world.ray(a.x, a.y + 1.5, a.z, x, 0, z, 0.6).t, p = v3(a.x + x * (w - 0.15), a.y + 1.5, a.z + z * (w - 0.15));
    this.launch(a, p, v.clone(), now, true); this.nades.at(-1).hurt = hurt; a.hideUntil = 0; this.out.push([a.me ? 0 : a.id, ...[p, v].flatMap((q) => [cm(q.x), cm(q.y), cm(q.z)])]);
  }
  remove(n) { this.nades.splice(this.nades.indexOf(n), 1); n.m.removeFromParent(); }
  update(dt, now) {
    for (const n of [...this.nades]) {
      n.rest += dt; let bang = now >= n.until;
      for (; n.rest >= BALL.step && !bang; n.rest -= BALL.step) { if (fly(this.b.world, n)) play("bounce", 1 / (1 + n.p.distanceTo(v3(this.b.me.x, this.b.me.y, this.b.me.z)) * 0.15)); if (n.mine) for (const o of this.b.actors.values()) if (this.b.foe(n.a, o) && this.b.up(o) && Math.hypot(o.x - n.p.x, o.z - n.p.z) < 0.55 && n.p.y > o.y - 0.1 && n.p.y < o.y + 1.9) bang = true; }
      n.m.position.copy(n.p); n.m.rotation.x += dt * n.v.length(); if (Math.random() < 0.3) this.b.fx.spray(n.p, BLASTS[1].color, 1, 0.6);
      if (bang) { this.remove(n); if (n.mine) this.b.explode(n.p, n.a, n.hurt, now, 1); }
    }
  }
  /** Another phone says a grenade went off here. */
  gone(at) { const n = this.nades.filter((q) => !q.mine).sort((p, q) => p.p.distanceTo(at) - q.p.distanceTo(at))[0]; if (n) this.remove(n); }

  // ---------- special powers ----------
  /** Returns false when there is nobody to strike, so the power is kept. */
  use(a, now, hurt = 1) {
    const P = POWERS[a.kind], [x, z] = ahead(a), b = a.body; a.beast.kick = 2.2; a.hideUntil = 0;
    if (P.way === "bolts") {
      const list = [...this.b.actors.values()].filter((o) => this.b.foe(a, o) && this.b.up(o)).map((o) => [Math.hypot(o.x - a.x, o.z - a.z), o]).filter(([d, o]) => d < P.reach && this.b.world.sees([a.x, a.y + 1.5, a.z], [o.x, o.y + 1.2, o.z])).sort((p, q) => p[0] - q[0]).slice(0, 3).map((q) => q[1]);
      if (!list.length) return false; this.tell(a, list.map((o) => v3(o.x, o.y + 1.1, o.z))); for (const o of list) this.b.strike(a, o, P.damage * hurt, now, P.fx, true);
    } else if (P.way === "dash") { a.dash = { x, z, left: 8.7, hit: new Set(), hurt }; this.tell(a); }
    else if (P.way === "leap") { b.vy = 8.6; b.air = true; a.dash = { x, z, left: 9, hit: null, slam: true, hurt }; play("jump", this.b.near(a)); }
    else { this.tell(a); this.around(a, P, now, hurt); }
    a.charge = 0; return true;
  }
  around(a, P, now, hurt) { for (const o of this.b.actors.values()) { if (!this.b.foe(a, o) || !this.b.up(o)) continue; const d = Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z); if (d < P.reach && (d < 1.5 || this.b.world.sees([a.x, a.y + 1.3, a.z], [o.x, o.y + 1.2, o.z]))) this.b.strike(a, o, P.damage * (1 - (d / P.reach) * 0.4) * hurt, now, P.fx, true); } }
  /** Moves a fighter who is in the middle of a dash or a leap. */
  carry(a, dt, now) {
    const q = a.dash, b = a.body, P = POWERS[a.kind]; if (!q) return;
    { let go = Math.min(q.left, (q.slam ? 10 : 38) * dt); q.left -= go; while (go > 0) { const s = Math.min(0.25, go); go -= s; this.b.world.move(b, q.x * s, q.z * s, 0); if (q.hit) for (const o of this.b.actors.values()) if (!q.hit.has(o.id) && this.b.foe(a, o) && this.b.up(o) && Math.hypot(o.x - b.x, o.z - b.z) < P.reach && Math.abs(o.y - b.y) < 1.6) { q.hit.add(o.id); this.b.strike(a, o, P.damage * q.hurt, now, P.fx, true); } } }
    if (q.slam ? !b.air : q.left <= 0) { a.dash = null; a.x = b.x; a.z = b.z; if (q.slam) { a.y = b.y; this.tell(a); this.around(a, P, now, q.hurt); } else { a.hideUntil = now + 2600; this.tell(a); } }
  }
  tell(a, ends = []) { const at = v3(a.body.x, a.y, a.body.z); this.show(a.kind, at, ends); this.shown.push([KINDS.indexOf(a.kind), ...[at, ...ends].flatMap((q) => [cm(q.x), cm(q.y), cm(q.z)])]); }
  show(kind, at, ends) {
    const P = POWERS[kind], fx = this.b.fx, me = this.b.me, near = Math.hypot(at.x - me.x, at.z - me.z), mid = at.clone().setY(at.y + 1); play(P.sound, 1 / (1 + near * 0.08)); this.b.shake = Math.max(this.b.shake, 0.7 / (1 + near * 0.25)); fx.flash(mid, P.color, 3, 0.25);
    if (P.way === "bolts") for (const e of ends) { let from = mid.clone(); for (let i = 1; i <= 5; i++) { const to = mid.clone().lerp(e, i / 5); if (i < 5) to.add(v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.9)); fx.beam(from, to, P.color, 0.05, 0.35); from = to; } fx.flash(e, P.color, 2, 0.25); fx.spray(e, P.color, 18, 5); }
    else if (P.way === "dash") { fx.ring(mid, P.color, 1.6, 0.4); fx.spray(mid, P.color, 40, 5); }
    else { fx.ring(mid, P.color, P.reach, 0.6); for (let i = 0; i < 28; i++) { const k = (i / 28) * Math.PI * 2; fx.spray(v3(at.x + Math.cos(k) * P.reach * 0.5, at.y + 0.3, at.z + Math.sin(k) * P.reach * 0.5), P.color, 3, 4.5, [Math.cos(k), 0.3, Math.sin(k)]); } }
  }

  // ---------- to and from other phones ----------
  receive(m, now) {
    const good = (l) => Array.isArray(l) && l.every((v, i) => (i === 0 && typeof v === "string") || Number.isFinite(v)), at = (l, i) => v3(l[i] / 100, l[i + 1] / 100, l[i + 2] / 100);
    for (const g of (Array.isArray(m.g) ? m.g : []).slice(0, 8)) { const a = good(g) && g.length === 7 && this.b.actors.get(g[0] === 0 ? m.from : String(g[0])); if (a && !a.me && this.nades.length < 24) { const v = at(g, 4); v.clampLength(0, 30); this.launch(a, at(g, 1), v, now, false); } }
    for (const w of (Array.isArray(m.w) ? m.w : []).slice(0, 8)) if (good(w) && KINDS[w[0]] && w.length % 3 === 1 && w.length > 3) { const ends = []; for (let i = 4; i < Math.min(w.length, 13); i += 3) ends.push(at(w, i)); this.show(KINDS[w[0]], at(w, 1), ends); }
  }
}
export const slowed = (a, now) => (now < (a.slowUntil || 0) ? 0.42 : 1);
/** What a power leaves behind on whoever was hit. */
export function touch(a, fx, now) { if (fx === FX.freeze) a.slowUntil = now + 2800; if (fx === FX.blind) { a.blindUntil = now + 2600; if (a.brain) { a.brain.target = null; a.brain.look = 1800; } } }
