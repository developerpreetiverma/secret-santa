import { motion } from "framer-motion";
import { ExternalLink, Heart } from "lucide-react";
import { formatPriceRange } from "../utils/budget";
import { reasonFor } from "../utils/giftFilter";
import { useFavorites } from "../context/AppContext";

const TILE = {
  "Tech gadgets": "from-[#1b4d37] to-[#0e2a1d]",
  "Desk accessories": "from-[#efdfc2] to-[#e3cba1]",
  Stationery: "from-[#f6d6cf] to-[#ebb3a8]",
  "Chocolates & snacks": "from-[#7a4a32] to-[#4b2c1d]",
  Fitness: "from-[#c9e2d3] to-[#9cc7ad]",
  "Home decor": "from-[#ecd09a] to-[#d9ae62]",
  Personalized: "from-[#c83b3b] to-[#912828]",
  Lifestyle: "from-[#fff8ec] to-[#f3e3c4]",
  Books: "from-[#d8e3ee] to-[#adc2d6]",
  "Gender-neutral picks": "from-[#e4dcf0] to-[#c5b6dc]",
};

/** One gift idea. `result` is { gift, matched } from giftFilter. */
export default function GiftCard({ result, index = 0 }) {
  const { gift, matched } = result;
  const { favorites, toggleFavorite } = useFavorites();
  const saved = favorites.includes(gift.id);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.35, delay: Math.min(index, 8) * 0.04 }}
      className="group relative flex flex-col overflow-hidden rounded-[26px] bg-white shadow-soft transition-shadow hover:shadow-lift"
    >
      <div className={`relative grid h-36 place-items-center bg-gradient-to-br ${TILE[gift.category] ?? TILE.Lifestyle}`}>
        <span className="text-6xl drop-shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" role="img" aria-label={gift.name}>
          {gift.emoji}
        </span>
        <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-pine">{gift.category}</span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.8 }}
          onClick={() => toggleFavorite(gift.id)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${gift.name} from favourites` : `Save ${gift.name} to favourites`}
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/90 text-berry shadow transition hover:scale-105"
        >
          <Heart className={`size-5 ${saved ? "fill-berry" : ""}`} aria-hidden />
        </motion.button>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg leading-snug font-semibold">{gift.name}</h3>
        </div>
        <p className="mt-1 text-sm font-bold text-gold-ink">
          {formatPriceRange(gift.minPrice, gift.maxPrice)} <span className="font-medium text-pine/50">· indicative</span>
        </p>
        <p className="mt-2 text-sm text-pine/75">{gift.description}</p>
        <p className="mt-3 rounded-2xl bg-cream px-3 py-2 text-sm text-pine/90">
          <span className="font-semibold">Why: </span>
          {reasonFor(result)}
        </p>
        {matched.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {matched.slice(0, 3).map((m) => (
              <span key={m} className="rounded-full bg-pine/8 px-2 py-0.5 text-xs font-semibold text-pine">
                ✓ {m}
              </span>
            ))}
          </div>
        )}
        <a
          href={`https://www.google.com/search?q=${encodeURIComponent(gift.name)}`}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-pine/70 hover:text-berry"
        >
          Look it up <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </motion.article>
  );
}
