// All sounds are made on the spot, so there is nothing to download.
let ctx, master, out, noise, tune, tuneFilter, loud = 1, musicLevel = 1, soundLevel = 1;

let micOpen = false;
/** Call around using the microphone, so that the phone plays and listens together. */
export function micMode(on) { micOpen = on; unlockSound(); }
export function unlockSound() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = micOpen ? "play-and-record" : "playback"; // play even with the silent switch on
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = soundLevel; out.connect(master); // everything but the music
      tune = ctx.createGain(); tuneFilter = ctx.createBiquadFilter();
      tune.gain.value = 0; tuneFilter.frequency.value = 18000;
      tune.connect(tuneFilter).connect(master);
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
  g.gain.setValueAtTime(Math.max(0.0011, vol * loud), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + len);
}
function burst(freq, len, vol, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq;
  g.gain.setValueAtTime(Math.max(0.0011, vol * loud), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5, len);
}
const SOUNDS = {
  pulse() { tone("sawtooth", 1100, 110, 0.2, 0.32); tone("sine", 180, 45, 0.18, 0.7); burst(3200, 0.05, 0.4); },
  storm() { tone("square", 700, 150, 0.09, 0.2); tone("sine", 220, 60, 0.09, 0.5); burst(1500, 0.05, 0.5); },
  beam() { tone("sawtooth", 90, 55, 0.6, 0.5); tone("sawtooth", 1900, 90, 0.5, 0.28); tone("sine", 130, 30, 0.6, 0.9); burst(700, 0.4, 0.7); },
  heal() { tone("sine", 520, 780, 0.16, 0.45); tone("sine", 780, 1170, 0.22, 0.4, 0.1); },
  siren() { for (let i = 0; i < 3; i++) { tone("sawtooth", 420, 760, 0.28, 0.22, i * 0.56); tone("sawtooth", 760, 420, 0.28, 0.22, i * 0.56 + 0.28); } },
  scan() { tone("sine", 900, 1300, 0.08, 0.3); },
  level() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone("triangle", f, f, 0.25, 0.5, i * 0.1)); },
  burst() { burst(900, 0.22, 1.5); tone("square", 420, 60, 0.16, 0.4); tone("sine", 150, 38, 0.24, 0.9); burst(2600, 0.08, 0.7); },
  boom() { tone("sine", 95, 240, 0.22, 0.8); tone("sawtooth", 240, 900, 0.25, 0.16); burst(500, 0.2, 0.7); },
  explode() { tone("sine", 120, 26, 0.7, 1.1); burst(240, 0.6, 2); burst(1300, 0.25, 0.8); },
  coin() { tone("triangle", 988, 988, 0.08, 0.4); tone("triangle", 1319, 1319, 0.24, 0.4, 0.07); },
  shieldup() { tone("sine", 240, 760, 0.3, 0.45); tone("triangle", 480, 1520, 0.3, 0.2, 0.05); },
  jump() { tone("sine", 180, 330, 0.1, 0.16); },
  throw() { burst(1400, 0.16, 0.5); tone("sine", 260, 520, 0.14, 0.2); },
  step() { burst(320, 0.07, 0.9); burst(1700, 0.03, 0.14); },
  bounce() { tone("triangle", 620, 300, 0.06, 0.35); burst(2200, 0.03, 0.4); },
  inject() { burst(3600, 0.12, 0.5); tone("sine", 420, 960, 0.24, 0.4, 0.06); tone("sine", 960, 1280, 0.2, 0.3, 0.2); },
  swap() { burst(1500, 0.05, 0.6); tone("triangle", 420, 640, 0.09, 0.3, 0.05); },
  ready() { tone("triangle", 660, 660, 0.12, 0.3); tone("triangle", 990, 990, 0.28, 0.35, 0.1); },
  freeze() { tone("sine", 1800, 300, 0.6, 0.4); tone("triangle", 2600, 900, 0.5, 0.2, 0.04); burst(5200, 0.5, 0.8); },
  dash() { burst(700, 0.45, 1.4); tone("sawtooth", 160, 620, 0.25, 0.2); burst(2400, 0.3, 0.5, 0.05); },
  zap() { for (let i = 0; i < 4; i++) { tone("sawtooth", 1500 - i * 250, 120, 0.09, 0.4, i * 0.06); burst(3000, 0.06, 1, i * 0.06); } tone("sine", 110, 32, 0.5, 0.9); },
  engine() { burst(160, 0.3, 1.2); tone("sawtooth", 55, 130, 0.45, 0.4); },
  nitro() { burst(900, 0.6, 1.3); tone("sawtooth", 130, 520, 0.6, 0.25); },
  empty() { tone("square", 190, 140, 0.07, 0.25); },
  reload() { burst(900, 0.08, 0.6); tone("sine", 300, 900, 0.35, 0.3, 0.3); burst(1800, 0.07, 0.7, 0.75); },
  hit() { tone("triangle", 880, 890, 0.09, 0.5); tone("triangle", 1320, 1330, 0.16, 0.5, 0.07); },
  whiz() { burst(2600, 0.22, 0.35); },
  gull() { for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) { tone("sawtooth", 1150 - i * 60, 760 - i * 30, 0.17, 0.3, i * 0.2); tone("triangle", 1500 - i * 70, 1050, 0.15, 0.4, i * 0.2 + 0.02); } },
  splash() { burst(1100, 0.16, 0.9); burst(2600, 0.12, 0.5, 0.03); },
  growl() { tone("sawtooth", 150, 62, 0.5, 0.55); tone("square", 96, 48, 0.55, 0.3); burst(260, 0.45, 1.6); burst(620, 0.3, 0.8, 0.05); },
  hurt() { tone("sawtooth", 260, 60, 0.4, 0.7); burst(500, 0.3, 1.2); },
  down() { [440, 350, 280, 175].forEach((f, i) => tone("square", f, f * 0.94, 0.22, 0.35, i * 0.17)); },
  up() { [392, 523, 784].forEach((f, i) => tone("triangle", f, f, 0.16, 0.5, i * 0.09)); },
  beep() { tone("square", 520, 520, 0.12, 0.3); },
  go() { tone("square", 1040, 1040, 0.4, 0.35); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.2, 0.5, i * 0.13)); },
  lose() { [392, 370, 349, 262].forEach((f, i) => tone("triangle", f, f, 0.28, 0.45, i * 0.2)); },
};
let motor;
/** The bike under me: 0 stands still, 1 is full speed, null switches it off. */
export function engine(k) {
  if (!ctx) return; const t = ctx.currentTime;
  if (k == null) { if (motor) { const m = motor; motor = null; m.g.gain.setTargetAtTime(0, t, 0.08); setTimeout(() => m.all.forEach((o) => { try { o.stop(); } catch { /* stopped */ } }), 600); } return; }
  if (!motor) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(); g.gain.value = 0; a.type = "sawtooth"; b.type = "square"; f.frequency.value = 300; a.connect(f); b.connect(f); f.connect(g).connect(out); a.start(); b.start(); motor = { g, f, a, b, all: [a, b] }; }
  const hz = 42 + k * 78 + (k * 5 % 1) * 14; motor.a.frequency.setTargetAtTime(hz, t, 0.05); motor.b.frequency.setTargetAtTime(hz / 2, t, 0.05); motor.f.frequency.setTargetAtTime(240 + k * 620, t, 0.08); motor.g.gain.setTargetAtTime(0.07 + k * 0.07, t, 0.08);
}
let shore;
/** Waves on the beach, for as long as they are on. */
export function surf(on) {
  if (!ctx || !!shore === !!on) return; const t = ctx.currentTime;
  if (!on) { const s = shore; shore = null; s.g.gain.setTargetAtTime(0, t, 0.4); setTimeout(() => s.all.forEach((o) => { try { o.stop(); } catch { /* stopped */ } }), 1800); return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), slow = ctx.createOscillator(), depth = ctx.createGain(), open = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = "lowpass"; f.frequency.value = 520; g.gain.value = 0; g.gain.setTargetAtTime(0.075, t, 1.2); slow.frequency.value = 0.13; depth.gain.value = 0.045; open.gain.value = 330;
  slow.connect(depth).connect(g.gain); slow.connect(open).connect(f.frequency); s.connect(f).connect(g).connect(out); s.start(); slow.start(); shore = { g, all: [s, slow] };
}
/** volume: 1 is close by, near 0 is far away. */
export function play(name, volume = 1) { if (ctx?.state !== "running" || volume < 0.03) return; loud = volume; SOUNDS[name](); loud = 1; }

