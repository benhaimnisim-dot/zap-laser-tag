// Match rules, weapons and levels. No page, camera or network code here.
//
// Each phone is the judge of its own health: it records who hit it and how hard.
// Scores are added up from everyone's records, so lost or repeated messages
// cannot make the phones disagree for long.

export const RULES = { hp: 100, matchMs: 180000, countdownMs: 3600, downMs: 4000, shieldMs: 2000, knockoutPoints: 50, seats: 8 };

export const WEAPONS = {
  pulse: { name: "פולס", text: "מאוזן ומדויק", level: 1, damage: 20, cooldownMs: 380, ammo: 10, reloadMs: 900, color: "#30f5e0", bolt: 1, muzzle: [0.374, 0.186] },
  storm: { name: "סופה", text: "לחיצה ארוכה יורה ברצף", level: 2, damage: 10, cooldownMs: 200, ammo: 24, reloadMs: 1300, auto: true, color: "#ffa51f", bolt: 0.65, muzzle: [0.371, 0.183] },
  beam: { name: "קרן", text: "איטי, ופוגע חזק", level: 4, damage: 50, cooldownMs: 1100, ammo: 4, reloadMs: 1500, color: "#ff3f6e", bolt: 1.9, muzzle: [0.357, 0.17] },
};
export const HEROES = {
  barak: { name: "ברק", level: 1 }, lehava: { name: "להבה", level: 1 }, tzel: { name: "צל", level: 2 },
  kerah: { name: "קרח", level: 3 }, raam: { name: "רעם", level: 5 }, nova: { name: "נובה", level: 7 },
};

export const xpForLevel = (n) => 100 * n * (n - 1);
export function levelOf(xp) { let n = 1; while (xp >= xpForLevel(n + 1)) n++; return n; }

export const newStats = () => ({ hp: RULES.hp, from: {}, downs: 0, lastBy: null, downUntil: 0, shieldUntil: 0, acks: [] });

export class Match {
  constructor(saved) {
    this.id = 0; this.startAt = 0; this.endAt = 0; this.roster = []; this.teams = false;
    this.me = newStats();
    Object.assign(this, saved);
  }
  begin(id, startAt, endAt, roster, teams) {
    Object.assign(this, { id, startAt, endAt, roster, teams, me: newStats() });
  }
  phase(now) {
    if (!this.id) return "none";
    return now < this.startAt ? "countdown" : now < this.endAt ? "play" : "over";
  }
  isDown(now) { return now < this.me.downUntil; }
  isShielded(now) { return !this.isDown(now) && now < this.me.shieldUntil; }

  /** Returns true when a knocked-out player has just come back. */
  tick(now) {
    if (this.me.hp === 0 && !this.isDown(now)) { this.me.hp = RULES.hp; return true; }
    return false;
  }
  /** Applies one incoming hit. Returns "repeat", "ignored", "hit" or "down". */
  takeHit(shotId, matchId, by, damage, now) {
    const me = this.me;
    if (matchId !== this.id || !this.roster.includes(by)) return "ignored";
    if (me.acks.some((a) => a.id === shotId)) return "repeat";
    this.tick(now);
    const counts = this.phase(now) === "play" && !this.isDown(now) && !this.isShielded(now);
    const dealt = counts ? Math.min(me.hp, Math.max(1, Math.min(50, Math.trunc(damage) || 0))) : 0;
    me.acks = [...me.acks, { id: shotId, dealt, down: counts && dealt === me.hp }].slice(-24);
    if (!counts) return "ignored";
    me.hp -= dealt;
    const record = (me.from[by] ||= [0, 0]);
    record[0] += dealt;
    if (me.hp > 0) return "hit";
    record[1]++; me.downs++; me.lastBy = by;
    me.downUntil = now + RULES.downMs;
    me.shieldUntil = me.downUntil + RULES.shieldMs;
    return "down";
  }
}

/** Points a player earned, from the records of everybody they may have hit. */
export const scoreOf = (id, records) =>
  records.reduce((sum, from) => sum + (from?.[id]?.[0] || 0) + (from?.[id]?.[1] || 0) * RULES.knockoutPoints, 0);
