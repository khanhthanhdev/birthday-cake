import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import wasmUrl from "@lottiefiles/dotlottie-web/dotlottie-player.wasm?url";

// Serve the Lottie renderer from our own origin instead of a CDN.
setWasmUrl(wasmUrl);

const animationStyle = {
  position: "absolute",
  left: "50%",
  transform: "translateX(-50%)",
  width: 400,
  height: 400,
  pointerEvents: "none",
} as const;

export default function Celebration() {
  return (
    <>
      <DotLottieReact
        src="/assets/hbd.lottie"
        autoplay
        loop
        style={{ ...animationStyle, top: 0, zIndex: 20 }}
      />
      <DotLottieReact
        src="/assets/confetti.lottie"
        autoplay
        loop
        style={{ ...animationStyle, top: "25%", zIndex: 30 }}
      />
    </>
  );
}
