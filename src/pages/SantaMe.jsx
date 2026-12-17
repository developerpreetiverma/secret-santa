import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, Download, ImagePlus, Lock, Minus, Move, Plus, RotateCcw, Share2 } from "lucide-react";
import Snowfall from "../components/Snowfall";
import { Spinner } from "../components/ui";
import { useToast } from "../context/AppContext";
import { faceTransform, featuresInFaceSpace, FACE } from "../utils/faceGeometry";
import { findFace, warmUpDetector } from "../utils/faceDetect";
import { alignFace, CARD, LOOKS, makeCanvas, renderLook, skinTone, SLOT } from "../utils/santaArt";

const MAX_SIDE = 2000;
const NO_ADJUST = { dx: 0, dy: 0, zoom: 1 };

/** Loads a picked file into a canvas no bigger than MAX_SIDE (the browser applies EXIF rotation). */
function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = makeCanvas(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file doesn't look like a photo. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

const fontsReady = () =>
  Promise.all(['700 68px Fraunces', '700 30px "Plus Jakarta Sans"', '800 56px "Plus Jakarta Sans"'].map((f) => document.fonts?.load(f).catch(() => {}))).catch(() => {});

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

function toBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
}

export default function SantaMe() {
  const toast = useToast();
  const [phase, setPhase] = useState("idle"); // idle | working | ready
  const [error, setError] = useState("");
  const [cards, setCards] = useState([]); // [{ id, title, url }]
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(true);
  const [adjusting, setAdjusting] = useState(false);
  const [adjust, setAdjust] = useState(NO_ADJUST);
  const photo = useRef(null); // { canvas, frame, detected }
  const canvases = useRef([]);
  const track = useRef(null);
  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const drag = useRef(null);
  const renderId = useRef(0);

  useEffect(() => {
    warmUpDetector();
  }, []);

  /** Renders looks (all of them, or just one while adjusting) and swaps them in. */
  const render = useCallback(async (adj, only = null) => {
    const p = photo.current;
    if (!p) return;
    const id = ++renderId.current;
    const aligned = alignFace(p.canvas, faceTransform(p.frame, adj));
    const features = featuresInFaceSpace(p.frame, adj, p.detected);
    const skin = skinTone(aligned);
    await fontsReady();
    const targets = only === null ? LOOKS.map((_, i) => i) : [only];
    for (const i of targets) {
      if (id !== renderId.current) return; // a newer render took over
      const canvas = renderLook(LOOKS[i], aligned, features, skin);
      canvases.current[i] = canvas;
      const url = canvas.toDataURL("image/jpeg", 0.88);
      setCards((prev) => {
        const next = [...prev];
        next[i] = { id: LOOKS[i].id, title: LOOKS[i].title, url };
        return next;
      });
      await nextFrame();
    }
  }, []);

  const pick = async (file) => {
    if (!file) return;
    setError("");
    setPhase("working");
    setAdjusting(false);
    setAdjust(NO_ADJUST);
    try {
      const canvas = await loadPhoto(file);
      const face = await findFace(canvas);
      photo.current = { canvas, frame: face.frame, detected: face.detected };
      setFound(face.found);
      setCards([]);
      setIndex(0);
      track.current?.scrollTo({ left: 0 });
      setPhase("ready");
      await render(NO_ADJUST);
      if (!face.found) toast("Couldn't spot a face, so we guessed. Tap Adjust to line it up.");
    } catch (e) {
      setError(e.message || "Something went wrong with that photo. Try another one.");
      setPhase("idle");
    }
  };

  // While adjusting, redraw the visible look on every change and all looks once it settles.
  useEffect(() => {
    if (phase !== "ready" || !photo.current) return;
    render(adjust, adjusting ? index : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adjust]);

  const finishAdjusting = () => {
    setAdjusting(false);
    render(adjust);
  };

  const go = (i) => {
    const n = Math.max(0, Math.min(LOOKS.length - 1, i));
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
    setIndex(n);
  };

  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const onKey = (e) => {
    if (e.key === "ArrowRight") go(index + 1);
    if (e.key === "ArrowLeft") go(index - 1);
  };

  // Drag the face around inside the costume (adjust mode only).
  const onPointerDown = (e) => {
    if (!adjusting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: adjust, width: e.currentTarget.clientWidth };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    // screen px -> card px -> face-space px
    const k = (CARD.W / d.width) * (FACE.OVAL.rx / SLOT.rx);
    setAdjust({ ...d.start, dx: d.start.dx + (e.clientX - d.x) * k, dy: d.start.dy + (e.clientY - d.y) * k });
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const zoomBy = (z) => setAdjust((a) => ({ ...a, zoom: Math.max(0.5, Math.min(2.2, a.zoom * z)) }));

  const currentFile = async () => {
    const canvas = canvases.current[index];
    if (!canvas) return null;
    const blob = await toBlob(canvas);
    return new File([blob], `santa-me-${LOOKS[index].id}.jpg`, { type: "image/jpeg" });
  };

  const save = async () => {
    const file = await currentFile();
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Saved! Check your downloads");
  };

  const share = async () => {
    const file = await currentFile();
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: "My Santa look", text: "Ho ho ho! 🎅 Made with Secret Santa" });
    } catch (e) {
      if (e?.name !== "AbortError") toast("Couldn't open sharing. Save the image instead.");
    }
  };

  const canShareFiles = typeof navigator !== "undefined" && Boolean(navigator.canShare?.({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] }));
  const current = cards[index];

  return (
    <div className="night relative min-h-[calc(100dvh-4rem)] overflow-hidden text-cream">
      <Snowfall density={0.5} />
      <div className="relative mx-auto max-w-xl px-4 pt-6 pb-16 sm:pt-10">
        <div className="text-center">
          <p className="eyebrow text-gold">Santa Me</p>
          <h1 className="mt-2 text-3xl font-semibold text-balance sm:text-5xl">See yourself as Santa!</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-cream/70 sm:text-base">Add a selfie and get {LOOKS.length} festive looks. Swipe through them and save your favourite.</p>
        </div>

        <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={cameraInput} type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />

        {phase === "idle" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-8 flex flex-col items-center gap-3">
            <div className="grid w-full max-w-sm aspect-[4/5] place-items-center rounded-[32px] border-2 border-dashed border-gold/40 bg-white/5 p-6 text-center">
              <div>
                <p className="text-6xl" aria-hidden>
                  🎅
                </p>
                <p className="mt-4 font-display text-2xl">Your face here</p>
                <p className="mt-2 text-sm text-cream/60">A clear, front-facing selfie works best.</p>
              </div>
            </div>
            <button type="button" className="btn-gold w-full max-w-sm py-4 text-base" onClick={() => fileInput.current?.click()}>
              <ImagePlus className="size-5" aria-hidden /> Choose a photo
            </button>
            <button type="button" className="btn-outline-light w-full max-w-sm" onClick={() => cameraInput.current?.click()}>
              <Camera className="size-5" aria-hidden /> Take a selfie
            </button>
            {error && (
              <p role="alert" className="text-sm font-medium text-berry-light">
                {error}
              </p>
            )}
          </motion.div>
        )}

        {phase === "working" && (
          <div className="mt-16 grid place-items-center">
            <Spinner label="Finding your face and dressing you up" />
          </div>
        )}

        {phase === "ready" && (
          <div className="mt-6">
            <div className="relative" role="region" aria-roledescription="carousel" aria-label="Your Santa looks" tabIndex={0} onKeyDown={onKey}>
              <div
                ref={track}
                onScroll={onScroll}
                className={`flex snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${adjusting ? "overflow-hidden" : "overflow-x-auto"}`}
              >
                {LOOKS.map((look, i) => (
                  <div key={look.id} className="w-full shrink-0 snap-center px-1" aria-label={`${i + 1} of ${LOOKS.length}: ${look.title}`}>
                    <div
                      className={`relative aspect-[4/5] overflow-hidden rounded-[28px] bg-white/5 shadow-lift ${adjusting && i === index ? "cursor-grab touch-none ring-4 ring-gold" : ""}`}
                      onPointerDown={i === index ? onPointerDown : undefined}
                      onPointerMove={i === index ? onPointerMove : undefined}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerUp}
                    >
                      {cards[i] ? (
                        <img src={cards[i].url} alt={`You as ${look.title}`} className="size-full object-cover select-none" draggable={false} />
                      ) : (
                        <div className="grid size-full place-items-center">
                          <Spinner label={`Dressing you up as ${look.title}`} />
                        </div>
                      )}
                      {adjusting && i === index && (
                        <p className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-pine-950/70 px-3 py-1 text-xs font-semibold text-cream">
                          <Move className="mr-1 inline size-3.5" aria-hidden /> Drag to move your face
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {!adjusting && (
                <>
                  <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous look" className="absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-pine-950/60 text-cream backdrop-blur transition hover:bg-pine-950/80 disabled:opacity-0">
                    <ChevronLeft className="size-6" aria-hidden />
                  </button>
                  <button type="button" onClick={() => go(index + 1)} disabled={index === LOOKS.length - 1} aria-label="Next look" className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-pine-950/60 text-cream backdrop-blur transition hover:bg-pine-950/80 disabled:opacity-0">
                    <ChevronRight className="size-6" aria-hidden />
                  </button>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2" aria-hidden>
              {LOOKS.map((look, i) => (
                <button key={look.id} type="button" tabIndex={-1} onClick={() => go(i)} className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-gold" : "w-2 bg-white/30"}`} />
              ))}
            </div>
            <p className="mt-2 text-center text-sm text-cream/70" aria-live="polite">
              {index + 1} of {LOOKS.length} · <span className="font-semibold text-cream">{LOOKS[index].title}</span>
              {!adjusting && index === 0 && <span className="text-cream/50"> · swipe for more →</span>}
            </p>

            <AnimatePresence mode="wait">
              {adjusting ? (
                <motion.div key="adjust" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 flex items-center justify-center gap-2">
                  <button type="button" className="btn-outline-light btn-sm px-3" onClick={() => zoomBy(1 / 1.08)} aria-label="Make face smaller">
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <button type="button" className="btn-outline-light btn-sm px-3" onClick={() => zoomBy(1.08)} aria-label="Make face bigger">
                    <Plus className="size-4" aria-hidden />
                  </button>
                  <button type="button" className="btn-ghost btn-sm text-cream/70 hover:bg-white/10 hover:text-cream" onClick={() => setAdjust(NO_ADJUST)}>
                    <RotateCcw className="size-4" aria-hidden /> Reset
                  </button>
                  <button type="button" className="btn-gold btn-sm" onClick={finishAdjusting}>
                    Done
                  </button>
                </motion.div>
              ) : (
                <motion.div key="actions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 grid grid-cols-2 gap-2">
                  <div className="col-span-2 flex gap-2">
                    <button type="button" className="btn-gold flex-1 py-4 text-base" onClick={save} disabled={!current}>
                      <Download className="size-5" aria-hidden /> Save image
                    </button>
                    {canShareFiles && (
                      <button type="button" className="btn-outline-light px-5" onClick={share} disabled={!current} aria-label="Share image">
                        <Share2 className="size-5" aria-hidden /> Share
                      </button>
                    )}
                  </div>
                  <button type="button" className="btn-outline-light btn-sm" onClick={() => setAdjusting(true)} disabled={!current}>
                    <Move className="size-4" aria-hidden /> Adjust face
                  </button>
                  <button type="button" className="btn-outline-light btn-sm" onClick={() => fileInput.current?.click()}>
                    <ImagePlus className="size-4" aria-hidden /> New photo
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            {!found && !adjusting && <p className="mt-3 text-center text-sm text-gold-light">We couldn't spot a face, so we guessed. Tap Adjust face to line it up.</p>}
          </div>
        )}

        <p className="mx-auto mt-8 flex max-w-sm items-start gap-2 text-xs text-cream/55">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Your photo never leaves this phone. The face finding and dressing up all happen right here in your browser.
        </p>
      </div>
    </div>
  );
}
