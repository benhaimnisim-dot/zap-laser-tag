// The picture: canvas, camera, light, and lowering the quality when a phone struggles.
import * as T from "./lib/three.js?v=15";
import { prepare } from "./gear.js?v=15";
import { materials, air } from "./build.js?v=15";
import { makeMap } from "./maps.js?v=15";

const LEVELS = [{ ratio: 2, fur: 1 }, { ratio: 1.6, fur: 0.72 }, { ratio: 1.3, fur: 0.55 }, { ratio: 1, fur: 0.4 }, { ratio: 0.8, fur: 0.3, plain: true }];
export class Stage {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.98;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(70, 1, 0.08, 900); this.level = 1; this.pace = 16.7; this.turnOf = 0; this.times = [];
    const pm = new T.PMREMGenerator(r); const env = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; prepare(env); pm.dispose();
    this.mats = materials(env); this.fov = 70; addEventListener("resize", () => this.resize()); this.resize();
  }
  get fur() { return LEVELS[this.level].fur; }
  resize() {
    const w = innerWidth, h = innerHeight, l = LEVELS[this.level];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, l.ratio)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.zoom(1);
  }
  /** 1 is normal; 3 is through a scope. */
  zoom(k) { const a = this.camera.aspect, base = a < 1 ? 74 : 62; this.zoomed = k; this.camera.fov = (Math.atan(Math.tan((base * Math.PI) / 360) / k) * 360) / Math.PI; this.camera.updateProjectionMatrix(); }
  /** A wider view when running, 0 to 1. */
  rush(k) { if (this.zoomed !== 1) return; this.push = (this.push || 0) + (k - (this.push || 0)) * 0.08; const base = this.camera.aspect < 1 ? 74 : 62, fov = base + this.push * 5; if (Math.abs(fov - this.camera.fov) > 0.02) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); } }
  /** Battery saver: half the pictures, and lighter ones. */
  save(on) { this.pace = on ? 33.4 : 16.7; this.times = []; const l = on ? Math.max(this.level, 2) : this.level; if (l !== this.level) { this.level = l; this.resize(); } }
  /** fresh: build it again even if it is already there. */
  setMap(id, fresh) {
    if (this.map?.id === id && !fresh) return this.map;
    if (this.map) { this.scene.remove(this.map.group); this.map.group.traverse((o) => { o.geometry?.dispose(); if (o.isLight) o.dispose?.(); }); }
    this.map = makeMap(id, this.mats); this.scene.add(this.map.group); this.scene.fog = this.map.fog; return this.map;
  }
  /** The sun's shadow follows whoever is being watched. */
  shine(x, y, z) { const l = this.map.light, q = 1.6; l.target.position.set(Math.round(x / q) * q, y, Math.round(z / q) * q); l.position.copy(l.target.position).addScaledVector(this.map.sun, 62); }
  render(ms) {
    air.value += Math.min(100, ms || 0) / 1000;
    if (this.turnOf++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true; // shadows are drawn anew on every other picture
    this.renderer.render(this.scene, this.camera);
    if (!ms || ms > 250) return; // a pause, not a slow picture
    this.times.push(ms); if (this.times.length < 45) return;
    const late = this.times.filter((t) => t > this.pace * 1.45).length; this.times = [];
    if (late > 16 && this.level < LEVELS.length - 1) { this.level++; if (LEVELS[this.level].plain) this.renderer.shadowMap.enabled = false; this.resize(); }
  }
}
