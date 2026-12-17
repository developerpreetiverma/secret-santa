import { describe, expect, it } from "vitest";
import { fallbackFrame, frameFromEyes, frameFromHat, hatPlacement, placePhoto } from "../faceGeometry";

describe("face geometry", () => {
  it("measures eye midpoint, distance and tilt in either order", () => {
    const f = frameFromEyes({ x: 160, y: 140 }, { x: 100, y: 200 });
    expect(f.mid).toEqual({ x: 130, y: 170 });
    expect(f.dist).toBeCloseTo(Math.hypot(60, 60), 6);
    expect(f.angle).toBeCloseTo(-Math.PI / 4, 6);
  });

  it("places a photo so the eyes land on the anchor at the requested size", () => {
    const frame = frameFromEyes({ x: 400, y: 500 }, { x: 600, y: 500 });
    const p = placePhoto(frame, 1000, 2000, { x: 540, y: 600, eyeDist: 150 });
    expect(p.scale).toBeCloseTo(0.75, 6);
    expect(p.dx + 500 * p.scale).toBeCloseTo(540, 6);
    expect(p.dy + 500 * p.scale).toBeCloseTo(600, 6);
  });

  it("grows a tight selfie so it reaches the bottom, within the cap", () => {
    const frame = frameFromEyes({ x: 300, y: 500 }, { x: 700, y: 500 });
    const reach = placePhoto(frame, 1000, 2000, { x: 540, y: 600, eyeDist: 150, minBottom: 1350 });
    expect(reach.dy + reach.dh).toBeCloseTo(1350, 6);
    const capped = placePhoto(frame, 1000, 600, { x: 540, y: 600, eyeDist: 150, minBottom: 1350, maxGrow: 1.5 });
    expect(capped.scale).toBeCloseTo((150 / 400) * 1.5, 6);
  });

  it("puts the hat above the eyes, following the tilt", () => {
    const level = hatPlacement(frameFromEyes({ x: 0, y: 100 }, { x: 100, y: 100 }));
    expect(level.x).toBeCloseTo(50, 6);
    expect(level.y).toBeLessThan(100);
    expect(level.width).toBeCloseTo(250, 6);
    const tilted = hatPlacement(frameFromEyes({ x: 0, y: 0 }, { x: 100, y: 30 }));
    expect(tilted.x).toBeGreaterThan(50); // head leans right, so the hat moves right
  });

  it("recovers the face from a hand-placed hat", () => {
    const frame = frameFromEyes({ x: 210, y: 400 }, { x: 330, y: 430 });
    const back = frameFromHat(hatPlacement(frame));
    expect(back.mid.x).toBeCloseTo(frame.mid.x, 6);
    expect(back.mid.y).toBeCloseTo(frame.mid.y, 6);
    expect(back.dist).toBeCloseTo(frame.dist, 6);
    expect(back.angle).toBeCloseTo(frame.angle, 6);
  });

  it("guesses a sensible face when none is detected", () => {
    const f = fallbackFrame(1000, 1400);
    expect(f.mid).toEqual({ x: 500, y: 532 });
    expect(f.dist).toBe(160);
    expect(f.angle).toBe(0);
  });
});
