import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Download, ImagePlus, Lock, Share2, Sun, User, Users } from "lucide-react";
import CameraCapture from "../components/CameraCapture";
import Snowfall from "../components/Snowfall";
import { useToast } from "../context/AppContext";
import { analyzePhoto, warmUpVision } from "../utils/vision";
import { makeCanvas, prepareSubject, renderStyle, STYLES } from "../utils/santaStudio";

const MAX_SIDE = 2000;
const STEPS = ["Finding you in the photo", "Setting up the studio lights", "Fitting your Santa hat", "Developing your photos"];

/** Loads a picked file into a canvas no bigger than MAX_SIDE (the browser applies EXIF rotation). */
function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("That file isn't a photo. Try a JPG or PNG."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = makeCanvas(img.naturalWidth * k, img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("We couldn't open that photo. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

const fontsReady = () =>
  Promise.all(
    ["800 330px Fraunces", "italic 600 90px Fraunces", "700 92px Fraunces", '110px "Great Vibes"', '700 26px "Plus Jakarta Sans"', '800 44px "Plus Jakarta Sans"'].map((f) => document.fonts?.load(f).catch(() => {}))
  ).catch(() => {});

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

function toFile(canvas, name) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob], name, { type: "image/jpeg" })), "image/jpeg", 0.92));
}

const canShareFiles = () => {
  try {
    return Boolean(navigator.canShare?.({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] }));
  } catch {
    return false;
  }
};

