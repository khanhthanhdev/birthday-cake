// Short links store positions in the lists below, so only append to them;
// reordering or removing entries changes old links.
export const FLAVORS = [
  { label: "Chocolate", sponge: "#553c13", icing: "#f0e4d0" },
  { label: "Vanilla", sponge: "#e3c28a", icing: "#fffaf0" },
  { label: "Strawberry", sponge: "#e98aa0", icing: "#fde3ea" },
  { label: "Matcha", sponge: "#86a356", icing: "#f4f1e1" },
  { label: "Red velvet", sponge: "#8e1b2b", icing: "#f7f3ec" },
  { label: "Mango", sponge: "#f0ad3a", icing: "#fff3d6" },
];

export const TOPPINGS = [
  { id: "none", label: "None" },
  { id: "sprinkles", label: "Sprinkles" },
  { id: "strawberries", label: "Strawberries" },
  { id: "cherries", label: "Cherries" },
  { id: "chips", label: "Choc chips" },
  { id: "blueberries", label: "Blueberries" },
  { id: "macarons", label: "Macarons" },
  { id: "roses", label: "Roses" },
] as const;
export type Topping = (typeof TOPPINGS)[number]["id"];

export const CANDLE_STYLES = [
  { id: "classic", label: "Classic" },
  { id: "striped", label: "Striped" },
  { id: "slim", label: "Slim" },
] as const;
export type CandleStyle = (typeof CANDLE_STYLES)[number]["id"];

/** What the recipient opens to get to the cake. */
export const GIFTS = [
  { id: "none", label: "Just the cake" },
  { id: "box", label: "Gift box" },
  { id: "card", label: "Card" },
  { id: "envelope", label: "Envelope" },
  { id: "balloon", label: "Balloon" },
  { id: "musicbox", label: "Music box" },
  { id: "fireworks", label: "Fireworks" },
] as const;
export type Gift = (typeof GIFTS)[number]["id"];

export const SCENES = [
  { id: "midnight", label: "Midnight" },
  { id: "twilight", label: "Twilight" },
  { id: "berry", label: "Berry" },
  { id: "lagoon", label: "Lagoon" },
  { id: "ember", label: "Ember" },
  { id: "forest", label: "Forest" },
] as const;
export type Scene = (typeof SCENES)[number]["id"];

/** Decorations around the cake. A cake stores them as bits, in this order. */
export const DECORATIONS = [
  { id: "balloons", label: "Balloons" },
  { id: "bunting", label: "Bunting" },
  { id: "lights", label: "Fairy lights" },
  { id: "presents", label: "Presents" },
] as const;
export type Decoration = (typeof DECORATIONS)[number]["id"];

const decorationBit = (id: Decoration) => 1 << DECORATIONS.findIndex((d) => d.id === id);
export const hasDecoration = (config: CakeConfig, id: Decoration) =>
  (config.decorations & decorationBit(id)) !== 0;
export const toggleDecoration = (config: CakeConfig, id: Decoration) =>
  config.decorations ^ decorationBit(id);

export const SONGS = [
  { id: "party", label: "Party", src: "/assets/hbd2.mp3" },
  { id: "music-box", label: "Music box", src: "/assets/hbd-music-box.mp3" },
  { id: "chiptune", label: "Chiptune", src: "/assets/hbd-chiptune.mp3" },
] as const;
export type Song = (typeof SONGS)[number]["id"];

export const MAX_CANDLES = 10;
export const MAX_LAYERS = 4;
export const MAX_MESSAGE = 20;
export const MAX_SENDER = 30;
export const MAX_LETTER = 280;

export interface CakeConfig {
  sponge: string;
  icing: string;
  candle: string;
  candles: number;
  layers: number;
  topping: Topping;
  message: string;
  song: Song;
  /** IDs of uploaded files, or "" for none. The uploaded song replaces `song`. */
  photo: string;
  audio: string;
  voice: string;
  gift: Gift;
  scene: Scene;
  candleStyle: CandleStyle;
  /** Bits for the entries of DECORATIONS that are shown. */
  decorations: number;
  /** Who the gift is from, and the note they wrote inside it. */
  sender: string;
  letter: string;
}

