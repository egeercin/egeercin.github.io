# egeercin-ai

The AI behind the site's chat and the arsenal assistant: a Cloudflare Worker
that calls Gemma 4 on Workers AI. The site is static, so this is the only part
of it that runs on a server.

## Limits (`src/config.ts`)

| Limit | Value |
|---|---|
| Public chat, per browser tab | 5 messages |
| Public chat, per network per day | 25 messages |
| Everything together, per day | 175 messages |
| Shared free allowance | stops at 7,000 of the account's 10,000 units a day |

Days start at 00:00 UTC. Unanswered messages aren't counted. The arsenal
assistant skips the first two limits, because it needs the access code.

The free allowance belongs to the Cloudflare account, so skuleion uses it too.
Skuleion keeps the one count (`server/allowance.ts` in that repo). This Worker
asks it before every call, and doesn't call the model if it says no or can't be
reached. The last 3,000 units are kept for the game.

The public chat knows only what is in `lib/data.ts`. Redeploy after editing that
file, or it keeps answering from the old version.

## Run and deploy

```bash
npm install
npm test && npm run typecheck
npx cf deploy --dry-run
npx cf deploy --secrets-file .env.launch
```

`.env.launch` (ignored by git) holds `ARSENAL_CODE=...`, the access code for the
arsenal assistant. For local runs put the same line in `.env.local`, start
skuleion with `npm run dev`, then `npm run dev` here, and start the site with
`NEXT_PUBLIC_AI_URL=http://127.0.0.1:8788`. Local runs call the real model.

Skuleion must be deployed first, with `reserveModel` in its `GameServer`.
