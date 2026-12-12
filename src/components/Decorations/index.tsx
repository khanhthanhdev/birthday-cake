import type { CSSProperties } from "react";
import { hasDecoration } from "../../cake";
import type { CakeConfig } from "../../cake";

const PARTY_COLORS = ["#ff5d8f", "#ffd23f", "#3bceac", "#5e8bff", "#ff8c42", "#b085f5"];

// Evenly spaced points on a string that hangs from both top corners. `sag` is
// how far the string hangs there, from 0 at the ends to 1 in the middle, and
// `slope` how steeply it runs; the stylesheet turns both into pixels.
const hang = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return { t, sag: 4 * t * (1 - t), slope: 4 * (1 - 2 * t) };
  });

const Garland = ({ kind, count }: { kind: "bunting" | "lights"; count: number }) => (
  <div className={`garland ${kind}`}>
    <svg viewBox="0 0 100 10" preserveAspectRatio="none">
      <path d="M0,0 Q50,20 100,0" vectorEffect="non-scaling-stroke" />
    </svg>
    {hang(count).map((point, i) => (
      <i
        key={i}
        style={
          {
            left: `${point.t * 100}%`,
            "--sag": point.sag,
            "--slope": point.slope,
            "--color": PARTY_COLORS[i % PARTY_COLORS.length],
            animationDelay: `${(i * 0.37) % 2}s`,
          } as CSSProperties
        }
      />
    ))}
  </div>
);

/** The sky behind the cake: stars, and whatever hangs from the ceiling. */
export const Backdrop = ({ config }: { config: CakeConfig }) => (
  <div className="backdrop" aria-hidden>
    <div className="stars" />
    {hasDecoration(config, "lights") && <Garland kind="lights" count={24} />}
    {hasDecoration(config, "bunting") && <Garland kind="bunting" count={16} />}
  </div>
);

// Three balloons whose strings meet at the bottom centre of a 150 x 330 box.
const CLUSTER = [
  { x: 42, y: 70, r: 29 },
  { x: 104, y: 46, r: 33 },
  { x: 78, y: 132, r: 27 },
];

const Balloons = ({ side }: { side: "left" | "right" }) => (
  <svg className={`balloons ${side}`} viewBox="0 0 150 330">
    {CLUSTER.map(({ x, y, r }, i) => {
      const color = PARTY_COLORS[(i + (side === "left" ? 0 : 3)) % PARTY_COLORS.length];
      const bottom = y + r * 1.2;
      return (
        <g key={i}>
          <path className="balloon-string" d={`M${x},${bottom + 5} Q${x},230 75,330`} />
          <ellipse cx={x} cy={y} rx={r} ry={r * 1.2} fill={color} />
          <path d={`M${x - 5},${bottom + 6} L${x},${bottom - 2} L${x + 5},${bottom + 6} Z`} fill={color} />
          <ellipse
            cx={x - r * 0.35}
            cy={y - r * 0.5}
            rx={r * 0.16}
            ry={r * 0.3}
            fill="#fff"
            opacity={0.45}
            transform={`rotate(25 ${x - r * 0.35} ${y - r * 0.5})`}
          />
        </g>
      );
    })}
  </svg>
);

/** Decorations that stand on the table, placed around the cake's plate. */
export const TableDecor = ({ config }: { config: CakeConfig }) => (
  <>
    {hasDecoration(config, "balloons") && (
      <>
        <Balloons side="left" />
        <Balloons side="right" />
      </>
    )}
    {hasDecoration(config, "presents") && (
      <>
        <div className="present a" />
        <div className="present b" />
        <div className="present c" />
      </>
    )}
  </>
);
