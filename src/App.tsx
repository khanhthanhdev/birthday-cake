import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ACTIONS, EVENTS, Joyride } from "react-joyride";
import type { EventData, Step } from "react-joyride";
import { toast } from "react-toastify";
import { decodeCake, DEFAULT_CONFIG, encodeCake, readConfig, SONGS } from "./cake";
import type { CakeConfig } from "./cake";
import { Cake } from "./components/Cake";
import { CakeActions } from "./components/CakeActions";
import { CustomizePanel } from "./components/CustomizePanel";
import { Name } from "./components/Name";
import { useBlowDetection } from "./hooks/useBlowDetection";
import { mediaUrl } from "./media";

// The Lottie runtime is large, so it loads in its own chunk after first paint.
const loadCelebration = () => import("./components/Celebration");
const Celebration = lazy(loadCelebration);

const steps: Step[] = [
  {
    target: "#name",
    content: "This is the input to enter the name.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: "#candle",
    content: "Blow on the Lightning port to extinguish the candle.",
    placement: "bottom",
  },
  {
    target: "#start",
    content: "Press start to play music and light the candle.",
    placement: "top",
  },
  {
    target: "#pause",
    content: "Press pause if you want the music to pause temporarily.",
    placement: "top",
  },
  {
    target: "#stop",
    content: "Press stop if you want to cancel temporarily.",
    placement: "top",
  },
  {
    target: "#toggle-candle",
    content: "Press button if you want to light or blow out the candle.",
    placement: "top",
  },
  {
    target: "#customize",
    content:
      "Press customize to choose the flavor, candles, layers, topping and message, or add a photo, your own song or a voice message.",
    placement: "top",
  },
  {
    target: "#share",
    content: "Change the name and click 'Share' to send the gift to anyone.",
    placement: "top",
  },
];

const sharedSteps: Step[] = [
  {
    target: "#start",
    content: "Click here",
    placement: "top",
    skipBeacon: true,
  },
];

const joyrideStyles = {
  buttonSkip: { outline: 0 },
  buttonPrimary: { outline: 0 },
};

// Short links keep everything in `c`; long-form links from before still work.
const params = new URLSearchParams(window.location.search);
const initial = decodeCake(params.get("c")) ?? {
  shared: params.has("shared"),
  name: params.get("name") ?? "",
  config: readConfig(params),
};
const initialShareMode = initial.shared;

const focusName = (input: HTMLInputElement | null) =>
  setTimeout(() => input?.focus(), 0);

function App() {
  const [candleVisible, setCandleVisible] = useState(initialShareMode);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(true);
  const [name, setName] = useState(initial.name);
  const [config, setConfig] = useState(initial.config);
  const [customizing, setCustomizing] = useState(false);
  // An uploaded song that failed to load, usually because it expired.
  const [brokenAudio, setBrokenAudio] = useState("");
  const shareMode = initialShareMode;

  const audioRef = useRef<HTMLAudioElement>(null);
  const voiceRef = useRef<HTMLAudioElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const showAnimations = shareMode || playing;
  const songSrc =
    config.audio && config.audio !== brokenAudio
      ? mediaUrl(config.audio)
      : SONGS.find((song) => song.id === config.song)?.src;

  // Blowing out the candles pauses the song and plays the voice message.
  const candlesOut = useCallback(() => {
    setCandleVisible(false);
    const voice = voiceRef.current;
    if (!voice) return;
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
      setPaused(true);
    }
    voice.currentTime = 0;
    void voice.play().catch(() => {});
  }, []);

  const toggleLightCandle = useCallback(
    () => (candleVisible ? candlesOut() : setCandleVisible(true)),
    [candleVisible, candlesOut]
  );

  const start = useCallback(() => {
    audioRef.current?.play();
    // Phones only let audio play without a tap once it has played from a tap,
    // so unlock the voice message now, silently.
    const voice = voiceRef.current;
    if (voice?.paused) {
      voice.muted = true;
      void voice
        .play()
        .then(() => {
          voice.pause();
          voice.currentTime = 0;
        })
        .catch(() => {})
        .finally(() => (voice.muted = false));
    }
    setPlaying(true);
    setPaused(false);
    setCandleVisible(true);
    setCustomizing(false);
  }, []);

  const updateConfig = useCallback(
    (changes: Partial<CakeConfig>) => setConfig((current) => ({ ...current, ...changes })),
    []
  );

  // The address bar keeps the sender's short link up to date, so reloading keeps the cake.
  useEffect(() => {
    if (shareMode) return;
    const url = new URL(window.location.href);
    const empty = !name && JSON.stringify(config) === JSON.stringify(DEFAULT_CONFIG);
    url.search = empty ? "" : `?c=${encodeCake({ shared: false, name, config })}`;
    window.history.replaceState(null, "", url);
  }, [shareMode, name, config]);

  const share = useCallback(async () => {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("c", encodeCake({ shared: true, name, config }));
    try {
      await navigator.clipboard.writeText(url.href);
      toast("Copied to clipboard!");
    } catch {
      toast.error("Could not copy the link.");
    }
  }, [name, config]);

  const toggleCustomize = useCallback(() => setCustomizing((open) => !open), []);
  const closeCustomize = useCallback(() => setCustomizing(false), []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setPaused(true);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    voiceRef.current?.pause();
    setPlaying(false);
    setPaused(false);
    setCandleVisible(false);
    focusName(nameRef.current);
  }, []);

  const handleJoyrideEvent = useCallback((data: EventData) => {
    if (data.type === EVENTS.TOUR_END || data.action === ACTIONS.CLOSE) {
      setRun(false);
      focusName(nameRef.current);
    }
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
  };

  // Prefetch the animations so they are ready by the time the music starts.
  useEffect(() => {
    loadCelebration();
  }, []);

  useBlowDetection(candleVisible, candlesOut);

  return (
    <div
      className={customizing ? "customizing" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        justifyContent: "space-between",
      }}
    >
      <Joyride
        steps={shareMode ? sharedSteps : steps}
        run={run}
        continuous
        onEvent={handleJoyrideEvent}
        options={{ buttons: ["skip", "primary"], showProgress: true, zIndex: 10000 }}
        styles={joyrideStyles}
      />

      <audio
        src={songSrc}
        ref={audioRef}
        preload="auto"
        onError={() => setBrokenAudio(config.audio)}
      />
      {config.voice && <audio src={mediaUrl(config.voice)} ref={voiceRef} preload="auto" />}

      <div>
        <Name
          ref={nameRef}
          name={name}
          setName={setName}
          shareMode={shareMode}
          playing={playing}
          run={run}
          onKeyDown={onKeyDown}
        />
        <Cake config={config} candleVisible={candleVisible} />
      </div>

      {customizing && (
        <CustomizePanel config={config} onChange={updateConfig} onClose={closeCustomize} />
      )}

      {showAnimations && (
        <Suspense>
          <Celebration />
        </Suspense>
      )}

      <div
        style={{
          position: "absolute",
          bottom: "1.25%",
          left: "50%",
          transform: "translateX(-50%)",
        }}
      >
        <CakeActions
          run={run}
          start={start}
          pause={pause}
          stop={stop}
          toggleLightCandle={toggleLightCandle}
          toggleCustomize={shareMode ? undefined : toggleCustomize}
          share={share}
          customizing={customizing}
          setRun={setRun}
          playing={playing}
          paused={paused}
          candleVisible={candleVisible}
        />
      </div>
    </div>
  );
}

export default App;
