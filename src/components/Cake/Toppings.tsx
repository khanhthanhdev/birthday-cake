import type { CSSProperties, ReactNode } from "react";
import type { Topping } from "../../cake";
import { CX, CY, ring } from "./icing";

// Toppings are small drawings that stand on the icing, each placed by the
// middle of its base.

// A fixed sunflower scatter, so sprinkles cover the icing evenly and stay put.
const SPRINKLE_COLORS = ["#ff5d8f", "#ffd23f", "#3bceac", "#5e8bff", "#ffffff", "#ff8c42"];
const sprinkles = Array.from({ length: 52 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 52);
  const angle = i * 2.39996;
  return {
    x: CX + 105 * r * Math.cos(angle),
    y: CY + 36 * r * Math.sin(angle),
    rotate: (i * 73) % 180,
    color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
    // Every fifth is a round bead instead of a strand.
    bead: i % 5 === 0,
  };
});

const MACARON_COLORS = ["#f7a8c0", "#a9dcb0", "#f6d77f", "#c3b0ec"];

// Each drawing in a box `width` x `height`, its base on the bottom edge.
// With `cream`, it sits in a swirl of piped cream in the icing's colour,
// drawn below it.
interface Design {
  count: number;
  width: number;
  height: number;
  cream: boolean;
  draw: (i: number) => ReactNode;
}

// Piped cream, 30 x 16, its base at the bottom: a rosette seen from the side.
const Cream = () => (
  <g>
    <ellipse cx="15" cy="13" rx="14" ry="3" fill="rgba(0,0,0,0.2)" />
    {/* Each tier of the swirl is a shade lighter, as the light falls from above. */}
    <ellipse className="cream cream-low" cx="15" cy="11" rx="12.5" ry="4.5" />
    <ellipse className="cream" cx="15" cy="8.6" rx="9.5" ry="3.6" />
    <ellipse className="cream cream-high" cx="15" cy="6.6" rx="6" ry="2.7" />
    <path
      className="cream-ridge"
      d="M4 11.5 Q9 14 15 13 M26 11.5 Q21 14 15 13 M7.5 8.8 Q11 11 15 10.4 M22.5 8.8 Q19 11 15 10.4 M10.5 6.6 Q13 8 15 7.7 M19.5 6.6 Q17 8 15 7.7"
    />
    <ellipse cx="13" cy="5.6" rx="2.6" ry="0.9" fill="rgba(255,255,255,0.7)" />
  </g>
);

const SEEDS: [number, number][] = [
  [7, 10], [11, 9], [15, 10.5], [5.5, 14], [9.5, 13.5], [13.5, 14.5], [16.5, 14],
  [7.5, 18], [11, 18.5], [14.5, 18], [10, 22],
];

