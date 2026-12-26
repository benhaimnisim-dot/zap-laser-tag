// The first minute: teaches one finger movement at a time, and moves on once the player has done it.
const STEPS = [
  { text: "גוררים אצבע בצד שמאל כדי ללכת", hand: "left", done: (c) => c.walked > 5 },
  { text: "גוררים אצבע בצד ימין כדי להסתכל מסביב", hand: "right", done: (c) => c.turned > 1.6 },
  { text: "מכוונים למטרה ויורים בכפתור הגדול", button: "fire", aim: true, done: (c) => c.b.room.fight.hits - c.base.hits >= 2 },
  { text: "זורקים רימון", button: "nade", done: (c) => (c.b.thrown || 0) > c.base.thrown },
  { text: "מרימים מגן. הוא סופג פגיעות לכמה שניות", button: "shield", done: (c) => c.b.shieldReady > c.base.shield },
  { text: "הכפה היא המכה המיוחדת של היצור. עכשיו היא טעונה, לוחצים!", button: "power", charge: true, done: (c) => c.pressed.power },
];
export const LESSON_COINS = 30;

export class Coach {
  /** box: the words on the screen. pad: finds a button by name. over(finished): called once. */
  constructor(battle, box, pad, over) { this.b = battle; this.box = box; this.pad = pad; this.over = over; this.at = -1; this.last = null; pad("power").addEventListener("pointerdown", (this.tap = () => { this.pressed.power = true; })); this.next(); }
  next() {
    this.mark(false); this.at++; const s = STEPS[this.at], b = this.b; this.walked = this.turned = 0; this.pressed = {}; this.base = { hits: b.room.fight.hits, thrown: b.thrown || 0, shield: b.shieldReady };
    b.hint = null; if (!s) { this.end(true); return; } if (s.charge) b.me.charge = 1; if (s.button === "nade") b.me.nades = Math.max(1, b.me.nades);
    this.box.hidden = false; this.box.dataset.hand = s.hand || ""; this.box.firstElementChild.textContent = s.text; this.mark(true);
  }
  mark(on) { const s = STEPS[this.at]; if (s?.button) this.pad(s.button).classList.toggle("hint", on); }
  /** Called while playing. */
  step() {
    const s = STEPS[this.at], b = this.b, me = b.me; if (!s || b.now < b.startAt) return; const p = this.last; this.last = { x: me.x, z: me.z, yaw: b.view.yaw };
    if (p) { const d = Math.hypot(me.x - p.x, me.z - p.z); if (d < 3) this.walked += d; this.turned += Math.abs(Math.atan2(Math.sin(b.view.yaw - p.yaw), Math.cos(b.view.yaw - p.yaw))); }
    if (s.aim) { let best = null, n = 1e9; for (const t of b.targets || []) if (!t.back) { const d = Math.hypot(t.x - me.x, t.z - me.z); if (d < n) { n = d; best = t; } } b.hint = best && { x: best.x, y: best.y + 0.9, z: best.z, text: "מטרה" }; }
    if (s.done(this)) { b.sound("ready"); this.next(); }
  }
  end(finished) { if (this.gone) return; this.gone = true; this.mark(false); this.pad("power").removeEventListener("pointerdown", this.tap); this.b.hint = null; this.box.hidden = true; this.over(finished); }
}
