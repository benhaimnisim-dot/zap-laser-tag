import test from "node:test";
import assert from "node:assert/strict";
import { Match, RULES, levelOf, xpForLevel, scoreOf } from "../game.js";

const start = (mode = "solo", sides = {}) => { const m = new Match(); m.begin(1, 0, 100000, { roster: ["me", "a", "b"], mode, sides }, "me"); return m; };

test("levels start at 1 and rise", () => {
  assert.equal(levelOf(0), 1); assert.equal(levelOf(xpForLevel(5)), 5); assert.equal(levelOf(xpForLevel(5) - 1), 4);
});
test("a repeated hit counts once, even after many others", () => {
  const m = start(); m.takeHit("x0", 1, "a", 1, 10);
  for (let i = 1; i < 90; i++) m.takeHit("x" + i, 1, "a", 1, 10);
  assert.equal(m.takeHit("x0", 1, "a", 1, 11), "repeat"); assert.equal(m.me.hp, 10);
});
test("knockout, then shield, then normal again", () => {
  const m = start();
  assert.equal(m.takeHit("1", 1, "a", 50, 10), "hit"); assert.equal(m.takeHit("2", 1, "a", 50, 20), "down");
  assert.equal(m.takeHit("3", 1, "a", 50, 30), "ignored");
  const back = 20 + RULES.downMs; assert.equal(m.tick(back), true); assert.equal(m.takeHit("4", 1, "a", 50, back + 1), "ignored");
  assert.equal(m.takeHit("5", 1, "a", 50, back + RULES.shieldMs), "hit");
  assert.equal(scoreOf("a", [m.me.from]), 200);
});
test("the leader is worth more", () => {
  const m = start(); m.takeHit("1", 1, "a", 50, 1); m.takeHit("2", 1, "b", 50, 2, true);
  assert.equal(scoreOf("b", [m.me.from]), 50 + RULES.knockoutPoints + RULES.bountyPoints);
});
test("a knocked-out survivor turns infected, teams do not change", () => {
  const z = start("zombies", { a: 1 }); z.takeHit("1", 1, "a", 50, 1); z.takeHit("2", 1, "a", 50, 2); assert.equal(z.me.side, 1);
  const t = start("teams", { a: 1 }); t.takeHit("1", 1, "a", 50, 1); t.takeHit("2", 1, "a", 50, 2); assert.equal(t.me.side, 0);
});
test("healing is limited", () => {
  const m = start("teams", { a: 1 }); assert.equal(m.takeHeal(1, "b", 6000), false);
  m.takeHit("1", 1, "a", 50, 6000); assert.equal(m.takeHeal(1, "b", 6001), true); assert.equal(m.takeHeal(1, "b", 6100), false); assert.equal(m.me.hp, 70);
});
test("strangers and old matches cannot hit", () => {
  const m = start(); assert.equal(m.takeHit("1", 1, "zz", 50, 1), "ignored"); assert.equal(m.takeHit("1", 9, "a", 50, 1), "ignored"); assert.equal(m.me.hp, 100);
});
