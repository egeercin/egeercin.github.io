# egeercin.space

My personal website: https://egeercin.space (https://egeercin.github.io forwards there)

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
| `lib/arsenal.ts` | The private `/arsenal` parts list: login, edits and backups |
| `lib/assistant.ts` | The site chat and the arsenal assistant |
| `worker/` | The Cloudflare Worker behind both, deployed separately. See `worker/README.md` |
| `public/` | Images and the CV |

## Deployment

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).
The previous Jekyll site is kept on the `master` branch.
