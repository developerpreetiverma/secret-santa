import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Download, ImagePlus, Lock, Share2, Sparkles, Sun, User, Users, Wand2 } from "lucide-react";
import CameraCapture from "../components/CameraCapture";
import HatAdjuster from "../components/HatAdjuster";
import Snowfall from "../components/Snowfall";
import { useToast } from "../context/AppContext";
import { analyzePhoto, warmUpVision } from "../utils/vision";
import { frameFromHat, hatPlacement } from "../utils/faceGeometry";
import { makeCanvas, prepareSubject, renderStyle, STYLES } from "../utils/santaStudio";
import { POSES, prepareHead, renderSheet, renderSticker } from "../utils/santaStickers";

const MAX_SIDE = 2000;
const STEPS = ["Finding you in the photo", "Cutting out the background", "Fitting your Santa hat"];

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

function toFile(canvas, name, type = "image/jpeg") {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob], name, { type })), type, 0.92));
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
        <h1 className="mt-2 text-3xl leading-tight font-semibold text-balance sm:text-5xl">Your Christmas photoshoot</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-cream/70 sm:text-base">One selfie, {STYLES.length} studio-quality holiday portraits. Ready in seconds.</p>
      </div>

      {/* A fanned preview of the styles */}
      <div className="relative mx-auto mt-5 h-44 w-full max-w-xs [@media(max-height:700px)]:hidden" aria-hidden>
        {STYLES.slice(0, 5).map((style, i) => {
          const offset = i - 2;
          return (
            <motion.div
              key={style.id}
              className="absolute top-0 left-1/2 h-40 w-32 overflow-hidden rounded-2xl border border-white/15 shadow-lift"
              style={{ background: `linear-gradient(155deg, ${style.swatch[0]} 0%, ${style.swatch[0]} 55%, ${style.swatch[1]} 140%)`, zIndex: 5 - Math.abs(offset) }}
              initial={{ x: "-50%", rotate: 0, opacity: 0 }}
              animate={{ x: `calc(-50% + ${offset * 38}px)`, y: Math.abs(offset) * 8, rotate: offset * 7, opacity: 1 }}
              transition={{ delay: 0.1 + i * 0.06, type: "spring", stiffness: 140, damping: 16 }}
            >
              <div className="absolute inset-x-0 top-7 mx-auto size-12 rounded-full bg-white/15" />
              <div className="absolute inset-x-0 top-[4.75rem] mx-auto h-16 w-20 rounded-t-full bg-white/10" />
              <p className="absolute inset-x-0 bottom-3 text-center text-[11px] font-bold tracking-wider text-white/90 uppercase">{style.name}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-3">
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

      <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-xs text-cream/70">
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
      <div className="relative mx-auto w-64 overflow-hidden rounded-[28px] bg-white/5 shadow-lift">
        {preview && <img src={preview} alt="" className="w-full opacity-80" />}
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

const STICKER_SWATCH = ["#efeee9", "#d62828"];
const COLLECTIONS = {
  stickers: [{ id: "sheet", name: "Sticker sheet", swatch: STICKER_SWATCH }, ...POSES.map((p) => ({ id: p.id, name: p.name, swatch: STICKER_SWATCH }))],
  portraits: STYLES.map((s) => ({ id: s.id, name: s.name, swatch: s.swatch })),
};
const EMPTY = { stickers: [], portraits: [] };

const hatKey = (h) => (h ? [h.x, h.y, h.width, h.angle].map((v) => v.toFixed(2)).join() : "");

export default function SantaMe() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [cards, setCards] = useState(EMPTY);
  const [tab, setTab] = useState("stickers");
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(true);
  const [hat, setHat] = useState(null);
  const photo = useRef(null); // { canvas, analysis, autoHat }
  const rendered = useRef(""); // hat the current cards were made with
  const canvases = useRef({ stickers: [], portraits: [] });
  const track = useRef(null);
  const uploadInput = useRef(null);
  const renderId = useRef(0);
  const share = canShareFiles();

  // The step lives in the URL, so the phone's back button walks back through the flow.
  const requested = params.get("step") ?? "start";
  const needsPhoto = ["working", "adjust", "results"].includes(requested);
  const step = needsPhoto && !photo.current ? "start" : requested;
  const goStep = useCallback((s, { replace = false } = {}) => setParams(s === "start" ? {} : { step: s }, { replace }), [setParams]);
  const leaveCamera = () => goStep(photo.current?.analysis ? "adjust" : "start", { replace: true });

  useEffect(() => {
    warmUpVision();
  }, []);

  /** A new photo: find the face and person, then let them place the hat. */
  const process = async (canvas) => {
    ++renderId.current;
    photo.current = { canvas, analysis: null, autoHat: null };
    rendered.current = "";
    setError("");
    setCards(EMPTY);
    setPreview(canvas.toDataURL("image/jpeg", 0.7));
    goStep("working", { replace: step === "camera" });
    try {
      const [analysis] = await Promise.all([analyzePhoto(canvas), fontsReady()]);
      const autoHat = hatPlacement(analysis.frame);
      photo.current = { canvas, analysis, autoHat };
      setFound(analysis.found);
      setHat(autoHat);
      goStep("adjust", { replace: true });
    } catch (e) {
      console.error(e);
      photo.current = null;
      setError("Something went wrong with that photo. Please try another one.");
      goStep("start", { replace: true });
    }
  };

  /** Draws the stickers, then the portraits, with the hat where the user put it. */
  const renderAll = useCallback(async (placedHat) => {
    const p = photo.current;
    if (!p?.analysis) return;
    const id = ++renderId.current;
    rendered.current = hatKey(placedHat);
    setCards(EMPTY);
    setIndex(0);
    track.current?.scrollTo({ left: 0 });
    const put = (collection, i, canvas, type) => {
      canvases.current[collection][i] = canvas;
      const url = canvas.toDataURL(type, 0.88);
      setCards((prev) => {
        const next = [...prev[collection]];
        next[i] = url;
        return { ...prev, [collection]: next };
      });
    };
    // The user confirmed the hat sits on their head, so the face it implies is trusted.
    const subject = prepareSubject(p.canvas, p.analysis.mask, frameFromHat(placedHat), { faceFound: true });
    const head = prepareHead(subject);
    const stickers = [];
    for (let i = 0; i < POSES.length; i++) {
      await nextFrame();
      if (id !== renderId.current) return;
      stickers.push(renderSticker(POSES[i], head));
      put("stickers", i + 1, stickers[i], "image/png");
    }
    await nextFrame();
    if (id !== renderId.current) return;
    put("stickers", 0, renderSheet(stickers), "image/jpeg");
    for (let i = 0; i < STYLES.length; i++) {
      await nextFrame();
      if (id !== renderId.current) return;
      put("portraits", i, renderStyle(STYLES[i], subject), "image/jpeg");
    }
  }, []);

  useEffect(() => {
    if (step === "results" && hat && rendered.current !== hatKey(hat)) renderAll(hat);
  }, [step, hat, renderAll]);

  const onFile = async (file) => {
    if (!file) return;
    try {
      process(await loadPhoto(file));
    } catch (e) {
      setError(e.message);
    }
  };

  const openUpload = () => uploadInput.current?.click();

  const items = COLLECTIONS[tab];
  const shown = cards[tab];

  const switchTab = (t) => {
    setTab(t);
    setIndex(0);
    track.current?.scrollTo({ left: 0 });
  };

  /** Stickers keep their transparent background (PNG), so they work as chat stickers. */
  const currentFile = async () => {
    const canvas = canvases.current[tab][index];
    if (!canvas) return null;
    const png = tab === "stickers" && index > 0;
    return toFile(canvas, `santa-me-${items[index].id}.${png ? "png" : "jpg"}`, png ? "image/png" : "image/jpeg");
  };

  const go = (i) => {
    const n = Math.max(0, Math.min(items.length - 1, i));
    track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: "smooth" });
    setIndex(n);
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

  const shareIt = async () => {
    const file = await currentFile();
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: "Ho ho ho! Made with Secret Santa 🎅" });
    } catch (e) {
      if (e?.name !== "AbortError") toast("Couldn't open sharing. Save the photo instead.");
    }
  };

  const topBar = (left, right) => (
    <div className="mb-2 flex items-center justify-between gap-2">
      {left}
      {right}
    </div>
  );
  const ghost = "btn-ghost py-1.5 text-cream/80 hover:bg-white/10 hover:text-cream";

  // min-h: 4rem header plus its 1px border, so the page is exactly one screen tall.
  return (
    <div className="night relative min-h-[calc(100dvh-4rem-1px)] overflow-hidden text-cream">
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

      <div className="relative mx-auto max-w-xl px-4 pt-4 pb-4 sm:pt-6">
        <AnimatePresence mode="wait">
          {step === "working" ? (
            <WorkingScreen key="working" preview={preview} />
          ) : step === "adjust" && hat ? (
            <motion.div key="adjust" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {topBar(
                <button type="button" onClick={() => goStep("start")} className={`${ghost} -ml-3`}>
                  <ArrowLeft className="size-5" aria-hidden /> Back
                </button>,
                <button type="button" onClick={() => goStep("camera")} className={`${ghost} -mr-3`}>
                  <Camera className="size-5" aria-hidden /> Retake
                </button>
              )}
              <div className="mb-3 text-center">
                <h1 className="text-2xl font-semibold sm:text-3xl">Put on your Santa hat</h1>
                <p className="mx-auto mt-1 max-w-sm text-xs text-cream/70 sm:text-sm">
                  {found ? "We've placed it for you. Drag to move it, pinch or use the sliders to get it just right." : "We couldn't spot your face, so drag the hat onto your head and size it to fit."}
                </p>
              </div>
              <HatAdjuster photo={photo.current.canvas} hat={hat} onChange={setHat} onReset={() => setHat(photo.current.autoHat)} />
              <button type="button" className="btn-gold mt-4 w-full py-3.5 text-base" onClick={() => goStep("results")}>
                <Sparkles className="size-5" aria-hidden /> Create my photos
              </button>
            </motion.div>
          ) : step === "results" ? (
            <motion.div key="results" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {topBar(
                <button type="button" onClick={() => goStep("adjust")} className={`${ghost} -ml-3`}>
                  <Wand2 className="size-5" aria-hidden /> Adjust hat
                </button>,
                <button type="button" onClick={() => goStep("start")} className={`${ghost} -mr-3`}>
                  <ImagePlus className="size-5" aria-hidden /> New photo
                </button>
              )}

              <div role="tablist" aria-label="What to show" className="mx-auto mb-3 grid max-w-xs grid-cols-2 rounded-full bg-black/25 p-1">
                {[
                  ["stickers", "Stickers"],
                  ["portraits", "Portraits"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => switchTab(id)}
                    className={`relative rounded-full px-4 py-2.5 text-sm font-semibold transition ${tab === id ? "text-pine-900" : "text-cream/70 hover:text-cream"}`}
                  >
                    {tab === id && <motion.span layoutId="santa-tab" className="absolute inset-0 rounded-full bg-gold" />}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>

              {/* Sized from the screen height so the whole results screen fits without scrolling. */}
              <div
                className="relative mx-auto w-full"
                style={{ maxWidth: "min(100%, calc((100dvh - 23rem) * 0.8))" }}
                role="region"
                aria-roledescription="carousel"
                aria-label={tab === "stickers" ? "Your Santa stickers" : "Your Christmas portraits"}
                tabIndex={0}
                onKeyDown={(e) => (e.key === "ArrowRight" ? go(index + 1) : e.key === "ArrowLeft" ? go(index - 1) : null)}
              >
                <div
                  ref={track}
                  onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                  className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {items.map((style, i) => (
                    <div key={`${tab}-${style.id}`} className="w-full shrink-0 snap-center px-0.5" aria-label={`${i + 1} of ${items.length}: ${style.name}`}>
                      <div className={`relative aspect-[4/5] overflow-hidden rounded-[24px] shadow-lift ${tab === "stickers" ? "bg-[radial-gradient(circle_at_50%_40%,#f7f6f3,#dedcd7)]" : "bg-white/5"}`}>
                        {shown[i] ? (
                          <motion.img
                            src={shown[i]}
                            alt={tab === "stickers" ? `Your ${style.name} sticker` : `You in the ${style.name} style`}
                            initial={{ opacity: 0, scale: 1.02 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`size-full select-none ${tab === "stickers" && i > 0 ? "object-contain p-4" : "object-cover"}`}
                            draggable={false}
                          />
                        ) : (
                          <div className="grid size-full animate-pulse place-items-center text-sm text-cream/60" style={{ background: `linear-gradient(155deg, ${style.swatch[0]}, ${style.swatch[1]}55)` }}>
                            Developing…
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous style" className="absolute top-1/2 -left-5 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-cream text-pine shadow-lift transition hover:bg-gold disabled:opacity-0 sm:grid">
                  <ChevronLeft className="size-6" aria-hidden />
                </button>
                <button type="button" onClick={() => go(index + 1)} disabled={index === items.length - 1} aria-label="Next style" className="absolute top-1/2 -right-5 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-cream text-pine shadow-lift transition hover:bg-gold disabled:opacity-0 sm:grid">
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </div>

              <p className="mt-2 text-center text-sm" aria-live="polite">
                <span className="font-semibold">{items[index].name}</span>
                <span className="text-cream/55">
                  {" "}
                  · {index + 1} of {items.length}
                  {index === 0 ? " · swipe for more" : ""}
                </span>
              </p>

              {/* Style strip */}
              <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden">
                {items.map((style, i) => (
                  <button
                    key={`${tab}-${style.id}`}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Show ${style.name}`}
                    aria-current={i === index}
                    className={`relative h-14 w-11 shrink-0 overflow-hidden rounded-lg transition ${i === index ? "ring-2 ring-gold ring-offset-2 ring-offset-pine" : "opacity-60 hover:opacity-100"}`}
                  >
                    {shown[i] ? (
                      <img src={shown[i]} alt="" className={`size-full ${tab === "stickers" ? "bg-[#ecebe7] object-contain p-1" : "object-cover"}`} />
                    ) : (
                      <span className="block size-full animate-pulse" style={{ background: style.swatch[0] }} />
                    )}
                  </button>
                ))}
              </div>

              <div className="mx-auto mt-3 flex max-w-md gap-2">
                <button type="button" className="btn-gold flex-1 py-3.5 text-base" onClick={save} disabled={!shown[index]}>
                  <Download className="size-5" aria-hidden /> {tab === "stickers" && index > 0 ? "Save sticker" : "Save photo"}
                </button>
                {share && (
                  <button type="button" className="btn-outline-light px-5" onClick={shareIt} disabled={!shown[index]}>
                    <Share2 className="size-5" aria-hidden /> Share
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            <StartScreen key="start" onCamera={() => goStep("camera")} onUpload={openUpload} onFile={onFile} error={error} />
          )}
        </AnimatePresence>

        {(step === "start" || step === "camera") && (
          <p className="mx-auto mt-6 flex max-w-sm items-start justify-center gap-2 text-center text-xs text-cream/50">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Your photo never leaves your device. Everything happens right here in your browser.
          </p>
        )}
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
