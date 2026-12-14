// Small, defensive wrappers: storage can be unavailable (private mode, blocked
// cookies) or hold stale/corrupt data, and the app must keep working anyway.

const PREFIX = "secret-santa:";

export const KEYS = {
  event: "event",
  favorites: "favorites",
  settings: "settings",
};

export function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    if (value === undefined || value === null) window.localStorage.removeItem(PREFIX + key);
    else window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
