# egeercin-ai

The part of the site that needs a server: the chat, and the arsenal's parts list
and assistant. A Cloudflare Worker that calls Gemma 4 on Workers AI.

## Arsenal passwords

| Password | Can do |
|---|---|
| `ADMIN_PASSWORD` | search, ask, add, edit, delete, import, export |
| `VIEWER_PASSWORD` | search and ask |

The Worker checks the password on every request, so a viewer can't edit by
going around the page. The list is stored in the `Arsenal` Durable Object.
Deleting that object or the Worker deletes the list, so export a backup now and
then. After 20 wrong passwords in a day, a network is shut out until 00:00 UTC.

To change a password, edit `.env.launch` and deploy again.

## Limits (`src/config.ts`)

| Limit | Value |
|---|---|
| Public chat, per browser tab | 5 messages |
| Public chat and arsenal viewers, per network per day | 25 messages |
| Everything together, per day | 175 messages |
| Shared free allowance | stops at 7,000 of the account's 10,000 units a day |

Days start at 00:00 UTC. Unanswered messages aren't counted. The arsenal
admin only has the overall limit.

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

`.env.launch` (ignored by git) holds the two passwords, one per line. Write a `$`
in a value as `\$`. For local runs put passwords in `.env.local`, start
skuleion with `npm run dev`, then `npm run dev` here, and start the site with
`NEXT_PUBLIC_AI_URL=http://127.0.0.1:8788`. Local runs call the real model.

Skuleion must be deployed first, with `reserveModel` in its `GameServer`.
