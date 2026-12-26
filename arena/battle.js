// One round on this phone: my fighter, everybody else, shots, pickups and the marks on the screen.
import * as clock from "./clock.js?v=15";
import * as T from "./lib/three.js?v=15";
import { rayBody, lob } from "./physics.js?v=15";
import { MATCH, GUNS, GUN_IDS, SHIELDS, BEASTS, BLASTS, POWERS, POWER_MS, HEALS, NADES, Arsenal, PAINTS, NITRO_MS, FLAG, newFlags, stepFlags } from "./rules.js?v=15";
import { Beast } from "./beast.js?v=15";
import { makeGun, makeSyringe, makeNade } from "./gear.js?v=15";
import { FlagShow, basesOf, sign } from "./flags.js?v=15";
import { makeGoal } from "./goals.js?v=15";
import { Bikes, RIDE } from "./bikes.js?v=15";
import { Moves, slowed, touch } from "./moves.js?v=15";
import { seeded } from "./build.js?v=15";
import { Brain } from "./bots.js?v=15";
import { Effects } from "./effects.js?v=15";
import { play, say, music, muffle, engine, surf, buzz } from "../sound.js?v=15";

export const TEAM = [0x4fc3ff, 0xff6a45], TEAM_NAMES = ["כחולים", "אדומים"];
const R = 0.34, HIT_R = 0.46, HIT_H = 1.78, EYE = 1.42, SPEED = 5.5, JUMP = 6.9, PAD_BACK = 18000, css = (c) => "#" + new T.Color(c).getHexString(), v3 = (x, y, z) => new T.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), round = (v) => Math.round(v * 100);
const flatGlow = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });

export class Battle {
  /** hud: elements by name. send(msg, now): fast road out, false when it must wait. onCoins(n, why). */
  constructor({ stage, room, controls, hud, send, settings, speedLevel, reloadLevel, onCoins }) {
    Object.assign(this, { stage, room, controls, hud, send, settings, onCoins }); this.map = stage.setMap(room.map, room.map === "base"); this.world = this.map.world; this.fx = new Effects(stage.scene); this.actors = new Map(); this.shells = []; this.outShots = []; this.outBooms = []; this.outTaken = []; this.lastOut = 0;
    this.speed = SPEED * (1 + 0.02 * speedLevel); this.reloadK = 1 - 0.05 * reloadLevel; this.pads = this.map.pads.map((p) => ({ ...p, at: 0 })); this.scatter(); this.shake = 0; this.kills = []; this.count = null; this.zoom = false; this.view = { yaw: 0, pitch: 0 }; this.dist = 3; this.lines = []; this.hurtMarks = []; this.mark = 0;
    this.things = new T.Group(); stage.scene.add(this.things); this.moves = new Moves(this); this.race = !room.open && room.cfg.mode === "race"; this.goal = makeGoal(this, TEAM); if (this.race) this.track(); this.bikes = new Bikes(this, this.race ? Array.from({ length: 14 }, () => [0, 0, 0]) : this.map.bikes || Bikes.spotsFor(this.map)); this.makePads(); if (room.flagged) { this.bases = basesOf(this.map); this.flags = new FlagShow(this, this.bases, TEAM); } if (room.open) this.makeRange(); this.sync();
    const me = this.me; this.rearm(); me.ready = 0; this.shieldReady = 0; this.spawn(me); this.view.yaw = me.yaw; music("fight"); muffle(false);
  }
  get startAt() { return this.room.end - this.room.length; }

  // ---------- who is here ----------
  sync() {
    const list = this.room.roster(), ids = new Set(list.map((p) => p.id));
    for (const [id, a] of this.actors) if (!ids.has(id)) { a.beast.dispose(); this.actors.delete(id); }
    for (const p of list) {
      const key = JSON.stringify([p.look, p.team, this.room.cfg.mode]); let a = this.actors.get(p.id);
      const color = this.room.open || this.room.teams ? TEAM[p.team] : undefined;
      if (!a) {
        a = { id: p.id, bot: !!p.bot, me: p.id === this.room.me.id, x: 0, y: -50, z: 0, yaw: 0, pitch: 0, speed: 0, side: 0, gun: p.look.gun, buf: [], flags: 0, beast: new Beast({ ...p.look, team: color }, p.id === this.room.me.id ? 0.8 : 0.55), big: 1, ride: null };
        a.body = { x: 0, y: 0, z: 0, vy: 0, air: false, r: R, h: 1.72 }; this.stage.scene.add(a.beast.root); this.actors.set(p.id, a); if (a.me) this.me = a;
      } else if (a.key !== key) a.beast.dress({ ...p.look, team: color });
      a.key = key; a.name = p.name; a.kind = p.look.kind; a.main = p.look.gun; a.charge ??= a.bot ? Math.random() * 0.5 : 0; a.nades ??= NADES.start; a.team = p.team; a.glow = BEASTS[p.look.kind].glow; a.shieldKind = p.look.shield; a.paint = PAINTS[p.look.paint]?.color; a.bikeSkin = p.look.bike;
    }
  }
  foe(a, b) { return !a.caged && !b.caged && this.room.foes(a.id, b.id); }
  up(a) { return !(a.flags & 4) && a.y > -40; }
  mine(a) { return a.me || (a.bot && this.room.isHost); }
  /** The light of somebody's gun. */
  tint(a, g = GUNS[a.gun]) { return a.paint ?? g.color; }
  sound(name) { play(name, 0.8); }
  /** The race: no guns on the way, only injectors and nitro. */
  track() { this.pads = this.pads.filter((p) => p.kind === "syringe"); this.goal.lines.forEach((l, i) => { for (const k of i % 2 ? [0.5] : [0.33, 0.7]) { const [x, z] = l[Math.floor(l.length * k)] || []; if (x !== undefined) this.pads.push({ i: this.pads.length, x, y: this.world.floor(x, z, this.world.height(x, z) + 0.5), z, kind: "nitro", at: 0 }); } }); this.pads.forEach((p, i) => (p.i = i)); }
  /** Puts a racer back on a bike of their own. */
  saddle(a) { const q = this.goal.spot(a), ids = [...this.actors.keys()].sort(), used = new Set([...this.actors.values()].filter((o) => o !== a && o.ride).map((o) => o.ride)), k = [this.bikes.list[ids.indexOf(a.id)], ...this.bikes.list].find((o) => o && !used.has(o)), b = a.body; b.x = a.x = k.x = q.x; b.z = a.z = k.z = q.z; b.vy = 0; b.air = false; b.y = a.y = k.y = this.world.floor(q.x, q.z, this.world.height(q.x, q.z) + 0.5); a.yaw = k.yaw = k.was = q.yaw; a.pitch = 0; a.flags = 0; a.lastX = a.x; a.lastZ = a.z; a.leg = null; this.bikes.mount(a, k); }
  spawn(a) {
    if (a.ride) this.bikes.leave(a); a.body.r = R; if (this.race) return this.saddle(a);
    const s = this.map.spawns, team = this.room.teams, foes = [...this.actors.values()].filter((o) => o !== a && this.foe(a, o) && this.up(o)); let best = null, bs = -1e9; const own = this.goal?.home?.(a);
    let list = this.room.open ? (a.bot ? [this.campOf(a)] : s[0]) : team ? s[a.team] : [...s[0], ...s[1]];
    if (team && list.every(([x, z]) => foes.some((f) => Math.hypot(f.x - x, f.z - z) < 7))) list = [...s[0], ...s[1]]; if (own) list = [own];
    for (const [x, z] of list) { const near = Math.min(40, ...foes.map((f) => Math.hypot(f.x - x, f.z - z))), crowd = [...this.actors.values()].some((o) => o !== a && Math.hypot(o.x - x, o.z - z) < 1.5) ? 25 : 0, v = near - crowd + Math.random() * 9; if (v > bs) { bs = v; best = [x, z]; } }
    let [x, z] = best; if (this.room.open && a.bot) { x += (Math.random() - 0.5) * 12; z += (Math.random() - 0.5) * 12; const c = this.world.nearestOpen(this.world.cellOf(x, z)); if (c >= 0) [x, z] = this.world.cellAt(c % this.world.n, (c / this.world.n) | 0); }
    const b = a.body; b.x = a.x = x; b.z = a.z = z; b.vy = 0; b.air = false; b.y = a.y = this.world.floor(x, z, this.world.height(x, z) + 0.5); a.yaw = this.room.open && a.me ? Math.PI : Math.atan2(x, z); a.pitch = 0; a.flags = 0; a.lastX = x; a.lastZ = z;
  }
  campOf(a) { return this.map.camps[(+a.id.slice(3) || 0) % this.map.camps.length]; }

