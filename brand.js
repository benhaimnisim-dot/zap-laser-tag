// Ends the opening: waits until the name has been seen, then lets it fly to its place.
const box = document.getElementById("brand"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Resolves once the opening has played, or at a touch. A friend who came by a code waits less. */
export const opened = new Promise((go) => { if (!box) return go(); setTimeout(go, Math.max(0, (location.hash ? 900 : 1700) - performance.now())); box.addEventListener("pointerdown", go, { once: true }); });
/** Moves the name onto `slot` and calls done when it stands there. With no slot it only fades. */
export function settle(slot, done = () => {}) {
  if (!box?.isConnected) return done(); const zap = box.firstElementChild, a = zap.getBoundingClientRect(), b = slot?.getBoundingClientRect(); document.body.classList.add("fresh"); setTimeout(() => document.body.classList.remove("fresh"), 1200); box.classList.add("off");
  if (b?.width) zap.style.transform = `translate(${b.x - a.x}px,${b.y - a.y}px) scale(${b.width / a.width})`; else zap.style.opacity = 0;
  setTimeout(() => { done(); requestAnimationFrame(() => requestAnimationFrame(() => box.remove())); }, calm ? 0 : 640);
}
