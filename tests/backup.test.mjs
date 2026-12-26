import test from "node:test"; import assert from "node:assert/strict";
import { pack, unpack, collect, restore, sound } from "../arena/backup.js";
import * as clock from "../arena/clock.js";
const shelf = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const save = { "zap-profile": { name: "נועם", xp: 4200, music: true }, "zap-arena": { coins: 640, owned: { "hat:crown": 1 }, up: { hp: 2 }, look: { kind: "yaar", sex: "f" }, story: { "1a": 7 }, clan: { code: "abc", gave: {} } } };
test("a backup code brings everything back, on another phone too", async () => {
  const a = shelf(Object.fromEntries(Object.entries(save).map(([k, v]) => [k, JSON.stringify(v)]))), code = await pack(collect(a)); assert.match(code, /^ZAP1-[\w-]+\.[a-z0-9]+$/);
  const b = shelf({ "zap-profile": '{"xp":1}', "zap-arena": '{"coins":3}' }); restore(b, await unpack(`הקוד שלי:\n ${code.slice(0, 40)}\n${code.slice(40)} `)); assert.deepEqual(collect(b), save); assert.equal(JSON.parse(b.getItem("zap-before-restore"))["zap-arena"].coins, 3);
});
test("a cut, changed or foreign code is refused", async () => {
  const code = await pack(save); for (const bad of ["", "שלום", code.slice(0, -9), code.slice(0, 30) + "x" + code.slice(31), await pack({ "zap-profile": { xp: "many" }, "zap-arena": {} }), await pack({ hello: 1 })]) await assert.rejects(unpack(bad), /cut/);
  assert.equal(sound({ "zap-profile": {}, "zap-arena": { coins: -5 } }), false); assert.equal(sound({ "zap-profile": {}, "zap-arena": {} }), true);
});
test("the match clock stands still while held", async () => {
  clock.reset(); assert.ok(Math.abs(clock.now() - Date.now()) < 3); clock.hold(true); const t = clock.now(); await new Promise((r) => setTimeout(r, 60)); assert.equal(clock.now(), t); clock.hold(false); const u = clock.now(); assert.ok(u - t < 10); await new Promise((r) => setTimeout(r, 30)); assert.ok(clock.now() - u >= 25); clock.reset(); assert.ok(Math.abs(clock.now() - Date.now()) < 3);
});
