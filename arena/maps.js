// The battle maps and the open valley. Each map adds shapes to draw and boxes to bump into.
import * as T from "./lib/three.js?v=15";
import { Builder, seeded, cloudMap, air } from "./build.js?v=15";
import { makeBase } from "./base.js?v=15";
import { sea } from "./water.js?v=15";
import { makeBeach, palmTree } from "./beach.js?v=15";
import { furSun } from "./beast.js?v=15";
import { World } from "./physics.js?v=15";

const cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);

/** Drawing and bumping in one call. */
class Site {
  constructor(half, ground) { this.b = new Builder(); this.w = new World(half, ground); this.spawns = [[], []]; this.pads = []; this.lamps = []; }
  solid(mat, color, x, y, z, w, h, d, o) { this.b.box(mat, color, x, y, z, w, h, d, o); if (h > 0.5 && y < 0.05 && !this.w.ground) this.foot(x, y, z, w, d, Math.min(0.75, h * 0.45)); this.w.add(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2); }
  show(mat, color, x, y, z, w, h, d, o) { this.b.box(mat, color, x, y, z, w, h, d, o); }
  block(x, y, z, w, h, d) { this.w.add(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2); }
  crate(x, z, s = 1.2, y = 0, color = 0xb58a55) { this.solid("crate", color, x, y, z, s, s, s, { fit: true, shade: 0.75 }); }
  /** Soft darkness on the ground around something that stands on it. */
  foot(x, y, z, w, d, r) {
    const p = this.b.part("ao"), a = w / 2 + r, b = d / 2 + r, i = w / 2 - 0.02, j = d / 2 - 0.02;
    for (const q of [[[-a, b], [a, b], [i, j], [-i, j]], [[a, -b], [-a, -b], [-i, -j], [i, -j]], [[a, b], [a, -b], [i, -j], [i, j]], [[-a, -b], [-a, b], [-i, j], [-i, -j]]]) { const s = p.pos.length / 3; q.forEach(([u, v], k) => { p.pos.push(x + u, y + 0.012, z + v); p.nor.push(0, 1, 0); p.uv.push(0.5, k < 2 ? 1 : 0); p.col.push(1, 1, 1); }); p.idx.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  }
  /** Steps rising along +x, -x, +z or -z from (x, z). */
  stairs(mat, color, x, y, z, width, rise, dir) {
    const n = Math.ceil(rise / 0.38), run = 0.46;
    for (let i = 0; i < n; i++) {
      const h = ((i + 1) * rise) / n, k = (i + 0.5) * run, [dx, dz] = { "+x": [1, 0], "-x": [-1, 0], "+z": [0, 1], "-z": [0, -1] }[dir];
      this.solid(mat, i % 2 ? color : new T.Color(color).multiplyScalar(0.92), x + dx * k, y, z + dz * k, dx ? run : width, h, dz ? run : width, { shade: 0.8 });
    }
    return n * run;
  }
  /** A room with doorways. doors: letters of the sides that have one (n is -z, s is +z, w is -x, e is +x). */
  house(x, y, z, w, d, h, doors, color, { mat = "wall", roof = color, parapet = 0.75, gap = [] } = {}) {
    const t = 0.35, door = 1.9, top = 2.35;
    for (const [side, cx, cz, along] of [["n", x, z - d / 2, w], ["s", x, z + d / 2, w], ["w", x - w / 2, z, d], ["e", x + w / 2, z, d]]) {
      const flat = side === "n" || side === "s", put = (o, y0, len, hh) => this.solid(mat, color, flat ? cx + o : cx, y0, flat ? cz : cz + o, flat ? len : t, hh, flat ? t : len);
      if (doors.includes(side)) {
        const part = (along - door) / 2;
        put(-(door + part) / 2, y, part, h); put((door + part) / 2, y, part, h); put(0, y + top, door, h - top);
      } else put(0, y, along, h);
      if (parapet && !gap.includes(side)) put(0, y + h + 0.25, along + (flat ? t : 0), parapet);
      if (!doors.includes(side) && along > 4) { // a window with a frame, for looks
        const s = side === "n" || side === "w" ? -1 : 1;
        for (const o of [-along / 4, along / 4]) this.show("plain", 0x2a2620, flat ? cx + o : cx + s * 0.16, y + 1.2, flat ? cz + s * 0.16 : cz + o, flat ? 1 : 0.1, 0.95, flat ? 0.1 : 1, { shade: 1 });
      }
    }
    this.solid(mat, roof, x, y + h, z, w + t, 0.25, d + t, { shade: 0.9 });
  }
  palm(x, z, h = 5, y = 0) { palmTree(this.b, x, y, z, h, 0.7, seeded(Math.round(Math.abs(x * 31 + z * 17)) + 3)); this.block(x, y, z, 0.5, h, 0.5); }
  barrel(x, z, color, y = 0) { this.b.add("ridge", color, cyl(0.38, 0.38, 1.05, 14), x, y + 0.53, z); this.b.add("plain", 0x333333, cyl(0.36, 0.36, 0.02, 14), x, y + 1.06, z); this.block(x, y, z, 0.7, 1.05, 0.7); }
}
/** Runs a builder twice, the second time turned half around, so both teams get the same ground. */
const twice = (fn) => { fn(1); fn(-1); };

// ---------- 1: container port, late afternoon ----------
function port() {
  const s = new Site(29), b = s.b, C = [0xc2452d, 0x2f6d8c, 0xd99a2b, 0x4f7a4a, 0x8a8f94, 0x9c3f55];
  s.show("slab", 0x8f8d86, 0, -0.5, 0, 58, 0.5, 58, { scale: 0.2 });
  const box = (x, z, long, y = 0, c = 0, open = false) => {
    const w = long ? 6 : 2.5, d = long ? 2.5 : 6;
    if (!open) s.solid("ridge", C[c % C.length], x, y, z, w, 2.6, d, { scale: 0.5, shade: 0.66 });
    else { // walk-through
      const t = 0.14;
      if (long) for (const k of [-1, 1]) s.solid("ridge", C[c], x, y, z + k * (d / 2 - t / 2), w, 2.6, t, { scale: 0.5 });
      else for (const k of [-1, 1]) s.solid("ridge", C[c], x + k * (w / 2 - t / 2), y, z, t, 2.6, d, { scale: 0.5 });
      s.solid("ridge", C[c], x, y + 2.6, z, w, 0.12, d, { scale: 0.5 });
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) s.show("plain", 0x3a3a38, x + (i * w) / 2, y, z + (j * d) / 2, 0.14, 2.62, 0.14);
  };
  // edge of the yard
  const r = seeded(77);
  for (let i = -4; i <= 4; i++) for (const k of [-1, 1]) {
    box(i * 6.3, k * 28.2, true, 0, Math.floor(r() * 6)); if ((i + 9) % 2) box(i * 6.3, k * 28.2, true, 2.6, Math.floor(r() * 6));
    box(k * 28.2, i * 6.3, false, 0, Math.floor(r() * 6)); if (i % 2) box(k * 28.2, i * 6.3, false, 2.6, Math.floor(r() * 6));
  }
  twice((k) => {
    box(0, 7 * k, true, 0, 0); box(3.2 * k, 9.7 * k, true, 0, 2); box(3.2 * k, 9.7 * k, true, 2.6, 1);
    box(-10 * k, 4 * k, false, 0, 3, true); box(-13 * k, 5 * k, false, 0, 1); box(-13 * k, 5 * k, false, 2.6, 4);
    box(11 * k, 12 * k, true, 0, 5, true); box(17 * k, 6 * k, false, 0, 4); box(17 * k, 6 * k, false, 2.6, 0);
    box(-6 * k, 16 * k, false, 0, 1); box(-19 * k, 14 * k, true, 0, 2); box(-19 * k, 14 * k, true, 2.6, 5); box(20 * k, 18 * k, false, 0, 3);
    s.stairs("crate", 0xa77f4d, -3.2 * k, 0, 16 * k, 1.8, 2.6, k > 0 ? "-x" : "+x");
    s.stairs("crate", 0xa77f4d, 17 * k, 0, (6 + 3 + 3.2) * k, 1.8, 2.6, k > 0 ? "-z" : "+z");
    for (const [x, z, q] of [[-2.5, 3.2, 1.2], [6.5, 4, 1.2], [6.4, 5.3, 1], [-8, 11, 1.3], [13, 1, 1.2], [-17, 0.5, 1.4], [9, 19, 1.2], [10.3, 19.2, 1], [-12, 21, 1.3], [2, 21, 1.2]]) s.crate(x * k, z * k, q);
    s.crate(9.2 * k, 19 * k, 0.9, 1.2); s.barrel(5 * k, 1.6 * k, 0x2f6d8c); s.barrel(5.9 * k, 1.9 * k, 0xc2452d); s.barrel(-15 * k, 9.8 * k, 0xd99a2b); s.barrel(-22 * k, 8 * k, 0x4f7a4a);
    // crane legs
    for (const x of [-9.5, 9.5]) { s.solid("ridge", 0xe0a21f, x, 0, 0.0 + k * 1.7, 0.7, 11, 0.7); }
    s.spawns[k > 0 ? 0 : 1].push([-4 * k, 24 * k], [4 * k, 24.5 * k], [12 * k, 24 * k], [-13 * k, 24.5 * k], [22.5 * k, 23 * k]);
    s.pads.push([-10 * k, 0, 4 * k, "health"]);
    s.show("plain", 0xd8d2bd, 0, 0, 12.5 * k, 40, 0.012, 0.18); s.show("plain", 0xd8b02b, 0, 0, 22 * k, 30, 0.012, 0.25);
  });
  s.pads.push([0, 0, 0, "boom"], [-6, 2.6, 16, "beam"], [6, 2.6, -16, "beam"]);
  for (const k of [-1, 1]) s.show("ridge", 0xe0a21f, 0, 10.2, k * 1.7, 26, 0.9, 0.7);
  s.show("plain", 0x30343a, 3, 9.2, 0, 3, 1.1, 3); for (const x of [-9.5, 9.5]) s.show("ridge", 0xe0a21f, x, 8, 0, 0.5, 0.5, 3.4);
  s.show("plain", 0x222222, 3, 4.6, 0, 0.06, 4.6, 0.06); s.show("plain", 0xe8c13a, 3, 4, 0, 1, 0.7, 0.5);
  // sea, ship and far cranes
  s.show("plain", 0x7f7a6c, 0, -1.4, 110, 700, 0.6, 160, { shade: 1 });
  s.show("plain", 0x27313d, -20, -1.3, -62, 90, 9, 15); s.show("plain", 0xb8402c, -20, -1.4, -62, 91, 3, 15.4); s.show("plain", 0xe9e6dc, 17, 7.6, -62, 9, 12, 12);
  for (let i = 0; i < 11; i++) for (let j = 0; j < 1 + ((i * 7) % 4); j++) s.show("ridge", C[(i * 5 + j) % 6], -58 + i * 6.4, 7.7 + j * 2.6, -62, 6, 2.6, 11, { scale: 0.5 });
  for (const x of [-75, 48, 82]) { for (const d of [-4, 4]) for (const e of [-3, 3]) s.show("plain", 0xb14a30, x + d, 0, -44 + e, 0.8, 24, 0.8); s.show("plain", 0xb14a30, x, 23, -54, 2, 1.5, 46); }
  const sky = { top: 0x3f6f9e, mid: 0xe9b583, low: 0xf4d3a2, sun: [-0.62, 0.42, -0.5], sunColor: 0xffd9a0, power: 3.3, fill: 0xa9c0d6, ground: 0x7a6750, fillPower: 2.5, fog: [45, 210] };
  return { site: s, extra: [sea(sky, "float inland(vec2 p){return min(-30.,p.y*.6);}", -1.3)], sky };
}

// ---------- 2: desert village, noon ----------
function village() {
  const s = new Site(30), sand = 0xd9b98a, W = [0xdcc096, 0xcfa878, 0xe3cda5, 0xc99a6b];
  s.show("plain", 0xe0c08e, 0, -0.5, 0, 60, 0.5, 60, { scale: 0.2 });
  for (const k of [-1, 1]) { s.solid("wall", W[1], 0, 0, k * 30, 61, 4.2, 1); s.solid("wall", W[1], k * 30, 0, 0, 1, 4.2, 61); for (let i = -4; i <= 4; i++) { s.show("wall", W[0], i * 7, 4.2, k * 30, 2, 0.8, 1.1); s.show("wall", W[0], k * 30, 4.2, i * 7, 1.1, 0.8, 2); } }
  // well in the square
  s.b.add("wall", W[2], cyl(2.6, 2.8, 0.9, 20), 0, 0.45, 0); s.b.add("glow", 0x2f7f86, cyl(2.2, 2.2, 0.02, 20), 0, 0.91, 0); s.block(0, 0, 0, 4.6, 0.9, 4.6);
  s.solid("wall", W[0], 0, 0.9, 0, 0.8, 2, 0.8); s.b.add("wall", W[1], cyl(0.2, 1.1, 0.7, 8), 0, 3.2, 0);
  twice((k) => {
    s.house(-13 * k, 0, 12 * k, 9, 8, 3.1, k > 0 ? "ne" : "sw", W[0], { gap: [k > 0 ? "w" : "e"] });
    s.stairs("wall", W[1], (-17.68 - 0.9) * k, 0, (16 - 0.2) * k, 1.6, 3.35, k > 0 ? "-z" : "+z"); s.solid("wall", W[1], -18.6 * k, 0, 10.6 * k, 1.6, 3.35, 2.4);
    s.house(12 * k, 0, 14 * k, 7, 10, 3.1, k > 0 ? "nw" : "se", W[2], { gap: [k > 0 ? "s" : "n"] });
    s.stairs("wall", W[3], (15.4 + 3.1) * k, 0, 19.98 * k, 1.5, 3.35, k > 0 ? "-x" : "+x");
    s.house(20 * k, 0, 0, 6, 6, 5.4, k > 0 ? "we" : "we", W[3], {});
    s.solid("wall", W[1], -2 * k, 0, 17 * k, 7, 1.15, 0.5); s.solid("wall", W[1], -5 * k, 0, 8 * k, 0.5, 2.6, 4); s.solid("wall", W[0], 5 * k, 0, 8 * k, 4, 1.15, 0.5);
    s.solid("wall", W[2], -9 * k, 0, 2 * k, 3.4, 2.4, 0.6); s.solid("wall", W[1], 11 * k, 0, 5 * k, 0.6, 1.2, 3);
    // market stalls
    for (const [x, z, c] of [[-6, 22, 0xb5482f], [3.5, 22.5, 0x2f6f74], [-22, 3, 0xc98a2c]]) {
      s.solid("crate", 0x9a7446, x * k, 0, z * k, 2.6, 0.95, 1, { shade: 0.8 });
      for (const i of [-1, 1]) for (const j of [-1, 1]) s.show("plain", 0x6d4f30, x * k + i * 1.4, 0, z * k + j * 0.9, 0.1, j * k > 0 ? 2.3 : 2.6, 0.1);
      const cloth = new T.BoxGeometry(3.2, 0.05, 2.3); s.b.add("plain", c, cloth, x * k, 2.5, z * k, 0.14 * k, 0, 0); for (const i of [-1, 0, 1]) s.b.add("plain", 0xeadfc4, new T.BoxGeometry(0.4, 0.06, 2.32), x * k + i * 1.05, 2.5, z * k, 0.14 * k, 0, 0);
      for (let i = 0; i < 4; i++) s.b.add("plain", [0xd2691e, 0xa8b53a, 0xc0392b, 0xe0b040][i], new T.SphereGeometry(0.22, 8, 6), x * k - 0.9 + i * 0.6, 1.02, z * k, 0, 0, 0, [1, 0.7, 1]);
    }
    for (const [x, z, q] of [[-8, 17, 1.2], [7, 18, 1.2], [8.1, 18.4, 0.9], [-22, 20, 1.3], [22, 9, 1.3], [16, 6, 1.1], [-14, 5, 1.2]]) s.crate(x * k, z * k, q);
    for (const [x, z, h] of [[-3.5, 13, 5.4], [22, 21, 6], [-23, 11, 5], [7, 1.5, 4.6], [-26, 26, 6]]) s.palm(x * k, z * k, h);
    for (const [x, z] of [[-10.5, 6.6], [16.8, 9.8], [-3, 5]]) { s.b.add("wall", 0xb5653a, new T.SphereGeometry(0.45, 12, 9), x * k, 0.45, z * k, 0, 0, 0, [1, 1.15, 1]); s.b.add("wall", 0xa65a33, cyl(0.24, 0.2, 0.25), x * k, 1, z * k); s.block(x * k, 0, z * k, 0.8, 1.1, 0.8); }
    s.spawns[k > 0 ? 0 : 1].push([-2 * k, 26 * k], [8 * k, 26 * k], [-12 * k, 26 * k], [18 * k, 26 * k], [-20 * k, 25 * k]);
    s.pads.push([-13 * k, 0, 12 * k, "health"], [12 * k, 3.35, 14 * k, "beam"]);
  });
  s.pads.push([0, 0, 5.2, "boom"], [0, 0, -5.2, "boom"]);
  const r = seeded(31); // far dunes and houses
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 58 + r() * 90; s.b.add("plain", r() > 0.5 ? 0xd9b47c : 0xcfa56c, new T.SphereGeometry(1, 14, 8), Math.cos(a) * d, -3, Math.sin(a) * d, 0, r() * 3, 0, [18 + r() * 22, 6 + r() * 9, 14 + r() * 14]); }
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = 36 + r() * 12; s.show("wall", W[i % 4], Math.cos(a) * d * 1.2, 0, Math.sin(a) * d * 1.2, 6 + r() * 5, 4 + r() * 5, 6 + r() * 4); }
  s.show("plain", sand, 0, -0.62, 0, 700, 0.4, 700, { shade: 1, scale: 0.05 });
  return { site: s, sky: { top: 0x3d86c9, mid: 0xb9d8e6, low: 0xf0dfba, sun: [0.45, 0.8, 0.32], sunColor: 0xfff0d0, power: 3.6, fill: 0xbdd6ee, ground: 0xb08a58, fillPower: 1.7, fog: [55, 230] } };
}

