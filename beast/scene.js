// Draws the camera picture, and creatures' heads on it at the place, size and angle of the real heads.
import * as T from "../arena/lib/three.js?v=15";
import { BeastHead } from "../arena/beast.js?v=15";
import { prepare } from "../arena/gear.js?v=15";
import { focal, Steady } from "./head.js?v=15";

const FIT = 0.8, LIFT = 0.035, STARS = 5; // a creature's head next to a person's, and how far above the ears its middle is
const v = new T.Vector3(), up = new T.Vector3(), back = new T.Vector3(), way = new T.Vector3(), m = new T.Matrix4(), q = new T.Quaternion(), ray = new T.Quaternion(), AHEAD = new T.Vector3(0, 0, -1);
let starShape, gold;
function star() {
  if (!starShape) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 0.022 : 0.05; s[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r); } starShape = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); gold = new T.MeshBasicMaterial({ color: 0xffb52e, toneMapped: false }); }
  return new T.Mesh(starShape, gold);
}

/** One person's creature: follows their head smoothly, is knocked back by hits, sees stars. */
class Worn {
  constructor(look, scene) {
    this.key = JSON.stringify(look); this.head = new BeastHead(look); this.holder = new T.Group(); this.holder.add(this.head.root); scene.add(this.holder);
    this.stars = new T.Group(); for (let i = 0; i < STARS; i++) this.stars.add(star()); this.holder.add(this.stars); this.time = Math.random() * 9; this.lost = 0; this.forget();
  }
  forget() { this.x = new Steady(1.6, 0.012); this.y = new Steady(1.6, 0.012); this.size = new Steady(0.9, 0.8); this.fresh = true; this.push = this.pushV = this.pop = 0; }
  hit() { this.pushV += 9; this.tip = Math.random() < 0.5 ? -1 : 1; }
  /** Returns the place in the picture, or null. */
  step(head, pw, ph, f, dt, dizzy) {
    this.time += dt; this.holder.visible = !!head;
    if (!head) { this.lost += dt; if (this.lost > 0.5 && !this.fresh) this.forget(); return null; }
    this.lost = 0;
    const x = this.x.step(head.x, dt), y = this.y.step(head.y, dt), size = Math.exp(this.size.step(Math.log(head.size), dt)), h = this.holder;
    m.makeBasis(v.fromArray(head.right), up.fromArray(head.up), back.fromArray(head.back)); q.setFromRotationMatrix(m);
    h.position.set((x - pw / 2) / size, (ph / 2 - y) / size, -f / size); q.premultiply(ray.setFromUnitVectors(AHEAD, way.copy(h.position).normalize())); // seen a little from the side near the edges
    if (this.fresh) { h.quaternion.copy(q); this.fresh = false; } else h.quaternion.slerp(q, Math.min(1, dt * (5 + h.quaternion.angleTo(q) * 26)));
    for (let i = 0; i < 8; i++) { this.pushV += ((-this.push * 190 - this.pushV * 13) * dt) / 8; this.push += (this.pushV * dt) / 8; } // knocked back, then springs home
    this.pop = Math.min(1, this.pop + dt * 3.2); const grow = 1 - (1 - this.pop) ** 3 * Math.cos(this.pop * 7), r = this.head.root, breath = Math.sin(this.time * 2.1);
    r.scale.setScalar(FIT * Math.max(0.01, grow)); r.position.set(0, LIFT + 0.004 * breath, this.push * 0.12);
    r.rotation.set(this.push * 0.85 + breath * 0.012 + (dizzy ? 0.16 : 0), 0, this.push * 0.3 * (this.tip || 1) + (dizzy ? Math.sin(this.time * 7) * 0.2 : 0));
    this.stars.visible = !!dizzy; if (dizzy) this.stars.children.forEach((s, i) => { const a = this.time * 3.6 + (i * Math.PI * 2) / STARS; s.position.set(Math.cos(a) * 0.27, 0.3 + Math.sin(a * 2) * 0.015, Math.sin(a) * 0.27); s.rotation.y = this.time * 5 + i; });
    return { x, y, size };
  }
  dispose() { this.head.dispose(); this.holder.removeFromParent(); }
}

