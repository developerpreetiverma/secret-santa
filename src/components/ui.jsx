import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "react-router-dom";
import { AlertTriangle, Code2, Heart } from "lucide-react";
import GiftBox from "./GiftBox";

export const REPO_URL = "https://github.com/developerpreetiverma/secret-santa";

export function Footer() {
  return (
    <footer className="bg-pine-950 text-cream/70">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm sm:flex-row sm:px-6">
        <p className="flex items-center gap-1.5">
          Made with <Heart className="size-4 fill-berry text-berry" aria-label="love" /> and a lot of cookies. Free and open source (MIT).
        </p>
        <div className="flex items-center gap-5">
          <Link to="/gifts" className="hover:text-gold-light">
            Gift ideas
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1.5 hover:text-gold-light">
            <Code2 className="size-4" aria-hidden /> Source
          </a>
        </div>
      </div>
    </footer>
  );
}

/** Accessible confirm modal. */
export function ConfirmDialog({ open, title, children, confirmLabel = "Confirm", danger = false, onConfirm, onCancel }) {
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    confirmRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-pine-950/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel}>
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-md rounded-[28px] bg-cream p-6 shadow-2xl sm:p-8"
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`mb-4 grid size-12 place-items-center rounded-2xl ${danger ? "bg-berry/10 text-berry" : "bg-gold/20 text-gold-ink"}`}>
              <AlertTriangle className="size-6" aria-hidden />
            </div>
            <h2 id="confirm-title" className="text-2xl font-semibold">
              {title}
            </h2>
            <div className="mt-2 text-pine/75">{children}</div>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" className="btn-outline" onClick={onCancel}>
                Cancel
              </button>
              <button ref={confirmRef} type="button" className={danger ? "btn-primary" : "btn-gold"} onClick={onConfirm}>
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Festive empty / error state. */
export function EmptyState({ title, children, action, variant = "pine" }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
      <GiftBox size={130} variant={variant} state="idle" glow={false} />
      <h1 className="mt-8 text-3xl font-semibold sm:text-4xl text-balance">{title}</h1>
      <div className="mt-3 text-pine/70">{children}</div>
      {action && <div className="mt-8 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function SectionTitle({ number, title, children }) {
  return (
    <div className="mb-5 flex items-start gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pine font-display text-lg font-semibold text-gold-light">{number}</span>
      <div>
        <h2 className="text-2xl font-semibold sm:text-[1.7rem]">{title}</h2>
        {children && <p className="mt-0.5 text-sm text-pine/65">{children}</p>}
      </div>
    </div>
  );
}

export function Spinner({ label = "Loading" }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-cream/80">
      <motion.span className="block size-10 rounded-full border-4 border-gold/30 border-t-gold" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} />
      <span className="text-sm">{label}…</span>
    </div>
  );
}
