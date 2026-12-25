// Camera, and finding a person in the picture. Everything runs on the phone.
import { ObjectDetector } from "./lib/vision.mjs";

const FILES = [["lib/vision_wasm_internal.wasm", 13793926], ["lib/people.tflite", 4602795]];
const MIN_SCORE = 0.35;
let detector, loading;

async function download(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + " " + res.status);
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); size += value.length; onBytes(value.length);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

export function loadDetector(onProgress) {
  return (loading ||= (async () => {
    const total = FILES.reduce((s, f) => s + f[1], 0);
    let got = 0;
    const count = (n) => onProgress(Math.min(1, (got += n) / total));
    const [wasm, model] = await Promise.all(FILES.map((f) => download(f[0], count)));
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
    // The CPU path is chosen on purpose: the GPU path has given wrong results in iPhone Safari.
    detector = await ObjectDetector.createFromOptions(
      { wasmLoaderPath: new URL("lib/vision_wasm_internal.js", location.href).href, wasmBinaryPath: wasmUrl },
      { baseOptions: { modelAssetBuffer: model, delegate: "CPU" }, runningMode: "IMAGE", scoreThreshold: MIN_SCORE, categoryAllowlist: ["person"], maxResults: 4 },
    );
    URL.revokeObjectURL(wasmUrl);
    const blank = makeCanvas();
    blank.getContext("2d", { willReadFrequently: true }).fillRect(0, 0, SIZE, SIZE);
    detector.detect(blank); // the first look is slow, so get it over with
  })().catch((e) => { loading = null; throw e; }));
}

export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("no camera"), { name: "NoCamera" });
  const old = video.srcObject;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  });
  old?.getTracks().forEach((t) => t.stop());
  video.srcObject = stream;
  await video.play();
}
export function stopCamera(video) {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}
export const cameraAlive = (video) =>
  !!video.srcObject?.getVideoTracks().some((t) => t.readyState === "live" && !t.muted) && !video.paused;

const SIZE = 320;
const makeCanvas = () => Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });

/** Copies the middle of the picture. zoom 2 looks twice as far. */
export function grab(video, zoom, canvas = makeCanvas()) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w) return null;
  const side = Math.min(w, h) / zoom;
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return { canvas, side };
}

/** The person on the crosshair, if any. Box is in video pixels from the middle of the picture. */
export function findTarget(shot) {
  if (!shot || !detector) return null;
  const k = shot.side / SIZE, slack = SIZE * 0.025;
  let best = null;
  for (const d of detector.detect(shot.canvas).detections) {
    const b = d.boundingBox;
    const x = b.originX - SIZE / 2, y = b.originY - SIZE / 2;
    const inset = b.width * 0.12; // the edges of a box are mostly air
    const aimed = x + inset - slack <= 0 && x + b.width - inset + slack >= 0 && y - slack <= 0 && y + b.height + slack >= 0;
    const score = d.categories[0].score;
    if (!best || aimed > best.aimed || (aimed === best.aimed && score > best.score))
      best = { x: x * k, y: y * k, w: b.width * k, h: b.height * k, aimed, score };
  }
  return best;
}
