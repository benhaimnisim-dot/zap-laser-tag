// Capture the flag. The host's phone decides (stepFlags); every phone shows it (FlagShow).
import * as T from "./lib/three.js?v=15";
import { FLAG } from "./rules.js?v=15";

/** A free spot between each side's first two starting points. */
export const basesOf = (map) => map.spawns.slice(0, 2).map(([a, b]) => { const w = map.world, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, c = w.nearestOpen(w.cellOf(x, z)), [u, v] = c < 0 ? [x, z] : w.cellAt(c % w.n, (c / w.n) | 0); return [u, w.floor(u, v, w.height(u, v) + 0.5), v]; });

/** A small flag with words and a distance, over a place in the world. Kept inside the screen. */
export function sign(g, W, H1, cam, me, x, y, z, color, text) {
  const q = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse), behind = q.z > 0; q.applyMatrix4(cam.projectionMatrix); let u = q.x, v = q.y; if (behind) { u = -u; v = -1; const k = Math.max(Math.abs(u), 0.001); u = (u / k) * Math.max(k, 1.2); }
  const X = Math.max(40, Math.min(W - 40, (u * 0.5 + 0.5) * W)), Y = Math.max(118, Math.min(H1 * 0.6, (0.5 - v * 0.5) * H1)), far = Math.round(Math.hypot(x - me.x, z - me.z)); if (far < 3) return; g.textAlign = "center"; g.direction = "rtl";
  g.lineWidth = 3; g.strokeStyle = "rgba(10,12,8,.8)"; g.fillStyle = color; g.beginPath(); g.moveTo(X - 7, Y - 26); g.lineTo(X + 11, Y - 20); g.lineTo(X - 7, Y - 13); g.lineTo(X - 7, Y - 5); g.stroke(); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(X - 7, Y - 27); g.lineTo(X - 7, Y - 4); g.stroke();
  g.font = "700 14px Plex,sans-serif"; g.lineWidth = 3; g.strokeStyle = "rgba(10,12,8,.8)"; const s = `${text} ${far} מ׳`; g.strokeText(s, X, Y + 10); g.fillStyle = "#fff"; g.fillText(s, X, Y + 10);
}
const css = (c) => "#" + new T.Color(c).getHexString(), H = Math.PI / 2;
export class FlagShow {
  constructor(battle, bases, colors) {
    this.b = battle; this.bases = bases; this.colors = colors; this.time = 0;
    const dot = document.createElement("canvas"); dot.width = 4; dot.height = 64; const g = dot.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 64); f.addColorStop(0, "#000"); f.addColorStop(1, "#fff"); g.fillStyle = f; g.fillRect(0, 0, 4, 64); const fade = new T.CanvasTexture(dot);
    this.items = bases.map(([x, y, z], t) => {
      const color = colors[t], glow = (o, map) => new T.MeshBasicMaterial({ color, transparent: true, opacity: o, map: map || null, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });
      const soft = glow(0.16, fade), home = new T.Group(); home.position.set(x, y, z); const plate = new T.Mesh(new T.CylinderGeometry(1.25, 1.4, 0.1, 40), new T.MeshLambertMaterial({ color: 0x23272a })); plate.receiveShadow = true;
      const rim = new T.Mesh(new T.TorusGeometry(1.24, 0.045, 8, 56).rotateX(H), glow(1)); rim.position.y = 0.09; const beam = new T.Group(); for (const [r, h] of [[1.1, 1.9], [0.8, 2.6], [0.45, 3.4]]) { const m = new T.Mesh(new T.CylinderGeometry(r * 0.8, r, h, 32, 1, true), soft); m.position.y = 0.1 + h / 2; beam.add(m); } home.add(plate, rim, beam);
      const flag = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.028, 1.9, 10), new T.MeshLambertMaterial({ color: 0xd8d4c8 })), knob = new T.Mesh(new T.SphereGeometry(0.055, 14, 10), new T.MeshLambertMaterial({ color: 0xffc53d })), geo = new T.PlaneGeometry(0.95, 0.6, 12, 5).translate(0.475, 0, 0);
      const cloth = new T.Mesh(geo, new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.12, side: T.DoubleSide })); pole.position.y = 0.95; knob.position.y = 1.93; cloth.position.y = 1.55; for (const m of [pole, cloth]) m.castShadow = true; flag.add(pole, knob, cloth); battle.things.add(home, flag);
      return { home, rim, soft, flag, cloth, x, y, z };
    });
  }
  get list() { return this.b.room.host.flags; }
  /** The flag this fighter carries, or null. */
  carriedBy(id) { return this.list?.find((f) => f.at === "carried" && f.by === id) || null; }
  spot(t) { const f = this.list?.[t], a = f?.at === "carried" && this.b.actors.get(f.by); return a || f || { x: this.bases[t][0], y: this.bases[t][1], z: this.bases[t][2] }; }
  update(dt) {
    this.time += dt;
    this.items.forEach((o, t) => {
      const f = this.list?.[t], a = f?.at === "carried" ? this.b.actors.get(f.by) : null, p = this.spot(t), g = o.flag; o.x = p.x; o.y = p.y; o.z = p.z;
      if (a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); g.position.set(a.x + s * 0.3, a.y + 0.55, a.z + c * 0.3); g.rotation.set(0, a.yaw + Math.PI + 0.6, 0.12, "YXZ"); g.visible = !(a.me && this.b.zoom) && !(a.flags & 4); }
      else { g.position.set(p.x, p.y + 0.05, p.z); g.rotation.set(f?.at === "down" ? 0.35 : 0, 0.6, f?.at === "down" ? 0.3 : 0); g.visible = true; }
      const near = Math.hypot(this.b.stage.camera.position.x - this.bases[t][0], this.b.stage.camera.position.z - this.bases[t][2]); o.soft.opacity = 0.16 * Math.max(0, Math.min(1, (near - 3) / 5)); // never a coloured veil over the eyes
      o.rim.material.opacity = f?.at === "base" ? 0.75 + Math.sin(this.time * 3) * 0.25 : 0.25;
      const q = o.cloth.geometry.attributes.position, fast = a ? 5 + a.speed : 3.4; for (let i = 0; i < q.count; i++) { const u = q.getX(i); q.setZ(i, Math.sin(this.time * fast - u * 6 + Math.floor(i / 13) * 0.35) * 0.1 * u); } q.needsUpdate = true; o.cloth.geometry.computeVertexNormals();
    });
  }
  /** What changed since the last look, told to the player. */
  news() {
    const list = this.list, caps = this.b.room.host.caps, was = this.was; if (!list) return; this.was = { list: list.map((f) => ({ ...f })), caps: [...caps] }; if (!was) return;
    const b = this.b, mine = b.me.team, name = (id) => b.actors.get(id)?.name || "שחקן";
    list.forEach((f, t) => {
      const p = was.list[t], ours = t === mine; if (f.at === p.at && f.by === p.by) return;
      if (f.at === "carried") { if (f.by === b.me.id) b.tell("הדגל אצלך! לבסיס!", "coin", "הדגל אצלך"); else b.tell(ours ? "הדגל שלנו נגנב!" : `הדגל אצל ${name(f.by)}`, ours ? "siren" : "coin", ours ? "הדגל שלנו נגנב" : ""); }
      else if (f.at === "down") b.tell(ours ? "הדגל שלנו נפל. להחזיר!" : "הדגל שלהם נפל!", "beep", "");
      else if (caps[1 - t] > was.caps[1 - t]) { const me = p.by === b.me.id; b.tell(ours ? "הם הביאו דגל" : me ? "הבאת דגל!" : `${name(p.by)} הביא דגל!`, ours ? "lose" : "level", ours ? "" : "דגל בבסיס"); if (me) b.onCoins(40, "flag"); const [x, y, z] = this.bases[1 - t]; b.fx.ring({ x, y: y + 1, z }, this.colors[1 - t], 7, 0.8); for (let i = 0; i < 3; i++) b.fx.spray({ x, y: y + 1 + i, z }, this.colors[1 - t], 40, 6); }
      else if (p.at !== "base") b.tell(ours ? "הדגל שלנו חזר" : "הדגל שלהם חזר לבסיס", "up", "");
    });
  }
  /** Where to go: signs over the flags and the base, kept inside the screen. */
  signs(g, W, H1, cam) {
    const mine = this.b.me.team, list = this.list; if (!list) return; const have = this.carriedBy(this.b.me.id), out = [];
    if (have) out.push([...this.bases[mine], mine, "לבסיס"]); else { const p = this.spot(1 - mine); out.push([p.x, p.y, p.z, 1 - mine, list[1 - mine].at === "carried" ? "ללוות" : "לקחת"]); }
    if (list[mine].at !== "base") { const p = this.spot(mine); out.push([p.x, p.y, p.z, mine, "להחזיר"]); }
    for (const [x, y, z, t, text] of out) sign(g, W, H1, cam, this.b.me, x, y + 2.9, z, css(this.colors[t]), text);
  }
  /** What a computer player should do now: { to: [x, z], rush }. */
  order(a, i, home) {
    const mine = a.team, list = this.list; if (!list) return null; const b = a.body, d = (p) => Math.hypot(p.x - b.x, p.z - b.z), own = this.spot(mine), other = this.spot(1 - mine), [bx, , bz] = this.bases[mine];
    if (this.carriedBy(a.id)) return { to: [bx, bz], rush: true };
    if (list[mine].at === "down" && (home || d(own) < 22)) return { to: [own.x, own.z], rush: d(own) < 12 };
    if (list[mine].at === "carried" && (home || d(own) < 16)) return { to: [own.x, own.z], rush: false };
    if (home) return { to: [bx + Math.sin(i * 2 + this.time * 0.21) * 7, bz + Math.cos(i * 3 + this.time * 0.17) * 7], rush: false };
    if (list[1 - mine].at === "carried") return { to: [other.x, other.z], rush: false };
    return { to: [other.x, other.z], rush: i % 3 === 0 || d(other) < 18 };
  }
}
