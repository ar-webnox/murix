# Deploying MURIX (free, Vercel Hobby)

1. Push the repo to GitHub and import it at vercel.com/new (Hobby plan, framework: Next.js, no build settings to change).
2. Add environment variables (Project → Settings → Environment Variables):
   - `MURIX_SIGNING_SECRET` **(required)**: random string, e.g. `openssl rand -base64 32`. (Projects deployed before the rename can keep `MUSIO_SIGNING_SECRET`; it is still honoured.)
   - `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` (optional): adds artist + duration for better matching.
   - `JAMENDO_CLIENT_ID` (optional): enables Jamendo (free key, non-commercial use).
3. Deploy. No paid add-ons, databases or storage are used.

## How it fits Hobby limits
| Concern | Design |
|---|---|
| Function time | `/api/resolve`, `/api/search`: `maxDuration = 10` with an 8.5 s budget. `/api/audio`: `maxDuration = 60`, only used as a fallback. |
| Bandwidth (100 GB/mo) | Downloads, MP3 conversion and tagging run in the visitor's browser. The proxy is used only when a source blocks direct browser access; files are capped (30 MB audio, 1.5 MB artwork) and never stored or cached. |
| CPU | No FFmpeg or server-side encoding. MP3 encoding (lamejs) loads on demand in the browser. |
| Caching | `/api/resolve` and `/api/search` use `s-maxage` CDN caching plus an in-memory cache. |
| Abuse | Per-instance rate limits, host allowlists, signed 48 h download links, size caps, strict CSP. Limits are per serverless instance, so treat them as best-effort. |

## Licensing behaviour
- Files whose license forbids changes (ND) or is unclear are saved **byte-for-byte unchanged** (no conversion, no tags).
- Other CC / public-domain files may be converted to MP3 and tagged (title, artist, license, source, cover art from the *source track*). Spotify artwork is never embedded.
- Show the license and attribution for every saved file (MURIX writes them into the ID3 comment and copyright tags).

## Pre-launch checklist
`npm run lint` · `npm test` · `npm run build` · (optional, needs Playwright) `npm start` then `npm run test:e2e` · set `MURIX_SIGNING_SECRET` · try three real Spotify links after the first deploy.

## Upgrading from MUSIO
Favorites, history, downloads list and preferences saved under the old `musio:` keys are read automatically and re-saved as `murix:`; no action is needed. Dark (Graphite) is the default theme for new visitors; existing saved theme choices are respected.
