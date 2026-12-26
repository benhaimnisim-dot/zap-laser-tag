// The beach: a sandy island with a lagoon around it. The same half is built twice, turned half around.
import * as T from "./lib/three.js?v=15";
import { Builder, seeded } from "./build.js?v=15";
import { inland, beachHeight, smooth, SHORE } from "./shore.js?v=15";
import { sea } from "./water.js?v=15";
import { sweep } from "./gear.js?v=15";
import { Life } from "./life.js?v=15";

const HALF = 31;

/** A coconut palm with a leaning, ringed trunk. Returns the place of its crown. */
export function palmTree(b, x, y, z, h, lean, r) {
  const dir = r() * 6.28, dx = Math.cos(dir) * lean, dz = Math.sin(dir) * lean, at = (t) => [x + dx * t * t, y + h * t, z + dz * t * t], top = at(1);
  b.add("trunk", 0xe2cba6, sweep(at, (t) => (0.24 - t * 0.1 + Math.max(0, 0.1 - t) * 1.6) * (1 + 0.05 * Math.sin(t * h * 9)), Math.round(h * 5), 8));
  for (let k = 0; k < 19; k++) {
    const a = k * 2.399 + r(), low = k / 19, l = 2.7 + r() * 0.7, leaf = new T.PlaneGeometry(1.25, 1, 2, 7), p = leaf.attributes.position, lift = 1.25 - low * 1.15, drop = 1.5 + low * 1.1;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, side = p.getX(i); p.setXYZ(i, side, lift * t - drop * t * t - Math.abs(side) * (0.32 + t * 0.45), l * t * (1 - low * 0.12)); }
    leaf.computeVertexNormals(); { const n = leaf.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    b.add("frond", low > 0.86 ? 0xb8995c : [0x86b04c, 0x9cc25a, 0x74a044][k % 3], leaf, ...top, 0, a, 0);
  }
  for (let k = 0; k < 5; k++) b.add("plain", k % 2 ? 0x6f7f35 : 0x7a5a33, new T.SphereGeometry(0.15, 7, 5), top[0] + Math.cos(k * 1.3) * 0.2, top[1] - 0.16, top[2] + Math.sin(k * 1.3) * 0.2);
  return top;
}
const palm = (s, x, z, h, lean, r) => { const y = beachHeight(x, z) - 0.15; s.block(x, y, z, 0.42, h * 0.6, 0.42); return palmTree(s.b, x, y, z, h, lean, r); };
function rockShape() {
  const g = new T.IcosahedronGeometry(1, 3), v = g.attributes.position;
  for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), z = v.getZ(i), k = 1 + 0.16 * Math.sin(x * 4 + 1) * Math.cos(z * 3.2 + y) + 0.1 * Math.sin(y * 8 + x * 5) + 0.05 * Math.sin(z * 15 + y * 11) + 0.03 * Math.sin(x * 27); v.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}

