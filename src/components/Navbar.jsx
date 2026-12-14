import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Gift, Menu, Music, Music2, Sparkles, Volume2, VolumeX, X, Zap, ZapOff } from "lucide-react";
import { useSettings } from "../context/SettingsContext";
import { useEvent } from "../context/EventContext";

function useNavItems() {
  const { event } = useEvent();
  const hasEvent = Boolean(event && event.participants.length >= 3);
  return [
    { to: "/", label: "Home", end: true },
    { to: "/create", label: event ? "My event" : "Create" },
    { to: "/draw", label: "Draw names", hidden: !hasEvent },
    { to: "/share", label: "Reveal links", hidden: !event?.assignments },
    { to: "/gifts", label: "Gift ideas" },
  ].filter((item) => !item.hidden);
}

function SettingsToggles({ withLabels = false }) {
  const { sound, music, reducedMotion, toggleSound, toggleMusic, toggleReducedMotion } = useSettings();
  const items = [
    { on: music, toggle: toggleMusic, OnIcon: Music2, OffIcon: Music, label: music ? "Pause music" : "Play festive music", short: "Music" },
    { on: sound, toggle: toggleSound, OnIcon: Volume2, OffIcon: VolumeX, label: sound ? "Mute sound effects" : "Turn on sound effects", short: "Sound effects" },
    { on: !reducedMotion, toggle: toggleReducedMotion, OnIcon: Zap, OffIcon: ZapOff, label: reducedMotion ? "Turn animations on" : "Reduce motion", short: "Animations" },
  ];
  return (
    <div className={withLabels ? "grid gap-2" : "flex items-center gap-1"}>
      {items.map(({ on, toggle, OnIcon, OffIcon, label, short }) => {
        const Icon = on ? OnIcon : OffIcon;
        return withLabels ? (
          <button key={short} type="button" onClick={toggle} aria-pressed={on} className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3 text-left text-cream">
            <span className="flex items-center gap-3">
              <Icon className="size-5 text-gold" aria-hidden /> {short}
            </span>
            <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-gold" : "bg-white/20"}`}>
              <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
            </span>
          </button>
        ) : (
          <button
            key={short}
            type="button"
            onClick={toggle}
            aria-pressed={on}
            aria-label={label}
            title={label}
            className={`grid size-10 place-items-center rounded-full transition hover:bg-white/10 ${on ? "text-gold" : "text-cream/50"}`}
          >
            <Icon className="size-[18px]" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export default function Navbar() {
  const items = useNavItems();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-pine-900/85 text-cream backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6" aria-label="Main">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-berry shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition group-hover:rotate-[-8deg]">
            <Gift className="size-5 text-gold-light" aria-hidden />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">
            Secret <span className="text-gold italic">Santa</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `relative rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? "text-gold-light" : "text-cream/75 hover:text-cream"}`}
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-white/8" />}
                </>
              )}
            </NavLink>
          ))}
          <span className="mx-2 h-6 w-px bg-white/15" />
          <SettingsToggles />
        </div>

        <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-white/10 md:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
          <Menu className="size-6" aria-hidden />
        </button>
      </nav>

      {/* Portalled: the header's backdrop-filter would otherwise trap these fixed layers inside it. */}
      {createPortal(
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-pine-950/60 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="night fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-sm flex-col p-6 md:hidden"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
            >
              <div className="mb-8 flex items-center justify-between">
                <span className="font-display text-xl">
                  Secret <span className="text-gold italic">Santa</span>
                </span>
                <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="Close menu">
                  <X className="size-6" aria-hidden />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                {items.map((item, i) => (
                  <motion.div key={item.to} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i + 0.1 }}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `block rounded-2xl px-4 py-3 font-display text-2xl ${isActive ? "bg-white/10 text-gold-light" : "text-cream"}`}
                    >
                      {item.label}
                    </NavLink>
                  </motion.div>
                ))}
              </div>
              <div className="mt-auto">
                <p className="eyebrow mb-3 flex items-center gap-2 text-gold">
                  <Sparkles className="size-4" aria-hidden /> Settings
                </p>
                <SettingsToggles withLabels />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>,
      document.body
      )}
    </header>
  );
}
