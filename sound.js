// All sounds are made on the spot, so there is nothing to download.
let ctx, out, noise;

export function unlockSound() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // play even with the silent switch on
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
function tone(type, from, to, len, vol, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + len);
}
function burst(freq, len, vol, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5, len);
}
const SOUNDS = {
  pulse() { tone("sawtooth", 1100, 110, 0.2, 0.32); tone("sine", 180, 45, 0.18, 0.7); burst(3200, 0.05, 0.4); },
  storm() { tone("square", 700, 150, 0.09, 0.2); tone("sine", 220, 60, 0.09, 0.5); burst(1500, 0.05, 0.5); },
  beam() { tone("sawtooth", 90, 55, 0.6, 0.5); tone("sawtooth", 1900, 90, 0.5, 0.28); tone("sine", 130, 30, 0.6, 0.9); burst(700, 0.4, 0.7); },
  scan() { tone("sine", 900, 1300, 0.08, 0.3); },
  level() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone("triangle", f, f, 0.25, 0.5, i * 0.1)); },
  empty() { tone("square", 190, 140, 0.07, 0.25); },
  reload() { burst(900, 0.08, 0.6); tone("sine", 300, 900, 0.35, 0.3, 0.3); burst(1800, 0.07, 0.7, 0.75); },
  hit() { tone("triangle", 880, 890, 0.09, 0.5); tone("triangle", 1320, 1330, 0.16, 0.5, 0.07); },
  whiz() { burst(2600, 0.22, 0.35); },
  hurt() { tone("sawtooth", 260, 60, 0.4, 0.7); burst(500, 0.3, 1.2); },
  down() { [440, 350, 280, 175].forEach((f, i) => tone("square", f, f * 0.94, 0.22, 0.35, i * 0.17)); },
  up() { [392, 523, 784].forEach((f, i) => tone("triangle", f, f, 0.16, 0.5, i * 0.09)); },
  beep() { tone("square", 520, 520, 0.12, 0.3); },
  go() { tone("square", 1040, 1040, 0.4, 0.35); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.2, 0.5, i * 0.13)); },
  lose() { [392, 370, 349, 262].forEach((f, i) => tone("triangle", f, f, 0.28, 0.45, i * 0.2)); },
};
export function play(name) { if (ctx?.state === "running") SOUNDS[name](); }
