import { describe, expect, it } from "vitest";
import { DEFAULT_FEATURES, FACE, fallbackFrame, featuresInFaceSpace, frameFromEyes, toFaceSpace } from "../faceGeometry";

const close = (p, q) => {
  expect(p.x).toBeCloseTo(q.x, 6);
  expect(p.y).toBeCloseTo(q.y, 6);
};

describe("face alignment", () => {
  it("puts detected eyes exactly where the costumes expect them", () => {
    const left = { x: 410, y: 300 };
    const right = { x: 530, y: 310 };
    const frame = frameFromEyes(right, left); // order doesn't matter
    close(toFaceSpace(left, frame), DEFAULT_FEATURES.leftEye);
    close(toFaceSpace(right, frame), DEFAULT_FEATURES.rightEye);
  });

  it("levels a tilted head and normalises its size", () => {
    const left = { x: 100, y: 200 };
    const right = { x: 160, y: 140 }; // 45° tilt, ~85px apart
    const frame = frameFromEyes(left, right);
    expect(frame.angle).toBeCloseTo(-Math.PI / 4, 6);
    const l = toFaceSpace(left, frame);
    const r = toFaceSpace(right, frame);
    expect(r.y - l.y).toBeCloseTo(0, 6);
    expect(r.x - l.x).toBeCloseTo(FACE.EYE_DIST, 6);
  });

  it("applies the manual move and zoom around the eye line", () => {
    const frame = frameFromEyes({ x: 0, y: 0 }, { x: 100, y: 0 });
    const p = toFaceSpace({ x: 100, y: 0 }, frame, { dx: 10, dy: -20, zoom: 1.5 });
    close(p, { x: FACE.CX + 10 + 1.5 * (FACE.EYE_DIST / 2), y: FACE.EYES_Y - 20 });
  });

  it("uses detected nose and mouth, and defaults when they are missing", () => {
    const frame = frameFromEyes({ x: 0, y: 0 }, { x: 100, y: 0 });
    const withNose = featuresInFaceSpace(frame, {}, { nose: { x: 50, y: 70 } });
    close(withNose.nose, { x: FACE.CX, y: FACE.EYES_Y + 140 });
    close(withNose.mouth, DEFAULT_FEATURES.mouth);
    const moved = featuresInFaceSpace(frame, { dx: 30, dy: 0, zoom: 1 });
    close(moved.nose, { x: DEFAULT_FEATURES.nose.x + 30, y: DEFAULT_FEATURES.nose.y });
  });

  it("guesses a sensible face when none is detected", () => {
    const f = fallbackFrame(1000, 1400);
    expect(f.mid).toEqual({ x: 500, y: 588 });
    expect(f.dist).toBe(200);
    expect(f.angle).toBe(0);
  });
});
