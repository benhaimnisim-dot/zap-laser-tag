import test from "node:test";
import assert from "node:assert/strict";
import { World, rayBody, fly, lob } from "../arena/physics.js";
import { Fighter, MATCH, table, maxHpFor, Arsenal, GUNS, POWERS, BEASTS } from "../arena/rules.js";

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
test("three guns at most, and the own gun always stays", () => {
  const a = new Arsenal("pulse"); assert.equal(a.add("pulse"), "full"); assert.equal(a.add("boom"), "new"); assert.equal(a.held.id, "boom"); assert.equal(a.add("beam"), "new"); assert.equal(a.list.length, 3);
  assert.equal(a.add("storm"), "new"); assert.deepEqual(a.list.map((g) => g.id), ["pulse", "boom", "storm"]); assert.equal(a.pick(0), true); assert.equal(a.add("burst"), "full"); assert.equal(a.list.length, 3);
});
test("a found gun runs out and is dropped, going back and forth keeps its shots", () => {
  const a = new Arsenal("pulse"), clip = GUNS.boom.ammo; a.add("boom"); a.held.ammo = 1; a.pick(0); a.pick(1); assert.equal(a.held.ammo, 1); a.fill(); assert.equal(a.held.ammo + a.held.left, clip * 2 + 1);
  assert.equal(a.add("boom"), "more"); a.held.ammo = a.held.left = 0; assert.equal(a.drop(), true); assert.equal(a.held.id, "pulse"); assert.equal(a.drop(), false); a.held.ammo = 0; assert.equal(a.drop(), false); a.fill(); assert.equal(a.held.ammo, GUNS.pulse.ammo);
});
test("every creature has a power", () => { for (const k of Object.keys(BEASTS)) assert.ok(POWERS[k]?.damage > 0 && POWERS[k].damage <= 90 && POWERS[k].reach > 0, k); });
test("a thrown grenade bounces, stays above the floor and out of walls, and lands where it was aimed", () => {
  const w = new World(20); w.add(5, 0, -3, 5.3, 3, 3);
  const n = { p: { x: 0, y: 1.5, z: 0 }, v: { x: 15, y: 3, z: 0 } }; let bounced = 0; for (let i = 0; i < 100; i++) { if (fly(w, n)) bounced++; assert.ok(n.p.y >= 0.099 && n.p.x < 4.95, `${n.p.x} ${n.p.y}`); } assert.ok(bounced > 1); assert.ok(n.p.x < 4.5);
  const q = { p: { x: 0, y: 1.5, z: 6 }, v: lob({ x: 0, y: 1.5, z: 6 }, { x: -12, y: 0.4, z: 9 }) }; while (!fly(w, q)); assert.ok(Math.hypot(q.p.x + 12, q.p.z - 9) < 1.2, `${q.p.x} ${q.p.z}`);
});

test("capture the flag: taking, dropping, returning and scoring", async () => {
  const { newFlags, stepFlags, FLAG } = await import("../arena/rules.js");
  const bases = [[0, 0, 0], [30, 0, 0]], game = { flags: newFlags(bases), caps: [0, 0], takes: {} }, man = (id, team, x, up = true) => ({ id, team, x, y: 0, z: 0, up });
  assert.equal(stepFlags(game, bases, [man("a", 0, 0), man("b", 1, 30)], 0), false, "own flag at home stays put");
  stepFlags(game, bases, [man("a", 0, 30), man("b", 1, 15)], 1); assert.deepEqual([game.flags[1].at, game.flags[1].by], ["carried", "a"]);
  stepFlags(game, bases, [man("a", 0, 20, false), man("b", 1, 10)], 2); assert.deepEqual([game.flags[1].at, game.flags[1].x], ["down", 20]);
  stepFlags(game, bases, [man("a", 0, 0), man("b", 1, 20)], 3); assert.deepEqual([game.flags[1].at, game.flags[1].x], ["base", 30]);
  stepFlags(game, bases, [man("a", 0, 30)], 4); stepFlags(game, bases, [man("a", 0, 1)], 5); assert.deepEqual([game.caps, game.takes, game.flags[1].at], [[1, 0], { a: 1 }, "base"]);
  stepFlags(game, bases, [man("b", 1, 0)], 6); stepFlags(game, bases, [], 7); assert.equal(game.flags[0].at, "down", "a carrier who left drops it");
  stepFlags(game, bases, [], 8 + FLAG.back); assert.equal(game.flags[0].at, "base", "and it goes home by itself");
  stepFlags(game, bases, [man("a", 0, 30, false)], 9); assert.equal(game.flags[1].at, "base", "a fallen player takes nothing");
});

