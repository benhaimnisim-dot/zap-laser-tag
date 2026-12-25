import { test } from "node:test";
import assert from "node:assert/strict";
import { Room } from "../arena/room.js";
import { MATCH } from "../arena/rules.js";

/** A room of phones joined by a slow, lossy line. */
function party(names, { loss = 0, lag = 60 } = {}) {
  let now = 1e6, n = 0, seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wire = [], phones = [];
  const add = (name, host) => {
    const p = { id: "p" + name, log: [], cut: false };
    p.room = new Room({ id: p.id, name, look: {}, level: 1, hpLevel: 0 }, (m) => { if (!p.cut) for (const q of phones) if (q !== p && rand() >= loss) wire.push({ at: now + lag * (0.6 + rand()), to: q, m: JSON.parse(JSON.stringify({ ...m, from: p.id, n: ++n })) }); }, (e, d) => p.log.push([e, d]), now, host);
    phones.push(p); return p;
  };
  names.forEach((x, i) => { add(x, i === 0); now += 50; });
  const run = (ms) => { for (const end = now + ms; now < end;) { now += 20; for (const w of wire.filter((w) => w.at <= now)) { wire.splice(wire.indexOf(w), 1); if (!w.to.cut) w.to.room.receive(w.m, now); } for (const p of phones) if (!p.cut) p.room.tick(now); } };
  return { phones, run, add, get now() { return now; } };
}
const said = (p, e) => p.log.filter((l) => l[0] === e);

test("guests join, get the settings and start together", () => {
  const g = party(["a", "b", "c"]); g.run(3000);
  const [a, b, c] = g.phones; assert.ok(g.phones.every((p) => p.room.roster().length === 3 && p.room.host.id === "pa"));
  a.room.configure({ map: "city", mode: "team", bots: 1 }); a.room.start(g.now); g.run(1500);
  assert.ok(g.phones.every((p) => p.room.phase === "play" && p.room.cfg.map === "city" && said(p, "round").length === 1 && p.room.roster().length === 4));
  for (const p of g.phones) assert.deepEqual(p.room.roster().map((r) => r.team).sort(), [0, 0, 1, 1]);
  assert.ok(Math.abs(a.room.end - b.room.end) < 150 && Math.abs(a.room.end - c.room.end) < 150);
});
test("hits count once on a line that loses a third of the messages, and all tables agree", () => {
  const g = party(["a", "b", "c"], { loss: 0.33 }); g.run(6000);
  const [a, b, c] = g.phones; a.room.configure({ bots: 0 }); a.room.start(g.now); g.run(5000);
  for (let i = 0; i < 12; i++) { b.room.hit("pb", "pc", 17, g.now); c.room.hit("pc", "pa", 10, g.now); g.run(400); }
  g.run(6000); assert.equal(c.room.fight.downs, 1); assert.equal(said(b, "score").filter((l) => l[1].what === "down").length, 1);
  a.room.end = g.now; g.run(9000);
  assert.ok(g.phones.every((p) => p.room.phase === "end" && said(p, "end").length === 1)); assert.deepEqual(a.room.host.final, b.room.host.final); assert.deepEqual(a.room.host.final, c.room.host.final);
  assert.equal(a.room.host.final[0].id, "pb"); assert.equal(a.room.host.final[0].kills, 1); assert.equal(a.room.host.final[0].damage, c.room.fight.from.pb[0]);
});
test("team mates cannot hurt each other, and a guest cannot hit in the name of a computer player", () => {
  const g = party(["a", "b", "c"]); g.run(3000); const [a, b, c] = g.phones; a.room.configure({ mode: "team", bots: 1 });
  a.room.start(g.now); g.run(1000); const t = (id) => a.room.teamOf(id), mate = t("pa") === t("pb") ? b : c, foe = mate === b ? c : b;
  mate.room.hit(mate.id, "pa", 50, g.now); g.run(500); assert.equal(a.room.fight.hp, 100);
  const bot = a.room.host.bots[0].id; foe.room.send({ k: "x", id: "z1", to: "pa", by: bot, dmg: 50, r: 1 }); g.run(500); assert.equal(a.room.fight.hp, 100);
  foe.room.hit(foe.id, "pa", 30, g.now); g.run(500); assert.equal(a.room.fight.hp, 70);
});
test("a new host takes over when the first one vanishes, with score, clock and computer players kept", () => {
  const g = party(["a", "b", "c"]); g.run(3000); const [a, b, c] = g.phones; a.room.configure({ bots: 2 }); a.room.start(g.now); g.run(3000);
  b.room.hit("pb", "bot0", 60, g.now); g.run(1500); assert.equal(c.room.fightOf("bot0").hp, 40); const end = b.room.end; a.cut = true; g.run(12000);
  assert.ok(b.room.isHost && c.room.host.id === "pb"); assert.ok(Math.abs(b.room.end - end) < 1500); assert.equal(b.room.fightOf("bot0").hp, 40);
  c.room.hit("pc", "bot0", 45, g.now); g.run(1000); assert.equal(b.room.fightOf("bot0").downs, 1); assert.equal(said(c, "score").at(-1)[1].what, "down");
  a.cut = false; g.run(4000); assert.ok(!a.room.isHost && a.room.host.id === "pb"); g.run(MATCH.ms); assert.ok(g.phones.every((p) => p.room.host.final));
});
test("a friend can join in the middle and a second round starts clean", () => {
  const g = party(["a", "b"]); g.run(2500); const [a, b] = g.phones; a.room.configure({ bots: 0 }); a.room.start(g.now); g.run(4000);
  const c = g.add("c", false); g.run(3000); assert.equal(c.room.phase, "play"); c.room.hit("pc", "pb", 90, g.now); g.run(600); assert.equal(b.room.fight.hp, 10);
  a.room.finish(g.now); g.run(4000); a.room.start(g.now); g.run(1500); assert.ok(g.phones.every((p) => p.room.myRound === 2 && p.room.fight.hp === 100 && p.room.score().every((r) => r.damage === 0)));
});
