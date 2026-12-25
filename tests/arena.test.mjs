import test from "node:test";
import assert from "node:assert/strict";
import { World, rayBody } from "../arena/physics.js";
import { Fighter, MATCH, table, maxHpFor } from "../arena/rules.js";

const body = (x, y, z) => ({ x, y, z, vy: 0, air: false, r: 0.38, h: 1.75 });
const walk = (w, o, dx, dz, n) => { for (let i = 0; i < n; i++) w.move(o, dx, dz, 1 / 60); };

test("walls stop, and sliding along them works", () => {
  const w = new World(20); w.add(3, 0, -5, 4, 3, 5); const o = body(0, 0, 0);
  walk(w, o, 0.1, 0.05, 60); assert.ok(Math.abs(o.x - 2.62) < 0.01, o.x); assert.ok(o.z > 2.9);
  walk(w, o, 0, 0.1, 400); assert.ok(o.z <= 20 - 0.38 + 1e-9);
});
test("stairs are walked up and ledges fall", () => {
  const w = new World(20); for (let i = 0; i < 8; i++) w.add(i * 0.6 + 1, 0, -1, 10, (i + 1) * 0.35, 1);
  const o = body(0, 0, 0); walk(w, o, 0.08, 0, 100); assert.ok(Math.abs(o.y - 2.8) < 0.01, o.y);
  walk(w, o, 0, 0.08, 40); assert.equal(o.air, true); walk(w, o, 0, 0, 90); assert.equal(o.y, 0);
});
test("jumping lands on a crate", () => {
  const w = new World(20); w.add(1, 0, -1, 3, 1.1, 1); const o = body(0, 0, 0); o.vy = 6.7; o.air = true;
  walk(w, o, 0.06, 0, 45); assert.ok(Math.abs(o.y - 1.1) < 0.01, o.y);
});
test("rays hit walls and people", () => {
  const w = new World(20); w.add(5, 0, -1, 6, 3, 1);
  assert.ok(Math.abs(w.ray(0, 1, 0, 1, 0, 0, 50).t - 5) < 1e-6); assert.equal(w.sees([0, 1, 0], [10, 1, 0]), false); assert.equal(w.sees([0, 1, 5], [10, 1, 5]), true);
  assert.ok(rayBody(0, 1, 0, 1, 0, 0, 5, 0, 0.2, 0.4, 1.8)); assert.equal(rayBody(0, 1, 0, 1, 0, 0, 5, 0, 0.6, 0.4, 1.8), null); assert.equal(rayBody(0, 1, 0, -1, 0, 0, 5, 0, 0, 0.4, 1.8), null);
  assert.ok(rayBody(0, 5, 0, 0, -1, 0, 0, 0, 0, 0.4, 1.8) > 3);
});
test("paths go around walls", () => {
  const w = new World(12); w.add(-0.5, 0, -12, 0.5, 3, 8); w.buildPaths(); const p = w.path(-6, 0, 6, 0);
  assert.ok(p.length > 5); assert.ok(p.some(([, z]) => z > 8)); assert.deepEqual(p.at(-1).map(Math.round), [6, 0].map((v) => Math.round(w.cellAt(...[w.cellOf(v, 0) % w.n, 0])[0])).slice(0, 1).concat(Math.round(p.at(-1)[1])));
});
test("knocked out, back, safe for a moment", () => {
  const f = new Fighter(maxHpFor(0)); assert.equal(f.takeHit("a", "p", 60, 1000), "hit"); assert.equal(f.takeHit("a", "p", 60, 1000), "repeat"); assert.equal(f.takeHit("b", "p", 60, 1001), "down");
  assert.equal(f.takeHit("c", "p", 60, 1002), "ignored"); const t = 1001 + MATCH.respawnMs; assert.equal(f.tick(t), true); assert.equal(f.takeHit("d", "p", 60, t + 1), "ignored"); assert.equal(f.takeHit("e", "p", 60, t + MATCH.safeMs), "hit");
  assert.deepEqual(f.from.p, [160, 1]);
});
test("a shield soaks damage first", () => { const f = new Fighter(); f.shield(0, 30); assert.equal(f.takeHit("a", "p", 20, 1), "blocked"); assert.equal(f.takeHit("b", "p", 20, 2), "hit"); assert.equal(f.hp, 90); });
test("the table is ranked by knockouts, then damage", () => {
  const f = new Map([["a", { from: { b: [100, 1] }, downs: 1 }], ["b", { from: { a: [90, 0], c: [100, 1] }, downs: 1 }], ["c", { from: { a: [40, 0] }, downs: 0 }]]);
  assert.deepEqual(table([{ id: "a" }, { id: "b" }, { id: "c" }], f).map((r) => r.id + r.kills), ["c1", "b1", "a0"]);
});
