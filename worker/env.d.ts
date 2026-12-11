// A secret, set with `npx wrangler secret put TURNSTILE_SECRET_KEY`. Without
// it the Worker skips the human check, as in local development.
interface Env {
  TURNSTILE_SECRET_KEY?: string;
}
