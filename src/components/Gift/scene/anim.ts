// Models are posed from the time since they were opened, so an animation is a
// handful of spans, each eased from 0 to 1.

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** How far `time` is through the span that starts at `start` and lasts `duration`, from 0 to 1. */
export const span = (time: number, start: number, duration: number) =>
  clamp01((time - start) / duration);

export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

export const easeInCubic = (t: number) => t ** 3;
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Runs past 1 and settles back, like something springing into place. */
export const easeOutBack = (t: number, overshoot = 1.7) =>
  1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;

/** Returns a function that runs each callback once, when `opened` first reaches its time. */
export function createCues() {
  const fired = new Set<number>();
  return (opened: number, at: number, run: () => void) => {
    if (opened < at || fired.has(at)) return;
    fired.add(at);
    run();
  };
}
