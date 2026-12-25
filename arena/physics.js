// Walking, shooting rays and path finding in a world made of upright boxes.
// No drawing here, so it can be tested on its own.
export const STEP = 0.46;                 // the highest edge a player walks up without jumping
const GRAVITY = 17, CELL = 6, NAV = 1.5;

export class World {
  /** half: distance from the middle to the edge. ground: height of the floor at a point, if not flat. */
  constructor(half, ground = null) {
    this.half = half; this.ground = ground; this.boxes = []; this.cells = new Map();
  }
  height(x, z) { return this.ground ? this.ground(x, z) : 0; }
  add(x0, y0, z0, x1, y1, z1) {
    const b = { x0, y0, z0, x1, y1, z1 };
    this.boxes.push(b);
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = i * 1000 + j;
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(b);
    }
  }
  near(x, z, r) {
    const out = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (const b of this.cells.get(i * 1000 + j) || []) out.add(b);
    return out;
  }
  /** Highest floor under a round foot that is not above `top`. */
  floor(x, z, top, r = 0.26) {
    let y = this.height(x, z);
    for (const b of this.near(x, z, r)) if (b.y1 <= top && b.y1 > y && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) y = b.y1;
    return y;
  }
  /** Moves a body { x, y, z, vy, air, r, h } by a wanted distance, sliding along walls. */
  move(o, dx, dz, dt) {
    const limit = this.half - o.r;
    for (const [axis, d] of [["x", dx], ["z", dz]]) {
      if (!d) continue;
      let v = Math.max(-limit, Math.min(limit, o[axis] + d));
      const other = axis === "x" ? "z" : "x", lo = axis + "0", hi = axis + "1", olo = other + "0", ohi = other + "1";
      for (const b of this.near(axis === "x" ? v : o.x, axis === "z" ? v : o.z, o.r)) {
        if (b.y1 <= o.y + STEP || b.y0 >= o.y + o.h) continue;
        if (o[other] + o.r <= b[olo] || o[other] - o.r >= b[ohi] || v + o.r <= b[lo] || v - o.r >= b[hi]) continue;
        const was = o[axis];
        if (was + o.r <= b[lo] + 0.02) v = Math.min(v, b[lo] - o.r);
        else if (was - o.r >= b[hi] - 0.02) v = Math.max(v, b[hi] + o.r);
        else if ((v - was) * (was - (b[lo] + b[hi]) / 2) < 0) v = was; // stuck inside: only let it out
      }
      o[axis] = v;
    }
    const floor = this.floor(o.x, o.z, o.y + STEP + 0.01);
    if (!o.air && o.vy <= 0 && o.y - floor <= STEP) { o.y = floor; o.vy = 0; return; }
    o.vy -= GRAVITY * dt;
    let y = o.y + o.vy * dt;
    if (o.vy > 0) for (const b of this.near(o.x, o.z, o.r)) {
      if (b.y0 >= o.y + o.h - 0.05 && y + o.h > b.y0 && o.x + o.r > b.x0 && o.x - o.r < b.x1 && o.z + o.r > b.z0 && o.z - o.r < b.z1) { y = b.y0 - o.h; o.vy = 0; }
    }
    if (y <= floor && o.vy <= 0) { y = floor; o.vy = 0; o.air = false; } else o.air = true;
    o.y = y;
  }
  /** Distance along a ray to the first wall or floor, with the surface direction. */
  ray(ox, oy, oz, dx, dy, dz, max) {
    let t = max, n = null;
    for (const b of this.boxes) {
      let a = 0, z = t, axis = -1;
      const o = [ox, oy, oz], d = [dx, dy, dz], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) { a = 1; z = 0; break; } continue; }
        let p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i];
        if (p > q) [p, q] = [q, p];
        if (p > a) { a = p; axis = i; }
        if (q < z) z = q;
        if (a > z) break;
      }
      if (a <= z && axis >= 0 && a < t) { t = a; n = [0, 0, 0]; n[axis] = d[axis] > 0 ? -1 : 1; }
    }
    if (!this.ground) { if (dy < 0 && -oy / dy < t && oy >= 0) { t = -oy / dy; n = [0, 1, 0]; } }
    else {
      let last = 0;
      for (let s = 0.7; s < t; s += 0.7 + s * 0.02) {
        if (oy + dy * s < this.ground(ox + dx * s, oz + dz * s)) {
          let lo = last, hi = s;
          for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (oy + dy * m < this.ground(ox + dx * m, oz + dz * m)) hi = m; else lo = m; }
          t = hi; n = [0, 1, 0]; break;
        }
        last = s;
      }
    }
    return { t, n };
  }
  /** Can one point see another? */
  sees(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
    return this.ray(a[0], a[1], a[2], dx / l, dy / l, dz / l, l).t >= l - 0.05;
  }

  // ---------- paths for computer players, on the lowest floor ----------
  buildPaths() {
    const n = (this.n = Math.floor((this.half * 2) / NAV)), open = (this.open = new Uint8Array(n * n));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const [x, z] = this.cellAt(i, j), y = this.height(x, z), r = 0.5;
      let ok = Math.abs(x) < this.half - 0.6 && Math.abs(z) < this.half - 0.6;
      if (ok) for (const b of this.near(x, z, r)) if (b.y1 > y + STEP && b.y0 < y + 1.8 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) { ok = false; break; }
      open[j * n + i] = ok ? 1 : 0;
    }
  }
  cellAt(i, j) { return [(i + 0.5) * NAV - this.half, (j + 0.5) * NAV - this.half]; }
  cellOf(x, z) { const f = (v) => Math.max(0, Math.min(this.n - 1, Math.floor((v + this.half) / NAV))); return f(z) * this.n + f(x); }
  nearestOpen(c) {
    if (this.open[c]) return c;
    const n = this.n, ci = c % n, cj = (c / n) | 0;
    for (let r = 1; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = ci + i, b = cj + j;
      if (Math.max(Math.abs(i), Math.abs(j)) === r && a >= 0 && b >= 0 && a < n && b < n && this.open[b * n + a]) return b * n + a;
    }
    return -1;
  }
  randomOpen(rand = Math.random) {
    for (let k = 0; k < 200; k++) { const c = Math.floor(rand() * this.open.length); if (this.open[c]) return this.cellAt(c % this.n, (c / this.n) | 0); }
    return [0, 0];
  }
  /** Points to walk through, or an empty list. */
  path(x0, z0, x1, z1) {
    const n = this.n, from = this.nearestOpen(this.cellOf(x0, z0)), to = this.nearestOpen(this.cellOf(x1, z1));
    if (from < 0 || to < 0) return [];
    const ti = to % n, tj = (to / n) | 0, guess = (c) => { const a = Math.abs((c % n) - ti), b = Math.abs(((c / n) | 0) - tj); return Math.max(a, b) + 0.41 * Math.min(a, b); };
    const cost = new Map([[from, 0]]), came = new Map(), heap = [[guess(from), from]];
    const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0], end = heap.pop();
      if (heap.length) { heap[0] = end; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
      return top;
    };
    const done = new Set();
    for (let guard = 0; heap.length && guard < 5000; guard++) {
      const c = pop()[1];
      if (c === to) {
        const out = [];
        for (let k = to; k !== from; k = came.get(k)) out.push(this.cellAt(k % n, (k / n) | 0));
        return out.reverse();
      }
      if (done.has(c)) continue;
      done.add(c);
      const i = c % n, j = (c / n) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= n || j + b >= n) continue;
        const k = (j + b) * n + i + a;
        if (!this.open[k] || (a && b && (!this.open[j * n + i + a] || !this.open[(j + b) * n + i]))) continue;
        const g = cost.get(c) + (a && b ? 1.41 : 1);
        if (g < (cost.get(k) ?? Infinity)) { cost.set(k, g); came.set(k, c); push([g + guess(k), k]); }
      }
    }
    return [];
  }
}

