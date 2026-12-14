import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Dices, Gift, KeyRound, Link2, MonitorSmartphone, Play, ShieldCheck, Sparkles, Users } from "lucide-react";
import Snowfall from "../components/Snowfall";
import GiftBox from "../components/GiftBox";
import NameWheel from "../components/NameWheel";
import GiftCard from "../components/GiftCard";
import Confetti from "../components/Confetti";
import { ChristmasTree, NameChit, Ornament, Sparkle, StringLights } from "../components/Decorations";
import { eventProgress, teamName, useEvent } from "../context/EventContext";
import { recommendGifts } from "../utils/giftFilter";
import { sfx } from "../utils/sound";

const DEMO_NAMES = ["Ananya", "Kabir", "Zoya", "Dev", "Maya", "Arjun"];

function Hero() {
  const navigate = useNavigate();
  const { event } = useEvent();
  const progress = eventProgress(event);

  return (
    <section className="night relative overflow-hidden text-cream">
      <Snowfall />
      <StringLights className="absolute inset-x-0 top-0" count={22} />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-24 lg:pb-28">
        <div>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-2 text-gold-light">
            <Sparkles className="size-3.5" aria-hidden /> The digital Secret Santa bowl
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="text-[2.6rem] leading-[1.05] font-semibold text-balance sm:text-6xl lg:text-[4.2rem]"
          >
            Make this Christmas a little <em className="text-gold not-italic sm:italic">more magical.</em>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }} className="mt-6 max-w-xl text-lg text-cream/80 sm:text-xl">
            Forget paper chits. Create your Secret Santa, invite your friends, and let the surprises begin!
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn-gold px-7 py-4 text-base" onClick={() => navigate("/create")}>
              <Gift className="size-5" aria-hidden /> Start a Secret Santa
            </button>
            <button type="button" className="btn-outline-light px-7 py-4 text-base" onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}>
              How it works
            </button>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/75">
            {["100% free", "No sign-up", "No servers, runs in your browser"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-4 text-gold" aria-hidden /> {t}
              </li>
            ))}
          </motion.ul>

          {event && progress.step !== "none" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-8 max-w-md">
              <Link to={progress.step === "setup" ? "/create" : "/draw"} className="group flex items-center gap-4 rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur transition hover:border-gold/50 hover:bg-white/10">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-berry">
                  <Play className="size-5 fill-cream" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-gold-light">Welcome back! Continue your event</span>
                  <span className="block truncate font-display text-lg">{teamName(event)}</span>
                  <span className="block text-xs text-cream/60">
                    {event.participants.length} participants · {progress.label}
                  </span>
                </span>
                <ArrowRight className="size-5 text-gold transition group-hover:translate-x-1" aria-hidden />
              </Link>
            </motion.div>
          )}
        </div>

        <HeroScene />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-pine-900/40" />
    </section>
  );
}

