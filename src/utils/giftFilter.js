import { GIFTS } from "../data/gifts";

// Free-text interests ("loves coffee, Netflix, running") are mapped onto the
// dataset's tags through a small synonym table.
const SYNONYMS = {
  coffee: ["coffee", "caffeine", "espresso", "latte", "cafe"],
  tea: ["tea", "chai", "matcha"],
  music: ["music", "songs", "singing", "spotify", "guitar", "concerts", "podcasts"],
  reading: ["reading", "books", "novels", "literature", "kindle", "fiction"],
  books: ["books", "reading", "novels"],
  fitness: ["fitness", "gym", "workout", "exercise", "sports", "running", "cardio", "health"],
  yoga: ["yoga", "meditation", "mindfulness", "pilates"],
  running: ["running", "marathon", "jogging"],
  tech: ["tech", "gadgets", "technology", "computers", "electronics", "coding", "programming", "developer"],
  coding: ["coding", "programming", "developer", "software", "engineering"],
  food: ["food", "foodie", "eating", "snacks", "cooking", "baking"],
  cooking: ["cooking", "baking", "kitchen", "chef", "recipes"],
  chocolate: ["chocolate", "sweets", "dessert", "sweet tooth", "sweet"],
  plants: ["plants", "gardening", "nature", "succulents", "green"],
  travel: ["travel", "travelling", "traveling", "trips", "wanderlust", "backpacking", "outdoors", "hiking"],
  art: ["art", "drawing", "painting", "sketching", "design", "creative", "crafts", "diy"],
  games: ["games", "gaming", "video games", "board games", "puzzles", "chess"],
  gaming: ["gaming", "video games", "playstation", "xbox", "pc games"],
  movies: ["movies", "films", "netflix", "series", "tv", "cinema", "anime"],
  photography: ["photography", "photos", "camera", "instagram", "reels"],
  home: ["home", "decor", "interiors", "cosy", "cozy"],
  wellness: ["wellness", "self care", "selfcare", "relaxing", "spa", "sleep"],
  office: ["office", "work", "work from home", "wfh", "desk"],
  writing: ["writing", "journaling", "journal", "poetry", "calligraphy", "stationery"],
  funny: ["funny", "humour", "humor", "jokes", "memes", "quirky"],
  spicy: ["spicy", "chilli", "chili", "hot sauce"],
  fashion: ["fashion", "style", "clothes", "accessories"],
  space: ["space", "astronomy", "stars"],
};

const TAG_OF_WORD = (() => {
  const map = new Map();
  for (const [tag, words] of Object.entries(SYNONYMS)) {
    for (const word of words) {
      if (!map.has(word)) map.set(word, new Set());
      map.get(word).add(tag);
    }
  }
  return map;
})();

/** "Coffee, Netflix & running" -> ["coffee", "netflix", "running"] */
export function parseTerms(input) {
  const list = Array.isArray(input) ? input : String(input ?? "").split(/[,;\n/&]|\band\b/);
  return [
    ...new Set(
      list
        .map((t) => String(t).toLowerCase().trim().replace(/\s+/g, " "))
        .filter((t) => t.length > 1)
    ),
  ];
}

