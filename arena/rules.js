// Arena weapons, gear, prices and health rules. No page code here.
export const MATCH = { ms: 240000, countdownMs: 4000, respawnMs: 3500, safeMs: 1800, seats: 8, baseHp: 100 };

export const GUNS = {
  pulse: { name: "פולס", text: "מאוזן", price: 0, damage: 17, cooldown: 230, spread: 0.011, ammo: 14, reload: 1200, range: 90, color: 0x30f5e0, kick: 1 },
  storm: { name: "סופה", text: "יורה ברצף מהיר", price: 300, damage: 9, cooldown: 90, spread: 0.032, ammo: 36, reload: 1700, range: 70, color: 0xffa51f, kick: 0.6 },
  burst: { name: "רסס", text: "קטלני מקרוב", price: 400, damage: 9, pellets: 8, cooldown: 850, spread: 0.075, ammo: 6, reload: 1600, range: 24, color: 0x9dff4a, kick: 2 },
  beam: { name: "קרן", text: "מדויק לרחוק", price: 700, damage: 60, cooldown: 1200, spread: 0, ammo: 4, reload: 1900, range: 200, color: 0xff3f6e, kick: 2.2, zoom: true },
  boom: { name: "בזוקה", text: "כדור אנרגיה שמתפוצץ", price: 1000, damage: 70, splash: 3.4, speed: 30, cooldown: 1200, spread: 0, ammo: 3, reload: 2200, range: 120, color: 0xb07bff, kick: 2.4 },
};
export const GUN_IDS = Object.keys(GUNS);
export const BEASTS = {
  kerach: { name: "קרח", text: "יליד הסופות, קר ומדויק", glow: 0x58c8ff }, gachal: { name: "גחל", text: "נולד מהאש, לא נסוג", glow: 0xff6a1f }, tzel: { name: "צל", text: "רואים אותו רק כשמאוחר", glow: 0xb06bff },
  chol: { name: "חול", text: "צייד מדבר מהיר עין", glow: 0xffc23a }, yaar: { name: "יער", text: "שקט, סבלני, ענק", glow: 0x8dff5a }, barak: { name: "ברק", text: "פס כסף שחולף ביעף", glow: 0x35f5dc },
};
/** Capture the flag: how close is a touch, and when a fallen flag goes home by itself. */
export const FLAG = { goal: 3, back: 15000, touch: 1.5, base: 2, slow: 0.92 };
export const newFlags = (bases) => bases.map(([x, y, z]) => ({ at: "base", by: null, x, y, z, since: 0 }));
/** One look at the field by the host. men: [{ id, team, x, y, z, up }]. Changes game { flags, caps, takes }; returns true when something happened. */
export function stepFlags(game, bases, men, now) {
  let news = false; const near = (m, p, r) => Math.hypot(m.x - p.x, m.z - p.z) < r && Math.abs(m.y - p.y) < 1.8;
  game.flags.forEach((f, team) => {
    const set = (at, by, p) => { Object.assign(f, { at, by, x: p.x, y: p.y, z: p.z, since: now }); news = true; }, home = { x: bases[team][0], y: bases[team][1], z: bases[team][2] };
    if (f.at === "carried") {
      const m = men.find((q) => q.id === f.by); if (!m) return set("down", null, f); f.x = m.x; f.y = m.y; f.z = m.z;
      if (!m.up) return set("down", null, { x: m.x, y: m.floor ?? m.y, z: m.z });
      const [x, y, z] = bases[m.team]; if (near(m, { x, y, z }, FLAG.base)) { game.caps[m.team]++; game.takes[m.id] = (game.takes[m.id] || 0) + 1; set("base", null, home); }
      return;
    }
    if (f.at === "down" && now - f.since > FLAG.back) return set("base", null, home);
    const m = men.find((q) => q.up && near(q, f, FLAG.touch) && (q.team !== team || f.at === "down") && !game.flags.some((o) => o.by === q.id)); if (!m) return;
    if (m.team === team) set("base", null, home); else set("carried", m.id, m);
  });
  return news;
}
/** Colours for the light of every gun. */
export const PAINTS = {
  none: { name: "צבע מקורי", price: 0 }, ice: { name: "קרח", price: 150, color: 0x7fdcff }, lime: { name: "ליים", price: 150, color: 0xb6ff3d }, rose: { name: "ורוד", price: 250, color: 0xff5fb8 }, violet: { name: "סגול", price: 350, color: 0x9a6bff }, sun: { name: "שמש", price: 600, color: 0xffd23d }, white: { name: "אור לבן", prize: "elite", color: 0xffffff }, core: { name: "אור הליבה", prize: "tale1", color: 0x2ff5e0 },
};
export const BIKES = {
  street: { name: "רחוב", price: 0, color: 0x9b2f2a, glow: 0xffb52e, way: "street" }, dune: { name: "דיונה", price: 300, color: 0xd9a441, glow: 0xfff0c0, way: "off" }, chopper: { name: "צ׳ופר", price: 500, color: 0x23262b, glow: 0xff6a1f, way: "long" },
  neon: { name: "ניאון", price: 800, color: 0x173a4a, glow: 0x35f5dc, way: "street" }, ghost: { name: "רוח", price: 1100, color: 0xd9dde0, glow: 0x9a6bff, way: "long" }, champ: { name: "אלוף המרוצים", prize: "racer", color: 0xd8a21f, glow: 0xfff3b0, way: "street" }, night: { name: "רוכב הלילה", prize: "tale3", color: 0x14161c, glow: 0x2ff5e0, way: "long" },
};
export const NITRO_MS = 2200;
/** What a hit can leave behind, besides damage. */
export const FX = { freeze: 1, blind: 2 };
/** One special power for each creature. */
export const POWERS = {
  kerach: { name: "סופת קרח", text: "מקפיאה ומאטה את כל מי שקרוב", way: "nova", damage: 35, reach: 7, fx: FX.freeze, color: 0x7fdcff, sound: "freeze" },
  gachal: { name: "גל להבה", text: "פוגע חזק בכל מי שסביבך", way: "nova", damage: 70, reach: 6.5, color: 0xff6a1f, sound: "explode" },
  tzel: { name: "זינוק צל", text: "חותך קדימה ואז נעלם לרגע", way: "dash", damage: 60, reach: 1.7, color: 0xb06bff, sound: "dash" },
  chol: { name: "סופת חול", text: "מסנוורת את כל מי שקרוב", way: "nova", damage: 30, reach: 9, fx: FX.blind, color: 0xffc23a, sound: "dash" },
  yaar: { name: "נחיתת ענק", text: "קופץ גבוה ומרעיד את האדמה", way: "leap", damage: 75, reach: 6.5, color: 0x8dff5a, sound: "explode" },
  barak: { name: "מכת ברק", text: "ברקים בשלושת היריבים הקרובים", way: "bolts", damage: 45, reach: 22, color: 0x35f5dc, sound: "zap" },
};
export const POWER_MS = 40000;            // a full charge without hitting anybody; hits make it quicker
export const HEALS = { health: 50, syringe: 30 };
export const NADES = { start: 2, max: 4, pack: 2 }, NADE_MS = 1700;
/** Explosions: the bazooka's and the grenade's. */
export const BLASTS = [{ color: GUNS.boom.color, splash: GUNS.boom.splash, damage: GUNS.boom.damage }, { color: 0xffd23d, splash: 4.2, damage: 80 }];
export const HATS = {
  none: { name: "בלי כובע", price: 0 }, cap: { name: "מצחייה", price: 80 }, bandana: { name: "בנדנה", price: 120 }, beret: { name: "כומתה", price: 150 }, boonie: { name: "כובע רחב", price: 200 },
  helmet: { name: "קסדה", price: 300 }, samurai: { name: "קסדת סמוראי", price: 600 }, halo: { name: "הילה", price: 800 }, crown: { name: "כתר", price: 1200 },
  headset: { name: "אוזניות", price: 220 }, spikes: { name: "קוצים", price: 380 }, wizard: { name: "כובע קוסם", price: 550 }, horn: { name: "קסדת הצייד", prize: "hunter" }, king: { name: "כתר הגבעה", prize: "king" }, core: { name: "כתר הליבה", prize: "tale4" },
};
export const MASKS = {
  none: { name: "בלי מסכה", price: 0 }, half: { name: "מסכת צללים", price: 0 }, gas: { name: "מסכת אוויר", price: 180 }, visor: { name: "משקף", price: 300 },
  nvg: { name: "ראיית לילה", price: 450 }, skull: { name: "גולגולת", price: 650 }, oni: { name: "מסכת קרב", price: 900 },
  hockey: { name: "מסכת שער", price: 260 }, robot: { name: "פני רובוט", price: 750 }, giant: { name: "פני הענק", prize: "giant" },
};
export const CAPES = {
  none: { name: "בלי גלימה", price: 0 }, red: { name: "גלימה אדומה", price: 150, color: 0xb3261e }, camo: { name: "גלימת הסוואה", price: 250, color: 0x5d6a3c },
  black: { name: "גלימת לילה", price: 400, color: 0x17181d, trim: 0x46b8ff }, ember: { name: "גלימת להבה", price: 700, color: 0x3a0d08, trim: 0xff6a1f }, gold: { name: "גלימת זהב", price: 1300, color: 0xc9962c, trim: 0xfff0b0 },
  forest: { name: "גלימת יער", price: 300, color: 0x1f4a2a, trim: 0x8dff5a }, royal: { name: "גלימה מלכותית", price: 900, color: 0x3b1a5e, trim: 0xe3b23c }, thief: { name: "גלימת גנב הדגלים", prize: "thief", color: 0x1a2a4a, trim: 0xff5a4a }, clan: { name: "גלימת הקלאן", prize: "loyal", color: 0xe9e0c6, trim: 0xffb52e }, shade: { name: "גלימת המחתרת", prize: "tale2", color: 0x14181d, trim: 0x2ff5e0 }, legend: { name: "גלימת האגדה", prize: "legend", color: 0xf4efe2, trim: 0x2ff5e0 },
};
export const SHIELDS = {
  light: { name: "מגן קל", text: "סופג 30 נזק", price: 0, absorb: 30, wait: 16000, color: 0x30f5e0 },
  heavy: { name: "מגן כבד", text: "סופג 50 נזק", price: 500, absorb: 50, wait: 16000, color: 0x5aa0ff },
  titan: { name: "מגן טיטאן", text: "סופג 80 נזק", price: 1200, absorb: 80, wait: 18000, color: 0xffb52e },
};
export const SHIELD_MS = 5000;
export const UPGRADES = {
  hp: { name: "חיים", text: "עוד 5 חיים בכל רמה" }, speed: { name: "מהירות", text: "עוד 2% מהירות בכל רמה" }, reload: { name: "טעינה", text: "טעינה מהירה ב-5% בכל רמה" },
};
export const UPGRADE_PRICES = [150, 300, 500, 800, 1200];
export const maxHpFor = (level) => MATCH.baseHp + 5 * Math.max(0, Math.min(UPGRADE_PRICES.length, level | 0));
export const coinsFor = (kills, won) => 40 + 15 * kills + (won ? 60 : 0);