const DESIGNS: Partial<Record<Topping, Design>> = {
  // A whole strawberry with its green calyx.
  strawberries: {
    count: 9,
    width: 30,
    height: 26,
    cream: true,
    draw: () => (
      <g transform="translate(5 1)">
        <path d="M10 25 C4 21 0.5 15 1.5 10 C2.5 6 6.5 5 10 6 C13.5 5 17.5 6 18.5 10 C19.5 15 16 21 10 25 Z" fill="url(#tp-strawberry)" />
        {SEEDS.map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="0.6" ry="0.9" fill="#ffe7a1" />
        ))}
        <ellipse cx="6" cy="11" rx="1.8" ry="3.2" fill="rgba(255,255,255,0.35)" transform="rotate(20 6 11)" />
        <path d="M10 7 L4 5.5 L7.5 4.5 L5.5 1.5 L9 3.5 L10 0.5 L11 3.5 L14.5 1.5 L12.5 4.5 L16 5.5 Z" fill="#3e9b3a" stroke="#2c7a2a" strokeWidth="0.5" strokeLinejoin="round" />
      </g>
    ),
  },
  // A glossy cherry on a stem, the stem leaning a different way on each.
  cherries: {
    count: 10,
    width: 30,
    height: 29,
    cream: true,
    draw: (i) => (
      <g transform="translate(7 2)">
        <path d={i % 2 ? "M8 16 Q9 6 14 0" : "M8 16 Q6 7 2 1"} stroke="#5b7f2a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="8" cy="20" r="7" fill="url(#tp-cherry)" />
        <ellipse cx="5.3" cy="17.5" rx="2" ry="1.3" fill="rgba(255,255,255,0.75)" transform="rotate(-30 5.3 17.5)" />
      </g>
    ),
  },
  // Three berries in a heap, each with the star at its tip.
  blueberries: {
    count: 10,
    width: 30,
    height: 18,
    cream: true,
    draw: () => (
      <g transform="translate(3 0)">
        {[
          [6, 13],
          [18, 13],
          [12, 8],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="5" fill="url(#tp-blueberry)" />
            <circle cx={x + 0.5} cy={y - 1.5} r="1.2" fill="#232a5e" />
            <ellipse cx={x - 2} cy={y - 2.2} rx="1.3" ry="0.8" fill="rgba(255,255,255,0.45)" />
          </g>
        ))}
      </g>
    ),
  },
  // Glossy chocolate drops, two or three to a swirl.
  chips: {
    count: 10,
    width: 30,
    height: 17,
    cream: true,
    draw: (i) => (
      <g transform="translate(4 0)">
        {(i % 2 ? [[5, 13], [17, 14]] : [[4, 14], [11, 9], [18, 14]]).map(([x, y], j) => (
          <g key={j}>
            <path d={`M${x} ${y - 7} C${x + 1} ${y - 4} ${x + 5} ${y - 2} ${x + 4} ${y + 1} C${x + 3.5} ${y + 3} ${x - 3.5} ${y + 3} ${x - 4} ${y + 1} C${x - 5} ${y - 2} ${x - 1} ${y - 4} ${x} ${y - 7} Z`} fill="url(#tp-chocolate)" />
            <path d={`M${x - 1.5} ${y - 3} Q${x - 2.5} ${y - 1} ${x - 2.3} ${y + 0.5}`} stroke="rgba(255,235,210,0.55)" strokeWidth="0.9" fill="none" strokeLinecap="round" />
          </g>
        ))}
      </g>
    ),
  },
  // A macaron on its side: two domed shells with ruffled feet and cream between.
  macarons: {
    count: 8,
    width: 28,
    height: 22,
    cream: false,
    draw: (i) => (
      <g style={{ "--tint": MACARON_COLORS[i % MACARON_COLORS.length] } as CSSProperties}>
        <ellipse cx="14" cy="20" rx="12" ry="2" fill="rgba(0,0,0,0.18)" />
        <path className="shell-dark" d="M3 13 L25 13 Q25 19.5 14 19.5 Q3 19.5 3 13 Z" />
        <path className="shell-foot" d="M3 13 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 V14 H3 Z" />
        <rect x="3.5" y="9.3" width="21" height="3" rx="1.5" fill="#fff8ea" />
        <path className="shell-foot" d="M3.5 9.5 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 l1.5 1.1 l1.5 -1.1 V8.5 H3.5 Z" />
        <path className="shell" d="M3.5 8.8 Q3.5 1.5 14 1.5 Q24.5 1.5 24.5 8.8 Z" />
        <ellipse cx="10" cy="4.6" rx="4" ry="1.4" fill="rgba(255,255,255,0.5)" />
      </g>
    ),
  },
  // A buttercream rose: a spiral of petals in two pinks, with two leaves.
  roses: {
    count: 8,
    width: 30,
    height: 22,
    cream: false,
    draw: () => (
      <g>
        <ellipse cx="15" cy="19.5" rx="12" ry="2.5" fill="rgba(0,0,0,0.18)" />
        <path d="M3 16 Q2 11 8 12 Q7 16 3 16 Z" fill="#4c9a45" />
        <path d="M27 16 Q28 11 22 12 Q23 16 27 16 Z" fill="#3e8a3a" />
        <ellipse cx="15" cy="13" rx="10.5" ry="6.5" fill="url(#tp-rose)" />
        <path d="M5.5 13.5 Q8 18.5 15 18 Q22 18.5 24.5 13.5" stroke="#c23a62" strokeWidth="0.9" fill="none" />
        <path d="M8 12 Q10 16 15 15.6 Q20 16 22 12 Q21 8.5 15 8.6 Q10 8.4 9.5 11" stroke="#c23a62" strokeWidth="0.9" fill="none" />
        <path d="M11.5 12 Q13 14 15.5 13.6 Q18.5 13 18.2 11 Q17 9.6 14.5 10.1 Q12.8 10.6 13.4 11.9 Q14.5 12.6 15.8 11.8" stroke="#b02e55" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <ellipse cx="11" cy="9.5" rx="3" ry="1.2" fill="rgba(255,255,255,0.35)" />
      </g>
    ),
  },
};

