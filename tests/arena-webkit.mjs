// Two phones play a short online round in Safari's engine, through the real relays.
// Usage: arena-webkit.mjs shots-folder [browser]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const [, , shots, engine = "webkit"] = process.argv;
const pw = await import(process.env.PLAYWRIGHT || "playwright");
const root = path.resolve(import.meta.dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
fs.mkdirSync(shots, { recursive: true });
http.createServer((q, r) => {
  const url = new URL(q.url, "http://x").pathname, file = path.join(root, url.endsWith("/") ? url + "index.html" : url);
  if (!fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  r.end(file.endsWith("arena/rules.js") ? fs.readFileSync(file, "utf8").replace("ms: 240000", "ms: 70000") : fs.readFileSync(file));
}).listen(8101);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, detail = "") => { console.log(ok ? "PASS" : "FAIL", name, detail); if (!ok) process.exitCode = 1; };
const browser = await pw[engine].launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } : {});
async function phone(name, kind, sex) {
  const c = await browser.newContext({ ...(engine === "webkit" ? pw.devices["iPhone 15"] : { viewport: { width: 393, height: 659 }, hasTouch: true, isMobile: true }), deviceScaleFactor: 1 });
  await c.addInitScript(([name, kind, sex]) => { if (location.protocol !== "about:" && !localStorage["zap-arena"]) { localStorage["zap-profile"] = JSON.stringify({ name }); localStorage["zap-arena"] = JSON.stringify({ look: { kind, sex, mask: "half" }, bots: 5, taught: 1 }); } }, [name, kind, sex]);
  const p = await c.newPage(); p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") { console.log(name, "console:", m.text().slice(0, 400)); if (/shader|WebGL/i.test(m.text())) p.errors.push(m.text().slice(0, 200)); } });
  return p;
}
const at = (p, s, ms = 30000) => p.waitForSelector(`body[data-screen=${s}]`, { timeout: ms, state: "attached" }), snap = (p, n) => p.screenshot({ path: `${shots}/${n}.png`, timeout: 60000 });
const a = await phone("נועם", "gachal", "m"), b = await phone("מאיה", "kerach", "f");
try {
  let t = Date.now(); await a.goto("http://localhost:8101/arena/?test"); await at(a, "home", 60000); check("the arena opens", true, `${Date.now() - t} ms`); await wait(2500); await snap(a, "arena-1-home");
  await a.evaluate(() => { arena.stage.level = 4; arena.stage.resize(); }); await a.click("#change"); await at(a, "lobby");
  await b.goto(a.url()); await at(b, "lobby", 60000); await b.evaluate(() => { arena.stage.level = 4; arena.stage.resize(); });
  await a.waitForFunction(() => document.querySelectorAll("#players .row").length === 2, null, { timeout: 30000 }); check("two phones meet through the real relays", true); await snap(a, "arena-2-lobby");
  await a.click("[data-mode=flag]"); await b.waitForSelector("#players button:not([disabled])", { timeout: 15000 }); const side = () => a.evaluate(() => arena.room.host.teams[[...arena.room.others.keys()][0]]), before = await side(); await b.click("#players button:not([disabled])"); await wait(1500); check("a guest changes sides", (await side()) !== before); await b.click("#players button:not([disabled])"); await wait(1500);
  for (let i = 0; i < 5; i++) await a.click("#less"); await a.click("#start"); await at(a, "game", 40000); await at(b, "game", 40000); await a.waitForFunction(() => Date.now() > arena.battle.startAt + 500, null, { timeout: 30000 });
  await b.evaluate(() => { const m = arena.battle.me.body; m.x = 0; m.z = 16; m.y = 0; }); await a.evaluate(() => { const B = arena.battle, m = B.me.body; m.x = 0; m.z = 22; m.y = 0; B.view.yaw = 0; B.view.pitch = -0.05; }); await wait(3500);
  const far = await a.evaluate(() => { const o = [...arena.battle.actors.values()].find((x) => !x.me); return Math.hypot(o.x, o.z - 16); }); check("a friend's moves arrive", far < 1.5, far.toFixed(2)); console.log("road:", await a.evaluate(() => [...arena.link.peers.values()].map((p) => p.ch?.readyState || "relay").join()));
  await a.evaluate(() => { const B = arena.battle, c = arena.stage.camera.position, o = [...B.actors.values()].find((x) => !x.me); B.view.yaw = Math.atan2(c.x - o.x, c.z - o.z); arena.mine.auto = true; }); await wait(1500); await snap(a, "arena-3-game"); await wait(4500); await a.evaluate(() => { arena.mine.auto = false; }); await wait(2500);
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => arena.room.score().map((r) => [r.name, r.kills, r.downs, r.damage]).join(";")))); check("hits count and both phones agree", x === y && /,[1-9]\d*(;|$)/.test(x), x);
  const pads = (p) => p.evaluate(() => arena.battle.pads.map((q) => [q.kind, q.x, q.y.toFixed(2), q.z].join()).join(";")); check("injectors, guns and grenades lie in the same places", (await pads(a)) === (await pads(b)), (await pads(a)).split(";").length + " things");
  for (const p of [a, b]) await p.evaluate(() => { const f = arena.room.fight; f.hp = 100; f.downUntil = f.safeUntil = 0; });
  await b.evaluate(() => { const B = arena.battle, m = B.me.body; m.x = 0; m.z = 17; m.y = 0; B.me.charge = 1; }); await a.evaluate(() => { const B = arena.battle, m = B.me.body; m.x = 0; m.z = 22; m.y = 0; window.seen = 0; const show = B.moves.show.bind(B.moves); B.moves.show = (...q) => { window.seen++; show(...q); }; }); await wait(1500);
  await b.evaluate(() => arena.battle.controls.pressed.add("power")); await wait(1300); const cold = await a.evaluate(() => [arena.room.fight.hp, arena.battle.me.slowUntil > Date.now(), window.seen]); check("a friend's power hurts, slows and is seen", cold[0] < 100 && cold[1] && cold[2] === 1, cold.join());
  await b.evaluate(() => { window.nades = 0; const M = arena.battle.moves, go = M.launch.bind(M); M.launch = (...q) => { window.nades++; go(...q); }; arena.room.fight.hp = 100; }); await a.evaluate(() => { const B = arena.battle; B.view.yaw = 0; B.view.pitch = -0.35; B.controls.pressed.add("nade"); }); await wait(4000);
  const bang = await b.evaluate(() => [arena.room.fight.hp, window.nades, arena.battle.moves.nades.length]); check("a grenade flies, is seen and hurts", bang[0] < 100 && bang[1] === 1 && bang[2] === 0, bang.join());
  for (const p of [a, b]) await p.evaluate(() => { const B = arena.battle, f = arena.room.fight; f.hp = 100; f.downUntil = 0; f.safeUntil = Date.now() + 9000; const m = B.me.body; m.x = B.bases[B.me.team][0]; m.z = B.bases[B.me.team][2] + 4; m.y = B.world.height(m.x, m.z); });
  await wait(800); const go = (p, side) => p.evaluate((side) => { const B = arena.battle, [x, y, z] = B.bases[side ? B.me.team : 1 - B.me.team], m = B.me.body; m.x = x + 0.4; m.z = z; m.y = y; m.air = false; }, side), flags = (p) => p.evaluate(() => { const h = arena.room.host; return JSON.stringify([h.flags.map((f) => f.at), h.caps, Object.values(h.takes)]); });
  await go(b, 0); await wait(2000); const took = [await flags(a), await flags(b)]; check("a guest takes the other side's flag and both phones know", took[0] === took[1] && took[0].includes("carried"), took[0]); await snap(b, "arena-5-flag");
  await go(b, 1); await wait(2000); const won = [await flags(a), await flags(b)]; check("bringing it home scores", won[0] === won[1] && /\[(1,0|0,1)\],\[1\]/.test(won[0]), won[0]);
  await at(a, "end", 70000); await at(b, "end", 20000); await a.waitForSelector("#gain .coin", { timeout: 20000 }); await snap(a, "arena-4-end"); check("the round ends with a winner and coins", true, await a.textContent("#result") + " " + (await a.textContent("#gain")));
  await a.click("#again"); await at(b, "lobby", 20000); check("back to the lobby together", true);
  for (const p of [a, b]) { await p.evaluate(() => { const q = document.querySelector("#quit"); q.click(); if (document.body.dataset.screen !== "home") q.click(); }); await at(p, "home"); }
  await a.click("#clanOpen"); await a.fill("#clanBox input", "הבודקים"); await a.click("#clanBox .big"); await a.waitForSelector("#clanBox .vault"); await wait(3500); await snap(a, "arena-6-clan");
  await b.goto("about:blank"); await b.goto(await a.evaluate(() => arena.clans.link().replace("/arena/#", "/arena/?test#"))); await at(b, "clan", 60000); await b.click("#clanBox .big"); await b.waitForSelector("#clanBox .vault", { timeout: 25000 }); check("a friend joins the clan by its code", (await b.textContent("#clanBox .clanhead b")) === "הבודקים"); await b.evaluate(() => { arena.stage.level = 4; arena.stage.resize(); });
  await a.click("#clanBox .big"); await at(a, "game", 40000); await b.click("#clanBox .big"); await at(b, "game", 40000); await a.waitForFunction(() => arena.battle.actors.size === 2, null, { timeout: 20000 }); check("both walk in the clan's base", true); await wait(1500); await snap(b, "arena-7-base");
  console.log("microphone button:", await a.evaluate(() => !document.querySelector("#mic").hidden)); await a.evaluate(() => { if (!document.querySelector("#mic").hidden) document.querySelector("#mic").click(); }); await wait(1500);
  await a.evaluate(() => { const B = arena.battle, k = B.bikes.list[0], m = B.me.body; window.from = [k.x, k.z]; m.x = k.x + 1; m.z = k.z; m.y = B.world.height(m.x, m.z); }); await wait(600); await a.evaluate(() => arena.battle.controls.pressed.add("bike")); await wait(800); check("getting on a motorcycle", await a.evaluate(() => !!arena.battle.me.ride)); await b.waitForFunction(() => [...arena.battle.actors.values()].some((o) => !o.me && o.ride), null, { timeout: 10000 }); check("a friend sees the rider", true); await snap(a, "arena-8-ride");
  await a.evaluate(() => { const q = document.querySelector("#quit"); q.click(); if (document.body.dataset.screen !== "home") q.click(); }); await at(a, "home"); await a.click("#prizesOpen"); await wait(600); await a.click("#prizeBox .big"); check("the daily gift is given once", await a.evaluate(() => document.querySelector("#prizeBox .big").disabled && arena.mine.gift.row === 0)); await snap(a, "arena-9-prizes");
  await a.click("#prizesBack"); await a.click("#taleOpen"); await wait(500); await snap(a, "arena-10-story"); await a.click(".node.now"); await wait(300); await a.click("#taleBox .big"); await at(a, "game", 40000); await a.waitForFunction(() => arena.battle.goal.at === 0 && !document.querySelector("#radio").hidden, null, { timeout: 30000 }); await wait(700); await snap(a, "arena-11-mission");
  await a.evaluate(() => { const B = arena.battle, m = B.me.body, q = B.goal.place; m.x = q[0]; m.z = q[2]; m.y = q[1]; }); await a.waitForFunction(() => arena.battle.goal.at === 1, null, { timeout: 15000 }); await a.waitForFunction(() => [...arena.battle.actors.values()].some((o) => o.bot && o.y > -40), null, { timeout: 15000 }); check("a story mission moves on and its guards come out", true);
  for (let i = 0; i < 60 && (await a.evaluate(() => arena.battle?.goal.at)) === 1; i++) { await a.evaluate(() => { arena.room.fight.safeUntil = Date.now() + 5000; for (const o of arena.battle.actors.values()) if (o.bot && o.y > -40) arena.room.hit(arena.room.me.id, o.id, 90, Date.now()); }); await wait(500); }
  await a.evaluate(() => { const B = arena.battle, m = B.me.body, q = B.goal.place; m.x = q[0]; m.z = q[2]; m.y = q[1]; }); await at(a, "end", 20000); check("a finished mission gives its stars", await a.evaluate(() => document.querySelectorAll("#starList .stars i.on").length >= 2 && (arena.mine.story["1a"] & 1) === 1), await a.textContent("#gain")); await wait(2600); await snap(a, "arena-12-stars");
  await a.evaluate(() => document.querySelector("#quit").click()); await at(a, "home", 20000).catch(() => {}); await a.goto("about:blank"); await a.goto("http://localhost:8101/arena/?test"); await at(a, "home", 60000); await a.evaluate(() => { arena.stage.level = 2; arena.stage.resize(); }); await a.click("#change"); await at(a, "lobby"); await a.click("#maps button:first-child"); check("the number of computer players is remembered", (await a.evaluate(() => arena.mine.bots)) === 0); for (let i = 0; i < 5; i++) await a.click("#plus"); await a.click("#start"); await at(a, "game", 40000);
  await a.waitForFunction(() => arena.battle.map.life?.time > 0.5, null, { timeout: 40000 }); await snap(a, "arena-14-beach"); await a.evaluate(() => { const B = arena.battle; B.view.yaw += Math.PI * 0.8; }); await wait(1500); await snap(a, "arena-15-sea"); check("a battle on the beach, with its animals", await a.evaluate(() => arena.battle.map.id === "beach" && arena.battle.actors.size > 1));
} catch (e) { check("flow", false, e.message.split("\n").slice(0, 3).join(" ")); await snap(a, "arena-fail-a").catch(() => {}); await snap(b, "arena-fail-b").catch(() => {}); }
check("no script errors", !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].slice(0, 4).join(" | "));
await browser.close(); process.exit(process.exitCode || 0);
