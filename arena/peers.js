// Phones far apart talk directly to each other when they can (fast), and through the
// relays when they cannot (a little slower). The relays also introduce them.
import { Link, randomCode } from "../net.js?v=14";
export { randomCode };

const ICE = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] };
const RELAY_MS = 110;

export class Mesh extends Link {
  constructor(code, myId, onMessage, { relayOnly = false } = {}) {
    super("arena-1:" + code, myId, (m) => (m.k === "rtc" ? this.signal(m) : onMessage(m)));
    this.peers = new Map(); this.lastRelay = 0; this.relayOnly = relayOnly;
  }
  /** Tells the link who is in the room, so it can connect to them. */
  meet(ids) {
    for (const id of ids) if (!this.peers.has(id)) this.peers.set(id, { id, tries: 0, next: 0 });
    for (const [id, p] of this.peers) if (!ids.includes(id)) { p.pc?.close(); this.peers.delete(id); }
    const now = Date.now(); if (this.relayOnly) return;
    for (const p of this.peers.values()) if (!this.direct(p.id) && this.myId < p.id && now >= p.next && p.tries < 6) { p.tries++; p.next = now + 7000 + p.tries * 2500; this.offer(p); }
  }
  direct(id) { return this.peers.get(id)?.ch?.readyState === "open"; }
  get allDirect() { return [...this.peers.keys()].every((id) => this.direct(id)); }

  start(p) {
    p.pc?.close(); p.ch = null;
    const pc = (p.pc = new RTCPeerConnection(ICE));
    pc.onconnectionstatechange = () => { if (p.pc === pc && ["failed", "closed", "disconnected"].includes(pc.connectionState)) { p.ch = null; p.next = Math.min(p.next, Date.now() + 1500); if (p.tries > 3) p.tries = 3; } };
    return pc;
  }
  use(p, ch) {
    ch.onopen = () => { p.ch = ch; };
    ch.onclose = () => { if (p.ch === ch) p.ch = null; };
    ch.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m && m.from === p.id && m.k !== "rtc") this.accept(m); };
  }
  async offer(p) {
    try {
      const pc = this.start(p); this.use(p, pc.createDataChannel("zap", { ordered: false, maxRetransmits: 0 }));
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
      if (p.pc === pc) this.send({ k: "rtc", to: p.id, offer: pc.localDescription.sdp, try: p.tries });
    } catch { /* stays on the relays */ }
  }
  async signal(m) {
    if (m.to !== this.myId || this.relayOnly) return;
    let p = this.peers.get(m.from); if (!p) this.peers.set(m.from, (p = { id: m.from, tries: 0, next: 0 }));
    try {
      if (m.offer) {
        const pc = this.start(p); pc.ondatachannel = (e) => this.use(p, e.channel);
        await pc.setRemoteDescription({ type: "offer", sdp: m.offer }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
        if (p.pc === pc) this.send({ k: "rtc", to: p.id, answer: pc.localDescription.sdp, try: m.try });
      } else if (m.answer && m.try === p.tries && p.pc?.signalingState === "have-local-offer") await p.pc.setRemoteDescription({ type: "answer", sdp: m.answer });
    } catch { /* stays on the relays */ }
  }
  /** Important messages take every road; the copy that comes second is dropped. */
  send(msg) { const m = this.stamp(msg); this.toPeers(m); return this.post(m); }
  /** Positions: direct where possible. Returns false when the relay is still resting, so that the caller keeps its news. */
  sendFast(msg, now) {
    if (!this.peers.size) return true;
    if (this.allDirect) { this.toPeers(this.stamp(msg)); return true; }
    if (now - this.lastRelay < RELAY_MS) return false;
    this.lastRelay = now; const m = this.stamp(msg); this.toPeers(m); this.post(m); return true;
  }
  toPeers(m) { const text = JSON.stringify(m); for (const p of this.peers.values()) if (p.ch?.readyState === "open" && p.ch.bufferedAmount < 60000) try { p.ch.send(text); } catch { /* closing */ } }
  close() { for (const p of this.peers.values()) p.pc?.close(); this.peers.clear(); super.close(); }
}
function gathered(pc) {
  if (pc.iceGatheringState === "complete") return;
  return new Promise((done) => { const t = setTimeout(done, 1800); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); done(); } }); });
}
