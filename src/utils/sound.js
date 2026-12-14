// All sounds are synthesized with the Web Audio API, so there are no audio
// files to download or license. The context is created lazily on the first
// user gesture, as browsers require.

let ctx = null;
let master = null;
let effectsOn = true;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function setEffectsEnabled(on) {
  effectsOn = on;
}

/** A single enveloped note. */
function note(freq, { start = 0, duration = 0.3, type = "sine", gain = 0.2, attack = 0.005, out } = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(env).connect(out ?? master);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/** Bell = fundamental + slightly inharmonic overtones. */
function bell(freq, start = 0, gain = 0.12, duration = 1.2, out) {
  note(freq, { start, duration, gain, out });
  note(freq * 2.01, { start, duration: duration * 0.6, gain: gain * 0.4, out });
  note(freq * 3.02, { start, duration: duration * 0.3, gain: gain * 0.18, out });
}

function noise({ start = 0, duration = 0.2, gain = 0.15, filter = 1200, sweepTo } = {}) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(filter, t);
  if (sweepTo) bp.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
  const env = ac.createGain();
  env.gain.setValueAtTime(gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(bp).connect(env).connect(master);
  src.start(t);
}

const play = (fn) => (...args) => {
  if (effectsOn) fn(...args);
};

export const sfx = {
  /** Wheel peg tick. */
  tick: play(() => note(1800 + Math.random() * 300, { duration: 0.04, type: "square", gain: 0.03 })),
  /** Box rattle. */
  rattle: play(() => noise({ duration: 0.12, gain: 0.12, filter: 900 + Math.random() * 600 })),
  /** Countdown beep; `final` is the higher "go" beep. */
  beep: play((final = false) => note(final ? 988 : 659, { duration: 0.18, type: "triangle", gain: 0.14 })),
  /** Paper/lid whoosh. */
  whoosh: play(() => noise({ duration: 0.45, gain: 0.18, filter: 400, sweepTo: 3000 })),
  /** Lid pop. */
  pop: play(() => {
    note(220, { duration: 0.12, type: "sine", gain: 0.3 });
    note(440, { duration: 0.08, type: "triangle", gain: 0.12, start: 0.01 });
  }),
  /** Magical reveal: a rising sleigh-bell arpeggio. */
  reveal: play(() => {
    [784, 988, 1175, 1568, 1976].forEach((f, i) => bell(f, i * 0.09, 0.1, 1.4));
    for (let i = 0; i < 8; i++) noise({ start: 0.45 + i * 0.05, duration: 0.08, gain: 0.05, filter: 7000 });
  }),
  /** Small UI chime. */
  chime: play(() => {
    bell(1319, 0, 0.07, 0.6);
    bell(1760, 0.07, 0.06, 0.7);
  }),
};

// ---- Background music: "Jingle Bells" chorus (public domain, 1857) ----------

const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25, G3: 196, C3: 130.81, F3: 174.61 };
// [note, beats]
const MELODY = [
  ["E4", 1], ["E4", 1], ["E4", 2], ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["G4", 1], ["C4", 1.5], ["D4", 0.5], ["E4", 4],
  ["F4", 1], ["F4", 1], ["F4", 1.5], ["F4", 0.5], ["F4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["E4", 0.5],
  ["E4", 1], ["D4", 1], ["D4", 1], ["E4", 1], ["D4", 2], ["G4", 2],
  ["E4", 1], ["E4", 1], ["E4", 2], ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["G4", 1], ["C4", 1.5], ["D4", 0.5], ["E4", 4],
  ["F4", 1], ["F4", 1], ["F4", 1.5], ["F4", 0.5], ["F4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["E4", 0.5],
  ["G4", 1], ["G4", 1], ["F4", 1], ["D4", 1], ["C4", 4],
];
const BASS = ["C3", "C3", "C3", "C3", "F3", "C3", "G3", "G3", "C3", "C3", "C3", "C3", "F3", "C3", "G3", "C3"];
const BEAT = 0.32;

let musicTimer = null;
let musicGain = null;

export function startMusic() {
  const ac = audio();
  if (!ac || musicTimer) return;
  musicGain = ac.createGain();
  musicGain.gain.value = 0.35;
  musicGain.connect(master);

  const total = MELODY.reduce((sum, [, beats]) => sum + beats, 0);
  const loop = () => {
    let t = 0.05;
    for (const [name, beats] of MELODY) {
      bell(N[name] * 2, t, 0.06, Math.min(1.2, beats * BEAT * 2.5), musicGain);
      t += beats * BEAT;
    }
    BASS.forEach((name, bar) => note(N[name], { start: 0.05 + bar * 4 * BEAT, duration: 4 * BEAT, type: "triangle", gain: 0.05, attack: 0.05, out: musicGain }));
  };
  loop();
  // Leave a short breath between repeats.
  musicTimer = setInterval(loop, (total * BEAT + 1.2) * 1000);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  if (musicGain && ctx) {
    const g = musicGain;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    setTimeout(() => g.disconnect(), 600);
  }
  musicGain = null;
}
