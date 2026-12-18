import clips from '../data/audio.json';
import khmer from '../data/khmer-audio.json';
import khmerWords from '../data/khmer-words-audio.json';

const CLIPS: Record<string, string> = { ...clips, ...khmer, ...khmerWords };
const player = typeof Audio === 'undefined' ? undefined : new Audio();
let ctx: AudioContext | undefined;

let queue: string[] = [];
let busy = false;
/** Bumped by every new sound, so that the end of an interrupted one is ignored. */
let turn = 0;

function play(text: string) {
  const mine = ++turn;
  busy = true;
  // a voice that never reports its end must not hold up what waits behind it
  const guard = setTimeout(() => next(), 6000);
  function next() {
    if (mine !== turn) return;
    clearTimeout(guard);
    busy = false;
    const waiting = queue.shift();
    if (waiting) play(waiting);
  }
  const speech = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  if (speech) speechSynthesis.cancel();
  const file = CLIPS[text];
  if (player && file) {
    player.onended = next;
    player.onerror = next;
    player.src = `./audio/${file}`;
    player.play().catch(next);
    return;
  }
  // Keep every lesson speakable even when a recorded clip has not been added yet.
  // The browser voice is deliberately a fallback: recorded lessons still take priority.
  if (speech) {
    player?.pause();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = /[\u1780-\u17ff]/.test(text) ? 'km-KH' : 'en-US';
    utterance.rate = 0.82;
    utterance.pitch = 1.08;
    utterance.onend = next;
    utterance.onerror = next;
    speechSynthesis.speak(utterance);
    return;
  }
  next();
}

/** Plays the recording of a word or sentence, cutting off whatever is playing. */
export function say(text: string) {
  queue = [];
  play(text);
}

/** Plays it once the sound now playing has finished, e.g. a word after the step's instruction. */
export function sayAfter(text: string) {
  if (busy) queue.push(text);
  else play(text);
}

let lastTitle = '';
let lastTitleAt = 0;
/** Reads a step's instruction, but not again when the steps before asked the same within the last two minutes. */
export function sayTitle(text: string) {
  const now = Date.now();
  const repeat = text === lastTitle && now - lastTitleAt < 120_000;
  lastTitle = text;
  lastTitleAt = now;
  if (!repeat) say(text);
}

type Note = { f: number; at: number; len: number; type?: OscillatorType; vol?: number; to?: number; noise?: boolean };
const n = (f: number, at: number, len: number, extra: Partial<Note> = {}): Note => ({ f, at, len, ...extra });

const EFFECTS = {
  tap: [n(520, 0, 0.06, { vol: 0.06 })],
  right: [n(660, 0, 0.1), n(880, 0.09, 0.1), n(1320, 0.18, 0.22), n(1760, 0.18, 0.3, { type: 'sine', vol: 0.06 })],
  wrong: [n(220, 0, 0.14, { type: 'sawtooth', vol: 0.09, to: 170 }), n(165, 0.13, 0.24, { type: 'sawtooth', vol: 0.09, to: 120 })],
  win: [n(523, 0, 0.14), n(659, 0.12, 0.14), n(784, 0.24, 0.14), n(1047, 0.36, 0.5), n(1319, 0.36, 0.5, { type: 'sine', vol: 0.08 })],
  /** a balloon bursting */
  pop: [n(0, 0, 0.09, { noise: true, vol: 0.22 }), n(900, 0, 0.12, { type: 'sine', to: 200, vol: 0.2 })],
  /** a coin landing */
  coin: [n(988, 0, 0.08, { type: 'square', vol: 0.07 }), n(1319, 0.07, 0.3, { type: 'square', vol: 0.07 })],
  /** a quick rising sweep, for opening a lesson */
  whoosh: [n(0, 0, 0.22, { noise: true, vol: 0.07 }), n(300, 0, 0.22, { type: 'sine', to: 900, vol: 0.08 })],
  /** a spring, for stroking the pet */
  boing: [n(300, 0, 0.3, { type: 'sine', to: 700, vol: 0.2 }), n(700, 0.3, 0.2, { type: 'sine', to: 420, vol: 0.14 })],
  /** crunching */
  munch: [n(0, 0, 0.06, { noise: true, vol: 0.2 }), n(0, 0.14, 0.06, { noise: true, vol: 0.2 }), n(0, 0.28, 0.06, { noise: true, vol: 0.2 }), n(520, 0.36, 0.12, { type: 'sine', vol: 0.1 })],
  /** a play-time jingle */
  play: [n(587, 0, 0.1), n(740, 0.1, 0.1), n(587, 0.2, 0.1), n(880, 0.3, 0.2)],
  purr: [n(110, 0, 0.35, { type: 'sine', vol: 0.12 }), n(165, 0.08, 0.3, { type: 'sine', vol: 0.08 })],
  chirp: [n(1200, 0, 0.08, { type: 'sine', to: 1800 }), n(1600, 0.12, 0.12, { type: 'sine', to: 2200 })],
  bark: [n(180, 0, 0.12, { type: 'square', vol: 0.12, to: 110 }), n(120, 0.14, 0.1, { type: 'square', vol: 0.1, to: 80 })],
  sparkle: [n(1568, 0, 0.1, { type: 'sine', vol: 0.1 }), n(2093, 0.07, 0.12, { type: 'sine', vol: 0.1 }), n(2637, 0.14, 0.25, { type: 'sine', vol: 0.1 })],
} satisfies Record<string, Note[]>;

const MUTE_KEY = 'english4kids_quiet';
let quiet = false;
try { quiet = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage blocked */ }

export const isQuiet = () => quiet;
/** Turns the effects off or on. Spoken words always play: the lessons need them. */
export function setQuiet(next: boolean) {
  quiet = next;
  try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* storage blocked */ }
}

let hiss: AudioBuffer | undefined;

/** Short synthesised effects. `step` lifts the pitch, so that a run of right answers climbs. */
export function chime(name: keyof typeof EFFECTS, step = 0) {
  if (quiet || typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  const lift = 2 ** (Math.min(step, 7) / 12 * 2);
  for (const note of EFFECTS[name]) {
    const start = ctx.currentTime + note.at;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(note.vol ?? 0.18, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + note.len);
    let source: AudioScheduledSourceNode;
    if (note.noise) {
      hiss ??= (() => {
        const buffer = ctx!.createBuffer(1, ctx!.sampleRate / 2, ctx!.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
      })();
      const noise = ctx.createBufferSource();
      noise.buffer = hiss;
      source = noise;
    } else {
      const osc = ctx.createOscillator();
      osc.type = note.type ?? 'triangle';
      osc.frequency.setValueAtTime(note.f * lift, start);
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to * lift, start + note.len);
      source = osc;
    }
    source.connect(gain).connect(ctx.destination);
    source.start(start);
    source.stop(start + note.len);
  }
}
