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
import { Backdrop } from "./components/Decorations";
import { Gift } from "./components/Gift";
import { Name } from "./components/Name";
import { useBlowDetection } from "./hooks/useBlowDetection";
import { mediaUrl } from "./media";

// The Lottie runtime is large, so it loads in its own chunk after first paint.
const loadCelebration = () => import("./components/Celebration");
const Celebration = lazy(loadCelebration);

const steps: Step[] = [
  {
    target: "#name",
    content: "Enter the name of the person the cake is for.",
    placement: "bottom",
    skipBeacon: true,
  },
  {
    target: "#candle",
    content: "Blow into the microphone to put the candles out.",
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
      "Press customize to design the cake, wrap it as a gift with a note inside, decorate the room, or add a photo, your own song or a voice message.",
    placement: "top",
  },
  {
    target: "#gift",
    content: "Press the gift to see how they will unwrap it.",
    placement: "top",
  },
  {
    target: "#share",
    content: "Change the name and click 'Share' to send the gift to anyone.",
    placement: "top",
  },
];

// A cake without a gift has no gift button to point at.
const stepsWithoutGift = steps.filter((step) => step.target !== "#gift");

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
// A recipient finds the cake wrapped, unless it came without a gift.
const initialWrapped = initialShareMode && initial.config.gift !== "none";

// The tour starts by itself on a sender's first visit only. Browsers that
// block storage show it every time.
const TOUR_SEEN = "birthday-cake:tour-seen";
const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_SEEN) !== null;
  } catch {
    return false;
  }
};
const markTourSeen = () => {
  try {
    localStorage.setItem(TOUR_SEEN, "1");
  } catch {
    // Nothing to do: the tour starts again next time.
  }
};

const focusName = (input: HTMLInputElement | null) =>
  setTimeout(() => input?.focus(), 0);

// Phones only let audio play without a tap once it has played from a tap, so
// this plays `media` silently for a moment, from the tap, to allow it later.
const unlock = (media: HTMLAudioElement | null) => {
  if (!media?.paused) return;
  media.muted = true;
  void media
    .play()
    .then(() => {
      media.pause();
      media.currentTime = 0;
    })
    .catch(() => {})
    .finally(() => (media.muted = false));
};

function App() {
  const [candleVisible, setCandleVisible] = useState(initialShareMode && !initialWrapped);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  // A wrapped gift says "tap to open" itself, so it needs no tour.
  const [run, setRun] = useState(initialShareMode ? !initialWrapped : !tourSeen());
  const [name, setName] = useState(initial.name);
  const [config, setConfig] = useState(initial.config);
  const [customizing, setCustomizing] = useState(false);
  const [wrapped, setWrapped] = useState(initialWrapped);
  // The candles were blown out, not just never lit.
  const [wished, setWished] = useState(false);
  // An uploaded song that failed to load, usually because it expired.
  const [brokenAudio, setBrokenAudio] = useState("");
  const shareMode = initialShareMode;

  const audioRef = useRef<HTMLAudioElement>(null);
  const voiceRef = useRef<HTMLAudioElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // The song is held back until the gift is gone.
  const songWaiting = useRef(false);

  const showAnimations = playing || (shareMode && !wrapped);
  const celebrating = shareMode || playing;
  const hint = !celebrating
    ? ""
    : candleVisible
      ? "Make a wish, then blow into the microphone"
      : wished
        ? `Wish made! Happy birthday${name ? `, ${name}` : ""}!`
        : "";
  const songSrc =
    config.audio && config.audio !== brokenAudio
      ? mediaUrl(config.audio)
      : SONGS.find((song) => song.id === config.song)?.src;

  // Blowing out the candles pauses the song and plays the voice message.
  const candlesOut = useCallback(() => {
    setCandleVisible(false);
    setWished(true);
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

  const toggleLightCandle = useCallback(() => {
    if (candleVisible) return candlesOut();
    setCandleVisible(true);
    setWished(false);
  }, [candleVisible, candlesOut]);

  // Starts the party. With `songWaits` the song holds off until the gift is
  // gone, as a music box plays its own tune first.
  const begin = useCallback((songWaits: boolean) => {
    songWaiting.current = songWaits;
    if (songWaits) unlock(audioRef.current);
    else audioRef.current?.play();
    unlock(voiceRef.current);
    setPlaying(true);
    setPaused(false);
    setCandleVisible(true);
    setWished(false);
    setCustomizing(false);
  }, []);
  const start = useCallback(() => begin(false), [begin]);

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
      toast("Link copied. Send it to the birthday star!");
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

  // Ends the party: music off, candles out, as before anyone pressed start.
  const reset = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    voiceRef.current?.pause();
    songWaiting.current = false;
    setPlaying(false);
    setPaused(false);
    setCandleVisible(false);
    setWished(false);
  }, []);

  const stop = useCallback(() => {
    reset();
    focusName(nameRef.current);
  }, [reset]);

  // Wraps the cake up again: a recipient's replay, or a sender's preview.
  const wrap = useCallback(() => {
    reset();
    setCustomizing(false);
    setWrapped(true);
  }, [reset]);
  const unwrap = useCallback(() => {
    setWrapped(false);
    if (songWaiting.current) {
      songWaiting.current = false;
      void audioRef.current?.play().catch(() => {});
    }
  }, []);

  const handleJoyrideEvent = useCallback((data: EventData) => {
    if (data.type === EVENTS.TOUR_END || data.action === ACTIONS.CLOSE) {
      setRun(false);
      markTourSeen();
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
      className={[
        "app",
        `scene-${config.scene}`,
        candleVisible && "lit",
        customizing && "customizing",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Backdrop config={config} />

      <Joyride
        steps={shareMode ? sharedSteps : config.gift === "none" ? stepsWithoutGift : steps}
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

      <div className="stage">
        <div className="greeting">
          {showAnimations ? (
            <Suspense>
              <Celebration part="title" />
            </Suspense>
          ) : (
            <span>Happy Birthday</span>
          )}
        </div>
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
        {showAnimations && (
          <Suspense>
            <Celebration part="confetti" />
          </Suspense>
        )}
      </div>

      {customizing && (
        <CustomizePanel
          config={config}
          onChange={updateConfig}
          onPreview={wrap}
          onClose={closeCustomize}
        />
      )}

      <p className="hint" aria-live="polite">
        {hint}
      </p>

      <div className="dock-wrap">
        <CakeActions
          run={run}
          start={start}
          pause={pause}
          stop={stop}
          toggleLightCandle={toggleLightCandle}
          toggleCustomize={shareMode ? undefined : toggleCustomize}
          openGift={config.gift === "none" ? undefined : wrap}
          share={share}
          shareMode={shareMode}
          customizing={customizing}
          setRun={setRun}
          playing={playing}
          paused={paused}
          candleVisible={candleVisible}
        />
      </div>

      {wrapped && config.gift !== "none" && (
        <Gift config={config} name={name} preview={!shareMode} onOpen={begin} onDone={unwrap} />
      )}
    </div>
  );
}

export default App;
