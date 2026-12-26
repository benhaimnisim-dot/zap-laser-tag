// Talking with friends in the same room. The sound goes straight from phone to phone, encrypted by the browser,
// and is never recorded or stored. Each open microphone makes its own one-way line to every friend.
import { micMode } from "../sound.js?v=15";

const ICE = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] };
const ready = (pc) => (pc.iceGatheringState === "complete" ? null : new Promise((done) => { const t = setTimeout(done, 2000); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); done(); } }); }));
export const canTalk = () => !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);

export class Voice {
  /** send(msg) carries the introduction; change() is called when something should be shown anew. */
  constructor(myId, send, change) { this.myId = myId; this.send = send; this.change = change; this.out = new Map(); this.in = new Map(); this.muted = false; this.stream = null; this.kick = () => { for (const p of this.in.values()) if (p.audio?.paused) p.audio.play().catch(() => {}); }; addEventListener("pointerdown", this.kick); }
  get on() { return !!this.stream; }
  /** Opens the microphone. Throws when the player or the phone says no. */
  async open(ids) {
    if (this.stream || this.asking) return; this.asking = true;
    try {
      micMode(true); const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); if (this.closed) { s.getTracks().forEach((t) => t.stop()); return; }
      this.stream = s; s.getAudioTracks()[0].onended = () => this.shut(); this.meet(ids); this.change();
    } catch (e) { micMode(false); throw e; } finally { this.asking = false; }
  }
  shut() { if (!this.stream) return; this.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.stream = null; for (const p of this.out.values()) p.pc.close(); this.out.clear(); this.send({ k: "vox", off: 1 }); micMode(false); this.change(); }
  /** Keeps one line open to everybody in the room. */
  meet(ids) {
    for (const [id, p] of this.in) if (!ids.includes(id)) this.drop(id, p); for (const [id, p] of this.out) if (!ids.includes(id)) { p.pc.close(); this.out.delete(id); }
    if (!this.stream) return; const now = Date.now(); for (const id of ids) { const p = this.out.get(id); if (!p || (now > p.next && p.tries < 5 && p.pc.connectionState !== "connected")) this.call(id, (p?.tries || 0) + 1); }
  }
  get reached() { return [...this.out.values()].filter((p) => p.pc.connectionState === "connected").length; }
  async call(id, tries) {
    this.out.get(id)?.pc.close(); const pc = new RTCPeerConnection(ICE), p = { pc, tries, next: Date.now() + 8000 + tries * 2000 }; this.out.set(id, p); pc.onconnectionstatechange = () => { if (this.out.get(id) !== p) return; if (["failed", "disconnected"].includes(pc.connectionState)) p.next = Date.now() + 1500; if (pc.connectionState === "connected") p.tries = 0; this.change(); };
    try { for (const t of this.stream.getAudioTracks()) pc.addTransceiver(t, { direction: "sendonly", streams: [this.stream] }); await pc.setLocalDescription(await pc.createOffer()); await ready(pc); if (this.out.get(id) === p) this.send({ k: "vox", to: id, offer: pc.localDescription.sdp, t: (p.t = Date.now()) }); } catch { /* tried again later */ }
  }
  async receive(m) {
    if (m.off) { const p = this.in.get(m.from); if (p) this.drop(m.from, p); return; } if (m.to !== this.myId) return;
    if (m.answer) { const p = this.out.get(m.from); if (p && m.t === p.t && p.pc.signalingState === "have-local-offer") try { await p.pc.setRemoteDescription({ type: "answer", sdp: String(m.answer) }); } catch { /* tried again later */ } return; }
    if (!m.offer) return; const old = this.in.get(m.from); if (old && old.t >= m.t) return; if (old) this.drop(m.from, old, true); const pc = new RTCPeerConnection(ICE), p = { pc, t: m.t }; this.in.set(m.from, p);
    pc.ontrack = (e) => { const a = (p.audio = new Audio()); a.autoplay = true; a.playsInline = true; a.muted = this.muted; a.srcObject = e.streams[0] || new MediaStream([e.track]); a.play().catch(() => {}); this.change(); };
    pc.onconnectionstatechange = () => { if (this.in.get(m.from) === p && pc.connectionState === "failed") this.drop(m.from, p); else this.change(); };
    try { await pc.setRemoteDescription({ type: "offer", sdp: String(m.offer) }); await pc.setLocalDescription(await pc.createAnswer()); await ready(pc); this.send({ k: "vox", to: m.from, answer: pc.localDescription.sdp, t: m.t }); } catch { this.drop(m.from, p); }
  }
  drop(id, p, quiet) { p.pc.close(); if (p.audio) { p.audio.pause(); p.audio.srcObject = null; } this.in.delete(id); if (!quiet) this.change(); }
  /** Is this friend's microphone open and reaching me? */
  hears(id) { return this.in.get(id)?.pc.connectionState === "connected"; }
  mute(on) { this.muted = on; for (const p of this.in.values()) if (p.audio) p.audio.muted = on; }
  close() { this.closed = true; this.shut(); for (const [id, p] of this.in) this.drop(id, p, true); removeEventListener("pointerdown", this.kick); }
}
