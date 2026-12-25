// Finds the body points of the person nearest the middle in the camera picture. Everything runs on the phone.
import { PoseLandmarker } from "../lib/vision.mjs";
import { download } from "../vision.js?v=12";
import { headFrom, nearest } from "./head.js?v=12";

const FILES = [["../lib/vision_wasm_internal.wasm", 13793926], ["../lib/pose.task", 5777746]], LONG = 640;
/** How close to look at the middle of the picture while searching. A far person is too small in the whole picture. */
const ZOOMS = [1, 2, 3.2];
let finder, loading, turn = 0, missed = 0, last = 0, kept = null;
const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });

export function loadPose(onProgress) {
  return (loading ||= (async () => {
    const total = FILES.reduce((s, f) => s + f[1], 0); let got = 0;
    const [wasm, model] = await Promise.all(FILES.map((f) => download(new URL(f[0], import.meta.url).href, (n) => onProgress(Math.min(1, (got += n) / total)))));
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
    finder = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath: new URL("../lib/vision_wasm_internal.js", import.meta.url).href, wasmBinaryPath: wasmUrl },
      { baseOptions: { modelAssetBuffer: model, delegate: "CPU" }, runningMode: "VIDEO", numPoses: 2, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 },
    );
    URL.revokeObjectURL(wasmUrl);
    canvas.width = 360; canvas.height = LONG; g.fillRect(0, 0, 360, LONG); finder.detectForVideo(canvas, ++last); // the first look is slow
  })().catch((e) => { loading = null; throw e; }));
}

/** Looking for a second person costs time that a slow phone doesn't have. */
export const onlyOne = () => finder.setOptions({ numPoses: 1 });

/** picture: a canvas with the whole camera picture. Returns what headFrom returns, or null. */
export function findHead(picture) {
  const W = picture.width, H = picture.height, z = ZOOMS[turn], w = W / z, h = H / z, x0 = (W - w) / 2, y0 = (H - h) / 2, k = LONG / Math.max(w, h);
  const cw = Math.round(w * k), ch = Math.round(h * k);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  g.drawImage(picture, x0, y0, w, h, 0, 0, cw, ch);
  last = Math.max(last + 1, performance.now());
  const found = finder.detectForVideo(canvas, last);
  const heads = found.landmarks.map((l, i) => headFrom(l.map((p) => ({ x: x0 + p.x * w, y: y0 + p.y * h, visibility: p.visibility })), found.worldLandmarks[i])).filter(Boolean);
  const head = (kept = nearest(heads, W / 2, kept));
  if (!head) { if (++missed > 4) { missed = 0; turn = (turn + 1) % ZOOMS.length; } return null; }
  missed = 0;
  // Leaving the part being looked at, or big enough to see without looking closer.
  if (turn && (head.x < x0 + w * 0.1 || head.x > x0 + w * 0.9 || head.y < y0 + h * 0.08 || head.size * 1.7 > h)) turn--;
  return head;
}