// What links from before gifts and scenes show: a bare cake. Short links
// leave these fields out when they all have these values.
const PLAIN = {
  gift: "none",
  scene: "midnight",
  candleStyle: "classic",
  decorations: 0,
  sender: "",
  letter: "",
} satisfies Partial<CakeConfig>;
const EXTRAS = Object.keys(PLAIN) as (keyof typeof PLAIN)[];

/** The cake a new sender starts from. */
export const DEFAULT_CONFIG: CakeConfig = {
  sponge: FLAVORS[0].sponge,
  icing: FLAVORS[0].icing,
  candle: "#7b020b",
  candles: 1,
  layers: 3,
  topping: "none",
  message: "",
  song: "party",
  photo: "",
  audio: "",
  voice: "",
  ...PLAIN,
  gift: "box",
  decorations: decorationBit("balloons") | decorationBit("bunting"),
};

const HEX = /^[0-9a-f]{6}$/i;

/** Reads a cake from the original long-form link parameters, ignoring missing or invalid ones. */
export function readConfig(params: URLSearchParams): CakeConfig {
  const color = (key: string, fallback: string) => {
    const value = params.get(key);
    return value && HEX.test(value) ? `#${value.toLowerCase()}` : fallback;
  };
  const count = (key: string, max: number, fallback: number) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value >= 1 && value <= max ? value : fallback;
  };
  const topping = TOPPINGS.find((t) => t.id === params.get("topping"));
  const song = SONGS.find((s) => s.id === params.get("song"));

  return {
    // A cake shared before gifts and scenes existed opens as it was sent.
    ...(params.has("shared") ? { ...DEFAULT_CONFIG, ...PLAIN } : DEFAULT_CONFIG),
    sponge: color("sponge", DEFAULT_CONFIG.sponge),
    icing: color("icing", DEFAULT_CONFIG.icing),
    candle: color("candle", DEFAULT_CONFIG.candle),
    candles: count("candles", MAX_CANDLES, DEFAULT_CONFIG.candles),
    layers: count("layers", MAX_LAYERS, DEFAULT_CONFIG.layers),
    topping: topping?.id ?? DEFAULT_CONFIG.topping,
    message: (params.get("msg") ?? "").slice(0, MAX_MESSAGE),
    song: song?.id ?? DEFAULT_CONFIG.song,
    photo: "",
    audio: "",
    voice: "",
  };
}

export interface SharedCake {
  /** Opens the recipient's view, without editing controls. */
  shared: boolean;
  name: string;
  config: CakeConfig;
}

const toBase64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromBase64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const colorBytes = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const colorFromBytes = (bytes: Uint8Array) =>
  "#" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const utf8 = new TextEncoder();
// Text fields carry their length in one byte, so they are cut to 255 bytes;
// the letter's length takes two.
const textBytes = (text: string, max = 255) => {
  let chars = [...text];
  while (utf8.encode(chars.join("")).length > max) chars = chars.slice(0, -1);
  return Array.from(utf8.encode(chars.join("")));
};

/*
 * Short link format, the `c` parameter, in base64url:
 *
 *   byte 0      bits 6-7 format version (0), bit 5 gift and scene, bit 4 voice,
 *               bit 3 audio, bit 2 photo, bit 1 custom candle color, bit 0 shared
 *   bytes 1-2   bits 13-15 flavor (7 = custom colors), 9-12 candles - 1,
 *               7-8 layers - 1, 4-6 topping, 2-3 song
 *   then        sponge and icing colors, 3 bytes each, if custom
 *               candle color, 3 bytes, if custom
 *               photo, audio and voice IDs, 6 bytes each, if present
 *               gift and scene, if bit 5 is set:
 *                 a byte with bits 6-7 candle style, 3-5 scene, 0-2 gift
 *                 a byte of decoration bits
 *                 sender, a length byte and UTF-8 text
 *                 letter, two length bytes and UTF-8 text
 *               name and message, each a length byte and UTF-8 text;
 *               left out when empty at the end
 */
const MEDIA = ["photo", "audio", "voice"] as const;
const EXTRAS_FLAG = 32;