// ---------- music: written for this game and played live, so it can follow the match ----------
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[38, 62, 65, 69], [34, 58, 62, 65], [31, 58, 62, 67], [33, 57, 61, 64]]; // Dm Bb Gm A
const BASS = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 2, 1];
const LEAD = [74, 0, 0, 77, 0, 0, 76, 0, 74, 0, 69, 0, 0, 0, 72, 0, 74, 0, 0, 77, 0, 0, 81, 0, 79, 0, 77, 0, 76, 0, 73, 0];
let mood = null, step = 0, nextAt = 0, clock, musicOn = true;

function voice(type, freq, at, len, vol, cutoff) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + Math.min(0.02, len / 4));
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(f).connect(g).connect(tune);
  o.start(at); o.stop(at + len + 0.02);
}
function hitDrum(freq, len, vol, at, type = "bandpass") {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
  s.connect(f).connect(g).connect(tune);
  s.start(at, (step % 7) / 10, len);
}
function kick(at, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
  o.connect(g).connect(tune); o.start(at); o.stop(at + 0.24);
}
function playStep(at, len) {
  const bar = Math.floor(step / 16), i = step % 16, chord = CHORDS[bar % 4], fight = mood !== "calm", last = mood === "last";
  if (i === 0) for (const n of chord.slice(1)) { voice("sawtooth", NOTE(n) * 1.003, at, len * 15.5, fight ? 0.05 : 0.08, fight ? 700 : 520); voice("sawtooth", NOTE(n) * 0.997, at, len * 15.5, fight ? 0.05 : 0.08, fight ? 700 : 520); }
  if (!fight) {
    if (i % 8 === 0) voice("triangle", NOTE(chord[0]), at, len * 7, 0.4, 400);
    if (i === 0 || i === 10) kick(at, 0.5);
    if (i % 4 === 2) hitDrum(7000, 0.03, 0.12, at, "highpass");
    if (bar % 4 > 1 && LEAD[(bar % 2) * 16 + i]) voice("triangle", NOTE(LEAD[(bar % 2) * 16 + i] - 12), at, len * 3, 0.14, 1800);
    return;
  }
  if (BASS[i]) voice("sawtooth", NOTE(chord[0] + (BASS[i] === 2 ? 12 : 0)), at, len * 0.95, 0.42, last ? 1100 : 620);
  if (i % 4 === 0 || (last && i === 14)) kick(at, 0.95);
  if (i === 4 || i === 12) { hitDrum(1800, 0.16, 0.7, at); hitDrum(300, 0.08, 0.5, at); }
  if (i % 2 === 0 || last) hitDrum(8000, i % 4 === 2 ? 0.07 : 0.03, 0.22, at, "highpass");
  if (bar % 8 === 7 && i > 11) hitDrum(240, 0.1, 0.8, at); // drum fill
  const lead = LEAD[(bar % 2) * 16 + i];
  if (lead && (last || bar % 8 > 3)) voice("square", NOTE(lead), at, len * 2.4, 0.1, 2200);
  if (last) voice("square", NOTE(chord[1 + (i % 3)] + 12), at, len * 0.8, 0.05, 2600);
}
function runClock() {
  if (ctx?.state !== "running" || !mood) return;
  const len = 60 / (mood === "calm" ? 92 : mood === "last" ? 142 : 124) / 4;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.06; // woke up late: skip, do not pile up
  while (nextAt < ctx.currentTime + 0.35) { playStep(nextAt, len); nextAt += len; step++; }
}
/** "calm", "fight", "last" (final seconds) or null for silence. */
export function music(next) {
  if (!ctx || next === mood) return;
  if (!mood || !next || (next === "fight" && mood === "calm")) step = 0;
  mood = next;
  clock ||= setInterval(runClock, 90);
  tune.gain.setTargetAtTime(mood && musicOn ? (mood === "calm" ? 0.3 : 0.38) * musicLevel : 0, ctx.currentTime, 0.15);
}
/** Each from 0 to 1. Steps feel even to the ear when squared. */
export function setLevels(tuneLevel, effects) { musicLevel = tuneLevel ** 2; soundLevel = effects ** 2; if (out) out.gain.setTargetAtTime(soundLevel, ctx.currentTime, 0.03); const m = mood; if (m && ctx) { mood = null; music(m); } }
/** A short buzz, on phones whose browser allows it. */
export function buzz(pattern) { try { navigator.vibrate?.(pattern); } catch { /* not allowed */ } }
export function setMusic(on) { musicOn = on; const m = mood; mood = null; if (ctx) { tune.gain.value = 0; music(m); } mood = m; }
/** Knocked out: the music sounds as if it comes from behind a wall. */
export function muffle(on) { if (ctx) tuneFilter.frequency.setTargetAtTime(on ? 380 : 18000, ctx.currentTime, 0.08); }

// ---------- announcer: the phone's own Hebrew voice, if it has one ----------
let voices = [], talkOn = true;
const loadVoices = () => { voices = window.speechSynthesis?.getVoices().filter((v) => /^(he|iw)/i.test(v.lang)) || []; };
loadVoices();
window.speechSynthesis?.addEventListener?.("voiceschanged", loadVoices);
export const setTalk = (on) => { talkOn = on; if (!on) window.speechSynthesis?.cancel(); };
export function say(text) {
  if (!talkOn || !voices.length) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voices[0]; u.lang = "he-IL"; u.rate = 1.15; u.pitch = 0.75;
    u.onend = () => { if (ctx && ctx.state !== "running") ctx.resume().catch(() => {}); };
    speechSynthesis.speak(u);
  } catch {}
}
