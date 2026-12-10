# MURIX sources, limits and licensing

| Source | Key | Free limits / licensing |
|---|---|---|
| Spotify oEmbed | none | Official public endpoint (also accepts `spotify.link` short links). Documented response: title, thumbnail and embed HTML, **no artist**. No audio is ever requested. |
| Spotify Web API (optional) | `SPOTIFY_CLIENT_ID` + `SPOTIFY_CLIENT_SECRET` | Adds artist/duration via `GET /v1/tracks/{id}`. Since Feb 2026 Development Mode apps need an owner with Spotify Premium and are meant for non-commercial personal use. Subject to Spotify Developer Terms; metadata only. |
| Openverse | none | Aggregated CC-licensed audio. Anonymous use is rate limited by Openverse; results are cached 30 min at the CDN. |
| Internet Archive | none | Only items with a Creative Commons / public-domain license URL. Files vary in quality; verified before shown. |
| Jamendo (optional) | `JAMENDO_CLIENT_ID` from devportal.jamendo.com | CC-licensed (often NC/ND). Free API keys are for non-commercial use; only tracks with `audiodownload_allowed` are used. A bad key makes Jamendo answer HTTP 200 with a failure envelope, which MURIX reports as `JAMENDO_AUTH`. |

Every shown file is checked (HEAD/Range request, audio content-type, allowlisted host) within the request. Show license + attribution to users.
Abuse protection is a best-effort in-memory limiter per serverless instance; Step 3 hardens it. Vercel Hobby: functions use `maxDuration = 10` and an 8.5 s internal budget.

Downloads (Step 3): the browser fetches files directly; if CORS blocks that, `/api/audio` streams the file only when it carries a valid signature from MURIX's own search/resolve response. See docs/DEPLOY.md.
