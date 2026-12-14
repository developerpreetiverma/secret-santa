import { useEffect, useRef } from "react";
import { useSettings } from "../context/SettingsContext";

/**
 * Canvas snowfall that fills its positioned parent. Pauses when the tab is
 * hidden and turns into a few still flakes when reduced motion is on.
 */
export default function Snowfall({ density = 1, className = "" }) {
  const canvasRef = useRef(null);
  const { reducedMotion } = useSettings();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;

    const makeFlake = (y) => ({
      x: Math.random() * width,
      y: y ?? Math.random() * height,
      r: 0.8 + Math.random() * 2.6,
      speed: 0.25 + Math.random() * 0.8,
      drift: Math.random() * Math.PI * 2,
      sway: 0.2 + Math.random() * 0.6,
      alpha: 0.35 + Math.random() * 0.55,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(110, (width * height) / 14000) * density);
      flakes = Array.from({ length: count }, () => makeFlake());
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = () => {
      for (const f of flakes) {
        f.drift += 0.01;
        f.y += f.speed;
        f.x += Math.sin(f.drift) * f.sway;
        if (f.y > height + 5) Object.assign(f, makeFlake(-5));
        if (f.x > width + 5) f.x = -5;
        if (f.x < -5) f.x = width + 5;
      }
      draw();
      frame = requestAnimationFrame(step);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reducedMotion) frame = requestAnimationFrame(step);
    };

    if (reducedMotion) {
      flakes = flakes.slice(0, Math.ceil(flakes.length / 3));
      draw();
    } else {
      frame = requestAnimationFrame(step);
      document.addEventListener("visibilitychange", onVisibility);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density, reducedMotion]);

  return <canvas ref={canvasRef} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