test("the hill gives points only to a side that holds it alone", async () => {
  const { stepHill, HILL } = await import("../arena/modes.js"), spots = [[0, 0, 0], [20, 0, 0]], g = { caps: [0, 0], takes: {} }, man = (id, team, x) => ({ id, team, x, y: 0, z: 0, up: true });
  stepHill(g, spots, [man("a", 0, 1), man("b", 1, 30)], 0, 1); assert.deepEqual([g.zone.owner, g.caps], [0, [1, 0]]);
  stepHill(g, spots, [man("a", 0, 1), man("b", 1, 2)], 1, 1); assert.deepEqual([g.zone.owner, g.caps], [2, [1, 0]]);
  assert.equal(stepHill(g, spots, [], HILL.stay + 2, 1), true); assert.equal(g.zone.at, 1);
});
test("a race is won by whoever passes every gate in order", async () => {
  const { stepRace, RACE, decided, order } = await import("../arena/modes.js"), gates = [[0, 0, 0], [50, 0, 0]], g = { takes: {}, done: [] }, man = (id, x) => ({ id, x, z: 0, up: true });
  stepRace(g, gates, [man("a", 50)], 0); assert.equal(g.takes.a, undefined, "the second gate does not count first");
  for (let i = 0; i < 2 * RACE.laps; i++) stepRace(g, gates, [man("a", (i % 2) * 50), man("b", 0)], i); assert.deepEqual([g.done, g.takes.b], [["a"], 1]);
  assert.equal(decided("race", g, [], 10, ["a", "b"]), false); assert.equal(decided("race", g, [], g.firstAt + RACE.wait + 1, ["a", "b"]), true); assert.equal(order("race", g, [{ id: "b" }, { id: "a" }])[0].id, "a");
});
test("waves grow, and end after the last one", async () => {
  const { waveOf, waveSize, WAVES } = await import("../arena/modes.js"); let all = 0; for (let n = 1; n <= WAVES.last; n++) all += waveSize(n, 1);
  assert.equal(waveOf(0, 1).n, 1); assert.equal(waveOf(waveSize(1, 1), 1).n, 2); assert.equal(waveOf(all - 1, 1).n, WAVES.last); assert.equal(waveOf(all, 1).n, WAVES.last + 1);
});
test("copies of a clan join the same way in any order, and nobody spends what is not there", async () => {
  const C = await import("../arena/clan.js"), a = C.found("בדיקה", C.COLORS[1], "star", 5); C.give(a, "aaaaaaaa", "א", 500, 6); const b = structuredClone(a);
  C.give(b, "bbbbbbbb", "ב", 100, 7); assert.equal(C.build(a, "wall", 1, 8), true); assert.equal(C.build(b, "d3", "palm", 9), true);
  const p = C.merge(a, b), q = C.merge(b, a); assert.deepEqual(p, q); assert.deepEqual(C.merge(p, a), p); assert.equal(C.boxOf(p), 460); assert.equal(C.build(p, "hall", 4, 10), false); C.build(p, "d3", "none", 11); assert.equal(C.boxOf(p), 500);
  assert.equal(C.clean({ code: "x" }), null); const dirty = C.clean({ ...p, name: "<b>שם</b>", built: { wall: { v: 99, t: 1 }, bad: { v: 1 }, d9: { v: "palm" } } }); assert.deepEqual([dirty.name, dirty.built], ["bשם/b", { wall: { v: 3, t: 1 } }]);
});
test("daily gifts grow day after day and start over after a break", async () => {
  const { giftOf, GIFTS, missionsOf, MISSIONS, TROPHIES } = await import("../arena/prizes.js"), rules = await import("../arena/rules.js");
  assert.deepEqual(giftOf(undefined, 20261231), { row: 0, coins: GIFTS[0] }); assert.equal(giftOf({ day: 20261231, row: 1 }, 20270101).row, 2); assert.equal(giftOf({ day: 20261230, row: 5 }, 20270101).row, 0); assert.equal(giftOf({ day: 20270101, row: 1 }, 20270101), null);
  for (let d = 20260101; d < 20260129; d++) { const m = missionsOf(d); assert.equal(new Set(m).size, 3); assert.ok(m.every((id) => MISSIONS[id])); }
  const lists = { hat: rules.HATS, mask: rules.MASKS, cape: rules.CAPES, paint: rules.PAINTS, bike: rules.BIKES }; for (const [id, t] of Object.entries(TROPHIES)) if (t.item) { const [s, k] = t.item.split(":"); assert.equal(lists[s][k]?.prize, id); } for (const l of Object.values(lists)) for (const it of Object.values(l)) if (it.prize) assert.ok(TROPHIES[it.prize]?.item || /^tale[1-4]$/.test(it.prize));
});
test("the story opens one mission after another and gives each star once", async () => {
  const S = await import("../arena/story.js"), rules = await import("../arena/rules.js"), mine = { owned: {} }; assert.equal(S.TALES.length, 12); assert.equal(new Set(S.TALES.map((m) => m.id)).size, 12);
  assert.equal(S.isOpen("1a", {}), true); assert.equal(S.isOpen("1b", {}), false); const [a, , c] = S.TALES;
  assert.deepEqual(S.keepTale(mine, a, S.bitsFor(a, 2, a.par + 1)), { stars: 1, coins: 70, item: null }); assert.equal(S.isOpen("1b", mine.story), true); assert.deepEqual(S.keepTale(mine, a, 7), { stars: 2, coins: 100, item: null }); assert.deepEqual(S.keepTale(mine, a, 1), { stars: 0, coins: 0, item: null }); assert.equal(S.starCount(mine.story), 3); assert.equal(S.nextTale(mine.story).id, "1b");
  assert.equal(S.keepTale(mine, c, 1).item, "paint:core"); assert.equal(S.keepTale(mine, c, 1).item, null);
  const lists = { hat: rules.HATS, cape: rules.CAPES, paint: rules.PAINTS, bike: rules.BIKES }; for (const q of S.CHAPTERS) { const [s, k] = q.prize.split(":"); assert.equal(lists[s][k].prize, "tale" + q.id); }
  for (const m of S.TALES) { const crew = S.crewOf(m); assert.equal(crew.filter((p) => p.id.startsWith("bot")).length, 7); for (const s of m.steps) { for (const [who] of [...(s.say || []), ...(s.end || [])]) assert.ok(S.VOICES[who]); if (s.do === "beat") assert.ok(s.crowd <= 6); } assert.equal(!!m.boss, m.steps.some((s) => s.do === "boss")); }
});
test("in the story the boss waits for its turn and no more creatures come than are needed", async () => {
  const { taleOf, comesOut } = await import("../arena/story.js"), m = taleOf("1c"), out = (step, got, extra) => [0, 1, 2, 3, 4, 5, 6].filter((i) => comesOut(m, step, i, got, extra));
  assert.deepEqual(out(m.steps[0], 0), [1, 2, 3]); assert.deepEqual(out(m.steps[0], 4), [1]); assert.deepEqual(out(m.steps[1], 0), [0, 1]); assert.deepEqual(out(m.steps[1], 0, 2), [0, 1, 2, 3]); assert.ok(!out(m.steps[1], 1).includes(0));
});

test("a newcomer who got no copy of the clan asks for it, and a member answers", async () => {
  const { ClanSync, found } = await import("../arena/clan.js"); const members = [];
  const make = (clan, id) => { const s = new ClanSync(clan, id, () => {}); Object.defineProperty(s, "online", { value: true }); s.send = s.hold = (m) => { for (const o of members) if (o !== s) o.hear(m); }; members.push(s); return s; };
  const clan = found("בודקים", 0x3fa85a, "star", 5), a = make(clan, "aaaaaaaaaa"), b = make({ code: clan.code, name: "", color: 0xf2542f, emblem: "bolt", at: 0, gave: {}, built: {} }, "bbbbbbbbbb");
  a.hear({ k: "ask" }); a.hear({ k: "ask" }); await new Promise((r) => setTimeout(r, 800));
  assert.equal(b.clan.name, "בודקים"); for (const s of members) { clearTimeout(s.timer); clearTimeout(s.answer); }
});
