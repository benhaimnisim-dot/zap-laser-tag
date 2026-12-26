// A backup code: everything this phone remembers about the player, packed into one line of text.
const KEYS = ["zap-profile", "zap-arena", "zap-coins-found"], HEAD = { z: "ZAP1-", p: "ZAP0-" };
const to64 = (b) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const from64 = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
/** A short sum that notices a code which was cut or mistyped. */
export function sum(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
const object = (v) => !!v && typeof v === "object" && !Array.isArray(v), count = (v) => v === undefined || (Number.isFinite(v) && v >= 0 && v < 1e9);
/** Is this something the game could have written? A damaged save must never replace a good one. */
export const sound = (d) => object(d) && object(d["zap-profile"]) && object(d["zap-arena"]) && KEYS.every((k) => d[k] === undefined || object(d[k])) && count(d["zap-profile"].xp) && ["coins", "kills", "downs", "games", "wins"].every((k) => count(d["zap-arena"][k])) && ["owned", "up", "stats", "story", "trophies"].every((k) => d["zap-arena"][k] === undefined || object(d["zap-arena"][k])) && (d["zap-arena"].look == null || object(d["zap-arena"].look)) && (d["zap-arena"].clan == null || object(d["zap-arena"].clan)) && ["string", "undefined"].includes(typeof d["zap-profile"].name);

export function collect(store) { const d = {}; for (const k of KEYS) { const t = store.getItem(k); if (t) d[k] = JSON.parse(t); } return d; }
export async function pack(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data)), can = typeof CompressionStream === "function";
  const body = to64(can ? await through(bytes, new CompressionStream("deflate")) : bytes); return (can ? HEAD.z : HEAD.p) + body + "." + sum(body);
}
/** Throws "cut" for a damaged code and "old" where this phone cannot open it. */
export async function unpack(code) {
  const m = /ZAP([01])-([\w-]+)\.([a-z0-9]+)/.exec(String(code).replace(/\s+/g, "")); if (!m || sum(m[2]) !== m[3]) throw new Error("cut");
  if (m[1] === "1" && typeof DecompressionStream !== "function") throw new Error("old");
  let d; try { const b = from64(m[2]); d = JSON.parse(new TextDecoder().decode(m[1] === "1" ? await through(b, new DecompressionStream("deflate")) : b)); } catch { throw new Error("cut"); }
  if (!sound(d)) throw new Error("cut"); return d;
}
/** Puts it in place. What was here before is kept aside, so that one step back is always possible. */
export function restore(store, data) { store.setItem("zap-before-restore", JSON.stringify(collect(store))); for (const k of KEYS) if (data[k]) store.setItem(k, JSON.stringify(data[k])); }
