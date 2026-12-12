import { useEffect, useRef, useState } from "react";
import {
  TbEye,
  TbMicrophone,
  TbPhoto,
  TbPlayerStopFilled,
  TbRefresh,
  TbUpload,
  TbX,
} from "react-icons/tb";
import { toast } from "react-toastify";
import {
  CANDLE_STYLES,
  DECORATIONS,
  DEFAULT_CONFIG,
  FLAVORS,
  GIFTS,
  hasDecoration,
  MAX_CANDLES,
  MAX_LAYERS,
  MAX_LETTER,
  MAX_MESSAGE,
  MAX_SENDER,
  SCENES,
  SONGS,
  toggleDecoration,
  TOPPINGS,
} from "../../cake";
import type { CakeConfig } from "../../cake";
import { MAX_AUDIO_BYTES, MAX_VOICE_MS, mediaUrl, shrinkImage, uploadMedia } from "../../media";

interface CustomizePanelProps {
  config: CakeConfig;
  /** Applies changes to the latest cake, so slow uploads do not undo newer edits. */
  onChange: (changes: Partial<CakeConfig>) => void;
  /** Shows the gift the way the recipient will get it. */
  onPreview: () => void;
  onClose: () => void;
}

type MediaKey = "photo" | "audio" | "voice";

