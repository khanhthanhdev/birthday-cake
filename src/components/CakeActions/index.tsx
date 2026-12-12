import type { Dispatch, SetStateAction } from "react";
import {
  TbAdjustments,
  TbFlame,
  TbFlameOff,
  TbGift,
  TbInfoCircleFilled,
  TbPlayerPauseFilled,
  TbPlayerPlayFilled,
  TbPlayerStopFilled,
  TbShare3,
} from "react-icons/tb";

interface CakeActionsProps {
  run: boolean;
  start: () => void;
  pause: () => void;
  stop: () => void;
  toggleLightCandle: () => void;
  /** Missing on shared links, where the recipient cannot change the cake. */
  toggleCustomize?: () => void;
  /** Wraps the cake up again. Missing when the cake comes without a gift. */
  openGift?: () => void;
  share: () => void;
  shareMode: boolean;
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
  openGift,
  share,
  shareMode,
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
  const candleLabel = candleVisible ? "Blow out the candles" : "Light the candles";
  const giftLabel = shareMode ? "Open the gift again" : "Preview the gift";

  return (
    <div className="dock" role="toolbar" aria-label="Cake controls">
      {showStart && (
        <button
          id="start"
          className="dock-button primary"
          onClick={start}
          disabled={run}
          title="Play the music and light the candles"
          aria-label="Play the music and light the candles"
        >
          <TbPlayerPlayFilled />
        </button>
      )}
      {showPause && (
        <button
          id="pause"
          className="dock-button"
          onClick={pause}
          disabled={run}
          title="Pause the music"
          aria-label="Pause the music"
        >
          <TbPlayerPauseFilled />
        </button>
      )}
      {showStop && (
        <button
          id="stop"
          className="dock-button"
          onClick={stop}
          disabled={run}
          title="Stop"
          aria-label="Stop"
        >
          <TbPlayerStopFilled />
        </button>
      )}
      <button
        id="toggle-candle"
        className="dock-button"
        onClick={toggleLightCandle}
        disabled={run}
        title={candleLabel}
        aria-label={candleLabel}
      >
        {candleVisible ? <TbFlameOff /> : <TbFlame />}
      </button>
      {toggleCustomize && (run || !playing) && (
        <button
          id="customize"
          className="dock-button"
          onClick={toggleCustomize}
          disabled={run}
          aria-pressed={customizing}
          title="Customize"
          aria-label="Customize"
        >
          <TbAdjustments />
        </button>
      )}
      {openGift && (shareMode || !playing) && (
        <button
          id="gift"
          className="dock-button"
          onClick={openGift}
          disabled={run}
          title={giftLabel}
          aria-label={giftLabel}
        >
          <TbGift />
        </button>
      )}
      {!run && !playing && (
        <button
          id="user-guide"
          className="dock-button"
          onClick={() => setRun(true)}
          title="Show the guide"
          aria-label="Show the guide"
        >
          <TbInfoCircleFilled />
        </button>
      )}
      <button
        id="share"
        className="dock-button"
        onClick={run ? undefined : share}
        title="Copy the link to share"
        aria-label="Copy the link to share"
      >
        <TbShare3 />
      </button>
    </div>
  );
};
