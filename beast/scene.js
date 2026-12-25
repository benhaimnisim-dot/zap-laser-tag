// Draws the camera picture, and the creature's head on it at the place, size and angle of the real head.
import * as T from "../arena/lib/three.js?v=12";
import { BeastHead } from "../arena/beast.js?v=12";
import { prepare } from "../arena/gear.js?v=12";
import { focal, Steady } from "./head.js?v=12";

const FIT = 0.8, LIFT = 0.035; // a creature's head next to a person's, and how far above the ears its middle is
const v = new T.Vector3(), m = new T.Matrix4(), q = new T.Quaternion(), ray = new T.Quaternion(), AHEAD = new T.Vector3(0, 0, -1);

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
    this.holder = new T.Group(); this.scene.add(this.holder); this.light = 1; this.time = 0; this.forget();
  }
  wear(look) { this.head?.dispose(); this.head = new BeastHead(look); this.holder.add(this.head.root); this.pop = 0; }
  resize(w, h) { this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.H = h; this.W = w; }
  forget() { this.x = new Steady(1.6, 0.012); this.y = new Steady(1.6, 0.012); this.size = new Steady(0.9, 0.8); this.fresh = true; this.push = this.pushV = 0; }
  hit() { this.pushV += 9; this.tip = Math.random() < 0.5 ? -1 : 1; }
  /** head: from headFrom, or null. pw, ph: size of the camera picture. Returns where the head is on the screen, or null. */
  frame(head, pw, ph, dt, dizzy) {
    const u = this.back.material.uniforms, fill = Math.max(this.W / pw, this.H / ph);
    if (this.pw !== pw || this.ph !== ph) { this.pw = pw; this.ph = ph; u.map.value?.dispose(); const t = (u.map.value = new T.CanvasTexture(this.picture)); t.generateMipmaps = false; t.minFilter = t.magFilter; }
    u.map.value.needsUpdate = true; u.part.value.set(this.W / pw / fill, this.H / ph / fill);
    this.time += dt; this.holder.visible = !!head && !!this.head;
    if (!head) { this.lost = (this.lost || 0) + dt; if (this.lost > 0.5 && !this.fresh) { this.forget(); this.pop = 0; } this.renderer.render(this.scene, this.camera); return null; }
    this.lost = 0;
    const f = focal(pw, ph), cover = fill, x = this.x.step(head.x, dt), y = this.y.step(head.y, dt), size = Math.exp(this.size.step(Math.log(head.size), dt)), d = f / size;
    this.camera.fov = (Math.atan(this.H / cover / 2 / f) * 360) / Math.PI; this.camera.updateProjectionMatrix();
    m.makeBasis(v.fromArray(head.right).clone(), new T.Vector3(...head.up), new T.Vector3(...head.back)); q.setFromRotationMatrix(m);
    v.set((x - pw / 2) / size, (ph / 2 - y) / size, -d); q.premultiply(ray.setFromUnitVectors(AHEAD, v.clone().normalize())); // seen a little from the side near the edges
    const h = this.holder; h.position.copy(v);
    if (this.fresh) { h.quaternion.copy(q); this.fresh = false; } else h.quaternion.slerp(q, Math.min(1, dt * (5 + h.quaternion.angleTo(q) * 26)));
    for (let i = 0; i < 8; i++) { this.pushV += ((-this.push * 190 - this.pushV * 13) * dt) / 8; this.push += (this.pushV * dt) / 8; } // knocked back, then springs home
    this.pop = Math.min(1, this.pop + dt * 3.2); const grow = 1 - (1 - this.pop) ** 3 * Math.cos(this.pop * 7), r = this.head.root, breath = Math.sin(this.time * 2.1);
    r.scale.setScalar(FIT * Math.max(0.01, grow)); r.position.set(0, LIFT + 0.004 * breath, this.push * 0.12);
    r.rotation.set(this.push * 0.85 + breath * 0.012, 0, this.push * 0.3 * (this.tip || 1) + (dizzy ? Math.sin(this.time * 7) * 0.2 : 0));
    this.renderer.toneMappingExposure = 0.35 + 0.7 * this.light; this.renderer.render(this.scene, this.camera);
    return { x: this.W / 2 + (x - pw / 2) * cover, y: this.H / 2 + (y - ph / 2) * cover, r: size * cover * 0.2, cover };
  }
}