  // ---------- things lying around ----------
  /** Injectors, guns and grenades in places that change every round, the same on every phone. */
  scatter() {
    const rand = seeded(this.room.host.seed || 1), w = this.world, open = this.room.open || this.room.map === "valley", [sx, sz] = this.map.spawns[0][0], add = (kind, n, gap) => { if (this.room.map === "base") return;
      for (let tries = 0; n > 0 && tries < 120; tries++) { const [x, z] = w.randomOpen(rand); if (Math.hypot(x, z) > w.half * 0.86 || this.pads.some((p) => Math.hypot(p.x - x, p.z - z) < (p.kind === kind ? gap : 3.2)) || !w.path(sx, sz, x, z).length) continue; this.pads.push({ i: this.pads.length, x, y: w.floor(x, z, w.height(x, z) + 0.5), z, kind, at: 0 }); n--; }
    }; add("syringe", open ? 14 : 8, open ? 12 : 8); add("nade", open ? 7 : 4, open ? 18 : 10); if (this.room.cfg.mode === "gun" && !open) { this.pads = this.pads.filter((p) => !GUNS[p.kind]); this.pads.forEach((p, i) => (p.i = i)); } else if (this.room.map !== "base") for (const g of ["storm", "burst", "pulse", "beam", "boom"]) add(g, open ? 2 : 1, 10);
  }
  makePads() {
    for (const p of this.pads) {
      const g = new T.Group(), small = p.kind === "syringe" || p.kind === "nade", color = this.padColor(p); g.position.set(p.x, p.y, p.z); const disc = new T.Mesh(new T.CylinderGeometry(0.62, 0.7, 0.07, 28), new T.MeshLambertMaterial({ color: 0x2b2f2c })); disc.receiveShadow = true;
      const rim = new T.Mesh(new T.TorusGeometry(0.6, 0.025, 6, 40).rotateX(Math.PI / 2), flatGlow(color)); rim.position.y = 0.06; const beam = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 1.3, 24, 1, true), flatGlow(color, 0.1)); beam.position.y = 0.7;
      p.item = new T.Group(); p.item.position.y = 0.95; if (p.kind === "health") { const m = new T.MeshBasicMaterial({ color, toneMapped: false }); p.item.add(new T.Mesh(new T.RoundedBoxGeometry(0.46, 0.16, 0.16, 2, 0.04), m), new T.Mesh(new T.RoundedBoxGeometry(0.16, 0.46, 0.16, 2, 0.04), m)); } else if (p.kind === "syringe") { const s = makeSyringe(); s.rotation.z = 0.5; s.scale.setScalar(1.25); p.item.add(s); } else if (p.kind === "nade") for (const x of [-0.16, 0.16]) { const n = makeNade(); n.position.x = x; n.scale.setScalar(1.4); p.item.add(n); } else if (p.kind === "nitro") for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const m = new T.Mesh(new T.RoundedBoxGeometry(0.34, 0.09, 0.06, 1, 0.02), new T.MeshBasicMaterial({ color, toneMapped: false })); m.position.set(s * 0.11, i * 0.2 - 0.2, 0); m.rotation.z = -s * 0.7; p.item.add(m); } else { const gun = makeGun(p.kind); gun.scale.setScalar(1.35); p.item.add(gun); }
      if (small) for (const m of [disc, rim, beam]) m.scale.set(0.6, m === rim ? 1 : 0.8, 0.6);
      g.add(disc, rim, beam, p.item); p.lit = [rim, beam, p.item]; this.things.add(g);
    }
  }
  padColor(p) { return HEALS[p.kind] ? 0x4dff8a : p.kind === "nade" ? BLASTS[1].color : p.kind === "nitro" ? 0xff7a1f : GUNS[p.kind].color; }
  makeRange() { // open world: pop-up targets and hidden coins
    const face = (c, r, z) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 0.03, 26).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ color: c })); m.position.set(0, 1.45, z); return m; };
    this.targets = this.map.targets.map(([x, z], i) => { const y = this.world.height(x, z), g = new T.Group(); g.position.set(x, y, z); const post = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.4, 8), new T.MeshLambertMaterial({ color: 0x4a3a28 })); post.position.y = 0.7; g.add(post, face(0xf2ead8, 0.62, 0), face(0xc2412d, 0.45, -0.012), face(0xf2ead8, 0.28, -0.024), face(0xffb52e, 0.12, -0.036)); g.traverse((o) => { o.castShadow = true; }); this.things.add(g); return { g, x, y: y + 1.45, z, x0: x, i, back: 0, tilt: 0 }; });
    let got = {}; try { got = JSON.parse(localStorage.getItem("zap-coins-found")) || {}; } catch { /* empty */ }
    const day = new Date().toDateString(), geo = new T.CylinderGeometry(0.32, 0.32, 0.08, 24).rotateX(Math.PI / 2), mat = new T.MeshBasicMaterial({ color: 0xffc53d, toneMapped: false });
    this.found = got.day === day ? got.list : []; this.coins = this.map.coins.map(([x, y, z], i) => { const m = new T.Group(), light = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 9, 14, 1, true), flatGlow(0xffc53d, 0.16)); light.position.y = 4; m.add(new T.Mesh(geo, mat), light); m.position.set(x, y + 1, z); m.visible = !this.found.includes(i); this.things.add(m); return m; });
  }
  take(p, a, now) {
    if (p.kind === "nitro") { if (!a.ride) return; a.nitroUntil = now + NITRO_MS; p.at = now + 2500; if (a.me) { play("nitro"); this.say("ניטרו!", 700); } return; }
    if (HEALS[p.kind]) { const f = a.me ? this.room.fight : a.fight, was = f.hp; if (!f.heal(HEALS[p.kind])) return; if (a.me) { play(p.kind === "syringe" ? "inject" : "heal"); this.say(`+${Math.round(f.hp - was)} חיים`, 900); this.fx.spray(v3(a.x, a.y + 1, a.z), 0x4dff8a, 22, 3); } }
    else if (p.kind === "nade") { if (a.nades >= NADES.max) return; a.nades = Math.min(NADES.max, a.nades + NADES.pack); if (a.me) { play("swap"); this.say("עוד רימונים", 900); } }
    else if (a.bot) { if (a.gun !== a.main || a.main === p.kind) return; a.gun = p.kind; a.clips = 3; a.brain.ammo = GUNS[p.kind].ammo; }
    else { const got = a.arms.add(p.kind); if (got === "full") { if (a.arms.list.length > 2 && !a.arms.list.some((g) => g.id === p.kind) && now > (this.fullAt || 0)) { this.fullAt = now + 4000; this.say("הידיים מלאות, 3 נשקים", 1100); } return; } if (got === "new") this.hold(now); play("reload"); this.say((got === "new" ? "קיבלת " : "עוד תחמושת ל") + GUNS[p.kind].name, 1100); }
    p.at = now + PAD_BACK; this.outTaken.push(p.i);
  }

  rearm() { const me = this.me; me.arms = new Arsenal(this.goal?.gun ? this.goal.gun(me.id) : this.room.me.look.gun); me.nades = NADES.start; me.reloading = 0; me.gun = me.arms.held.id; }
  /** Takes in hand what the arsenal says. */
  hold(now) { const me = this.me; me.gun = me.arms.held.id; me.reloading = 0; me.ready = Math.max(me.ready, now + 280); if (me.arms.held.ammo <= 0) this.reload(now); }

  // ---------- shooting ----------
  /** Walls and people along a line. */
  trace(a, o, d, max) {
    const wall = this.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, max); let t = wall.t, who = null, target = null;
    for (const b of this.actors.values()) if (b !== a && this.up(b) && this.foe(a, b)) { const k = rayBody(o.x, o.y, o.z, d.x, d.y, d.z, b.x, b.y, b.z, HIT_R * b.big, HIT_H * b.big); if (k != null && k < t) { t = k; who = b; } }
    if (a.me && this.targets) for (const g of this.targets) if (g.back === 0) { const k = (g.z - o.z) / (d.z || 1e-9); if (k > 0 && k < t && Math.hypot(o.x + d.x * k - g.x, o.y + d.y * k - g.y) < 0.62) { t = k; who = null; target = g; } }
    return { t, who, target, n: wall.n };
  }
  fire(a, o, d, hurt = 1) {
    const g = GUNS[a.gun], color = this.tint(a), from = a.beast.muzzle(v3()), now = clock.now(), f = a.me ? this.room.fight : a.fight, max = g.range, near = this.near(a); a.hideUntil = 0; f.shots++; a.beast.kick = g.kick; this.fx.flash(from, color, 0.55 + g.kick * 0.2); play(a.gun, a.me ? 1 : near * 0.7);
    if (a.gun === "boom") { const h = this.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, max), end = o.clone().addScaledVector(d, h.t - 0.1); this.shells.push({ a, p: o.clone(), d: d.clone(), left: h.t - 0.1, hurt, m: this.fx.ball(from, end, g.speed, color) }); this.outShots.push([a.me ? 0 : a.id, GUN_IDS.indexOf(a.gun), round(end.x), round(end.y), round(end.z)]); return; }
    const sum = new Map(); let mid = null, struck = null;
    for (let i = 0; i < (g.pellets || 1); i++) {
      const e = d.clone(); if (g.spread) { const s = g.spread * (a.me && this.zoom ? 0.5 : 1); e.x += (Math.random() - 0.5) * 2 * s; e.y += (Math.random() - 0.5) * 2 * s; e.z += (Math.random() - 0.5) * 2 * s; e.normalize(); }
      const h = this.trace(a, o, e, max), end = o.clone().addScaledVector(e, h.t); mid ||= end; this.fx.beam(from, end, color, a.gun === "beam" ? 0.045 : g.pellets ? 0.011 : 0.018, a.gun === "beam" ? 0.32 : 0.12);
      if (h.who) { const fall = g.pellets ? Math.max(0.35, 1 - h.t / g.range) : 1; sum.set(h.who, (sum.get(h.who) || 0) + g.damage * fall * hurt); this.fx.spray(end, h.who.glow, 5, 3); } else if (h.t < max) { this.fx.spray(end, color, g.pellets ? 2 : 5, 2.6, h.n); this.fx.flash(end, color, 0.35, 0.12); }
      if (h.target) struck = h.target;
    }
    this.outShots.push([a.me ? 0 : a.id, GUN_IDS.indexOf(a.gun), round(mid.x), round(mid.y), round(mid.z)]);
    if (sum.size) f.hits++; for (const [b, dmg] of sum) this.strike(a, b, dmg, now); if (struck) this.hitTarget(struck, now);
  }
  strike(a, b, dmg, now, fx = 0, special = false) { if (!special) a.charge = Math.min(1, a.charge + dmg / (a.bot ? 700 : 350)); if (a.me) { this.mark = 1; this.markKind = "hit"; this.total = now - (this.totalAt || 0) < 900 && this.lastFoe === b.id ? this.total + dmg : dmg; this.totalAt = now; this.lastFoe = b.id; play("hit", 0.7); } this.room.hit(a.id, b.id, Math.round(dmg), now, fx); }
  hitTarget(g, now) { g.back = now + 2600; this.room.fight.hits++; this.mark = 1; this.markKind = "hit"; play("hit"); this.fx.spray(v3(g.x, g.y, g.z), 0xffb52e, 24, 5); if (this.room.map !== "base") this.onCoins(2, "target"); }
  explode(at, a, hurt, now, kind = 0) {
    const g = BLASTS[kind], foes = []; this.boomAt(at, kind); this.outBooms.push([round(at.x), round(at.y), round(at.z), kind]);
    for (const b of this.actors.values()) { if (!this.up(b) || (!this.foe(a, b) && b !== a)) continue; const d = Math.hypot(b.x - at.x, b.y + 0.9 - at.y, b.z - at.z); if (d > g.splash) continue; if (b === a) { if (a.me) { b.body.vy = Math.max(b.body.vy, 8.5); b.body.air = true; } continue; } if (d > 1.2 && !this.world.sees([at.x, at.y + 0.1, at.z], [b.x, b.y + 1.1, b.z])) continue; foes.push([b, g.damage * (1 - (d / g.splash) * 0.65) * hurt]); }
    if (foes.length && !kind) (a.me ? this.room.fight : a.fight).hits++; for (const [b, dmg] of foes) this.strike(a, b, dmg, now); if (a.me && this.targets) for (const t of this.targets) if (!t.back && Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z) < 2.4) this.hitTarget(t, now);
  }
  boomAt(at, kind = 0) { this.fx.boom(at, BLASTS[kind].color, BLASTS[kind].splash); const d = Math.hypot(at.x - this.me.x, at.z - this.me.z); play("explode", 1 / (1 + d * 0.09)); this.shake = Math.max(this.shake, 0.9 / (1 + d * 0.25)); }
  near(a) { return a.me ? 1 : 1 / (1 + Math.hypot(a.x - this.me.x, a.z - this.me.z) * 0.11); }

  // ---------- news from the room ----------
  event(type, d) {
    const now = clock.now(), name = (id) => this.actors.get(id)?.name || "שחקן";
    if (type === "hurt") {
      if (d.what === "ignored") return; touch(this.me, d.fx, now); const a = this.actors.get(d.by); if (a) this.hurtMarks.push({ x: a.x, z: a.z, t: 1 }); this.shake = Math.max(this.shake, d.what === "blocked" ? 0.12 : 0.3); play(d.what === "blocked" ? "whiz" : "hurt", 0.7); buzz(d.what === "down" ? [70, 40, 110] : d.what === "blocked" ? 12 : 35); this.red = d.what === "blocked" ? 0 : 1;
      this.me.beast.flinch = d.what === "blocked" ? 0.3 : 1;
      if (d.what === "down") { play("down"); muffle(true); this.killer = d.by; this.zoom = false; this.stage.zoom(1); this.fx.spray(v3(this.me.x, this.me.y + 1, this.me.z), this.me.glow, 40, 5); }
    }
    if (type === "bothurt" && d.what !== "ignored" && this.actors.has(d.id)) { const a = this.actors.get(d.id); touch(a, d.fx, now); a.beast.flinch = 1; }
    if (type === "score") { const hit = this.actors.get(d.to); if (hit) hit.beast.flinch = 1; if (d.what === "blocked") this.markKind = "blocked"; if (d.what === "down") { this.mark = 1.6; this.markKind = "down"; this.kills = [...this.kills.filter((t) => now - t < 5000), now]; const n = this.kills.length; play("up", 0.8); buzz(45); this.say(n === 1 ? "חיסלת את " + name(d.to) : ["", "", "כפולה!", "שלישייה!", "רביעייה!"][n] || "בלתי נעצר!", 1500); if (n > 1) say(["", "", "כפולה", "שלישייה", "רביעייה"][n] || "בלתי נעצר"); this.room.fight.heal(15); this.me.charge = Math.min(1, this.me.charge + 0.15); if (this.room.open) this.onCoins(5, "camp"); } }
    if (type === "feed") { const a = this.actors.get(d.id); if (a && !a.me) this.fx.spray(v3(a.x, a.y + 1, a.z), a.glow, 34, 4.5); if (this.goal?.quiet) return; const row = document.createElement("div"), p = document.createElement("b"), q = document.createElement("b"); p.textContent = d.by === this.me.id ? "אתה" : name(d.by); q.textContent = d.id === this.me.id ? "אותך" : name(d.id); row.append(p, d.by === this.me.id ? " חיסלת " : " חיסל ", d.id === this.me.id ? "" : "את ", q); if (d.by === this.me.id || d.id === this.me.id) row.className = "mine"; this.hud.feed.prepend(row); while (this.hud.feed.children.length > 4) this.hud.feed.lastChild.remove(); setTimeout(() => row.remove(), 5200); }
  }
  /** Big words, a sound, and maybe the announcer. */
  tell(text, sound, voice) { this.say(text, 1700); play(sound, 0.8); if (voice) say(voice); }
  say(text, ms = 1200) { const h = this.hud.big; h.textContent = text; h.classList.remove("pop"); void h.offsetWidth; h.classList.add("pop"); clearTimeout(this.bigT); this.bigT = setTimeout(() => { h.textContent = ""; }, ms); }
  /** Positions, shots, explosions and pickups of another phone. */
  receive(m, now) {
    if (m.r !== this.room.myRound || !Array.isArray(m.a)) return; const s = ((this.senders ||= new Map()).get(m.from)) || { off: Infinity, gap: 100 }; this.senders.set(m.from, s);
    if (m.t <= s.t) return this.shotsOf(m); const off = now - m.t; s.off = off < s.off ? off : s.off + (off - s.off) * 0.01; if (s.t) s.gap += (Math.min(400, m.t - s.t) - s.gap) * 0.1; s.jit = (s.jit || 20) + (Math.abs(off - s.off) - (s.jit || 20)) * 0.08; s.t = m.t;
    for (const e of m.a) { const id = e[0] === 0 ? m.from : String(e[0]), a = this.actors.get(id); if (!a || a.me || (e[0] !== 0 && (m.from !== this.room.host?.id || !a.bot))) continue; a.from = s; a.gun = GUN_IDS[e[7]] || a.gun; a.buf.push({ t: m.t, x: e[1] / 100, y: e[2] / 100, z: e[3] / 100, yaw: e[4] / 100, pitch: e[5] / 100, flags: e[6], ride: e[8] | 0, hy: (e[9] || 0) / 100 }); if (a.buf.length > 30) a.buf.shift(); }
    this.shotsOf(m);
  }
  shotsOf(m) {
    for (const [id, g, x, y, z] of (m.s || []).slice(0, 24)) { const a = this.actors.get(id === 0 ? m.from : String(id)), gun = GUN_IDS[g]; if (!a || a.me || !gun) continue; a.gun = gun; a.beast.setGun(gun, a.paint); const from = a.beast.muzzle(v3()), end = v3(x / 100, y / 100, z / 100), G = { ...GUNS[gun], color: this.tint(a) }; a.beast.kick = G.kick; this.fx.flash(from, G.color, 0.7); play(gun, this.near(a) * 0.7);
      if (gun === "boom") { this.fx.ball(from, end, G.speed, G.color); continue; } for (let i = 0; i < (G.pellets || 1); i++) { const e = end.clone(); if (i) { const l = from.distanceTo(end) * G.spread; e.x += (Math.random() - 0.5) * 2 * l; e.y += (Math.random() - 0.5) * 2 * l; e.z += (Math.random() - 0.5) * 2 * l; } this.fx.beam(from, e, G.color, gun === "beam" ? 0.045 : 0.018, gun === "beam" ? 0.32 : 0.12); } this.fx.spray(end, G.color, 4, 2.6);
      const d = end.clone().sub(from), k = Math.max(0, Math.min(1, v3(this.me.x, this.me.y + 1.2, this.me.z).sub(from).dot(d) / d.lengthSq())); if (k > 0.05 && from.addScaledVector(d, k).distanceTo(v3(this.me.x, this.me.y + 1.2, this.me.z)) < 1.6) play("whiz", 0.8); }
    this.moves.receive(m, clock.now());
    for (const [x, y, z, kind] of (m.e || []).slice(0, 8)) { const at = v3(x / 100, y / 100, z / 100); if (kind === 1) this.moves.gone(at); else for (const b of this.fx.balls) if (b.life > 0 && b.position.distanceTo(at) < 5) { b.life = 0; b.visible = false; } this.boomAt(at, kind === 1 ? 1 : 0); }
    for (const i of m.u || []) if (this.pads[i]) this.pads[i].at = clock.now() + PAD_BACK;
  }
  ship(now) {
    const p2p = now - this.lastOut; if (p2p < 48) return;
    const row = (a, id) => [id, round(a.x), round(a.y), round(a.z), round(wrap(a.yaw)), round(a.pitch), a.flags, GUN_IDS.indexOf(a.gun), ...(a.ride ? [a.ride.i + 1, round(a.ride.yaw)] : [])], a = [row(this.me, 0)]; if (this.room.isHost) for (const b of this.actors.values()) if (b.bot) a.push(row(b, b.id));
    const m = { k: "p", r: this.room.myRound, t: now, a }; if (this.outShots.length) m.s = this.outShots.slice(-24); if (this.outBooms.length) m.e = this.outBooms; if (this.outTaken.length) m.u = this.outTaken; const { out, shown } = this.moves; if (out.length) m.g = out; if (shown.length) m.w = shown;
    if (this.send(m, now) === false) return; this.moves.out = []; this.moves.shown = []; this.lastOut = now; this.outShots = []; this.outBooms = []; this.outTaken = [];
  }

  // ---------- every picture ----------
  frame(dt, frozen) {
    const now = clock.now(), room = this.room, me = this.me; this.now = now; this.time = (this.time || 0) + dt; const started = now >= this.startAt, live = started && !frozen;
    const left = Math.ceil((this.startAt - now) / 1000); if (!started && left !== this.count && left <= 3 && left > 0) { this.count = left; this.say(String(left), 950); play("beep"); } if (started && this.count !== 0) { if (this.count) { this.say("קדימה!", 900); play("go"); say("קדימה"); } this.count = 0; }
    if (!room.open && !room.story && live && room.left(now) < 30000 && !this.late) { this.late = true; music("last"); this.say("30 שניות אחרונות", 1600); say("שלושים שניות אחרונות"); }
    this.moveMe(dt, now, live); for (const a of this.actors.values()) if (!a.me) a.bot && room.isHost ? this.moveBot(a, dt, now, live) : this.follow(a, dt, now);
    for (const s of [...this.shells]) { const step = Math.min(s.left, GUNS.boom.speed * dt); let t = step, hit = false; for (const b of this.actors.values()) if (b !== s.a && this.up(b) && this.foe(s.a, b)) { const k = rayBody(s.p.x, s.p.y, s.p.z, s.d.x, s.d.y, s.d.z, b.x, b.y, b.z, HIT_R * b.big + 0.15, HIT_H * b.big); if (k != null && k <= t) { t = k; hit = true; } } s.p.addScaledVector(s.d, t); s.left -= t; if (hit || s.left <= 0.01) { this.shells.splice(this.shells.indexOf(s), 1); if (s.m) { s.m.life = 0; s.m.visible = false; } this.explode(s.p, s.a, s.hurt, now); } }
    this.moves.update(dt, now); this.goal?.step(dt, now, live); if (this.flags) this.field(dt, now, live); if (this.map.life) surf(true); if (this.map.life) { const e = this.stage.camera, d = e.getWorldDirection(v3()); this.map.life.eye = { x: e.position.x, z: e.position.z, dx: d.x, dz: d.z }; } this.map.life?.update(dt, [...this.actors.values()].filter((a) => this.up(a)), true); this.watch(dt, frozen); const cam = this.stage.camera.position, look = this.stage.camera.getWorldDirection(v3());
    for (const a of this.actors.values()) {
      const vx = (a.x - (a.lastX ?? a.x)) / dt, vz = (a.z - (a.lastZ ?? a.z)) / dt; a.lastX = a.x; a.lastZ = a.z; const raw = Math.hypot(vx, vz), v = Math.min(8, raw), k = Math.min(1, dt * 12); if (raw < 60) a.speedRaw = (a.speedRaw || 0) + (raw - (a.speedRaw || 0)) * k; a.speed += ((v > 40 ? 0 : v) - a.speed) * k; const fwd = -vx * Math.sin(a.yaw) - vz * Math.cos(a.yaw), side = vx * Math.cos(a.yaw) - vz * Math.sin(a.yaw);
      const dx = a.x - cam.x, dz = a.z - cam.z, d = Math.hypot(dx, dz), seen = d < 5 || (dx * look.x + dz * look.z) / d > (this.stage.camera.aspect > 1 ? 0.45 : 0.6); a.beast.setGun(a.gun, a.paint);
      const f = this.room.fightOf(a.id), safe = a.flags & 8; a.beast.update(dt, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch, speed: a.speed, side: v > 0.5 ? side / v : 0, back: fwd < -0.5, air: a.flags & 1, down: a.flags & 4, shield: a.flags & 2, load: a.flags & 32, ride: a.ride && !(a.flags & 4) ? a.ride.m && { yaw: a.ride.yaw, tilt: a.ride.m.rotation.x, lean: a.ride.m.rotation.z } : null, hidden: !seen || a.y < -40 || (safe && Math.sin(now / 45) > 0.5) || (a.flags & 16 && (this.foe(me, a) || Math.sin(now / 60) > -0.4)) || (a.me && this.zoom) });
      if (a.beast.root.scale.x !== a.big) a.beast.root.scale.setScalar(a.big); if (seen) a.beast.detail(Math.max(0.06, (a.me ? 0.6 : d < 5 ? 0.55 : d < 12 ? 0.34 : d < 24 ? 0.17 : 0.08) * this.stage.fur)); a.dist = d; if (a.beast.stepped && d < 14 && v > 1.5) play(this.map.life && a.y < -0.05 ? "splash" : "step", (a.me ? 0.3 : 0.5) / (1 + d * 0.25)); if (a.wasDown && !(a.flags & 4) && a.y > -40) { this.fx.ring(v3(a.x, a.y + 0.9, a.z), a.glow, 1.7, 0.5); this.fx.spray(v3(a.x, a.y + 0.6, a.z), a.glow, 26, 3.5); } a.wasDown = a.flags & 4; a.hp = f ? f.hp / f.maxHp || f.hp / f.max : 1;
    }
    this.bikes.update(dt); this.props(dt, now, live); this.fx.update(dt); if (live || !started) this.ship(now); this.draw(dt, now, live); this.stage.shine(me.x, me.y, me.z);
  }
  /** The flags: the host decides, everybody shows. */
  field(dt, now, live) {
    const h = this.room.host; if (this.room.isHost && live) {
      if (!h.flags) h.flags = newFlags(this.bases);
      const men = [...this.actors.values()].map((a) => ({ id: a.id, team: a.team, x: a.x, y: a.y, z: a.z, up: this.up(a) && (this.room.fightOf(a.id)?.hp ?? 1) > 0, floor: this.world.floor(a.x, a.z, a.y + 0.3) }));
      if (stepFlags(h, this.bases, men, now)) this.room.beat(true, now);
    }
    if (h.flags) this.flags.news(); this.flags.update(dt);
  }
  moveMe(dt, now, live) {
    const me = this.me, b = me.body, f = this.room.fight, c = this.controls.read(), v = this.view, slow = this.zoom ? 0.4 : this.stick2 ? 0.55 : 1;
    if (f.tick(now)) { this.spawn(me); v.yaw = me.yaw; v.pitch = 0; this.rearm(); me.dash = null; me.slowUntil = me.blindUntil = 0; muffle(false); play("up"); this.room.soon = now; }
    const down = f.hp <= 0; v.yaw = wrap(v.yaw - c.lookX * slow); v.pitch = Math.max(-1.15, Math.min(0.95, v.pitch - c.lookY * slow)); me.yaw = down ? me.yaw : v.yaw; me.pitch = down ? 0 : v.pitch;
    const walk = live && !down, sp = this.speed * slowed(me, now) * (this.flags?.carriedBy(me.id) ? FLAG.slow : 1) * (this.zoom ? 0.5 : 1) * (c.y < -0.3 ? 0.82 : 1) * dt, s = Math.sin(v.yaw), k = Math.cos(v.yaw), mx = walk ? (-s * c.y + k * c.x) * sp : 0, mz = walk ? (-k * c.y - s * c.x) * sp : 0; if (walk && c.pressed.has("jump") && !b.air) { b.vy = me.ride ? RIDE.hop : JUMP; b.air = true; play("jump"); } if (down && me.ride) this.bikes.leave(me); const near = !me.ride && walk && !this.race && this.bikes.near(me); this.canRide = !!near || (!!me.ride && !this.race); if (walk && c.pressed.has("bike") && this.canRide) { if (me.ride) this.bikes.leave(me); else { this.bikes.mount(me, near); v.yaw = near.yaw; } } if (me.ride) for (const o of this.actors.values()) if (o !== me && o.ride === me.ride && o.id < me.id && this.up(o)) { this.bikes.leave(me); if (this.race) this.saddle(me); break; }
    if (me.ride) { this.bikes.drive(me, walk ? -s * c.y + k * c.x : 0, walk ? -k * c.y - s * c.x : 0, dt, now, slowed(me, now) * (this.flags?.carriedBy(me.id) ? FLAG.slow : 1)); if (c.lookX || c.lookY || c.fire) this.lookAt = now; else if (now - (this.lookAt || 0) > 700 && me.ride && Math.abs(me.ride.speed) > 2) v.yaw = wrap(v.yaw + wrap(me.ride.yaw - v.yaw) * Math.min(1, dt * 1.7)); } else this.world.move(b, mx, mz, dt); if (walk) this.moves.carry(me, dt, now); else me.dash = null; me.x = b.x; me.z = b.z; me.y += (b.y - me.y) * (b.air ? 1 : Math.min(1, dt * 18));
    if (walk) for (let i = 0; i < 3; i++) if (c.pressed.has("gun" + i) && me.arms.pick(i)) { play("swap"); this.hold(now); }
    const g = GUNS[me.gun], held = me.arms.held; if (c.pressed.has("zoom") && walk && (g.zoom || this.zoom)) { this.zoom = !this.zoom; this.stage.zoom(this.zoom ? 3 : 1); } if (this.zoom && !g.zoom) { this.zoom = false; this.stage.zoom(1); }
    if (c.pressed.has("shield") && walk && now >= this.shieldReady) { const q = SHIELDS[this.room.me.look.shield]; f.shield(now, q.absorb); this.shieldReady = now + q.wait; play("shieldup"); this.room.soon = now; }
    if (walk) { const full = me.charge >= 1; me.charge = Math.min(1, me.charge + (dt * 1000) / POWER_MS); if (!full && me.charge >= 1) { play("ready"); this.say("המכה המיוחדת מוכנה", 1200); } }
    if (me.reloading && now >= me.reloading) { me.reloading = 0; me.arms.fill(); } if (c.pressed.has("reload") && walk) this.reload(now); this.aim(); this.stick2 = this.controls.touches.size && this.onFoe;
    const auto = this.settings.auto && this.onFoe && this.onFoeFor > 0.12; if (c.pressed.has("nade") && walk && now >= (me.nadeAt || 0)) { if (me.nades > 0) { me.nades--; this.thrown = (this.thrown || 0) + 1; me.nadeAt = now + 600; f.safeUntil = Math.min(f.safeUntil, now); this.moves.toss(me, this.aimDir.clone().multiplyScalar(15).add(v3(0, 3.2, 0)), now); } else play("empty"); }
    if (c.pressed.has("power") && walk && !me.dash) { if (me.charge < 1) play("empty"); else if (this.moves.use(me, now)) { this.used = (this.used || 0) + 1; f.safeUntil = Math.min(f.safeUntil, now); this.say(POWERS[me.kind].name + "!", 1100); } else { play("empty"); this.say("אין יריב בטווח", 900); } }
    this.onFoeFor = this.onFoe ? (this.onFoeFor || 0) + dt : 0;
    if (walk && (c.fire || auto) && now >= me.ready && !me.reloading) {
      if (held.ammo <= 0) { this.reload(now); play("empty"); }
      else { held.ammo--; me.ready = now + g.cooldown; const o = v3(b.x, me.y + EYE, b.z), d = this.aimAt.clone().sub(o); if (d.length() < 0.8) d.copy(this.aimDir); this.fire(me, o, d.normalize()); f.safeUntil = Math.min(f.safeUntil, now); v.pitch = Math.min(0.95, v.pitch + g.kick * 0.004); if (held.ammo <= 0) this.reload(now); }
    }
    if (this.flags?.carriedBy(me.id)) me.hideUntil = 0;
    me.flags = (b.air ? 1 : 0) | (f.shielded(now) ? 2 : 0) | (f.hp <= 0 ? 4 : 0) | (now < f.safeUntil ? 8 : 0) | (now < (me.hideUntil || 0) ? 16 : 0) | (me.reloading ? 32 : 0); if (walk) for (const p of this.pads) if (now >= p.at && Math.hypot(p.x - b.x, p.z - b.z) < 1 && Math.abs(p.y - b.y) < 1.2) this.take(p, me, now);
  }
  reload(now) { const me = this.me, g = GUNS[me.gun]; if (me.reloading || me.arms.held.ammo >= g.ammo) return; if (me.arms.drop()) return this.hold(now); if (!me.arms.held.left) return; me.reloading = now + g.reload * this.reloadK; play("reload"); }
  /** Finds the point under the cross, and leans gently towards an enemy who is almost there. */
  aim() {
    const v = this.view, me = this.me, cam = this.stage.camera.position, d = v3(-Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), -Math.cos(v.yaw) * Math.cos(v.pitch)); this.aimDir = d; const skip = Math.max(0, (me.x - cam.x) * d.x + (me.y + EYE - cam.y) * d.y + (me.z - cam.z) * d.z) + 0.3, o = cam.clone().addScaledVector(d, skip); this.onFoe = null;
    if (this.controls.touches.size || this.settings.auto) { let best = 0.05, bd = null; for (const b of this.actors.values()) if (b !== me && this.up(b) && this.foe(me, b) && !(b.flags & 16)) { const q = v3(b.x, Math.max(b.y + 0.5, Math.min(b.y + 1.55, o.y + d.y * 10)), b.z).sub(o), l = q.length(); q.y = b.y + 1.05 - o.y + Math.max(-0.5, Math.min(0.5, d.y * l - (b.y + 1.05 - o.y))); q.normalize(); const an = Math.acos(Math.min(1, q.dot(d))); if (an < Math.min(0.075, best + 0.35 / l) && an < (bd?.an ?? 9) && l < GUNS[me.gun].range && this.world.sees([o.x, o.y, o.z], [b.x, b.y + 1.2, b.z])) bd = { q, an }; } if (bd) d.copy(bd.q); }
    const h = this.trace(me, o, d, 200); this.aimAt = o.addScaledVector(d, h.t); this.onFoe = h.who || h.target;
  }
  moveBot(a, dt, now, live) {
    a.fight = this.room.botFights.get(a.id); if (!a.fight) return; const wait = this.goal?.hold?.(a, now); if (wait === "still") return; if (wait && (a.y < -40 || (a.fight.hp <= 0 && !a.fight.isDown(now)))) { a.y = a.body.y = -50; a.flags = 4; return; } // waits outside for its wave
    if (!a.brain || a.y < -40) { const been = a.y > -40; if (!been) this.spawn(a); a.body.x = a.x; a.body.y = a.y; a.body.z = a.z; a.brain = new Brain(a, this.room.cfg.skill, this.room.open ? this.campOf(a) : null); this.goal?.arm?.(a); }
    if (a.fight.tick(now)) { this.goal?.arm?.(a); this.spawn(a); a.gun = a.main; a.nades = NADES.start; a.dash = null; a.slowUntil = 0; a.brain.reset(); this.room.soon ||= now + 60; }
    if (this.race) { this.raceBot(a, dt, now, live); } else if (a.fight.hp > 0 && live) { if (a.fight.hp < 45 && !a.shieldAt) { a.shieldAt = 1; if (Math.random() < 0.6) a.fight.shield(now, 30); } if (a.fight.hp > 80) a.shieldAt = 0; const foes = [...this.actors.values()].filter((b) => this.foe(a, b) && this.up(b) && !(b.flags & 24)); a.charge = Math.min(1, a.charge + (dt * 1000) / (POWER_MS * 1.4)); a.slowK = slowed(a, now) * (this.flags?.carriedBy(a.id) ? FLAG.slow : 1); if (this.flags?.carriedBy(a.id)) a.hideUntil = 0; this.moves.carry(a, dt, now);
      a.brain.update(dt, now, this.world, foes, this.pads, { order: this.flags ? this.flags.order(a, +a.id.slice(3), +a.id.slice(3) % 6 > 3) : this.goal?.order?.(a, +a.id.slice(3)), toss: (q, t, hurt) => this.moves.toss(q, v3().copy(lob({ x: q.x, y: q.y + 1.5, z: q.z }, { x: t.x, y: t.y + 0.4, z: t.z })), now, hurt), power: (q, hurt) => this.moves.use(q, now, hurt), fire: (q, hurt) => { const e = this.room.cfg.skill === 2 ? 0.012 : 0.022, d = v3(-Math.sin(a.yaw) * Math.cos(a.pitch) + (Math.random() - 0.5) * e, Math.sin(a.pitch) + (Math.random() - 0.5) * e, -Math.cos(a.yaw) * Math.cos(a.pitch) + (Math.random() - 0.5) * e).normalize(); this.fire(q, v3(a.x, a.y + EYE * a.big, a.z), d, hurt * (this.goal?.hurt ?? 1)); } }); for (const p of this.pads) if (now >= p.at && Math.hypot(p.x - a.body.x, p.z - a.body.z) < 1 && Math.abs(p.y - a.body.y) < 1.2) this.take(p, a, now); }
    a.x = a.body.x; a.z = a.body.z; a.y += (a.body.y - a.y) * (a.body.air ? 1 : Math.min(1, dt * 16)); a.flags = (a.body.air ? 1 : 0) | (a.fight.shielded(now) ? 2 : 0) | (a.fight.hp <= 0 ? 4 : 0) | (now < a.fight.safeUntil ? 8 : 0) | (now < (a.hideUntil || 0) ? 16 : 0) | (now < (a.loadUntil || 0) ? 32 : 0);
  }
  /** A computer rider follows the way between the gates, and shoots at whoever is right ahead. */
  raceBot(a, dt, now, live) {
    if (a.fight.hp <= 0) { this.bikes.leave(a); return; } if (!a.ride) this.saddle(a); const skill = this.room.cfg.skill, k = a.ride, n = +a.id.slice(3), done = this.goal.passed(a.id) >= this.goal.gates.length * 3, [x, z] = this.goal.lead(a), dx = x - a.body.x, dz = z - a.body.z, l = Math.hypot(dx, dz) || 1, push = !live || done ? 0 : [0.74, 0.84, 0.94][skill] + ((n * 37) % 10) * 0.006;
    this.bikes.drive(a, (dx / l) * push, (dz / l) * push, dt, now, slowed(a, now)); a.yaw = k.yaw; a.pitch = 0; if (live && !done) { a.stall = Math.abs(k.speed) < 1.5 ? (a.stall || 0) + dt : 0; if (a.stall > 1.6) { a.stall = 0; a.body.x = x; a.body.z = z; a.body.y = this.world.floor(x, z, this.world.height(x, z) + 0.5); k.speed = 4; } } for (const p of this.pads) if (now >= p.at && Math.hypot(p.x - a.body.x, p.z - a.body.z) < 1.4) this.take(p, a, now);
    if (live && now > (a.shotAt || 0) && skill && this.goal.passed(a.id) > 0) { a.shotAt = now + 900 + Math.random() * 2200; const f = [...this.actors.values()].find((o) => this.foe(a, o) && this.up(o) && Math.hypot(o.x - a.x, o.z - a.z) < 26 && Math.abs(wrap(Math.atan2(a.x - o.x, a.z - o.z) - a.yaw)) < 0.5); if (f) this.fire(a, v3(a.x, a.y + EYE, a.z), v3(f.x - a.x, f.y + 1 - a.y - EYE, f.z - a.z).normalize().add(v3((Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.06)).normalize(), 0.6); }
  }
  /** Other phones' fighters are shown a moment late, so that they move smoothly. */
  follow(a, dt, now) {
    const q = a.buf, s = a.from; if (!q.length || !s) return; const at = now - s.off - Math.min(420, s.gap * 1.3 + (s.jit || 0) * 1.6 + 15); while (q.length > 2 && q[1].t <= at) q.shift(); const p = q[0], n = q[1] || p, span = n.t - p.t, k = span > 0 ? Math.max(0, Math.min(1.25, (at - p.t) / span)) : 1;
    a.ride = this.bikes.list[(k >= 0.5 ? n : p).ride - 1] || null; a.heading = p.hy + wrap(n.hy - p.hy) * Math.min(1, k); const far = Math.hypot(n.x - p.x, n.z - p.z) > (a.ride ? 16 : 6), e = far ? (k >= 1 ? 1 : 0) : k; a.x = p.x + (n.x - p.x) * e; a.y = p.y + (n.y - p.y) * e; a.z = p.z + (n.z - p.z) * e; if (far) { a.lastX = a.x; a.lastZ = a.z; } a.yaw = p.yaw + wrap(n.yaw - p.yaw) * Math.min(1, e); a.pitch = p.pitch + (n.pitch - p.pitch) * Math.min(1, e); a.flags = (k >= 0.5 ? n : p).flags; a.body.x = a.x; a.body.y = a.y; a.body.z = a.z;
  }
  watch(dt, frozen) {
    const cam = this.stage.camera, me = this.me, v = this.view, tall = cam.aspect < 1; this.shake = this.settings.calm ? 0 : Math.max(0, this.shake - dt * 1.7); if (frozen) v.yaw += dt * 0.25;
    const pitch = frozen ? -0.28 : v.pitch, down = me.flags & 4, d = v3(-Math.sin(v.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(v.yaw) * Math.cos(pitch)), right = v3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)), side = this.zoom || frozen ? 0 : tall ? 0.58 : 0.72, p = v3(me.x, me.y + (down ? 1 : this.zoom ? 1.5 : 1.72), me.z);
    const s = side ? Math.min(side, Math.max(0, this.world.ray(p.x, p.y, p.z, right.x, 0, right.z, side + 0.2).t - 0.2)) : 0; p.addScaledVector(right, s); const want = this.zoom ? 0.02 : frozen ? 5 : down ? 4.6 : me.ride ? (tall ? 5 : 4.3) : tall ? 3.3 : 2.9, free = this.world.ray(p.x, p.y, p.z, -d.x, -d.y, -d.z, want + 0.25).t - 0.25; this.dist = Math.min(Math.max(0.05, free), this.dist + (want - this.dist) * Math.min(1, dt * 7)); if (this.zoom) this.dist = 0.02;
    cam.position.copy(p).addScaledVector(d, -this.dist); const w = this.shake * this.shake * 0.09; cam.lookAt(cam.position.clone().add(d)); cam.rotateZ((this.roll = (this.roll || 0) + ((frozen || this.zoom || this.settings.calm ? 0 : me.beast.sway * -0.014) - (this.roll || 0)) * Math.min(1, dt * 6))); this.stage.rush(this.zoom || frozen ? 0 : me.ride ? Math.min(3, Math.abs(me.ride.speed) / 7) : Math.min(1, me.speed / 6)); if (w) { cam.rotation.z += (Math.random() - 0.5) * w; cam.position.y += (Math.random() - 0.5) * w * 2; }
    if (this.dist < 0.8) me.beast.root.visible = false;
  }
  props(dt, now, live) {
    for (const p of this.pads) { const on = now >= p.at, close = Math.hypot(p.x - this.me.x, p.z - this.me.z) < 34; for (const o of p.lit) o.visible = on && (o !== p.item || close); if (on) { p.item.rotation.y += dt * 1.6; p.item.position.y = 0.95 + Math.sin(this.time * 2 + p.i) * 0.07; } }
    if (this.targets) for (const g of this.targets) { if (g.back && now >= g.back) g.back = 0; g.tilt += ((g.back ? 1.45 : 0) - g.tilt) * Math.min(1, dt * 11); g.g.rotation.x = g.tilt; if (g.i % 2) { g.x = g.x0 + Math.sin(this.time * 0.9 + g.i) * 2; g.g.position.x = g.x; } }
    if (this.coins) this.coins.forEach((m, i) => { if (!m.visible) return; m.rotation.y += dt * 2; if (live && Math.hypot(m.position.x - this.me.x, m.position.y - 1 - this.me.y, m.position.z - this.me.z) < 1.5) { m.visible = false; this.found.push(i); play("coin"); this.fx.spray(m.position, 0xffc53d, 30, 5); this.onCoins(25, "found"); this.say("+25 מטבעות", 1200); try { localStorage.setItem("zap-coins-found", JSON.stringify({ day: new Date().toDateString(), list: this.found })); } catch { /* full */ } } });
  }
  /** Names, health bars, radar, cross and numbers. */
  draw(dt, now, live) {
    const h = this.hud, me = this.me, f = this.room.fight, c = h.over, g = (this.pen ||= c.getContext("2d")), k = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); } g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); if (!live && now >= this.startAt) return;
    const cam = this.stage.camera, eye = [cam.position.x, cam.position.y, cam.position.z], q = v3(), team = this.room.open || this.room.teams; if (h.bike) h.bike.hidden = !this.canRide || !live; cam.updateMatrixWorld(); g.textAlign = "center"; g.direction = "rtl"; g.lineJoin = "round";
    for (const a of this.actors.values()) {
      if (a.me || !this.up(a)) continue; const foe = this.foe(me, a); if (foe && a.flags & 16) { a.visible = false; continue; } if (foe) { if (now > (a.checkAt || 0)) { a.checkAt = now + 180 + Math.random() * 60; a.visible = a.dist < 45 && this.world.sees(eye, [a.x, a.y + 1.5, a.z]); } if (!a.visible) continue; }
      q.set(a.x, a.y + (a.ride ? 2.45 : 2.2 * a.big), a.z).project(cam); if (q.z > 1 || Math.abs(q.x) > 1.1) continue; const x = (q.x * 0.5 + 0.5) * W, y = (0.5 - q.y * 0.5) * H, s = Math.max(0.72, Math.min(1.1, 9 / a.dist + 0.5)), color = team ? css(TEAM[a.team]) : "#ffd9d2"; g.font = `700 ${13.5 * s}px Plex,sans-serif`; g.lineWidth = 3; g.strokeStyle = "rgba(10,12,8,.75)"; g.strokeText(a.name, x, y); g.fillStyle = color; g.fillText(a.name, x, y);
      const w = 46 * s; g.fillStyle = "rgba(10,12,8,.65)"; g.fillRect(x - w / 2 - 1, y + 4, w + 2, 6); g.fillStyle = foe ? "#ff5a4a" : "#4dff8a"; g.fillRect(x - w / 2, y + 5, w * Math.max(0, Math.min(1, a.hp)), 4);
    }
    for (const [end, color, most, all] of [[me.blindUntil, "214,168,88", 0.86, 2600], [me.slowUntil, "120,205,255", 0.3, 2800]]) if (now < (end || 0) && f.hp > 0) { g.fillStyle = `rgba(${color},${most * Math.min(1, ((end - now) / all) * 1.8)})`; g.fillRect(0, 0, W, H); }
    if (this.flags && !this.zoom) this.flags.signs(g, W, H, cam); if (this.hint) sign(g, W, H, cam, me, this.hint.x, this.hint.y, this.hint.z, "#f0702c", this.hint.text); if (this.goal?.signs && !this.zoom) this.goal.signs(g, W, H, cam);
    const cx = W / 2, cy = H / 2; if (this.zoom) { const r = Math.min(W, H) * 0.42; g.fillStyle = "rgba(4,6,4,.88)"; g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, r, 0, 7, true); g.fill(); g.strokeStyle = css(this.tint(me)); g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.moveTo(cx - r, cy); g.lineTo(cx - 14, cy); g.moveTo(cx + 14, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy + 14); g.lineTo(cx, cy + r); g.stroke(); }
    if (!(me.flags & 4)) { const e = 7 + GUNS[me.gun].spread * 190 + me.beast.kick * 5; g.strokeStyle = this.onFoe ? "#ff5a4a" : "#fff"; g.lineWidth = 2.5; g.shadowColor = "#000"; g.shadowBlur = 3; g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + x * e, cy + y * e); g.lineTo(cx + x * (e + 8), cy + y * (e + 8)); } g.stroke(); g.fillStyle = g.strokeStyle; g.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4); g.shadowBlur = 0; }
    if (this.mark > 0) { this.mark -= dt * 4; const a = 9 + (1 - Math.min(1, this.mark)) * 5; g.globalAlpha = Math.min(1, this.mark); g.strokeStyle = this.markKind === "down" ? "#ff5a4a" : this.markKind === "blocked" ? "#5aa0ff" : "#fff"; g.lineWidth = this.markKind === "down" ? 4 : 3; g.beginPath(); for (const x of [-1, 1]) for (const y of [-1, 1]) { g.moveTo(cx + x * a, cy + y * a); g.lineTo(cx + x * (a + 9), cy + y * (a + 9)); } g.stroke(); g.globalAlpha = 1; }
    if (now - (this.totalAt || 0) < 900) { g.font = "700 32px Karantina,sans-serif"; g.strokeStyle = "rgba(10,12,8,.8)"; g.lineWidth = 4; g.strokeText(Math.round(this.total), cx + 36, cy - 20); g.fillStyle = "#f5e9c4"; g.fillText(Math.round(this.total), cx + 36, cy - 20); }
    this.hurtMarks = this.hurtMarks.filter((m) => (m.t -= dt * 0.9) > 0); for (const m of this.hurtMarks) { const a = Math.atan2(-(m.x - me.x), -(m.z - me.z)) - this.view.yaw, r = Math.min(W, H) * 0.3; g.save(); g.translate(cx, cy); g.rotate(-a); g.globalAlpha = m.t; g.fillStyle = "#ff4a3a"; g.beginPath(); g.arc(0, 0, r, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3); g.arc(0, 0, r - 12, -Math.PI / 2 + 0.22, -Math.PI / 2 - 0.22, true); g.fill(); g.restore(); }
    this.radar(g, W); this.red = Math.max(0, (this.red || 0) - dt * 2.2); h.red.style.opacity = Math.max(this.red * 0.8, f.hp > 0 && f.hp < 30 ? 0.4 + Math.sin(this.time * 6) * 0.15 : 0);
    if (now < (this.nextHud || 0)) return; this.nextHud = now + 90; const G = GUNS[me.gun], set = (el, t) => { if (el.textContent !== t) el.textContent = t; }, left = this.room.story ? this.goal.secs * 1000 : Math.min(this.room.length, this.room.left(now)); set(h.clock, this.room.cfg.map === "base" ? "הבסיס" : this.room.open ? "אימון" : `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`); h.clock.classList.toggle("late", !this.room.open && !this.room.story && left < 30000);
    set(h.hpnum, String(Math.max(0, Math.round(f.hp)))); h.hpbar.style.width = (f.hp / f.maxHp) * 100 + "%"; h.hpbar.classList.toggle("low", f.hp < 35); h.absorb.style.width = f.shielded(now) ? Math.min(100, (f.absorb / f.maxHp) * 100) + "%" : "0"; set(h.ammo, me.reloading ? "טוען" : String(me.arms.held.ammo)); this.carried(h, me, set); set(h.gun, G.name); h.fire.style.setProperty("--c", css(G.color)); h.zoom.hidden = !G.zoom;
    const wait = Math.max(0, this.shieldReady - now), full = SHIELDS[this.room.me.look.shield].wait; h.shield.style.setProperty("--wait", (wait / full) * 100 + "%"); h.shield.classList.toggle("ready", !wait); const down = f.hp <= 0; h.back.hidden = !down || !live; if (down) { set(h.backnum, String(Math.max(1, Math.ceil((f.downUntil - now) / 1000)))); set(h.backby, this.actors.has(this.killer) ? "חוסלת על ידי " + this.actors.get(this.killer).name : ""); }
    const rows = this.room.score(), i = rows.findIndex((r) => r.id === me.id); if (this.room.cfg.map === "base") set(h.score, this.room.clan || ""); else if (this.room.open) set(h.score, "חיסולים " + (rows[i]?.kills || 0)); else if (this.goal?.text) set(h.score, this.goal.text(rows, i)); else if (team) { const t = this.goal?.score ? this.goal.score() : this.flags ? this.room.host.caps : [0, 1].map((n) => rows.filter((r) => r.team === n).reduce((s, r) => s + r.kills, 0)); const n = `<b class="t1">${t[1]}</b><b class="t0">${t[0]}</b>`; if (h.score.dataset.n !== n) { h.score.dataset.n = n; h.score.innerHTML = n; } h.score.classList.add("sides"); } else set(h.score, `מקום ${i + 1}, ${rows[i]?.kills || 0} חיסולים`);
  }
  /** Grenades, the power's charge and the guns in the bag. */
  carried(h, me, set) {
    set(h.nades, String(me.nades)); h.nade.classList.toggle("none", !me.nades); const full = me.charge >= 1; h.power.style.setProperty("--p", Math.floor(me.charge * 100) + "%"); h.power.style.setProperty("--c", css(POWERS[me.kind].color)); h.power.classList.toggle("ready", full);
    const list = me.arms.list; h.guns.hidden = list.length < 2; [...h.guns.children].forEach((b, i) => { const q = list[i]; b.hidden = !q; if (!q) return; set(b.firstChild, GUNS[q.id].name); set(b.lastChild, i ? String(q.ammo + q.left) : "∞"); b.style.setProperty("--c", css(GUNS[q.id].color)); b.classList.toggle("on", i === me.arms.at); });
  }
  radar(g, W) {
    const r = 43, x0 = W - r - 12 - (this.hud.safeR || 0), y0 = r + 12 + (this.hud.safeT || 0), me = this.me, wide = this.room.open || this.race || this.room.map === "valley", range = this.room.map === "base" ? 26 : wide ? 60 : 26, s = Math.sin(this.view.yaw), c = Math.cos(this.view.yaw), dot = (x, z, color, size, edge, foe) => { let dx = x - me.x, dz = z - me.z, a = (dx * c - dz * s) / range, b = (dx * s + dz * c) / range; const l = Math.hypot(a, b); if (l > 0.93) { if (!edge) return; a *= 0.93 / l; b *= 0.93 / l; } g.fillStyle = color; g.beginPath(); if (foe) { const u = x0 + a * r, v = y0 + b * r; g.moveTo(u, v - size * 1.35); g.lineTo(u + size * 1.3, v + size); g.lineTo(u - size * 1.3, v + size); } else g.arc(x0 + a * r, y0 + b * r, size, 0, 7); g.fill(); };
    g.fillStyle = "rgba(34,39,26,.78)"; g.beginPath(); g.arc(x0, y0, r, 0, 7); g.fill(); g.strokeStyle = "rgba(236,227,200,.7)"; g.lineWidth = 1.5; g.stroke(); g.save(); g.beginPath(); g.arc(x0, y0, r, 0, 7); g.clip(); if (!wide) { g.fillStyle = "rgba(255,255,255,.2)"; g.translate(x0, y0); g.rotate(this.view.yaw); g.scale(r / range, r / range); g.translate(-me.x, -me.z); for (const b of this.world.boxes) if (b.y1 > 1.6 && b.y0 < 1.5 && b.x1 - b.x0 + b.z1 - b.z0 > 3) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); } g.restore();
    for (const p of this.pads) if (this.now >= p.at) dot(p.x, p.z, css(this.padColor(p)), p.kind === "syringe" || p.kind === "nade" ? 1.7 : 2.4); if (this.coins) for (const m of this.coins) if (m.visible) dot(m.position.x, m.position.z, "#ffc53d", 3, true); if (this.room.open) for (const [x, z] of this.map.camps) dot(x, z, "rgba(255,90,74,.7)", 4, true);
    this.goal?.dots?.(dot); for (const k of this.bikes.list) if (!k.rider && !this.race) dot(k.x, k.z, "#fff", 2.4); if (this.flags) this.flags.items.forEach((o, t) => { const [x, , z] = this.bases[t]; dot(x, z, css(TEAM[t]) + "77", 7, true); dot(o.x, o.z, "#fff", 5, true); dot(o.x, o.z, css(TEAM[t]), 3.8, true); });
    for (const a of this.actors.values()) if (!a.me && this.up(a)) { if (!this.foe(me, a)) dot(a.x, a.z, "#4dd6ff", 3.4, true); else if (a.visible || a.beast.kick > 0.15) dot(a.x, a.z, "#ff7d55", 3.8, false, true); } g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x0, y0 - 6); g.lineTo(x0 + 4.5, y0 + 5); g.lineTo(x0 - 4.5, y0 + 5); g.fill();
  }
  dispose() { engine(null); surf(false); if (this.hud.radio) this.hud.radio.hidden = true; for (const a of this.actors.values()) a.beast.dispose(); this.fx.dispose(); this.things.traverse((o) => { o.geometry?.dispose(); }); this.things.removeFromParent(); this.stage.zoom(1); clearTimeout(this.bigT); this.hud.big.textContent = ""; this.hud.feed.textContent = ""; muffle(false); }
}
