// Fingers, mouse and keys, turned into: move (x, y), look (dx, dy) and buttons.
export class Controls {
  constructor(root) {
    this.root = root; this.x = this.y = this.lookX = this.lookY = 0; this.fire = false; this.pressed = new Set(); this.keys = new Set(); this.touches = new Map(); this.stick = root.querySelector("#stick"); this.knob = root.querySelector("#knob"); this.off = [];
    const on = (el, type, fn, o) => { el.addEventListener(type, fn, o); this.off.push(() => el.removeEventListener(type, fn, o)); };
    on(root, "pointerdown", (e) => this.down(e)); on(window, "pointermove", (e) => this.move(e)); for (const t of ["pointerup", "pointercancel"]) on(window, t, (e) => this.up(e));
    on(root, "contextmenu", (e) => e.preventDefault()); on(root, "touchstart", (e) => { if (!e.target.closest("[data-tap]")) e.preventDefault(); }, { passive: false }); on(root, "touchmove", (e) => e.preventDefault(), { passive: false });
    on(window, "keydown", (e) => { if (e.repeat || !this.active) return; this.keys.add(e.code); const b = { Space: "jump", KeyR: "reload", KeyE: "shield", KeyQ: "zoom", KeyG: "nade", KeyC: "power", KeyV: "bike", Digit1: "gun0", Digit2: "gun1", Digit3: "gun2" }[e.code]; if (b) { this.pressed.add(b); e.preventDefault(); } });
    on(window, "keyup", (e) => this.keys.delete(e.code)); on(window, "blur", () => this.reset()); on(document, "visibilitychange", () => this.reset());
    on(document, "mousemove", (e) => { if (document.pointerLockElement === root) { this.lookX += e.movementX * 0.0024; this.lookY += e.movementY * 0.0024; } });
  }
  reset() { this.touches.clear(); this.keys.clear(); this.x = this.y = 0; this.fire = this.mouseFire = false; this.stick.classList.remove("on"); }
  down(e) {
    if (!this.active || e.target.closest("[data-tap]")) return;
    if (e.pointerType === "mouse") { if (document.pointerLockElement !== this.root) this.root.requestPointerLock?.()?.catch?.(() => {}); else if (e.button === 2) this.pressed.add("zoom"); else this.mouseFire = true; return; }
    const b = e.target.closest("[data-do]")?.dataset.do, t = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, kind: "look" };
    if (b === "fire") { t.kind = "fire"; this.fire = true; } else if (b) { this.pressed.add(b); t.kind = "look"; }
    else if (e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.3 && ![...this.touches.values()].some((q) => q.kind === "stick")) { t.kind = "stick"; this.stick.style.left = e.clientX + "px"; this.stick.style.top = e.clientY + "px"; this.stick.classList.add("on"); this.knob.style.transform = ""; }
    this.touches.set(e.pointerId, t);
  }
  move(e) {
    const t = this.touches.get(e.pointerId); if (!t) return;
    if (t.kind === "stick") {
      let dx = e.clientX - t.x0, dy = e.clientY - t.y0; const l = Math.hypot(dx, dy), R = 52;
      if (l > R) { t.x0 += dx * (1 - R / l); t.y0 += dy * (1 - R / l); dx *= R / l; dy *= R / l; this.stick.style.left = t.x0 + "px"; this.stick.style.top = t.y0 + "px"; }
      this.x = dx / R; this.y = -dy / R; this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    } else { const k = 0.0062 * (this.sense || 1), dx = e.clientX - t.x, dy = e.clientY - t.y, fast = 1 + Math.min(0.9, Math.hypot(dx, dy) / 26); this.lookX += dx * k * fast; this.lookY += dy * k * 0.8 * fast; }
    t.x = e.clientX; t.y = e.clientY;
  }
  up(e) {
    if (e.pointerType === "mouse") this.mouseFire = false;
    const t = this.touches.get(e.pointerId); if (!t) return; this.touches.delete(e.pointerId);
    if (t.kind === "stick") { this.x = this.y = 0; this.stick.classList.remove("on"); }
    if (t.kind === "fire") this.fire = [...this.touches.values()].some((q) => q.kind === "fire");
  }
  /** What the player wants right now. Looking and presses are handed over once. */
  read() {
    const k = (...c) => (c.some((q) => this.keys.has(q)) ? 1 : 0), x = this.x + k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"), y = this.y + k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"), l = Math.max(1, Math.hypot(x, y));
    const out = { x: x / l, y: y / l, lookX: this.lookX, lookY: this.lookY, fire: this.fire || !!this.mouseFire || this.keys.has("KeyF"), pressed: new Set(this.pressed) };
    this.lookX = this.lookY = 0; this.pressed.clear(); return out;
  }
  dispose() { this.off.forEach((f) => f()); document.exitPointerLock?.(); }
}
