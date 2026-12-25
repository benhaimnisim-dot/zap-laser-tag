// The shape of the beach island, for the ground, the water and the animals.
const SLOPE = 0.08, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Metres from the waterline, more than zero on land. The water's shader holds the same sum. */
export function inland(x, z) {
  const a = Math.atan2(z, x), r = (Math.abs(x / 24) ** 2.6 + Math.abs(z / 29.5) ** 2.6) ** (1 / 2.6);
  return (1 + 0.05 * Math.sin(2 * a + 0.6) + 0.03 * Math.sin(4 * a + 2) - r) * 25;
}
export function beachHeight(x, z) {
  const u = inland(x, z); if (u < 0) return Math.max(-0.62, u * SLOPE);
  const dunes = 0.3 * Math.cos(x * 0.34 + z * 0.2) + 0.22 * Math.cos(x * 0.47 - z * 0.39), middle = Math.hypot(x, z);
  return u * SLOPE * Math.exp(-u * 0.05) + smooth(1, 9, u) * (0.75 + dunes) * smooth(4, 11, middle) + (1 - smooth(4, 11, middle)) * 0.85;
}

/** The same sum for the graphics chip. */
export const SHORE = `float inland(vec2 p){float a=atan(p.y,p.x),r=pow(pow(abs(p.x)/24.,2.6)+pow(abs(p.y)/29.5,2.6),1./2.6);return (1.+.05*sin(2.*a+.6)+.03*sin(4.*a+2.)-r)*25.;}`;
