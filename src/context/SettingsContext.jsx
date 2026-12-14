import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { KEYS } from "../utils/localStorage";
import { setEffectsEnabled, startMusic, stopMusic } from "../utils/sound";

const SettingsContext = createContext(null);

const DEFAULTS = { sound: true, music: false, reducedMotion: null };

function useSystemReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    const onChange = (e) => setReduced(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function SettingsProvider({ children }) {
  const [stored, setStored] = useLocalStorage(KEYS.settings, DEFAULTS);
  const settings = { ...DEFAULTS, ...stored };
  const systemReduced = useSystemReducedMotion();
  // null = follow the OS; true/false = the user's explicit choice in the app.
  const reducedMotion = settings.reducedMotion ?? systemReduced;
  // Music needs a user gesture to start; it is never on by default.
  const [musicPlaying, setMusicPlaying] = useState(false);

  useEffect(() => {
    setEffectsEnabled(settings.sound);
  }, [settings.sound]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("reduce-motion", reducedMotion);
    root.classList.toggle("motion-ok", !reducedMotion);
  }, [reducedMotion]);

  useEffect(() => () => stopMusic(), []);

  const value = useMemo(
    () => ({
      sound: settings.sound,
      music: musicPlaying,
      reducedMotion,
      toggleSound: () => setStored((s) => ({ ...DEFAULTS, ...s, sound: !settings.sound })),
      toggleMusic: () => {
        if (musicPlaying) stopMusic();
        else startMusic();
        setMusicPlaying(!musicPlaying);
      },
      toggleReducedMotion: () => setStored((s) => ({ ...DEFAULTS, ...s, reducedMotion: !reducedMotion })),
    }),
    [settings.sound, musicPlaying, reducedMotion, setStored]
  );

  return (
    <SettingsContext.Provider value={value}>
      <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>{children}</MotionConfig>
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
