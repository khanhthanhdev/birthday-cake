// Uploads photos, songs and voice messages to the Worker, which stores them in R2.

export const mediaUrl = (id: string) => `/media/${id}`;

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_VOICE_MS = 30_000;

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let widget: Promise<string> | undefined;
let settle: { resolve: (token: string) => void; reject: (error: Error) => void } | undefined;

// One invisible Turnstile widget, loaded on the first upload. It only shows
// itself when Cloudflare wants the visitor to click a checkbox.
const loadTurnstile = () =>
  (widget ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onerror = () => {
      widget = undefined;
      reject(new Error("Could not load the human check. Try again."));
    };
    script.onload = () => {
      const container = document.createElement("div");
      container.className = "turnstile";
      document.body.append(container);
      resolve(
        window.turnstile!.render(container, {
          sitekey: SITE_KEY,
          execution: "execute",
          appearance: "interaction-only",
          callback: (token: string) => settle?.resolve(token),
          "error-callback": () => settle?.reject(new Error("Could not verify that you are human.")),
        })
      );
    };
    document.head.append(script);
  }));

// Each token works once, so every upload asks for a fresh one.
async function turnstileToken() {
  const id = await loadTurnstile();
  return new Promise<string>((resolve, reject) => {
    settle = { resolve, reject };
    window.turnstile!.reset(id);
    window.turnstile!.execute(id);
  });
}

/** Uploads a file and returns its ID for the share link. */
export async function uploadMedia(file: Blob): Promise<string> {
  const headers: Record<string, string> = { "content-type": file.type.split(";")[0] };
  if (SITE_KEY) headers["x-turnstile-token"] = await turnstileToken();
  const response = await fetch("/api/upload", { method: "POST", headers, body: file });
  const result = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!response.ok || !result.id) throw new Error(result.error ?? "Upload failed. Try again.");
  return result.id;
}

/** Scales a photo down to fit in `max` pixels and re-encodes it, so uploads stay small. */
export async function shrinkImage(file: File, max = 1024): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not read this photo. Try a JPEG or PNG.");
  }
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  // Older Safari cannot write WebP and falls back to PNG, so use JPEG there.
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("Could not read this photo. Try a JPEG or PNG.");
  return jpeg;
}
