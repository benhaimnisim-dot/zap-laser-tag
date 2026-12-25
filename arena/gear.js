// Everything a fighter can wear or hold: weapons, hats, masks and capes, built from simple shapes.
import * as T from "./lib/three.js?v=10";
import { Builder, picture, seeded } from "./build.js?v=10";
import { GUNS, CAPES } from "./rules.js?v=10";

export const DARK = 0x1d1f1b, STEEL = 0x6d757b;
export const shared = {};
/** Call once, before making anyone. env: reflections for metal parts. */
export function prepare(env) {
  const worn = picture(256, 256, (g, w, h) => { const r = seeded(17); g.fillStyle = "#cfcfcf"; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 110 + r() * 145; g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.92},.22)`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 13, 1 + r() * 7, r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 130; i++) { g.strokeStyle = `rgba(255,250,240,${0.12 + r() * 0.3})`; g.lineWidth = 0.6 + r(); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 22); g.stroke(); } });
  shared.flat = new T.MeshStandardMaterial({ vertexColors: true, map: worn, bumpMap: worn, bumpScale: 0.6, roughnessMap: worn, roughness: 0.78, metalness: 0.35, envMap: env, envMapIntensity: 0.6 });
  shared.glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  shared.cloth = new T.MeshStandardMaterial({ vertexColors: true, map: worn, bumpMap: worn, bumpScale: 0.8, roughness: 0.95, envMap: env, envMapIntensity: 0.3 });
}
/** How finely round shapes are cut: 1 in the studio, less in battle, where fighters are small on the screen. */
export const cut = { k: 1 };
const seg = (n, least = 5) => Math.max(least, Math.round(n * cut.k));
export const rbox = (w, h, d, r = 0.02) => new T.RoundedBoxGeometry(w, h, d, cut.k < 1 ? 1 : 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
export const cap = (r, l) => new T.CapsuleGeometry(r, l, seg(4, 2), seg(12)), ball = (r, a = 18, b = 14, ...q) => new T.SphereGeometry(r, seg(a, 6), seg(b), ...q), tube = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, seg(n)), ring = (r, t, n = 24) => new T.TorusGeometry(r, t, seg(8, 4), seg(n, 8));
const H = Math.PI / 2;
/** A bent, tapering tube: at(t) gives its middle, size(t) its thickness, for t from 0 to 1. */
export function sweep(at, size, steps = 18, sides = 10) {
  steps = seg(steps, 6); sides = seg(sides);
  const pos = [], uv = [], idx = [], up = new T.Vector3(0.13, 0.31, 0.94).normalize(), a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = new T.Vector3(...at(t)), d = new T.Vector3(...at(Math.min(1, t + 0.01))).sub(new T.Vector3(...at(Math.max(0, t - 0.01)))).normalize(), r = size(t);
    a.crossVectors(d, up).normalize(); b.crossVectors(d, a);
    for (let k = 0; k <= sides; k++) { const g = (k / sides) * Math.PI * 2; n.copy(a).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); uv.push(k / sides, t); }
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < sides; k++) { const o = i * (sides + 1) + k; idx.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** An eyeball seen from its front pole: dark pupil, streaked iris, dark rim. */
function eyeFor(color) {
  return ((shared.eyes ||= {})[color] ||= new T.MeshStandardMaterial({ roughness: 0.04, metalness: 0, envMap: shared.flat.envMap, envMapIntensity: 1.5, map: picture(512, 256, (g, w, h) => {
    const c = new T.Color(color), r = seeded(9), css = (k) => `rgb(${[c.r, c.g, c.b].map((v) => Math.min(255, Math.round(Math.pow(v, 0.4545) * 255 * k))).join()})`; g.fillStyle = "#c9c0b4"; g.fillRect(0, 0, w, h);
    const rim = h * 0.36; g.fillStyle = css(0.75); g.fillRect(0, 0, w, rim); for (let i = 0; i < 520; i++) { g.strokeStyle = css(0.45 + r() * 1.1); g.globalAlpha = 0.5; g.lineWidth = 1 + r() * 2; const x = r() * w; g.beginPath(); g.moveTo(x, h * 0.13); g.lineTo(x + (r() - 0.5) * 12, h * (0.2 + r() * 0.16)); g.stroke(); } g.globalAlpha = 1;
    let f = g.createLinearGradient(0, rim * 0.62, 0, rim * 1.12); f.addColorStop(0, "rgba(8,6,6,0)"); f.addColorStop(0.75, "rgba(8,6,6,.92)"); f.addColorStop(1, "rgba(8,6,6,0)"); g.fillStyle = f; g.fillRect(0, rim * 0.62, w, rim * 0.5); g.fillStyle = "#050405"; g.fillRect(0, 0, w, h * 0.165); f = g.createLinearGradient(0, h * 0.16, 0, h * 0.2); f.addColorStop(0, "#050405"); f.addColorStop(1, "rgba(5,4,5,0)"); g.fillStyle = f; g.fillRect(0, h * 0.16, w, h * 0.05);
  }) }));
}
export function finish(b, eye) {
  const g = new T.Group(); for (const m of b.meshes({ flat: shared.flat, glow: shared.glow, cloth: shared.cloth, eye: eye != null && eyeFor(eye) })) { m.receiveShadow = false; g.add(m); }
  return g;
}

/** Hats sit on a head about 0.2 m wide in radius, centred at zero, looking along -z. */
export function addHat(b, id, glow) {
  const y = 0.075, band = (c, t = 0.013, h = y) => b.add("flat", c, ring(0.212, t, 32).rotateX(H), 0, h, 0.012, 0.05, 0, 0, [1, 1, 1.02]), dome = (mat, c, r, tall, cut = 1.55) => b.add(mat, c, ball(r, 28, 14, 0, 7, 0, cut), 0, y, 0.012, 0.05, 0, 0, [1, tall, 1.03]);
  if (id === "helmet") {
    dome("cloth", 0x4b5238, 0.216, 0.98, 1.62); band(DARK, 0.01, y - 0.004); b.add("flat", DARK, rbox(0.06, 0.055, 0.035), 0, y + 0.075, -0.205, 0.4); b.add("flat", STEEL, rbox(0.035, 0.025, 0.045), 0, y + 0.075, -0.225, 0.4);
    for (const s of [-1, 1]) { b.add("flat", DARK, rbox(0.014, 0.035, 0.22), s * 0.208, y + 0.03, 0.01); b.add("glow", glow, rbox(0.006, 0.01, 0.07), s * 0.217, y + 0.03, -0.03); }
  } else if (id === "cap") {
    dome("cloth", 0x23272b, 0.21, 0.86); b.add("cloth", 0x1a1d20, tube(0.16, 0.16, 0.014, 24), 0, y + 0.012, -0.2, 0.14, 0, 0, [0.98, 1, 0.95]); b.add("glow", glow, rbox(0.06, 0.032, 0.01), 0, y + 0.082, -0.2, 0.5);
  } else if (id === "beret") {
    b.add("cloth", 0x6b1f2a, ball(0.22, 26, 16), -0.035, y + 0.085, 0.012, 0.06, 0, -0.2, [1.08, 0.36, 1.1]); band(DARK, 0.016, y + 0.03); b.add("flat", 0xd3a83c, tube(0.03, 0.03, 0.012, 6).rotateX(H), 0.09, y + 0.095, -0.205, 0, -0.38);
  } else if (id === "boonie") {
    b.add("cloth", 0x8b7a52, tube(0.185, 0.212, 0.15, 24), 0, y + 0.08, 0.012); b.add("cloth", 0x7e6e49, tube(0.34, 0.365, 0.016, 32), 0, y + 0.012, 0.012, 0.03, 0, 0.03); band(DARK, 0.014, y + 0.035);
  } else if (id === "bandana") {
    dome("cloth", 0xa32c2c, 0.211, 0.84, 1.6); band(0x7d1f20, 0.016, y - 0.002); for (const s of [-1, 1]) b.add("cloth", 0x8f2424, sweep((t) => [0.03 * s + s * t * 0.05, y - t * 0.2, 0.225 + Math.sin(t * 3) * 0.05], (t) => 0.026 * (1 - t * 0.7), 8, 6));
  } else if (id === "samurai") {
    dome("flat", 0x24262e, 0.216, 1); for (let i = 0; i < 9; i++) { const a = -1.4 + i * 0.35; b.add("flat", 0x8a2230, rbox(0.012, 0.012, 0.2, 0.005), Math.sin(a) * 0.19, y + 0.09 + Math.cos(a) * 0.1, 0.02, 0.1); }
    for (let i = 0; i < 3; i++) b.add("flat", i % 2 ? 0x8a2230 : 0x24262e, tube(0.222 + i * 0.022, 0.24 + i * 0.026, 0.04, 28).applyMatrix4(new T.Matrix4()), 0, y - 0.01 - i * 0.032, 0.05, 0.1);
    for (const s of [-1, 1]) b.add("flat", 0xe3b23c, sweep((t) => [s * (0.015 + Math.sin(t * 1.9) * 0.17), y + 0.08 + t * 0.26, -0.22 - Math.sin(t * 2) * 0.03], (t) => 0.02 * (1 - t * 0.85), 12, 6)); b.add("glow", glow, ball(0.022, 10, 8), 0, y + 0.085, -0.225);
  } else if (id === "halo") {
    b.add("glow", 0xffe9a0, ring(0.2, 0.013, 40).rotateX(H), 0, y + 0.36, 0.03, 0.14); b.add("glow", 0xffc95a, ring(0.235, 0.004, 40).rotateX(H), 0, y + 0.36, 0.03, 0.14);
  } else if (id === "headset") {
    b.add("flat", DARK, ring(0.222, 0.016, 32), 0, y - 0.06, 0.03, 0, 0, 0, [1, 1.12, 1]); for (const s of [-1, 1]) { b.add("flat", 0x2c3236, tube(0.075, 0.075, 0.05, 20).rotateZ(H), s * 0.222, y - 0.07, 0.03); b.add("glow", glow, ring(0.05, 0.007, 22).rotateY(H), s * 0.25, y - 0.07, 0.03); } b.add("flat", DARK, sweep((t) => [-0.23 + t * 0.15, y - 0.1 - t * 0.09, 0.0 - Math.sin(t * 1.6) * 0.25], () => 0.007, 10, 6)); b.add("flat", 0x111111, ball(0.02, 10, 8), -0.08, y - 0.19, -0.25);
  } else if (id === "spikes") {
    band(DARK, 0.018); for (let i = 0; i < 7; i++) { const t = i / 6; b.add("flat", STEEL, new T.ConeGeometry(0.03, 0.15 - Math.abs(t - 0.4) * 0.09, 7), 0, y + Math.sin(0.25 + t * 2.5) * 0.23, 0.012 - Math.cos(0.25 + t * 2.5) * 0.22, -1.32 + t * 2.5); b.add("glow", glow, ball(0.012, 8, 6), 0, y + Math.sin(0.25 + t * 2.5) * 0.3, 0.012 - Math.cos(0.25 + t * 2.5) * 0.285); }
  } else if (id === "wizard") {
    b.add("cloth", 0x2b2f6b, tube(0.33, 0.35, 0.02, 32), 0, y + 0.02, 0.012, 0.04); b.add("cloth", 0x31367a, sweep((t) => [Math.sin(t * 2.2) * 0.05, y + 0.02 + t * 0.44, 0.012 + t * t * 0.12], (t) => 0.205 * (1 - t) + 0.012, 14, 18)); band(0xe3b23c, 0.014, y + 0.05); b.add("glow", 0xffe08a, ball(0.028, 12, 8), 0.05, y + 0.46, 0.14); for (let i = 0; i < 5; i++) b.add("glow", 0xffe08a, ball(0.011, 8, 6), Math.sin(i * 1.4) * (0.17 - i * 0.02), y + 0.1 + i * 0.045, 0.012 - Math.cos(i * 1.4) * (0.17 - i * 0.02));
  } else if (id === "horn") {
    dome("flat", 0x3a332b, 0.218, 1, 1.6); band(0xe3b23c, 0.014); for (const s of [-1, 1]) b.add("flat", 0xe9dcc0, sweep((t) => [s * (0.18 + Math.sin(t * 2) * 0.17), y + 0.06 + t * t * 0.3, -0.02 - t * 0.04], (t) => 0.05 * (1 - t * 0.9), 14, 10)); b.add("glow", glow, ball(0.026, 12, 8), 0, y + 0.1, -0.212);
  } else if (id === "king") {
    b.add("flat", 0xd9dde0, tube(0.2, 0.192, 0.07, 30), 0, y + 0.085, 0.012); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.add("glow", i % 2 ? 0x35d6ff : 0xff5a4a, new T.ConeGeometry(0.036, 0.2, 5), Math.sin(a) * 0.19, y + 0.21, 0.012 - Math.cos(a) * 0.19); }
  } else if (id === "core") {
    b.add("glow", 0x2ff5e0, ring(0.215, 0.011, 40).rotateX(H), 0, y + 0.1, 0.012, 0.05); b.add("flat", 0x2a2f36, ring(0.212, 0.02, 40).rotateX(H), 0, y + 0.06, 0.012, 0.05); for (let i = 0; i < 7; i++) { const a = i * 0.898, k = i % 2 ? 0.7 : 1; b.add("glow", i % 2 ? 0x8ffff2 : 0x2ff5e0, new T.IcosahedronGeometry(0.045 * k), Math.sin(a) * 0.2, y + 0.24 + (i % 2 ? 0 : 0.05), 0.012 - Math.cos(a) * 0.2, 0, a, 0, [0.6, 2.1, 0.6]); }
  } else if (id === "crown") {
    b.add("flat", 0xf0b93a, tube(0.2, 0.192, 0.065, 30), 0, y + 0.085, 0.012); for (let i = 0; i < 9; i++) { const a = i * 0.698; b.add("flat", 0xffcf55, new T.ConeGeometry(0.042, 0.13 + (i % 3 ? 0 : 0.04), 5), Math.sin(a) * 0.194, y + 0.175, 0.012 - Math.cos(a) * 0.194); b.add("glow", i % 2 ? 0xff4a5e : 0x4fd8ff, ball(0.017, 8, 6), Math.sin(a) * 0.203, y + 0.085, 0.012 - Math.cos(a) * 0.203); }
  }
}
/** Masks cover the muzzle or the eyes. */
export function addMask(b, id, glow) {
  const shell = (mat, c, r, t0, t1, wide, sy = 1, sz = 1.1) => b.add(mat, c, ball(r, 28, 12, -H - wide, wide * 2, t0, t1), 0, -0.01, 0, 0, 0, 0, [1, sy, sz]), strap = (y, tilt = 0) => b.add("flat", DARK, ring(0.212, 0.009, 36).rotateX(H), 0, y, 0.005, tilt, 0, 0, [1, 1.7, 1]);
  if (id === "half") { // ninja style lower mask with vents
    shell("flat", 0x23262b, 0.222, 1.68, 0.8, 0.95, 1, 1.16); b.add("flat", 0x2d3137, rbox(0.12, 0.1, 0.09, 0.03), 0, -0.095, -0.215, -0.15); strap(-0.05, 0.05);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add("glow", glow, rbox(0.034, 0.007, 0.01, 0.003), s * 0.036, -0.075 - i * 0.019, -0.262 + i * 0.004, 0, 0, s * 0.35);
  } else if (id === "gas") {
    b.add("flat", 0x2b2c27, ball(0.1, 20, 14), 0, -0.085, -0.17, 0, 0, 0, [1.15, 0.85, 0.95]); strap(-0.04, 0.05); b.add("flat", DARK, tube(0.04, 0.046, 0.05).rotateX(H), 0, -0.09, -0.27, -0.12); for (let i = 0; i < 4; i++) b.add("flat", STEEL, rbox(0.06, 0.005, 0.01, 0.002), 0, -0.072 - i * 0.012, -0.298);
    for (const s of [-1, 1]) { b.add("flat", STEEL, tube(0.048, 0.048, 0.07, 18).rotateX(H), s * 0.12, -0.115, -0.2, 0, -s * 0.75); b.add("flat", DARK, tube(0.052, 0.052, 0.02, 18).rotateX(H), s * 0.143, -0.115, -0.224, 0, -s * 0.75); b.add("glow", glow, ring(0.034, 0.004, 18), s * 0.15, -0.115, -0.232, 0, -s * 0.75); }
  } else if (id === "visor") { // a glowing band over the eyes
    shell("flat", 0x15181c, 0.224, 1.2, 0.56, 1.25, 1, 1.05); shell("glow", new T.Color(glow).multiplyScalar(0.5), 0.228, 1.28, 0.38, 1.05, 1, 1.05); shell("glow", glow, 0.23, 1.32, 0.045, 0.9, 1, 1.05); for (const s of [-1, 1]) b.add("flat", STEEL, tube(0.045, 0.05, 0.03, 18).rotateZ(H), s * 0.215, 0.03, 0.02); strap(0.03);
  } else if (id === "nvg") {
    strap(0.06); b.add("flat", DARK, rbox(0.2, 0.035, 0.04), 0, 0.07, -0.215);
    for (const x of [-0.098, -0.035, 0.035, 0.098]) { const o = Math.abs(x) > 0.05 ? -Math.sign(x) * 0.32 : 0; b.add("flat", DARK, tube(0.03, 0.027, 0.11).rotateX(H), x, 0.035, -0.25, 0, o); b.add("glow", glow, tube(0.024, 0.024, 0.004).rotateX(H), x - Math.sin(o) * 0.056, 0.035, -0.306, 0, o); }
  } else if (id === "oni") { // fanged war mask
    shell("flat", 0x8e1f28, 0.222, 1.66, 0.85, 1, 1, 1.18); b.add("flat", 0x9c2530, rbox(0.15, 0.085, 0.08, 0.03), 0, -0.1, -0.215); b.add("flat", 0x16090b, rbox(0.12, 0.038, 0.02, 0.01), 0, -0.105, -0.252); strap(-0.05, 0.05);
    for (const s of [-1, 1]) { b.add("flat", 0xf3ead6, new T.ConeGeometry(0.013, 0.075, 8), s * 0.05, -0.085, -0.268, -0.1, 0, s * 0.12); b.add("flat", 0xf3ead6, new T.ConeGeometry(0.009, 0.035, 8).rotateX(Math.PI), s * 0.02, -0.1, -0.264); b.add("flat", 0xe3b23c, sweep((t) => [s * (0.08 + t * 0.1), -0.045 - Math.sin(t * 3) * 0.022, -0.21 + t * 0.09], (t) => 0.009 * (1 - t * 0.6), 8, 6)); }
  } else if (id === "hockey") {
    shell("flat", 0xeee9dc, 0.225, 1.05, 1.42, 1.02, 1, 1.12); strap(0.0); for (const s of [-1, 1]) { b.add("flat", 0x101113, ball(0.036, 14, 10), s * 0.08, 0.03, -0.222, 0, -s * 0.35, 0, [1.25, 0.8, 0.5]); b.add("flat", 0xc2412d, rbox(0.02, 0.07, 0.012, 0.005), s * 0.075, 0.1, -0.205, 0.45, -s * 0.35, s * 0.4); for (let i = 0; i < 3; i++) b.add("flat", 0x2a2b2d, ball(0.008, 8, 6), s * (0.035 + i * 0.035), -0.075 - i * 0.004, -0.235 + i * 0.012); } b.add("flat", 0xc2412d, rbox(0.03, 0.05, 0.012, 0.005), 0, 0.12, -0.212, 0.5);
  } else if (id === "robot") {
    shell("flat", 0x8a949c, 0.226, 0.95, 1.6, 1.15, 1, 1.12); strap(0.02); b.add("flat", 0x15181c, rbox(0.26, 0.07, 0.05, 0.02), 0, 0.035, -0.215); for (const s of [-1, 1]) { b.add("glow", glow, rbox(0.07, 0.022, 0.01, 0.005), s * 0.065, 0.035, -0.243); b.add("flat", STEEL, tube(0.04, 0.04, 0.04, 16).rotateZ(H), s * 0.225, 0.02, 0.01); } for (let i = 0; i < 5; i++) b.add("glow", glow, rbox(0.012, 0.03 + (i % 2) * 0.018, 0.01, 0.003), (i - 2) * 0.026, -0.1, -0.242);
  } else if (id === "giant") {
    shell("flat", 0x5a4632, 0.228, 1.0, 1.5, 1.14, 1, 1.14); strap(0.0); for (const s of [-1, 1]) { b.add("glow", 0xff3a2a, ball(0.03, 12, 8), s * 0.08, 0.035, -0.222, 0, 0, s * 0.4, [1.4, 0.7, 0.5]); b.add("flat", 0xf3ead6, sweep((t) => [s * (0.06 + t * 0.05), -0.12 + t * 0.15, -0.235 - Math.sin(t * 2.6) * 0.05], (t) => 0.019 * (1 - t * 0.85), 10, 8)); b.add("flat", 0x3a2c1f, rbox(0.1, 0.03, 0.04, 0.012), s * 0.075, 0.075, -0.215, 0, -s * 0.3, -s * 0.35); }
  } else if (id === "skull") {
    shell("flat", 0xd9d2c0, 0.226, 1.0, 1.5, 1.12, 1, 1.12); for (const s of [-1, 1]) { b.add("flat", 0x0b0b0d, ball(0.052, 16, 12), s * 0.082, 0.03, -0.205, 0, -s * 0.35, 0, [1.05, 0.9, 0.5]); b.add("glow", glow, ball(0.02, 12, 8), s * 0.084, 0.03, -0.232, 0, 0, 0, [1.2, 0.7, 0.5]); b.add("flat", 0x0b0b0d, rbox(0.014, 0.034, 0.02, 0.005), s * 0.014, -0.045, -0.245, 0, 0, s * 0.3); }
    b.add("flat", 0xcfc7b3, rbox(0.15, 0.06, 0.06, 0.02), 0, -0.115, -0.2); for (let i = -3; i <= 3; i++) b.add("flat", 0x17140f, rbox(0.005, 0.045, 0.01, 0.002), i * 0.02, -0.115, -0.231); strap(0.0);
  }
}

/** A weapon pointing forward (-z), held at its grip. */
export function makeGun(id, color) {
  const b = new Builder(), c = color ?? GUNS[id].color, body = 0x2f3338, mid = 0x8a949c;
  const tubeZ = (mat, col, r1, r2, l, x, y, z) => b.add(mat, col, tube(r1, r2, l).rotateX(-H), x, y, z), ringZ = (mat, col, r, t, y, z) => b.add(mat, col, ring(r, t, 18), 0, y, z);
  b.add("flat", 0x23262a, rbox(0.045, 0.15, 0.065), 0, -0.09, 0.03, 0.25); b.add("flat", body, rbox(0.075, 0.1, 0.3), 0, 0.02, -0.05); b.add("flat", mid, rbox(0.045, 0.035, 0.24), 0, 0.085, -0.05);
  for (const s of [-1, 1]) b.add("glow", c, rbox(0.006, 0.014, 0.2), s * 0.04, 0.035, -0.06);
  for (let i = 0; i < 4; i++) b.add("flat", 0x15171a, rbox(0.034, 0.014, 0.018), 0, 0.106, 0.02 - i * 0.045);
  if (id === "pulse") { for (const y of [0.05, -0.01]) b.add("flat", mid, rbox(0.05, 0.02, 0.28), 0, y, -0.32); tubeZ("glow", c, 0.011, 0.014, 0.24, 0, 0.02, -0.31); for (let i = 0; i < 3; i++) ringZ("flat", body, 0.022, 0.006, 0.02, -0.25 - i * 0.07); }
  if (id === "storm") { b.add("flat", 0x23262a, rbox(0.05, 0.13, 0.08), 0, -0.09, -0.12, -0.15); for (let i = 0; i < 5; i++) { const a = i * 1.257; tubeZ("flat", mid, 0.01, 0.012, 0.28, Math.cos(a) * 0.03, 0.02 + Math.sin(a) * 0.03, -0.34); } tubeZ("glow", c, 0.012, 0.012, 0.26, 0, 0.02, -0.33); ringZ("flat", c, 0.044, 0.009, 0.02, -0.42); ringZ("flat", body, 0.046, 0.012, 0.02, -0.25); }
  if (id === "burst") { b.add("flat", body, rbox(0.1, 0.075, 0.24), 0, 0.02, -0.28); for (const x of [-0.027, 0.027]) { tubeZ("flat", mid, 0.026, 0.026, 0.2, x, 0.025, -0.38); tubeZ("glow", c, 0.017, 0.017, 0.205, x, 0.025, -0.381); } b.add("flat", 0x23262a, rbox(0.07, 0.045, 0.13), 0, -0.035, -0.28); }
  if (id === "beam") { for (const s of [-1, 1]) b.add("flat", mid, rbox(0.014, 0.045, 0.52), s * 0.03, 0.02, -0.43); tubeZ("glow", c, 0.008, 0.013, 0.46, 0, 0.02, -0.42); for (let i = 0; i < 5; i++) ringZ("flat", i % 2 ? body : c, 0.024, 0.006, 0.02, -0.27 - i * 0.075); tubeZ("flat", 0x23262a, 0.024, 0.024, 0.16, 0, 0.14, -0.06); tubeZ("glow", c, 0.019, 0.019, 0.004, 0, 0.14, 0.022); b.add("flat", mid, rbox(0.02, 0.04, 0.04), 0, 0.115, -0.06); b.add("flat", body, rbox(0.05, 0.08, 0.16), 0, 0.01, 0.16); }
  if (id === "boom") { tubeZ("flat", body, 0.062, 0.066, 0.34, 0, 0.03, -0.3); tubeZ("flat", mid, 0.072, 0.06, 0.05, 0, 0.03, -0.48); tubeZ("glow", c, 0.05, 0.05, 0.006, 0, 0.03, -0.503); for (let i = 0; i < 3; i++) ringZ("glow", c, 0.066, 0.006, 0.03, -0.2 - i * 0.08); b.add("flat", 0x23262a, rbox(0.045, 0.1, 0.05), 0, -0.07, -0.25); tubeZ("flat", body, 0.05, 0.056, 0.2, 0, 0.05, 0.16); tubeZ("flat", mid, 0.07, 0.052, 0.07, 0, 0.05, 0.27); b.add("flat", 0x23262a, rbox(0.03, 0.07, 0.07), -0.07, 0.09, -0.16); }
  const g = finish(b); g.userData.muzzle = new T.Vector3(0, 0.02, { pulse: -0.47, storm: -0.5, burst: -0.5, beam: -0.7, boom: -0.53 }[id]);
  return g;
}
/** An injector full of health. */
export function makeSyringe() {
  const b = new Builder(), c = 0x4dff8a;
  b.add("glow", c, tube(0.065, 0.065, 0.24)); for (const y of [-0.14, 0.14]) b.add("flat", 0xe8ece8, tube(0.085, 0.085, 0.05), 0, y); b.add("flat", 0xe8ece8, tube(0.02, 0.02, 0.16), 0, 0.24); b.add("flat", 0xe8ece8, rbox(0.15, 0.03, 0.09), 0, 0.33); b.add("flat", 0x8a949c, tube(0.03, 0.008, 0.12), 0, -0.22);
  for (const x of [-1, 1]) b.add("flat", 0xe8ece8, rbox(0.014, 0.26, 0.03), x * 0.07, 0);
  return finish(b);
}
export function makeNade() {
  const b = new Builder(), c = 0xffd23d;
  b.add("flat", 0x2f3338, ball(0.1)); b.add("glow", c, ring(0.1, 0.014, 20)); b.add("glow", c, ring(0.1, 0.014, 20).rotateX(H)); b.add("flat", 0x8a949c, tube(0.04, 0.05, 0.06), 0, 0.11);
  return finish(b);
}

export function makeCape(id) {
  const c = CAPES[id], g = new T.PlaneGeometry(0.56, 1.02, 6, 10), col = [], body = new T.Color(c.color), trim = new T.Color(c.trim ?? c.color);
  for (let i = 0; i < g.attributes.position.count; i++) { const row = Math.floor(i / 7), k = i % 7, edge = c.trim && (row >= 10 || k === 0 || k === 6); const q = edge ? trim : body; col.push(q.r, q.g, q.b); }
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.92, map: shared.cloth.map, bumpMap: shared.cloth.map, bumpScale: 1.5 })); m.castShadow = true; m.position.set(0, 0.52, 0.265);
  return m;
}
