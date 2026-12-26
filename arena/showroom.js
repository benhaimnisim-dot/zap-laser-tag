// A dark studio where the player's own creature stands and can be turned around.
import * as T from "./lib/three.js?v=15";
import { Beast } from "./beast.js?v=15";
import { makeBike } from "./bikes.js?v=15";
import { picture } from "./build.js?v=15";

export class Showroom {
  constructor() {
    const s = (this.scene = new T.Scene()); s.background = picture(8, 512, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "#4b5438"); f.addColorStop(0.55, "#3d442d"); f.addColorStop(1, "#262b1c"); g.fillStyle = f; g.fillRect(0, 0, w, h); });
    const floor = new T.Mesh(new T.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ transparent: true, map: picture(256, 256, (g, w, h) => { const f = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); f.addColorStop(0, "#3b422c"); f.addColorStop(0.3, "rgba(44,50,33,.7)"); f.addColorStop(0.62, "rgba(38,43,28,0)"); g.fillStyle = f; g.fillRect(0, 0, w, h); }, false) })); floor.receiveShadow = true; s.add(floor);
    const key = new T.DirectionalLight(0xffe9cc, 3.1); key.position.set(-3, 5, -4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1, near: 1, far: 14 });
    const rim = new T.DirectionalLight(0xffb37a, 3.6), cool = new T.DirectionalLight(0xcfe3d0, 1.6); rim.position.set(3, 3, 5); cool.position.set(-5, 2.5, 3); s.add(key, rim, cool, new T.HemisphereLight(0xd6dcc4, 0x4a4a30, 1.5)); this.turn = 0.4; this.look = 0;
  }
  wear(look) { const k = JSON.stringify(look); if (k === this.key) return; this.key = k; if (this.beast) this.beast.dress(look); else { this.beast = new Beast(look); this.scene.add(this.beast.root); } }
  /** Shows the creature on a motorcycle, or on its feet. */
  ride(id) { if (this.bikeId === id) return; this.bikeId = id; if (this.bike) { this.bike.traverse((o) => o.geometry?.dispose()); this.bike.removeFromParent(); this.bike = null; } if (id) { this.bike = makeBike(id); this.scene.add(this.bike); } }
  /** close: 0 shows the whole body, 1 the head and chest. place: on the home screen, where the head and the feet belong. */
  frame(dt, camera, close, fur, place) {
    if (!this.beast) return; this.look += (close - this.look) * Math.min(1, dt * 5); if (!this.held) this.turn += (Math.sin(performance.now() / 3800) * 0.45 + 0.1 - this.turn) * Math.min(1, dt * (this.freeFor > 4 ? 1 : 0)); this.freeFor = this.held ? 0 : (this.freeFor || 0) + dt;
    this.beast.update(dt, { x: 0, y: 0, z: 0, yaw: this.turn, pitch: 0, speed: 0, ride: this.bike ? { yaw: this.turn, tilt: 0, lean: 0 } : null }); if (this.bike) this.bike.rotation.y = this.turn; this.beast.detail(fur);
    const wide = camera.aspect > 1, k = this.look, t = Math.tan((camera.fov * Math.PI) / 360), tall = (this.bike ? 2.75 : 2.35) - k * 1.25, d = tall / (2 * t * (wide ? 0.92 : 0.58)), mid = 1.02 + k * 0.5; // the creature stands in the free part of the screen
    const drop = wide ? 0 : d * t * 0.38, side = wide ? d * t * camera.aspect * 0.42 : 0; camera.position.set(-side, mid - drop + 0.12, -d); camera.lookAt(-side, mid - drop, 0);
    if (!place) return; const H = innerHeight, unit = (px, dist) => (px * 2 * t * dist) / H, far = (2.1 * H) / (Math.max(90, place.feet - place.head) * 2 * t), x = -unit(place.x - innerWidth / 2, far); // screen right is minus x here
    camera.position.set(-x, unit(place.feet - H / 2, far), -far); camera.lookAt(-x, camera.position.y, 0);
  }
}
