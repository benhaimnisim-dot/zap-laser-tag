// The ways to play, and their rules as plain numbers. The host's phone runs the step functions. No drawing here.
import { FLAG } from "./rules.js?v=12";

export const MODES = {
  team: { name: "קבוצות", text: "הקבוצה עם הכי הרבה חיסולים מנצחת.", team: true, bots: 3 },
  flag: { name: "דגלים", text: "לוקחים את הדגל שלהם ומביאים אותו לבסיס שלכם. שלושה דגלים מנצחים.", team: true, bots: 5 },
  hill: { name: "הגבעה", text: "מחזיקים את העיגול המואר כדי לצבור נקודות. הוא זז כל 35 שניות.", team: true, bots: 5 },
  waves: { name: "גלים", text: "כולם יחד נגד שישה גלים של יצורים. באחרון מחכה ענק.", team: true, together: true, bots: 5, ms: 420000 },
  race: { name: "מרוץ אופנועים", text: "שלוש הקפות בעמק, דרך השערים. מותר לירות ולנגוח.", map: "valley", bots: 5, ms: 300000 },
  gun: { name: "מרוץ נשקים", text: "כל שני חיסולים מביאים נשק חדש. עשרה חיסולים מנצחים.", bots: 4 },
  story: { name: "סיפור", text: "", team: true, together: true, hidden: true, bots: 0, ms: 1200000 },
  ffa: { name: "כל אחד לבד", text: "מי שמפיל הכי הרבה מנצח.", bots: 3 },
};
export const cleanMode = (m) => (Object.hasOwn(MODES, m) && !MODES[m].hidden ? m : "ffa");

// ---------- the hill ----------
export const HILL = { goal: 90, stay: 35000, r: 4.5 };
/** Three places for the circle, the same on every phone. */
export function hillsOf(map, rand) {
  const w = map.world, out = [], [sx, sz] = map.spawns[0][0];
  for (let i = 0; i < 400 && out.length < 3; i++) {
    const [x, z] = w.randomOpen(rand); if (Math.hypot(x, z) > w.half * 0.62 || out.some(([a, , b]) => Math.hypot(a - x, b - z) < 12)) continue;
    let free = 0; for (let k = 0; k < 12; k++) { const a = k * 0.5236, r = k % 2 ? 3 : 1.7, c = w.cellOf(x + Math.cos(a) * r, z + Math.sin(a) * r); free += w.open[c]; }
    if (free < (i < 250 ? 11 : 8) || !w.path(sx, sz, x, z).length) continue;
    out.push([x, w.floor(x, z, w.height(x, z) + 0.5), z]);
  }
  return out.length ? out : [[sx, w.height(sx, sz), sz]];
}
/** game: { zone: { at, since, owner }, caps, takes }. owner is a side, -1 for nobody, 2 when both are inside. */
export function stepHill(game, spots, men, now, dt) {
  const q = (game.zone ||= { at: 0, since: now, owner: -1 }); let news = false;
  if (now - q.since > HILL.stay && spots.length > 1) { q.at = (q.at + 1) % spots.length; q.since = now; q.owner = -1; news = true; }
  const [x, y, z] = spots[q.at], inside = men.filter((m) => m.up && Math.hypot(m.x - x, m.z - z) < HILL.r && Math.abs(m.y - y) < 2.5), sides = [0, 1].map((t) => inside.some((m) => m.team === t));
  const owner = sides[0] && sides[1] ? 2 : sides[0] ? 0 : sides[1] ? 1 : -1; if (owner !== q.owner) { q.owner = owner; news = true; }
  if (owner === 0 || owner === 1) { game.caps[owner] = Math.min(HILL.goal, game.caps[owner] + dt); for (const m of inside) game.takes[m.id] = (game.takes[m.id] || 0) + dt; }
  return news;
}

// ---------- the race ----------
export const RACE = { laps: 3, r: 7, wait: 25000 };
export const GATES = [[0, 30], [-28, 34], [-46, 16], [-46, -12], [-32, -40], [2, -46], [34, -28], [44, 0], [34, 26]];
/** Counts gates passed in game.takes, and who finished, in order, in game.done. */
export function stepRace(game, gates, men, now) {
  const all = gates.length * RACE.laps; let news = false; game.done ||= [];
  for (const m of men) {
    const n = game.takes[m.id] || 0; if (n >= all || !m.up) continue; const [x, , z] = gates[n % gates.length];
    if (Math.hypot(m.x - x, m.z - z) < RACE.r) { game.takes[m.id] = n + 1; news = true; if (n + 1 === all) { game.done.push(m.id); game.firstAt ||= now; } }
  }
  return news;
}

// ---------- waves ----------
export const WAVES = { last: 6, pause: 4500 };
export const waveSize = (n, people) => Math.round((3 + n) * (0.65 + 0.35 * people));
export const livesFor = (people) => 4 + 2 * people;
/** Which wave it is after so many fallen creatures. n is above WAVES.last when all are beaten. */
export function waveOf(downs, people) {
  for (let n = 1; n <= WAVES.last; n++) { const need = waveSize(n, people); if (downs < need) return { n, need, got: downs }; downs -= need; }
  return { n: WAVES.last + 1, need: 0, got: 0 };
}
export const crowdOf = (n) => Math.min(7, 2 + n);

// ---------- the gun race ----------
export const LADDER = { guns: ["pulse", "storm", "burst", "beam", "boom"], each: 2 };
export const ladderGoal = LADDER.guns.length * LADDER.each;
export const rungOf = (kills) => Math.min(LADDER.guns.length - 1, Math.floor(kills / LADDER.each));

/** Has somebody already won? rows: the score table. */
export function decided(mode, host, rows, now, people) {
  if (mode === "story") return !!host.story;
  if (mode === "flag") return Math.max(...host.caps) >= FLAG.goal;
  if (mode === "hill") return Math.max(...host.caps) >= HILL.goal;
  if (mode === "gun") return rows.some((r) => r.kills >= ladderGoal);
  if (mode === "race") return !!host.done?.length && (people.every((id) => host.done.includes(id)) || now - host.firstAt > RACE.wait);
  if (mode === "waves") return host.wave > WAVES.last || host.lives <= 0;
  return false;
}
/** Best first, by what counts in this mode. */
export function order(mode, host, rows) {
  const list = rows.map((r) => ({ ...r, points: Math.floor(host?.takes?.[r.id] || 0) }));
  if (mode === "race") { const at = (r) => { const i = host.done?.indexOf(r.id) ?? -1; return i < 0 ? 99 : i; }; list.sort((a, b) => at(a) - at(b) || b.points - a.points); }
  if (mode === "waves" || mode === "story") return list.filter((r) => !r.bot);
  return list;
}
/** Who won: { sum, won, tie } as seen by one player. */
export function resultFor(mode, host, rows, id, team) {
  if (mode === "story") return { won: host.story === "won", tie: false };
  if (mode === "waves") return { won: host.wave > WAVES.last, tie: false };
  if (MODES[mode].team) { const sum = mode === "flag" || mode === "hill" ? host.caps.map((v) => Math.floor(v)) : [0, 1].map((t) => rows.filter((r) => r.team === t).reduce((n, r) => n + r.kills, 0)); return { sum, won: sum[team] > sum[1 - team], tie: sum[0] === sum[1] }; }
  return { won: rows[0]?.id === id && (rows[0].kills > 0 || rows[0].points > 0), tie: false };
}
