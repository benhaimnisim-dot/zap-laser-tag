// Works out which player each person in the picture is, by comparing clothes over several frames.
import { playerGap, STRANGER } from "./look.js?v=10";

const FORGET_MS = 900, NEW_FRAME = 0.4;
const overlap = (a, b) => {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (x <= 0 || y <= 0) return 0;
  return (x * y) / (a.w * a.h + b.w * b.h - x * y);
};

export class Tracker {
  tracks = []; count = 0;
  /** candidates: Map of player id to scanned views. Adds `key` and `who` (an id, or null) to each person. */
  update(people, candidates, now) {
    this.tracks = this.tracks.filter((t) => now - t.at < FORGET_MS);
    const free = new Set(this.tracks);
    for (const p of people) {
      let best = null, most = 0.2;
      for (const t of free) { const o = overlap(t.box, p); if (o > most) { most = o; best = t; } }
      const t = best || { key: ++this.count, gaps: new Map() };
      if (best) free.delete(best); else this.tracks.push(t);
      t.box = p; t.at = now;
      if (p.look) for (const [id, views] of candidates) {
        const gap = playerGap(views, p.look), old = t.gaps.get(id);
        t.gaps.set(id, old === undefined ? gap : old + (gap - old) * NEW_FRAME);
      }
      p.key = t.key; p.gaps = t.gaps; p.who = null;
    }
    // Closest pairs first, and nobody can be in two places at once.
    const pairs = people.flatMap((p) => [...p.gaps].filter(([id]) => candidates.has(id)).map(([id, gap]) => ({ p, id, gap })));
    const taken = new Set();
    for (const { p, id, gap } of pairs.sort((a, b) => a.gap - b.gap)) {
      if (gap > STRANGER || p.who || taken.has(id)) continue;
      p.who = id; taken.add(id);
    }
    return people;
  }
}
