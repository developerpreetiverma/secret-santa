import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { CameraOff, ImagePlus, RefreshCcw, X } from "lucide-react";

/**
 * Full-screen selfie camera. Uses getUserMedia (works on https and localhost), mirrors the
 * front camera like a mirror, and hands back a canvas. Falls back to "upload instead" when
 * the camera is blocked or missing.
 */
export default function CameraCapture({ onCapture, onClose, onUpload }) {
  const video = useRef(null);
  const stream = useRef(null);
  const [facing, setFacing] = useState("user");
  const [state, setState] = useState("starting"); // starting | live | error
  const [error, setError] = useState("");
  const [canFlip, setCanFlip] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const stop = () => stream.current?.getTracks().forEach((t) => t.stop());
    (async () => {
      setState("starting");
      stop();
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser can't open the camera here. You can upload a photo instead.");
        setState("error");
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1440 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
        setState("live");
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
      } catch (e) {
        if (cancelled) return;
        setError(
          e?.name === "NotAllowedError"
            ? "Camera access is blocked. Allow it in your browser settings, or upload a photo instead."
            : e?.name === "NotFoundError" || e?.name === "OverconstrainedError"
              ? "No camera found on this device. You can upload a photo instead."
              : "Couldn't start the camera. You can upload a photo instead."
        );
        setState("error");
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing]);

  // Escape closes; the page behind shouldn't scroll while the camera is open.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (facing === "user") {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    setFlash(true);
    setTimeout(() => onCapture(c), 180);
  };

  return createPortal(
    <motion.div className="fixed inset-0 z-[70] flex flex-col bg-black text-cream" initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="dialog" aria-modal="true" aria-label="Take a selfie">
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />

        {state === "live" && (
          <>
            {/* Face guide: the oval's huge shadow dims everything around it. */}
            <div className="pointer-events-none absolute top-[44%] left-1/2 aspect-[3/4] h-[46%] max-w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-dashed border-gold/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
            <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm font-semibold text-cream/90 drop-shadow">Fit your face in the oval · good light helps</p>
          </>
        )}

        {state === "starting" && <p className="absolute inset-0 grid place-items-center text-sm text-cream/70">Opening camera…</p>}

        {state === "error" && (
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <div className="max-w-xs">
              <CameraOff className="mx-auto size-12 text-gold" aria-hidden />
              <p className="mt-4 text-cream/85">{error}</p>
              <button type="button" className="btn-gold mt-6 w-full" onClick={onUpload}>
                <ImagePlus className="size-5" aria-hidden /> Upload a photo
              </button>
            </div>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-black/40 backdrop-blur" aria-label="Close camera">
            <X className="size-6" aria-hidden />
          </button>
          {canFlip && state === "live" && (
            <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="grid size-11 place-items-center rounded-full bg-black/40 backdrop-blur" aria-label="Switch camera">
              <RefreshCcw className="size-5" aria-hidden />
            </button>
          )}
        </div>

        {flash && <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.4 }} />}
      </div>

      <div className="flex items-center justify-between bg-black px-8 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onUpload} className="grid size-12 place-items-center rounded-2xl bg-white/10" aria-label="Upload a photo instead">
          <ImagePlus className="size-6" aria-hidden />
        </button>
        <button
          type="button"
          onClick={shoot}
          disabled={state !== "live"}
          className="grid size-20 place-items-center rounded-full border-4 border-white transition active:scale-90 disabled:opacity-40"
          aria-label="Take photo"
        >
          <span className="size-16 rounded-full bg-white" />
        </button>
        <span className="size-12" aria-hidden />
      </div>
    </motion.div>,
    document.body
  );
}
