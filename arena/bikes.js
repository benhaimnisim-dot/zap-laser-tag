// Motorcycles: how they look, how they drive, and who sits on them.
import * as T from "./lib/three.js?v=14";
import { Builder } from "./build.js?v=14";
import { BIKES } from "./rules.js?v=14";
import { DARK, STEEL, rbox, tube, ring, ball, sweep, finish } from "./gear.js?v=14";
import { play, engine } from "../sound.js?v=14";

const H = Math.PI / 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), WHEEL = 0.36, BASE = 0.72;
export const RIDE = { battle: 12, open: 19, hop: 5.4, reach: 2.1, r: 0.5 };

/** A motorcycle looking along -z, its wheels on the ground at y = 0. */
export function makeBike(id) {
  const s = BIKES[id] || BIKES.street, g = new T.Group(), b = new Builder(), c = s.color, light = s.glow, off = s.way === "off", long = s.way === "long";
  b.add("flat", DARK, rbox(0.24, 0.3, 0.52, 0.05), 0, 0.46, 0.02); for (let i = 0; i < 4; i++) b.add("flat", STEEL, rbox(0.27, 0.022, 0.34, 0.01), 0, 0.38 + i * 0.05, -0.04); // engine
  b.add("flat", c, ball(0.2, 22, 16), 0, 0.8, -0.2, 0.12, 0, 0, [0.95, 0.72, 1.55]); b.add("flat", 0x16181a, rbox(0.25, 0.09, 0.56, 0.04), 0, long ? 0.72 : 0.79, 0.32, long ? 0 : -0.1); // tank and seat
  b.add("flat", c, sweep((t) => [0, 0.78 + t * (long ? -0.02 : 0.16), 0.5 + t * 0.32], (t) => 0.105 * (1 - t * 0.6), 8, 10)); b.add("glow", 0xff3a2a, rbox(0.12, 0.03, 0.02, 0.006), 0, long ? 0.77 : 0.93, 0.83);
  for (const k of [-1, 1]) {
    b.add("flat", STEEL, tube(0.026, 0.026, long ? 1 : 0.86, 10), k * 0.1, 0.68, -(BASE - 0.13) - (long ? 0.09 : 0), long ? -0.52 : -0.36); b.add("flat", 0x3a3f42, rbox(0.045, 0.07, 0.62, 0.02), k * 0.11, 0.4, 0.44, -0.08); // fork and swing arm
    b.add("flat", 0xa9b0b4, tube(0.04, 0.055, 0.66, 14).rotateX(H), k * 0.19, 0.3 + (off ? 0.3 : 0), 0.5, -0.12); b.add("flat", DARK, tube(0.045, 0.045, 0.03, 14).rotateX(H), k * 0.19, 0.34 + (off ? 0.3 : 0), 0.83, -0.12); // exhaust
    b.add("flat", DARK, sweep((t) => [k * (0.05 + t * 0.3), 1.06 + (long ? 0.14 : 0) + Math.sin(t * 2.4) * 0.05, -0.47 + t * 0.14], () => 0.016, 8, 8)); b.add("flat", 0x111213, tube(0.024, 0.024, 0.12, 12).rotateZ(H), k * 0.35, 1.08 + (long ? 0.14 : 0), -0.34); // handlebar
    b.add("glow", light, rbox(0.008, 0.03, 0.5, 0.003), k * 0.128, 0.6, 0.04); if (!off && !long) b.add("flat", c, rbox(0.03, 0.34, 0.5, 0.014), k * 0.155, 0.56, -0.26, 0.25, 0, 0);
  }
  if (off) { b.add("flat", c, rbox(0.17, 0.03, 0.62, 0.012), 0, 0.98, -0.74, 0.14); b.add("glow", light, ball(0.07, 14, 10), 0, 0.95, -0.58, 0, 0, 0, [1.2, 1, 0.5]); }
  else { b.add("flat", c, ball(0.17, 20, 14), 0, 0.92, -0.52, 0, 0, 0, [1, 1.1, 0.85]); b.add("glow", 0xfff3d0, ball(0.085, 16, 10), 0, 0.9, -0.645, 0, 0, 0, [1.25, 0.75, 0.4]); b.add("flat", 0x20282c, rbox(0.2, 0.16, 0.02, 0.01), 0, 1.09, -0.5, -0.65); }
  const body = finish(b); g.add(body); g.userData.wheels = [-BASE - (long ? 0.14 : 0), BASE].map((z) => {
    const w = new Builder(); w.add("flat", 0x131414, ring(WHEEL - 0.085, 0.085, 30).rotateY(H)); w.add("glow", light, ring(WHEEL - 0.17, 0.011, 30).rotateY(H)); w.add("flat", STEEL, tube(0.055, 0.055, 0.17, 14).rotateZ(H)); for (let i = 0; i < 5; i++) w.add("flat", 0x4d5458, rbox(0.04, 0.4, 0.035, 0.01), 0, 0, 0, (i * Math.PI) / 5);
    if (off) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; w.add("flat", 0x0d0d0d, rbox(0.15, 0.04, 0.05, 0.008), 0, Math.cos(a) * WHEEL, Math.sin(a) * WHEEL, a); }
    const m = finish(w); m.position.set(0, WHEEL, z); g.add(m); return m;
  });
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}

