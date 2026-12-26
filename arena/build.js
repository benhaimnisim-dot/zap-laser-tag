// Collects many small shapes into a few big ones, which phones draw much faster.
import * as T from "./lib/three.js?v=15";

/** The time, for everything that moves in the wind. */
export const air = { value: 0 };
/** Leaves and grass bend, more at their ends. */
function breeze(m, k) {
  m.onBeforeCompile = (s) => { s.uniforms.air = air; s.vertexShader = "uniform float air;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    {vec3 pl=position;\n#ifdef USE_INSTANCING\npl+=instanceMatrix[3].xyz;\n#endif
    float gust=.6+.4*sin(air*.53+pl.x*.09+pl.z*.07),w=${k.toFixed(3)}*BEND*gust;transformed.x+=sin(air*1.7+pl.x*.6+pl.z*.4)*w;transformed.z+=cos(air*1.3+pl.z*.7+pl.x*.3)*w*.7;transformed.y+=sin(air*2.6+pl.x*1.3+pl.z)*w*.35;}`).replace("BEND", "uv.y");
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vec3(.34,.36,.2);"); }; // light comes through leaves
  m.customProgramCacheKey = () => "breeze" + k; return m;
}
const tint = new T.Color();
export class Builder {
  constructor() { this.parts = new Map(); }
  part(name) {
    let p = this.parts.get(name);
    if (!p) this.parts.set(name, (p = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    return p;
  }
  /** An upright box standing at y. Texture is laid in metres; the foot of walls is darker, like real shade. */
  box(mat, color, x, y, z, w, h, d, { scale = 0.25, shade = 0.62, fit = false } = {}) {
    const p = this.part(mat), x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    tint.set(color);
    const face = (a, b, c, e, n, u, v, side) => {
      const s = p.pos.length / 3;
      p.pos.push(...a, ...b, ...c, ...e);
      for (let i = 0; i < 4; i++) p.nor.push(...n);
      const U = fit ? 1 : u * scale, V = fit ? 1 : v * scale, o = fit ? 0 : ((x + z) * scale) % 1;
      p.uv.push(o, 0, o + U, 0, o + U, V, o, V);
      const low = side ? shade : n[1] > 0 ? 1.08 : 0.5, high = side ? 1 : low;
      for (const k of [low, low, high, high]) p.col.push(tint.r * k, tint.g * k, tint.b * k);
      p.idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
    };
    face([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w, h, 1);
    face([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w, h, 1);
    face([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d, h, 1);
    face([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d, h, 1);
    face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], w, d, 0);
    if (y > 0.05) face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], w, d, 0);
  }
  /** Any other shape, placed with a matrix or a position. */
  add(mat, color, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const p = this.part(mat), m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
    const g = geo.clone().applyMatrix4(m), start = p.pos.length / 3, n = g.attributes.position.count;
    tint.set(color);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array, uv = g.attributes.uv?.array;
    for (let i = 0; i < n; i++) {
      p.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); p.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      p.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); p.col.push(tint.r, tint.g, tint.b);
    }
    if (g.index) for (const i of g.index.array) p.idx.push(start + i); else for (let i = 0; i < n; i++) p.idx.push(start + i);
    g.dispose();
  }
  geometry(name) {
    const p = this.parts.get(name), g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(p.nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(p.uv, 2)); g.setAttribute("color", new T.Float32BufferAttribute(p.col, 3));
    g.setIndex(p.idx);
    return g;
  }
  /** One mesh for each material used. */
  meshes(materials, shadows = true) {
    return [...this.parts.keys()].map((name) => {
      const m = new T.Mesh(this.geometry(name), materials[name]);
      m.castShadow = shadows && !materials[name].isMeshBasicMaterial; m.receiveShadow = shadows;
      return m;
    });
  }
}

export const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function picture(w, h, draw, repeat = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** Cloudy noise that repeats without a seam, as numbers from 0 to 1. */
function clouds(size, cells, octaves, seed) {
  const out = new Float32Array(size * size); let amp = 0.5, all = 0;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, amp /= 2) {
    const r = seeded(seed + o * 31), grid = Float32Array.from({ length: n * n }, () => r()), k = n / size; all += amp;
    for (let y = 0; y < size; y++) { const gy = y * k, y0 = gy | 0, fy = gy - y0, sy = fy * fy * (3 - 2 * fy), a = y0 * n, b = ((y0 + 1) % n) * n; for (let x = 0; x < size; x++) { const gx = x * k, x0 = gx | 0, fx = gx - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % n, p = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * sx, q = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * sx; out[y * size + x] += (p + (q - p) * sy) * amp; } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= all;
  return out;
}
/** Soft clouds for the skies, one picture for all maps. */
let puffs; export const cloudMap = () => (puffs ||= (() => { const a = clouds(512, 4, 7, 23), t = picture(512, 512, (g) => { const d = g.createImageData(512, 512); for (let i = 0; i < a.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = Math.max(0, Math.min(255, (a[i] - 0.2) * 425)); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }); t.colorSpace = T.NoColorSpace; return t; })());
const S = 512, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Paints a colour picture and a matching bump picture from one function: at(x, y) gives [r, g, b, height]. */
function surface(at) {
  const both = [new Uint8ClampedArray(S * S * 4), new Uint8ClampedArray(S * S * 4)];
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const [r, g, b, h] = at(x, y, i), j = i * 4; both[0][j] = r * 255; both[0][j + 1] = g * 255; both[0][j + 2] = b * 255; both[1][j] = both[1][j + 1] = both[1][j + 2] = h * 255; both[0][j + 3] = both[1][j + 3] = 255; }
  const [map, bumpMap] = both.map((d) => picture(S, S, (g) => g.putImageData(new ImageData(d, S, S), 0, 0))); bumpMap.colorSpace = T.NoColorSpace; return { map, bumpMap };
}
/** Large soft stains and dirt near the ground, by place in the world, so that no two walls look alike. */
function weather(m, dirt = 1) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vPlace;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvec4 pl=vec4(transformed,1.);\n#ifdef USE_INSTANCING\npl=instanceMatrix*pl;\n#endif\nvPlace=(modelMatrix*pl).xyz;");
    s.fragmentShader = `varying vec3 vPlace;float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        {float big=nn(vPlace*vec3(.45,.3,.45)),mid=nn(vPlace*vec3(2.1,.7,2.1)+9.);diffuseColor.rgb*=.74+.36*big+.2*mid;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.54,.45),clamp((mid*1.5-.55)*smoothstep(1.1,0.,vPlace.y)*${dirt.toFixed(2)},0.,.8));}`);
  };
  m.customProgramCacheKey = () => "weather" + dirt; return m;
}
export function materials(env) {
  const A = clouds(S, 4, 6, 11), B = clouds(S, 16, 5, 77), C = clouds(S, 64, 3, 5), lit = (at, { bump = 2, dirt = 1, ...o } = {}) => weather(new T.MeshStandardMaterial({ ...surface(at), bumpScale: bump, vertexColors: true, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.25, ...o }), dirt);
  const crack = (v, w) => 1 - smooth(0, w, Math.abs(v - 0.5));
  const sheet = (draw, w = 256, h = 256) => { const t = picture(w, h, draw, false); t.generateMipmaps = true; return t; };
  return {
    // sand, plaster-smooth things and soil
    plain: lit((x, y, i) => { const v = 0.66 + A[i] * 0.2 + (C[i] - 0.5) * 0.26 + (B[i] - 0.5) * 0.16; return [v, v * 0.99, v * 0.97, clamp(0.5 + (C[i] - 0.5) * 0.7 + (B[i] - 0.5) * 0.7)]; }),
    // old plaster: patches fallen off, showing rough brown underneath, and thin cracks
    wall: lit((x, y, i) => { const off = smooth(0.585, 0.6, A[i] * 0.72 + B[i] * 0.28), line = crack(A[(i + 9000) % A.length] * 0.7 + B[i] * 0.3, 0.006) * 0.55, v = 0.78 + (B[i] - 0.5) * 0.24 + (C[i] - 0.5) * 0.13, b = (((y >> 5) & 1) * 32 + x) % 64 < 3 || y % 32 < 3 ? 0.42 : 0.6 + (C[i] - 0.5) * 0.4; return [v * (1 - off) + b * off - line * 0.4, v * 0.98 * (1 - off) + b * 0.82 * off - line * 0.4, v * 0.95 * (1 - off) + b * 0.64 * off - line * 0.38, clamp(0.75 - off * 0.4 - line * 0.5 + (C[i] - 0.5) * 0.25)]; }, { bump: 3 }),
    // concrete slabs with joints, stains and small holes
    slab: lit((x, y, i) => { const joint = Math.min(x, y, S - x, S - y) < 3 ? 1 : 0, hole = smooth(0.74, 0.78, C[i]) * 0.5, line = crack(A[i] * 0.75 + B[i] * 0.25, 0.005) * 0.6, stain = smooth(0.5, 0.72, A[(i + 70000) % A.length]) * 0.2, v = 0.74 + (B[i] - 0.5) * 0.22 + (C[i] - 0.5) * 0.16 - stain - hole * 0.4 - joint * 0.42 - line * 0.35; return [v, v * 0.99, v * 0.96, clamp(0.7 - joint * 0.6 - hole * 0.6 - line * 0.5 + (C[i] - 0.5) * 0.2)]; }, { bump: 2.4, roughness: 0.78, envMapIntensity: 0.45 }),
    // ribbed steel with chipped paint and rust running down
    ridge: lit((x, y, i) => { const w = Math.sin((x / S) * Math.PI * 16) * 2.2, rib = clamp(0.5 + w * 0.5), rust = smooth(0.57, 0.63, A[i] * 0.55 + B[(((y >> 2) * S + x) % B.length)] * 0.45), v = 0.7 + (B[i] - 0.5) * 0.16 + (C[i] - 0.5) * 0.08 + (rib - 0.5) * 0.12, k = 0.42 + C[i] * 0.3; return [v + (k - v) * rust * 0.85, v + (k * 0.58 - v) * rust * 0.9, v + (k * 0.38 - v) * rust * 0.92, clamp(rib * 0.8 + 0.1 - rust * 0.06 + (C[i] - 0.5) * 0.05)]; }, { bump: 7, roughness: 0.62, metalness: 0.3, envMapIntensity: 0.55 }),
    // planks with grain, nails and a frame
    crate: lit((x, y, i) => { const edge = x < 52 || x > S - 52 || y < 52 || y > S - 52, up = x < 52 || x > S - 52, u = up ? y : x, w = up ? x : y, n = Math.floor(w / 82), gap = !edge && w % 82 < 5 ? 1 : 0, seam = edge && ((x > 48 && x < 54) || (x < S - 48 && x > S - 54) || ((y > 48 && y < 54) || (y < S - 48 && y > S - 54))) ? 1 : 0, g = B[(((w * 3) % S) * S + ((u >> 3) + n * 90) % S) | 0], f = C[((w % S) * S + ((u >> 2) % S)) | 0], nail = (edge ? Math.hypot((u % 120) - 60, (up ? Math.min(x, S - x) : Math.min(y, S - y)) - 26) : 99) < 5 ? 1 : 0, v = (edge ? 0.86 : 0.7 + (n % 2) * 0.07) + (g - 0.5) * 0.34 + (f - 0.5) * 0.26 - gap * 0.5 - seam * 0.3 - nail * 0.45; return [v, v * 0.95, v * 0.88, clamp((edge ? 0.85 : 0.5) + (g - 0.5) * 0.3 - gap * 0.4 - nail * 0.3)]; }, { bump: 3, dirt: 0.7 }),
    // dry sand with small wind ripples
    sand: lit((x, y, i) => { const w = Math.sin((y / S) * Math.PI * 2 * 9 + A[i] * 16 + Math.sin((x / S) * Math.PI * 4) * 1.2), v = 0.83 + w * 0.022 + (C[i] - 0.5) * 0.17 + (A[i] - 0.5) * 0.08, grain = C[(i * 7 + 311) % C.length] > 0.72 ? 0.09 : 0; return [v + grain, v * 0.985 + grain, v * 0.96 + grain, clamp(0.5 + w * 0.2 + (C[i] - 0.5) * 0.5)]; }, { bump: 1.6, dirt: 0, envMapIntensity: 0.35 }),
    // boards side by side, bleached by the sun
    planks: lit((x, y, i) => { const n = Math.floor(y / 64), gap = y % 64 < 4 ? 1 : 0, end = (x + n * 190) % S < 3 ? 1 : 0, g = B[((y * 3) % S) * S + (((x >> 4) + n * 77) % S)], f = C[(y % S) * S + ((x >> 2) % S)], nail = Math.hypot(((x + n * 190) % S) - 14, (y % 64) - 32) < 4 ? 1 : 0, v = 0.78 + ((n * 37) % 5) * 0.035 + (g - 0.5) * 0.3 + (f - 0.5) * 0.24 - gap * 0.55 - end * 0.4 - nail * 0.4; return [v, v * 0.97, v * 0.92, clamp(0.72 + (g - 0.5) * 0.35 - gap * 0.7 - end * 0.6)]; }, { bump: 3, dirt: 0.3 }),
    // straw and sacking
    straw: lit((x, y, i) => { const v = 0.66 + (B[((y >> 4) * S + ((x * 5) % S)) % B.length] - 0.5) * 0.7 + (C[((y >> 3) * S + ((x * 3) % S)) % C.length] - 0.5) * 0.5; return [v, v * 0.95, v * 0.82, clamp(v)]; }, { bump: 5, dirt: 0.15, side: T.DoubleSide }),
    rock: lit((x, y, i) => { const v = 0.66 + (A[i] - 0.5) * 0.4 + (B[i] - 0.5) * 0.4 + (C[i] - 0.5) * 0.22 - crack(A[i] * 0.6 + B[i] * 0.4, 0.012) * 0.3; return [v, v * 0.98, v * 0.94, clamp(0.3 + B[i] * 0.5 + (C[i] - 0.5) * 0.4)]; }, { bump: 6, dirt: 0.5 }),
    cloth: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    gloss: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, envMap: env, envMapIntensity: 0.9 }),
    fade: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    windows: new T.MeshBasicMaterial({ vertexColors: true, map: picture(256, 512, (g, w, h) => { g.fillStyle = "#14161f"; g.fillRect(0, 0, w, h); const r = seeded(12); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const k = r(), x = i * 64 + 13, y = j * 64 + 14, on = k > 0.66, f = g.createLinearGradient(0, y, 0, y + 36), warm = r() > 0.35; f.addColorStop(0, on ? (warm ? "#ffdf9c" : "#b9dcff") : "#1d2333"); f.addColorStop(1, on ? (warm ? "#c98e44" : "#5d86b4") : "#2b3346"); g.fillStyle = f; g.fillRect(x, y, 38, 36); g.fillStyle = "#0b0c12"; g.fillRect(x + 18, y, 2, 36); if (on && r() > 0.5) { g.fillStyle = "rgba(20,12,8,.55)"; g.fillRect(x + (r() > 0.5 ? 0 : 20), y, 18, 36); } } }) }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ao: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, alphaMap: null, vertexColors: false, map: sheet((g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(0.5, "rgba(0,0,0,.14)"); f.addColorStop(1, "rgba(0,0,0,.6)"); g.fillStyle = f; g.fillRect(0, 0, w, h); }, 4, 64) }),
    trunk: lit((x, y, i) => { const v = 0.62 + (B[(((y >> 3) * S + x) % B.length)] - 0.5) * 0.8 + (C[i] - 0.5) * 0.2; return [v, v * 0.94, v * 0.86, clamp(v)]; }, { bump: 4 }),
    fir: breeze(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, alphaTest: 0.35, map: sheet((g, w, h) => { const r = seeded(8); g.lineCap = "round"; const twig = (x, y, a, l, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = "#5b4630"; g.lineWidth = d * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); for (let i = 0; i < l * 1.1; i++) { const t = i / (l * 1.1), s = i % 2 ? 1 : -1, b = a + s * (0.75 + r() * 0.4), n = 9 + r() * 7; g.strokeStyle = `hsl(${88 + r() * 26},${24 + r() * 16}%,${36 + r() * 34}%)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x + (x1 - x) * t, y + (y1 - y) * t); g.lineTo(x + (x1 - x) * t + Math.cos(b) * n, y + (y1 - y) * t + Math.sin(b) * n); g.stroke(); } }; for (let i = 0; i < 11; i++) for (const s of [-1, 1]) twig(w / 2, h - 8 - i * 20, -Math.PI / 2 + s * (0.85 - i * 0.02), (112 - i * 8.5) * (0.85 + r() * 0.25), 2); twig(w / 2, h - 2, -Math.PI / 2, h * 0.92, 3); }) }), 0.1),
    frond: breeze(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, alphaTest: 0.35, map: sheet((g, w, h) => { const r = seeded(3); g.lineCap = "round"; for (let i = 0; i < 74; i++) for (const s of [-1, 1]) { const y = h - 6 - i * (h / 78), l = w * 0.47 * Math.sin(Math.min(1, (i + 7) / 34) * 1.57) * (1 - Math.max(0, i - 48) / 34); g.strokeStyle = `hsl(${74 + r() * 24},${30 + r() * 18}%,${42 + r() * 30}%)`; g.lineWidth = 1.9; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * l * 0.6, y - 8, w / 2 + s * l, y + 4 - r() * 14); g.stroke(); } g.strokeStyle = "#a99455"; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke(); }) }), 0.16),
    grass: breeze(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, alphaTest: 0.4, map: sheet((g, w, h) => { const r = seeded(21); g.lineCap = "round"; for (let i = 0; i < 64; i++) { const x = w * (0.12 + r() * 0.76), l = h * (0.35 + r() * 0.6), f = g.createLinearGradient(0, h, 0, h - l), u = 58 + r() * 40; f.addColorStop(0, `hsl(${u},28%,46%)`); f.addColorStop(1, `hsl(${u - 8},36%,${62 + r() * 18}%)`); g.strokeStyle = f; g.lineWidth = 2 + r() * 2.4; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 20, h - l * 0.6, x + (r() - 0.5) * 80, h - l); g.stroke(); } }, 256, 128) }), 0.13),
  };
}
