import { useState } from "react";
import type { CSSProperties } from "react";
import type { CakeConfig, Topping } from "../../cake";
import { mediaUrl } from "../../media";

// Each tier sits this far above the one below it.
const TIER = 33;
// Centre of the icing on the top tier, which is 250 x 100 px.
const CX = 125;
const CY = 47;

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
  return ring(10, 98, 31, 0.5).map((p, i) => (
    <div
      key={i}
      className={`topping ${topping}`}
      style={{ left: p.x, top: p.y, zIndex: Math.round(p.y) }}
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
  const style = {
    "--sponge": config.sponge,
    "--icing": config.icing,
    "--candle": config.candle,
    // Keep the cake roughly centred as tiers are added or removed.
    transform: `translateY(${((layers - 3) * TIER) / 2}px)`,
  } as CSSProperties;

  return (
    <div className="cake" style={style}>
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
            <img src={mediaUrl(config.photo)} alt="" onError={() => setBrokenPhoto(config.photo)} />
          </div>
        )}
        <Toppings topping={config.topping} />
        {candlePositions(config.candles).map((p, i) => (
          <div
            key={i}
            id={i === 0 ? "candle" : undefined}
            className="candle"
            style={{ left: p.x - 8, top: p.y - 50, zIndex: Math.round(p.y) }}
          >
            {candleVisible ? <div className="flame"></div> : null}
          </div>
        ))}
      </div>
      {config.message && <div className="cake-message">{config.message}</div>}
    </div>
  );
};
