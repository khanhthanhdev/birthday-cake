# Birthday Cake

A birthday card you send as a link. The sender designs a cake, decorates the room, adds a photo, a song or a voice message, wraps it all as a gift with a note inside, and shares the link. The recipient opens the gift (a box, a card, an envelope, a balloon, a music box or a fireworks rocket, each a three.js scene loaded on demand), then blows the candles out into the microphone.

The app is a static React site served by a Cloudflare Worker. The Worker also stores uploaded photos, songs and voice messages in Cloudflare R2.

## Develop

```sh
npm install
npm run dev
```

`npm run dev` runs the Worker and a local R2 bucket inside Vite, so uploads work offline. Local files live in `.wrangler/`.

After changing `wrangler.jsonc`, regenerate the Worker's types with `npm run cf-typegen`.

## Share links

A link carries the whole cake in its `c` parameter, packed into a few bytes and written in base64url. Uploaded files appear in it as 6-byte IDs. [`src/cake.ts`](src/cake.ts) documents the format. Links from before short links, with `name`, `sponge` and similar parameters, still open.

## Set up Cloudflare (once)

1. Create the bucket, and expire uploads after 60 days so storage stays small:

   ```sh
   npx wrangler login
   npx wrangler r2 bucket create birthday-cake-media
   npx wrangler r2 bucket lifecycle add birthday-cake-media expire-media --expire-days 60
   ```

2. Turn on the human check for uploads. In the Cloudflare dashboard, open Turnstile, add a widget for your domain in "Invisible" or "Managed" mode, then:
   - store its secret key in the Worker: `npx wrangler secret put TURNSTILE_SECRET_KEY`
   - add its site key as a GitHub Actions variable named `TURNSTILE_SITE_KEY`

   Without these, uploads work but skip the check.

3. For deploys from GitHub, add these repository secrets:
   - `CLOUDFLARE_API_TOKEN`, a token made from the "Edit Cloudflare Workers" template
   - `CLOUDFLARE_ACCOUNT_ID`

## Deploy

The app is served at `cake4you.<account subdomain>.workers.dev`, after the Worker's name in `wrangler.jsonc`. Pushing a tag deploys to production through `.github/workflows/deploy.yml`. To deploy from your machine instead:

```sh
VITE_TURNSTILE_SITE_KEY=<site key> npm run deploy
```

Uploads are limited to 10 a minute per visitor, 5 MB per photo and 10 MB per song or voice message.
