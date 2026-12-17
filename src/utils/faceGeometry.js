/**
 * Face alignment for the "Santa Me" looks.
 *
 * Every photo is mapped into a fixed "face space" (FACE.W x FACE.H) where the eyes always
 * sit level at EYES_Y, EYE_DIST apart. Costumes are drawn around FACE.OVAL, so they fit
 * any photo without per-look tuning.
 */
export const FACE = {
  W: 600,
  H: 800,
  CX: 300,
  EYES_Y: 300,
  EYE_DIST: 200,
  // Forehead to chin, cheek to cheek, relative to the eyes above.
  OVAL: { cx: 300, cy: 372, rx: 190, ry: 252 },
};

/** Where a nose and mouth usually sit when nothing better is known. */
export const DEFAULT_FEATURES = {
  leftEye: { x: FACE.CX - FACE.EYE_DIST / 2, y: FACE.EYES_Y },
  rightEye: { x: FACE.CX + FACE.EYE_DIST / 2, y: FACE.EYES_Y },
  nose: { x: FACE.CX, y: FACE.EYES_Y + 0.58 * FACE.EYE_DIST },
  mouth: { x: FACE.CX, y: FACE.EYES_Y + 0.98 * FACE.EYE_DIST },
};

/** Frame (eye midpoint, eye distance, tilt) from two eye points in image pixels. */
export function frameFromEyes(a, b) {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  const dx = right.x - left.x;
  const dy = right.y - left.y;
  return {
    mid: { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 },
    dist: Math.max(1, Math.hypot(dx, dy)),
    angle: Math.atan2(dy, dx),
  };
}

/** A best guess when no face is found: a selfie-sized face a little above centre. */
export function fallbackFrame(width, height) {
  return { mid: { x: width / 2, y: height * 0.42 }, dist: Math.min(width, height) * 0.2, angle: 0 };
}

/**
 * Canvas transform from image pixels into face space, including the user's manual
 * adjustment (dx/dy in face-space pixels, zoom as a multiplier).
 */
export function faceTransform(frame, adjust = {}) {
  const { dx = 0, dy = 0, zoom = 1 } = adjust;
  return {
    scale: (FACE.EYE_DIST / frame.dist) * zoom,
    angle: -frame.angle,
    origin: frame.mid,
    tx: FACE.CX + dx,
    ty: FACE.EYES_Y + dy,
  };
}

/** Maps an image-pixel point into face space. */
export function toFaceSpace(point, frame, adjust) {
  const t = faceTransform(frame, adjust);
  const x = point.x - t.origin.x;
  const y = point.y - t.origin.y;
  const cos = Math.cos(t.angle);
  const sin = Math.sin(t.angle);
  return { x: t.tx + (x * cos - y * sin) * t.scale, y: t.ty + (x * sin + y * cos) * t.scale };
}

/** Face-space features for a frame; detected nose/mouth win over the defaults. */
export function featuresInFaceSpace(frame, adjust, detected = {}) {
  const map = (p) => toFaceSpace(p, frame, adjust);
  const { dx = 0, dy = 0, zoom = 1 } = adjust ?? {};
  // Without detection, defaults move with the manual adjustment like the photo does.
  const shift = (p) => ({ x: FACE.CX + dx + (p.x - FACE.CX) * zoom, y: FACE.EYES_Y + dy + (p.y - FACE.EYES_Y) * zoom });
  return {
    leftEye: detected.leftEye ? map(detected.leftEye) : shift(DEFAULT_FEATURES.leftEye),
    rightEye: detected.rightEye ? map(detected.rightEye) : shift(DEFAULT_FEATURES.rightEye),
    nose: detected.nose ? map(detected.nose) : shift(DEFAULT_FEATURES.nose),
    mouth: detected.mouth ? map(detected.mouth) : shift(DEFAULT_FEATURES.mouth),
  };
}
