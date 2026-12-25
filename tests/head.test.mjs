import test from "node:test";
import assert from "node:assert/strict";
import { headFrom, nearest, Steady } from "../beast/head.js";

/** A person two metres away who turned by `turn` (0 looks at the camera), seen with 500 pixels in a metre. */
function person(turn, cx = 360, k = 500) {
  const spots = { 0: [0, -0.6, -0.12], 2: [0.03, -0.64, -0.1], 5: [-0.03, -0.64, -0.1], 7: [0.075, -0.62, 0], 8: [-0.075, -0.62, 0], 11: [0.18, -0.45, 0], 12: [-0.18, -0.45, 0] };
  const world = Array.from({ length: 33 }, (_, i) => { const [x, y, z] = spots[i] || [0, 0, 0]; return { x: x * Math.cos(turn) + z * Math.sin(turn), y, z: z * Math.cos(turn) - x * Math.sin(turn) }; });
  return [world.map((p) => ({ x: cx + p.x * k, y: 640 + p.y * k, visibility: 1 })), world];
}
const near = (a, b, d = 0.02) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

test("a head facing the camera: place, size and direction", () => {
  const h = headFrom(...person(0));
  near(h.x, 360); near(h.y, 330); near(h.size, 500, 0.5);
  near(h.back[2], -1, 0.05); near(h.right[0], -1); near(h.up[1], 1, 0.05);
});
test("size stays right when the person turns, and the back of the head is seen from behind", () => {
  for (const a of [0.6, 1.2, Math.PI / 2, 2.5]) near(headFrom(...person(a)).size, 500, 0.5);
  const h = headFrom(...person(Math.PI)); near(h.back[2], 1, 0.05); near(h.right[0], 1); near(h.up[1], 1, 0.05);
});
test("a head lying on its side is a mistake and is set upright", () => {
  const [p, w] = person(0.4); w[7].y -= 0.4; w[8].y += 0.4;
  const h = headFrom(p, w); assert.deepEqual(h.up, [0, 1, 0]); assert.ok(h.back[2] < -0.8); near(Math.hypot(...h.back), 1);
});
test("nothing without shoulders", () => {
  const [p, w] = person(0); p[11].visibility = p[12].visibility = 0.1;
  assert.equal(headFrom(p, w), null); assert.equal(headFrom(undefined, undefined), null);
});
test("the one in the middle is chosen, and kept while two are about as near", () => {
  const a = headFrom(...person(0, 300)), b = headFrom(...person(0, 500));
  assert.equal(nearest([b, a], 360, null), a); assert.equal(nearest([b, a], 400, b), b); assert.equal(nearest([], 360, a), null);
});
test("steady: quiet when still, catches up when moving", () => {
  const s = new Steady(1.6, 0.012); let most = 0; s.step(100, 0.033);
  for (let i = 0; i < 60; i++) most = Math.max(most, Math.abs(s.step(100 + (i % 2 ? 2 : -2), 0.033) - 100));
  assert.ok(most < 1.2, String(most));
  let v; for (let i = 1; i <= 15; i++) v = s.step(100 + i * 20, 0.033); assert.ok(400 - v < 25, String(400 - v));
});
