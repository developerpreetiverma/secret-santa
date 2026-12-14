import { describe, expect, it } from "vitest";
import { CATEGORIES, GIFTS } from "../../data/gifts";
import { filterGifts, fitsBudget, parseTerms, recommendGifts } from "../giftFilter";

describe("gift dataset", () => {
  it("has unique ids, valid categories and sane prices", () => {
    const ids = new Set();
    const categories = new Set(CATEGORIES.map((c) => c.id));
    for (const gift of GIFTS) {
      expect(ids.has(gift.id)).toBe(false);
      ids.add(gift.id);
      expect(categories.has(gift.category)).toBe(true);
      expect(gift.minPrice).toBeLessThanOrEqual(gift.maxPrice);
      expect(gift.tags.length).toBeGreaterThan(0);
    }
  });

  it("has gifts in every category and every budget preset", () => {
    for (const { id } of CATEGORIES) expect(GIFTS.some((g) => g.category === id)).toBe(true);
    for (const budget of [{ min: 0, max: 500 }, { min: 500, max: 1000 }, { min: 1000, max: 1500 }, { min: 1500, max: 2000 }]) {
      expect(filterGifts({ budget }).length).toBeGreaterThan(5);
    }
  });
});

describe("filterGifts", () => {
  it("keeps only gifts that overlap the budget", () => {
    const budget = { min: 0, max: 500 };
    for (const { gift } of filterGifts({ budget })) expect(fitsBudget(gift, budget)).toBe(true);
    expect(filterGifts({ budget }).some((r) => r.gift.id === "throw")).toBe(false);
  });

  it("ranks interest matches first, including synonyms", () => {
    const results = filterGifts({ interests: "loves Netflix, espresso" });
    expect(results[0].matched.length).toBeGreaterThan(0);
    const top = results.slice(0, 5).map((r) => r.gift.tags);
    expect(top.some((tags) => tags.includes("coffee") || tags.includes("movies"))).toBe(true);
  });

  it("drops gifts the recipient wants to avoid", () => {
    const results = filterGifts({ avoid: "candles, chocolate" });
    expect(results.some((r) => r.gift.id === "candle")).toBe(false);
    expect(results.some((r) => r.gift.tags.includes("chocolate"))).toBe(false);
  });

  it("applies quick filters", () => {
    expect(filterGifts({ funny: true }).every((r) => r.gift.tags.includes("funny"))).toBe(true);
    expect(filterGifts({ personalized: true }).every((r) => r.gift.tags.includes("personalized"))).toBe(true);
    expect(filterGifts({ genderNeutral: true }).every((r) => r.gift.audience.includes("everyone"))).toBe(true);
    expect(filterGifts({ categories: ["Books"] }).every((r) => r.gift.category === "Books")).toBe(true);
    expect(filterGifts({ favoritesOnly: true, favorites: ["chess"] }).map((r) => r.gift.id)).toEqual(["chess"]);
  });
});

describe("recommendGifts", () => {
  it("returns a full list within budget even without interests", () => {
    const recs = recommendGifts({}, { min: 500, max: 1000 }, 6);
    expect(recs).toHaveLength(6);
    for (const { gift } of recs) expect(fitsBudget(gift, { min: 500, max: 1000 })).toBe(true);
  });

  it("puts interest matches first", () => {
    const recs = recommendGifts({ interests: ["yoga"] }, { min: 500, max: 2000 });
    expect(recs[0].matched).toContain("yoga");
  });
});

describe("parseTerms", () => {
  it("splits on commas, ampersands and 'and'", () => {
    expect(parseTerms("Coffee, books & hiking and Music")).toEqual(["coffee", "books", "hiking", "music"]);
  });
});

describe("matching quality", () => {
  it("matches whole words only", () => {
    const journal = filterGifts({ interests: "books" }).find((r) => r.gift.id === "journal");
    expect(journal.matched).toEqual([]);
  });

  it("spreads recommendations across interests", () => {
    const recs = recommendGifts({ interests: ["coffee", "books", "plants"] }, { min: 500, max: 1000 }, 6);
    const firstTerms = new Set(recs.slice(0, 3).map((r) => r.matched[0]));
    expect(firstTerms.size).toBe(3);
  });
});
