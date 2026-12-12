import type { Group } from "three";
import type { Confetti, Sparkles } from "./effects";

export type Wrapping = "box" | "card" | "envelope" | "balloon" | "musicbox" | "fireworks";

export interface GiftOptions {
  gift: Wrapping;
  /** Who the gift is for and from, and the note inside. Any may be empty. */
  name: string;
  sender: string;
  letter: string;
  colors: {
    /** Wrapping paper, balloon and wax seal. */
    wrap: string;
    ribbon: string;
    /** Envelope paper. */
    paper: string;
    /** Card cover. */
    cover: string;
    /** Light and sparkles, from the backdrop. */
    accent: string;
  };
  /** The viewer asked for less motion: nothing moves until the gift is opened. */
  calm: boolean;
}

export interface Effects {
  confetti: Confetti;
  sparkles: Sparkles;
}

/** A sphere the camera keeps in view. */
export interface Framing {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** How far above the sphere the camera looks from: 0 is level, 1 is 45° up. */
  lift: number;
}

export interface GiftModel {
  group: Group;
  /** Seconds after opening when the model has stopped moving. */
  settled: number;
  /** What to keep in view `opened` seconds after opening, or before it when negative. */
  frame(opened: number, aspect: number): Framing;
  /** Poses the model. `time` runs from when it was made. */
  update(time: number, opened: number, dt: number): void;
}
