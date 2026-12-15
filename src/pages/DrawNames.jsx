import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, EyeOff, Gift, Link2, Pencil, PartyPopper, RefreshCw, Shuffle, Smartphone } from "lucide-react";
import Snowfall from "../components/Snowfall";
import Confetti from "../components/Confetti";
import GiftBox from "../components/GiftBox";
import NameWheel from "../components/NameWheel";
import ShareLinks from "../components/ShareLinks";
import { NameChit, Ornament, Sparkle } from "../components/Decorations";
import { ConfirmDialog, EmptyState } from "../components/ui";
import { matchKeyOf, MIN_PEOPLE, teamName, useEvent } from "../context/EventContext";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/AppContext";
import { generateAssignments } from "../utils/santaAlgorithm";
import { sfx } from "../utils/sound";

const ORNAMENT_COLORS = ["#C83B3B", "#D9AE62", "#FFF8EC", "#2d7552", "#E8756A"];

/** Big pulsing countdown number. */
function Countdown({ value }) {
  return (
    <AnimatePresence>
      {value !== null && (
        <motion.div
          key={value}
          className="pointer-events-none absolute inset-0 z-30 grid place-items-center"
          initial={{ opacity: 0, scale: 2.4 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.4 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          aria-live="assertive"
        >
          <span className="font-display text-[9rem] leading-none font-bold text-gold-light drop-shadow-[0_0_40px_rgba(217,174,98,0.8)] sm:text-[12rem]">{value}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Names flicking past like chits being stirred, slowing down. */
function NameShuffle({ names, running }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!running) return;
    let delay = 70;
    let timer;
    const step = () => {
      setIndex((i) => (i + 1) % names.length);
      delay = Math.min(delay * 1.06, 260);
      timer = setTimeout(step, delay);
    };
    timer = setTimeout(step, delay);
    return () => clearTimeout(timer);
  }, [running, names.length]);

  if (!running) return null;
  return (
    <div className="h-12" aria-hidden>
      <AnimatePresence mode="popLayout">
        <motion.div key={index} initial={{ y: -24, opacity: 0, rotate: -6 }} animate={{ y: 0, opacity: 1, rotate: (index % 3) - 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.12 }}>
          <NameChit name={names[index]} className="text-lg" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Floating chits / sparkles around the stage. */
function StageDecor({ names, excited }) {
  const shown = names.slice(0, 10);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {shown.map((name, i) => {
        const angle = (i / shown.length) * Math.PI * 2;
        const x = 50 + Math.cos(angle) * 42;
        const y = 48 + Math.sin(angle) * 40;
        return (
          <motion.div
            key={name + i}
            className="absolute hidden sm:block"
            style={{ left: `${x}%`, top: `${y}%` }}
            animate={excited ? { x: [0, 20, -16, 0], y: [0, -18, 12, 0], rotate: [0, 18, -14, 0], opacity: 0.9 } : { y: [0, -10, 0], rotate: [-4 + i, 4 - i, -4 + i], opacity: 0.55 }}
            transition={{ duration: excited ? 0.9 : 4 + (i % 3), repeat: Infinity, ease: "easeInOut", delay: i * 0.12 }}
          >
            <NameChit name={name} rotate={(i % 5) * 4 - 8} className="-translate-x-1/2 text-xs opacity-90" />
          </motion.div>
        );
      })}
      {excited &&
        Array.from({ length: 14 }, (_, i) => (
          <motion.div
            key={`s${i}`}
            className="absolute text-gold-light"
            style={{ left: `${10 + ((i * 37) % 80)}%`, top: `${12 + ((i * 53) % 70)}%` }}
            animate={{ scale: [0, 1.2, 0], opacity: [0, 1, 0], rotate: [0, 90] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: (i % 7) * 0.13 }}
          >
            <Sparkle style={{ width: 14 + (i % 3) * 6, height: 14 + (i % 3) * 6 }} />
          </motion.div>
        ))}
    </div>
  );
}

function Chooser({ event, onPick, onShowLinks }) {
  const drawnCount = Object.keys(event.drawn).length;
  const total = event.participants.length;
  const allDone = drawnCount >= total;

  return (
    <motion.div key="chooser" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} className="text-center">
      {allDone ? (
        <div className="mx-auto max-w-xl">
          <PartyPopper className="mx-auto size-12 text-gold" aria-hidden />
          <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">Everyone has their giftee!</h2>
          <p className="mt-3 text-cream/75">Now the fun part: shopping. Keep it secret until the big day! 🤫</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/gifts" className="btn-gold">
              <Gift className="size-4" aria-hidden /> Browse gift ideas
            </Link>
            <button type="button" className="btn-outline-light" onClick={onShowLinks}>
              <Link2 className="size-4" aria-hidden /> Send reveal links
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="eyebrow text-gold">Pass the device around</p>
          <h2 className="mt-2 text-3xl font-semibold text-balance sm:text-5xl">Who's picking a name?</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-cream/70 sm:text-base">Tap your own name, draw your Secret Santa match, then hide it before passing the device on.</p>
        </>
      )}

      <div className="mx-auto mt-6 flex max-w-xs items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gold" initial={false} animate={{ width: `${(drawnCount / total) * 100}%` }} />
        </div>
        <span className="text-sm text-cream/70">
          {drawnCount}/{total} picked
        </span>
      </div>

      <ul className="mx-auto mt-8 grid max-w-4xl grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {event.participants.map((p, i) => {
          const done = Boolean(event.drawn[p.id]);
          return (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p, done)} className="group flex w-full flex-col items-center gap-2 rounded-2xl p-1 focus-visible:outline-gold" aria-label={done ? `${p.name} (already picked)` : `${p.name}: pick a name`}>
                <motion.div whileHover={{ y: -4, rotate: 4 }} whileTap={{ scale: 0.92 }} className={done ? "opacity-45" : ""}>
                  <Ornament color={ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]} size={58} delay={i * 0.3}>
                    {done ? <Check className="size-6 text-pine-900" aria-hidden /> : <span className={`text-lg ${i % 5 === 2 ? "text-pine" : "text-cream"}`}>{p.name[0].toUpperCase()}</span>}
                  </Ornament>
                </motion.div>
                <span className={`max-w-full truncate text-sm font-semibold ${done ? "text-cream/45 line-through decoration-gold/60" : "text-cream group-hover:text-gold-light"}`}>{p.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}

function Stage({ event, giver, recipient, mode, onDone, onBack }) {
  const [phase, setPhase] = useState("drawing"); // drawing | revealed
  const [count, setCount] = useState(null);
  const [boxState, setBoxState] = useState("idle");
  const [shake, setShake] = useState(1);
  const [spinKey, setSpinKey] = useState(0);
  const [confetti, setConfetti] = useState(0);
  const { reducedMotion } = useSettings();
  const timers = useRef([]);
  const others = useMemo(() => event.participants.filter((p) => p.id !== giver.id), [event.participants, giver.id]);
  const shuffleNames = useMemo(() => others.map((p) => p.name), [others]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const reveal = useCallback(() => {
    sfx.reveal();
    setConfetti((c) => c + 1);
    setPhase("revealed");
    onDone();
  }, [onDone]);

  const start = () => {
    setPhase("drawing");
    const beat = reducedMotion ? 450 : 900;
    if (mode === "box") {
      setBoxState("shaking");
      setShake(1);
      // Rattle faster as the countdown builds.
      let rattleEvery = 260;
      const rattle = () => {
        sfx.rattle();
        rattleEvery = Math.max(90, rattleEvery * 0.9);
        if (timers.current.length < 200) later(rattle, rattleEvery);
      };
      if (!reducedMotion) rattle();
      [3, 2, 1].forEach((n, i) =>
        later(() => {
          setCount(n);
          setShake(1 + i * 0.8);
          sfx.beep();
        }, 400 + i * beat)
      );
      later(() => {
        timers.current.forEach(clearTimeout);
        timers.current = [];
        setCount(null);
        sfx.pop();
        sfx.whoosh();
        setBoxState("open");
        later(reveal, reducedMotion ? 200 : 700);
      }, 400 + 3 * beat);
    } else {
      [3, 2, 1].forEach((n, i) =>
        later(() => {
          setCount(n);
          sfx.beep(n === 1);
        }, i * beat * 0.75)
      );
      later(() => {
        setCount(null);
        setSpinKey((k) => k + 1);
      }, 3 * beat * 0.75);
    }
  };

  // The draw starts the moment someone taps their name.
  useEffect(() => {
    start();
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stillHidden = phase !== "revealed";
  const firstName = giver.name.split(" ")[0];

  return (
    <motion.div key="stage" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="relative">
      <Confetti fireKey={confetti} />
      <div className="mb-2 h-9">
        {phase === "drawing" && (
          <button type="button" onClick={onBack} className="btn-ghost -ml-3 text-cream/70 hover:bg-white/10 hover:text-cream">
            <ArrowLeft className="size-4" aria-hidden /> Not {firstName}? Stop
          </button>
        )}
      </div>

      <div className="text-center">
        <p className="eyebrow text-gold">{phase === "revealed" ? "Ho ho ho!" : `${giver.name}'s turn`}</p>
        <h2 className="mt-3 text-3xl font-semibold text-balance sm:text-5xl">
          {phase === "drawing" && <>Make a wish, {firstName}…</>}
          {phase === "revealed" && (
            <>
              {firstName}, you're the Secret Santa for… <span className="sr-only">{recipient.name}</span>
            </>
          )}
        </h2>
      </div>

      <div className="relative mx-auto mt-4 grid min-h-[340px] max-w-2xl place-items-center sm:min-h-[400px]">
        {mode === "box" && phase !== "revealed" && <StageDecor names={shuffleNames} excited={phase === "drawing"} />}
        <Countdown value={count} />

        {mode === "box" ? (
          <div className="relative z-10 flex flex-col items-center gap-6">
            <NameShuffle names={shuffleNames} running={phase === "drawing" && boxState === "shaking"} />
            <GiftBox size={210} state={boxState} shake={shake}>
              {!stillHidden && (
                <div className="rounded-2xl bg-cream px-6 py-3 text-center shadow-glow">
                  <p className="font-display text-3xl font-bold whitespace-nowrap text-berry sm:text-4xl">{recipient.name}</p>
                </div>
              )}
            </GiftBox>
          </div>
        ) : (
          <div className="relative z-10 w-full max-w-[380px] px-2">
            <NameWheel entries={others} targetId={recipient.id} spinKey={spinKey} onSpinEnd={reveal} size={380} />
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {phase === "revealed" && (
          <motion.div key="done" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mx-auto mt-4 max-w-lg text-center">
            {mode === "wheel" && <p className="font-display text-5xl font-bold text-gold-light sm:text-6xl">{recipient.name}</p>}
            <p className="mt-4 text-sm text-cream/60">Remember the name, then hide it!</p>
            <div className="mt-6 flex justify-center">
              <button type="button" className="btn-gold" onClick={onBack}>
                <EyeOff className="size-4" aria-hidden /> Got it! Hide & pass it on
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function DrawNames() {
  const { event, updateEvent } = useEvent();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "links" ? "links" : "room";
  const setView = (v) => setParams(v === "links" ? { view: "links" } : {}, { replace: true });
  const [giverId, setGiverId] = useState(null);
  const [confirm, setConfirm] = useState(null); // { type: "peek", participant } | { type: "redraw" }
  const [error, setError] = useState(null);

  const ready = event && event.participants.length >= MIN_PEOPLE;

  // Generate the assignment once, before any animation runs.
  useEffect(() => {
    if (!ready || event.assignments) return;
    try {
      const assignments = generateAssignments(event.participants);
      updateEvent({ assignments, matchKey: matchKeyOf(event), drawn: {}, links: {}, linkKey: null });
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [ready, event, updateEvent]);

  const markDrawn = useCallback(() => {
    if (giverId) updateEvent((ev) => ({ drawn: { ...ev.drawn, [giverId]: true } }));
  }, [giverId, updateEvent]);

  if (!event) {
    return (
      <div className="paper">
        <EmptyState title="The bowl is empty!" action={<Link to="/" className="btn-primary">Add names</Link>}>
          Add your team's names and they'll be waiting here, ready to draw.
        </EmptyState>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="paper">
        <EmptyState title="Almost ready to draw" variant="berry" action={<Link to="/" className="btn-primary"><Pencil className="size-4" aria-hidden /> Add names</Link>}>
          You need at least {MIN_PEOPLE} names in the bowl to start.
        </EmptyState>
      </div>
    );
  }

  if (error) {
    return (
      <div className="paper">
        <EmptyState title="Santa got tangled up" variant="berry" action={<Link to="/" className="btn-primary"><Pencil className="size-4" aria-hidden /> Check the names</Link>}>
          {error}
        </EmptyState>
      </div>
    );
  }

  const giver = event.participants.find((p) => p.id === giverId);
  const recipient = giver && event.assignments ? event.participants.find((p) => p.id === event.assignments[giver.id]) : null;

  return (
    <div className="night relative min-h-[calc(100dvh-4rem)] overflow-hidden text-cream">
      <Snowfall density={0.7} />
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-10">
        {/* Event header */}
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold sm:text-3xl">{teamName(event)}</h1>
            <p className="mt-0.5 text-sm text-cream/60">{event.participants.length} people in the bowl</p>
          </div>
          {!giver && (
            <div className="flex shrink-0 items-center">
              <Link to="/" className="btn-ghost btn-sm text-cream/70 hover:bg-white/10 hover:text-cream" aria-label="Edit names">
                <Pencil className="size-4" aria-hidden /> <span className="hidden sm:inline">Edit</span>
              </Link>
              <button type="button" className="btn-ghost btn-sm text-cream/70 hover:bg-white/10 hover:text-cream" onClick={() => setConfirm({ type: "redraw" })} aria-label="Redraw all names">
                <RefreshCw className="size-4" aria-hidden /> <span className="hidden sm:inline">Redraw</span>
              </button>
            </div>
          )}
        </div>

        {!giver && (
          <div className="mb-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="tablist" aria-label="How are you drawing?" className="grid grid-cols-2 rounded-full bg-black/25 p-1 sm:inline-grid">
              {[
                ["room", "Same room", Smartphone],
                ["links", "Send links", Link2],
              ].map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={view === id}
                  onClick={() => setView(id)}
                  className={`relative flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition ${view === id ? "text-pine-900" : "text-cream/70 hover:text-cream"}`}
                >
                  {view === id && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-full bg-gold" />}
                  <Icon className="relative size-4" aria-hidden />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            {view === "room" && (
              <div role="radiogroup" aria-label="Drawing style" className="flex justify-center gap-1 text-sm">
                {[
                  ["box", "Gift box", Gift],
                  ["wheel", "Wheel", Shuffle],
                ].map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={event.drawMode === id}
                    onClick={() => updateEvent({ drawMode: id })}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition ${event.drawMode === id ? "bg-white/10 text-gold-light" : "text-cream/60 hover:text-cream"}`}
                  >
                    <Icon className="size-4" aria-hidden /> {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!event.assignments ? (
          <p className="py-20 text-center text-cream/70">Shuffling names…</p>
        ) : view === "links" && !giver ? (
          <ShareLinks />
        ) : (
          <AnimatePresence mode="wait">
            {giver && recipient ? (
              <Stage key={giver.id} event={event} giver={giver} recipient={recipient} mode={event.drawMode} onDone={markDrawn} onBack={() => setGiverId(null)} />
            ) : (
              <Chooser
                event={event}
                onShowLinks={() => setView("links")}
                onPick={(p, done) => {
                  sfx.chime();
                  if (done) setConfirm({ type: "peek", participant: p });
                  else setGiverId(p.id);
                }}
              />
            )}
          </AnimatePresence>
        )}
      </div>

      <ConfirmDialog
        open={confirm?.type === "peek"}
        title={`Only ${confirm?.participant?.name ?? ""} should look!`}
        confirmLabel={`I'm ${confirm?.participant?.name ?? ""}, show me again`}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setGiverId(confirm.participant.id);
          setConfirm(null);
        }}
      >
        {confirm?.participant?.name} has already picked. Their match stays the same. This just replays the reveal for them.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm?.type === "redraw"}
        danger
        title="Redraw all names?"
        confirmLabel="Yes, redraw everything"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          updateEvent({ assignments: null, matchKey: null, drawn: {}, links: {}, linkKey: null });
          setConfirm(null);
          toast("Names are back in the bowl!");
        }}
      >
        Everyone gets a brand-new match. Anyone who already picked will need to pick again, and any reveal links you've sent will show the old (wrong) match.
      </ConfirmDialog>
    </div>
  );
}
