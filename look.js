// Telling players apart by what they wear. A "look" is a short list of colour
// amounts for the shirt and the trousers. It is numbers only: no picture and no face.
const HUES = 12, GREYS = 4;
const PART = HUES * 2 + GREYS;           // each hue in a dark and a bright version
export const LOOK_SIZE = PART * 2;       // shirt, then trousers

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function colours(img, x0, y0, x1, y1, light) {
  const h = new Float32Array(PART), { width: W, height: H, data } = img;
  x0 = Math.max(0, Math.round(x0)); x1 = Math.min(W, Math.round(x1));
  y0 = Math.max(0, Math.round(y0)); y1 = Math.min(H, Math.round(y1));
  if (x1 - x0 < 3 || y1 - y0 < 3) return null;
  const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 24));
  let n = 0;
  for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) {
    const i = (y * W + x) * 4, r = Math.min(255, data[i] * light), g = Math.min(255, data[i + 1] * light), b = Math.min(255, data[i + 2] * light);
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b), v = max / 255, s = max ? d / max : 0;
    const colourful = clamp((s - 0.14) / 0.24) * clamp((v - 0.12) / 0.16);
    if (colourful) {
      let hue = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
      hue = ((hue + 6) % 6) * (HUES / 6);
      const a = Math.floor(hue), f = hue - a, bright = clamp((v - 0.3) / 0.4);
      for (const [bin, w] of [[a % HUES, 1 - f], [(a + 1) % HUES, f]]) {
        h[bin] += colourful * w * (1 - bright);
        h[HUES + bin] += colourful * w * bright;
      }
    }
    const grey = clamp((v - 0.12) / 0.75) * (GREYS - 1), a = Math.min(GREYS - 2, Math.floor(grey)), f = grey - a;
    h[HUES * 2 + a] += (1 - colourful) * (1 - f);
    h[HUES * 2 + a + 1] += (1 - colourful) * f;
    n++;
  }
  for (let i = 0; i < PART; i++) h[i] /= n;
  return h;
}

/** Look of the person in a box, as whole numbers 0-255. Trousers are all zero when out of view. */
export function readLook(img, box, light = 1) {
  // Close up, the legs are cut off by the frame, so guess the full height from the width.
  const cut = box.y + box.h > img.height - 3;
  const full = cut ? Math.max(box.h, box.w * 2.5) : box.h;
  const part = (l, r, t, b) => colours(img, box.x + box.w * l, box.y + full * t, box.x + box.w * r, Math.min(box.y + box.h, box.y + full * b), light);
  const shirt = part(0.3, 0.7, 0.2, 0.46);
  if (!shirt) return null;
  const legs = box.h > full * 0.68 ? part(0.32, 0.68, 0.56, 0.84) : null;
  const out = new Array(LOOK_SIZE).fill(0);
  shirt.forEach((v, i) => { out[i] = Math.round(v * 255); });
  legs?.forEach((v, i) => { out[PART + i] = Math.round(v * 255); });
  return out;
}

function partGap(a, b, from) {
  let both = 0, sa = 0, sb = 0;
  for (let i = from; i < from + PART; i++) { both += Math.sqrt(a[i] * b[i]); sa += a[i]; sb += b[i]; }
  return sa && sb ? 1 - both / Math.sqrt(sa * sb) : null;
}
/** 0 is the same clothes, 1 is nothing in common. */
export function lookGap(a, b) {
  const shirt = partGap(a, b, 0) ?? 1, legs = partGap(a, b, PART);
  return legs === null ? shirt : shirt * 0.62 + legs * 0.38;
}
/** Gap to a player who was scanned from several sides. */
export function playerGap(views, look) {
  const gaps = views.map((v) => lookGap(v, look)).sort((a, b) => a - b);
  return gaps.length > 2 ? (gaps[0] + gaps[1]) / 2 : gaps[0] ?? 1;
}

export const hasLegs = (look) => look.slice(PART).some((v) => v > 0);

// Above this gap the person is nobody in the game. Below SIMILAR two players are easy to mix up.
export const STRANGER = 0.28, SIMILAR = 0.14;

export const packLook = (views) => btoa(String.fromCharCode(...views.flat()));
export function unpackLook(text) {
  try {
    const all = Array.from(atob(text), (c) => c.charCodeAt(0));
    if (!all.length || all.length % LOOK_SIZE || all.length > LOOK_SIZE * 24) return null;
    return Array.from({ length: all.length / LOOK_SIZE }, (_, i) => all.slice(i * LOOK_SIZE, (i + 1) * LOOK_SIZE));
  } catch { return null; }
}
export const looksGap = (a, b) => a.reduce((sum, v) => sum + playerGap(b, v), 0) / a.length;
