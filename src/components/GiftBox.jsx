import { motion } from "framer-motion";

const VARIANTS = {
  berry: { body: ["#d4473f", "#a52e2e"], lid: ["#df5348", "#b23333"], ribbon: "#D9AE62", ribbonShade: "#b98d40", dots: "rgba(255,255,255,0.10)" },
  pine: { body: ["#215a41", "#0e2a1d"], lid: ["#29694c", "#163f2d"], ribbon: "#D9AE62", ribbonShade: "#b98d40", dots: "rgba(255,255,255,0.07)" },
  cream: { body: ["#fffaf1", "#efdfc2"], lid: ["#ffffff", "#f3e6cf"], ribbon: "#C83B3B", ribbonShade: "#9e2b2b", dots: "rgba(200,59,59,0.10)" },
  gold: { body: ["#e7c27f", "#b98d40"], lid: ["#efd197", "#c99d4f"], ribbon: "#C83B3B", ribbonShade: "#9e2b2b", dots: "rgba(255,255,255,0.18)" },
};

/**
 * A wrapped present drawn with plain elements.
 * state: "idle" (gentle bob) | "shaking" | "open" | "still"
 * Children are revealed rising out of the box when it opens.
 */
export default function GiftBox({ size = 220, variant = "berry", state = "idle", shake = 1, children, className = "", glow = true }) {
  const v = VARIANTS[variant] ?? VARIANTS.berry;
  const bodyH = size * 0.7;
  const lidH = size * 0.2;
  const ribbonW = size * 0.15;
  const bow = size * 0.3;
  const open = state === "open";

  const containerAnim =
    state === "shaking"
      ? {
          rotate: [0, -4 * shake, 4 * shake, -3 * shake, 3 * shake, 0],
          y: [0, -3 * shake, 0, -4 * shake, 0],
          transition: { duration: Math.max(0.18, 0.42 / shake), repeat: Infinity, ease: "easeInOut" },
        }
      : state === "idle"
        ? { y: [0, -8, 0], rotate: 0, transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }
        : { y: 0, rotate: 0 };

  return (
    <div className={`relative ${className}`} style={{ width: size, height: bodyH + lidH + bow * 0.7 }}>
      {/* Light rays */}
      {glow && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute left-1/2 rounded-full"
          style={{
            width: size * 2.2,
            height: size * 2.2,
            bottom: bodyH * 0.2,
            marginLeft: -size * 1.1,
            background: "radial-gradient(circle, rgba(236,208,154,0.75) 0%, rgba(217,174,98,0.25) 35%, transparent 65%)",
          }}
          initial={false}
          animate={{ opacity: open ? 1 : 0, scale: open ? 1 : 0.4, rotate: open ? 30 : 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      )}

      <motion.div className="absolute inset-0" animate={containerAnim}>
        {/* What comes out of the box sits behind the front of the box. */}
        <motion.div
          className="absolute left-1/2 z-0 flex -translate-x-1/2 justify-center"
          style={{ bottom: bodyH * 0.5 }}
          initial={false}
          animate={open ? { y: -bodyH * 0.65, opacity: 1, scale: 1 } : { y: bodyH * 0.2, opacity: 0, scale: 0.6 }}
          transition={open ? { type: "spring", stiffness: 140, damping: 14, delay: 0.25 } : { duration: 0.2 }}
        >
          {children}
        </motion.div>

        {/* Body */}
        <div
          className="absolute bottom-0 left-0 z-10 overflow-hidden"
          style={{
            width: size,
            height: bodyH,
            borderRadius: `${size * 0.035}px ${size * 0.035}px ${size * 0.08}px ${size * 0.08}px`,
            background: `radial-gradient(${v.dots} 18%, transparent 20%) 0 0 / ${size * 0.13}px ${size * 0.13}px, linear-gradient(160deg, ${v.body[0]}, ${v.body[1]})`,
            boxShadow: `inset 0 -${size * 0.04}px ${size * 0.08}px rgba(0,0,0,0.18), 0 ${size * 0.08}px ${size * 0.12}px -${size * 0.05}px rgba(8,25,15,0.45)`,
          }}
        >
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2" style={{ width: ribbonW, background: `linear-gradient(90deg, ${v.ribbonShade}, ${v.ribbon} 30%, ${v.ribbon} 70%, ${v.ribbonShade})` }} />
          <div className="absolute inset-x-0 top-0" style={{ height: size * 0.05, background: "linear-gradient(rgba(0,0,0,0.25), transparent)" }} />
        </div>

        {/* Lid + bow */}
        <motion.div
          className="absolute z-20"
          style={{ left: -size * 0.04, bottom: bodyH - size * 0.01, width: size * 1.08, height: lidH, transformOrigin: "85% 100%" }}
          initial={false}
          animate={open ? { y: -size * 0.12, x: size * 0.72, rotate: 52 } : { y: 0, x: 0, rotate: 0 }}
          transition={open ? { type: "spring", stiffness: 160, damping: 13 } : { duration: 0.3 }}
        >
          <div
            className="absolute inset-0"
            style={{
              borderRadius: size * 0.035,
              background: `linear-gradient(170deg, ${v.lid[0]}, ${v.lid[1]})`,
              boxShadow: `0 ${size * 0.02}px ${size * 0.03}px rgba(0,0,0,0.2), inset 0 2px 0 rgba(255,255,255,0.25)`,
            }}
          />
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2" style={{ width: ribbonW, background: `linear-gradient(90deg, ${v.ribbonShade}, ${v.ribbon} 30%, ${v.ribbon} 70%, ${v.ribbonShade})` }} />
          {/* Bow loops */}
          <div className="absolute left-1/2" style={{ bottom: lidH * 0.8, width: 0, height: 0 }}>
            {[-1, 1].map((side) => (
              <div
                key={side}
                className="absolute"
                style={{
                  width: bow,
                  height: bow * 0.62,
                  left: side < 0 ? -bow * 0.95 : -bow * 0.05,
                  bottom: -bow * 0.12,
                  borderRadius: "50%",
                  border: `${bow * 0.16}px solid ${v.ribbon}`,
                  borderColor: `${v.ribbon} ${v.ribbonShade} ${v.ribbonShade} ${v.ribbon}`,
                  transform: `rotate(${side * -22}deg)`,
                }}
              />
            ))}
            <div
              className="absolute rounded-full"
              style={{ width: bow * 0.3, height: bow * 0.3, left: -bow * 0.15, bottom: -bow * 0.02, background: `radial-gradient(circle at 35% 30%, #f3dcae, ${v.ribbon} 55%, ${v.ribbonShade})` }}
            />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