export function makeBeach(Site) {
  const s = new Site(HALF, beachHeight), b = s.b, r = seeded(63), H = beachHeight, at = (x, z) => H(x, z), rock = rockShape(), life = { perches: [], logs: [] };
  const cyl = (a, c, h, n = 12) => new T.CylinderGeometry(a, c, h, n), wood = 0xb08a5c, dark = 0x7d5c3a, straw = 0xc9a968;
  /** Something solid that stands in the sand. */
  const put = (mat, color, x, z, w, h, d, o) => { const y = at(x, z); s.solid(mat, color, x, y - 0.3, z, w, h + 0.3, d, o); return y; };
  const post = (x, z, y0, y1, q = 0.09, color = dark) => b.add("trunk", color, cyl(q, q * 1.1, y1 - y0, 8), x, (y0 + y1) / 2, z);
  /** Layers of straw. */
  const thatch = (x, y, z, R, h, n = 4) => { for (let i = 0; i < n; i++) { const t = i / n; b.add("straw", new T.Color(straw).multiplyScalar(0.82 + t * 0.25), new T.ConeGeometry(R * (1 - t * 0.78), h * (1 - t) * 0.72 + 0.22, 26, 2, true), x, y + h * t * 0.86 + h * 0.2, z, 0, i * 0.4, 0); } b.add("trunk", dark, cyl(0.05, 0.12, 0.5, 7), x, y + h * 1.06, z); };
  // the middle: a wooden stage under a big straw roof
  const y0 = H(0, 0), Y = y0 + 1.05;
  s.solid("planks", wood, 0, y0 - 0.3, 0, 9, 1.35, 9, { shade: 0.6, scale: 0.3 });
  for (const [x, z, d] of [[0, 4.5 + 1.38, "-z"], [0, -4.5 - 1.38, "+z"], [4.5 + 1.38, 0, "-x"], [-4.5 - 1.38, 0, "+x"]]) s.stairs("planks", 0xa27d50, x, y0, z, 3, 1.05, d);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { b.add("trunk", 0x8b6b47, cyl(0.2, 0.24, 3.6, 10), i * 3.7, Y + 1.8, j * 3.7); s.block(i * 3.7, Y, j * 3.7, 0.42, 3.6, 0.42); b.add("glow", 0xffb347, new T.SphereGeometry(0.13, 10, 8), i * 3.7, Y + 2.5, j * 3.35); s.solid("planks", 0x8f6d45, i * 3.7, Y, j * 1.95, 0.3, 0.95, 1.3, { scale: 0.6 }); }
  thatch(0, Y + 3.1, 0, 6.5, 3.2, 5); s.solid("planks", 0x6f5134, 0, Y, 0, 1.5, 1.05, 1.5, { scale: 0.6 }); // a drum table under the roof
  b.add("straw", 0xe2d2a4, cyl(0.85, 0.85, 0.06, 20), 0, Y + 1.08, 0); s.pads.push([0, Y, 2.6, "boom"], [0, Y, -2.6, "boom"]);
  const stones = [], bush = [], tufts = [];
  for (const k of [1, -1]) {
    const C = k > 0 ? [0xe8513a, 0xf6f1e4, 0xffb52e] : [0x1f8fb0, 0xf6f1e4, 0x33b89a];
    // a beach bar: posts, counters all around with openings, and a straw roof
    { const x = -13 * k, z = 12.5 * k, y = at(x, z), w = 6.4, d = 5.2; s.solid("planks", 0x9d7a4e, x, y - 0.5, z, w + 0.6, 0.62, d + 0.6, { scale: 0.3 }); const f = y + 0.12;
      for (const i of [-1, 0, 1]) for (const j of [-1, 1]) { post(x + (i * w) / 2, z + (j * d) / 2, f, f + 2.7, 0.1); s.block(x + (i * w) / 2, f, z + (j * d) / 2, 0.24, 2.7, 0.24); }
      s.solid("planks", 0xc19a66, x + 1.7 * k, f, z - (d / 2) * k, 2.9, 1.1, 0.45, { scale: 0.4 }); s.solid("planks", 0xc19a66, x - (w / 2) * k, f, z, 0.35, 2.3, d, { scale: 0.4 }); s.solid("planks", 0xc19a66, x - 1 * k, f, z + (d / 2) * k, 4.1, 1.1, 0.45, { scale: 0.4 });
      s.show("planks", 0xe5cfa0, x + 1.7 * k, f + 1.1, z - (d / 2) * k, 3.1, 0.07, 0.75, { scale: 0.4 }); s.show("planks", 0xe5cfa0, x - 1 * k, f + 1.1, z + (d / 2) * k, 4.3, 0.07, 0.75, { scale: 0.4 });
      for (let i = 0; i < 7; i++) b.add("plain", [0x2c8f6a, 0xd8742c, 0x8a2f3c, 0xe5c13a][i % 4], cyl(0.05, 0.07, 0.34, 8), x - (w / 2 - 0.42) * k, f + 1.45 + (i % 2) * 0.5, z - 1.6 + i * 0.5); s.show("planks", dark, x - (w / 2 - 0.35) * k, f + 1.24, z, 0.4, 0.05, 4.2); s.show("planks", dark, x - (w / 2 - 0.35) * k, f + 1.74, z, 0.4, 0.05, 4.2);
      const roof = new T.ConeGeometry(1, 1, 4, 5, true).rotateY(Math.PI / 4); for (let i = 0; i < 4; i++) b.add("straw", new T.Color(straw).multiplyScalar(0.84 + i * 0.07), roof, x, f + 3.05 + i * 0.42, z, 0, 0, 0, [(6.3 - i * 1.25) * 0.99, 1.15, (5.4 - i * 1.1) * 0.99]);
      for (let i = 0; i < 9; i++) b.add("glow", [0xffc457, 0xff7a4a, 0x55e0c4][i % 3], new T.SphereGeometry(0.075, 8, 6), x - w / 2 + (i * w) / 8, f + 2.42 - Math.sin((i / 8) * Math.PI) * 0.2, z - (d / 2 + 0.12) * k); s.pads.push([x, f, z, "health"]); life.perches.push([x, f + 5, z]); }
    // lifeguard tower
    { const x = 14 * k, z = 14 * k, y = at(x, z), top = y + 2.5; for (const i of [-1, 1]) for (const j of [-1, 1]) s.solid("planks", C[1], x + i * 1.35, y - 0.4, z + j * 1.35, 0.24, 2.9, 0.24, { shade: 0.8 }); s.solid("planks", 0xd9c39a, x, top, z, 3.6, 0.2, 3.6, { scale: 0.4 });
      s.solid("planks", C[0], x + 1.72 * k, top + 0.2, z, 0.14, 0.95, 3.6, { shade: 0.9 }); s.solid("planks", C[0], x, top + 0.2, z - 1.72 * k, 3.6, 0.95, 0.14, { shade: 0.9 }); s.solid("planks", C[0], x - 1.72 * k, top + 0.2, z, 0.14, 0.95, 3.6, { shade: 0.9 });
      for (const i of [-1, 1]) for (const j of [-1, 1]) s.show("planks", C[1], x + i * 1.66, top + 0.2, z + j * 1.66, 0.13, 2.4, 0.13); const roof = new T.ConeGeometry(2.95, 0.95, 4, 1, true).rotateY(Math.PI / 4); b.add("planks", C[0], roof, x, top + 3.05, z); b.add("planks", C[1], roof, x, top + 3.36, z, 0, 0, 0, [0.5, 0.6, 0.5]);
      s.stairs("planks", 0xc7a778, x, y, z + (1.8 + 8 * 0.46) * k, 1.5, 2.7, k > 0 ? "-z" : "+z"); s.pads.push([x, top + 0.2, z, "beam"]); b.add("plain", C[0], new T.TorusGeometry(0.36, 0.1, 9, 22), x - 1.82 * k, top + 0.72, z, 0, Math.PI / 2, 0); life.perches.push([x, top + 3.7, z]); }
    // a pier over the lagoon
    { const x = 26.4 * k, z = -3 * k; s.solid("planks", 0xa98356, x, 0.55, z, 9.2, 0.16, 2.6, { scale: 0.35 }); for (let i = 0; i < 4; i++) for (const j of [-1, 1]) { const u = x - 4.2 + i * 2.8; b.add("trunk", 0x6d5238, cyl(0.12, 0.14, 2.6, 9), u, 0.15, z + j * 1.3); s.block(u, -1, z + j * 1.3, 0.25, 2.45, 0.25); } for (const j of [-1, 1]) for (let i = 0; i < 3; i++) b.add("straw", 0xd8c48f, sweep((t) => [x - 4.2 + (i + t) * 2.8, 1.35 - Math.sin(t * 3.14) * 0.22, z + j * 1.3], () => 0.028, 10, 6)); s.pads.push([28.6 * k, 0.71, z, "health"]); s.crate(24.4 * k, z + 0.7 * k, 0.9, 0.71, 0xc09a66); }
    // boards, umbrellas, boats, nets
    for (const [x, z, a, c] of [[-4.2, 13.2, 0.12, 0], [-3.4, 13.35, -0.08, 2], [-2.6, 13.2, 0.05, 1], [9.4, 7.6, 1.4, 2], [9.5, 8.4, 1.6, 0], [-20.2, 3.2, 0.5, 0]]) { const X = x * k, Z = z * k, y = at(X, Z), g = new T.SphereGeometry(1, 14, 10); b.add("gloss", C[c], g, X, y + 0.95, Z, 0.1, a, 0, [0.36, 1.25, 0.05]); b.add("gloss", C[(c + 1) % 3], g, X, y + 0.95, Z, 0.1, a, 0, [0.08, 1.2, 0.058]); const wide = Math.abs(Math.cos(a)) > 0.7; s.block(X, y - 0.2, Z, wide ? 0.72 : 0.24, 2.3, wide ? 0.24 : 0.72); }
    for (const [x, z, c] of [[5.5, 20.4, 0], [-6.8, 21.6, 2], [18.6, 4.6, 0], [-19, 21, 2]]) { const X = x * k, Z = z * k, y = at(X, Z); post(X, Z, y - 0.3, y + 2.5, 0.045, 0xeee6d4); s.block(X, y, Z, 0.16, 2.4, 0.16); for (let i = 0; i < 12; i++) b.add("cloth", i % 2 ? C[1] : C[c], new T.ConeGeometry(1.75, 0.62, 2, 3, true, (i * Math.PI) / 6, Math.PI / 6), X, y + 2.4, Z, 0.1 * k, 0, 0.08);
      for (const i of [-1, 1]) { const u = X + i * 0.95; s.solid("planks", 0xe9dcc0, u, y + 0.02, Z + 0.2 * k, 0.72, 0.36, 1.85, { scale: 0.7, shade: 0.7 }); s.show("cloth", i > 0 ? C[c] : C[1], u, y + 0.38, Z + 0.2 * k, 0.62, 0.05, 1.7, { shade: 1 }); b.box("planks", 0xe9dcc0, u, y + 0.3, Z + 1.2 * k, 0.72, 0.62, 0.09, { scale: 0.7 }); } }
    { const x = -21 * k, z = -5.5 * k, y = at(x, z), hull = new T.SphereGeometry(1, 26, 14, 0, 6.2832, Math.PI / 2, Math.PI / 2); b.add("gloss", C[0], hull, x, y + 0.92, z, 0, 0.12, 0.07 * k, [0.95, 0.98, 2.5]); b.add("gloss", 0xf3ead6, new T.TorusGeometry(1, 0.05, 8, 40).rotateX(Math.PI / 2), x, y + 0.92, z, 0, 0.12, 0.07 * k, [0.96, 1.3, 2.52]); b.add("planks", 0x8f6d45, new T.CircleGeometry(1, 26).rotateX(-Math.PI / 2), x, y + 0.7, z, 0, 0.12, 0.07 * k, [0.86, 1, 2.3]); for (const i of [-1, 0.3, 1.3]) b.box("planks", 0xc8a26c, x, y + 0.78, z + i, 1.6, 0.08, 0.34); s.block(x, y - 0.2, z, 1.6, 1.2, 4.4); }
    // low walls of driftwood and sandbags for cover
    for (const [x, z, l, along] of [[-7.5, 5.6, 3.4, 1], [7.8, 15.6, 3.2, 1], [0.6, 18.6, 4, 1], [-14.8, 3.4, 3, 0], [17.4, 9.6, 2.8, 0]]) { const X = x * k, Z = z * k, y = at(X, Z); for (let j = 0; j < 3; j++) for (let i = 0; i < Math.round(l / 0.68) - (j % 2); i++) { const o = -l / 2 + 0.34 + (j % 2) * 0.34 + i * 0.68; b.add("sand", j % 2 ? 0xcdb68a : 0xbca273, new T.SphereGeometry(1, 9, 6), X + (along ? o : 0), y + 0.16 + j * 0.31, Z + (along ? 0 : o), 0, along ? 0 : Math.PI / 2, 0, [0.385, 0.19, 0.27]); } s.block(X, y - 0.2, Z, along ? l : 0.52, 1.2, along ? 0.52 : l); }
    for (const [x, z, l, a] of [[10.5, 24, 3, 0.2], [-23, 12.5, 2.6, 1.4]]) { const X = x * k, Z = z * k, y = at(X, Z); b.add("trunk", 0xcbb99c, sweep((t) => [X + Math.cos(a) * (t - 0.5) * l, y + 0.24 + Math.sin(t * 5) * 0.05, Z + Math.sin(a) * (t - 0.5) * l], (t) => 0.27 - t * 0.12, 16, 9)); s.block(X, y - 0.2, Z, Math.abs(Math.cos(a)) > 0.7 ? l * 0.95 : 0.5, 0.7, Math.abs(Math.cos(a)) > 0.7 ? 0.5 : l * 0.95); }
    for (const [x, z, q] of [[-9.6, 18.4, 1.15], [11, 19, 1.15], [11.95, 19.6, 0.85], [20.6, 17, 1.1], [-10.4, 9.2, 1.05], [3.6, 11.4, 1.1]]) s.crate(x * k, z * k, q, at(x * k, z * k) - 0.08, 0xc4a06c);
    // rocks
    for (const [x, z, q] of [[9.4, 1.7, 1.5], [10.9, 2.9, 1], [-17.5, 8.6, 1.35], [21.2, 11.4, 1.6], [22.6, 9.8, 1.05], [-3.4, 24.8, 0.7], [-25.4, -1, 1.9], [-26.4, 1.6, 1.3], [16.2, 24.2, 1.7], [-13, 25.6, 1.1]]) { const X = x * k, Z = z * k, y = at(X, Z); stones.push([X, y + q * 0.16, Z, q]); s.block(X, y - 0.5, Z, q * 1.42, q * 0.72 + 0.5, q * 1.42); }
    for (let i = 0; i < 12; i++) { const X = (r() - 0.5) * 44 * k, Z = (4 + r() * 23) * k; if (inland(X, Z) < 1.5) stones.push([X, at(X, Z), Z, 0.14 + r() * 0.3]); }
    for (const [x, z, h, l] of [[-6.6, 10, 6.6, 1.4], [-18.4, 15.6, 7.4, 2], [-19.6, 17, 6, 1.6], [6.6, 24.6, 7, 1.7], [20, 20.6, 6.6, 2], [12.4, 9.6, 5.8, 1.1], [-8.6, 25.6, 6.4, 1.5], [-22, 7, 6.8, 2.2], [17.8, 1.4, 6.2, 1.5], [1.8, 14.6, 7.2, 1.2]]) life.perches.push(palm(s, x * k, z * k, h, l, r));
    s.spawns[k > 0 ? 0 : 1].push([-1.5 * k, 26 * k], [3.4 * k, 26.2 * k], [-11 * k, 22.8 * k], [13.6 * k, 21.4 * k], [8 * k, 22 * k]); life.logs.push([21 * k, 0], [-23 * k, 9 * k], [4 * k, 28.4 * k]);
  }
  // sea grass and bushes on the high sand; shells on the wet sand
  for (let i = 0; i < 3000 && tufts.length < 620; i++) { const x = (r() - 0.5) * 46, z = (r() - 0.5) * 56, u = inland(x, z), y = at(x, z); if (u < 5 || Math.hypot(x, z) < 8.5 || Math.sin(x * 0.5 + 1) + Math.cos(z * 0.43) < 0.35 + r() * 0.8 || [...s.w.near(x, z, 0.5)].some((q) => x > q.x0 - 0.4 && x < q.x1 + 0.4 && z > q.z0 - 0.4 && z < q.z1 + 0.4)) continue; tufts.push([x, y + 0.06, z, 0.75 + r() * 0.8]); }
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, x = Math.cos(a) * 24, z = Math.sin(a) * 28.5, u = inland(x, z), q = 0.05 + r() * 0.06; if (u < 0.6 || u > 5) continue; b.add("gloss", [0xf4e3d0, 0xf0b9a0, 0xe9d3b0, 0xd98f77][i % 4], new T.SphereGeometry(1, 6, 3, 0, 6.28, 0, 1.57), x, at(x, z), z, 0.2, r() * 6, 0, [q, q * 0.55, q * 1.25]); }
  // land: dry sand, wet sand at the edge and the bottom of the lagoon
  const land = new T.PlaneGeometry(116, 116, 100, 100).rotateX(-Math.PI / 2), p = land.attributes.position, uv = land.attributes.uv, col = [], c = new T.Color(), dry = new T.Color(0xf0dcb2), warm = new T.Color(0xe3c48f), wet = new T.Color(0xa98a62), under = new T.Color(0xd9cda3), green = new T.Color(0xa9a468);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = inland(x, z); p.setY(i, u < -14 ? Math.max(-7, -0.62 + (u + 14) * 0.22) : H(x, z)); uv.setXY(i, x * 0.3, z * 0.3); }
  land.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = inland(x, z), m = 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2); c.copy(dry).lerp(warm, m * 0.55); if (u > 5) c.lerp(green, 0.3 * smooth(0.2, 1.2, Math.sin(x * 0.5 + 1) + Math.cos(z * 0.43))); c.lerp(wet, 1 - smooth(0.6, 2.7, u + m * 0.7)); if (u < 0) c.lerp(under, smooth(0, -2.5, u) || 1 - smooth(-2.5, 0, u)); const j = 0.96 + r() * 0.08; col.push(c.r * j, c.g * j, c.b * j); }
  land.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  // far away: green islands, sails
  const far = new Builder(), hill = (x, z, w, h, d, seed, color) => { const g = new T.SphereGeometry(1, 48, 20, 0, 6.2832, 0, Math.PI / 2), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const a = v.getX(i), y = v.getY(i), e = v.getZ(i), q = 1 + 0.17 * Math.sin(a * 5 + seed) * Math.cos(e * 4 - seed) + 0.09 * Math.sin(a * 13 + e * 9 + seed) + 0.05 * Math.sin(e * 23 + a * 17); v.setXYZ(i, a * q, Math.pow(y, 1.35) * q * (1 + 0.12 * Math.sin(a * 21 + e * 15)), e * q); } g.computeVertexNormals(); far.add("fade", color, g, x, -1.5, z, 0, seed, 0, [w, h, d]); };
  hill(-210, -260, 120, 62, 60, 1, 0x6f9a86); hill(-120, -300, 90, 40, 50, 2.6, 0x7fa69a); hill(250, 180, 110, 52, 70, 4.1, 0x7ba28f); hill(190, -330, 70, 24, 40, 5.5, 0x93b5b0); hill(-300, 160, 90, 34, 60, 3.3, 0x89aea6); hill(72, -96, 17, 8, 11, 6, 0x5f8a55); hill(-84, 88, 15, 7, 12, 1.9, 0x5f8a55);
  for (const [x, z, q, sail] of [[58, 40, 1.4, 0xffffff], [-70, -52, 1.6, 0xff9a52], [110, -60, 2, 0xffffff], [-46, 118, 1.8, 0xf4e6c8]]) { far.add("fade", 0xf4efe2, new T.SphereGeometry(1, 16, 8, 0, 6.28, Math.PI / 2, Math.PI / 2), x, 0.7, z, 0, x, 0, [0.9 * q, 0.8 * q, 2.6 * q]); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, -1.8, 0, 0, 1.6, 0, 6, 0, 0.1, 0, 1.6, 0.1, 0, -1.8, 0.1, 6, 0], 3)); g.setAttribute("normal", new T.Float32BufferAttribute([-1, 0.2, 0, -1, 0.2, 0, -1, 0.2, 0, 1, 0.2, 0, 1, 0.2, 0, 1, 0.2, 0], 3)); far.add("glow", sail, g, x, 1.2, z, 0, x, 0.07, q); }
  for (const [x, z, q] of [[72, -96, 1], [76, -93, 0.8], [66, -99, 0.9], [-84, 88, 1], [-80, 92, 0.8]]) for (let k = 0; k < 9; k++) { if (!k) far.add("fade", 0x8a7354, cyl(0.14, 0.22, 6 * q, 6), x, 8 * q, z); far.add("fade", 0x5f8f42, new T.ConeGeometry(0.4, 3.4, 4).rotateX(1.9).translate(0, -0.4, 1.4), x, 11 * q, z, 0, k * 0.7, 0, q); }
  const stone = new Builder(); stone.add("rock", 0xb3a48e, rock, 0, 0, 0, 0, 0, 0, [0.9, 0.72, 0.86]);
  const blades = new Builder(); for (let i = 0; i < 3; i++) { const g = new T.PlaneGeometry(0.95, 0.62).translate(0, 0.27, 0), n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); blades.add("grass", 0xf4f0b8, g, 0, 0, 0, 0, i * 1.05, 0); }
  const sky = { top: 0x1f74c8, mid: 0x9ed4ee, low: 0xe6f3f0, sun: [0.55, 0.62, 0.42], sunColor: 0xfff1d6, power: 3.5, fill: 0xbfe0f5, ground: 0xd8bd8c, fillPower: 1.75, fog: [90, 520] };
  return { site: s, land, ground: "sand", still: far, extra: [sea(sky, SHORE, 0.02)], copies: [["rock", stone, stones], ["grass", blades, tufts, true]], sky, life: () => new Life(life, { height: H, inland, sun: sky }) };
}
