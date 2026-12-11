import { useEffect, useRef } from "react";

const FFT_SIZE = 2048;
const INTERVAL_MS = 50;
const MIN_HZ = 100;
// Blowing on a microphone is strongest below about 1.5 kHz.
const MAX_HZ = 1500;
// Each bin is compared with the mean of this many neighbours on each side, so
// the overall tilt of the spectrum (wind is bass-heavy) does not matter.
const NEIGHBOURS = 8;
// A bin is a "gap" when it is below this fraction of its neighbourhood mean.
const GAP_RATIO = 0.25;
// Share of non-gap bins needed: 0.6 to 0.8 for blowing, 0.1 to 0.35 for music
// and speech, and 0.25 to 0.7 for blowing over music or speech.
const MIN_NOISINESS = 0.42;
// How far above the room's background level a blow must be.
const MIN_RISE_DB = 12;
const MIN_LEVEL_DB = -65;
// About 200 ms of blowing, which rejects claps and knocks.
const MIN_FRAMES = 4;

/**
 * Returns a function that takes one analyser frame (dB per bin) and reports
 * whether someone has been blowing into the microphone.
 */
export function createBlowDetector(sampleRate: number, binCount: number) {
  const binHz = sampleRate / (binCount * 2);
  const lo = Math.max(1, Math.round(MIN_HZ / binHz));
  const hi = Math.min(binCount - NEIGHBOURS - 1, Math.round(MAX_HZ / binHz));
  const power = new Float64Array(binCount);
  let floor = Number.NaN;
  let frames = 0;

  return (db: Float32Array): boolean => {
    let bandPower = 0;
    for (let k = lo - NEIGHBOURS; k <= hi + NEIGHBOURS; k++) {
      power[k] = 10 ** (db[k] / 10);
      if (k >= lo && k < hi) bandPower += power[k];
    }
    const level = 10 * Math.log10(bandPower / (hi - lo) + 1e-20);
    if (Number.isNaN(floor)) floor = level;

    // Noise fills every bin, so few bins fall far below their neighbours.
    // A tone or voice leaves deep gaps between its harmonics.
    let filled = 0;
    for (let k = lo; k < hi; k++) {
      let mean = 0;
      for (let j = k - NEIGHBOURS; j <= k + NEIGHBOURS; j++) mean += power[j];
      mean /= 2 * NEIGHBOURS + 1;
      if (power[k] > mean * GAP_RATIO) filled++;
    }
    const noisiness = filled / (hi - lo);

    const loud = level >= MIN_LEVEL_DB && level - floor >= MIN_RISE_DB;
    // Count up on blowing frames and down otherwise, so one odd frame in the
    // middle of a blow does not restart the count.
    frames = loud && noisiness >= MIN_NOISINESS ? frames + 1 : Math.max(0, frames - 1);
    // Track the background level: drop quickly, rise slowly, freeze while loud.
    if (!loud) floor += (level - floor) * (level < floor ? 0.3 : 0.02);

    if (frames < MIN_FRAMES) return false;
    frames = 0;
    return true;
  };
}

/** Calls `onBlow` when someone blows into the microphone while `enabled`. */
export function useBlowDetection(enabled: boolean, onBlow: () => void) {
  const enabledRef = useRef(enabled);
  const onBlowRef = useRef(onBlow);
  const contextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    enabledRef.current = enabled;
    onBlowRef.current = onBlow;
    // Stop audio processing entirely while there is no flame to blow out.
    const context = contextRef.current;
    if (context) void (enabled ? context.resume() : context.suspend());
  }, [enabled, onBlow]);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    let intervalId: ReturnType<typeof setInterval> | undefined;

    navigator.mediaDevices
      ?.getUserMedia({
        // Echo cancellation removes our own song; noise suppression and
        // automatic gain would remove or flatten the blow we listen for.
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
      })
      .then((mediaStream) => {
        stream = mediaStream;
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const context = new AudioContext();
        contextRef.current = context;
        if (!enabledRef.current) void context.suspend();

        const analyser = context.createAnalyser();
        analyser.fftSize = FFT_SIZE;
        // No smoothing: it would stretch a clap into something that looks sustained.
        analyser.smoothingTimeConstant = 0;
        context.createMediaStreamSource(stream).connect(analyser);

        const frame = new Float32Array(analyser.frequencyBinCount);
        const detect = createBlowDetector(context.sampleRate, frame.length);

        intervalId = setInterval(() => {
          if (!enabledRef.current) return;
          // Browsers start audio suspended until the user interacts with the page.
          if (context.state === "suspended") {
            void context.resume();
            return;
          }
          analyser.getFloatFrequencyData(frame);
          if (detect(frame)) onBlowRef.current();
        }, INTERVAL_MS);
      })
      .catch((error) => console.error("Error accessing microphone:", error));

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      void contextRef.current?.close();
      contextRef.current = null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
}
