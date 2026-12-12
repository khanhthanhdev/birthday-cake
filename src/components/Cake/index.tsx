import { useState } from "react";
import type { CSSProperties } from "react";
import type { CakeConfig, Topping } from "../../cake";
import { mediaUrl } from "../../media";
import { TableDecor } from "../Decorations";

// Each tier sits this far above the one below it.
const TIER = 33;
// Centre of the icing on the top tier, which is 250 x 100 px.
const CX = 125;
const CY = 47;
// Height of the cake's box with its plate, and the room a three-tier cake
// needs above that box for candles and flames.
const BASE = 210;
const HEADROOM = 72;

// Evenly spaced points on an ellipse around the icing's centre, rotated by
// `offset` of a step from the back of the cake.
const ring = (count: number, rx: number, ry: number, offset: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * (i + offset)) / count - Math.PI / 2;
    return { x: CX + rx * Math.cos(angle), y: CY + ry * Math.sin(angle) };
  });

const candlePositions = (count: number) => {
  if (count === 1) return [{ x: CX, y: 30 }];
  const rx = count <= 3 ? 45 : 80;
  // An odd count puts one candle at the front; an even count is turned a
  // quarter step so front candles stand between back ones, not in front of them.
  return ring(count, rx, rx * 0.3, count % 2 ? 0.5 : 0.25);
};

// A fixed sunflower scatter, so sprinkles cover the icing evenly and stay put.
const SPRINKLE_COLORS = ["#ff5d8f", "#ffd23f", "#3bceac", "#5e8bff", "#ffffff", "#ff8c42"];
const sprinkles = Array.from({ length: 46 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 46);
  const angle = i * 2.39996;
  return {
    x: CX + 105 * r * Math.cos(angle),
    y: CY + 36 * r * Math.sin(angle),
    rotate: (i * 73) % 180,
    color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
  };
});

// How many of a topping go around the edge of the icing; ten unless listed.
const RING_COUNTS: Partial<Record<Topping, number>> = { blueberries: 14, macarons: 8, roses: 8 };
const MACARON_COLORS = ["#f7b7c9", "#bfe3c0", "#f9e2a0", "#c9b8ea"];

const Toppings = ({ topping }: { topping: Topping }) => {
  if (topping === "none") return null;
  if (topping === "sprinkles") {
    return sprinkles.map((s, i) => (
      <div
        key={i}
        className="sprinkle"
        style={{
          left: s.x,
          top: s.y,
          zIndex: Math.round(s.y),
          backgroundColor: s.color,
          transform: `rotate(${s.rotate}deg)`,
        }}
      />
    ));
  }
  return ring(RING_COUNTS[topping] ?? 10, 98, 31, 0.5).map((p, i) => (
    <div
      key={i}
      className={`topping ${topping}`}
      style={
        {
          left: p.x,
          top: p.y,
          zIndex: Math.round(p.y),
          "--tint": MACARON_COLORS[i % MACARON_COLORS.length],
        } as CSSProperties
      }
    />
  ));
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