export class Bikes {
  /** spots: [[x, z, yaw]]. The same list on every phone. */
  constructor(battle, spots) { this.b = battle; this.list = spots.map(([x, z, yaw], i) => { const y = battle.world.floor(x, z, battle.world.height(x, z) + 0.5); return { i, x, y, z, yaw, speed: 0, spin: 0, lean: 0, tilt: 0, rider: null, skin: null, m: null }; }); this.top = battle.room.open || battle.race ? RIDE.open : RIDE.battle; }
  /** Two for each side of a battle map; in the valley some at home and one in every camp. */
  static spotsFor(map) {
    const w = map.world, out = [], put = (x, z, yaw) => { const c = w.nearestOpen(w.cellOf(x, z)); if (c >= 0) { const [u, v] = w.cellAt(c % w.n, (c / w.n) | 0); if (!out.some(([a, b]) => Math.hypot(a - u, b - v) < 1.6)) out.push([u, v, yaw]); } };
    if (map.camps.length) { for (const [x, z] of [[5, 8], [7.5, 8], [-7, 6]]) put(x, z, 0); for (const [x, z] of map.camps) put(x + 3, z + 3, 0); return out; } for (const side of map.spawns.slice(0, 2)) for (const [x, z] of side.slice(2, 4)) put(x * 0.92 + 1.6, z * 0.92, Math.atan2(x, z)); return out;
  }
  dress(k, skin) { if (k.skin === skin) return; k.skin = skin; if (k.m) { k.m.traverse((o) => o.geometry?.dispose()); k.m.removeFromParent(); } k.m = makeBike(skin); k.m.rotation.order = "YXZ"; this.b.things.add(k.m); }
  free(k) { return ![...this.b.actors.values()].some((a) => a.ride === k && this.b.up(a)); }
  near(a) { let best = null, d = RIDE.reach; for (const k of this.list) { const q = Math.hypot(k.x - a.x, k.z - a.z); if (q < d && Math.abs(k.y - a.y) < 1.4 && this.free(k)) { d = q; best = k; } } return best; }
  mount(a, k) { a.ride = k; k.speed = 0; a.body.x = k.x; a.body.z = k.z; a.body.y = Math.max(a.body.y, k.y); a.body.r = RIDE.r; if (a.me) play("engine"); }
  leave(a) { const k = a.ride; if (!k) return; a.ride = null; k.speed = 0; a.body.r = 0.34; if (a.me) { engine(null); } }
  /** One moment of driving towards (x, z), a direction whose length is how hard the rider pushes. */
  drive(a, x, z, dt, now, slow = 1) {
    const k = a.ride, b = a.body, push = Math.min(1, Math.hypot(x, z)), fast = now < (a.nitroUntil || 0) ? 1.5 : 1, top = this.top * slow * fast; let want = 0;
    if (push > 0.12) { const d = wrap(Math.atan2(-x, -z) - k.yaw), turn = (3.9 - Math.min(2, Math.abs(k.speed) * 0.09)) * dt; if (Math.abs(d) > 2.3 && k.speed < 3) want = -4 * push; else { k.yaw = wrap(k.yaw + Math.max(-turn, Math.min(turn, d))); want = top * push * (1 - Math.min(0.62, Math.abs(d) * 0.42)); } k.steer = Math.max(-1, Math.min(1, d)); } else k.steer = 0;
    const rate = (want > k.speed ? (fast > 1 ? 26 : 10) : push > 0.12 ? 15 : 9) * dt; k.speed += Math.max(-rate, Math.min(rate, want - k.speed)); let go = Math.abs(k.speed) * dt, way = Math.sign(k.speed), sx = -Math.sin(k.yaw) * way, sz = -Math.cos(k.yaw) * way, x0 = b.x, z0 = b.z; const steps = Math.max(1, Math.ceil(go / 0.25));
    for (let i = 0; i < steps; i++) this.b.world.move(b, (sx * go) / steps, (sz * go) / steps, dt / steps); const got = Math.hypot(b.x - x0, b.z - z0); if (go > 0.02 && got < go * 0.55) { if (Math.abs(k.speed) > 6 && a.me) { play("explode", 0.25); this.b.shake = Math.max(this.b.shake, 0.35); } k.speed *= Math.max(0.25, got / go); }
    if (Math.abs(k.speed) > 7) for (const o of this.b.actors.values()) if (this.b.foe(a, o) && this.b.up(o) && Math.hypot(o.x - b.x, o.z - b.z) < 1.25 && Math.abs(o.y - b.y) < 1.5 && now > (o.rammedAt || 0)) { o.rammedAt = now + 1300; this.b.strike(a, o, o.ride ? 22 : 55, now, 0, true); play("explode", 0.3); k.speed *= 0.65; }
    if (a.me) { a.driven = (a.driven || 0) + got; engine(Math.min(1.3, Math.abs(k.speed) / this.top)); }
  }
  update(dt) {
    for (const k of this.list) {
      if (this.b.race && k.m) k.m.visible = !!k.rider; const a = [...this.b.actors.values()].filter((q) => q.ride === k && this.b.up(q)).sort((p, q) => (p.id < q.id ? -1 : 1))[0]; k.rider = a || null; if (this.b.race && !a) { if (k.m) k.m.visible = false; continue; } this.dress(k, a?.bikeSkin || k.skin || this.b.map.bikeSkins?.[k.i] || "street");
      if (a) { if (!this.b.mine(a)) { const v = a.speedRaw || 0; k.speed = v; k.yaw = a.heading; } k.x = a.x; k.y = a.y; k.z = a.z; } else if (!k.rider) { const floor = this.b.world.floor(k.x, k.z, k.y + 0.4); k.y = Math.max(floor, k.y - dt * 9); k.speed = 0; }
      const w = this.b.world, s = Math.sin(k.yaw), c = Math.cos(k.yaw), hi = (d) => w.floor(k.x - s * d, k.z - c * d, k.y + 0.6), air = a?.flags & 1, tilt = air ? 0.12 : Math.max(-0.6, Math.min(0.6, Math.atan2(hi(0.7) - hi(-0.7), 1.4))), e = Math.min(1, dt * 9); k.tilt += (tilt - k.tilt) * e; k.turnRate = wrap(k.yaw - (k.was ?? k.yaw)) / Math.max(dt, 0.001); k.was = k.yaw;
      const lean = a ? Math.max(-0.5, Math.min(0.5, k.turnRate * Math.abs(k.speed) * 0.024)) : 0.14; k.lean += (lean - k.lean) * e; k.spin -= (k.speed * dt) / WHEEL; k.m.position.set(k.x, k.y, k.z); k.m.rotation.set(k.tilt, k.yaw, k.lean); for (const m of k.m.userData.wheels) m.rotation.x = k.spin;
      if (a && Math.abs(k.speed) > this.top * 1.1 && Math.random() < 0.7) this.b.fx.spray(new T.Vector3(k.x + s * 0.95, k.y + 0.4, k.z + c * 0.95), BIKES[k.skin].glow, 2, 1.5, [s, 0.2, c]); else if (a && Math.abs(k.speed) > 6 && !air && Math.random() < 0.25) this.b.fx.dust?.(k.x + s * 0.8, k.y + 0.1, k.z + c * 0.8);
    }
  }
}