function StartScreen({ onCamera, onUpload, onFile, error }) {
  const [dragging, setDragging] = useState(false);
  return (
    <motion.div
      key="start"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onFile(e.dataTransfer.files?.[0]);
      }}
      className={`mx-auto max-w-md rounded-[32px] transition ${dragging ? "ring-4 ring-gold/60" : ""}`}
    >
      <div className="text-center">
        <p className="eyebrow text-gold">Santa Me</p>
        <h1 className="mt-3 text-4xl leading-tight font-semibold text-balance sm:text-5xl">Your Christmas photoshoot</h1>
        <p className="mx-auto mt-3 max-w-sm text-cream/70">One selfie, {STYLES.length} studio-quality holiday portraits. Ready in seconds.</p>
      </div>

      {/* A fanned preview of the styles */}
      <div className="relative mx-auto mt-8 h-56 w-full max-w-xs" aria-hidden>
        {STYLES.slice(0, 5).map((style, i) => {
          const offset = i - 2;
          return (
            <motion.div
              key={style.id}
              className="absolute top-0 left-1/2 h-52 w-40 overflow-hidden rounded-2xl border border-white/15 shadow-lift"
              style={{ background: `linear-gradient(155deg, ${style.swatch[0]} 0%, ${style.swatch[0]} 55%, ${style.swatch[1]} 140%)`, zIndex: 5 - Math.abs(offset) }}
              initial={{ x: "-50%", rotate: 0, opacity: 0 }}
              animate={{ x: `calc(-50% + ${offset * 46}px)`, y: Math.abs(offset) * 10, rotate: offset * 7, opacity: 1 }}
              transition={{ delay: 0.1 + i * 0.06, type: "spring", stiffness: 140, damping: 16 }}
            >
              <div className="absolute inset-x-0 top-10 mx-auto size-16 rounded-full bg-white/15" />
              <div className="absolute inset-x-0 top-[6.5rem] mx-auto h-20 w-28 rounded-t-full bg-white/10" />
              <p className="absolute inset-x-0 bottom-3 text-center text-[11px] font-bold tracking-wider text-white/90 uppercase">{style.name}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-3">
        <button type="button" className="btn-gold w-full py-4 text-base" onClick={onCamera}>
          <Camera className="size-5" aria-hidden /> Take a selfie
        </button>
        <button type="button" className="btn-outline-light w-full" onClick={onUpload}>
          <ImagePlus className="size-5" aria-hidden /> Upload a photo
        </button>
        {error && (
          <p role="alert" className="text-center text-sm font-medium text-berry-light">
            {error}
          </p>
        )}
      </div>

      <ul className="mt-8 grid grid-cols-3 gap-2 text-center text-xs text-cream/70">
        {[
          [User, "Face the camera"],
          [Sun, "Find good light"],
          [Users, "Just you in frame"],
        ].map(([Icon, text]) => (
          <li key={text} className="rounded-2xl bg-white/5 px-2 py-3">
            <Icon className="mx-auto mb-1.5 size-5 text-gold" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

function WorkingScreen({ preview }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div key="working" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto max-w-sm text-center" role="status">
      <div className="relative mx-auto aspect-[4/5] w-64 overflow-hidden rounded-[28px] bg-white/5 shadow-lift">
        {preview && <img src={preview} alt="" className="size-full object-cover opacity-80" />}
        <motion.div
          className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-gold/45 to-transparent"
          initial={{ top: "-25%" }}
          animate={{ top: "100%" }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-6 font-display text-xl">
          {STEPS[step]}…
        </motion.p>
      </AnimatePresence>
      <p className="mt-1 text-sm text-cream/60">All on your device. Nothing is uploaded.</p>
    </motion.div>
  );
}

export default function SantaMe() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(true);
  const canvases = useRef([]);
  const hasPhoto = useRef(false);
  const track = useRef(null);
  const uploadInput = useRef(null);
  const renderId = useRef(0);
  const share = canShareFiles();

  // The step lives in the URL, so the phone's back button walks back through the flow.
  const requested = params.get("step") ?? "start";
  const step = (requested === "results" || requested === "working") && !hasPhoto.current ? "start" : requested;
  const goStep = useCallback((s, { replace = false } = {}) => setParams(s === "start" ? {} : { step: s }, { replace }), [setParams]);
  const leaveCamera = () => goStep(hasPhoto.current ? "results" : "start", { replace: true });

  useEffect(() => {
    warmUpVision();
  }, []);

  const process = async (canvas) => {
    const id = ++renderId.current;
    hasPhoto.current = true;
    setError("");
    setCards([]);
    setIndex(0);
    setPreview(canvas.toDataURL("image/jpeg", 0.7));
    goStep("working", { replace: step === "camera" });
    try {
      const [analysis] = await Promise.all([analyzePhoto(canvas), fontsReady()]);
      const subject = prepareSubject(canvas, analysis.mask, analysis.frame, { faceFound: analysis.found });
      setFound(analysis.found);
      for (let i = 0; i < STYLES.length; i++) {
        await nextFrame();
        if (id !== renderId.current) return;
        const card = renderStyle(STYLES[i], subject);
        canvases.current[i] = card;
        const url = card.toDataURL("image/jpeg", 0.88);
        setCards((prev) => {
          const next = [...prev];
          next[i] = url;
          return next;
        });
        if (i === 0) {
          goStep("results", { replace: true });
          track.current?.scrollTo({ left: 0 });
        }
      }
    } catch (e) {
      console.error(e);
      hasPhoto.current = false;
      setError("Something went wrong with that photo. Please try another one.");
      goStep("start", { replace: true });
    }
  };

  const onFile = async (file) => {
    if (!file) return;
    try {
      process(await loadPhoto(file));
    } catch (e) {
      setError(e.message);
    }
  };

  const openUpload = () => uploadInput.current?.click();

  const go = (i) => {
    const n = Math.max(0, Math.min(STYLES.length - 1, i));
    track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: "smooth" });
    setIndex(n);
  };

  const save = async () => {
    const canvas = canvases.current[index];
    if (!canvas) return;
    const file = await toFile(canvas, `santa-me-${STYLES[index].id}.jpg`);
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

  const shareIt = async () => {
    const canvas = canvases.current[index];
    if (!canvas) return;
    try {
      await navigator.share({ files: [await toFile(canvas, `santa-me-${STYLES[index].id}.jpg`)], text: "My Christmas photoshoot 🎅" });
    } catch (e) {
      if (e?.name !== "AbortError") toast("Couldn't open sharing. Save the photo instead.");
    }
  };

  return (
    <div className="night relative min-h-[calc(100dvh-4rem)] overflow-hidden text-cream">
      <Snowfall density={0.4} />
      <input
        ref={uploadInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="relative mx-auto max-w-xl px-4 pt-8 pb-16">
        <AnimatePresence mode="wait">
          {step === "working" ? (
            <WorkingScreen key="working" preview={preview} />
          ) : step === "results" ? (
            <motion.div key="results" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="mb-4 flex items-center justify-between gap-2">
                <button type="button" onClick={() => goStep("start")} className="btn-ghost -ml-3 text-cream/80 hover:bg-white/10 hover:text-cream">
                  <ArrowLeft className="size-5" aria-hidden /> Start over
                </button>
                <button type="button" onClick={() => goStep("camera")} className="btn-ghost -mr-3 text-cream/80 hover:bg-white/10 hover:text-cream">
                  <Camera className="size-5" aria-hidden /> Retake
                </button>
              </div>

              <div
                className="relative"
                role="region"
                aria-roledescription="carousel"
                aria-label="Your Christmas portraits"
                tabIndex={0}
                onKeyDown={(e) => (e.key === "ArrowRight" ? go(index + 1) : e.key === "ArrowLeft" ? go(index - 1) : null)}
              >
                <div
                  ref={track}
                  onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                  className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {STYLES.map((style, i) => (
                    <div key={style.id} className="w-full shrink-0 snap-center px-0.5" aria-label={`${i + 1} of ${STYLES.length}: ${style.name}`}>
                      <div className="relative aspect-[4/5] overflow-hidden rounded-[24px] bg-white/5 shadow-lift">
                        {cards[i] ? (
                          <motion.img src={cards[i]} alt={`You in the ${style.name} style`} initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} className="size-full object-cover select-none" draggable={false} />
                        ) : (
                          <div className="size-full animate-pulse" style={{ background: `linear-gradient(155deg, ${style.swatch[0]}, ${style.swatch[1]}55)` }} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous style" className="absolute top-1/2 -left-5 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-cream text-pine shadow-lift transition hover:bg-gold disabled:opacity-0 sm:grid">
                  <ChevronLeft className="size-6" aria-hidden />
                </button>
                <button type="button" onClick={() => go(index + 1)} disabled={index === STYLES.length - 1} aria-label="Next style" className="absolute top-1/2 -right-5 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-cream text-pine shadow-lift transition hover:bg-gold disabled:opacity-0 sm:grid">
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </div>

              <p className="mt-3 text-center text-sm" aria-live="polite">
                <span className="font-semibold">{STYLES[index].name}</span>
                <span className="text-cream/55">
                  {" "}
                  · {index + 1} of {STYLES.length}
                  {index === 0 ? " · swipe for more" : ""}
                </span>
              </p>

              {/* Style strip */}
              <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {STYLES.map((style, i) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Show ${style.name}`}
                    aria-current={i === index}
                    className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-xl transition ${i === index ? "ring-2 ring-gold ring-offset-2 ring-offset-pine" : "opacity-60 hover:opacity-100"}`}
                  >
                    {cards[i] ? <img src={cards[i]} alt="" className="size-full object-cover" /> : <span className="block size-full animate-pulse" style={{ background: style.swatch[0] }} />}
                  </button>
                ))}
              </div>

              {!found && (
                <p className="mt-4 rounded-2xl bg-white/5 px-4 py-3 text-center text-sm text-gold-light">
                  We couldn't see your face clearly, so the hat might sit a little off. A bright, front-facing selfie works best.
                </p>
              )}

              <div className="mt-5 flex gap-2">
                <button type="button" className="btn-gold flex-1 py-4 text-base" onClick={save} disabled={!cards[index]}>
                  <Download className="size-5" aria-hidden /> Save photo
                </button>
                {share && (
                  <button type="button" className="btn-outline-light px-5" onClick={shareIt} disabled={!cards[index]}>
                    <Share2 className="size-5" aria-hidden /> Share
                  </button>
                )}
              </div>
              <button type="button" onClick={openUpload} className="btn-ghost mx-auto mt-2 flex text-cream/70 hover:bg-white/10 hover:text-cream">
                <ImagePlus className="size-4" aria-hidden /> Use a different photo
              </button>
            </motion.div>
          ) : (
            <StartScreen key="start" onCamera={() => goStep("camera")} onUpload={openUpload} onFile={onFile} error={error} />
          )}
        </AnimatePresence>

        <p className="mx-auto mt-10 flex max-w-sm items-start justify-center gap-2 text-center text-xs text-cream/50">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Your photo never leaves your device. Everything happens right here in your browser.
        </p>
      </div>

      {step === "camera" && (
        <CameraCapture
          onCapture={process}
          onClose={leaveCamera}
          onUpload={() => {
            leaveCamera();
            openUpload();
          }}
        />
      )}
    </div>
  );
}
