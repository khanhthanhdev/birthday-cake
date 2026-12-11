// Short links store positions in FLAVORS, TOPPINGS and SONGS, so only append
// to these lists; reordering or removing entries changes old links.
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
] as const;
export type Topping = (typeof TOPPINGS)[number]["id"];

export const SONGS = [
  { id: "party", label: "Party", src: "/assets/hbd2.mp3" },
  { id: "music-box", label: "Music box", src: "/assets/hbd-music-box.mp3" },
  { id: "chiptune", label: "Chiptune", src: "/assets/hbd-chiptune.mp3" },
] as const;
export type Song = (typeof SONGS)[number]["id"];

export const MAX_CANDLES = 10;
export const MAX_LAYERS = 4;
export const MAX_MESSAGE = 20;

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
}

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
// Text fields carry a one-byte length, so they are cut to 255 bytes.
const textBytes = (text: string) => {
  let chars = [...text];
  while (utf8.encode(chars.join("")).length > 255) chars = chars.slice(0, -1);
  return Array.from(utf8.encode(chars.join("")));
};

/*
 * Short link format, the `c` parameter, in base64url:
 *
 *   byte 0      bits 6-7 format version (0), bit 4 voice, bit 3 audio,
 *               bit 2 photo, bit 1 custom candle color, bit 0 shared
 *   bytes 1-2   bits 13-15 flavor (7 = custom colors), 9-12 candles - 1,
 *               7-8 layers - 1, 4-6 topping, 2-3 song
 *   then        sponge and icing colors, 3 bytes each, if custom
 *               candle color, 3 bytes, if custom
 *               photo, audio and voice IDs, 6 bytes each, if present
 *               name and message, each a length byte and UTF-8 text;
 *               left out when empty at the end
 */
const MEDIA = ["photo", "audio", "voice"] as const;

export function encodeCake({ shared, name, config }: SharedCake): string {
  const flavor = FLAVORS.findIndex((f) => f.sponge === config.sponge && f.icing === config.icing);
  const customCandle = config.candle !== DEFAULT_CONFIG.candle;

  let flags = (shared ? 1 : 0) | (customCandle ? 2 : 0);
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
    const text = () =>
      pos < bytes.length ? new TextDecoder().decode(take(take(1)[0])) : "";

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
      },
    };
  } catch {
    return null;
  }
}