// ---------- 3: city square at night ----------
function city() {
  const s = new Site(29), b = s.b, wet = 0x3c4150, N = [0x19e3d0, 0xff3f8e, 0xffb52e, 0x6f7bff];
  s.show("slab", 0x4a4f5e, 0, -0.5, 0, 58, 0.5, 58, { scale: 0.25 });
  const sign = (c, x, y, z, w, h, d) => s.show("glow", c, x, y, z, w, h, d, { shade: 1 });
  // raised square in the middle
  s.solid("slab", 0x6b7083, 0, 0, 0, 11, 1.4, 11, { shade: 0.7 });
  for (const [x, z, d] of [[0, 5.5 + 1.84, "-z"], [0, -5.5 - 1.84, "+z"], [5.5 + 1.84, 0, "-x"], [-5.5 - 1.84, 0, "+x"]]) s.stairs("slab", 0x7a8095, x, 0, z, 3.4, 1.4, d);
  s.solid("plain", 0x20232c, 0, 1.4, 0, 1.6, 7, 1.6); for (let i = 0; i < 4; i++) sign(N[i], 0, 2.6 + i * 1.5, 0, 1.75, 0.28, 1.75);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { s.solid("slab", 0x5a5f70, i * 4.6, 1.4, j * 4.6, 1.8, 1.05, 1.8); sign(N[(i + j + 2) / 2 + 1], i * 4.6, 2.45, j * 4.6, 1.5, 0.06, 1.5); }
  twice((k) => {
    // corner blocks with a passage inside
    s.house(-15 * k, 0, 14 * k, 10, 9, 3.4, k > 0 ? "nes" : "nws", 0x50566a, { mat: "slab", gap: [k > 0 ? "e" : "w"] });
    s.solid("slab", 0x3d4254, -16.5 * k, 3.65, 15.5 * k, 6.5, 6, 5.5); s.show("windows", 0xffffff, -16.5 * k, 4.6, 15.5 * k, 6.56, 4.4, 5.56, { scale: 0.125, shade: 1 });
    s.stairs("slab", 0x7a8095, (-10 + 4.4 + 0.18) * k, 0, 12 * k, 1.8, 3.65, k > 0 ? "-x" : "+x");
    s.house(15 * k, 0, 15 * k, 9, 8, 3.4, k > 0 ? "nw" : "se", 0x474c60, { mat: "slab", parapet: 0 });
    s.solid("slab", 0x363b4c, 15 * k, 3.65, 15 * k, 9.2, 7, 8.2); s.show("windows", 0xffffff, 15 * k, 4.4, 15 * k, 9.27, 5.4, 8.27, { scale: 0.125, shade: 1 });
    sign(N[1], (10.35 + 0.0) * k, 2.75, 15 * k, 0.12, 0.5, 5); sign(N[0], -15 * k, 2.8, 9.42 * k, 6, 0.4, 0.12); sign(N[2], -9.9 * k, 4.75, 17 * k, 0.14, 0.12, 5); sign(N[3], 15 * k, 9, 10.82 * k, 4, 1.4, 0.12);
    // cars
    for (const [x, z, c, turn] of [[7, 11, 0x9b2f3f, 0], [-7, 21, 0x2f5f9b, 1], [21, 4, 0xc7c9cf, 0], [-22, 4, 0xd0a02c, 0]]) {
      const w = turn ? 4.2 : 1.9, d = turn ? 1.9 : 4.2, X = x * k, Z = z * k;
      s.solid("plain", c, X, 0.3, Z, w, 0.62, d, { shade: 0.6 }); s.solid("plain", 0x14171f, X, 0.92, Z, w * (turn ? 0.55 : 0.88), 0.55, d * (turn ? 0.88 : 0.55)); s.block(X, 0, Z, w, 0.9, d);
      for (const i of [-1, 1]) for (const j of [-1, 1]) b.add("plain", 0x0d0e12, cyl(0.34, 0.34, 0.24, 12), X + (i * w) / 2 * (turn ? 0.66 : 0.95), 0.34, Z + (j * d) / 2 * (turn ? 0.95 : 0.66), turn ? Math.PI / 2 : 0, 0, turn ? 0 : Math.PI / 2);
      for (const i of [-1, 1]) { sign(0xfff2c9, turn ? X + w / 2 : X + i * 0.65, 0.55, turn ? Z + i * 0.65 : Z + d / 2, turn ? 0.06 : 0.35, 0.16, turn ? 0.35 : 0.06); sign(0xff2a2a, turn ? X - w / 2 : X + i * 0.65, 0.55, turn ? Z + i * 0.65 : Z - d / 2, turn ? 0.06 : 0.35, 0.14, turn ? 0.35 : 0.06); }
    }
    for (const [x, z, w, d] of [[-3, 14, 3, 0.7], [4, 18, 0.7, 3.4], [-11, 4, 0.7, 3.2], [12, 6, 3, 0.7], [0, 23, 4, 0.7], [18, 23, 0.7, 2.6]]) { s.solid("slab", 0x70768a, x * k, 0, z * k, w, 1.1, d); sign(N[2], x * k, 0.8, z * k, w + 0.02, 0.09, d + 0.02); }
    for (const [x, z, q] of [[-20, 8, 1.2], [9, 21, 1.2], [21, 10, 1.3], [-9, 24, 1.2]]) s.crate(x * k, z * k, q, 0, 0x59617a);
    for (const [x, z, c] of [[-7, 9, 0], [8, 7, 1], [-23, 22, 2], [22, 18, 3]]) { s.solid("plain", 0x23262f, x * k, 0, z * k, 0.2, 5, 0.2); sign(N[c], x * k, 5, z * k, 0.9, 0.16, 0.35); }
    s.spawns[k > 0 ? 0 : 1].push([-3 * k, 26.5 * k], [5 * k, 26 * k], [-14 * k, 25 * k], [14 * k, 25 * k], [23 * k, 25 * k]);
    s.pads.push([15 * k, 0, 15 * k, "health"], [-12.5 * k, 3.65, 11.2 * k, "beam"]);
  });
  s.pads.push([0, 1.4, 3, "boom"], [0, 1.4, -3, "boom"]);
  s.lamps.push([0, 6, 0, 0x7fe9ff, 60, 26], [-15, 2.6, 7, 0x19e3d0, 26, 15], [15, 2.6, -7, 0xff3f8e, 26, 15]);
  // tall city around, closing the square
  const r = seeded(19);
  for (let i = -3; i <= 3; i++) for (const k of [-1, 1]) for (const turn of [0, 1]) {
    const h = 9 + r() * 16, x = turn ? k * 33 : i * 9.4, z = turn ? i * 9.4 : k * 33;
    s.solid("slab", 0x2c3040, x, 0, z, 9.2, h, 9.2); s.show("windows", 0xffffff, x, 3.4, z, 9.26, h - 4.4, 9.26, { scale: 0.125, shade: 1 });
    sign(N[Math.floor(r() * 4)], x - (turn ? k * 4.66 : 0), 2.9, z - (turn ? 0 : k * 4.66), turn ? 0.1 : 5, 0.35, turn ? 5 : 0.1);
  }
  for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = 62 + r() * 60, h = 20 + r() * 46; s.show("windows", 0x9aa4c8, Math.cos(a) * d, 0, Math.sin(a) * d, 10 + r() * 8, h, 10 + r() * 8, { scale: 0.09, shade: 1 }); }
  s.show("plain", 0x10131c, 0, -0.7, 0, 500, 0.3, 500, { shade: 1 });
  return { site: s, sky: { top: 0x0a0f26, mid: 0x2b2757, low: 0x5a3a6e, sun: [-0.35, 0.75, 0.4], sunColor: 0xa9b8ff, power: 2.4, fill: 0x8c9ee0, ground: 0x6a5480, fillPower: 3.4, fog: [40, 190], stars: true } };
}

