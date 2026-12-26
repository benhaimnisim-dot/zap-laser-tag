// Animals of the beach. Only for looks: every phone moves its own, and nothing can hit them.
import * as T from "./lib/three.js?v=15";
import { Builder, seeded } from "./build.js?v=15";
import { sweep, ball } from "./gear.js?v=15";
import { play } from "../sound.js?v=15";

const m = new T.Matrix4(), root = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, "YXZ"), v = new T.Vector3(), one = new T.Vector3(), HIDE = new T.Matrix4().makeScale(0, 0, 0);
const cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Many animals of one kind, drawn together part by part. parts: { name: draw(builder) }. */
class Herd {
  /** far: how many metres away they are still worth drawing. */
  constructor(group, n, parts, mat, shadow, far) { this.far = far; this.used = 0; this.slot = -1; this.n = n; this.parts = {}; for (const [name, draw] of Object.entries(parts)) { const b = new Builder(); draw(b); const i = new T.InstancedMesh(b.geometry("a"), mat, n); i.frustumCulled = false; i.castShadow = shadow; for (let k = 0; k < n; k++) i.setMatrixAt(k, HIDE); group.add(i); this.parts[name] = i; } }
  /** Only animals near the camera and in front of it are drawn, so they are packed at the start of the list. */
  begin(eye) { this.eye = eye; this.used = 0; this.slot = -1; }
  end() { for (const p of Object.values(this.parts)) { p.count = this.used; p.visible = this.used > 0; } }
  /** Where the next animal stands; its parts are placed from here. */
  at(x, y, z, yaw, pitch = 0, roll = 0, s = 1) {
    const o = this.eye, dx = o ? x - o.x : 0, dz = o ? z - o.z : 0; this.slot = o && (dx * dx + dz * dz > this.far * this.far || dx * o.dx + dz * o.dz < -3) ? -1 : this.used++; if (this.slot < 0) return;
    root.compose(v.set(x, y, z), q.setFromEuler(e.set(pitch, yaw, roll)), one.setScalar(s)); }
  part(name, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (this.slot < 0) return; m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one.setScalar(1)).premultiply(root); this.parts[name].setMatrixAt(this.slot, m); this.parts[name].instanceMatrix.needsUpdate = true; }
  /** Takes back the animal that was just placed. */
  hide() { if (this.slot >= 0) this.used--; this.slot = -1; }
}
/** A wing with separate tip feathers, reaching to one side. bands: colours from the shoulder to the tip. */
const wing = (b, s, len, wide, bands) => { for (let i = 0; i < bands.length; i++) { const t0 = i / bands.length, t1 = (i + 1.12) / bands.length, g = new T.PlaneGeometry(1, 1, 3, 4).rotateX(-Math.PI / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = t0 + (t1 - t0) * (p.getX(k) + 0.5), u = p.getZ(k); p.setXYZ(k, s * t * len, Math.sin(t * 2.4) * 0.05 * len + (1 - 4 * u * u) * 0.018, (u * wide * (1 - t * t * 0.72)) + t * t * wide * 0.5 - Math.sin(t * 3.1) * wide * 0.28); } g.computeVertexNormals(); const n = g.attributes.normal; for (let k = 0; k < n.count; k++) if (n.getY(k) < 0) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); b.add("a", bands[i], g); } };
const bird = (o) => ({
  body: (b) => { b.add("a", o.body, sweep((t) => [0, Math.sin(t * 3) * 0.02, -0.2 + t * 0.42], (t) => 0.078 * Math.sin(Math.min(1, t * 1.25 + 0.12) * 2.9) ** 0.7 + 0.004, 14, 12)); b.add("a", o.head, ball(0.062, 14, 10), 0, 0.035, -0.22, 0, 0, 0, [0.9, 0.95, 1.1]); for (const s of [-1, 1]) { b.add("a", 0x111111, ball(0.011, 8, 6), s * 0.047, 0.05, -0.245); if (o.cheek) b.add("a", o.cheek, ball(0.036, 10, 8), s * 0.03, 0.03, -0.245, 0, 0, 0, [0.75, 1, 1]); }
    if (o.hook) { b.add("a", o.beak, ball(0.034, 10, 8), 0, 0.028, -0.285, 0.5, 0, 0, [0.62, 1, 0.9]); b.add("a", o.beak, cone(0.02, 0.05).rotateX(Math.PI), 0, -0.004, -0.306); } else b.add("a", o.beak, cone(0.017, 0.085).rotateX(-Math.PI / 2), 0, 0.028, -0.315);
    const l = o.tail || 0.16; for (let i = -1; i < 2; i++) b.add("a", o.tails[i + 1], new T.PlaneGeometry(0.05, l).rotateX(-Math.PI / 2), i * 0.026, 0.005, 0.2 + l / 2, 0, -i * 0.12, 0); for (const s of [-1, 1]) b.add("a", o.beak, new T.CylinderGeometry(0.006, 0.006, 0.12, 5), s * 0.03, -0.11, 0.02, 0.5); },
  left: (b) => wing(b, -1, o.len, o.wide, o.bands), right: (b) => wing(b, 1, o.len, o.wide, o.bands),
});
const PARTS = {
  gull: bird({ body: 0xf6f6f2, head: 0xffffff, beak: 0xf0a52c, tails: [0xffffff, 0xf2f2f2, 0xffffff], len: 0.62, wide: 0.2, bands: [0xeef0f1, 0xb9c2c9, 0xaeb8c0, 0x23272b] }),
  macaw: bird({ body: 0xd9281f, head: 0xe02c20, cheek: 0xf7ecdd, beak: 0x2a2622, hook: true, tail: 0.46, tails: [0x1f5fc4, 0xd9281f, 0x1f5fc4], len: 0.5, wide: 0.2, bands: [0xd9281f, 0xf4c22b, 0x2470d6, 0x1b4aa8] }),
  crab: {
    body: (b) => { b.add("a", 0xe2562e, ball(0.12, 18, 12), 0, 0.09, 0, 0, 0, 0, [1.25, 0.5, 0.9]); b.add("a", 0xf4b48a, ball(0.11, 14, 8), 0, 0.075, 0, 0, 0, 0, [1.2, 0.42, 0.88]); for (const s of [-1, 1]) { b.add("a", 0xe2562e, new T.CylinderGeometry(0.008, 0.01, 0.07, 6), s * 0.045, 0.16, -0.085, 0.2); b.add("a", 0x0e0e10, ball(0.017, 9, 7), s * 0.045, 0.2, -0.095); b.add("a", 0xd9481f, sweep((t) => [s * (0.13 + Math.sin(t * 2.6) * 0.075), 0.09 + t * 0.03, -0.05 - t * 0.14], () => 0.018, 8, 7)); b.add("a", 0xee6a3a, ball(0.05, 12, 9), s * 0.16, 0.125, -0.22, 0, -s * 0.3, 0, [0.72, 0.6, 1.25]); b.add("a", 0xf7d9c0, cone(0.014, 0.06).rotateX(-Math.PI / 2), s * 0.135, 0.13, -0.29); b.add("a", 0xf7d9c0, cone(0.014, 0.06).rotateX(-Math.PI / 2), s * 0.175, 0.13, -0.29); } },
    legsA: (b) => legs(b, 0), legsB: (b) => legs(b, 1),
  },
  turtle: {
    body: (b) => { b.add("a", 0x6f6a3a, ball(0.34, 26, 14, 0, 6.2832, 0, 1.62), 0, 0.09, 0, 0, 0, 0, [0.86, 0.55, 1.08]); b.add("a", 0xd9c98f, ball(0.33, 20, 8, 0, 6.2832, 1.5, 1.64), 0, 0.1, 0, 0, 0, 0, [0.84, 0.2, 1.05]); for (let i = 0; i < 13; i++) { const a = i < 5 ? 0 : (i - 5) * 0.785, r = i < 5 ? 0 : 0.185, x = Math.sin(a) * r * 0.86, z = i < 5 ? -0.22 + i * 0.11 : Math.cos(a) * r * 1.15; b.add("a", i % 2 ? 0x8d7f42 : 0x55582e, ball(0.07, 7, 5), x, 0.09 + 0.187 * Math.sqrt(Math.max(0, 1 - (x / 0.31) ** 2 - (z / 0.39) ** 2)), z, 0, 0, 0, [0.92, 0.2, 0.86]); } b.add("a", 0x8d9a62, sweep((t) => [0, 0.1 + t * 0.05, -0.3 - t * 0.16], () => 0.055, 8, 9)); b.add("a", 0x9aa56c, ball(0.075, 14, 10), 0, 0.16, -0.48, 0, 0, 0, [0.85, 0.85, 1.15]); for (const s of [-1, 1]) b.add("a", 0x101010, ball(0.013, 8, 6), s * 0.055, 0.18, -0.52); },
    left: (b) => flipper(b, -1), right: (b) => flipper(b, 1),
  },
  dolphin: {
    body: (b) => { b.add("a", 0x5d7f96, sweep((t) => [0, Math.sin(t * 3) * 0.05, -0.95 + t * 1.95], (t) => 0.245 * Math.sin(Math.min(1, t * 1.06 + 0.05) * 3.05) ** 0.72 * (1 - t * 0.35) + 0.012, 26, 14)); b.add("a", 0xe6eef0, sweep((t) => [0, -0.055 + Math.sin(t * 3) * 0.03, -0.85 + t * 1.35], (t) => 0.205 * Math.sin(Math.min(1, t + 0.04) * 3) ** 0.75 + 0.006, 20, 12)); b.add("a", 0x587a90, sweep((t) => [0, -0.02, -1.2 + t * 0.35], (t) => 0.03 + t * 0.045, 8, 10)); b.add("a", 0x4e7088, new T.ConeGeometry(0.17, 0.32, 10), 0, 0.31, 0.12, 0.5, 0, 0, [0.2, 1, 1]); for (const s of [-1, 1]) { b.add("a", 0x4e7088, cone(0.1, 0.4, 9).rotateZ(-s * 1.57), s * 0.27, -0.1, -0.35, 0, -s * 0.5, -s * 0.45, [1, 0.35, 1]); b.add("a", 0x4e7088, cone(0.12, 0.42, 9).rotateZ(-s * 1.57), s * 0.17, 0.0, 1.02, 0, -s * 0.55, 0, [1, 0.25, 1]); b.add("a", 0x0d1013, ball(0.02, 8, 6), s * 0.155, 0.04, -0.72); } },
  },
  splash: { body: (b) => { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.25 + (i % 4) * 0.13; b.add("a", 0xffffff, ball(0.07 + (i % 3) * 0.03, 6, 5), Math.cos(a) * r, 0.1 + (i % 5) * 0.12, Math.sin(a) * r); } } },
};
function legs(b, odd) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if ((i + (s > 0)) % 2 === odd) b.add("a", 0xd9502a, sweep((t) => [s * (0.1 + t * 0.15), 0.08 + Math.sin(t * 3.1) * 0.055 - t * 0.08, -0.04 + i * 0.055 + (i - 1) * t * 0.06], (t) => 0.013 * (1 - t * 0.6), 7, 6)); }
function flipper(b, s) { b.add("a", 0x86935a, ball(0.2, 14, 9), s * 0.17, 0, -0.02, 0, s * 0.5, 0, [1, 0.12, 0.42]); }