/** Distance along a ray to a standing player (a round-ended post), or null. */
export function rayBody(ox, oy, oz, dx, dy, dz, x, y, z, r, h) {
  // Closest approach between the ray and the body's upright line.
  const px = x - ox, pz = z - oz, flat = dx * dx + dz * dz;
  let t = flat > 1e-9 ? (px * dx + pz * dz) / flat : 0;
  for (let i = 0; i < 2; i++) { // refine for steep rays, where height matters
    if (t < 0) t = 0;
    const at = oy + dy * t, on = Math.max(y + r, Math.min(y + h - r, at));
    t = px * dx + (on - oy) * dy + pz * dz;
  }
  if (t < 0) return null;
  const at = oy + dy * t, on = Math.max(y + r, Math.min(y + h - r, at));
  return Math.hypot(ox + dx * t - x, at - on, oz + dz * t - z) <= r ? t : null;
}

// ---------- thrown grenades ----------
export const BALL = { step: 1 / 60, fall: 14, size: 0.1 };
/** One small step of a thrown ball { p, v }. Returns true when it bounced off something. */
export function fly(world, { p, v }) {
  const l = Math.hypot(v.x, v.y, v.z), step = l * BALL.step; let n = null;
  if (l > 0.01) {
    const d = [v.x / l, v.y / l, v.z / l], r = world.ray(p.x, p.y, p.z, ...d, step + BALL.size), hit = r.n && r.t < step + BALL.size, go = hit ? Math.max(0, r.t - BALL.size) : step;
    p.x += d[0] * go; p.y += d[1] * go; p.z += d[2] * go; if (hit) n = r.n;
  }
  const floor = world.height(p.x, p.z) + BALL.size;
  if (p.y < floor) { p.y = floor; n = [0, 1, 0]; }
  v.y -= BALL.fall * BALL.step;
  const into = n ? -(v.x * n[0] + v.y * n[1] + v.z * n[2]) : 0;
  if (into <= 0) return false;
  const back = into > 1 ? into * 1.42 : into, slide = into > 1 ? 0.75 : 0.92; // keeps 42% of the bounce and slows along the surface
  const w = [v.x + n[0] * into, v.y + n[1] * into, v.z + n[2] * into];
  v.x = w[0] * slide + n[0] * (back - into); v.y = w[1] * slide + n[1] * (back - into); v.z = w[2] * slide + n[2] * (back - into);
  return into > 1;
}
/** The throw that lands on a point. */
export function lob(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1, t = d / 11;
  return { x: (dx / d) * 11, y: (to.y - from.y) / t + (BALL.fall / 2) * t, z: (dz / d) * 11 };
}
