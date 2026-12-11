import { useEffect, useRef, useState } from "react";
import { TbMicrophone, TbPhoto, TbPlayerStopFilled, TbRefresh, TbUpload, TbX } from "react-icons/tb";
import { toast } from "react-toastify";
import {
  DEFAULT_CONFIG,
  FLAVORS,
  MAX_CANDLES,
  MAX_LAYERS,
  MAX_MESSAGE,
  SONGS,
  TOPPINGS,
} from "../../cake";
import type { CakeConfig } from "../../cake";
import { MAX_AUDIO_BYTES, MAX_VOICE_MS, mediaUrl, shrinkImage, uploadMedia } from "../../media";

interface CustomizePanelProps {
  config: CakeConfig;
  /** Applies changes to the latest cake, so slow uploads do not undo newer edits. */
  onChange: (changes: Partial<CakeConfig>) => void;
  onClose: () => void;
}

type MediaKey = "photo" | "audio" | "voice";

export const CustomizePanel = ({ config, onChange, onClose }: CustomizePanelProps) => {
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

      <section>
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

      <section>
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

      <section>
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
      </section>

      <section>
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

      <section>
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

      <section>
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

      <section>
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

      <section>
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

      <section>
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
