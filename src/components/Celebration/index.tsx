import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import wasmUrl from "@lottiefiles/dotlottie-web/dotlottie-player.wasm?url";

// Serve the Lottie renderer from our own origin instead of a CDN.
setWasmUrl(wasmUrl);

const animationStyle = {
  position: "absolute",
  left: "50%",
  width: 400,
  height: 400,
  pointerEvents: "none",
} as const;

/** The animated "Happy Birthday" title, or the confetti that falls over the cake. */
export default function Celebration({ part }: { part: "title" | "confetti" }) {
  return part === "title" ? (
    // The lettering sits in the middle of its canvas; pull it up into the title slot.
    <DotLottieReact
      src="/assets/hbd.lottie"
      autoplay
      loop
      style={{ ...animationStyle, top: -118, transform: "translateX(-50%)", zIndex: 20 }}
    />
  ) : (
    <DotLottieReact
      src="/assets/confetti.lottie"
      autoplay
      loop
      style={{ ...animationStyle, top: "50%", transform: "translate(-50%, -45%)", zIndex: 30 }}
    />
  );
}