export class Scene {
  /** picture: a canvas that holds the camera picture. */
  constructor(canvas, picture) {
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.toneMapping = T.ACESFilmicToneMapping; this.picture = picture;
    const pm = new T.PMREMGenerator(r); prepare(pm.fromScene(new T.RoomEnvironment(), 0.04).texture); pm.dispose();
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(50, 1, 0.05, 60);
    const key = new T.DirectionalLight(0xfff2df, 2.7), rim = new T.DirectionalLight(0xcfe4ff, 1.6); key.position.set(-2, 4, 3); rim.position.set(2.5, 2, -4);
    this.scene.add(key, rim, new T.HemisphereLight(0xdfe6f2, 0x6b5d4c, 1.9));
    // Behind everything, with the colours exactly as the camera gave them. Fur needs a solid picture to blend its edges with.
    this.back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { map: { value: null }, part: { value: new T.Vector2(1, 1) } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: "varying vec2 at;uniform vec2 part;void main(){at=.5+position.xy*.5*part;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 at;uniform sampler2D map;void main(){gl_FragColor=vec4(texture2D(map,at).rgb,1.);}" }));
    this.back.frustumCulled = false; this.back.renderOrder = -1; this.scene.add(this.back);
    this.worn = new Map(); this.light = 1; this.count = 0;
    const tiny = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }); this.tiny = tiny.getContext("2d", { willReadFrequently: true });
  }
  resize(w, h) { this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.H = h; this.W = w; }
  /** Gives somebody a creature; does nothing when they already have this one. */
  wear(who, look) { const old = this.worn.get(who); if (old?.key === JSON.stringify(look)) return; old?.dispose(); this.worn.set(who, new Worn(look, this.scene)); }
  hit(who) { this.worn.get(who)?.hit(); }
  forget() { for (const w of this.worn.values()) w.forget(); }
  clear() { for (const w of this.worn.values()) w.dispose(); this.worn.clear(); }
  /** How bright is it around a head: the creature gets the same light. */
  measure(head) {
    const s = head.size * 0.8; this.tiny.drawImage(this.picture, head.x - s / 2, head.y - s / 2, s, s, 0, 0, 8, 8);
    const p = this.tiny.getImageData(0, 0, 8, 8).data; let sum = 0; for (let i = 0; i < 256; i += 4) sum += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    this.light += (Math.min(1.25, 0.3 + sum / 64 / 135) - this.light) * 0.3;
  }
  /** heads: Map of who to { head, dizzy }. Returns a Map of who to { x, y, r } on the screen. */
  frame(heads, dt) {
    const pw = this.picture.width, ph = this.picture.height, f = focal(pw, ph), cover = Math.max(this.W / pw, this.H / ph), u = this.back.material.uniforms, spots = new Map();
    if (this.pw !== pw || this.ph !== ph) { this.pw = pw; this.ph = ph; u.map.value?.dispose(); u.map.value = new T.CanvasTexture(this.picture); Object.assign(u.map.value, { generateMipmaps: false, minFilter: u.map.value.magFilter }); }
    u.map.value.needsUpdate = true; u.part.value.set(this.W / pw / cover, this.H / ph / cover);
    this.camera.fov = (Math.atan(this.H / cover / 2 / f) * 360) / Math.PI; this.camera.updateProjectionMatrix();
    const first = heads.values().next().value; if (first && this.count++ % 8 === 0) this.measure(first.head);
    for (const [who, w] of this.worn) {
      const h = heads.get(who), at = w.step(h?.head, pw, ph, f, dt, h?.dizzy); if (!at) continue;
      const r = at.size * cover * 0.2; w.head.detail(Math.max(0.35, Math.min(1, r / 70)));
      spots.set(who, { x: this.W / 2 + (at.x - pw / 2) * cover, y: this.H / 2 + (at.y - ph / 2) * cover, r });
    }
    this.renderer.toneMappingExposure = 0.35 + 0.7 * this.light; this.renderer.render(this.scene, this.camera);
    return spots;
  }
}
