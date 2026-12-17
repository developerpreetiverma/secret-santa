import { fallbackFrame, frameFromEyes } from "./faceGeometry";

// The detector runs entirely on the device. Its WebAssembly runtime (~3 MB) comes from
// jsDelivr only when someone opens "Santa Me"; the small face model ships with the app.
const MEDIAPIPE_VERSION = "1.2.3";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL = "models/blaze_face_short_range.tflite";

let detectorPromise = null;

function loadDetector() {
  detectorPromise ??= (async () => {
    const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.45,
    });
  })().catch((e) => {
    detectorPromise = null; // allow a retry later
    throw e;
  });
  return detectorPromise;
}

/** Starts downloading the detector early, so it's ready when the photo arrives. */
export function warmUpDetector() {
  loadDetector().catch(() => {});
}

/**
 * Finds the biggest face in a canvas.
 * Returns { found, frame, detected } where detected holds eye/nose/mouth points in pixels.
 */
export async function findFace(canvas) {
  const { width, height } = canvas;
  try {
    const detector = await loadDetector();
    const { detections } = detector.detect(canvas); // needs WebGL; without it we fall back to a guess
    const best = [...detections].sort((a, b) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height)[0];
    if (!best || best.keypoints.length < 4) return { found: false, frame: fallbackFrame(width, height), detected: {} };
    // BlazeFace keypoints: two eyes, nose tip, mouth, then the ears.
    const [eyeA, eyeB, nose, mouth] = best.keypoints.map((k) => ({ x: k.x * width, y: k.y * height }));
    const frame = frameFromEyes(eyeA, eyeB);
    const [leftEye, rightEye] = eyeA.x <= eyeB.x ? [eyeA, eyeB] : [eyeB, eyeA];
    return { found: true, frame, detected: { leftEye, rightEye, nose, mouth } };
  } catch (e) {
    console.warn("Face detection unavailable, using a best guess:", e);
    return { found: false, frame: fallbackFrame(width, height), detected: {}, failed: true };
  }
}
