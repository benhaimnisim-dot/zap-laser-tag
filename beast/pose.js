// Finds a person's body points in the camera picture. Everything runs on the phone.
import { PoseLandmarker } from "../lib/vision.mjs";
import { engineAnd } from "../vision.js?v=15";
import { headFrom, nearest, regionFor, leaving } from "./head.js?v=15";

const LONG = 640;
/** How close to look at the middle of the picture while searching. A far person is too small in the whole picture. */
const ZOOMS = [1, 2, 3.2];
let files, last = 0;

/** Follows one person. Several may work side by side, each on somebody else. */
export class Finder {
  canvas = document.createElement("canvas"); turn = 0; missed = 0; kept = null; region = null;
  async load(onProgress = () => {}, people = 1) {
    files ||= engineAnd("lib/pose.task", 5777746, onProgress);
    let engine, model; try { [engine, model] = await files; } catch (e) { files = null; throw e; }
    this.g = this.canvas.getContext("2d", { willReadFrequently: true });
    this.finder = await PoseLandmarker.createFromOptions(engine, { baseOptions: { modelAssetBuffer: model, delegate: "CPU" }, runningMode: "VIDEO", numPoses: people, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    this.canvas.width = 360; this.canvas.height = LONG; this.g.fillRect(0, 0, 360, LONG); this.finder.detectForVideo(this.canvas, ++last); // the first look is slow
    return this;
  }
  /** Looking for a second person costs time that a slow phone doesn't have. */
  onlyOne() { return this.finder.setOptions({ numPoses: 1 }); }
  /** Everyone found in one part of the picture: { x, y, w, h } in its pixels. */
  heads(picture, { x, y, w, h }) {
    const k = Math.min(1, LONG / Math.max(w, h)), cw = Math.max(16, Math.round(w * k)), ch = Math.max(16, Math.round(h * k)), c = this.canvas;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    this.g.drawImage(picture, x, y, w, h, 0, 0, cw, ch);
    last = Math.max(last + 1, performance.now());
    const found = this.finder.detectForVideo(c, last);
    return found.landmarks.map((l, i) => headFrom(l.map((p) => ({ x: x + p.x * w, y: y + p.y * h, visibility: p.visibility })), found.worldLandmarks[i])).filter(Boolean);
  }
  /** The person nearest the middle of a canvas, wherever they are. Returns what headFrom returns, or null. */
  search(picture) {
    const W = picture.width, H = picture.height, z = ZOOMS[this.turn], w = W / z, h = H / z, x = (W - w) / 2, y = (H - h) / 2;
    const head = (this.kept = nearest(this.heads(picture, { x, y, w, h }), W / 2, this.kept));
    if (!head) { if (++this.missed > 4) { this.missed = 0; this.turn = (this.turn + 1) % ZOOMS.length; } return null; }
    this.missed = 0;
    // Leaving the part being looked at, or big enough to see without looking closer.
    if (this.turn && (head.x < x + w * 0.1 || head.x > x + w * 0.9 || head.y < y + h * 0.08 || head.size * 1.7 > h)) this.turn--;
    return head;
  }
  /** The person in a box { x, y, w, h }. The part looked at stays put while they are well inside it, because the finder remembers where they were. */
  follow(picture, box) {
    if (!this.region) this.region = regionFor(box, picture.width, picture.height);
    const head = this.heads(picture, this.region)[0] || null;
    if (!head) { if (++this.missed > 2) this.forget(); return null; }
    this.missed = 0; if (leaving(head, this.region, picture.width, picture.height)) this.region = null;
    return head;
  }
  forget() { this.region = null; this.missed = 0; }
}
