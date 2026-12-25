// The fighters: furry creatures in battle gear. Fur is drawn as many thin layers around a solid body.
import * as T from "./lib/three.js?v=14";
import { Builder } from "./build.js?v=14";
import { BEASTS, SHIELDS, PAINTS } from "./rules.js?v=14";
import { DARK, STEEL, rbox, cap, ball, tube, ring, sweep, finish, addHat, addMask, makeGun, makeCape, cut } from "./gear.js?v=14";

const H = Math.PI / 2, LAYERS = 40;
/** Colours: back, belly, face, paws, hair tips. */
const COATS = {
  kerach: { back: 0x9a968f, belly: 0xe2ddd4, face: 0xe9e5dd, paw: 0x3a3431, tip: 0xf3efe8, eye: 0x4c7fa3, horn: 0x2a2624, long: 1.35 },
  gachal: { back: 0x3a2a22, belly: 0x6e4a34, face: 0x4c362b, paw: 0x1c1614, tip: 0xa8603a, eye: 0xb8641e, horn: 0x1b1715, long: 1.3 },
  tzel: { back: 0x25242a, belly: 0x46434c, face: 0x34323a, paw: 0x131215, tip: 0x77727f, eye: 0x8a76b8, horn: 0xb5a88f, long: 1.2 },
  chol: { back: 0x9c7148, belly: 0xdcc6a0, face: 0xc39a67, paw: 0x46301f, tip: 0xe3c799, eye: 0xc28a25, horn: 0x4a3322, long: 0.85 },
  yaar: { back: 0x4f4a35, belly: 0x8f8464, face: 0x6b6148, paw: 0x29231a, tip: 0xa09670, eye: 0x7d9a45, horn: 0x86705a, long: 1.45 },
  barak: { back: 0x5e6064, belly: 0xbdbbb6, face: 0x94938f, paw: 0x222224, tip: 0xd4d3ce, eye: 0x4aa39a, horn: 0x26241f, long: 1.05 },
};

