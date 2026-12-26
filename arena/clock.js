// The match clock. It is the phone's clock, except that a match played alone can be held still.
let behind = 0, since = 0;
export const now = () => (since || Date.now()) - behind;
export const held = () => !!since;
/** Stops the clock, or lets it go on from where it stood. */
export function hold(on) { if (on === !!since) return; if (on) since = Date.now(); else { behind += Date.now() - since; since = 0; } }
/** Back to the phone's own clock. Call between matches, never during one. */
export function reset() { behind = since = 0; }
