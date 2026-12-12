import { useState } from "react";
import type { CSSProperties } from "react";
import type { CakeConfig } from "../../cake";
import { mediaUrl } from "../../media";
import { TableDecor } from "../Decorations";
import { CX, ring } from "./icing";
import { Toppings } from "./Toppings";

// Each tier sits this far above the one below it.
const TIER = 33;
// Height of the cake's box with its plate, and the room a three-tier cake
// needs above that box for candles and flames.
const BASE = 210;
const HEADROOM = 72;

const candlePositions = (count: number) => {
  if (count === 1) return [{ x: CX, y: 30 }];
  const rx = count <= 3 ? 45 : 80;
  // An odd count puts one candle at the front; an even count is turned a
  // quarter step so front candles stand between back ones, not in front of them.
  return ring(count, rx, rx * 0.3, count % 2 ? 0.5 : 0.25);
};

export const Cake = ({
  config,
  candleVisible,
}: {
  config: CakeConfig;
  candleVisible: boolean;
}) => {
  const { layers } = config;
  // Uploads expire after a while; the cake then shows without the photo.
  const [brokenPhoto, setBrokenPhoto] = useState("");
  // Candles give off a puff of smoke when they go out.
  const [wasLit, setWasLit] = useState(candleVisible);
  const [smoking, setSmoking] = useState(false);
  if (wasLit !== candleVisible) {
    setWasLit(candleVisible);
    setSmoking(!candleVisible);
  }
  const style = {
    "--sponge": config.sponge,
    "--icing": config.icing,
    "--candle": config.candle,
  } as CSSProperties;

  return (
    // The plate stays put and tiers stack upwards, so the wrap grows with them.
    <div className="cake-wrap" style={{ height: BASE + HEADROOM + (layers - 3) * TIER }}>
      <TableDecor config={config} />
      <div className={`cake candles-${config.candleStyle}`} style={style}>
        <div className="plate"></div>
        {Array.from({ length: layers }, (_, i) => (
          <div key={i} className="layer" style={{ top: 2 * TIER - i * TIER }}></div>
        ))}
        <div className="cake-top" style={{ top: 2 * TIER - (layers - 1) * TIER }}>
          <div className="icing"></div>
          <div className="drip drip1"></div>
          <div className="drip drip2"></div>
          <div className="drip drip3"></div>
          {config.photo && brokenPhoto !== config.photo && (
            // A round print squashed into the icing's perspective, like a photo cake.
            <div className="photo-print">
              <img
                src={mediaUrl(config.photo)}
                alt=""
                onError={() => setBrokenPhoto(config.photo)}
              />
            </div>
          )}
          <Toppings topping={config.topping} />
          {candlePositions(config.candles).map((p, i) => (
            <div
              key={i}
              id={i === 0 ? "candle" : undefined}
              className="candle"
              style={{ left: p.x, top: p.y, zIndex: Math.round(p.y) }}
            >
              {candleVisible ? (
                <div className="flame"></div>
              ) : smoking ? (
                <div className="smoke" onAnimationEnd={() => setSmoking(false)}></div>
              ) : null}
            </div>
          ))}
        </div>
        {config.message && <div className="cake-message">{config.message}</div>}
      </div>
    </div>
  );
};
