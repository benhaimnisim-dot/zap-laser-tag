// Everything drawn over the camera picture: laser, sparks and the opponent's tag.
const canvas = document.getElementById("fx"), g = canvas.getContext("2d");
let W = 0, H = 0, bolts = [], bits = [], tag = null;
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

export function resize() {
  const r = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = W * r; canvas.height = H * r;
  g.setTransform(r, 0, 0, r, 0, 0);
}
export function bolt(tip) { bolts.push({ x: tip.x, y: tip.y, t: performance.now() }); }
export function sparks(big) {
  const colors = ["#ffd23f", "#ff5a4e", "#5ff5e2", "#ffffff"], t = performance.now();
  for (let i = 0, n = calm ? 6 : big ? 44 : 20; i < n; i++) {
    const a = Math.random() * 7, v = 90 + Math.random() * (big ? 420 : 240);
    bits.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, s: 6 + Math.random() * (big ? 16 : 10), a, c: colors[i % 4], t });
  }
}
/** Target box from the camera, in video pixels from the middle; null when nobody is seen. */
export function setTag(box, video) {
  if (!box) { if (tag) tag.gone ||= performance.now(); return; }
  const k = Math.max(W / video.videoWidth, H / video.videoHeight); // same as object-fit: cover
  const to = { x: W / 2 + (box.x + box.w / 2) * k, y: H / 2 + box.y * k, w: box.w * k, h: box.h * k };
  if (!tag || tag.gone) tag = { ...to };
  tag.to = to; tag.gone = 0;
}
function star(x, y, r, a) {
  g.beginPath();
  for (let i = 0; i < 10; i++) g.lineTo(x + Math.cos(a + i * 0.628) * (i % 2 ? r / 2.3 : r), y + Math.sin(a + i * 0.628) * (i % 2 ? r / 2.3 : r));
  g.fill();
}
function drawTag(now, other) {
  if (tag?.gone && now - tag.gone > 350) tag = null;
  if (!tag || !other) return;
  for (const k of ["x", "y", "w", "h"]) tag[k] += (tag.to[k] - tag[k]) * 0.3;
  const { x, w, h } = tag, y = tag.y;
  if (other.shield) {
    g.fillStyle = "rgba(95,245,226,.25)"; g.strokeStyle = "#5ff5e2"; g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y + h / 2, w * 0.7, h * 0.58, 0, 0, 7); g.fill(); g.stroke();
  }
  const bw = 124, bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2)), by = Math.max(168, y - 54);
  g.fillStyle = "#22134a"; g.beginPath(); g.roundRect(bx, by, bw, 44, 14); g.fill();
  g.fillStyle = "#fff"; g.font = "700 16px Rubik,sans-serif"; g.textAlign = "center"; g.direction = "rtl";
  g.fillText(other.name, bx + bw / 2, by + 19, bw - 16);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i < other.lives ? "#ff5a4e" : "#54487b";
    g.beginPath(); g.roundRect(bx + bw - 10 - (i + 1) * 21, by + 27, 18, 9, 4); g.fill();
  }
}
export function draw(now, other) {
  g.clearRect(0, 0, W, H);
  drawTag(now, other);
  const cx = W / 2, cy = H / 2;
  bolts = bolts.filter((b) => now - b.t < 200);
  for (const b of bolts) {
    const p = (now - b.t) / 200, a = Math.min(1, p * 1.9), z = Math.max(0, p * 1.9 - 0.75);
    const at = (q) => [b.x + (cx - b.x) * q, b.y + (cy - b.y) * q];
    for (const [c, s] of [["rgba(25,201,181,.45)", 34], ["#5ff5e2", 17], ["#fff", 7]]) {
      const [x1, y1] = at(z), [x2, y2] = at(a), dx = y2 - y1, dy = x1 - x2, l = Math.hypot(dx, dy) || 1;
      const w1 = (s * (1 - z * 0.75)) / 2 / l, w2 = (s * (1 - a * 0.75)) / 2 / l; // thinner as it flies away
      g.fillStyle = c; g.beginPath();
      g.moveTo(x1 + dx * w1, y1 + dy * w1); g.lineTo(x2 + dx * w2, y2 + dy * w2);
      g.lineTo(x2 - dx * w2, y2 - dy * w2); g.lineTo(x1 - dx * w1, y1 - dy * w1); g.fill();
    }
  }
  bits = bits.filter((b) => now - b.t < 650);
  for (const b of bits) {
    const s = (now - b.t) / 1000;
    g.globalAlpha = 1 - s / 0.65; g.fillStyle = b.c;
    star(cx + b.vx * s, cy + b.vy * s + 500 * s * s, b.s, b.a + s * 6);
  }
  g.globalAlpha = 1;
}
export function clear() { bolts = []; bits = []; tag = null; g.clearRect(0, 0, W, H); }
