// Beams, sparks, energy balls and rings of light. A fixed number of each, reused, so nothing piles up.
import * as T from "./lib/three.js?v=13";

const UP = new T.Vector3(0, 0, 1);
export class Effects {
  constructor(scene) {
    this.scene = scene; this.group = new T.Group(); scene.add(this.group);
    const glow = (o) => new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, ...o });
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, "#fff"); f.addColorStop(0.25, "rgba(255,255,255,.75)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const dot = new T.CanvasTexture(c), beam = new T.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), pool = (n, make) => Array.from({ length: n }, () => { const m = make(); m.visible = false; m.life = 0; m.frustumCulled = false; this.group.add(m); return m; });
    this.beams = pool(48, () => { const m = new T.Mesh(beam, glow({})); m.add(new T.Mesh(beam, glow({ opacity: 0.35 }))); m.children[0].scale.set(3.4, 3.4, 1); return m; });
    this.flashes = pool(40, () => new T.Sprite(new T.SpriteMaterial({ map: dot, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })));
    this.rings = pool(8, () => new T.Mesh(new T.SphereGeometry(1, 24, 16), glow({ side: T.DoubleSide })));
    this.balls = pool(10, () => { const m = new T.Mesh(new T.SphereGeometry(0.17, 14, 10), glow({})); const s = new T.Sprite(new T.SpriteMaterial({ map: dot, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(1.3); m.add(s); return m; });
    this.max = 420; this.live = 0; this.p = new Float32Array(this.max * 3); this.v = new Float32Array(this.max * 3); this.c = new Float32Array(this.max * 3); this.age = new Float32Array(this.max); this.base = new Float32Array(this.max * 3); this.next = 0;
    const sg = (this.sg = new T.BufferGeometry()); sg.setAttribute("position", new T.BufferAttribute(this.p, 3)); sg.setAttribute("color", new T.BufferAttribute(this.c, 3));
    this.sparks = new T.Points(sg, new T.PointsMaterial({ size: 0.13, map: dot, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); this.sparks.frustumCulled = false; this.group.add(this.sparks);
    this.color = new T.Color();
  }
  take(list) { return list.find((m) => m.life <= 0) || list.reduce((a, b) => (a.life < b.life ? a : b)); }
  beam(from, to, color, thick = 0.018, life = 0.13) {
    const m = this.take(this.beams), d = to.clone().sub(from), l = d.length(); if (l < 0.05) return;
    m.life = m.full = life; m.visible = true; m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.set(thick, thick, l); m.thick = thick; m.material.color.set(color).lerp(this.color.set(0xffffff), 0.6); m.children[0].material.color.set(color);
  }
  flash(at, color, size = 0.6, life = 0.1) { const m = this.take(this.flashes); m.life = m.full = life; m.visible = true; m.position.copy(at); m.size = size; m.scale.setScalar(size); m.material.color.set(color); }
  ring(at, color, size, life = 0.45) { const m = this.take(this.rings); m.life = m.full = life; m.size = size; m.visible = true; m.position.copy(at); m.material.color.set(color); }
  spray(at, color, n = 10, speed = 4, n0) {
    this.color.set(color);
    for (let i = 0; i < n; i++) { const k = this.next++ % this.max, j = k * 3; this.age[k] = 0.35 + Math.random() * 0.4; this.p.set([at.x, at.y, at.z], j); for (let a = 0; a < 3; a++) { this.v[j + a] = (Math.random() - 0.5) * 2 * speed + (n0 ? n0[a] * speed * 0.9 : 0); } this.v[j + 1] += speed * 0.4; this.base.set([this.color.r, this.color.g, this.color.b], j); }
  }
  dust(x, y, z) { this.spray({ x, y, z }, 0x4a4030, 1, 0.8); }
  /** Flies from a to b and calls `land` there. */
  ball(from, to, speed, color, land) { const m = this.take(this.balls), d = to.clone().sub(from), l = d.length(); m.land?.(m.position.clone()); m.life = Math.max(0.02, l / speed); m.visible = true; m.position.copy(from); m.vel = d.multiplyScalar(speed / (l || 1)); m.material.color.set(color).lerp(this.color.set(0xffffff), 0.5); m.children[0].material.color.set(color); m.land = land; m.tint = color; return m; }
  boom(at, color, size) { this.ring(at, color, size); this.flash(at, color, size * 2.2, 0.3); this.flash(at, 0xffffff, size, 0.16); this.spray(at, color, 46, 8); }
  update(dt) {
    for (const m of this.beams) if (m.life > 0) { m.life -= dt; const k = Math.max(0, m.life / m.full); m.material.opacity = k; m.children[0].material.opacity = k * 0.4; m.scale.x = m.scale.y = m.thick * (0.4 + k * 0.6); m.visible = m.life > 0; }
    for (const m of this.flashes) if (m.life > 0) { m.life -= dt; const k = Math.max(0, m.life / m.full); m.material.opacity = k; m.scale.setScalar(m.size * (1.3 - k * 0.3)); m.visible = m.life > 0; }
    for (const m of this.rings) if (m.life > 0) { m.life -= dt; const k = Math.max(0, m.life / m.full); m.material.opacity = k * 0.5; m.scale.setScalar(m.size * (1 - k * k * 0.85)); m.visible = m.life > 0; }
    for (const m of this.balls) if (m.life > 0) { m.life -= dt; m.position.addScaledVector(m.vel, dt); if (Math.random() < 0.7) this.spray(m.position, m.tint, 1, 0.8); if (m.life <= 0) { m.visible = false; const f = m.land; m.land = null; f?.(m.position.clone()); } }
    for (let k = 0; k < this.max; k++) {
      const j = k * 3; if (this.age[k] <= 0) { if (this.p[j + 1] !== -99) { this.p[j + 1] = -99; } continue; }
      this.age[k] -= dt; this.v[j + 1] -= 11 * dt; const f = Math.min(1, Math.max(0, this.age[k] * 3)); for (let a = 0; a < 3; a++) { this.p[j + a] += this.v[j + a] * dt; this.c[j + a] = this.base[j + a] * f; }
    }
    this.sg.attributes.position.needsUpdate = this.sg.attributes.color.needsUpdate = true;
  }
  dispose() { this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.group.removeFromParent(); }
}
