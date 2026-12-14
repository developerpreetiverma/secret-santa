import { createContext, useCallback, useContext, useMemo } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { KEYS } from "../utils/localStorage";

const EventContext = createContext(null);

export function newId() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEvent() {
  const now = new Date().toISOString();
  return {
    id: newId(),
    name: "",
    participants: [],
    drawMode: "box",
    assignments: null,
    matchKey: null,
    drawn: {},
    links: {},
    linkKey: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Changes to who is in the draw invalidate the draw itself. */
export function matchKeyOf(event) {
  return JSON.stringify(event.participants.map((p) => p.id).sort());
}

/** Changes to anything inside a reveal link invalidate the generated links. */
export function linkKeyOf(event) {
  return JSON.stringify([
    event.name,
    event.participants.map((p) => [p.id, p.name]),
    event.assignments,
  ]);
}

function reconcile(event) {
  if (!event) return event;
  let next = event;
  if (next.assignments && next.matchKey !== matchKeyOf(next)) {
    next = { ...next, assignments: null, matchKey: null, drawn: {}, links: {}, linkKey: null };
  }
  if (next.linkKey && next.linkKey !== linkKeyOf(next)) {
    next = { ...next, links: {}, linkKey: null };
  }
  return next;
}

export function EventProvider({ children }) {
  const [event, setEvent] = useLocalStorage(KEYS.event, null);

  const updateEvent = useCallback(
    (patch) =>
      setEvent((current) => {
        const base = current ?? createEvent();
        const changes = typeof patch === "function" ? patch(base) : patch;
        return reconcile({ ...base, ...changes, updatedAt: new Date().toISOString() });
      }),
    [setEvent]
  );

  const startNewEvent = useCallback(() => {
    const fresh = createEvent();
    setEvent(fresh);
    return fresh;
  }, [setEvent]);

  const deleteEvent = useCallback(() => setEvent(null), [setEvent]);

  const value = useMemo(() => ({ event, updateEvent, startNewEvent, deleteEvent }), [event, updateEvent, startNewEvent, deleteEvent]);
  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEvent() {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error("useEvent must be used inside EventProvider");
  return ctx;
}

export const MIN_PEOPLE = 3;

export function teamName(event) {
  return event?.name?.trim() || "Our Secret Santa";
}

/** Where the event is in the flow, for resume banners and nav. */
export function eventProgress(event) {
  if (!event) return { step: "none", label: "No event yet" };
  const total = event.participants.length;
  if (total < MIN_PEOPLE) return { step: "setup", label: "Still adding names" };
  if (!event.assignments) return { step: "ready", label: "Ready to draw names" };
  const drawn = Object.keys(event.drawn ?? {}).length;
  if (drawn >= total) return { step: "done", label: "Everyone has their giftee" };
  return { step: "drawing", label: drawn ? `${drawn} of ${total} have picked` : "Names are in the hat" };
}
