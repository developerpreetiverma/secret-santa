import { motion } from "framer-motion";

const BULB_COLORS = ["#C83B3B", "#D9AE62", "#FFFFFF", "#6FBF8F", "#E8756A"];

/** A swagged string of twinkling lights. */
export function StringLights({ count = 18, className = "" }) {
  return (
    <div aria-hidden className={`pointer-events-none relative h-10 w-full overflow-hidden ${className}`}>
      <svg className="absolute inset-x-0 top-0 h-6 w-full" preserveAspectRatio="none" viewBox="0 0 100 10">
        <path d="M0 1 Q 12.5 9 25 1 T 50 1 T 75 1 T 100 1" fill="none" stroke="rgba(255,248,236,0.35)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: count }, (_, i) => {
        const x = (i + 0.5) / count;
        // Follow the same quadratic swag as the wire (4 swags).
        const phase = (x * 4) % 1;
        const y = 4 + 32 * phase * (1 - phase);
        const color = BULB_COLORS[i % BULB_COLORS.length];
        return (
          <span
            key={i}
            className="twinkle absolute block h-3 w-2 rounded-b-full rounded-t-sm"
            style={{ left: `${x * 100}%`, top: y, color, background: color, animationDelay: `${(i % 5) * 0.45}s` }}
          />
        );
      })}
    </div>
  );
}

/** Stylised Christmas tree illustration. */
export function ChristmasTree({ className = "" }) {
  const baubles = [
    [92, 118, "#C83B3B"], [128, 132, "#D9AE62"], [70, 170, "#D9AE62"], [116, 178, "#FFF8EC"],
    [150, 190, "#C83B3B"], [56, 226, "#FFF8EC"], [100, 232, "#C83B3B"], [144, 240, "#D9AE62"], [178, 230, "#FFF8EC"],
  ];
  return (
    <svg viewBox="0 0 220 300" className={className} aria-hidden>
      <defs>
        <linearGradient id="tree-a" x1="0" x2="1">
          <stop offset="0" stopColor="#1f5a3f" />
          <stop offset="1" stopColor="#0e2a1d" />
        </linearGradient>
        <radialGradient id="star-glow">
          <stop offset="0" stopColor="#ecd09a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ecd09a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="96" y="262" width="28" height="30" rx="4" fill="#6b4a2b" />
      <path d="M110 40 L190 150 L150 150 L205 230 L160 230 L210 268 L10 268 L60 230 L15 230 L70 150 L30 150 Z" fill="url(#tree-a)" />
      <path d="M110 40 L190 150 L150 150 L205 230 L160 230 L210 268 L110 268 Z" fill="#000" opacity="0.18" />
      <path d="M52 158 Q 110 186 170 150 M38 238 Q 110 262 186 226" stroke="#D9AE62" strokeWidth="2.5" fill="none" strokeDasharray="1 7" strokeLinecap="round" />
      {baubles.map(([cx, cy, fill], i) => (
        <circle key={i} cx={cx} cy={cy} r="7.5" fill={fill} stroke="rgba(0,0,0,0.15)" />
      ))}
      <circle cx="110" cy="36" r="34" fill="url(#star-glow)" />
      <path d="M110 14 l6.5 13.5 14.8 2 -10.8 10.3 2.7 14.7 -13.2 -7.1 -13.2 7.1 2.7 -14.7 -10.8 -10.3 14.8 -2 z" fill="#D9AE62" />
    </svg>
  );
}

/** A hanging bauble with an optional label. */
export function Ornament({ color = "#C83B3B", size = 48, children, swing = true, delay = 0, string = 0 }) {
  return (
    <motion.div
      className="flex flex-col items-center"
      style={{ transformOrigin: "50% 0%" }}
      animate={swing ? { rotate: [-4, 4, -4] } : undefined}
      transition={{ duration: 4 + (delay % 2), repeat: Infinity, ease: "easeInOut", delay }}
    >
      {string > 0 && <div className="w-px bg-gold/60" style={{ height: string }} />}
      <div className="h-2 w-3 rounded-t-sm bg-gold" />
      <div
        className="grid place-items-center rounded-full text-center font-bold"
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.65), ${color} 38%, color-mix(in srgb, ${color} 70%, black))`,
          boxShadow: `0 8px 20px -8px ${color}`,
        }}
      >
        {children}
      </div>
    </motion.div>
  );
}

/** A folded paper chit with a name, like the ones in the bowl. */
export function NameChit({ name, rotate = 0, className = "" }) {
  return (
    <div
      className={`rounded-md bg-cream px-3 py-1.5 font-display text-sm font-semibold whitespace-nowrap text-pine shadow-[0_6px_14px_-6px_rgba(8,25,15,0.5)] ${className}`}
      style={{ transform: `rotate(${rotate}deg)`, backgroundImage: "linear-gradient(180deg, transparent 48%, rgba(20,61,43,0.07) 50%, transparent 52%)" }}
    >
      {name}
    </div>
  );
}

export function Sparkle({ className = "", style }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden>
      <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0Z" fill="currentColor" />
    </svg>
  );
}
