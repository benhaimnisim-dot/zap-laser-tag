// Match rules, weapons and levels. No page, camera or network code here.
//
// Each phone is the judge of its own health: it records who hit it and how hard.
// Scores are added up from everyone's records, so lost or repeated messages
// cannot make the phones disagree for long.

export const RULES = { hp: 100, matchMs: 180000, countdownMs: 3600, downMs: 4000, shieldMs: 2000, knockoutPoints: 50, bountyPoints: 50, healHp: 20, healPoints: 10, healEveryMs: 5000, zombiesMin: 3, seats: 8 };

export const WEAPONS = {
  pulse: { name: "פולס", text: "מאוזן ומדויק", damage: 20, cooldownMs: 380, ammo: 10, reloadMs: 900, color: "#30f5e0", bolt: 1, muzzle: [0.374, 0.186] },
  storm: { name: "סופה", text: "לחיצה ארוכה יורה ברצף", damage: 13, cooldownMs: 200, ammo: 24, reloadMs: 1400, auto: true, color: "#ffa51f", bolt: 0.65, muzzle: [0.371, 0.183] },
  beam: { name: "קרן", text: "איטי, ופוגע חזק", damage: 50, cooldownMs: 1500, ammo: 4, reloadMs: 1500, color: "#ff3f6e", bolt: 1.9, muzzle: [0.357, 0.17] },
};
// Levels open looks only, so a new friend is never outgunned.
export const HEROES = {
  netz: { name: "נץ", text: "לוחם יער" }, akrav: { name: "עקרב", text: "סייר מדבר" },
  laila: { name: "לילה", text: "ראיית לילה", level: 2 }, ruach: { name: "רוח", text: "יחידת שלג", level: 4 },
  barzel: { name: "ברזל", text: "פורץ", level: 6 }, alfa: { name: "אלפא", text: "מפקד", level: 9 },
};
export const SKINS = { black: { name: "שחור" }, desert: { name: "מדבר", level: 3 }, forest: { name: "יער", level: 5 } };
const RANKS = ["טירון", "לוחם", "רב־טוראי", "סמל", "סמל ראשון", "סגן", "סרן", "רב־סרן", "סגן־אלוף", "אלוף־משנה", "תת־אלוף", "אלוף"];
export const rankOf = (level) => RANKS[Math.min(level, RANKS.length) - 1];

export const xpForLevel = (n) => 100 * n * (n - 1);
export function levelOf(xp) { let n = 1; while (xp >= xpForLevel(n + 1)) n++; return n; }

export const newStats = () => ({ hp: RULES.hp, from: {}, downs: 0, lastBy: null, downUntil: 0, shieldUntil: 0, healedAt: 0, acks: [], side: 0 });

export class Match {
  constructor(saved) {
    this.id = 0; this.startAt = 0; this.endAt = 0;
    this.roster = []; this.mode = "solo"; // solo, teams or zombies
    this.sides = {};                      // player id -> 0 or 1, fixed when the match starts. In zombies 1 is infected
    this.me = newStats();
    Object.assign(this, saved);
  }
  begin(id, startAt, endAt, { roster, mode, sides }, myId) {
    Object.assign(this, { id, startAt, endAt, roster, mode, sides, me: { ...newStats(), side: sides[myId] || 0 } });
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
  /** What one player did to me: [damage, knockouts, bonus points]. */
  record(by) { return (this.me.from[by] ||= [0, 0, 0]); }

  /** Applies one incoming hit. Returns "repeat", "ignored", "hit" or "down". */
  takeHit(shotId, matchId, by, damage, now, leading = false) {
    const me = this.me;
    if (matchId !== this.id || !this.roster.includes(by)) return "ignored";
    if (me.acks.some((a) => a.id === shotId)) return "repeat";
    this.tick(now);
    const counts = this.phase(now) === "play" && !this.isDown(now) && !this.isShielded(now);
    const dealt = counts ? Math.min(me.hp, Math.max(1, Math.min(50, Math.trunc(damage) || 0))) : 0;
    const down = counts && dealt === me.hp, bounty = down && leading;
    me.acks = [...me.acks, { id: shotId, dealt, down, bounty }].slice(-120);
    if (!counts) return "ignored";
    me.hp -= dealt;
    const record = this.record(by);
    record[0] += dealt;
    if (!down) return "hit";
    record[1]++; me.downs++; me.lastBy = by;
    if (bounty) record[2] += RULES.bountyPoints;
    if (this.mode === "zombies") me.side = 1;
    me.downUntil = now + RULES.downMs;
    me.shieldUntil = me.downUntil + RULES.shieldMs;
    return "down";
  }
  /** A teammate's beam. Returns true if it healed. */
  takeHeal(matchId, by, now) {
    const me = this.me;
    if (matchId !== this.id || this.phase(now) !== "play" || this.isDown(now) || me.hp >= RULES.hp || now - me.healedAt < RULES.healEveryMs) return false;
    me.healedAt = now;
    me.hp = Math.min(RULES.hp, me.hp + RULES.healHp);
    this.record(by)[2] += RULES.healPoints;
    return true;
  }
}

/** Points a player earned, from the records of everybody they met. */
export const scoreOf = (id, records) =>
  records.reduce((sum, from) => { const r = from?.[id]; return r ? sum + r[0] + r[1] * RULES.knockoutPoints + (r[2] || 0) : sum; }, 0);
