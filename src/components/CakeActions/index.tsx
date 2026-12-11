import type { CSSProperties, Dispatch, SetStateAction } from "react";
import {
  TbAdjustments,
  TbFlame,
  TbFlameOff,
  TbInfoCircleFilled,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
  TbPlayerStopFilled,
  TbShare3,
} from "react-icons/tb";

const buttonStyle: CSSProperties = {
  color: "#ffffff",
  opacity: 0.9,
  borderWidth: 0,
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  backgroundColor: "#000000",
};

interface CakeActionsProps {
  run: boolean;
  start: () => void;
  pause: () => void;
  stop: () => void;
  toggleLightCandle: () => void;
  /** Missing on shared links, where the recipient cannot change the cake. */
  toggleCustomize?: () => void;
  share: () => void;
  customizing: boolean;
  setRun: Dispatch<SetStateAction<boolean>>;
  playing: boolean;
  paused: boolean;
  candleVisible: boolean;
}

export const CakeActions = ({
  run,
  start,
  pause,
  stop,
  toggleLightCandle,
  toggleCustomize,
  share,
  customizing,
  setRun,
  playing,
  paused,
  candleVisible,
}: CakeActionsProps) => {
  // During the guided tour every button is shown (and disabled) so each step has a target.
  const showStart = run || !playing || paused;
  const showPause = run || (playing && !paused);
  const showStop = run || playing;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        justifyContent: "center",
        gap: 16,
        padding: 16,
        height: 50,
      }}
    >
      {showStart && (
        <button id="start" style={buttonStyle} onClick={start} disabled={run}>
          <TbPlayerPlayFilled />
        </button>
      )}
      {showPause && (
        <button id="pause" style={buttonStyle} onClick={pause} disabled={run}>
          <TbPlayerPauseFilled />
        </button>
      )}
      {showStop && (
        <button id="stop" style={buttonStyle} onClick={stop} disabled={run}>
          <TbPlayerStopFilled />
        </button>
      )}
      <button
        id="toggle-candle"
        style={buttonStyle}
        onClick={toggleLightCandle}
        disabled={run}
      >
        {candleVisible ? <TbFlameOff /> : <TbFlame />}
      </button>
      {toggleCustomize && (run || !playing) && (
        <button
          id="customize"
          style={buttonStyle}
          onClick={toggleCustomize}
          disabled={run}
          aria-pressed={customizing}
          aria-label="Customize cake"
        >
          <TbAdjustments />
        </button>
      )}
      {!run && !playing && (
        <button id="user-guide" style={buttonStyle} onClick={() => setRun(true)}>
          <TbInfoCircleFilled />
        </button>
      )}
      <button id="share" style={buttonStyle} onClick={run ? undefined : share}>
        <TbShare3 />
      </button>
    </div>
  );
};
