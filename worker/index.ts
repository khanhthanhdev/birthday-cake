// Stores and serves the photos, songs and voice messages people add to a
// cake. Everything else is the static app, served from the build output.

const MB = 1024 * 1024;
const LIMITS: Record<string, number> = {
  "image/jpeg": 5 * MB,
  "image/png": 5 * MB,
  "image/webp": 5 * MB,
  "audio/mpeg": 10 * MB,
  "audio/mp3": 10 * MB,
  "audio/mp4": 10 * MB,
  "audio/x-m4a": 10 * MB,
  "audio/aac": 10 * MB,
  "audio/ogg": 10 * MB,
  "audio/webm": 10 * MB,
  "audio/wav": 10 * MB,
  "audio/x-wav": 10 * MB,
};

// Six random bytes in base64url. Share links store these bytes directly.
const ID_PATTERN = /^\/media\/([A-Za-z0-9_-]{8})$/;

const error = (status: number, message: string) =>
  Response.json({ error: message }, { status });

const randomId = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(6))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

async function passesTurnstile(request: Request, secret: string) {
  const token = request.headers.get("x-turnstile-token");
  if (!token) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  form.append("remoteip", request.headers.get("cf-connecting-ip") ?? "");
  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body: form }
  );
  const result = await response.json<{ success: boolean }>();
  return result.success;
}

async function upload(request: Request, env: Env) {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const limit = LIMITS[type];
  if (!limit) return error(415, "Only photos and audio files can be added.");
  if (Number(request.headers.get("content-length")) > limit) {
    return error(413, `Files of this type must be under ${limit / MB} MB.`);
  }

  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const { success } = await env.UPLOAD_LIMITER.limit({ key: ip });
  if (!success) return error(429, "Too many uploads. Try again in a minute.");
  if (env.TURNSTILE_SECRET_KEY && !(await passesTurnstile(request, env.TURNSTILE_SECRET_KEY))) {
    return error(403, "Could not verify that you are human. Reload and try again.");
  }

  const body = await request.arrayBuffer();
  if (body.byteLength === 0) return error(400, "The file is empty.");
  if (body.byteLength > limit) return error(413, `Files of this type must be under ${limit / MB} MB.`);

  const id = randomId();
  await env.MEDIA.put(id, body, {
    httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
  });
  return Response.json({ id });
}

async function serve(request: Request, env: Env, id: string) {
  // Range requests let browsers, Safari above all, seek and stream audio.
  const object = await env.MEDIA.get(id, { range: request.headers, onlyIf: request.headers });
  if (!object) return error(404, "This file has expired or never existed.");

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  // Never let an uploaded file run as a page on our origin.
  headers.set("x-content-type-options", "nosniff");
  headers.set("content-security-policy", "default-src 'none'; sandbox");

  if (!("body" in object)) return new Response(null, { status: 304, headers });

  let status = 200;
  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (range && request.headers.has("range")) {
    const start = range.suffix !== undefined ? object.size - range.suffix : (range.offset ?? 0);
    const end = range.length !== undefined ? start + range.length - 1 : object.size - 1;
    headers.set("content-range", `bytes ${start}-${end}/${object.size}`);
    headers.set("content-length", String(end - start + 1));
    status = 206;
  } else {
    headers.set("content-length", String(object.size));
  }
  return new Response(request.method === "HEAD" ? null : object.body, { status, headers });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/upload") {
      return request.method === "POST" ? upload(request, env) : error(405, "Use POST.");
    }
    const media = ID_PATTERN.exec(pathname);
    if (media && (request.method === "GET" || request.method === "HEAD")) {
      return serve(request, env, media[1]);
    }
    return error(404, "Not found.");
  },
} satisfies ExportedHandler<Env>;
