// Where a head is and which way it looks, from the body points found in the picture. Pure sums, no camera and no drawing.
const NOSE = 0, EYES = [2, 5], EARS = [7, 8], UPPER = [0, 2, 5, 7, 8, 11, 12];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mix = (a, b, k = 0.5) => a.map((v, i) => v + (b[i] - v) * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

/** Half of the long side of a phone's picture covers about this angle. */
const HALF_VIEW = Math.tan((32.5 * Math.PI) / 180);
export const focal = (w, h) => Math.max(w, h) / 2 / HALF_VIEW;

/** points: in pixels of the whole picture; world: the same points in metres. Both have y down and z away from the camera.
    Returns null when the head can't be trusted, else { x, y, size (pixels in a metre), right, up, back, box }, directions with y up and z towards the camera. */
export function headFrom(points, world) {
  if (!points || !world) return null;
  const sure = (i) => (points[i].visibility ?? 1) > 0.5;
  if (!sure(11) && !sure(12)) return null;
  // Comparing spread in pixels with spread in metres gives the distance, whichever way the person turns.
  let px = 0, py = 0, wx = 0, wy = 0; const n = UPPER.length;
  for (const i of UPPER) { px += points[i].x / n; py += points[i].y / n; wx += world[i].x / n; wy += world[i].y / n; }
  let a = 0, b = 0;
  for (const i of UPPER) { a += (points[i].x - px) ** 2 + (points[i].y - py) ** 2; b += (world[i].x - wx) ** 2 + (world[i].y - wy) ** 2; }
  const size = Math.sqrt(a / b);
  if (!(size > 0) || !Number.isFinite(size)) return null;
  const at = (i) => [world[i].x, -world[i].y, -world[i].z], ears = mix(at(EARS[0]), at(EARS[1])), eyes = mix(at(EYES[0]), at(EYES[1]));
  let right = unit(sub(at(EARS[1]), at(EARS[0])));
  const ahead = sub(mix(at(NOSE), eyes, 0.6), ears), k = dot(ahead, right);
  let back = unit(ahead.map((v, i) => -(v - right[i] * k))), up = cross(back, right);
  if (up[1] < 0.6) { // nobody bends a head this far: a half-hidden face was misread, so keep only the way it turns
    right = unit([right[0], 0, right[2]]); up = [0, 1, 0]; back = cross(right, up);
  }
  if (Math.abs(Math.hypot(...up) - 1) > 0.01) return null;
  const box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  for (const i of [0, 7, 8, 11, 12, 23, 24]) { const p = points[i]; box.l = Math.min(box.l, p.x); box.r = Math.max(box.r, p.x); box.t = Math.min(box.t, p.y); box.b = Math.max(box.b, p.y); }
  box.l -= size * 0.1; box.r += size * 0.1; box.t -= size * 0.25;
  return { x: (points[7].x + points[8].x) / 2, y: (points[7].y + points[8].y) / 2, size, right, up, back, box };
}

/** The head nearest the middle, but the one we already have stays unless another is clearly nearer. */
export function nearest(heads, middle, old) {
  let best = null, least = Infinity;
  for (const h of heads) {
    const same = old && Math.hypot(h.x - old.x, h.y - old.y) < h.size * 0.3, off = Math.abs(h.x - middle) - (same ? h.size * 0.5 : 0);
    if (off < least) { least = off; best = h; }
  }
  return best;
}

/** A guess for somebody we have only a box of: upright and facing us. */
export function headFromBox({ x, y, w, h }) {
  const size = Math.max(h / 1.72, w / 0.7); // legs may be out of the picture, and then only the width tells
  return { x: x + w / 2, y: y + size * 0.12, size, right: [-1, 0, 0], up: [0, 1, 0], back: [0, 0, -1], box: { l: x, t: y, r: x + w, b: y + h }, guess: true };
}

/** The part of the picture to search for the person in a box: some room around them, inside the picture. */
export function regionFor({ x, y, w, h }, W, H) {
  const wide = Math.min(W, Math.max(w * 2, h * 0.8)), tall = Math.min(H, Math.max(h * 1.35, w * 1.6)), cx = x + w / 2, top = y - tall * 0.13;
  return { x: Math.max(0, Math.min(W - wide, cx - wide / 2)), y: Math.max(0, Math.min(H - tall, top)), w: wide, h: tall };
}
/** Is it time to choose the part again: the head nears its edge (where there is more picture beyond it), or is much too small or too big in it. */
export function leaving(head, r, W, H) {
  const m = head.size * 0.22;
  return (r.x > 0 && head.x - m < r.x) || (r.x + r.w < W && head.x + m > r.x + r.w) || (r.y > 0 && head.y - m < r.y) || (r.y + r.h < H && head.size * 0.9 > r.h) || (head.size * 4.5 < r.h && r.h > 200);
}

/** Steady when the head is still, quick when it moves (a "one euro" filter). */
export class Steady {
  constructor(calm, quick) { this.calm = calm; this.quick = quick; }
  step(v, dt) {
    if (this.v === undefined) { this.v = v; this.speed = 0; return v; }
    const k = (cut) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    this.speed += ((v - this.v) / dt - this.speed) * k(1);
    this.v += (v - this.v) * k(this.calm + this.quick * Math.abs(this.speed));
    return this.v;
  }
}
