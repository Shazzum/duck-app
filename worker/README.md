# duck-helper

A tiny Cloudflare Worker that lets the Halowell Ducks app reword the morning briefing and explain the migration score with Claude, without putting an API key on the phone.

Nothing here is deployed yet. It needs Sam's say-so, because it uses two accounts:

- **Cloudflare** (free plan is enough) to run the Worker.
- **Anthropic API** (pay as you go). Each request is a few hundred words in and out, roughly a cent or two. A daily briefing plus a few explanations is well under a dollar a month. Set a monthly spend limit in the Anthropic Console.

## Set up

```sh
cd worker
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY   # from console.anthropic.com
npx wrangler secret put APP_CODE            # any phrase; type the same one into the app
npx wrangler deploy
```

Then in the app: Setup → AI helper → paste the `workers.dev` address and the access code.

## What it will and won't do

- It only answers `POST /v1/write` from `https://shazzum.github.io` with the right access code.
- The app sends the facts it already shows on screen. The prompt tells Claude to use only those facts and keep every number as given. The app labels the result as written by AI.
- It stores nothing.