const num = (v, max) => Math.max(0, Math.min(max, Math.trunc(+v) || 0));

/** The guns one player carries: their own, which never runs out, and up to two found ones. */
export class Arsenal {
  constructor(main) { this.list = [{ id: main, ammo: GUNS[main].ammo, left: Infinity }]; this.at = 0; }
  get held() { return this.list[this.at]; }
  /** Returns "new", "more" (already had one) or "full" (own gun in hand and no room; a found gun in hand is traded). */
  add(id) {
    const clip = GUNS[id].ammo, have = this.list.findIndex((g) => g.id === id);
    if (have === 0) return "full";
    if (have > 0) { const g = this.list[have], top = clip * 3; if (g.left >= top) return "full"; g.left = Math.min(top, g.left + clip * 2); return "more"; }
    const gun = { id, ammo: clip, left: clip * 2 };
    if (this.list.length < 3) this.at = this.list.push(gun) - 1; else if (this.at > 0) this.list[this.at] = gun; else return "full";
    return "new";
  }
  pick(i) { if (!this.list[i] || i === this.at) return false; this.at = i; return true; }
  /** Fills the gun in hand from what is left. */
  fill() { const g = this.held, n = Math.min(GUNS[g.id].ammo - g.ammo, g.left); g.ammo += n; g.left -= n; }
  /** An empty found gun is dropped. Returns true when that happened. */
  drop() { const g = this.held; if (g.ammo > 0 || g.left > 0) return false; this.list.splice(this.at, 1); this.at = 0; return true; }
}

