// Match rules. No page, camera or network code here, so it can be tested on its own.
//
// Each phone is the judge of its own lives: it counts the hits it took, and the
// score is worked out from the other side's counts. Lost or repeated messages
// therefore cannot make the two phones disagree for long.

export const RULES = {
  lives: 5, matchMs: 180000, countdownMs: 3600, downMs: 4000, shieldMs: 2000,
  hitPoints: 10, knockoutPoints: 50, ammo: 10, cooldownMs: 380, reloadMs: 900,
};

export function newStats() {
  return { lives: RULES.lives, taken: 0, downs: 0, downUntil: 0, shieldUntil: 0, acks: [] };
}

export class Match {
  constructor(saved) {
    this.id = 0; this.startAt = 0; this.endAt = 0;
    this.me = newStats();
    Object.assign(this, saved);
  }
  begin(id, startAt, endAt) {
    this.id = id; this.startAt = startAt; this.endAt = endAt;
    this.me = newStats();
  }
  phase(now) {
    if (!this.id) return "none";
    return now < this.startAt ? "countdown" : now < this.endAt ? "play" : "over";
  }
  isDown(now) { return now < this.me.downUntil; }
  isShielded(now) { return !this.isDown(now) && now < this.me.shieldUntil; }

  /** Returns true when a knocked-out player has just come back. */
  tick(now) {
    if (this.me.lives === 0 && !this.isDown(now)) { this.me.lives = RULES.lives; return true; }
    return false;
  }
  /** Applies one incoming hit. Returns "repeat", "ignored", "hit" or "down". */
  takeHit(shotId, matchId, now) {
    const me = this.me;
    if (matchId !== this.id) return "ignored";
    if (me.acks.some((a) => a.id === shotId)) return "repeat";
    this.tick(now);
    const counts = this.phase(now) === "play" && !this.isDown(now) && !this.isShielded(now);
    me.acks = [...me.acks, { id: shotId, counts }].slice(-12);
    if (!counts) return "ignored";
    me.lives--; me.taken++;
    if (me.lives > 0) return "hit";
    me.downs++;
    me.downUntil = now + RULES.downMs;
    me.shieldUntil = me.downUntil + RULES.shieldMs;
    return "down";
  }
}

export const scoreFrom = (other) =>
  other ? (other.taken || 0) * RULES.hitPoints + (other.downs || 0) * RULES.knockoutPoints : 0;
