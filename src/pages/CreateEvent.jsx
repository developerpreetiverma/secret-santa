import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { ConfirmDialog } from "../components/ui";
import { createEvent, MIN_PEOPLE, newId, useEvent } from "../context/EventContext";
import { useToast } from "../context/AppContext";

const CHIT_TILTS = [-3, 2, -1, 3, -2, 1];

function cleanName(raw) {
  return raw.trim().replace(/\s+/g, " ").slice(0, 40);
}

const keyOf = (name) => name.toLowerCase();

export default function CreateEvent() {
  const { event, updateEvent, deleteEvent } = useEvent();
  const blank = useMemo(() => createEvent(), []);
  const draft = event ?? blank;
  const navigate = useNavigate();
  const toast = useToast();
  const inputRef = useRef(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const people = draft.participants;
  const taken = new Set(people.map((p) => keyOf(p.name)));
  const missing = Math.max(0, MIN_PEOPLE - people.length);

  const addNames = (names) => {
    const seen = new Set(taken);
    const fresh = [];
    for (const raw of names) {
      const n = cleanName(raw);
      if (!n || seen.has(keyOf(n))) continue;
      seen.add(keyOf(n));
      fresh.push({ id: newId(), name: n });
    }
    if (fresh.length) updateEvent((ev) => ({ participants: [...ev.participants, ...fresh] }));
    return fresh.length;
  };

  const addOne = (e) => {
    e.preventDefault();
    const n = cleanName(name);
    if (!n) return;
    if (taken.has(keyOf(n))) {
      setError(`${n} is already in the bowl. Add an initial to tell them apart.`);
      return;
    }
    addNames([n]);
    setName("");
    setError("");
    inputRef.current?.focus();
  };

  const addPasted = () => {
    const lines = pasted.split(/\n|,/).filter((t) => t.trim());
    const added = addNames(lines);
    const skipped = lines.length - added;
    toast(`Added ${added} ${added === 1 ? "name" : "names"}${skipped > 0 ? ` (skipped ${skipped} duplicate${skipped === 1 ? "" : "s"})` : ""}`);
    setPasted("");
    setPasteOpen(false);
  };

  return (
    <div className="paper min-h-full">
      <div className="mx-auto max-w-2xl px-4 pt-6 sm:px-6 sm:pt-12">
        <h1 className="text-center text-3xl font-semibold text-balance sm:text-5xl">Who's in your Secret Santa?</h1>
        <p className="mt-2 text-center text-sm text-pine/70 sm:text-base">Name your team, add everyone, then draw. That's it.</p>

        <label className="mt-6 block sm:mt-10">
          <span className="field-label">Team name</span>
          <input className="field text-lg" placeholder="e.g. Design Team" value={draft.name} onChange={(e) => updateEvent({ name: e.target.value })} maxLength={50} />
        </label>

        <form onSubmit={addOne} noValidate className="mt-6">
          <label htmlFor="person-name" className="field-label">
            Add people
          </label>
          <div className="flex gap-2">
            <input
              id="person-name"
              ref={inputRef}
              className={`field ${error ? "field-error" : ""}`}
              placeholder="Type a name"
              enterKeyHint="done"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "name-error" : undefined}
              autoComplete="off"
              maxLength={60}
            />
            <button type="submit" className="btn-primary shrink-0" disabled={!name.trim()}>
              <Plus className="size-4" aria-hidden /> Add
            </button>
          </div>
          {error && (
            <p id="name-error" role="alert" className="mt-2 text-sm font-medium text-berry">
              {error}
            </p>
          )}
        </form>

        <button type="button" onClick={() => setPasteOpen((o) => !o)} className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-gold-ink hover:text-pine" aria-expanded={pasteOpen}>
          <ClipboardList className="size-4" aria-hidden /> Paste a whole list
        </button>
        <AnimatePresence>
          {pasteOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="pt-3">
                <label htmlFor="bulk-names" className="sr-only">
                  Names, one per line
                </label>
                <textarea id="bulk-names" rows={5} className="field" placeholder={"One name per line (or separated by commas)\nAnanya\nKabir\nZoya"} value={pasted} onChange={(e) => setPasted(e.target.value)} />
                <button type="button" className="btn-outline btn-sm mt-2" onClick={addPasted} disabled={!pasted.trim()}>
                  Add everyone
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The bowl */}
        <section aria-label="Names in the bowl" className="mt-6 rounded-[28px] border-2 border-dashed border-gold/50 bg-white/50 p-4 sm:mt-8 sm:p-6">
          <p className="mb-4 flex items-center justify-between text-sm font-semibold" aria-live="polite">
            <span>
              {people.length} {people.length === 1 ? "name" : "names"} in the bowl
            </span>
            {missing > 0 && <span className="font-normal text-pine/60">{missing} more to start</span>}
          </p>
          {people.length === 0 ? (
            <p className="py-6 text-center text-pine/55">
              <span className="block text-4xl" aria-hidden>
                🎅
              </span>
              The bowl is empty. Add at least {MIN_PEOPLE} names.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2.5">
              <AnimatePresence initial={false}>
                {people.map((p, i) => (
                  <motion.li
                    key={p.id}
                    layout
                    initial={{ opacity: 0, scale: 0.6, y: -12 }}
                    animate={{ opacity: 1, scale: 1, y: 0, rotate: CHIT_TILTS[i % CHIT_TILTS.length] }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    className="flex items-center gap-1 rounded-lg bg-cream py-1.5 pr-1.5 pl-3.5 font-display font-semibold shadow-[0_6px_14px_-8px_rgba(8,25,15,0.5)]"
                  >
                    {p.name}
                    <button
                      type="button"
                      onClick={() => updateEvent((ev) => ({ participants: ev.participants.filter((x) => x.id !== p.id) }))}
                      className="grid size-7 place-items-center rounded-full text-pine/45 hover:bg-berry/10 hover:text-berry"
                      aria-label={`Remove ${p.name}`}
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        {event?.assignments && <p className="mt-4 text-center text-sm text-pine/60">Names have been drawn already. Adding or removing someone puts every name back in the bowl.</p>}

        {event && (
          <div className="mt-4 flex justify-center">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="size-4" aria-hidden /> Start over
            </button>
          </div>
        )}
      </div>

      {/* Pinned to the bottom so the thumb always reaches it on a phone. */}
      <div className="sticky bottom-0 z-20 mt-6 bg-gradient-to-t from-cream via-cream/95 to-cream/0 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <button type="button" className="btn-gold w-full py-4 text-base" disabled={missing > 0} onClick={() => navigate("/draw")}>
            <Sparkles className="size-5" aria-hidden />
            {missing > 0 ? `Add ${missing} more ${missing === 1 ? "name" : "names"} to draw` : event?.assignments ? "Continue drawing" : "Draw names!"}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        danger
        title="Start over?"
        confirmLabel="Empty the bowl"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          deleteEvent();
          setConfirmReset(false);
          toast("Fresh start!");
        }}
      >
        This removes the team name, every name and the draw from this browser.
      </ConfirmDialog>
    </div>
  );
}
