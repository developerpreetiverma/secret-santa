import { useEffect, useRef, useState } from "react";
import { Maximize2, RotateCcw, RotateCw } from "lucide-react";
import { drawSantaHat } from "../utils/santaStudio";

/**
 * The whole photo with a live Santa hat on it. One finger (or the mouse) drags the hat,
 * two fingers pinch to resize and twist it, the mouse wheel resizes, and sliders do both
 * for anyone who prefers them. Hat coordinates are in photo pixels.
 */
export default function HatAdjuster({ photo, hat, onChange, onReset }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Fit the photo inside the box, never taller than most of the screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const maxW = el.clientWidth;
      // Leave room for the header, title, sliders and button so the step fits one screen.
      const maxH = Math.max(200, Math.min(window.innerHeight - 400, 720));
      const k = Math.min(maxW / photo.width, maxH / photo.height);
      setSize({ w: Math.round(photo.width * k), h: Math.round(photo.height * k) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [photo]);

  const scale = size.w / photo.width || 1;

  useEffect(() => {
    const c = canvas.current;
    if (!c || !size.w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(photo, 0, 0, size.w, size.h);
    drawSantaHat(ctx, { x: hat.x * scale, y: hat.y * scale, width: hat.width * scale, angle: hat.angle });
  }, [photo, hat, size, scale]);

  const pointerPair = () => {
    const [a, b] = [...pointers.current.values()];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  const startGesture = () => {
    if (pointers.current.size === 1) {
      const [p] = pointers.current.values();
      gesture.current = { kind: "drag", from: p, hat };
    } else if (pointers.current.size === 2) {
      gesture.current = { kind: "pinch", from: pointerPair(), hat };
    }
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "drag" && pointers.current.size === 1) {
      const [p] = pointers.current.values();
      onChange({ ...g.hat, x: g.hat.x + (p.x - g.from.x) / scale, y: g.hat.y + (p.y - g.from.y) / scale });
    } else if (g.kind === "pinch" && pointers.current.size === 2) {
      const now = pointerPair();
      onChange({ ...g.hat, width: clampWidth(g.hat.width * (now.dist / g.from.dist)), angle: g.hat.angle + (now.angle - g.from.angle) });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    startGesture(); // lifting one finger of a pinch continues as a drag
  };

  const minW = photo.width * 0.06;
  const maxW = photo.width * 0.95;
  const clampWidth = (w) => Math.max(minW, Math.min(maxW, w));

  const onWheel = (e) => {
    e.preventDefault();
    onChange({ ...hat, width: clampWidth(hat.width * (e.deltaY < 0 ? 1.06 : 1 / 1.06)) });
  };

  // React's onWheel is passive, so attach a real listener that may preventDefault.
  const wheelRef = useRef(onWheel);
  wheelRef.current = onWheel;
  useEffect(() => {
    const c = canvas.current;
    const handler = (e) => wheelRef.current(e);
    c?.addEventListener("wheel", handler, { passive: false });
    return () => c?.removeEventListener("wheel", handler);
  }, []);

  const degrees = Math.round((hat.angle * 180) / Math.PI);

  return (
    <div>
      <div ref={box} className="flex justify-center">
        <canvas
          ref={canvas}
          style={{ width: size.w, height: size.h }}
          className="cursor-grab touch-none rounded-[20px] shadow-lift select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label="Your photo with a Santa hat. Drag the hat to move it, pinch to resize or tilt it."
          role="img"
        />
      </div>

      <div className="mx-auto mt-3 grid max-w-sm gap-2">
        <label className="flex items-center gap-3 text-sm">
          <Maximize2 className="size-4 shrink-0 text-gold" aria-hidden />
          <span className="w-10 shrink-0 text-cream/70">Size</span>
          <input
            type="range"
            min={minW}
            max={maxW}
            step={(maxW - minW) / 200}
            value={hat.width}
            onChange={(e) => onChange({ ...hat, width: Number(e.target.value) })}
            className="w-full accent-[var(--color-gold)]"
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <RotateCw className="size-4 shrink-0 text-gold" aria-hidden />
          <span className="w-10 shrink-0 text-cream/70">Tilt</span>
          <input
            type="range"
            min={-45}
            max={45}
            step={1}
            value={Math.max(-45, Math.min(45, degrees))}
            onChange={(e) => onChange({ ...hat, angle: (Number(e.target.value) * Math.PI) / 180 })}
            className="w-full accent-[var(--color-gold)]"
          />
        </label>
        <button type="button" onClick={onReset} className="btn-ghost btn-sm mx-auto py-1 text-xs text-cream/70 hover:bg-white/10 hover:text-cream">
          <RotateCcw className="size-4" aria-hidden /> Put it back where it was
        </button>
      </div>
    </div>
  );
}
