// Camera, and finding a person in the picture. Everything runs on the phone.
import { ObjectDetector } from "./lib/vision.mjs";
import { readLook } from "./look.js?v=15";

const ENGINE = ["lib/vision_wasm_internal.wasm", 13793926], MODEL = ["lib/people.tflite", 4602795];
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

let engine;
/** Downloads a model, and the engine once for all models. Returns what the finders of people and of body points are made from. */
export async function engineAnd(file, size, onProgress) {
  const first = !engine, total = size + (first ? ENGINE[1] : 0); let got = 0;
  const count = (n) => onProgress(Math.min(1, (got += n) / total)), at = (f) => new URL(f, import.meta.url).href;
  if (first) { engine = download(at(ENGINE[0]), count).then((b) => ({ wasmLoaderPath: at("lib/vision_wasm_internal.js"), wasmBinaryPath: URL.createObjectURL(new Blob([b], { type: "application/wasm" })) })); engine.catch(() => { engine = null; }); }
  return Promise.all([engine, download(at(file), count)]);
}

export function loadDetector(onProgress) {
  return (loading ||= (async () => {
    const [files, model] = await engineAnd(...MODEL, onProgress);
    // The CPU path is chosen on purpose: the GPU path has given wrong results in iPhone Safari.
    detector = await ObjectDetector.createFromOptions(
      files,
      { baseOptions: { modelAssetBuffer: model, delegate: "CPU" }, runningMode: "IMAGE", scoreThreshold: MIN_SCORE, categoryAllowlist: ["person"], maxResults: 4 },
    );
    const blank = makeCanvas();
    blank.getContext("2d", { willReadFrequently: true }).fillRect(0, 0, SIZE, SIZE);
    detector.detect(blank); // the first look is slow, so get it over with
  })().catch((e) => { loading = null; throw e; }));
}

/** facing: "environment" looks at the others, "user" at whoever holds the phone. */
export async function startCamera(video, facing = "environment") {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("no camera"), { name: "NoCamera" });
  const old = video.srcObject;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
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

/** Copies the middle of the picture, from the camera or from a canvas. zoom 2 looks twice as far. */
export function grab(video, zoom, canvas = makeCanvas()) {
  const w = video.videoWidth ?? video.width, h = video.videoHeight ?? video.height;
  if (!w) return null;
  const side = Math.min(w, h) / zoom;
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return { canvas, side };
}

/** Everyone in the picture, the one on the crosshair first. Boxes are in video pixels from the middle. */
export function findPeople(shot, withLooks) {
  if (!shot || !detector) return [];
  const found = detector.detect(shot.canvas).detections;
  if (!found.length) return [];
  const img = withLooks ? shot.canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, SIZE, SIZE) : null;
  const k = shot.side / SIZE, slack = SIZE * 0.025;
  return found.map((d) => {
    const b = d.boundingBox, raw = { x: b.originX, y: b.originY, w: b.width, h: b.height };
    const x = raw.x - SIZE / 2, y = raw.y - SIZE / 2;
    const inset = raw.w * 0.12; // the edges of a box are mostly air
    return {
      raw, img, x: x * k, y: y * k, w: raw.w * k, h: raw.h * k, score: d.categories[0].score,
      aimed: x + inset - slack <= 0 && x + raw.w - inset + slack >= 0 && y - slack <= 0 && y + raw.h + slack >= 0,
      off: Math.abs(x + raw.w / 2) / raw.w,
      look: img && readLook(img, raw),
    };
  }).sort((a, b) => b.aimed - a.aimed || a.off - b.off);
}