// ---------- the open valley ----------
const LAKE = 23;
const FLAT = [[0, 0, 22, 1.2], [62, -48, 20, 3.4], [-66, -40, 18, 4.2], [-54, 58, 20, 2.2], [58, 62, 18, 5]];
export function valleyHeight(x, z) {
  let h = 2.6 * Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027) + 1.9 * Math.sin(z * 0.047 + x * 0.018) + 0.7 * Math.sin(x * 0.11) * Math.sin(z * 0.094) + 2.4;
  const edge = Math.max(Math.abs(x), Math.abs(z)); if (edge > 100) h += ((edge - 100) / 10) ** 2 * (1.15 + 0.4 * Math.sin(x * 0.043 + z * 0.031) * Math.cos(z * 0.037 - x * 0.019) + 0.13 * Math.sin(x * 0.11 - z * 0.07)) + Math.max(0, edge - 104) * (0.1 * Math.sin(x * 0.23 + z * 0.19) + 0.08 * Math.sin(z * 0.37 - x * 0.29) + 0.05 * Math.sin(x * 0.61 + z * 0.53));
  const lake = Math.hypot(x - 12, z - 62); if (lake < 26) h -= (1 - lake / 26) ** 0.7 * 7;
  for (const [a, b, r, y] of FLAT) { const d = Math.hypot(x - a, z - b); if (d < r * 1.7) { const k = Math.min(1, Math.max(0, (d - r) / (r * 0.7))), e = k * k * (3 - 2 * k); h = y + (h - y) * e; } }
  return h;
}
function valley() {
  const half = 120, s = new Site(half, valleyHeight), b = s.b, r = seeded(5), W = [0xdcc096, 0xcfa878, 0xb9b2a0], n = 150, size = 300;
  // land
  const land = new T.PlaneGeometry(size, size, n, n); land.rotateX(-Math.PI / 2);
  const p = land.attributes.position, col = [], c = new T.Color(), a = new T.Color(0x6f8a3e), d = new T.Color(0x9a8a55), sandy = new T.Color(0xcdb583), rock = new T.Color(0x857d6d);
  for (let i = 0; i < p.count; i++) p.setY(i, valleyHeight(p.getX(i), p.getZ(i)));
  land.computeVertexNormals();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = 0.5 + 0.5 * Math.sin(x * 0.17 + Math.sin(z * 0.13) * 2);
    c.copy(a).lerp(d, m * 0.55); if (y < 0.7) c.lerp(sandy, Math.min(1, (0.7 - y) * 1.3 + 0.35)); c.lerp(rock, Math.min(1, Math.max(0, (0.93 - land.attributes.normal.getY(i)) * 7)));
    for (const [fx, fz, fr] of FLAT) if (Math.hypot(x - fx, z - fz) < fr * 0.85) c.lerp(d, 0.55);
    const j = 0.92 + r() * 0.14; col.push(c.r * j, c.g * j, c.b * j);
  }
  land.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  for (let i = 0; i < land.attributes.uv.count; i++) land.attributes.uv.setXY(i, p.getX(i) * 0.22, p.getZ(i) * 0.22);
  // home camp with a shooting range
  const y0 = 1.2;
  s.house(-9, y0, -9, 7, 6, 3, "s", W[1], {}); s.house(10, y0, -10, 6, 7, 3, "ws", W[0], {});
  for (let i = 0; i < 5; i++) { s.solid("crate", 0xa77f4d, -14 + i * 2.2, y0, 9, 1.9, 1, 0.6, { shade: 0.8 }); }
  s.targets = [[-13, 19], [-9, 24], [-5, 19.5], [-1, 26], [3, 20.5]];
  for (const [x, z, q] of [[4, -2, 1.2], [5.2, -1.6, 0.9], [-3, -14, 1.3], [15, 2, 1.2]]) s.crate(x, z, q, valleyHeight(x, z));
  const tower = (x, z, y) => { for (const i of [-1, 1]) for (const j of [-1, 1]) s.solid("crate", 0x7b5a38, x + i * 1.6, y, z + j * 1.6, 0.25, 4.2, 0.25); s.solid("crate", 0x9a7446, x, y + 4, z, 4, 0.2, 4, { shade: 0.9 }); for (const i of [-1, 1]) { s.solid("crate", 0x8a663e, x + i * 1.9, y + 4.2, z, 0.12, 0.9, 4); s.solid("crate", 0x8a663e, x, y + 4.2, z - 1.9, 4, 0.9, 0.12); } s.stairs("crate", 0x9a7446, x, y, z + 2 + 5.06, 1.4, 4.2, "-z"); s.show("ridge", 0x6d7a52, x, y + 6.6, z, 4.6, 0.15, 4.6); for (const i of [-1, 1]) for (const j of [-1, 1]) s.show("crate", 0x7b5a38, x + i * 1.8, y + 4.2, z + j * 1.8, 0.14, 2.4, 0.14); };
  tower(17, 14, valleyHeight(17, 14));
  // three enemy camps and a ruined town
  s.camps = [];
  for (const [cx, cz, , y] of FLAT.slice(1, 4)) {
    s.house(cx - 6, y, cz - 5, 7, 6, 3, "es", W[Math.floor(r() * 3)], {}); s.house(cx + 7, y, cz + 5, 6, 6, 3, "wn", W[Math.floor(r() * 3)], {}); tower(cx + 8, cz - 9, y);
    for (let i = 0; i < 7; i++) s.crate(cx - 9 + r() * 18, cz + 1 + (r() - 0.5) * 4 + (i % 2 ? 7 : -1), 1 + r() * 0.4, y);
    for (let i = 0; i < 3; i++) s.barrel(cx + 1 + i * 0.85, cz - 7.5, [0x4f7a4a, 0xc2452d, 0xd99a2b][i], y);
    s.camps.push([cx, cz]); s.pads.push([cx - 6, y, cz - 5, "health"]);
  }
  const [tx, tz, , ty] = FLAT[4];
  for (let i = 0; i < 4; i++) s.house(tx + (i % 2 ? 7 : -7), ty, tz + (i > 1 ? 7 : -7), 7, 7, 3 + (i % 2) * 1.2, ["es", "ws", "en", "wn"][i], W[i % 3], { parapet: i % 2 ? 0.8 : 0 });
  s.pads.push([tx, ty, tz, "boom"], [17, valleyHeight(17, 14) + 4.2, 14, "beam"], [4, y0, 4, "health"]);
  // woods and rocks: drawn as copies of one shape
  const spots = [], stones = [];
  for (let i = 0; i < 2600 && spots.length < 300; i++) {
    const x = (r() - 0.5) * 250, z = (r() - 0.5) * 250, y = valleyHeight(x, z);
    if (y < 0.4 || FLAT.some(([q, w, e]) => Math.hypot(x - q, z - w) < e * 1.05) || Math.sin(x * 0.045 + 2) + Math.cos(z * 0.052) < -0.25 + r() * 0.6) continue;
    if (spots.some((o) => Math.hypot(o[0] - x, o[2] - z) < 3)) continue;
    spots.push([x, y, z, 0.8 + r() * 0.7]); if (Math.abs(x) < half && Math.abs(z) < half) s.block(x, y - 0.5, z, 0.6, 5, 0.6);
  }
  for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 230, z = (r() - 0.5) * 230, y = valleyHeight(x, z), q = 0.5 + r() * 1.5; if (FLAT.some(([u, w, e]) => Math.hypot(x - u, z - w) < e)) continue; stones.push([x, y, z, q]); if (q > 0.8) s.block(x, y - 0.4, z, q * 1.5, q * 0.75 + 0.4, q * 1.5); }
  const bark = new Builder(), leafy = new Builder(), q0 = seeded(44); bark.add("trunk", 0x6b5138, cyl(0.05, 0.24, 6.2, 8), 0, 2.8, 0);
  for (let i = 0; i < 34; i++) { // branches, long at the bottom and short at the top
    const t = i / 34, l = 2.35 * (1 - t) ** 0.8 + 0.35, card = new T.PlaneGeometry(l * 0.95, l, 1, 3), v = card.attributes.position; for (let k = 0; k < v.count; k++) { const u = (v.getY(k) + l / 2) / l; v.setXYZ(k, v.getX(k), 0.12 * u - 0.38 * u * u * l * 0.6, u * l); } card.computeVertexNormals(); const n = card.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 0.75, 0.66);
    leafy.add("fir", new T.Color(0xa9c08a).multiplyScalar(0.62 + t * 0.75 + q0() * 0.15), card, 0, 0.95 + t * 5.1, 0, 0, i * 2.399, (q0() - 0.5) * 0.5);
  }
  const blades = new Builder(); for (let i = 0; i < 3; i++) { const c = new T.PlaneGeometry(0.95, 0.46).translate(0, 0.19, 0); const n = c.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); blades.add("grass", 0xfffbe0, c, 0, 0, 0, 0, i * 1.05, 0); }
  const tufts = []; for (let i = 0; i < 26000 && tufts.length < 9000; i++) { const x = (r() - 0.5) * 226, z = (r() - 0.5) * 226, y = valleyHeight(x, z); if (y < 0.5 || y > 9 || Math.sin(x * 0.17 + Math.sin(z * 0.13) * 2) > 0.45 + r() * 0.6) continue; if (FLAT.some(([u, w, e], k) => k && Math.hypot(x - u, z - w) < e * 0.7) || Math.hypot(x, z) < 13) continue; tufts.push([x, y + 0.06, z, 0.7 + r() * 0.9]); }
  const stone = new Builder(), ico = new T.IcosahedronGeometry(1, 3); { const v = ico.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), z = v.getZ(i), k = 1 + 0.14 * Math.sin(x * 5 + 1) * Math.cos(z * 4) + 0.1 * Math.sin(y * 9 + x * 6) + 0.05 * Math.sin(z * 17 + y * 13); v.setXYZ(i, x * k, y * k, z * k); } ico.computeVertexNormals(); } stone.add("plain", 0x8d8778, ico, 0, 0.1, 0, 0, 0, 0, [0.85, 0.65, 0.8]);
  s.coins = [[6, 44], [34, 58], [-20, 40], [-40, 8], [-84, -10], [-30, -60], [8, -52], [36, -20], [88, -14], [90, 40], [30, 96], [-84, 84]].map(([x, z]) => [x, valleyHeight(x, z), z]);
  s.spawns[0].push([0, 3], [3, 6], [-3, 5]); s.spawns[1].push(...s.camps);
  const sky = { top: 0x3a6ea8, mid: 0xe7b98c, low: 0xf6d9a8, sun: [0.7, 0.4, -0.45], sunColor: 0xffdba8, power: 3.4, fill: 0xa9c4df, ground: 0x6c6a3e, fillPower: 2.1, fog: [60, 260] };
  const lake = sea(sky, `float inland(vec2 p){return (length(p-vec2(12.,62.))-${LAKE.toFixed(1)})*.75;}`, -0.75, new T.CircleGeometry(30, 48).rotateX(-Math.PI / 2)); lake.position.x = 12; lake.position.z = 62;
  return { site: s, land, extra: [lake], copies: [["trunk", bark, spots], ["fir", leafy, spots], ["plain", stone, stones], ["grass", blades, tufts, true]], sky };
}