// Colours shared by every drawing, defined once.
const Gradients = () => (
  <svg className="topping-defs" aria-hidden>
    <defs>
      <radialGradient id="tp-strawberry" cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#ff6f73" />
        <stop offset="0.55" stopColor="#e2182f" />
        <stop offset="1" stopColor="#9c0b1f" />
      </radialGradient>
      <radialGradient id="tp-cherry" cx="35%" cy="32%" r="75%">
        <stop offset="0" stopColor="#ff5a6e" />
        <stop offset="0.5" stopColor="#c0001d" />
        <stop offset="1" stopColor="#5e0010" />
      </radialGradient>
      <radialGradient id="tp-blueberry" cx="35%" cy="30%" r="75%">
        <stop offset="0" stopColor="#9aa8e0" />
        <stop offset="0.45" stopColor="#4a57a8" />
        <stop offset="1" stopColor="#1f2660" />
      </radialGradient>
      <linearGradient id="tp-chocolate" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#7a4a26" />
        <stop offset="0.6" stopColor="#4a2a12" />
        <stop offset="1" stopColor="#2b170a" />
      </linearGradient>
      <radialGradient id="tp-rose" cx="50%" cy="45%" r="60%">
        <stop offset="0" stopColor="#ffb6c9" />
        <stop offset="0.6" stopColor="#ff86a6" />
        <stop offset="1" stopColor="#e85f86" />
      </radialGradient>
    </defs>
  </svg>
);

// Front toppings are nearer, so drawn larger than those at the back.
const depth = (y: number) => 0.82 + 0.3 * ((y - (CY - 31)) / 62);

export const Toppings = ({ topping }: { topping: Topping }) => {
  if (topping === "none") return null;
  if (topping === "sprinkles") {
    return sprinkles.map((s, i) => (
      <div
        key={i}
        className={s.bead ? "sprinkle bead" : "sprinkle"}
        style={{
          left: s.x,
          top: s.y,
          zIndex: Math.round(s.y),
          backgroundColor: s.color,
          transform: s.bead ? undefined : `rotate(${s.rotate}deg)`,
        }}
      />
    ));
  }
  const design = DESIGNS[topping];
  if (!design) return null;
  const { count, width, height, cream, draw } = design;
  // The cream is 16 high and its top swirl starts 4 down, so the drawing's
  // base sinks 2 into the swirl.
  const total = cream ? height + 10 : height;
  return (
    <>
      <Gradients />
      {ring(count, 96, 30, 0.5).map((p, i) => (
        <svg
          key={i}
          className="topping"
          width={width}
          height={total}
          viewBox={`0 0 ${width} ${total}`}
          style={{
            left: p.x,
            top: p.y,
            zIndex: Math.round(p.y),
            transform: `translate(-50%, -88%) scale(${depth(p.y)})`,
          }}
          aria-hidden
        >
          {cream && (
            <g transform={`translate(${(width - 30) / 2} ${total - 16})`}>
              <Cream />
            </g>
          )}
          <g>{draw(i)}</g>
        </svg>
      ))}
    </>
  );
};
