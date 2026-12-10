# Deploying MURIX (free, Vercel Hobby)

## 1. Deploy
1. Push the repo to GitHub and import it at vercel.com/new (Hobby plan, framework: Next.js, no build settings to change).
2. Add the environment variables below, then **redeploy** (step 3).

## 2. Environment variables
| Variable | Needed? | What it does | Where to get it |
|---|---|---|---|
| `MURIX_SIGNING_SECRET` | **Required** (production) | Signs download links so the `/api/audio` fallback proxy only serves files MURIX verified. Must be 16+ characters. **Unrelated to Spotify detection.** | Make one: `openssl rand -base64 32` |
| `SPOTIFY_CLIENT_ID` + `SPOTIFY_CLIENT_SECRET` | Optional (set both or neither) | Adds **artist and duration** to Spotify links. Without them MURIX uses Spotify's public oEmbed, which returns only title + artwork, so matches max out at "possible". | developer.spotify.com/dashboard (steps below) |
| `JAMENDO_CLIENT_ID` | Optional | Turns on the Jamendo catalog. | devportal.jamendo.com |

Spotify links are **detected and read without any of these keys**. Keys only improve matching.

### Add them in Vercel
Project → **Settings → Environment Variables** → for each variable: enter the name and value (no quotes, no spaces), tick **Production** (and **Preview** if you test previews), consider marking secrets **Sensitive**, click **Save**.

### Get Spotify credentials (optional)
1. Sign in at https://developer.spotify.com/dashboard. **The account that owns the app needs an active Spotify Premium subscription**: Spotify requires this for all Development Mode apps (announced Feb 6, 2026). If Premium lapses the app stops working.
2. **Create app** → under *Which API/SDKs are you planning to use?* tick **Web API**. The form asks for a Redirect URI; MURIX's Client Credentials flow never uses it, so any valid HTTPS URI is fine.
3. Open the app → **Settings** → copy **Client ID** and **View client secret** → copy it.

MURIX calls only `POST accounts.spotify.com/api/token` and `GET api.spotify.com/v1/tracks/{id}` (the single-track endpoint Spotify kept when it removed the batch `GET /tracks`). It never requests audio, previews or streams.

### Get a Jamendo Client ID (optional)
Create an account and an application at https://devportal.jamendo.com and copy its Client ID. Free keys are for non-commercial use and many Jamendo tracks are CC BY-NC(-ND): MURIX shows the license and saves ND tracks untouched.

## 3. Redeploy (do not skip)
Vercel applies environment variables **only to new deployments**. After adding or changing any variable: Deployments → ⋯ on the latest → **Redeploy** (or push a commit).

## 4. Verify (30 seconds)
Open `https://YOUR-DOMAIN/api/status?live=1`. It calls Spotify, Jamendo and the catalogs **from your Vercel deployment** and reports each as PASS / FAIL / SKIP. It never prints secrets. (`/api/status` without `?live=1` only checks that variables are present.) From a terminal: `npm run check:env -- "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b"` runs the same checks with your local `.env.local`.

| Result | Meaning and fix |
|---|---|
| `spotify-oembed` FAIL `SPOTIFY_UNAVAILABLE` | Your deployment can't reach Spotify's public link service. Retry; if persistent check Vercel status. |
| `spotify-api` FAIL `SPOTIFY_AUTH` | Client ID/Secret wrong (`invalid_client`). Re-copy both, no spaces/quotes, redeploy. |
| `spotify-api` FAIL `SPOTIFY_FORBIDDEN` | Spotify refused the request (HTTP 403). Most likely the app owner has no active Premium (Development Mode rule). Renew Premium or delete both Spotify variables and use oEmbed only. |
| `spotify-api` FAIL `SPOTIFY_RATE_LIMIT` | Development Mode quota exceeded. Wait or remove the variables. |
| `jamendo` FAIL `JAMENDO_AUTH` | Jamendo rejected the Client ID (it answers HTTP 200 with a failure message). Re-copy from devportal.jamendo.com. |
| `signing-config` FAIL `MISSING` / `TOO_SHORT` | Set `MURIX_SIGNING_SECRET` (16+ chars) and redeploy. |
| Everything PASS but behaviour unchanged | You didn't redeploy or set the variable only for Production while testing a Preview URL. Check `deployment.env` and `commit` in the `/api/status` response. |

## 5. Spotify limits and policy (read this)
- **Premium requirement and limits.** Development Mode is, in Spotify's words, for "learning, experimentation and personal projects for non-commercial use by individual developers" (Feb 6, 2026 announcement). Quotas and rules change; review Spotify's current Developer Terms before running a public site on a Development Mode app. A public MURIX does not need the keys: it works with oEmbed alone.
- **Title-only without keys.** Spotify's documented oEmbed response has `title` and `thumbnail_url` but no artist, so without keys MURIX cannot confirm an exact match and labels results "possible".
- **No audio from Spotify, ever.** Spotify is used only to identify a track. Downloads come exclusively from verified Creative Commons / public-domain catalogs.
- Short links (`spotify.link/…`) are resolved through Spotify's documented oEmbed support for them.

## 6. How it fits Hobby limits
| Concern | Design |
|---|---|
| Function time | `/api/resolve`, `/api/search`, `/api/status`: `maxDuration = 10` with an 8.5 s budget. `/api/audio`: `maxDuration = 60`, only a fallback. |
| Bandwidth (100 GB/mo) | Downloads, MP3 conversion and tagging run in the visitor's browser. The proxy is used only when a source blocks direct access; files are capped (30 MB audio, 1.5 MB artwork) and never stored or cached. |
| CPU | No server-side encoding. MP3 encoding (lamejs) loads on demand in the browser. |
| Caching | `/api/resolve` and `/api/search` use `s-maxage` CDN caching plus an in-memory cache. Results where Spotify's Web API failed are cached for only 60 s. |
| Abuse | Per-instance rate limits, host allowlists, signed 48 h download links, size caps, strict CSP. |

## 7. Licensing behaviour
- Files whose license forbids changes (ND) or is unclear are saved **byte-for-byte unchanged** (no conversion, no tags).
- Other CC / public-domain files may be converted to MP3 and tagged (title, artist, license, source, cover art from the *source track*). Spotify artwork is never embedded.
- Show the license and attribution for every saved file (MURIX writes them into the ID3 comment and copyright tags).

## 8. Pre-launch checklist
`npm run lint` · `npm test` · `npm run build` · set `MURIX_SIGNING_SECRET` · redeploy · open `/api/status?live=1` and confirm no FAIL · try three real Spotify links (one pasted from a phone's share sheet).

## Upgrading from MUSIO
Favorites, history, downloads list and preferences saved under the old `musio:` keys are read automatically and re-saved as `murix:`; no action is needed. `MUSIO_SIGNING_SECRET` is still honoured. Dark (Graphite) is the default theme for new visitors; existing saved theme choices are respected.