export const MAPS = {
  beach: { name: "החוף", text: "אי טרופי, דקלים, מזח וחיות", make: () => makeBeach(Site) },
  port: { name: "הנמל", text: "מכולות, מעברים צרים וגגות", make: port },
  village: { name: "הכפר", text: "בתים, מדרגות ושוק במדבר", make: village },
  city: { name: "העיר בלילה", text: "כיכר מוגבהת ואורות ניאון", make: city },
  valley: { name: "העמק", text: "עולם פתוח לאימון", make: valley, open: true },
  base: { name: "הבסיס", text: "הבסיס של הקלאן", make: () => makeBase(Site, MAPS.base.clan), open: true, hidden: true, clan: null },
};

function sky(o) {
  const c = (v) => new T.Color(v), stars = o.stars ? 1 : 0;
  const m = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: c(o.top) }, b: { value: c(o.mid) }, c: { value: c(o.low) }, s: { value: new T.Vector3(...o.sun).normalize() }, sc: { value: c(o.sunColor) }, st: { value: stars }, map: { value: cloudMap() }, t: air },
    vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}",
    fragmentShader: `varying vec3 d;uniform vec3 a,b,c,s,sc;uniform float st,t;uniform sampler2D map;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float puff(vec2 p){return texture2D(map,p*.085+t*.0006).r*.68+texture2D(map,p*.27-t*.0009).r*.32;}
      void main(){vec3 v=normalize(d);float y=v.y;vec3 k=mix(c,b,smoothstep(-.02,.16,y));k=mix(k,a,smoothstep(.1,.62,y));
      float m=max(dot(v,s),0.);k+=sc*(pow(m,900.)*3.+pow(m,14.)*.28*(1.-st*.6));
      if(y>.015){vec2 p=v.xz/(y+.14)*1.5;float q=puff(p),l=q-texture2D(map,(p+s.xz*.42)*.085+t*.0006).r*.68-.16;          // brighter on the side of the sun
      vec3 lit=mix(b,vec3(1.),.62)*(1.02+clamp(l*2.4,-.34,.3))+sc*pow(m,6.)*.16;k=mix(k,lit*(1.-st*.66),smoothstep(.5,.72,q)*smoothstep(.015,.2,y)*.86*(1.-st*.45));}
      if(st>.5){vec2 g=floor(v.xz/(abs(y)+.25)*90.);k+=vec3(step(.9975,h(g)))*smoothstep(.1,.5,y)*.8;}
      gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 0.5; return m; // after the solid things, so that only the visible sky is worked out
}

/** Builds a map: { world, group, light, spawns, pads, targets, camps, coins }. */
export function makeMap(id, mats) {
  const made = MAPS[id].make(), s = made.site, o = made.sky, group = new T.Group();
  group.add(...s.b.meshes(mats), sky(o));
  if (made.land) { const m = new T.Mesh(made.land, mats[made.ground || "plain"]); m.receiveShadow = true; group.add(m); }
  if (made.extra) group.add(...made.extra);
  if (made.still) group.add(...made.still.meshes(mats, false)); // far things, without shadows
  const life = made.life?.(); if (life) group.add(life.group);
  for (const [mat, shape, spots, small] of made.copies || []) {
    const m = new T.InstancedMesh(shape.geometry(mat), mats[mat], spots.length), at = new T.Matrix4(), q = new T.Quaternion();
    spots.forEach(([x, y, z, k], i) => m.setMatrixAt(i, at.compose(new T.Vector3(x, y - 0.1, z), q.setFromEuler(new T.Euler(0, i * 2.4, 0)), new T.Vector3(k, k * (0.9 + (i % 5) * 0.08), k))));
    m.castShadow = !small; m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  }
  furSun.dir.value.set(...o.sun).normalize(); furSun.color.value.set(o.sunColor).multiplyScalar(o.stars ? 0.5 : 1);
  const light = new T.DirectionalLight(o.sunColor, o.power); light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536); light.shadow.bias = -0.0005; light.shadow.normalBias = 0.03;
  Object.assign(light.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 });
  group.add(light, light.target, new T.HemisphereLight(o.fill, o.ground, o.fillPower));
  for (const [x, y, z, c, power, far] of s.lamps) { const l = new T.PointLight(c, power, far, 1.7); l.position.set(x, y, z); group.add(l); }
  s.w.buildPaths();
  return { id, world: s.w, group, light, life, sun: new T.Vector3(...o.sun).normalize(), fog: new T.Fog(new T.Color(o.low).lerp(new T.Color(o.mid), 0.5), ...o.fog), spawns: s.spawns, pads: s.pads.map(([x, y, z, kind], i) => ({ i, x, y, z, kind })), targets: s.targets || [], camps: s.camps || [], coins: s.coins || [], bikes: made.bikes, bikeSkins: made.skins };
}
