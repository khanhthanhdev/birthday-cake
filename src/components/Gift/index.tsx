import { useEffect, useRef, useState } from "react";
import { TbX } from "react-icons/tb";
import type { CakeConfig } from "../../cake";
import { playMusicBox } from "./musicBoxTune";
import type { Tune } from "./musicBoxTune";
import type { GiftScene } from "./scene/stage";

// closed: waiting for a tap. opening: the wrapping comes off. note: the
// sender's note is up, until the reader moves on. leaving: fading to the cake.
type Stage = "closed" | "opening" | "note" | "leaving";

// How long each wrapping takes to open, before the note or the cake shows.
// Keep in step with the models in ./scene.
const OPENING_MS = {
  box: 2400,
  card: 3000,
  envelope: 2150,
  balloon: 1300,
  musicbox: 2600,
  fireworks: 3200,
};
const LEAVING_MS = 600;

const DEFAULT_NOTE = "Wishing you the happiest of birthdays. Make a wish!";
// The fonts the gift's pictures are drawn in (see scene/textures.ts). A
// canvas draws with whatever font is ready, so the scene waits for them.
const SCENE_FONTS = [
  "700 40px 'Dancing Script'",
  "400 40px Lora",
  "italic 400 40px Lora",
  "700 40px Lora",
  "600 40px 'Be Vietnam Pro'",
];
// Shown in place of the 3D gift where WebGL is unavailable.
const FLAT = { box: "🎁", card: "💌", envelope: "✉️", balloon: "🎈", musicbox: "🎶", fireworks: "🎆" };

interface GiftProps {
  config: CakeConfig;
  name: string;
  /** The sender is trying the gift out, and can close it without opening it. */
  preview: boolean;
  /**
   * Called on the tap that opens the gift, so the music can start with it.
   * `ownTune` is true when the gift plays a tune of its own, and the song
   * should wait until the cake shows.
   */
  onOpen: (ownTune: boolean) => void;
  /** Called once the gift is out of the way and the cake shows. */
  onDone: () => void;
}

/** The wrapped gift that covers the cake until the recipient opens it. */
export const Gift = ({ config, name, preview, onOpen, onDone }: GiftProps) => {
  const [stage, setStage] = useState<Stage>("closed");
  const [flat, setFlat] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const scene = useRef<GiftScene | null>(null);
  // The gift was tapped, perhaps before its scene had loaded.
  const tapped = useRef(false);
  const tune = useRef<Tune | null>(null);

  const gift = config.gift === "none" ? "box" : config.gift;
  const { candle, icing, sponge, sender } = config;
  const letter = config.letter || DEFAULT_NOTE;
  // A card or an envelope always has something to read inside. A music box
  // always waits for the reader too, so its tune is not cut short.
  const hasNote =
    gift === "card" || gift === "envelope" || gift === "musicbox" || !!config.letter || !!sender;

  // The tune fades as the gift goes, or if it is closed mid-tune.
  useEffect(() => {
    if (stage === "leaving") tune.current?.stop();
  }, [stage]);
  useEffect(() => () => tune.current?.stop(), []);

  // The scene brings three.js with it, so it loads only when a gift is shown.
  useEffect(() => {
    const container = holder.current;
    if (!container) return;
    let gone = false;
    let made: GiftScene | undefined;
    // Loading a font for the text it will draw also loads its Vietnamese letters.
    const text = `Happy Birthday Dear ${name} ${sender} ${letter}`;
    const fonts = Promise.all(SCENE_FONTS.map((font) => document.fonts.load(font, text))).catch(
      () => {}
    );
    Promise.all([import("./scene/stage"), fonts])
      .then(([{ createGiftScene }]) => {
        if (gone) return;
        made = createGiftScene(container, {
          gift,
          name,
          sender,
          letter,
          colors: {
            wrap: candle,
            ribbon: icing,
            paper: icing,
            cover: sponge,
            accent: getComputedStyle(container).getPropertyValue("--accent").trim() || "#ffd27a",
          },
          calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
        scene.current = made;
        if (tapped.current) made.open();
      })
      .catch(() => {
        if (!gone) setFlat(true);
      });
    return () => {
      gone = true;
      made?.dispose();
      scene.current = null;
    };
  }, [gift, name, sender, letter, candle, icing, sponge]);

  useEffect(() => {
    if (stage !== "opening" && stage !== "leaving") return;
    const timer =
      stage === "opening"
        ? setTimeout(() => setStage(hasNote ? "note" : "leaving"), OPENING_MS[gift])
        : setTimeout(onDone, LEAVING_MS);
    return () => clearTimeout(timer);
  }, [stage, hasNote, gift, onDone]);

  const open = () => {
    tapped.current = true;
    scene.current?.open();
    // The music box plays as its turntable comes up out of the box.
    if (gift === "musicbox") tune.current = playMusicBox(0.45);
    onOpen(!!tune.current);
    setStage("opening");
  };

  const note = (
    <>
      <p className="note-to">Dear {name || "you"},</p>
      <p className="note-body">{letter}</p>
      {sender && <p className="note-from">{sender}</p>}
    </>
  );
  // The card carries its note on its own page, drawn in the 3D scene.
  const onCard = gift === "card" && !flat;

  return (
    <div
      className={`gift gift-${gift} scene-${config.scene}`}
      data-stage={stage}
      role="dialog"
      aria-modal
      aria-label="Birthday gift"
    >
      <div className="gift-canvas" ref={holder} aria-hidden />
      {flat && (
        <div className="gift-flat" aria-hidden>
          {FLAT[gift]}
        </div>
      )}

      {hasNote &&
        (onCard ? (
          stage === "note" && <div className="sr-only">{note}</div>
        ) : (
          <div className="note-paper">{note}</div>
        ))}

      {stage === "closed" && (
        <button className="gift-tap" onClick={open} autoFocus>
          <strong>{name ? `A gift for ${name}` : "A gift for you"}</strong>
          {sender && <span>from {sender}</span>}
          <em>Tap to open</em>
        </button>
      )}
      {stage === "note" && (
        <button className="gift-next" onClick={() => setStage("leaving")} autoFocus>
          See your cake
        </button>
      )}
      {preview && (
        <button className="gift-close" onClick={onDone} title="Close preview" aria-label="Close preview">
          <TbX />
        </button>
      )}
    </div>
  );
};