export class Life {
  constructor({ perches, logs }, { height, inland }) {
    this.group = new T.Group(); this.height = height; this.inland = inland; this.time = 0; const r = (this.rand = seeded(29)), mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const far = { gull: 80, macaw: 45, crab: 20, turtle: 38, dolphin: 95, splash: 95 }, herd = (name, n, shadow = true) => { const h = new Herd(this.group, n, PARTS[name], mat, shadow, far[name]); (this.herds ||= []).push(h); return h; };
    this.gulls = Array.from({ length: 9 }, (_, i) => ({ r: 12 + r() * 26, h: 9 + r() * 9, a: r() * 6.28, w: (0.16 + r() * 0.12) * (i % 2 ? 1 : -1), cx: (r() - 0.5) * 20, cz: (r() - 0.5) * 24, p: r() * 9 })); this.gullHerd = herd("gull", 9, false);
    this.walkers = Array.from({ length: 5 }, (_, i) => { const [x, z] = this.shore(1.6 + r() * 2, i * 1.256 + r()); return { x, z, y: height(x, z), yaw: r() * 6, up: 0, wait: 1 + r() * 4, home: [x, z], p: r() * 9 }; }); this.walkHerd = herd("gull", 5);
    this.parrots = perches.filter((_, i) => i % 5 === 1).slice(0, 5).map(([x, y, z], i) => ({ x, y, z, from: [x, y, z], to: [x, y, z], t: 1, wait: 2 + i * 3 + r() * 6, yaw: r() * 6, p: r() * 9 })); this.perches = perches; this.parrotHerd = herd("macaw", this.parrots.length, false);
    this.crabs = Array.from({ length: 12 }, (_, i) => { const [x, z] = this.shore(1 + r() * 4, i * 0.5236 + r() * 0.4); return { x, z, yaw: r() * 6, go: 0, side: 1, wait: r() * 3, home: [x, z], step: 0 }; }); this.crabHerd = herd("crab", 12, false);
    this.turtles = logs.slice(0, 4).map(([x, z]) => ({ x, z, yaw: r() * 6, wait: r() * 3, step: 0 })); this.turtleHerd = herd("turtle", this.turtles.length);
    this.pod = Array.from({ length: 4 }, (_, i) => ({ d: i * 1.9, off: (i % 2) * 2.4 + i * 0.5 })); this.podHerd = herd("dolphin", 4, false); this.splashes = herd("splash", 4, false); this.podAt = 0; this.cry = 3;
  }
  /** A point at a distance from the waterline, in a direction from the middle. */
  shore(far, a) { let lo = 0, hi = 40; for (let i = 0; i < 14; i++) { const d = (lo + hi) / 2; if (this.inland(Math.cos(a) * d, Math.sin(a) * d) > far) lo = d; else hi = d; } return [Math.cos(a) * lo, Math.sin(a) * lo]; }
  /** people: whoever may frighten the animals, [{ x, z }]. ear: where the player listens from. */
  update(dt, people, ear) {
    for (const h of this.herds) h.begin(this.eye);
    const t = (this.time += dt), near = (x, z, d) => { let best = null, n = d; for (const p of people) { const l = Math.hypot(p.x - x, p.z - z); if (l < n) { n = l; best = p; } } return best; };
    this.gulls.forEach((g, i) => { g.a += g.w * dt; const x = g.cx + Math.cos(g.a) * g.r, z = g.cz + Math.sin(g.a) * g.r, y = g.h + Math.sin(t * 0.5 + g.p) * 1.4, glide = Math.sin(t * 0.45 + g.p) > 0.1, flap = glide ? 0.12 + Math.sin(t * 1.3 + g.p) * 0.05 : Math.sin(t * 8 + g.p) * 0.55; this.gullHerd.at(x, y, z, Math.atan2(Math.sin(g.a), -Math.cos(g.a)) + (g.w > 0 ? Math.PI : 0), 0.04, g.w > 0 ? 0.32 : -0.32, 1.5); this.fly(this.gullHerd, flap); });
    this.walkers.forEach((g, i) => this.walk(g, i, dt, near)); this.parrots.forEach((p, i) => this.parrot(p, i, dt));
    this.crabs.forEach((c, i) => {
      const foe = near(c.x, c.z, 4.2); c.wait -= dt; if (foe && !c.scared) { c.scared = true; const a = Math.atan2(c.x - foe.x, c.z - foe.z); c.yaw = a + Math.PI / 2; c.side = 1; c.go = 2.6; c.wait = 1.1; } else if (c.wait < 0) { c.scared = false; c.go = c.go || foe ? 0 : 0.55; c.wait = c.go ? 0.6 + this.rand() * 1.4 : 0.8 + this.rand() * 3; if (c.go) { const back = Math.hypot(c.x - c.home[0], c.z - c.home[1]) > 3; c.yaw = back ? Math.atan2(c.home[0] - c.x, c.home[1] - c.z) + Math.PI / 2 : this.rand() * 6.28; c.side = back ? -1 : this.rand() < 0.5 ? -1 : 1; } }
      if (c.go) { const nx = c.x + Math.cos(c.yaw) * c.side * c.go * dt, nz = c.z - Math.sin(c.yaw) * c.side * c.go * dt; if (this.inland(nx, nz) > -1.5 && this.inland(nx, nz) < 9) { c.x = nx; c.z = nz; } else c.side *= -1; c.step += c.go * dt * 26; }
      const y = this.height(c.x, c.z); this.crabHerd.at(c.x, y, c.z, c.yaw, 0, Math.sin(c.step) * 0.05, 1.25); const k = c.go ? Math.sin(c.step) * 0.3 : 0; this.crabHerd.part("body", 0, c.go ? Math.abs(Math.sin(c.step)) * 0.012 : 0); this.crabHerd.part("legsA", 0, 0, 0, k, 0, 0); this.crabHerd.part("legsB", 0, 0, 0, -k, 0, 0);
    });
    this.turtles.forEach((o, i) => { o.wait -= dt; if (o.wait < -9) o.wait = 2 + this.rand() * 4; const move = o.wait < 0; if (move) { const x = o.x - Math.sin(o.yaw) * 0.16 * dt, z = o.z - Math.cos(o.yaw) * 0.16 * dt, u = this.inland(x, z); if (u < -5 || u > 5) o.yaw += dt * 0.9; o.yaw += Math.sin(t * 0.2 + i * 2) * dt * 0.12; o.x = x; o.z = z; o.step += dt * 2.4; } const y = Math.max(this.height(o.x, o.z), -0.16), s = Math.sin(o.step); this.turtleHerd.at(o.x, y, o.z, o.yaw, 0, s * 0.03, 1.35); this.turtleHerd.part("body"); this.turtleHerd.part("left", -0.2, 0.07, -0.17, s * 0.25, -s * 0.5, 0.12); this.turtleHerd.part("right", 0.2, 0.07, -0.17, s * 0.25, -s * 0.5, -0.12); });
    // the pod goes around the island, jumping one after another
    this.podAt += dt * 0.052; this.pod.forEach((d, i) => { const a = this.podAt - d.d * 0.045, R = 40 + d.off, x = Math.cos(a) * R, z = Math.sin(a) * R * 1.08, c = ((t * 0.36 - d.d * 0.11) % 1 + 1) % 1, air = c < 0.42 ? c / 0.42 : null, y = air === null ? -1.3 : Math.sin(air * Math.PI) * 1.9 - 0.45; this.podHerd.at(x, y, z, -a - Math.PI, air === null ? 0 : Math.cos(air * Math.PI) * 0.85, 0, 1.25); if (air === null) this.podHerd.hide(); else this.podHerd.part("body"); const wet = air === null ? 9 : air < 0.22 ? air / 0.22 : air > 0.82 ? (air - 0.82) / 0.18 : 9; if (wet <= 1) { this.splashes.at(x, Math.sin(wet * 3.14) * 0.35 - 0.1, z, i, 0, 0, 0.7 + wet * 0.9); this.splashes.part("body"); } });
    for (const h of this.herds) h.end();
    if (ear && (this.cry -= dt) < 0) { this.cry = 5 + Math.random() * 9; play("gull", 0.12 + Math.random() * 0.14); }
  }
  fly(herd, flap) { herd.part("body"); herd.part("left", -0.04, 0.03, -0.03, 0, 0, -flap); herd.part("right", 0.04, 0.03, -0.03, 0, 0, flap); }
  walk(g, i, dt, near) {
    const foe = near(g.x, g.z, 5.5); g.wait -= dt; if (foe && !g.up) { g.up = 0.01; g.yaw = Math.atan2(foe.x - g.x, foe.z - g.z); }
    if (g.up) { g.up += dt; const k = Math.min(1, g.up / 3), back = g.up > 7; g.x -= Math.sin(g.yaw) * dt * 5.5; g.z -= Math.cos(g.yaw) * dt * 5.5; g.yaw += dt * (back ? 0 : 0.75); if (back) { const want = Math.atan2(g.x - g.home[0], g.z - g.home[1]); g.yaw += wrap(want - g.yaw) * Math.min(1, dt * 2.5); } const left = Math.hypot(g.x - g.home[0], g.z - g.home[1]), floor = this.height(g.x, g.z), high = back ? Math.min(5, left * 0.42) : 5 * k; g.y += (Math.max(floor, 0) + high - g.y) * Math.min(1, dt * 3); if (back && left < 0.7) { if (foe) g.up = 1; else { g.up = 0; g.y = floor; } } this.walkHerd.at(g.x, g.y + 0.17, g.z, g.yaw, 0.1, 0, 1.3); this.fly(this.walkHerd, Math.sin(this.time * 13 + g.p) * 0.75); return; }
    if (g.wait < 0) { g.go = !g.go; g.wait = 0.6 + this.rand() * 2.5; const far = Math.hypot(g.x - g.home[0], g.z - g.home[1]) > 2.5; g.yaw = far ? Math.atan2(g.x - g.home[0], g.z - g.home[1]) : g.yaw + (this.rand() - 0.5) * 2; } if (g.go) { g.x -= Math.sin(g.yaw) * dt * 0.5; g.z -= Math.cos(g.yaw) * dt * 0.5; } g.y = this.height(g.x, g.z); const bob = g.go ? Math.sin(this.time * 11) * 0.05 : 0;
    this.walkHerd.at(g.x, g.y + 0.2, g.z, g.yaw, 0.12 + bob, 0, 1.3); this.walkHerd.part("body"); this.walkHerd.part("left", -0.055, 0.03, -0.06, 0, 1.38, -0.25); this.walkHerd.part("right", 0.055, 0.03, -0.06, 0, -1.38, 0.25);
  }
  parrot(p, i, dt) {
    if (p.t < 1) { const l = Math.hypot(p.to[0] - p.from[0], p.to[2] - p.from[2]) || 1; p.t = Math.min(1, p.t + (dt * 6.5) / l); const k = p.t * p.t * (3 - 2 * p.t), x = p.from[0] + (p.to[0] - p.from[0]) * k, z = p.from[2] + (p.to[2] - p.from[2]) * k, y = p.from[1] + (p.to[1] - p.from[1]) * k + Math.sin(k * Math.PI) * 2.4; const up = (y - p.y) / Math.max(dt, 0.001); p.x = x; p.y = y; p.z = z; this.parrotHerd.at(x, y + 0.2, z, p.yaw, Math.max(-0.4, Math.min(0.4, up * 0.1)), 0, 1.5); this.fly(this.parrotHerd, Math.sin(this.time * 12 + p.p) * 0.8); return; }
    if ((p.wait -= dt) < 0) { p.wait = 7 + this.rand() * 14; const to = this.perches[Math.floor(this.rand() * this.perches.length)]; if (Math.hypot(to[0] - p.x, to[2] - p.z) > 5 && !this.parrots.some((o) => o !== p && o.to === to)) { p.from = [p.x, p.y, p.z]; p.to = to; p.t = 0; p.yaw = Math.atan2(p.x - to[0], p.z - to[2]); } }
    this.parrotHerd.at(p.x, p.y + 0.22, p.z, p.yaw + Math.sin(this.time * 0.4 + p.p) * 0.5, 0.75 + Math.sin(this.time * 2 + p.p) * 0.04, 0, 1.5); this.parrotHerd.part("body"); this.parrotHerd.part("left", -0.055, 0.02, -0.07, 0, 1.4, -0.2); this.parrotHerd.part("right", 0.055, 0.02, -0.07, 0, -1.4, 0.2);
  }
}
