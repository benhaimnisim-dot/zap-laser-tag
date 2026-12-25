// Live link between the phones. Small encrypted messages go through two free
// public relays at once, so the game keeps going if one of them is slow or down.
const RELAYS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export const randomCode = (n = 12) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHABET[b % ALPHABET.length]).join("");

export class Link {
  constructor(code, myId, onMessage) {
    this.code = code; this.myId = myId; this.onMessage = onMessage;
    this.clients = []; this.lastN = 0; this.seen = new Set();
  }
  get online() { return this.clients.some((c) => c.connected); }

  async open() {
    const bytes = new TextEncoder().encode("zap-laser-tag:2:" + this.code);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-512", bytes));
    this.key = await crypto.subtle.importKey("raw", hash.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
    const topic = "zaptag/" + Array.from(hash.slice(32, 48), (b) => b.toString(16).padStart(2, "0")).join("");
    if (this.closed) return;
    this.topic = topic;
    for (const url of RELAYS) {
      const c = mqtt.connect(url, { clientId: "zap" + randomCode(16), clean: true, keepalive: 20, reconnectPeriod: 1500, connectTimeout: 8000, queueQoSZero: false, timerVariant: "native" });
      c.on("connect", () => c.subscribe(this.keep ? [topic, topic + "/k"] : topic));
      c.on("message", (_t, data) => this.receive(data));
      c.on("error", () => {});
      this.clients.push(c);
    }
  }
  /** Marks a message with its sender and a number of its own. */
  stamp(msg) { this.lastN = Math.max(this.lastN + 1, Date.now()); return { ...msg, from: this.myId, n: this.lastN }; }
  send(msg) { return this.post(this.stamp(msg)); }
  /** Like send, but the relays also hand the last one to whoever connects later. */
  hold(msg) { return this.post(this.stamp(msg), true); }
  async post(stamped, stay = false) {
    if (!this.key || this.closed) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(stamped));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, this.key, plain));
    const out = new Uint8Array(12 + body.length);
    out.set(iv); out.set(body, 12);
    for (const c of this.clients) if (c.connected) stay ? c.publish(this.topic + "/k", out, { retain: true }) : c.publish(this.topic, out);
  }
  async receive(data) {
    let msg;
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(0, 12) }, this.key, data.slice(12));
      msg = JSON.parse(new TextDecoder().decode(plain));
    } catch { return; } // not ours
    this.accept(msg);
  }
  /** Passes a message on once, whichever way it came. */
  accept(msg) {
    if (this.closed || msg.from === this.myId) return;
    const tag = msg.from + msg.n;
    if (this.seen.has(tag)) return; // the copy from the other relay
    this.seen.add(tag);
    if (this.seen.size > 1500) this.seen.delete(this.seen.values().next().value);
    this.onMessage(msg);
  }
  /** Phones drop connections while the screen is off. */
  wake() { for (const c of this.clients) if (!c.connected) c.reconnect(); }
  close() { this.closed = true; for (const c of this.clients) c.end(true); }
}
