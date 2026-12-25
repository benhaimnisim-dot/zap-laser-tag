// Computer players. They run on the host's phone and use the same guns and rules as people.
import { GUNS } from "./rules.js?v=5";

const SKILL = [{ error: 0.085, react: 850, hurt: 0.45, turn: 3.2, speed: 3.7 }, { error: 0.055, react: 520, hurt: 0.7, turn: 4.6, speed: 4.4 }, { error: 0.03, react: 280, hurt: 0.95, turn: 7, speed: 5 }];
const turnTo = (a, b, step) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-step, Math.min(step, d)); };

export class Brain {
  /** a: the actor it moves. home: a camp it stays near, in the open world. */
  constructor(a, skill, home) { this.a = a; this.s = SKILL[skill] || SKILL[1]; this.home = home; this.path = []; this.look = Math.random() * 300; this.phase = Math.random() * 9; this.ammo = GUNS[a.gun].ammo; this.ready = 0; this.strafe = 1; this.turnAt = 0; this.pathAt = 0; this.stuck = 0; }
  reset() { this.target = null; this.path = []; this.pathAt = 0; this.ammo = GUNS[this.a.gun].ammo; }
  update(dt, now, world, foes, pads, fire) {
    const a = this.a, b = a.body, g = GUNS[a.gun], eye = [b.x, b.y + 1.42, b.z];
    this.look -= dt * 1000;
    if (this.look <= 0) {
      this.look = 220 + Math.random() * 160; const reach = this.home ? 34 : 60; let best = null, bd = reach;
      for (const f of foes) { const d = Math.hypot(f.x - b.x, f.z - b.z) + (f === this.target ? -4 : 0); if (d < bd && world.sees(eye, [f.x, f.y + 1.2, f.z])) { best = f; bd = d; } }
      if (best !== this.target) { this.target = best; this.seen = now; } if (best) this.last = [best.x, best.z];
    }
    let mx = 0, mz = 0, wantYaw = a.yaw, wantPitch = 0; const t = this.target;
    if (t && !foes.includes(t)) this.target = null;
    if (this.target) {
      const dx = t.x - b.x, dy = t.y + 1 - (b.y + 1.42), dz = t.z - b.z, d = Math.hypot(dx, dz) || 1, want = a.gun === "burst" ? 6 : a.gun === "beam" ? 20 : 12, wave = now / 1000 + this.phase;
      wantYaw = Math.atan2(-dx, -dz) + Math.sin(wave * 2.3) * this.s.error; wantPitch = Math.atan2(dy, d) + Math.sin(wave * 3.1) * this.s.error * 0.6;
      if (now > this.turnAt) { this.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.2) this.strafe = 0; this.turnAt = now + 600 + Math.random() * 1100; if (Math.random() < 0.13 && !b.air) { b.vy = 6.4; b.air = true; } }
      const near = d > want + 3 ? 1 : d < want - 4 ? -0.7 : 0; mx = (dx / d) * near + (-dz / d) * this.strafe * 0.8; mz = (dz / d) * near + (dx / d) * this.strafe * 0.8;
      const off = Math.abs(Math.atan2(Math.sin(wantYaw - a.yaw), Math.cos(wantYaw - a.yaw)));
      if (off < 0.16 && now - this.seen > this.s.react && now >= this.ready && d < g.range) {
        if (this.ammo <= 0) { this.ammo = g.ammo; this.ready = now + g.reload; }
        else { this.ammo--; this.ready = now + g.cooldown * (1.15 + Math.random() * 0.5) + (Math.random() < 0.12 ? 500 : 0); fire(a, this.s.hurt); }
      }
    } else {
      if (!this.path.length || now > this.pathAt) {
        let to = world.randomOpen();
        if (this.home) to = [this.home[0] + (Math.random() - 0.5) * 22, this.home[1] + (Math.random() - 0.5) * 22];
        else if (this.last) { to = this.last; this.last = null; }
        else if (a.fight.hp < 45) { const p = pads.filter((p) => p.kind === "health" && now >= p.at).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0]; if (p) to = [p.x, p.z]; }
        else if (foes.length && Math.random() < 0.65) { const f = foes[Math.floor(Math.random() * foes.length)]; to = [f.x, f.z]; }
        this.path = world.path(b.x, b.z, to[0], to[1]); this.pathAt = now + (this.home ? 9000 : 6000);
      }
      while (this.path.length && Math.hypot(this.path[0][0] - b.x, this.path[0][1] - b.z) < 0.8) this.path.shift();
      if (this.path.length) { mx = this.path[0][0] - b.x; mz = this.path[0][1] - b.z; const l = Math.hypot(mx, mz) || 1, k = this.home ? 0.5 : 1; mx = (mx / l) * k; mz = (mz / l) * k; wantYaw = Math.atan2(-mx, -mz); }
    }
    a.yaw = turnTo(a.yaw, wantYaw, this.s.turn * dt); a.pitch += (wantPitch - a.pitch) * Math.min(1, dt * 8);
    const x = b.x, z = b.z, l = Math.max(1, Math.hypot(mx, mz)), v = this.s.speed * dt; world.move(b, (mx / l) * v, (mz / l) * v, dt);
    if ((mx || mz) && Math.hypot(b.x - x, b.z - z) < v * 0.25) { this.stuck += dt; if (this.stuck > 0.5) { this.stuck = 0; this.path = []; this.strafe *= -1; if (!b.air) { b.vy = 6.4; b.air = true; } } } else this.stuck = 0;
  }
}