/** Health of one fighter, kept by the phone that owns them (the host's phone for computer players). */
export class Fighter {
  constructor(maxHp = MATCH.baseHp, saved) {
    this.maxHp = maxHp; this.hp = maxHp; this.absorb = 0; this.shieldEnd = 0;
    this.from = {}; this.downs = 0; this.lastBy = null; this.downUntil = 0; this.safeUntil = 0; this.acks = [];
    this.shots = 0; this.hits = 0;
    Object.assign(this, saved);
  }
  isDown(now) { return now < this.downUntil; }
  shield(now, amount) { this.absorb = amount; this.shieldEnd = now + SHIELD_MS; }
  shielded(now) { return this.absorb > 0 && now < this.shieldEnd; }
  /** Returns true at the moment a fallen fighter is back. */
  tick(now) {
    if (this.hp > 0 || this.isDown(now)) return false;
    this.hp = this.maxHp; this.safeUntil = now + MATCH.safeMs; this.absorb = 0;
    return true;
  }
  /** Returns "repeat", "ignored", "blocked", "hit" or "down". */
  takeHit(id, by, damage, now) {
    if (this.acks.some((a) => a[0] === id)) return "repeat";
    const live = this.hp > 0 && !this.isDown(now) && now >= this.safeUntil;
    let dmg = live ? Math.max(1, num(damage, 90)) : 0, blocked = 0;
    if (dmg && this.shielded(now)) { blocked = Math.min(dmg, this.absorb); this.absorb -= blocked; dmg -= blocked; }
    const dealt = Math.min(this.hp, dmg), down = dealt > 0 && dealt === this.hp;
    this.acks = [...this.acks, [id, dealt, down ? 1 : 0]].slice(-150);
    if (!live) return "ignored";
    this.hp -= dealt;
    const r = (this.from[by] ||= [0, 0]);
    r[0] += dealt;
    if (!down) return dealt ? "hit" : "blocked";
    r[1]++; this.downs++; this.lastBy = by; this.downUntil = now + MATCH.respawnMs;
    return "down";
  }
  heal(amount) { if (this.hp <= 0 || this.hp >= this.maxHp) return false; this.hp = Math.min(this.maxHp, this.hp + amount); return true; }
  summary() { return { hp: this.hp, max: this.maxHp, from: this.from, downs: this.downs, by: this.lastBy, acks: this.acks.slice(-24), shots: this.shots, hits: this.hits }; }
}
export function cleanSummary(s) {
  const from = {};
  for (const [id, r] of Object.entries(s?.from || {}).slice(0, 16)) from[id] = [num(r?.[0], 99999), num(r?.[1], 999)];
  return { hp: num(s?.hp, 900), max: num(s?.max, 900) || 100, from, downs: num(s?.downs, 999), by: s?.by ?? null, acks: Array.isArray(s?.acks) ? s.acks.slice(-24) : [], shots: num(s?.shots, 1e5), hits: num(s?.hits, 1e5) };
}
/** One line per fighter, best first. fights: Map of id to health record. */
export function table(roster, fights) {
  const all = [...fights.values()];
  return roster.map((r) => {
    const f = fights.get(r.id), sum = (i) => all.reduce((n, o) => n + (o?.from?.[r.id]?.[i] || 0), 0);
    return { ...r, kills: sum(1), damage: sum(0), downs: f?.downs || 0, accuracy: f?.shots ? Math.min(100, Math.round((f.hits / f.shots) * 100)) : 0 };
  }).sort((a, b) => b.kills - a.kills || b.damage - a.damage || a.downs - b.downs);
}
