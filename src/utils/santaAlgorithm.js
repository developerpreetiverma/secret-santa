/**
 * Secret Santa assignment.
 *
 * An assignment is a permutation of the participants with constraints:
 *   - nobody gives to themselves (a derangement),
 *   - nobody gives to someone an exclusion rule forbids.
 * That is exactly a perfect matching in the bipartite graph
 * "giver -> allowed receiver", so we solve it as one:
 *
 *   1. Rejection sampling with a hard cap. A uniformly random permutation is a
 *      derangement with probability ~1/e, so with mild exclusions this almost
 *      always succeeds within a few tries and gives a uniform draw over all
 *      valid assignments.
 *   2. If sampling runs out (heavy exclusions), fall back to a randomized
 *      augmenting-path matching (Kuhn's algorithm with shuffled orders). It is
 *      exact: it finds a valid assignment whenever one exists, and proves
 *      impossibility otherwise. No unbounded loops anywhere.
 */

export class AssignmentError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = "AssignmentError";
    this.code = code;
    this.details = details;
  }
}

export const MIN_PARTICIPANTS = 3;
const SAMPLE_ATTEMPTS = 200;

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle(items, random = Math.random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Builds giver -> Set(allowed receivers).
 * Exclusions are directional `{ from, to }` pairs: `from` must not draw `to`.
 */
export function buildAllowedMap(ids, exclusions = []) {
  const blocked = new Set(exclusions.map((e) => `${e.from}\u0000${e.to}`));
  const allowed = new Map();
  for (const giver of ids) {
    const set = new Set();
    for (const receiver of ids) {
      if (receiver !== giver && !blocked.has(`${giver}\u0000${receiver}`)) set.add(receiver);
    }
    allowed.set(giver, set);
  }
  return allowed;
}

function validateInput(ids) {
  if (ids.length < MIN_PARTICIPANTS) {
    throw new AssignmentError(
      `Secret Santa needs at least ${MIN_PARTICIPANTS} participants.`,
      "TOO_FEW",
      { count: ids.length }
    );
  }
  if (new Set(ids).size !== ids.length) {
    throw new AssignmentError("Every participant needs a unique id.", "DUPLICATE_IDS");
  }
}

/** Randomized Kuhn matching. Returns Map(giver -> receiver) or null. */
function randomizedMatching(ids, allowed, random) {
  const receiverOwner = new Map(); // receiver -> giver
  const adjacency = new Map(ids.map((id) => [id, shuffle([...allowed.get(id)], random)]));

  const tryAssign = (giver, seen) => {
    for (const receiver of adjacency.get(giver)) {
      if (seen.has(receiver)) continue;
      seen.add(receiver);
      const owner = receiverOwner.get(receiver);
      if (owner === undefined || tryAssign(owner, seen)) {
        receiverOwner.set(receiver, giver);
        return true;
      }
    }
    return false;
  };

  for (const giver of shuffle(ids, random)) {
    if (!tryAssign(giver, new Set())) return null;
  }
  const result = new Map();
  for (const [receiver, giver] of receiverOwner) result.set(giver, receiver);
  return result;
}

/**
 * Explains why exclusions make a draw impossible (best effort, for the UI).
 * `nameOf` maps an id to a display name.
 */
function explainImpossible(ids, allowed, nameOf) {
  for (const id of ids) {
    if (allowed.get(id).size === 0) {
      return new AssignmentError(
        `${nameOf(id)} isn't allowed to draw anyone. Remove one of their exclusion rules.`,
        "NO_RECEIVER",
        { participantId: id }
      );
    }
  }
  for (const id of ids) {
    const canBeDrawn = ids.some((g) => allowed.get(g).has(id));
    if (!canBeDrawn) {
      return new AssignmentError(
        `Nobody is allowed to draw ${nameOf(id)}. Remove an exclusion rule that blocks them.`,
        "NO_GIVER",
        { participantId: id }
      );
    }
  }
  return new AssignmentError(
    "These exclusion rules make a fair draw impossible. Try removing one or two rules.",
    "IMPOSSIBLE"
  );
}

/**
 * Generates a Secret Santa assignment.
 *
 * @param {Array<{id: string, name?: string}>} participants
 * @param {Array<{from: string, to: string}>} exclusions
 * @param {{ random?: () => number }} options  inject a seeded RNG in tests
 * @returns {Record<string, string>} giverId -> receiverId
 * @throws {AssignmentError}
 */
export function generateAssignments(participants, exclusions = [], options = {}) {
  const random = options.random ?? Math.random;
  const ids = participants.map((p) => p.id);
  validateInput(ids);
  const nameOf = (id) => participants.find((p) => p.id === id)?.name ?? id;
  const allowed = buildAllowedMap(ids, exclusions);

  for (let attempt = 0; attempt < SAMPLE_ATTEMPTS; attempt++) {
    const receivers = shuffle(ids, random);
    if (ids.every((giver, i) => allowed.get(giver).has(receivers[i]))) {
      return Object.fromEntries(ids.map((giver, i) => [giver, receivers[i]]));
    }
  }

  const matching = randomizedMatching(ids, allowed, random);
  if (!matching) throw explainImpossible(ids, allowed, nameOf);
  return Object.fromEntries(matching);
}

/** Cheap feasibility check for live form feedback. */
export function checkFeasibility(participants, exclusions = []) {
  try {
    const ids = participants.map((p) => p.id);
    validateInput(ids);
    const allowed = buildAllowedMap(ids, exclusions);
    if (randomizedMatching(ids, allowed, Math.random)) return { ok: true };
    const nameOf = (id) => participants.find((p) => p.id === id)?.name ?? id;
    const error = explainImpossible(ids, allowed, nameOf);
    return { ok: false, code: error.code, message: error.message };
  } catch (error) {
    return { ok: false, code: error.code, message: error.message };
  }
}

/** Verifies an assignment against all the rules. Returns a list of problems. */
export function validateAssignments(assignments, participants, exclusions = []) {
  const problems = [];
  const ids = participants.map((p) => p.id);
  const allowed = buildAllowedMap(ids, exclusions);
  const receivers = new Set();
  for (const giver of ids) {
    const receiver = assignments?.[giver];
    if (!receiver) problems.push(`${giver} has no recipient`);
    else if (receiver === giver) problems.push(`${giver} drew themselves`);
    else if (!allowed.get(giver).has(receiver)) problems.push(`${giver} -> ${receiver} breaks an exclusion`);
    if (receivers.has(receiver)) problems.push(`${receiver} is drawn twice`);
    receivers.add(receiver);
  }
  if (assignments && Object.keys(assignments).length !== ids.length) {
    problems.push("assignment size does not match participants");
  }
  return problems;
}
