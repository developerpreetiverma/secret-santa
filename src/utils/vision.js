import { fallbackFrame, frameFromEyes } from "./faceGeometry";

// Face finding and person cut-out run entirely on the device. The WebAssembly runtime
// (~3 MB) comes from jsDelivr only when someone opens "Santa Me"; both small models
// ship with the app in public/models.
const MEDIAPIPE_VERSION = "1.2.3";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const SEGMENT_SIDE = 640; // the cut-out mask is computed on a copy this size, then scaled up

let visionPromise = null;

function loadVision() {
  visionPromise ??= (async () => {
    const { FaceDetector, FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const [detector, segmenter] = await Promise.all([
      FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "models/blaze_face_short_range.tflite", delegate: "CPU" },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.45,
      }),
      ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "models/selfie_segmenter.tflite", delegate: "CPU" },
        runningMode: "IMAGE",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      }).catch(() => null), // the cut-out is a bonus; looks still work without it
    ]);
    return { detector, segmenter };
  })().catch((e) => {
    visionPromise = null; // allow a retry later
    throw e;
  });
  return visionPromise;
}

/** Starts downloading the models early, so they're ready when the photo arrives. */
export function warmUpVision() {
  loadVision().catch(() => {});
}

function findFace(detector, canvas) {
  const { width, height } = canvas;
  const { detections } = detector.detect(canvas);
  const best = [...detections].sort((a, b) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height)[0];
  if (!best || best.keypoints.length < 4) return null;
  // BlazeFace keypoints: two eyes, nose tip, mouth, then the ears.
  const [eyeA, eyeB] = best.keypoints.map((k) => ({ x: k.x * width, y: k.y * height }));
  return frameFromEyes(eyeA, eyeB);
}

/** Person mask as a canvas whose alpha is "how much this pixel is the person". */
function cutOut(segmenter, canvas) {
  const k = Math.min(1, SEGMENT_SIDE / Math.max(canvas.width, canvas.height));
  const small = document.createElement("canvas");
  small.width = Math.round(canvas.width * k);
  small.height = Math.round(canvas.height * k);
  small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
  const result = segmenter.segment(small);
  const mask = result.confidenceMasks?.[0];
  if (!mask) return null;
  const values = mask.getAsFloat32Array();
  const out = document.createElement("canvas");
  out.width = mask.width;
  out.height = mask.height;
  const ctx = out.getContext("2d");
  const img = ctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < values.length; i++) {
    // Firm up the edge a little so hair doesn't look ghostly.
    const a = Math.min(1, Math.max(0, (values[i] - 0.3) / 0.5));
    img.data[i * 4 + 3] = a * 255;
  }
  ctx.putImageData(img, 0, 0);
  result.close?.();
  return out;
}

/**
 * Finds the face (for placing the hat) and the person (for the studio cut-out).
 * Returns { frame, found, mask } where mask may be null if cut-out isn't available.
 */
export async function analyzePhoto(canvas) {
  try {
    const { detector, segmenter } = await loadVision();
    const frame = findFace(detector, canvas);
    let mask = null;
    try {
      mask = segmenter ? cutOut(segmenter, canvas) : null;
    } catch (e) {
      console.warn("Person cut-out unavailable:", e);
    }
    return { frame: frame ?? fallbackFrame(canvas.width, canvas.height), found: Boolean(frame), mask };
  } catch (e) {
    // Needs WebGL; without it we still make the looks from a best guess.
    console.warn("Face detection unavailable, using a best guess:", e);
    return { frame: fallbackFrame(canvas.width, canvas.height), found: false, mask: null };
  }
}