// Sections stay mounted when their tab is hidden, so an upload or a recording
// carries on while the sender looks at another tab.
const TABS = [
  { id: "cake", label: "Cake" },
  { id: "gift", label: "Gift" },
  { id: "scene", label: "Scene" },
  { id: "sound", label: "Sound" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const CustomizePanel = ({ config, onChange, onPreview, onClose }: CustomizePanelProps) => {
  const [tab, setTab] = useState<Tab>("cake");
  const [uploading, setUploading] = useState<MediaKey | null>(null);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);

  const upload = async (key: MediaKey, prepare: () => Promise<Blob>) => {
    setUploading(key);
    try {
      const id = await uploadMedia(await prepare());
      onChange({ [key]: id });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed. Try again.");
    } finally {
      setUploading(null);
    }
  };

  const pickPhoto = (file: File | undefined) => {
    if (file) void upload("photo", () => shrinkImage(file));
  };

  const pickAudio = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) {
      toast.error("Songs must be under 10 MB.");
      return;
    }
    void upload("audio", async () => file);
  };

  const startRecording = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Allow microphone access to record a message.");
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const timer = setTimeout(() => recorder.stop(), MAX_VOICE_MS);
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      setRecording(false);
      void upload("voice", async () => new Blob(chunks, { type: recorder.mimeType }));
    };
    recorder.start();
    recorderRef.current = recorder;
    setRecording(true);
  };

  // Closing the panel mid-recording throws the recording away.
  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (!recorder) return;
      recorder.onstop = () => recorder.stream.getTracks().forEach((track) => track.stop());
      recorder.stop();
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <aside className="customize-panel" aria-label="Customize cake">
      <header>
        <h2>Customize cake</h2>
        <div className="customize-row">
          <button
            className="icon"
            title="Reset"
            aria-label="Reset"
            onClick={() => onChange(DEFAULT_CONFIG)}
          >
            <TbRefresh />
          </button>
          <button className="icon" title="Close" aria-label="Close" onClick={onClose}>
            <TbX />
          </button>
        </div>
      </header>

      <div className="customize-tabs" role="tablist">
        {TABS.map(({ id, label }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <section hidden={tab !== "cake"}>
        <h3>Flavor</h3>
        <div className="customize-row">
          {FLAVORS.map((flavor) => (
            <button
              key={flavor.label}
              className="chip"
              aria-pressed={config.sponge === flavor.sponge && config.icing === flavor.icing}
              onClick={() => onChange({ sponge: flavor.sponge, icing: flavor.icing })}
            >
              <span
                className="swatch"
                style={{
                  background: `linear-gradient(${flavor.icing} 50%, ${flavor.sponge} 50%)`,
                }}
              />
              {flavor.label}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Colors</h3>
        <div className="customize-row">
          {(["sponge", "icing", "candle"] as const).map((key) => (
            <label key={key} className="color-field">
              <input
                type="color"
                value={config[key]}
                onChange={(e) => onChange({ [key]: e.target.value })}
              />
              {key[0].toUpperCase() + key.slice(1)}
            </label>
          ))}
        </div>
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Candles: {config.candles}</h3>
        <div className="customize-row">
          <input
            type="range"
            min={1}
            max={MAX_CANDLES}
            value={config.candles}
            aria-label="Candles"
            onChange={(e) => onChange({ candles: Number(e.target.value) })}
          />
        </div>
        <div className="customize-row">
          {CANDLE_STYLES.map((style) => (
            <button
              key={style.id}
              className="chip"
              aria-pressed={config.candleStyle === style.id}
              onClick={() => onChange({ candleStyle: style.id })}
            >
              {style.label}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Layers</h3>
        <div className="customize-row">
          {Array.from({ length: MAX_LAYERS }, (_, i) => i + 1).map((layers) => (
            <button
              key={layers}
              className="chip"
              aria-pressed={config.layers === layers}
              onClick={() => onChange({ layers })}
            >
              {layers}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Topping</h3>
        <div className="customize-row">
          {TOPPINGS.map((topping) => (
            <button
              key={topping.id}
              className="chip"
              aria-pressed={config.topping === topping.id}
              onClick={() => onChange({ topping: topping.id })}
            >
              {topping.label}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Message on cake</h3>
        <input
          type="text"
          value={config.message}
          maxLength={MAX_MESSAGE}
          placeholder="Happy 25th!"
          aria-label="Message on cake"
          onChange={(e) => onChange({ message: e.target.value })}
        />
      </section>

      <section hidden={tab !== "cake"}>
        <h3>Photo on cake</h3>
        <div className="customize-row">
          {config.photo && <img className="thumb" src={mediaUrl(config.photo)} alt="" />}
          <button
            className="chip"
            disabled={uploading !== null}
            onClick={() => photoInput.current?.click()}
          >
            <TbPhoto />
            {uploading === "photo" ? "Uploading…" : config.photo ? "Change" : "Add photo"}
          </button>
          {config.photo && (
            <button className="chip" onClick={() => onChange({ photo: "" })}>
              Remove
            </button>
          )}
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              pickPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      <section hidden={tab !== "gift"}>
        <h3>Wrapping</h3>
        <p className="customize-hint">
          What they open to find the cake. It takes your candle and icing colors.
        </p>
        <div className="customize-row">
          {GIFTS.map((gift) => (
            <button
              key={gift.id}
              className="chip"
              aria-pressed={config.gift === gift.id}
              onClick={() => onChange({ gift: gift.id })}
            >
              {gift.label}
            </button>
          ))}
        </div>
      </section>

      {/* A note needs a wrapping to go in. */}
      <section hidden={tab !== "gift" || config.gift === "none"}>
        <h3>From</h3>
        <input
          type="text"
          value={config.sender}
          maxLength={MAX_SENDER}
          placeholder="Your name"
          aria-label="From"
          onChange={(e) => onChange({ sender: e.target.value })}
        />
      </section>

      <section hidden={tab !== "gift" || config.gift === "none"}>
        <h3>
          Note inside
          <span>
            {config.letter.length}/{MAX_LETTER}
          </span>
        </h3>
        <textarea
          rows={5}
          value={config.letter}
          maxLength={MAX_LETTER}
          placeholder="A few words for them to read when they open it"
          aria-label="Note inside"
          onChange={(e) => onChange({ letter: e.target.value })}
        />
      </section>

      <section hidden={tab !== "gift" || config.gift === "none"}>
        <div className="customize-row">
          <button className="chip" onClick={onPreview}>
            <TbEye />
            Preview as they see it
          </button>
        </div>
      </section>

      <section hidden={tab !== "scene"}>
        <h3>Backdrop</h3>
        <div className="customize-row">
          {SCENES.map((scene) => (
            <button
              key={scene.id}
              className="chip"
              aria-pressed={config.scene === scene.id}
              onClick={() => onChange({ scene: scene.id })}
            >
              <span className={`swatch scene-${scene.id}`} />
              {scene.label}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "scene"}>
        <h3>Decorations</h3>
        <div className="customize-row">
          {DECORATIONS.map((decoration) => (
            <button
              key={decoration.id}
              className="chip"
              aria-pressed={hasDecoration(config, decoration.id)}
              onClick={() => onChange({ decorations: toggleDecoration(config, decoration.id) })}
            >
              {decoration.label}
            </button>
          ))}
        </div>
      </section>

      <section hidden={tab !== "sound"}>
        <h3>Song</h3>
        <div className="customize-row">
          {SONGS.map((song) => (
            <button
              key={song.id}
              className="chip"
              aria-pressed={!config.audio && config.song === song.id}
              onClick={() => onChange({ song: song.id, audio: "" })}
            >
              {song.label}
            </button>
          ))}
          {config.audio && (
            <button className="chip" aria-pressed>
              Your song
            </button>
          )}
          <button
            className="chip"
            disabled={uploading !== null}
            onClick={() => audioInput.current?.click()}
          >
            <TbUpload />
            {uploading === "audio" ? "Uploading…" : "Upload"}
          </button>
          <input
            ref={audioInput}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              pickAudio(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      <section hidden={tab !== "sound"}>
        <h3>Voice message</h3>
        <p className="customize-hint">Plays when the candles are blown out. Up to 30 seconds.</p>
        {config.voice && !recording && (
          <audio className="voice-preview" src={mediaUrl(config.voice)} controls />
        )}
        <div className="customize-row">
          {recording ? (
            <button className="chip" aria-pressed onClick={() => recorderRef.current?.stop()}>
              <TbPlayerStopFilled />
              Stop recording
            </button>
          ) : (
            <button
              className="chip"
              disabled={uploading !== null}
              onClick={() => void startRecording()}
            >
              <TbMicrophone />
              {uploading === "voice" ? "Uploading…" : config.voice ? "Record again" : "Record"}
            </button>
          )}
          {config.voice && !recording && (
            <button className="chip" onClick={() => onChange({ voice: "" })}>
              Remove
            </button>
          )}
        </div>
      </section>
    </aside>
  );
};