export function encodeCake({ shared, name, config }: SharedCake): string {
  const flavor = FLAVORS.findIndex((f) => f.sponge === config.sponge && f.icing === config.icing);
  const customCandle = config.candle !== DEFAULT_CONFIG.candle;
  const extras = EXTRAS.some((key) => config[key] !== PLAIN[key]);

  let flags = (shared ? 1 : 0) | (customCandle ? 2 : 0) | (extras ? EXTRAS_FLAG : 0);
  MEDIA.forEach((key, i) => {
    if (config[key]) flags |= 4 << i;
  });
  const packed =
    ((flavor < 0 ? 7 : flavor) << 13) |
    ((config.candles - 1) << 9) |
    ((config.layers - 1) << 7) |
    (TOPPINGS.findIndex((t) => t.id === config.topping) << 4) |
    (SONGS.findIndex((s) => s.id === config.song) << 2);

  const bytes = [flags, packed >> 8, packed & 255];
  if (flavor < 0) bytes.push(...colorBytes(config.sponge), ...colorBytes(config.icing));
  if (customCandle) bytes.push(...colorBytes(config.candle));
  for (const key of MEDIA) if (config[key]) bytes.push(...fromBase64url(config[key]));
  if (extras) {
    const sender = textBytes(config.sender);
    const letter = textBytes(config.letter, 0xffff);
    bytes.push(
      (CANDLE_STYLES.findIndex((s) => s.id === config.candleStyle) << 6) |
        (SCENES.findIndex((s) => s.id === config.scene) << 3) |
        GIFTS.findIndex((g) => g.id === config.gift),
      config.decorations,
      sender.length,
      ...sender,
      letter.length >> 8,
      letter.length & 255,
      ...letter
    );
  }

  const texts = [name, config.message];
  while (texts.length && !texts[texts.length - 1]) texts.pop();
  for (const text of texts) {
    const encoded = textBytes(text);
    bytes.push(encoded.length, ...encoded);
  }
  return toBase64url(Uint8Array.from(bytes));
}

/** Reads a short link's `c` parameter, or returns null when it is missing or invalid. */
export function decodeCake(code: string | null): SharedCake | null {
  if (!code) return null;
  try {
    const bytes = fromBase64url(code);
    let pos = 0;
    const take = (count: number) => {
      if (pos + count > bytes.length) throw new Error("Link is cut short");
      pos += count;
      return bytes.subarray(pos - count, pos);
    };
    const decode = (length: number) => new TextDecoder().decode(take(length));
    const text = () => (pos < bytes.length ? decode(take(1)[0]) : "");

    const [flags, high, low] = take(3);
    if (flags >> 6 !== 0) return null;
    const packed = (high << 8) | low;
    const flavor = packed >> 13;
    const candles = ((packed >> 9) & 15) + 1;
    const layers = ((packed >> 7) & 3) + 1;
    const topping = TOPPINGS[(packed >> 4) & 7];
    const song = SONGS[(packed >> 2) & 3];
    if (candles > MAX_CANDLES || !topping || !song) return null;

    let sponge, icing;
    if (flavor === 7) {
      sponge = colorFromBytes(take(3));
      icing = colorFromBytes(take(3));
    } else if (FLAVORS[flavor]) {
      ({ sponge, icing } = FLAVORS[flavor]);
    } else {
      return null;
    }
    const candle = flags & 2 ? colorFromBytes(take(3)) : DEFAULT_CONFIG.candle;
    const [photo, audio, voice] = MEDIA.map((_, i) =>
      flags & (4 << i) ? toBase64url(take(6)) : ""
    );

    let extras: Pick<CakeConfig, keyof typeof PLAIN> = PLAIN;
    if (flags & EXTRAS_FLAG) {
      const [styles, decorations] = take(2);
      const gift = GIFTS[styles & 7];
      const scene = SCENES[(styles >> 3) & 7];
      const candleStyle = CANDLE_STYLES[styles >> 6];
      if (!gift || !scene || !candleStyle) return null;
      const sender = decode(take(1)[0]).slice(0, MAX_SENDER);
      const [lengthHigh, lengthLow] = take(2);
      extras = {
        gift: gift.id,
        scene: scene.id,
        candleStyle: candleStyle.id,
        decorations: decorations & ((1 << DECORATIONS.length) - 1),
        sender,
        letter: decode((lengthHigh << 8) | lengthLow).slice(0, MAX_LETTER),
      };
    }
    const name = text();
    const message = text().slice(0, MAX_MESSAGE);

    return {
      shared: (flags & 1) === 1,
      name,
      config: {
        sponge,
        icing,
        candle,
        candles,
        layers,
        topping: topping.id,
        message,
        song: song.id,
        photo,
        audio,
        voice,
        ...extras,
      },
    };
  } catch {
    return null;
  }
}