function HeroScene() {
  return (
    <div className="relative mx-auto h-[340px] w-full max-w-[460px] sm:h-[440px]" aria-hidden>
      <div className="absolute top-0 left-[6%] flex gap-6 sm:gap-10">
        <Ornament color="#C83B3B" size={34} string={40} delay={0.2} />
        <Ornament color="#D9AE62" size={26} string={70} delay={1.1} />
      </div>
      <div className="absolute top-0 right-[8%] flex gap-6">
        <Ornament color="#D9AE62" size={30} string={30} delay={0.6} />
        <Ornament color="#FFF8EC" size={22} string={84} delay={1.6} />
      </div>
      <ChristmasTree className="absolute bottom-6 left-1/2 h-[82%] -translate-x-1/2 opacity-90" />
      <motion.div className="absolute bottom-0 left-[4%]" animate={{ y: [0, -10, 0], rotate: [-4, 2, -4] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
        <GiftBox size={118} variant="gold" state="still" glow={false} />
      </motion.div>
      <motion.div className="absolute right-[2%] bottom-2" animate={{ y: [0, -14, 0], rotate: [5, -2, 5] }} transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}>
        <GiftBox size={140} variant="berry" state="still" glow={false} />
      </motion.div>
      <motion.div className="absolute bottom-[-6px] left-[38%]" animate={{ y: [0, -6, 0] }} transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", delay: 1 }}>
        <GiftBox size={92} variant="cream" state="still" glow={false} />
      </motion.div>
      {[
        ["12%", "30%", 18, 0],
        ["84%", "42%", 14, 0.8],
        ["60%", "8%", 12, 1.4],
        ["30%", "52%", 10, 2],
      ].map(([left, top, size, delay], i) => (
        <motion.div key={i} className="absolute text-gold-light" style={{ left, top }} animate={{ scale: [0.4, 1, 0.4], opacity: [0.2, 1, 0.2] }} transition={{ duration: 2.4, repeat: Infinity, delay }}>
          <Sparkle style={{ width: size, height: size }} />
        </motion.div>
      ))}
    </div>
  );
}

const STEPS = [
  { icon: Users, title: "Name your team", text: "Your office team, your friends, your family. Call it whatever you like." },
  { icon: Gift, title: "Drop in the names", text: "Type everyone's name or paste a whole list. No sign-ups, no emails." },
  { icon: Dices, title: "Draw names, the fun way", text: "Shake a magical gift box or spin the wheel. Nobody ever draws themselves." },
];

function HowItWorks() {
  return (
    <section id="how" className="paper scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-berry">How it works</p>
          <h2 className="mt-3 text-4xl font-semibold text-balance sm:text-5xl">From paper chits to pure magic, in three steps</h2>
        </div>
        <ol className="relative mt-16 grid gap-12 md:grid-cols-3 md:gap-6">
          <svg className="absolute top-8 left-[17%] hidden h-6 w-[66%] md:block" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
            <path d="M0 5 Q 12.5 0 25 5 T 50 5 T 75 5 T 100 5" fill="none" stroke="#D9AE62" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
          </svg>
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <motion.li key={title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.1 }} className="relative flex gap-5 md:flex-col md:items-center md:text-center">
              <div className="relative shrink-0">
                <span className={`grid size-16 place-items-center rounded-[22px] shadow-soft ${i % 2 ? "bg-berry text-cream" : "bg-pine text-gold-light"}`}>
                  <Icon className="size-7" aria-hidden />
                </span>
                <span className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-gold font-display text-sm font-bold text-pine-900 ring-4 ring-cream">{i + 1}</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-1.5 text-pine/70">{text}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function DrawDemo() {
  const [mode, setMode] = useState("box");
  const [boxState, setBoxState] = useState("idle");
  const [picked, setPicked] = useState(null);
  const [spinKey, setSpinKey] = useState(0);
  const [confetti, setConfetti] = useState(0);
  const wheelEntries = useMemo(() => DEMO_NAMES.map((name) => ({ id: name, name })), []);
  const [target, setTarget] = useState(DEMO_NAMES[0]);
  const busy = boxState === "shaking" || (spinKey > 0 && !picked && mode === "wheel");

  const runBox = () => {
    if (boxState === "open") {
      setBoxState("idle");
      setPicked(null);
      return;
    }
    const name = DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)];
    setBoxState("shaking");
    let rattles = 0;
    const timer = setInterval(() => {
      sfx.rattle();
      if (++rattles > 6) clearInterval(timer);
    }, 220);
    setTimeout(() => {
      sfx.pop();
      sfx.reveal();
      setPicked(name);
      setBoxState("open");
      setConfetti((c) => c + 1);
    }, 1700);
  };

  const runWheel = () => {
    setPicked(null);
    setTarget(DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)]);
    setSpinKey((k) => k + 1);
  };

  return (
    <section className="night relative overflow-hidden py-20 text-cream sm:py-28">
      <Snowfall density={0.5} />
      <Confetti fireKey={confetti} />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="eyebrow text-gold">The fun part</p>
          <h2 className="mt-3 text-4xl font-semibold text-balance sm:text-5xl">A name-drawing ceremony worth gathering around</h2>
          <p className="mt-5 text-lg text-cream/75">
            Pass the phone around the room. Each person taps their name, the gift box shakes, a countdown builds, and their match bursts out in confetti. Prefer a game-show feel? Spin the wheel.
          </p>
          <ul className="mt-6 space-y-3 text-cream/85">
            {["Names are matched fairly before the animation even starts", "Nobody can draw themselves or be drawn twice", "Each person sees only their own match"].map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[36px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm sm:p-8">
          <div role="tablist" aria-label="Demo mode" className="mx-auto mb-8 flex w-fit rounded-full bg-black/20 p-1">
            {[
              ["box", "Gift box"],
              ["wheel", "Name wheel"],
            ].map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode(id);
                  setPicked(null);
                  setBoxState("idle");
                }}
                className={`relative rounded-full px-5 py-2 text-sm font-semibold transition ${mode === id ? "text-pine-900" : "text-cream/70"}`}
              >
                {mode === id && <motion.span layoutId="demo-tab" className="absolute inset-0 rounded-full bg-gold" />}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>

          <div className="grid min-h-[340px] place-items-center">
            {mode === "box" ? (
              <div className="flex flex-col items-center">
                <GiftBox size={170} state={boxState} shake={1.6}>
                  {picked && <NameChit name={picked} className="px-5 py-2 text-xl" />}
                </GiftBox>
              </div>
            ) : (
              <div className="w-full max-w-[300px]">
                <NameWheel entries={wheelEntries} targetId={target} spinKey={spinKey} onSpinEnd={() => { setPicked(target); sfx.reveal(); setConfetti((c) => c + 1); }} size={300} />
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            <AnimatePresence mode="wait">
              <motion.p key={picked ?? "none"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="h-6 text-center text-cream/80">
                {picked ? (
                  <>
                    You drew <strong className="text-gold-light">{picked}</strong>! (Just a demo.)
                  </>
                ) : (
                  "Try it out with some sample names"
                )}
              </motion.p>
            </AnimatePresence>
            <button type="button" className="btn-primary" disabled={busy} onClick={mode === "box" ? runBox : runWheel}>
              {mode === "box" ? (boxState === "open" ? "Wrap it up again" : "Shake the box") : "Spin the wheel"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function GiftPreview() {
  const picks = useMemo(() => recommendGifts({}, { min: 500, max: 1000 }, 3), []);
  return (
    <section className="paper py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="eyebrow text-berry">Gift discovery</p>
            <h2 className="mt-3 text-4xl font-semibold text-balance sm:text-5xl">Stuck on what to buy? We've got ideas.</h2>
            <p className="mt-4 text-lg text-pine/70">
              Pick a budget and browse curated gift ideas that fit, like these at ₹500–₹1,000.
            </p>
          </div>
          <Link to="/gifts" className="btn-outline shrink-0">
            Browse all gift ideas <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((result, i) => (
            <GiftCard key={result.gift.id} result={result} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  const points = [
    { icon: MonitorSmartphone, title: "Made on your device", text: "Names are matched in your browser. There's no server and no database." },
    { icon: KeyRound, title: "Encrypted, one-person links", text: "Each reveal link holds only that person's match, encrypted so names aren't visible in the URL." },
    { icon: ShieldCheck, title: "No accounts, no tracking", text: "No sign-up, no emails collected, no ads. Your names are saved only in this browser." },
  ];
  return (
    <section className="bg-cream-200 py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_2fr] lg:items-center">
        <div>
          <p className="eyebrow text-berry">Private by design</p>
          <h2 className="mt-3 text-4xl font-semibold">Secrets stay secret</h2>
        </div>
        <div className="grid gap-8 sm:grid-cols-3">
          {points.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="size-7 text-berry" aria-hidden />
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-pine/70">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="paper pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="night relative overflow-hidden rounded-[40px] px-6 py-14 text-center text-cream sm:px-12 sm:py-20">
          <Snowfall density={0.6} />
          <div className="relative">
            <Link2 className="mx-auto size-8 text-gold" aria-hidden />
            <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-semibold text-balance sm:text-5xl">The bowl is ready. Who's in?</h2>
            <p className="mx-auto mt-4 max-w-xl text-cream/75">Type in the names and start drawing in under a minute. No sign-up needed.</p>
            <Link to="/create" className="btn-gold mt-8 px-8 py-4 text-base">
              <Gift className="size-5" aria-hidden /> Start a Secret Santa
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <DrawDemo />
      <GiftPreview />
      <Privacy />
      <FinalCta />
    </>
  );
}
