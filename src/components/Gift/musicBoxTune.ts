// The music box's own tune: Happy Birthday plucked on a steel comb,
// synthesised with Web Audio, so it needs no sound file. It runs down at the
// end like a box whose spring is spent.

// The melody, as MIDI note and length in beats, from a pickup at beat 0.
const MELODY: [number, number][] = [
  [79, 0.75], [79, 0.25], [81, 1], [79, 1], [84, 1], [83, 2],
  [79, 0.75], [79, 0.25], [81, 1], [79, 1], [86, 1], [84, 2],
  [79, 0.75], [79, 0.25], [91, 1], [88, 1], [84, 1], [83, 1], [81, 2],
  [89, 0.75], [89, 0.25], [88, 1], [84, 1], [86, 1], [84, 3],
];
// Under it, a chord broken across each bar of three beats: the root on the
// first beat, the other two notes after it.
const C = [72, 76, 79];
const G = [67, 71, 74];
const F = [65, 69, 72];
const BARS: [number, number[]][] = [
  [1, C], [4, G], [7, G], [10, C], [13, C], [16, F], [19, C],
];
// The last bar: a single G, then C to end on.
const ENDING: [number, number, number][] = [
  [22, 67, 0.4],
  [23, 72, 0.45],
  [23, 79, 0.3],
];

const BEAT = 0.55;
// Where the tune starts to run down, and how far it slows by its last beat.
const SLOWING = 20;
const LAST_BEAT = 26;

// Seconds from the start to `beat`, with the beats lengthening towards the end.
function timeOf(beat: number) {
  let time = 0;
  const step = 0.05;
  for (let b = 0; b < beat; b += step) {
    const late = Math.max(0, (b - SLOWING) / (LAST_BEAT - SLOWING));
    time += Math.min(step, beat - b) * BEAT * (1 + 0.7 * late * late);
  }
  return time;
}

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export interface Tune {
  /** Fades the tune out and frees the audio. */
  stop(): void;
}

/**
 * Starts the tune `delay` seconds from now. Call it from the tap that opens
 * the box: browsers only let sound start from a tap.
 */
export function playMusicBox(delay: number): Tune | null {
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return null;
  }
  context.resume().catch(() => {});

  const master = context.createGain();
  master.gain.value = 0.2;
  master.connect(context.destination);
  // A short echo, as from a wooden box in a room.
  const echo = context.createDelay();
  echo.delayTime.value = 0.19;
  const feedback = context.createGain();
  feedback.gain.value = 0.3;
  const wet = context.createGain();
  wet.gain.value = 0.25;
  master.connect(echo);
  echo.connect(feedback).connect(echo);
  echo.connect(wet).connect(context.destination);

  const start = context.currentTime + delay;
  // One tooth of the comb: a pure tone that rings and dies away, its second
  // harmonic, and the click of the pin that plucks it.
  const pluck = (midi: number, beat: number, loudness: number) => {
    const at = start + timeOf(beat);
    const pitch = frequency(midi) * 2 ** ((Math.random() - 0.5) / 150);
    const ring = Math.max(0.8, 2.2 - (midi - 60) * 0.04);
    for (const [ratio, level, decay] of [
      [1, 1, ring],
      [2, 0.15, ring * 0.3],
      [6.3, 0.05, 0.05],
    ]) {
      const tone = context.createOscillator();
      tone.frequency.value = pitch * ratio;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(loudness * level, at + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      tone.connect(envelope).connect(master);
      tone.start(at);
      tone.stop(at + decay + 0.05);
    }
  };

  let beat = 0;
  for (const [midi, length] of MELODY) {
    pluck(midi, beat, 0.8);
    beat += length;
  }
  for (const [bar, [root, third, fifth]] of BARS) {
    pluck(root, bar, 0.4);
    pluck(fifth, bar + 1, 0.22);
    pluck(third, bar + 2, 0.22);
  }
  for (const [at, midi, loudness] of ENDING) pluck(midi, at, loudness);

  let stopped = false;
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      for (const gain of [master.gain, wet.gain]) {
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + 0.4);
      }
      setTimeout(() => void context.close(), 500);
    },
  };
}