const furMaterial = new T.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true });
const wind = { value: 0 };
/** Where the light comes from, for the shine of the hair. */
export const furSun = { dir: { value: new T.Vector3(-0.4, 0.6, -0.5).normalize() }, color: { value: new T.Color(0xfff0dc) } };
furMaterial.onBeforeCompile = (s) => {
  s.uniforms.blow = wind; s.uniforms.sunDir = furSun.dir; s.uniforms.sunCol = furSun.color;
  s.vertexShader = `attribute vec4 comb;attribute vec3 tip;attribute float layer;varying vec3 vRoot;varying float vT;varying vec3 vTip;varying float vRim;varying float vPatch;varying vec3 vHair;uniform float blow;
    float w3(vec3 p){return sin(p.x*23.+sin(p.y*19.)*1.7)*sin(p.y*27.+p.z*11.)*.5+sin(p.z*31.+p.x*17.)*.5;}\n` + s.vertexShader
    .replace("#include <begin_vertex>", `vec3 transformed=position;vRoot=position;vT=layer;vTip=tip;
      vec3 bend=vec3(w3(position),w3(position.yzx+3.)*.5,w3(position.zxy+7.));bend.xz+=vec2(sin(blow*2.1+position.y*9.),cos(blow*1.7+position.y*7.))*.3;vPatch=.5+.5*w3(position*.37+4.);
      transformed+=(normal*(1.-layer*.35)+(comb.xyz+bend*.55)*layer)*comb.w*layer;`)
    .replace("#include <project_vertex>", "#include <project_vertex>\nvRim=1.-abs(dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz)));vHair=normalMatrix*(normal*.55+comb.xyz);");
  s.fragmentShader = `varying vec3 vRoot;varying float vT;varying vec3 vTip;varying float vRim;varying float vPatch;varying vec3 vHair;uniform vec3 sunDir,sunCol;
    float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader
    .replace("#include <color_fragment>", `
      float lock=n3(vRoot*vec3(62.,30.,62.)),patchy=vPatch;vec3 lean=vec3(lock-.5,0.,sin(vRoot.x*71.+vRoot.y*43.+vRoot.z*59.)*.3)*vT*2.4;
      vec3 q=vRoot*430.+lean,cell=floor(q);float away=smoothstep(.45,1.7,length(fwidth(vRoot))*430.),tuft=.5+.25*(sin(vRoot.x*113.+lock*5.)+sin(vRoot.z*127.+vRoot.y*31.+lock*4.)),hair=mix(h3(cell),.35+.5*tuft,away),reach=(.3+.7*hair)*(.42+.72*lock);   // single hairs up close, soft tufts from afar
      float thin=1.-vT/reach;if(thin<0.)discard;
      float off=length(fract(q)-.5),wide=.36+.5*sqrt(thin),edge=fwidth(off)+.05,a=vT<.12?1.:mix(1.-smoothstep(wide-edge,wide+edge,off),smoothstep(0.,.45,thin),away);if(a<.08)discard;
      vec3 c=mix(vColor.rgb,vTip,smoothstep(.35,1.,vT)*.5)*(.86+.28*patchy);
      float deep=smoothstep(0.,.75,vT/ (.3+.7*lock));
      diffuseColor.rgb=c*mix(.5+.16*away,1.1,deep)*(.86+.28*hair)*mix(vec3(1.),vec3(1.05,.99,.92)*(.84+.32*tuft),.8);diffuseColor.rgb+=vTip*pow(vRim,2.5)*vT*.35;diffuseColor.a=a;`)
    .replace("#include <emissivemap_fragment>", `{vec3 L=normalize((viewMatrix*vec4(sunDir,0.)).xyz),V=normalize(vViewPosition),D=normalize(vHair+vec3(lock-.5,0.,hair-.5)*.5);float th=dot(D,normalize(L+V)),glossy=pow(max(0.,1.-th*th),34.)*smoothstep(-.15,.35,dot(normalize(vNormal),L));
      totalEmissiveRadiance+=sunCol*(mix(diffuseColor.rgb,vTip,.6)+.05)*vT*(glossy*(.55-.25*away)+pow(vRim,3.)*pow(max(0.,dot(-V,L)),2.)*1.4);}`);
};

/** Adds a furry shape. comb: which way hair lies; long: hair length in metres. */
function fur(b, coat, geo, [x, y, z], { rot = [0, 0, 0], s = 1, long = 0.045, comb = [0, -0.9, 0.15], tint } = {}) {
  const before = b.part("fur").pos.length / 3; b.add("fur", tint ?? coat.back, geo, x, y, z, ...rot, s);
  const p = b.part("fur"); p.comb ||= []; p.tip ||= [];
  const tip = new T.Color(coat.tip);
  for (let i = before; i < p.pos.length / 3; i++) { p.comb.push(...comb, long * coat.long); p.tip.push(tip.r, tip.g, tip.b); }
}
/** Lighter in front, darker at the paws: blends each point by where it is. */
function paint(b, fn) {
  const p = b.parts.get("fur"), c = new T.Color(), d = new T.Color();
  for (let i = 0; i < p.pos.length / 3; i++) {
    c.setRGB(p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2]);
    for (const [hex, k] of fn(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.nor[i * 3 + 2])) if (k > 0) { c.lerp(d.set(hex), Math.min(1, k)); p.tip[i * 3] += (d.r - p.tip[i * 3]) * Math.min(1, k) * 0.6; p.tip[i * 3 + 1] += (d.g - p.tip[i * 3 + 1]) * Math.min(1, k) * 0.6; p.tip[i * 3 + 2] += (d.b - p.tip[i * 3 + 2]) * Math.min(1, k) * 0.6; }
    p.col[i * 3] = c.r; p.col[i * 3 + 1] = c.g; p.col[i * 3 + 2] = c.b;
  }
}
const skin = new T.MeshLambertMaterial({ vertexColors: true, color: 0xb8b8b8 });
function furry(b, list) {
  const p = b.parts.get("fur"), g = b.geometry("fur"), hair = new T.InstancedBufferGeometry();
  b.parts.delete("fur");
  for (const k of ["position", "normal", "color"]) hair.setAttribute(k, g.attributes[k]);
  hair.setIndex(g.index); hair.setAttribute("comb", new T.Float32BufferAttribute(p.comb, 4)); hair.setAttribute("tip", new T.Float32BufferAttribute(p.tip, 3));
  const layer = new Float32Array(LAYERS).map((_, i) => ((i * 17) % LAYERS + 1) / LAYERS); // spread, so that drawing fewer still covers all heights
  hair.setAttribute("layer", new T.InstancedBufferAttribute(layer, 1)); hair.instanceCount = LAYERS;
  const solid = new T.Mesh(g, skin), coat = new T.Mesh(hair, furMaterial); solid.castShadow = true; coat.frustumCulled = false; list.push(coat);
  const out = finish(b, b.eye); out.add(solid, coat);
  return out;
}
function limb(b, coat, p, q, r1, r2, o) {
  const a = new T.Vector3(...p), c = new T.Vector3(...q), d = c.clone().sub(a), l = d.length(), g = new T.CapsuleGeometry(1, 1, Math.max(3, Math.round(5 * cut.k)), Math.round(14 * Math.max(0.6, cut.k))), v = g.attributes.position;
  for (let i = 0; i < v.count; i++) { const y = v.getY(i), t = Math.min(1, Math.max(0, y + 0.5)), r = r1 + (r2 - r1) * t; v.setXYZ(i, v.getX(i) * r, (t - 0.5) * l + (y > 0.5 ? (y - 0.5) * r : y < -0.5 ? (y + 0.5) * r : 0), v.getZ(i) * r); }
  g.computeVertexNormals(); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
  fur(b, coat, g, a.add(c).multiplyScalar(0.5).toArray(), o);
}
function paw(b, coat, x, y, z, claws, turn = 0) {
  b.add("flat", coat.paw, ball(0.062, 14, 10), x, y, z, 0, turn, 0, [1, 0.85, 1.1]);
  for (let i = -1; i < 2; i++) { const a = turn + i * 0.42; b.add("flat", coat.paw, cap(0.021, 0.04).rotateX(-H), x - Math.sin(a) * 0.06, y - 0.012, z - Math.cos(a) * 0.06, -0.35, a); if (claws) b.add("flat", 0xd9cfba, new T.ConeGeometry(0.009, 0.034, 6).rotateX(-H), x - Math.sin(a) * 0.1, y - 0.03, z - Math.cos(a) * 0.1, -0.5, a); }
}

function headOf(kind, sex, hat, mask) {
  const c = COATS[kind], b = new Builder(), f = sex === "f", glow = BEASTS[kind].glow, covered = ["helmet", "boonie", "samurai", "beret", "cap"].includes(hat), lower = ["half", "gas", "oni", "skull"].includes(mask);
  fur(b, c, ball(0.185, 26, 20), [0, 0, 0], { s: [f ? 0.97 : 1.04, 1, 0.98], long: covered ? 0.028 : 0.05, comb: [0, -0.35, 0.9] });
  for (const s of [-1, 1]) fur(b, c, ball(0.1, 14, 10), [s * (f ? 0.115 : 0.13), -0.075, 0], { s: [1, f ? 1 : 1.15, 1], long: 0.075, comb: [s * 0.5, -1.1, 0.45] });
  if (f) { // long hair: a mane at the back and two bound tails over the shoulders
    fur(b, c, ball(0.1, 16, 12), [0, -0.06, 0.16], { s: [1.35, 2.1, 0.8], long: 0.1, comb: [0, -1.4, 0.2] });
    for (const s of [-1, 1]) { const at = (t) => [s * (0.17 + Math.sin(t * 2.6) * 0.035), -0.06 - t * 0.3, -0.05 - Math.sin(t * 2.2) * 0.12]; fur(b, c, sweep(at, (t) => 0.034 + Math.sin(t * 3) * 0.012, 14, 10), [0, 0, 0], { long: 0.04, comb: [0, -1.3, 0] }); fur(b, c, ball(0.034, 10, 8), at(1), { long: 0.075, comb: [0, -1.6, 0] }); for (const t of [0.3, 0.86]) { const o = at(t); b.add("glow", glow, ring(0.052, 0.008, 18).rotateX(H), ...o, 0.2); } }
  }
  else { fur(b, c, ball(0.12, 16, 12), [0, -0.12, 0.05], { s: [1.35, 0.9, 1], long: 0.085, comb: [0, -1.2, 0.2] }); if (!lower) fur(b, c, ball(0.055, 12, 10), [0, -0.165, -0.115], { long: 0.07, comb: [0, -1.4, 0.1], tint: c.belly }); }
  if (!covered) for (let i = 0; i < 4; i++) fur(b, c, ball(0.045, 10, 8), [(i % 2 ? 0.02 : -0.02), 0.16 + (i === 1 ? 0.015 : 0), -0.08 + i * 0.05], { long: 0.095, comb: [i % 2 ? 0.25 : -0.25, 0.1, f ? 1.2 : 0.7] });
  // muzzle, brows and lids
  if (!lower) {
    fur(b, c, ball(0.082, 18, 14), [0, -0.062, -0.155], { s: [1.12, 0.78, kind === "chol" || kind === "barak" ? 1.15 : 0.9], long: 0.014, comb: [0, -0.3, 0.8], tint: c.face });
    const nz = kind === "chol" || kind === "barak" ? -0.248 : -0.23; b.add("flat", 0x0c0b0d, ball(0.027, 14, 10), 0, -0.034, nz, 0.2, 0, 0, [1.25, 0.8, 0.8]);
    b.add("flat", 0x0c0b0d, sweep((t) => [(t - 0.5) * 0.115, -0.098 + Math.abs(t - 0.5) * 0.03, nz + 0.012 + Math.abs(t - 0.5) ** 2 * 0.2], () => 0.0042, 14, 6)); b.add("flat", 0x0c0b0d, rbox(0.006, 0.05, 0.006, 0.002), 0, -0.07, nz + 0.004);
    for (const s of [-1, 1]) b.add("flat", 0xf6efdf, new T.ConeGeometry(f ? 0.007 : 0.009, f ? 0.024 : 0.036, 7).rotateX(kind === "yaar" || kind === "kerach" ? 0 : Math.PI), s * 0.036, kind === "yaar" || kind === "kerach" ? -0.084 : -0.108, nz + 0.016);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.078, y = 0.03, z = -0.158, r = f ? 0.043 : 0.039, turn = -s * 0.3;
    b.add("flat", 0x0d0a09, ball(r * 1.16, 20, 16), x, y, z + 0.007, 0, turn, 0, [1.12, 0.98, 0.75]);
    b.add("eye", 0xffffff, ball(r, 36, 28).rotateX(-H), x, y, z - 0.004, 0.04, turn * 0.45, 0);
    if (mask !== "visor" && mask !== "skull") { // a heavy brow gives the tough look
      fur(b, c, cap(0.017, 0.058).rotateZ(H), [x, y + r * 0.92, z - 0.02], { rot: [0.2, turn, s * (f ? 0.27 : 0.36)], long: 0.02, comb: [s * 0.9, 0.1, 0.2] });
      b.add("flat", 0x0b0a0c, ball(r * 1.12, 18, 8, 0, 7, 0, f ? 0.95 : 1.12), x, y, z - 0.003, -0.3, turn, s * (f ? 0.22 : 0.3));
      if (f) for (let i = 0; i < 3; i++) b.add("flat", 0x0b0a0c, new T.ConeGeometry(0.0035, 0.032, 5), x + s * (0.036 + i * 0.006), y + 0.03 - i * 0.012, z + 0.004, -0.4, 0, -s * (0.9 + i * 0.25));
    }
  }
  // ears and horns
  const out = covered ? 0.02 : 0, ridge = (r, n, k = 0.12) => (t) => r * (1 - t) ** 0.72 * (1 + Math.max(0, Math.sin(t * n * 6.28)) * k * (1 - t)) + 0.0015;
  for (const s of [-1, 1]) {
    const horn = (at, r, n = 7) => b.add("flat", c.horn, sweep(at, ridge(f ? r * 0.8 : r, n), 34, 11)), ear = (w, h, tilt, x = 0.13, y = 0.13, back = 0.02) => { fur(b, c, new T.ConeGeometry(w, h, 12, 3), [s * (x + out), y, back], { rot: [0.05, 0, -s * tilt], s: [1, 1, 0.45], long: 0.022, comb: [0, 0.9, 0.3] }); b.add("cloth", new T.Color(c.paw).lerp(new T.Color(0x8a5a50), 0.35), new T.ConeGeometry(w * 0.62, h * 0.78, 10), s * (x + out), y - 0.008, back - w * 0.4, 0.05, 0, -s * tilt, [1, 1, 0.25]); };
    if (kind === "kerach") { horn((t) => { const a = t * 5.1; return [s * (0.13 + out + 0.05 * t + 0.075 * Math.sin(t * 1.5)), 0.12 + Math.sin(a + 0.5) * 0.1 * (1 - t * 0.45) - 0.02, 0.07 - Math.cos(a + 0.5) * 0.105 * (1 - t * 0.45)]; }, 0.044, 10); ear(0.045, 0.11, 1.75, 0.2, -0.0, 0.05); }
    if (kind === "gachal") { horn((t) => [s * (0.1 + out + Math.sin(t * 2.4) * 0.11), 0.13 + t * 0.2 + t * t * 0.08, -0.02 + t * 0.24 - t * t * 0.1], 0.042, 8); ear(0.05, 0.12, 1.25, 0.18, 0.06, 0.03); }
    if (kind === "tzel") { horn((t) => [s * (0.075 + out + t * 0.03 + Math.sin(t * 3) * 0.06), 0.15 + t * 0.29, -0.05 - Math.sin(t * 2.6) * 0.03 + t * 0.06], 0.031, 6); horn((t) => [s * (0.155 + out + Math.sin(t * 2.2) * 0.1), 0.08 + t * t * 0.17, 0.02 + t * 0.05], 0.03, 5); ear(0.045, 0.15, 1.5, 0.21, 0.02, 0.05); }
    if (kind === "chol") { ear(0.062, 0.26, 0.42, 0.125, 0.23); for (let i = 0; i < 3; i++) b.add("flat", 0x1b120b, new T.ConeGeometry(0.004, 0.08, 5), s * (0.183 + out + i * 0.004), 0.375, 0.015 + i * 0.006, 0.1 * i, 0, -s * (0.35 + i * 0.12)); }
    if (kind === "yaar") { const main = (t) => [s * (0.09 + out + t * 0.2 + Math.sin(t * 3) * 0.03), 0.14 + t * 0.26, 0.0 + t * 0.08]; b.add("cloth", c.horn, sweep(main, (t) => 0.026 * (1 - t * 0.72) * (f ? 0.8 : 1), 20, 8)); for (const [k, l, u] of [[0.35, 0.13, -0.6], [0.6, 0.15, 0.1], [0.82, 0.1, -0.5]]) { const o = main(k); b.add("cloth", c.horn, sweep((t) => [o[0] + s * u * l * t * 0.7, o[1] + l * t, o[2] - l * 0.55 * t + l * t * t * 0.3], (t) => 0.015 * (1 - t * 0.85), 9, 7)); } ear(0.045, 0.15, 1.45, 0.21, 0.05, 0.04); }
    if (kind === "barak") { ear(0.07, 0.2, 0.28, 0.105, 0.2); horn((t) => [s * (0.055 + out * 0.5 + t * 0.03), 0.165 + t * 0.12, -0.075 - t * 0.02 + t * t * 0.05], 0.02, 3); }
  }
  paint(b, (x, y, z) => { const front = Math.min(1, Math.max(0, (-z - 0.06) / 0.09)); return [[c.face, front * (kind === "barak" && Math.abs(x) < 0.028 && y > 0.02 ? 0 : 0.85)], [0xffffff, kind === "barak" && Math.abs(x) < 0.022 && y > 0.05 ? 0.75 : 0], [c.paw, y > 0.17 && Math.abs(x) > 0.1 ? 0.35 : 0], [kind === "tzel" ? 0x0d0c14 : kind === "gachal" ? 0x120e0d : c.back, Math.max(0, 0.8 - Math.hypot(Math.abs(x) - 0.085, y - 0.035) / 0.055) * front]]; });
  b.eye = c.eye; addMask(b, mask, glow); addHat(b, hat, glow);
  return b;
}

/** Only the head and a thick collar of fur, to put on somebody in the camera picture. Looks along -z. */
export class BeastHead {
  constructor(look) {
    this.root = new T.Group(); const furs = (this.furs = []), c = COATS[look.kind], b = new Builder();
    this.root.add(furry(headOf(look.kind, look.sex, look.hat, look.mask), furs));
    fur(b, c, ball(0.15, 24, 16), [0, -0.23, 0.05], { s: [1.35, 0.75, 1.1], long: 0.1, comb: [0, -1.1, 0.1] });
    paint(b, (x, y, z) => [[c.belly, Math.min(1, Math.max(0, (-z - 0.02) / 0.1)) * 0.7]]);
    this.collar = furry(b, furs); this.root.add(this.collar);
    this.root.traverse((o) => { o.castShadow = false; });
  }
  /** How many fur layers to draw, from 0 to 1. A small, far head needs few. */
  detail(k) { const n = Math.round(k * LAYERS); if (n !== this.layers) { this.layers = n; for (const m of this.furs) m.geometry.instanceCount = n; } }
  dispose() { this.root.traverse((o) => o.geometry?.dispose()); this.root.removeFromParent(); }
}

let soft;
/** Soft darkness under the feet. */
function shadeMap() { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, "rgba(0,0,0,.6)"); f.addColorStop(0.55, "rgba(0,0,0,.32)"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }

export class Beast {
  /** look: { kind, sex, hat, mask, cape, gun, shield, team } — team is a colour for the armband. */
  constructor(look, fine = 1) { this.fine = fine; this.fallV = this.lean = this.turn = this.land = this.flinch = this.toss = this.load = 0; this.tip = 1; this.root = new T.Group(); this.root.rotation.order = "YXZ"; this.time = Math.random() * 9; this.run = this.fall = this.sway = this.kick = this.step = 0; this.dress(look); }
  dress(look) {
    this.clear(); this.look = look; this.furs = []; cut.k = this.fine;
    const { kind, sex, hat, mask, cape, gun, shield, team } = look, c = COATS[kind], f = sex === "f", root = this.root, glow = BEASTS[kind].glow, band = team ?? glow, w = f ? 0.8 : 1.1, plate = kind === "chol" ? 0x5b4a33 : kind === "kerach" ? 0x3a454f : 0x2a2d2b;
    this.legs = [-1, 1].map((s) => {
      const hip = new T.Group(), knee = new T.Group(); hip.position.set(s * 0.125, 0.76, 0); knee.position.y = -0.36;
      let b = new Builder(); limb(b, c, [0, -0.02, 0], [0, -0.34, 0], f ? 0.106 : 0.118, f ? 0.07 : 0.088, { long: f ? 0.038 : 0.05 });
      paint(b, (x, y) => [[c.paw, Math.max(0, -y - 0.22) * 1.6]]); b.add("cloth", DARK, ring(f ? 0.112 : 0.134, 0.012).rotateX(H), 0, -0.15, 0, 0, 0, s * 0.08); b.add("flat", plate, rbox(0.055, 0.14, 0.12), s * 0.145, -0.16, 0, 0, 0, s * 0.06); b.add("glow", glow, rbox(0.006, 0.05, 0.012, 0.002), s * 0.175, -0.15, -0.03);
      hip.add(furry(b, this.furs)); b = new Builder(); limb(b, c, [0, 0, 0], [0, -0.27, 0.01], f ? 0.07 : 0.086, f ? 0.074 : 0.09, { long: f ? 0.04 : 0.054 });
      paint(b, (x, y) => [[c.paw, 0.35 + Math.max(0, -y) * 2]]); b.add("flat", plate, rbox(0.125, 0.14, 0.05, 0.022), 0, 0.0, -0.095); b.add("flat", STEEL, rbox(0.075, 0.07, 0.02, 0.01), 0, 0.005, -0.123); b.add("cloth", DARK, ring(f ? 0.084 : 0.1, 0.011).rotateX(H), 0, 0.0, 0);
      b.add("flat", c.paw, ball(0.098, 18, 12), 0, -0.345, -0.045, 0, 0, 0, [0.95, 0.58, 1.5]); for (let i = -1; i < 2; i++) { b.add("flat", c.paw, ball(0.04, 12, 8), i * 0.055, -0.362, -0.17 + Math.abs(i) * 0.014, 0, 0, 0, [0.9, 0.85, 1.2]); b.add("flat", 0xd9cfba, new T.ConeGeometry(0.011, 0.04, 7).rotateX(-H), i * 0.055, -0.372, -0.225 + Math.abs(i) * 0.014, -0.25); }
      knee.add(furry(b, this.furs)); hip.add(knee); root.add(hip); hip.userData.knee = knee; return hip;
    });
    const torso = (this.torso = new T.Group()); root.add(torso);
    let b = new Builder();
    fur(b, c, ball(0.2, 24, 18), [0, 0.06, 0], { s: [f ? 0.98 : 1.02, 0.8, 0.86], long: f ? 0.042 : 0.055 }); fur(b, c, ball(0.23, 26, 20), [0, 0.3, 0], { s: [w * 0.98, 1.05, f ? 0.74 : 0.82], long: f ? 0.04 : 0.055 }); fur(b, c, ball(0.12, 18, 14), [0, 0.48, 0.02], { s: [1.5 * w, 0.75, 1], long: 0.07 });
    if (cape === "none" && (kind === "chol" || kind === "barak" || kind === "tzel")) { const long = kind === "chol" ? 0.025 : 0.06; this.tail = new T.Group(); this.tail.position.set(0, 0.0, 0.15); const t = new Builder(); fur(t, c, sweep((k) => [0, -k * 0.34 + k * k * 0.22, k * 0.42], (k) => 0.036 + Math.sin(k * 3) * (kind === "chol" ? 0.006 : 0.03), 16, 12), [0, 0, 0], { long, comb: [0, -0.3, 1] }); paint(t, (x, y, z) => [[c.paw, Math.max(0, z - 0.33) * 9]]); this.tail.add(furry(t, this.furs)); torso.add(this.tail); } else this.tail = null;
    paint(b, (x, y, z) => [[c.belly, Math.min(1, Math.max(0, (-z - 0.03) / 0.11)) * 0.9]]);
    // battle harness: chest plate, straps, belt and pouches
    const chest = ball(0.258, 26, 12, -H - 0.72, 1.44, 1.05, 0.72); b.add("flat", plate, chest, 0, 0.29, -0.022, 0, 0, 0, [w, 1.12, 0.92]); b.add("flat", new T.Color(plate).multiplyScalar(1.7), ball(0.266, 20, 8, -H - 0.42, 0.84, 1.16, 0.36), 0, 0.29, -0.022, 0, 0, 0, [w, 1.12, 0.92]);
    b.add("glow", glow, tube(0.026, 0.026, 0.01, 6).rotateX(H), 0, 0.37, -0.259, 0.18); b.add("flat", DARK, ring(0.032, 0.006, 6), 0, 0.37, -0.26, 0.18);
    for (const s of [-1, 1]) {
      b.add("cloth", DARK, sweep((t) => { const a = -1.15 + t * 2.75; return [s * (0.115 * w + 0.02), 0.3 + Math.cos(a) * 0.275, Math.sin(a) * 0.235]; }, () => 0.021, 22, 6));
      b.add("flat", plate, ball(0.118, 18, 9, 0, 7, 0, 1.45), s * 0.27 * w, 0.44, 0, 0, 0, -s * 0.55, [1, 0.8, 1.12]); b.add("flat", STEEL, ring(0.116, 0.007, 22).rotateX(H), s * 0.274 * w, 0.446, 0, 0, 0, -s * 0.55, [1, 1, 1.12]);
      if (!f) for (let i = 0; i < 3; i++) b.add("flat", STEEL, new T.ConeGeometry(0.012, 0.042, 6), s * 0.33 * w, 0.5, -0.055 + i * 0.055, 0, 0, -s * 0.8);
      b.add("cloth", new T.Color(plate).multiplyScalar(1.35), rbox(0.085, 0.1, 0.055, 0.018), s * 0.1, 0.085, -0.2, 0, s * 0.35); b.add("flat", DARK, rbox(0.088, 0.03, 0.06, 0.01), s * 0.1, 0.125, -0.2, 0, s * 0.35); b.add("flat", plate, rbox(0.05, 0.11, 0.09, 0.02), s * 0.235, 0.05, 0.02);
    }
    b.add("cloth", DARK, tube(0.225, 0.228, 0.045, 30), 0, 0.1, 0, 0, 0, 0, [f ? 0.99 : 1, 1, 0.9]); b.add("flat", 0xb58b3a, rbox(0.06, 0.05, 0.02, 0.008), 0, 0.1, -0.212); b.add("flat", DARK, rbox(0.022, 0.03, 0.024, 0.004), 0, 0.1, -0.214);
    if (cape === "none") { b.add("cloth", new T.Color(plate).multiplyScalar(1.2), rbox(0.28, 0.32, 0.13, 0.05), 0, 0.31, 0.25); b.add("cloth", new T.Color(plate).multiplyScalar(1.7), tube(0.06, 0.06, 0.32, 14).rotateZ(H), 0, 0.51, 0.24); for (const s of [-1, 1]) { b.add("cloth", DARK, rbox(0.024, 0.34, 0.14, 0.008), s * 0.08, 0.31, 0.253); b.add("glow", glow, rbox(0.012, 0.09, 0.006, 0.002), s * 0.12, 0.3, 0.317); } }
    torso.add(furry(b, this.furs));
    this.cape = cape === "none" ? null : makeCape(cape); if (this.cape) torso.add(this.cape);
    const upper = (this.upper = new T.Group()); upper.position.y = 0.44; torso.add(upper);
    b = new Builder(); const o = { long: f ? 0.032 : 0.047, comb: [0, -0.9, 0.2] }, wide = 0.275 * w;
    limb(b, c, [wide, 0, 0], [wide + 0.05, -0.23, -0.06], f ? 0.066 : 0.086, f ? 0.055 : 0.07, o); limb(b, c, [wide + 0.05, -0.23, -0.06], [0.16, -0.19, -0.27], f ? 0.055 : 0.07, f ? 0.046 : 0.056, o); limb(b, c, [-wide, 0, 0], [-wide + 0.005, -0.21, -0.18], f ? 0.066 : 0.086, f ? 0.055 : 0.07, o); limb(b, c, [-wide + 0.005, -0.21, -0.18], [-0.01, -0.165, -0.42], f ? 0.055 : 0.07, f ? 0.046 : 0.054, o);
    paint(b, (x, y, z) => [[c.paw, Math.max(0, -z - 0.14) * 4]]);
    paw(b, c, 0.13, -0.18, -0.315, false, 0.5); paw(b, c, 0.045, -0.16, -0.49, true, -0.7);
    b.add("flat", plate, tube(0.082, 0.074, 0.12, 14), 0.22, -0.2, -0.18, 1.2, 0.6, 0.1); b.add("flat", plate, tube(0.082, 0.072, 0.13, 14), -0.13, -0.187, -0.31, 1.25, -0.85, 0); b.add("glow", band, ring(0.1, 0.008, 22).rotateX(H), wide + 0.02, -0.09, -0.02, -0.2, 0, 0.2); b.add("glow", band, ring(0.1, 0.008, 22).rotateX(H), -wide, -0.085, -0.07, -0.75);
    upper.add(furry(b, this.furs));
    const head = (this.head = new T.Group()); head.position.set(0, 0.265, -0.02); head.add(furry(headOf(kind, sex, hat, mask), this.furs)); upper.add(head);
    this.gun = null; this.gunId = null; this.setGun(gun, PAINTS[look.paint]?.color); this.detail(1);
    this.bubble = new T.Mesh(ball(1.12, 28, 20), new T.MeshBasicMaterial({ color: (SHIELDS[shield] || SHIELDS.light).color, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false })); this.bubble.position.y = 0.92; this.bubble.visible = false; root.add(this.bubble); cut.k = 1;
    this.shade = new T.Mesh(new T.CircleGeometry(0.62, 20).rotateX(-H), (soft ||= new T.MeshBasicMaterial({ map: shadeMap(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); this.shade.position.y = 0.025; root.add(this.shade);
  }
  /** How many fur layers to draw, from 0 (far away) to 1 (close up). */
  detail(k) { const n = Math.round(k * LAYERS); if (n === this.layers) return; this.layers = n; for (const m of this.furs) { m.geometry.instanceCount = n; m.visible = n > 0; } }
  setGun(id, color) {
    if (this.gunId === id && this.gunColor === color) return; this.gunColor = color;
    if (this.gun) { this.gun.traverse((o) => o.geometry?.dispose()); this.upper.remove(this.gun); }
    this.gunId = id; this.gun = makeGun(id, color); this.gun.scale.setScalar(1.12); this.gun.position.set(0.1, -0.095, -0.33); this.upper.add(this.gun);
  }
  /** World position of the end of the barrel. */
  muzzle(out) { this.gun.updateWorldMatrix(true, false); return out.copy(this.gun.userData.muzzle).applyMatrix4(this.gun.matrixWorld); }
  /** s: { x, y, z, yaw, pitch, speed, side, back, air, down, shield, load, hidden }. side is -1..1 when stepping sideways.
      From outside, a moment's push: kick (shot), flinch (was hit), toss (threw something). */
  update(dt, s) {
    const r = this.root, ease = (a, b, k) => a + (b - a) * Math.min(1, dt * k), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), fade = (v, k) => Math.max(0, v - dt * k); this.time += dt; wind.value = this.time; r.position.set(s.x, s.y, s.z);
    const turning = Math.max(-1, Math.min(1, wrap(s.yaw - r.rotation.y) / Math.max(dt, 0.001) / 5)), gait = s.air ? 0.2 : Math.min(1, s.speed / 5); r.rotation.y = s.yaw;
    if (s.down) { if (!this.fall) this.tip = Math.random() < 0.5 ? -1 : 1; this.fallV += dt * 11; this.fall += this.fallV * dt; if (this.fall > 1) { this.fall = 1; this.fallV *= -0.25; } } else { this.fallV = 0; this.fall = ease(this.fall, 0, 30); if (this.fall < 0.01) this.fall = 0; }
    this.lean = ease(this.lean, (gait - this.run) * (s.back ? -1 : 1), 7); this.turn = ease(this.turn, turning, 7); this.run = ease(this.run, gait, 9); this.sway = ease(this.sway, s.side || 0, 8); this.kick = ease(this.kick, 0, 13); this.flinch = fade(this.flinch, 4.5); this.toss = fade(this.toss, 2.6); this.load = ease(this.load, s.load ? 1 : 0, 9);
    if (this.wasAir && !s.air) this.land = Math.min(1, 0.35 + (this.airFor || 0) * 0.8); this.airFor = s.air ? (this.airFor || 0) + dt : 0; this.wasAir = s.air; this.land = fade(this.land, 4.2);
    const old = Math.floor(this.step / Math.PI); this.step += dt * (s.speed > 0.2 ? 4 + s.speed * 1.75 : 0) * (s.back ? -1 : 1); this.stepped = !s.air && !s.down && Math.floor(this.step / Math.PI) !== old;
    const p = this.step, k = this.run, still = 1 - k, dip = Math.sin(this.land * Math.PI) * 0.16, sink = dip + k * 0.045, rest = Math.sin(this.time * 0.55) * still, flop = this.fall;
    this.legs.forEach((hip, i) => {
      const a = p + i * Math.PI, side = i ? 1 : -1, out = side * 0.07 * still, bend = Math.acos(Math.max(0.6, 1 - sink / 0.72)); // knees give way as much as the hips sink
      const thigh = s.air ? (i ? 0.95 : 0.1) : Math.sin(a) * 0.92 * k + 0.05 + bend, knee = s.air ? (i ? -1.35 : -0.7) : -1.45 * (0.5 - 0.5 * Math.cos(a - 0.35)) ** 1.6 * k - 0.07 - bend * 1.7;
      hip.rotation.set(thigh * (1 - flop) + flop * (i ? 0.55 : 0.1), -this.sway * 0.35 - out * 1.5, out + Math.sin(a) * this.sway * 0.22 * k + flop * side * 0.25); hip.userData.knee.rotation.x = knee * (1 - flop) - flop * (i ? 0.9 : 0.25); if (s.ride) { hip.rotation.set(1.22 - i * 0.05, 0, side * 0.3); hip.userData.knee.rotation.x = -1.42; } hip.position.y = 0.758 - sink + side * Math.cos(p) * 0.018 * k;
    });
    const bob = (0.5 - 0.5 * Math.cos(p * 2 + 0.5)) * 0.062 * k, breath = Math.sin(this.time * 1.8), hurt = this.flinch * this.flinch, load = this.load;
    this.torso.position.set(rest * 0.02, 0.78 - sink + bob + breath * 0.006, 0); this.torso.rotation.set(-0.13 * k * (s.back ? -0.6 : 1) - this.lean * 0.3 - dip * 1.3 + hurt * 0.22, Math.sin(p) * 0.15 * k + this.turn * 0.1, -this.sway * 0.12 - this.turn * 0.09 * k + Math.cos(p) * 0.045 * k + rest * 0.025);
    if (this.tail) this.tail.rotation.set(k * 0.5 + (s.air ? 0.6 : 0) + Math.sin(p * 2) * 0.12 * k, Math.sin(this.time * (1.6 + k * 5)) * 0.35 - this.turn * 0.6, 0);
    const swing = Math.sin(Math.min(1, this.toss) * Math.PI) * (this.toss > 0 ? 1 : 0); // the upper body holds the gun steady while the hips turn
    this.upper.rotation.set(s.pitch * 0.85 + 0.13 * k * (s.back ? -0.6 : 1) + this.lean * 0.25 + this.kick * 0.12 - hurt * 0.12 - load * 0.34 + swing * 0.3 + breath * 0.008 * still, -Math.sin(p) * 0.12 * k - swing * 0.75 + hurt * this.tip * 0.2, load * 0.3 + Math.sin(this.time * 17) * load * 0.03);
    this.upper.position.set(0, 0.44 + breath * 0.004 - load * 0.02, this.kick * 0.055 - swing * 0.06); this.head.rotation.set(s.pitch * 0.1 + load * 0.25 - bob * 0.6, Math.sin(this.time * 0.7) * 0.12 * still * (1 - load) + this.turn * 0.22 + swing * 0.6, Math.sin(this.time * 0.9) * 0.025 - this.turn * 0.06);
    if (this.cape) {
      const pos = this.cape.geometry.attributes.position, blow = 0.14 + k * 0.6 + (s.air ? 0.5 : 0);
      for (let i = 0; i < pos.count; i++) { const v = Math.floor(i / 7) / 10, u = (i % 7) / 6 - 0.5, w = Math.sin(this.time * (3 + k * 7) - v * 5 + u * 2) * (0.02 + k * 0.05) * v, an = blow * (0.35 + v * 0.65), l = v * 0.98; pos.setXYZ(i, u * (0.46 + v * 0.3), -l * Math.cos(an), l * Math.sin(an) + w + Math.cos(u * 3) * 0.05); }
      pos.needsUpdate = true; if ((this.tick = (this.tick || 0) + 1) % 3 === 0) this.cape.geometry.computeVertexNormals();
    }
    if (s.ride) { // seated: the hips follow the bike, the chest follows the eyes
      const q = s.ride, tw = Math.max(-1.45, Math.min(1.45, wrap(s.yaw - q.yaw))); r.rotation.y = q.yaw; r.position.x += Math.sin(q.yaw) * 0.2; r.position.z += Math.cos(q.yaw) * 0.2; r.position.y += 0.13; this.torso.position.set(0, 0.78, 0); this.torso.rotation.set(-0.3, tw * 0.4, 0); this.upper.rotation.x += 0.24; this.upper.rotation.y += tw * 0.6; r.rotation.x = q.tilt; r.rotation.z = q.lean; r.visible = !s.hidden; this.shade.visible = false; this.stepped = false;
    } else {
    r.rotation.x = this.fall * 1.45; r.rotation.z = this.fall * this.tip * 0.22; r.position.y += this.fall * 0.15; r.visible = !s.hidden; this.shade.visible = !s.air && !s.down; }
    this.bubble.visible = !!s.shield; if (s.shield) this.bubble.material.opacity = 0.16 + Math.sin(this.time * 9) * 0.05;
  }
  clear() { this.root.traverse((o) => o.geometry?.dispose()); this.root.clear(); }
  dispose() { this.clear(); this.root.removeFromParent(); }
}
