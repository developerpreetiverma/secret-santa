import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Info } from "lucide-react";
import GiftCard from "../components/GiftCard";
import { CATEGORIES } from "../data/gifts";
import { BUDGET_PRESETS } from "../utils/budget";
import { filterGifts } from "../utils/giftFilter";
import { useFavorites } from "../context/AppContext";

function Chip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`chip whitespace-nowrap ${active ? "border-pine bg-pine text-cream" : "border-pine/15 bg-white text-pine hover:border-gold"}`}>
      {children}
    </button>
  );
}

export default function GiftDiscovery() {
  const { favorites } = useFavorites();
  const [budgetId, setBudgetId] = useState(BUDGET_PRESETS[1].id);
  const [category, setCategory] = useState(null);
  const [savedOnly, setSavedOnly] = useState(false);

  const budget = BUDGET_PRESETS.find((p) => p.id === budgetId) ?? null;
  const results = useMemo(
    () => filterGifts({ budget, categories: category ? [category] : [], favoritesOnly: savedOnly, favorites }),
    [budget, category, savedOnly, favorites]
  );

  return (
    <div className="paper pb-20">
      <section className="night text-cream">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="eyebrow text-gold">Gift ideas</p>
          <h1 className="mt-3 text-5xl font-semibold sm:text-6xl">Find the perfect gift!</h1>
          <p className="mt-4 max-w-xl text-cream/75">Pick your budget and browse ideas that fit. Tap the heart to save the ones you like.</p>

          <div role="radiogroup" aria-label="Budget" className="mt-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {[{ id: "all", label: "Any budget" }, ...BUDGET_PRESETS].map((p) => {
              const selected = budgetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setBudgetId(p.id)}
                  className={`relative rounded-2xl px-5 py-3 font-display text-lg font-semibold transition ${selected ? "text-pine-900" : "bg-white/5 text-cream hover:bg-white/10"}`}
                >
                  {selected && <motion.span layoutId="budget-pill" className="absolute inset-0 rounded-2xl bg-gold" />}
                  <span className="relative">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <Chip active={!category && !savedOnly} onClick={() => { setCategory(null); setSavedOnly(false); }}>
            Everything
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={() => setCategory(category === c.id ? null : c.id)}>
              <span aria-hidden>{c.emoji}</span> {c.id}
            </Chip>
          ))}
          <Chip active={savedOnly} onClick={() => setSavedOnly((s) => !s)}>
            <Heart className={`size-3.5 ${savedOnly ? "fill-cream" : ""}`} aria-hidden /> Saved ({favorites.length})
          </Chip>
        </div>

        <p className="mt-6 mb-6 font-semibold" aria-live="polite">
          {results.length} {results.length === 1 ? "idea" : "ideas"}
          {budget && <span className="font-normal text-pine/60"> within {budget.label}</span>}
        </p>

        {results.length === 0 ? (
          <div className="rounded-[32px] bg-white/70 px-6 py-16 text-center">
            <p className="text-5xl" aria-hidden>
              🦌
            </p>
            <h2 className="mt-4 text-2xl font-semibold">{savedOnly && favorites.length === 0 ? "No saved gifts yet" : "Even Rudolph couldn't find a match"}</h2>
            <p className="mt-2 text-pine/65">{savedOnly && favorites.length === 0 ? "Tap the heart on any gift to save it here." : "Try another budget or category."}</p>
          </div>
        ) : (
          <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {results.map((result, i) => (
                <GiftCard key={result.gift.id} result={result} index={i} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        <p className="mt-10 flex gap-2 text-sm text-pine/60">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Prices are indicative ranges for this kind of gift in India. They aren't live prices or stock from any shop, so check a store before you buy.
        </p>
      </div>
    </div>
  );
}
