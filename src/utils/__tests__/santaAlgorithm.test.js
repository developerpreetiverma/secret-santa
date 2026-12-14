import { describe, expect, it } from "vitest";
import {
  AssignmentError,
  checkFeasibility,
  generateAssignments,
  validateAssignments,
} from "../santaAlgorithm";

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));

/** Deterministic RNG (mulberry32) so failures are reproducible. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function expectValid(assignments, participants, exclusions = []) {
  expect(validateAssignments(assignments, participants, exclusions)).toEqual([]);
  const givers = Object.keys(assignments);
  const receivers = Object.values(assignments);
  // Every participant gives exactly once and receives exactly once.
  expect(givers.sort()).toEqual(participants.map((p) => p.id).sort());
  expect([...receivers].sort()).toEqual(participants.map((p) => p.id).sort());
  for (const [giver, receiver] of Object.entries(assignments)) expect(giver).not.toBe(receiver);
}

describe("generateAssignments", () => {
  for (const size of [3, 5, 10, 50]) {
    it(`produces a valid derangement for ${size} participants (200 runs)`, () => {
      const participants = people(size);
      for (let run = 0; run < 200; run++) {
        expectValid(generateAssignments(participants, [], { random: seeded(run + 1) }), participants);
      }
    });
  }

  it("never assigns anyone to themselves", () => {
    const participants = people(7);
    for (let run = 0; run < 500; run++) {
      const a = generateAssignments(participants);
      for (const p of participants) expect(a[p.id]).not.toBe(p.id);
    }
  });

  it("never gives one person two gifts", () => {
    const participants = people(12);
    for (let run = 0; run < 300; run++) {
      const receivers = Object.values(generateAssignments(participants));
      expect(new Set(receivers).size).toBe(receivers.length);
    }
  });

  it("is actually random: both 3-person cycles appear", () => {
    const participants = people(3);
    const seen = new Set();
    for (let run = 0; run < 100; run++) {
      seen.add(JSON.stringify(generateAssignments(participants, [], { random: seeded(run + 7) })));
    }
    // With 3 people the only derangements are the two 3-cycles.
    expect(seen.size).toBe(2);
  });

  it("covers all 9 derangements of 4 people with roughly uniform frequency", () => {
    const participants = people(4);
    const counts = new Map();
    const runs = 9000;
    const random = seeded(42);
    for (let run = 0; run < runs; run++) {
      const key = JSON.stringify(generateAssignments(participants, [], { random }));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(9);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(800);
      expect(count).toBeLessThan(1200);
    }
  });

  it("respects one-way exclusion rules", () => {
    const participants = people(5);
    const exclusions = [
      { from: "p0", to: "p1" },
      { from: "p2", to: "p3" },
    ];
    for (let run = 0; run < 300; run++) {
      const a = generateAssignments(participants, exclusions, { random: seeded(run + 3) });
      expectValid(a, participants, exclusions);
      expect(a.p0).not.toBe("p1");
      expect(a.p2).not.toBe("p3");
    }
  });

  it("respects mutual exclusions (couples) across many pairs", () => {
    const participants = people(10);
    const exclusions = [];
    for (let i = 0; i < 10; i += 2) {
      exclusions.push({ from: `p${i}`, to: `p${i + 1}` }, { from: `p${i + 1}`, to: `p${i}` });
    }
    for (let run = 0; run < 200; run++) {
      expectValid(generateAssignments(participants, exclusions, { random: seeded(run + 11) }), participants, exclusions);
    }
  });

  it("finds the single valid assignment when exclusions leave only one option", () => {
    // 4 people, forced cycle p0 -> p1 -> p2 -> p3 -> p0.
    const participants = people(4);
    const ids = participants.map((p) => p.id);
    const forced = { p0: "p1", p1: "p2", p2: "p3", p3: "p0" };
    const exclusions = [];
    for (const g of ids) for (const r of ids) if (g !== r && forced[g] !== r) exclusions.push({ from: g, to: r });
    for (let run = 0; run < 50; run++) {
      expect(generateAssignments(participants, exclusions, { random: seeded(run + 5) })).toEqual(forced);
    }
  });

  it("solves heavily constrained 50-person draws via the matching fallback", () => {
    // Everyone may only draw one of the next three people (mod 50). Random
    // sampling essentially never hits this, so the matching path must.
    const participants = people(50);
    const exclusions = [];
    for (let g = 0; g < 50; g++) {
      for (let r = 0; r < 50; r++) {
        const ahead = (r - g + 50) % 50;
        if (r !== g && (ahead < 1 || ahead > 3)) exclusions.push({ from: `p${g}`, to: `p${r}` });
      }
    }
    for (let run = 0; run < 20; run++) {
      expectValid(generateAssignments(participants, exclusions, { random: seeded(run + 99) }), participants, exclusions);
    }
  });
});

describe("impossible draws", () => {
  it("rejects fewer than 3 participants", () => {
    expect(() => generateAssignments(people(2))).toThrow(AssignmentError);
    expect(() => generateAssignments(people(0))).toThrow(/at least 3/);
  });

  it("rejects duplicate ids", () => {
    expect(() => generateAssignments([{ id: "a" }, { id: "a" }, { id: "b" }])).toThrow(AssignmentError);
  });

  it("explains when someone can draw nobody", () => {
    const participants = people(3);
    const exclusions = [
      { from: "p0", to: "p1" },
      { from: "p0", to: "p2" },
    ];
    try {
      generateAssignments(participants, exclusions);
      throw new Error("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AssignmentError);
      expect(error.code).toBe("NO_RECEIVER");
      expect(error.message).toContain("Person 0");
    }
  });

  it("explains when nobody can draw someone", () => {
    const participants = people(4);
    const exclusions = ["p0", "p1", "p2"].map((from) => ({ from, to: "p3" }));
    expect(() => generateAssignments(participants, exclusions)).toThrow(/Nobody is allowed to draw Person 3/);
  });

  it("detects Hall's-condition failures that no single person reveals", () => {
    // p0 and p1 can both only draw p2: each has an option, p2 has givers,
    // yet two people compete for one recipient.
    const participants = people(4);
    const exclusions = [
      { from: "p0", to: "p1" },
      { from: "p0", to: "p3" },
      { from: "p1", to: "p0" },
      { from: "p1", to: "p3" },
    ];
    try {
      generateAssignments(participants, exclusions);
      throw new Error("should have thrown");
    } catch (error) {
      expect(error.code).toBe("IMPOSSIBLE");
    }
  });

  it("3 people with a mutual couple exclusion is impossible", () => {
    const participants = people(3);
    const exclusions = [
      { from: "p0", to: "p1" },
      { from: "p1", to: "p0" },
    ];
    expect(() => generateAssignments(participants, exclusions)).toThrow(AssignmentError);
    expect(checkFeasibility(participants, exclusions).ok).toBe(false);
  });
});

describe("checkFeasibility", () => {
  it("reports ok for a normal group", () => {
    expect(checkFeasibility(people(6), [{ from: "p0", to: "p1" }])).toEqual({ ok: true });
  });

  it("reports too few participants", () => {
    expect(checkFeasibility(people(2))).toMatchObject({ ok: false, code: "TOO_FEW" });
  });
});
