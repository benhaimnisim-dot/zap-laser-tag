// A dark studio where the player's own creature stands and can be turned around.
import * as T from "./lib/three.js?v=9";
import { Beast } from "./beast.js?v=9";
import { makeBike } from "./bikes.js?v=9";
import { picture } from "./build.js?v=9";

export class Showroom {
  constructor() {
    const s = (this.scene = new T.Scene()), wall = picture(16, 256, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "#191c17"); f.addColorStop(0.42, "#4d5346"); f.addColorStop(0.58, "#5b5f50"); f.addColorStop(0.72, "#2a2d25"); f.addColorStop(1, "#14160f"); g.fillStyle = f; g.fillRect(0, 0, w, h); });
    s.add(new T.Mesh(new T.SphereGeometry(30, 24, 24), new T.MeshBasicMaterial({ map: wall, side: T.BackSide, toneMapped: false })));
    const floor = new T.Mesh(new T.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ transparent: true, map: picture(256, 256, (g, w, h) => { const f = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); f.addColorStop(0, "#6b6b5c"); f.addColorStop(0.45, "#3a3c31"); f.addColorStop(1, "rgba(20,22,15,0)"); g.fillStyle = f; g.fillRect(0, 0, w, h); }, false) })); floor.receiveShadow = true; s.add(floor);
    const key = new T.DirectionalLight(0xffe9cc, 3.1); key.position.set(-3, 5, -4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1, near: 1, far: 14 });
    const rim = new T.DirectionalLight(0x9fc4ff, 2.6); rim.position.set(4, 3.4, 5); s.add(key, rim, new T.HemisphereLight(0xb7c4d4, 0x57503f, 1.5)); this.turn = 0.4; this.look = 0;
  }
  wear(look) { const k = JSON.stringify(look); if (k === this.key) return; this.key = k; if (this.beast) this.beast.dress(look); else { this.beast = new Beast(look); this.scene.add(this.beast.root); } }
  /** Shows the creature on a motorcycle, or on its feet. */
  ride(id) { if (this.bikeId === id) return; this.bikeId = id; if (this.bike) { this.bike.traverse((o) => o.geometry?.dispose()); this.bike.removeFromParent(); this.bike = null; } if (id) { this.bike = makeBike(id); this.scene.add(this.bike); } }
  /** close: 0 shows the whole body, 1 the head and chest. */
  frame(dt, camera, close, fur) {
    if (!this.beast) return; this.look += (close - this.look) * Math.min(1, dt * 5); if (!this.held) this.turn += (Math.sin(performance.now() / 3800) * 0.45 + 0.1 - this.turn) * Math.min(1, dt * (this.freeFor > 4 ? 1 : 0)); this.freeFor = this.held ? 0 : (this.freeFor || 0) + dt;
    this.beast.update(dt, { x: 0, y: 0, z: 0, yaw: this.turn, pitch: 0, speed: 0, ride: this.bike ? { yaw: this.turn, tilt: 0, lean: 0 } : null }); if (this.bike) this.bike.rotation.y = this.turn; this.beast.detail(fur);
    const wide = camera.aspect > 1, k = this.look, t = Math.tan((camera.fov * Math.PI) / 360), tall = (this.bike ? 2.75 : 2.35) - k * 1.25, d = tall / (2 * t * (wide ? 0.92 : 0.58)), mid = 1.02 + k * 0.5; // the creature stands in the free part of the screen
    const drop = wide ? 0 : d * t * 0.38, side = wide ? d * t * camera.aspect * 0.42 : 0; camera.position.set(-side, mid - drop + 0.12, -d); camera.lookAt(-side, mid - drop, 0);
  }
}
