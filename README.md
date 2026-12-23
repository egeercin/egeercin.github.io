# egeercin.github.io

My personal website: https://egeercin.github.io

Built with Next.js 16 (App Router), React 19 and Tailwind CSS 4, exported as a static site.

## Run it locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # static export to out/
```

## Where things are

| Path | What it holds |
|---|---|
| `lib/data.ts` | Projects, experience, skills, books and links |
| `app/` | Pages: home, work, project pages, about, contact |
| `app/globals.css` | Colours, type, layout and animation |
| `components/` | Shared pieces, such as the sidebar, project tiles and drawings |
| `lib/arsenal.ts` | Storage, encryption and sync for the unlisted `/arsenal` parts inventory |
| `lib/assistant.ts` | Calls to the AI behind the site chat and the arsenal assistant |
| `worker/` | The AI's Cloudflare Worker, deployed separately. See `worker/README.md` for its limits |
| `public/` | Images and the CV |

## Deployment

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).
The previous Jekyll site is kept on the `master` branch.
