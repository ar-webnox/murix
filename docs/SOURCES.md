# MURIX sources, limits and licensing

| Source | Key | Free limits / licensing |
|---|---|---|
| Spotify oEmbed | none | Public embed endpoint. Title + artwork only. Metadata display only; no audio is ever requested. |
| Spotify Web API (optional) | free client id/secret (server env) | Adds artist/duration. Subject to Spotify Developer Terms; metadata only. |
| Openverse | none | Aggregated CC-licensed audio. Anonymous use is rate limited by Openverse; results are cached 30 min at the CDN. |
| Internet Archive | none | Only items with a Creative Commons / public-domain license URL. Files vary in quality; verified before shown. |
| Jamendo (optional) | free `JAMENDO_CLIENT_ID` | CC-licensed. Free API keys are for non-commercial use; only tracks flagged downloadable are used. |

Every shown file is checked (HEAD/Range request, audio content-type, allowlisted host) within the request. Show license + attribution to users.
Abuse protection is a best-effort in-memory limiter per serverless instance; Step 3 hardens it. Vercel Hobby: functions use `maxDuration = 10` and an 8.5 s internal budget.

Downloads (Step 3): the browser fetches files directly; if CORS blocks that, `/api/audio` streams the file only when it carries a valid signature from MURIX's own search/resolve response. See docs/DEPLOY.md.
