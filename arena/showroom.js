// A dark studio where the player's own creature stands and can be turned around.
import * as T from "./lib/three.js?v=13";
import { Beast } from "./beast.js?v=13";
import { makeBike } from "./bikes.js?v=13";
import { picture } from "./build.js?v=13";

const STILL = matchMedia("(prefers-reduced-motion:reduce)").matches;
export class Showroom {
  constructor() {
    const s = (this.scene = new T.Scene()); s.background = new T.Color(0x0e1830);
    // A painted evening far behind: the harbour, the village and the city of the three battle maps.
    const flat = (map, extra) => new T.MeshBasicMaterial({ map, toneMapped: false, transparent: true, depthWrite: false, ...extra }), load = (src, draw) => { const i = new Image(); i.onload = () => draw(i); i.src = src; }, paint = (mesh, img, w, h) => { mesh.material = flat(picture(w, h, (g) => g.drawImage(img, 0, 0, w, h), false)); mesh.visible = true; };
    const sky = (this.sky = new T.Mesh(new T.PlaneGeometry(30, 15), flat(null))); sky.position.set(0, 5.5, 9); sky.rotation.y = Math.PI; sky.visible = false; sky.renderOrder = -3; load("../art/dusk.webp", (i) => paint(sky, i, 2048, 1024)); s.add(sky);
    this.name = new T.Mesh(new T.PlaneGeometry(1, 300 / 726), flat(null)); this.name.visible = false; this.name.renderOrder = -1; load("../logo.svg?v=13", (i) => { paint(this.name, i, 1024, 424); this.named = true; this.name.visible = false; }); s.add(this.name);
    const ray = picture(64, 256, (g, w, h) => { const f = g.createLinearGradient(0, 0, w, 0), v = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "#fff0"); f.addColorStop(0.5, "#fff"); f.addColorStop(1, "#fff0"); g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "destination-in"; v.addColorStop(0, "#0000"); v.addColorStop(1, "#000"); g.fillStyle = v; g.fillRect(0, 0, w, h); }, false);
    this.rays = [[-2.6, 0x2ff5e0, 0.5], [2.9, 0xff7a3a, -0.45], [0.9, 0x2ff5e0, -0.12]].map(([x, color, a]) => { const m = new T.Mesh(new T.PlaneGeometry(0.75, 13).translate(0, 6.5, 0), flat(ray, { color, blending: T.AdditiveBlending, opacity: 0.42 })); m.position.set(x, 0, 8); m.rotation.y = Math.PI; m.renderOrder = -2; m.a = a; s.add(m); return m; });
    const n = 70, at = new Float32Array(n * 3); for (let i = 0; i < n; i++) at.set([(Math.random() - 0.5) * 7, Math.random() * 5, Math.random() * 5 - 0.8], i * 3); this.sparks = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(at, 3)), new T.PointsMaterial({ color: 0xffb060, size: 0.028, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })); s.add(this.sparks);
    const floor = new T.Mesh(new T.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ transparent: true, map: picture(256, 256, (g, w, h) => { const f = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); f.addColorStop(0, "#75665c"); f.addColorStop(0.4, "#4a3836"); f.addColorStop(1, "rgba(52,34,38,0)"); g.fillStyle = f; g.fillRect(0, 0, w, h); }, false) })); floor.receiveShadow = true; s.add(floor);
    const key = new T.DirectionalLight(0xffe9cc, 3.1); key.position.set(-3, 5, -4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1, near: 1, far: 14 });
    const rim = new T.DirectionalLight(0xff8f4d, 4.2), cool = new T.DirectionalLight(0x6fe6ff, 1.5); rim.position.set(3, 3, 5); cool.position.set(-5, 2.5, 3); s.add(key, rim, cool, new T.HemisphereLight(0xb3bce0, 0x5d4438, 1.45)); this.turn = 0.4; this.look = 0;
  }
  wear(look) { const k = JSON.stringify(look); if (k === this.key) return; this.key = k; if (this.beast) this.beast.dress(look); else { this.beast = new Beast(look); this.scene.add(this.beast.root); } }
  /** Shows the creature on a motorcycle, or on its feet. */
  ride(id) { if (this.bikeId === id) return; this.bikeId = id; if (this.bike) { this.bike.traverse((o) => o.geometry?.dispose()); this.bike.removeFromParent(); this.bike = null; } if (id) { this.bike = makeBike(id); this.scene.add(this.bike); } }
  /** close: 0 shows the whole body, 1 the head and chest. place: on the home screen, where the name (a rectangle), the head and the feet belong. */
  frame(dt, camera, close, fur, place) {
    const now = performance.now() / 1000, p = this.sparks.geometry.attributes.position; if (!STILL) { for (const r of this.rays) r.rotation.z = r.a + Math.sin(now * 0.35 + r.a * 9) * 0.3; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (0.12 + (i % 7) * 0.03); if (y > 5) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(now + i) * dt * 0.08); } p.needsUpdate = true; } else this.rays.forEach((r) => (r.rotation.z = r.a));
    if (!this.beast) return; this.look += (close - this.look) * Math.min(1, dt * 5); if (!this.held) this.turn += (Math.sin(performance.now() / 3800) * 0.45 + 0.1 - this.turn) * Math.min(1, dt * (this.freeFor > 4 ? 1 : 0)); this.freeFor = this.held ? 0 : (this.freeFor || 0) + dt;
    this.beast.update(dt, { x: 0, y: 0, z: 0, yaw: this.turn, pitch: 0, speed: 0, ride: this.bike ? { yaw: this.turn, tilt: 0, lean: 0 } : null }); if (this.bike) this.bike.rotation.y = this.turn; this.beast.detail(fur);
    const wide = camera.aspect > 1, k = this.look, t = Math.tan((camera.fov * Math.PI) / 360), tall = (this.bike ? 2.75 : 2.35) - k * 1.25, d = tall / (2 * t * (wide ? 0.92 : 0.58)), mid = 1.02 + k * 0.5; // the creature stands in the free part of the screen
    const drop = wide ? 0 : d * t * 0.38, side = wide ? d * t * camera.aspect * 0.42 : 0; camera.position.set(-side, mid - drop + 0.12, -d); camera.lookAt(-side, mid - drop, 0);
    this.name.visible = false; if (!place) return; const W = innerWidth, H = innerHeight, unit = (px, dist) => (px * 2 * t * dist) / H, far = (2.1 * H) / (Math.max(90, place.feet - place.head) * 2 * t), x = -unit((wide ? place.name.x + place.name.width / 2 : W / 2) - W / 2, far); // screen right is minus x here
    camera.position.set(-x, unit(place.feet - H / 2, far), -far); camera.lookAt(-x, camera.position.y, 0); if (!this.named || !place.show) return; const q = place.name, D = far + 0.75; this.name.visible = true; this.name.rotation.y = Math.PI; this.name.scale.setScalar(unit(q.width, D)); this.name.position.set(-x - unit(q.x + q.width / 2 - W / 2, D), camera.position.y - unit(q.y + q.height / 2 - H / 2, D), 0.75);
  }
}
