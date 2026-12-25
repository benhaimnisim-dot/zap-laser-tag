// Everything drawn over the camera picture: laser, sparks and the players' name tags.
const canvas = document.getElementById("fx"), g = canvas.getContext("2d");
let W = 0, H = 0, bolts = [], bits = [], tags = new Map();
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

export function resize() {
  const r = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = W * r; canvas.height = H * r;
  g.setTransform(r, 0, 0, r, 0, 0);
}
export function bolt(tip, weapon) { bolts.push({ ...tip, c: weapon.color, k: weapon.bolt, t: performance.now() }); }
export function sparks(big, colors = ["#ffb52e", "#ff7a3c", "#fff3c9", "#ffffff"]) {
  const t = performance.now();
  for (let i = 0, n = calm ? 6 : big ? 44 : 20; i < n; i++) {
    const a = Math.random() * 7, v = 120 + Math.random() * (big ? 620 : 380);
    bits.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, s: 2 + Math.random() * (big ? 4 : 2.5), c: colors[i % 4], t });
  }
}
/** The same, for players who wear a creature. people: [{ key, at: { x, y, r }, name, hp, ... }], the head's place on the screen. */
export function setHeadTags(people) {
  const now = performance.now(), keep = new Set(people.map((p) => p.key));
  for (const key of tags.keys()) if (!keep.has(key)) tags.delete(key);
  for (const p of people) { const to = { x: p.at.x, y: p.at.y, w: p.at.r * 2, h: p.at.r * 2 }; tags.set(p.key, { ...to, to, info: p, gone: 0, now }); }
}
/** people: [{ key, x, y, w, h, name, hp, ally, shield }], boxes in video pixels from the middle. */
export function setTags(people, video) {
  const k = Math.max(W / video.videoWidth, H / video.videoHeight), now = performance.now(); // same as object-fit: cover
  for (const t of tags.values()) t.gone ||= now;
  for (const p of people) {
    const to = { x: W / 2 + (p.x + p.w / 2) * k, y: H / 2 + p.y * k, w: p.w * k, h: p.h * k };
    const old = tags.get(p.key);
    tags.set(p.key, { ...(old || to), to, info: p, gone: 0 });
  }
}
function drawTag(t) {
  for (const k of ["x", "y", "w", "h"]) t[k] += (t.to[k] - t[k]) * 0.3;
  const { x, y, w, h, info } = t, side = info.ally ? "#19c9b5" : info.first ? "#ffb52e" : "#ff5a4e";
  if (info.at) { t.x = info.at.x; t.y = info.at.y; } // goes exactly with the creature
  if (info.shield && info.at) {
    g.fillStyle = "rgba(95,245,226,.2)"; g.strokeStyle = "#5ff5e2"; g.lineWidth = 4; g.beginPath(); g.arc(info.at.x, info.at.y, info.at.r * 1.9, 0, 7); g.fill(); g.stroke();
  } else if (info.shield) {
    g.fillStyle = "rgba(95,245,226,.2)"; g.strokeStyle = "#5ff5e2"; g.lineWidth = 4;
    g.beginPath(); g.ellipse(x, y + h / 2, w * 0.7, h * 0.58, 0, 0, 7); g.fill(); g.stroke();
  }
  // corner brackets around the player
  const c = Math.min(w, h) * 0.18, l = x - w / 2, r = x + w / 2, b = y + h;
  if (!info.at) {
  g.strokeStyle = side; g.lineWidth = 4; g.lineCap = "round"; g.beginPath();
  for (const [px, py, dx, dy] of [[l, y, c, c], [r, y, -c, c], [l, b, c, -c], [r, b, -c, -c]]) { g.moveTo(px + dx, py); g.lineTo(px, py); g.lineTo(px, py + dy); }
  g.stroke();
  }
  if (!info.name) return;
  const bw = 124, bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2)), over = info.at ? y - info.at.r * 2.1 - 48 : y - 54;
  const by = over < 168 && info.at ? y + info.at.r * 2.2 : Math.max(168, over); // no room above a creature: under its chin
  g.fillStyle = "#14180f"; g.beginPath(); g.roundRect(bx, by, bw, 44, 12); g.fill();
  g.fillStyle = "#fff"; g.font = "700 16px Rubik,sans-serif"; g.textAlign = "center"; g.direction = "rtl";
  g.fillText(info.ally ? info.name + " (איתך)" : info.first ? "מוביל: " + info.name : info.name, bx + bw / 2, by + 19, bw - 16);
  g.fillStyle = "#4b5340"; g.beginPath(); g.roundRect(bx + 10, by + 28, bw - 20, 8, 4); g.fill();
  if (info.hp > 0) { const n = (bw - 20) * info.hp / 100; g.fillStyle = side; g.beginPath(); g.roundRect(bx + bw - 10 - n, by + 28, n, 8, 4); g.fill(); }
}
export function draw(now) {
  g.clearRect(0, 0, W, H);
  for (const [key, t] of tags) if (t.gone && now - t.gone > 350) tags.delete(key); else drawTag(t);
  const cx = W / 2, cy = H / 2, long = 230;
  bolts = bolts.filter((b) => now - b.t < long);
  for (const b of bolts) {
    const p = (now - b.t) / long, a = Math.min(1, p * 2.4), z = Math.max(0, p * 1.9 - 0.8);
    const at = (q) => [b.x + (cx - b.x) * q, b.y + (cy - b.y) * q];
    if (p < 0.45) { // flash at the muzzle
      const r = 70 * b.k ** 0.5 * (1 - p), f = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      f.addColorStop(0, "#fff"); f.addColorStop(0.25, b.c); f.addColorStop(1, b.c + "00");
      g.fillStyle = f; g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    }
    for (const [c, s] of [[b.c + "40", 40], [b.c + "b0", 17], ["#fff", 7]]) {
      const [x1, y1] = at(z), [x2, y2] = at(a), dx = y2 - y1, dy = x1 - x2, l = Math.hypot(dx, dy) || 1;
      const w1 = (s * b.k * (1 - z * 0.8)) / 2 / l, w2 = (s * b.k * (1 - a * 0.8)) / 2 / l; // thinner as it flies away
      g.fillStyle = c; g.beginPath();
      g.moveTo(x1 + dx * w1, y1 + dy * w1); g.lineTo(x2 + dx * w2, y2 + dy * w2);
      g.lineTo(x2 - dx * w2, y2 - dy * w2); g.lineTo(x1 - dx * w1, y1 - dy * w1); g.fill();
    }
  }
  bits = bits.filter((b) => now - b.t < 650);
  for (const b of bits) {
    const s = (now - b.t) / 1000;
    const x = cx + b.vx * s, y = cy + b.vy * s + 500 * s * s, tail = 0.045;
    g.globalAlpha = 1 - s / 0.65; g.strokeStyle = b.c; g.lineWidth = b.s;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - b.vx * tail, y - (b.vy + 1000 * s) * tail); g.stroke();
  }
  g.globalAlpha = 1;
}
export function clear() { bolts = []; bits = []; tags.clear(); g.clearRect(0, 0, W, H); }
