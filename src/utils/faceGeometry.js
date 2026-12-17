/**
 * Face geometry for "Santa Me": where the eyes are, how far apart and how tilted.
 * Everything else (hat size, how big the person is drawn) is derived from this.
 */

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
  return { mid: { x: width / 2, y: height * 0.38 }, dist: Math.min(width, height) * 0.16, angle: 0 };
}

/**
 * How to draw a photo so its eyes land at (x, y) with eyeDist pixels between them.
 * Returns the drawImage rectangle. A scale floor keeps the photo reaching `minBottom`,
 * so a tight selfie doesn't end in mid-air; `maxGrow` caps that enlargement.
 */
export function placePhoto(frame, photoW, photoH, { x, y, eyeDist, minBottom = 0, maxGrow = 1.5 }) {
  let scale = eyeDist / frame.dist;
  const below = photoH - frame.mid.y;
  if (minBottom && below > 0 && y + below * scale < minBottom) {
    scale = Math.min(scale * maxGrow, (minBottom - y) / below);
  }
  return { dx: x - frame.mid.x * scale, dy: y - frame.mid.y * scale, dw: photoW * scale, dh: photoH * scale, scale };
}

// Hat brim: this many eye-distances above the eyes, and this many wide.
const HAT_LIFT = 0.92;
const HAT_WIDTH = 2.5;

/** Brim centre and width for a Santa hat, in photo pixels, sitting on the forehead. */
export function hatPlacement(frame) {
  const up = { x: Math.sin(frame.angle), y: -Math.cos(frame.angle) };
  const lift = frame.dist * HAT_LIFT;
  return { x: frame.mid.x + up.x * lift, y: frame.mid.y + up.y * lift, width: frame.dist * HAT_WIDTH, angle: frame.angle };
}

/** The inverse: the face a hat placed by hand implies (the user's placement is the truth). */
export function frameFromHat(hat) {
  const dist = hat.width / HAT_WIDTH;
  const up = { x: Math.sin(hat.angle), y: -Math.cos(hat.angle) };
  return { mid: { x: hat.x - up.x * dist * HAT_LIFT, y: hat.y - up.y * dist * HAT_LIFT }, dist, angle: hat.angle };
}
