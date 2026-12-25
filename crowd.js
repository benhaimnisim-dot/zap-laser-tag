// The players' creatures in the camera match: who is where in the picture, and a creature on each of them.
import { grab, findPeople } from "./vision.js?v=14";
import { Finder } from "./beast/pose.js?v=14";
import { headFromBox } from "./beast/head.js?v=14";
import { Scene } from "./beast/scene.js?v=14";

const SEARCH_MS = 260, RECHECK_MS = 450, CALM_MS = 1100, KEEP_MS = 1300, SLOW_MS = 75, FINDERS = 2;

export class Crowd {
  still = document.createElement("canvas"); seen = new Map(); finders = []; cost = 0; frames = 0; zoom = 1; nextLook = 0; last = 0; hurtAt = new Map();
  constructor(canvas) { this.canvas = canvas; this.ink = this.still.getContext("2d"); this.scene = new Scene(canvas, this.still); this.resize(); }
  resize() { this.scene.resize(innerWidth, innerHeight); }
  async load(onProgress) { if (!this.finders.length) this.finders.push(await new Finder().load(onProgress)); }
  /** With more than one opponent, two can be followed closely at the same time. The others are placed by their outline only. */
  async ready(rivals) { if (rivals > 1 && this.finders.length && this.finders.length < FINDERS && !this.adding) { this.adding = true; try { this.finders.push(await new Finder().load()); } finally { this.adding = false; } } }
  reset() { this.seen.clear(); this.scene.clear(); for (const f of this.finders) { f.who = null; f.forget(); } this.frames = this.cost = this.nextLook = 0; this.hurtAt.clear(); }
  get tooSlow() { return this.frames > 40 && this.cost > SLOW_MS; }
  /** That player was hit. mine: by me, just now; the same hit is heard again from their phone. */
  hit(who, mine) { const now = performance.now(); if (!mine && now - (this.hurtAt.get(who) || -9999) < 900) return; this.hurtAt.set(who, now); this.scene.hit(who); }

  /** One picture. identify(people) names them (adds `who`); beastOf(who) gives { look, dizzy }; rivals: how many there are to find.
      Returns [{ who, x, y, r, aimed }] on the screen. */
  look(video, { identify, beastOf, clothes, rivals }) {
    const w = video.videoWidth, h = video.videoHeight; if (!w || video.readyState < 2) return null;
    const t0 = performance.now(), dt = Math.min(0.1, Math.max(0.001, (t0 - this.last) / 1000)), c = this.still; this.last = t0;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.ink.drawImage(video, 0, 0, w, h);
    if (t0 >= this.nextLook) this.search(identify, clothes, rivals, t0);
    for (const [who, s] of this.seen) if (t0 - s.at > KEEP_MS) this.seen.delete(who);
    // The two nearest the middle are followed point by point: every picture when alone, in turns when together.
    const near = [...this.seen.values()].sort((a, b) => off(a, w) - off(b, w)).slice(0, this.finders.length);
    for (const f of this.finders) if (!near.some((s) => s.who === f.who)) { f.who = null; f.forget(); }
    for (const s of near) if (!this.finders.some((f) => f.who === s.who)) { const f = this.finders.find((g) => !g.who); f.who = s.who; }
    const busy = this.finders.filter((f) => f.who), f = busy[this.frames % (busy.length || 1)];
    if (f) this.follow(f, this.seen.get(f.who), t0);
    const heads = new Map();
    for (const s of this.seen.values()) { const b = beastOf(s.who); this.scene.wear(s.who, b.look); heads.set(s.who, { head: s.head, dizzy: b.dizzy }); }
    const spots = this.scene.frame(heads, dt);
    this.frames++; this.cost += (performance.now() - t0 - this.cost) * (this.frames < 20 ? 0.2 : 0.04);
    return [...spots].map(([who, p]) => ({ who, ...p, aimed: this.onTarget(this.seen.get(who)) }));
  }
  /** Everybody in the picture, by their outline and clothes. Slower, so it is done only now and then. */
  search(identify, clothes, rivals, now) {
    const shot = grab(this.still, this.zoom, this.small), W = this.still.width / 2, H = this.still.height / 2; this.small = shot.canvas;
    const people = identify(findPeople(shot, clothes)), named = people.filter((p) => p.who);
    for (const p of named) {
      const box = { x: p.x + W, y: p.y + H, w: p.w, h: p.h }, old = this.seen.get(p.who), s = old || { who: p.who }, f = this.finders.find((g) => g.who === p.who);
      s.box = box; s.at = now;
      const inside = old?.sure && old.head.x > box.x - box.w * 0.25 && old.head.x < box.x + box.w * 1.25 && old.head.y > box.y - box.h * 0.2 && old.head.y < box.y + box.h * 0.5;
      if (!inside) { s.head = headFromBox(box); s.sure = false; f?.forget(); } // new, or the head was somebody else's
      this.seen.set(p.who, s);
    }
    this.zoom = people.length ? this.zoom : this.zoom === 1 ? 2 : 1; // nobody: look far, then near again
    this.nextLook = now + (!named.length ? SEARCH_MS : named.length >= rivals ? CALM_MS : RECHECK_MS);
  }
  follow(f, s, now) {
    let head = f.follow(this.still, s.box); const b = s.box;
    // Somebody standing close by may be found instead: outside this one's outline, or where another player already is.
    if (head && (head.x < b.x - b.w * 0.2 || head.x > b.x + b.w * 1.2 || [...this.seen.values()].some((o) => o !== s && Math.hypot(o.head.x - head.x, o.head.y - head.y) < head.size * 0.16))) { head = null; f.forget(); }
    if (!head) { if (s.sure && ++s.missing > 3) { s.sure = false; this.nextLook = 0; } return; }
    s.box = { ...s.box, x: s.box.x + (head.x - s.head.x), y: s.box.y + (head.y - s.head.y) }; // the outline goes along with the head
    s.head = head; s.sure = true; s.missing = 0; s.at = now;
  }
  onTarget(s) {
    if (!s) return false; const x = this.still.width / 2, y = this.still.height / 2, b = s.box, h = s.head, slack = this.still.width * 0.012;
    return (x > b.x + b.w * 0.12 - slack && x < b.x + b.w * 0.88 + slack && y > b.y - slack && y < b.y + b.h + slack) || Math.hypot(x - h.x, y - h.y) < h.size * 0.24;
  }
}
const off = (s, w) => Math.abs(s.head.x - w / 2);