/** "candles" -> "candle", "puzzles" -> "puzzle" (good enough for gift words). */
function singular(word) {
  if (word.length > 3 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

/** All dataset tags a free-text term could mean. */
export function expandTerm(term) {
  const tags = new Set([term, singular(term)]);
  for (const tag of TAG_OF_WORD.get(term) ?? []) tags.add(tag);
  // Also catch multi-word terms like "loves strong coffee".
  for (const word of term.split(" ")) {
    for (const w of [word, singular(word)]) {
      for (const tag of TAG_OF_WORD.get(w) ?? []) tags.add(tag);
      if (w.length > 2) tags.add(w);
    }
  }
  return tags;
}

function giftText(gift) {
  return `${gift.name} ${gift.description} ${gift.category}`.toLowerCase();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole-word match, so "books" doesn't match "notebook". */
function mentions(text, term) {
  return new RegExp(`\\b${escapeRegExp(term)}(s|es)?\\b`).test(text);
}

/** Which of `terms` does this gift match? */
export function matchTerms(gift, terms) {
  const text = giftText(gift);
  return terms.filter((term) => {
    const tags = expandTerm(term);
    return gift.tags.some((t) => tags.has(t)) || mentions(text, term) || mentions(text, singular(term));
  });
}

/** 0..1: how well a gift's price range sits in the middle of the budget. */
function budgetFit(gift, budget) {
  if (!budget?.max) return 0;
  const mid = (gift.minPrice + gift.maxPrice) / 2;
  const target = ((budget.min || 0) + budget.max) / 2;
  const span = Math.max(budget.max - (budget.min || 0), 1);
  return Math.max(0, 1 - Math.abs(mid - target) / span);
}

export function fitsBudget(gift, budget) {
  if (!budget || !budget.max) return true;
  // Ranges must genuinely overlap; merely touching at the edge doesn't count.
  return gift.minPrice < budget.max && gift.maxPrice > (budget.min || 0);
}

export function isGenderNeutral(gift) {
  return gift.audience.includes("everyone");
}

/**
 * Filters and ranks gifts.
 * @returns {Array<{gift, matched: string[], score: number}>}
 */
export function filterGifts(
  {
    budget = null,
    categories = [],
    interests = [],
    avoid = [],
    genderNeutral = false,
    funny = false,
    useful = false,
    personalized = false,
    favoritesOnly = false,
    favorites = [],
    query = "",
  } = {},
  gifts = GIFTS
) {
  const interestTerms = parseTerms(interests);
  const avoidTerms = parseTerms(avoid);
  const q = query.trim().toLowerCase();

  const results = [];
  for (const gift of gifts) {
    if (!fitsBudget(gift, budget)) continue;
    if (categories.length && !categories.includes(gift.category)) continue;
    if (genderNeutral && !isGenderNeutral(gift)) continue;
    if (funny && !gift.tags.includes("funny")) continue;
    if (useful && !gift.tags.includes("useful")) continue;
    if (personalized && !gift.tags.includes("personalized")) continue;
    if (favoritesOnly && !favorites.includes(gift.id)) continue;
    if (q && !giftText(gift).includes(q) && !gift.tags.some((t) => t.includes(q))) continue;
    if (avoidTerms.length && matchTerms(gift, avoidTerms).length) continue;

    const matched = interestTerms.length ? matchTerms(gift, interestTerms) : [];
    // Interest matches dominate; then gifts priced near the middle of the
    // budget; gender-neutral gifts get a small nudge.
    const score = matched.length * 3 + budgetFit(gift, budget) + (isGenderNeutral(gift) ? 0.2 : 0);
    results.push({ gift, matched, score });
  }

  return results.sort((a, b) => b.score - a.score || a.gift.minPrice - b.gift.minPrice);
}

/**
 * Personal recommendations for a reveal page: interest matches first, then
 * popular gender-neutral fillers within the budget.
 */
export function recommendGifts({ interests = [], preferences = "", avoid = "" }, budget, limit = 6) {
  const terms = [...parseTerms(interests), ...parseTerms(preferences)];
  const ranked = filterGifts({ budget, interests: terms, avoid });
  const fillers = ranked.filter((r) => !r.matched.length && isGenderNeutral(r.gift));

  // Round-robin across interests so "coffee, books, plants" doesn't return
  // six coffee gifts.
  const buckets = new Map();
  for (const r of ranked.filter((x) => x.matched.length)) {
    const key = r.matched[0];
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(r);
  }
  const picked = [];
  while (picked.length < limit && [...buckets.values()].some((b) => b.length)) {
    for (const bucket of buckets.values()) if (bucket.length && picked.length < limit) picked.push(bucket.shift());
  }
  return [...picked, ...fillers].slice(0, limit);
}

/** A short, human reason a gift was suggested. */
export function reasonFor(result) {
  if (result.matched.length) {
    const list = result.matched.slice(0, 2).join(" & ");
    return `Matches their love of ${list}. ${result.gift.why}`;
  }
  return result.gift.why;
}
