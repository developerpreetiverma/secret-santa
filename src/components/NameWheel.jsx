import { useEffect, useRef } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { sfx } from "../utils/sound";
import { useSettings } from "../context/SettingsContext";

const SEGMENT_STYLES = [
  { fill: "#143D2B", text: "#FFF8EC" },
  { fill: "#C83B3B", text: "#FFF8EC" },
  { fill: "#FFF8EC", text: "#143D2B" },
  { fill: "#D9AE62", text: "#0e2a1d" },
];

function point(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
}

function truncate(name, max) {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

/**
 * A prize wheel. Increment `spinKey` to spin; it always lands on `targetId`,
 * which is the precomputed assignment. The wheel never decides anything.
 */
export default function NameWheel({ entries, targetId, spinKey, onSpinEnd, size = 360 }) {
  const rotation = useMotionValue(0);
  const lastSegment = useRef(-1);
  const lastTick = useRef(0);
  const { reducedMotion } = useSettings();
  const n = Math.max(entries.length, 1);
  const seg = 360 / n;
  const cx = 200;
  const cy = 200;
  const r = 186;

  useEffect(() => {
    if (!spinKey) return;
    const index = Math.max(0, entries.findIndex((e) => e.id === targetId));
    const center = (index + 0.5) * seg;
    // Land somewhere inside the segment, not always dead centre.
    const jitter = (Math.random() - 0.5) * seg * 0.6;
    const current = rotation.get();
    const wanted = -(center + jitter);
    const delta = (((wanted - current) % 360) + 360) % 360;
    const target = current + delta + (reducedMotion ? 0 : 360 * (5 + Math.floor(Math.random() * 2)));

    const controls = animate(rotation, target, {
      duration: reducedMotion ? 0.6 : 5.6,
      ease: [0.12, 0.75, 0.18, 1],
      onUpdate: (v) => {
        const pointerAngle = ((-v % 360) + 360) % 360;
        const segment = Math.floor(pointerAngle / seg);
        const now = performance.now();
        if (segment !== lastSegment.current && now - lastTick.current > 35) {
          lastSegment.current = segment;
          lastTick.current = now;
          sfx.tick();
        }
      },
      onComplete: () => onSpinEnd?.(),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey]);

  const fontSize = Math.max(9, Math.min(20, 300 / n));
  const maxChars = n > 24 ? 8 : n > 12 ? 11 : 14;

  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
      {/* Pointer */}
      <div className="absolute top-0 left-1/2 z-20 -translate-x-1/2 -translate-y-1">
        <svg width="44" height="52" viewBox="0 0 44 52" aria-hidden>
          <path d="M22 50 L4 14 A20 20 0 1 1 40 14 Z" fill="#C83B3B" stroke="#D9AE62" strokeWidth="3" />
          <circle cx="22" cy="18" r="6" fill="#FFF8EC" />
        </svg>
      </div>

      <div className="absolute inset-0 rounded-full p-[3%]" style={{ background: "conic-gradient(from 0deg, #b98d40, #ecd09a, #b98d40, #ecd09a, #b98d40)", boxShadow: "0 30px 60px -20px rgba(8,25,15,0.6)" }}>
        <motion.svg viewBox="0 0 400 400" className="h-full w-full" style={{ rotate: rotation }} role="img" aria-label={`Wheel with ${entries.length} names`}>
          {entries.map((entry, i) => {
            const a0 = i * seg;
            const a1 = (i + 1) * seg;
            const [x0, y0] = point(cx, cy, r, a0);
            const [x1, y1] = point(cx, cy, r, a1);
            const style = SEGMENT_STYLES[(n % 4 === 1 && i === n - 1 ? 1 : i) % 4];
            const path = n === 1 ? `M${cx} ${cy - r} A${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z` : `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
            return (
              <g key={entry.id}>
                <path d={path} fill={style.fill} stroke="rgba(217,174,98,0.6)" strokeWidth="1.5" />
                <g transform={`rotate(${a0 + seg / 2 - 90} ${cx} ${cy})`}>
                  <text x={cx + r - 16} y={cy} textAnchor="end" dominantBaseline="middle" fill={style.text} fontSize={fontSize} fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
                    {truncate(entry.name, maxChars)}
                  </text>
                </g>
              </g>
            );
          })}
          {/* Rim pegs */}
          {entries.map((entry, i) => {
            const [x, y] = point(cx, cy, r - 4, i * seg);
            return <circle key={`peg-${entry.id}`} cx={x} cy={y} r="3.2" fill="#ecd09a" />;
          })}
          <circle cx={cx} cy={cy} r="36" fill="#0e2a1d" stroke="#D9AE62" strokeWidth="4" />
          <path d="M200 176 l5.6 11.6 12.8 1.8 -9.3 8.9 2.3 12.7 -11.4 -6.1 -11.4 6.1 2.3 -12.7 -9.3 -8.9 12.8 -1.8 z" fill="#D9AE62" />
        </motion.svg>
      </div>
    </div>
  );
}
