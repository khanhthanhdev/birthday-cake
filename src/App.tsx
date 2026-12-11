import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ACTIONS, EVENTS, Joyride } from "react-joyride";
import type { EventData, Step } from "react-joyride";
import { Cake } from "./components/Cake";
import { CakeActions } from "./components/CakeActions";
import { Name } from "./components/Name";
import { useBlowDetection } from "./hooks/useBlowDetection";

// The Lottie runtime is large, so it loads in its own chunk after first paint.
const loadCelebration = () => import("./components/Celebration");
const Celebration = lazy(loadCelebration);

const AUDIO_SRC = "/assets/hbd2.mp3";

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

const params = new URLSearchParams(window.location.search);
const initialShareMode = params.has("shared");
const initialName = params.get("name") ?? "";

const focusName = (input: HTMLInputElement | null) =>
  setTimeout(() => input?.focus(), 0);

function App() {
  const [candleVisible, setCandleVisible] = useState(initialShareMode);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(true);
  const [name, setName] = useState(initialName);
  const shareMode = initialShareMode;

  const audioRef = useRef<HTMLAudioElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const showAnimations = shareMode || playing;

  const toggleLightCandle = useCallback(
    () => setCandleVisible((visible) => !visible),
    []
  );

  const start = useCallback(() => {
    audioRef.current?.play();
    setPlaying(true);
    setPaused(false);
    setCandleVisible(true);
  }, []);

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

  const blowOut = useCallback(() => setCandleVisible(false), []);
  useBlowDetection(candleVisible, blowOut);

  return (
    <div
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

      <audio src={AUDIO_SRC} ref={audioRef} preload="auto" />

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
        <Cake candleVisible={candleVisible} />
      </div>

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
