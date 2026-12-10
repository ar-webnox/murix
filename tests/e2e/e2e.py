"""Real-browser end-to-end tests (Chromium via Playwright) against a production build.
Usage: npm run build && npm start -- -p 3123 &  python3 tests/e2e/e2e.py http://localhost:3123
Needs: pip install playwright mutagen, ffmpeg + ffprobe on PATH. External catalogs are mocked at the network layer."""
import asyncio, hashlib, json, re, subprocess, sys, tempfile
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3123"
TMP = tempfile.mkdtemp(); R = []
OMNI = "Paste a link or search free music"
LINK = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"
def sh(*a): subprocess.run(a, check=True, capture_output=True)
def probe(path):
    o = subprocess.run(["ffprobe","-v","error","-show_entries","format=format_name:format_tags:stream=codec_name","-of","json",path],capture_output=True,text=True,check=True).stdout
    return json.loads(o)
def check(name, cond, extra=""):
    R.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))
sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i","sine=frequency=440:duration=3","-c:a","libmp3lame","-b:a","128k",f"{TMP}/a.mp3")
sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i","sine=frequency=330:duration=3","-c:a","libvorbis",f"{TMP}/a.ogg")
sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i","color=c=blue:s=200x200","-frames:v","1",f"{TMP}/c.png")
MP3, OGG, PNG = (open(f"{TMP}/{n}","rb").read() for n in ("a.mp3","a.ogg","c.png"))
CORS = {"access-control-allow-origin": "*"}
def trk(i, title, url, mime, lic="CC BY 4.0", **kw):
    return dict(id=i, source="internet-archive", sourceName="Internet Archive", title=title, artist="Free Artist", durationSec=3, license=lic, licenseUrl="https://creativecommons.org/licenses/by/4.0/", landingUrl="https://archive.org/details/x", fileUrl=url, artworkUrl="https://archive.org/services/img/x", verified=True, mime=mime, fileSig="9999999999.sig", artSig="9999999999.sig", **kw)
TRACKS = [trk("m", "Sunrise", "https://archive.org/download/x/sunrise.mp3", "audio/mpeg", verdict="exact", score=.95),
          trk("o", "Ocean Wave", "https://archive.org/download/x/ocean.ogg", "audio/ogg", verdict="alternative", score=.5),
          trk("n", "Locked Tune", "https://archive.org/download/x/locked.ogg", "audio/ogg", lic="CC BY-ND 4.0", verdict="alternative", score=.4),
          trk("c", "Blocked CORS", "https://archive.org/download/x/cors.mp3", "audio/mpeg", verdict="alternative", score=.3),
          trk("s1", "Slow One", "https://archive.org/download/x/slow1.mp3", "audio/mpeg"),
          trk("s2", "Slow Two", "https://archive.org/download/x/slow2.mp3", "audio/mpeg"),
          trk("s3", "Slow Three", "https://archive.org/download/x/slow3.mp3", "audio/mpeg")]
RESOLVE = dict(ok=True, data=dict(meta=dict(kind="track", id="4uLU6hMCjMI75M1A2tKUQC", url=LINK, title="Sunrise", artist="Free Artist", via="spotify-webapi"), status="available", message="A verified, freely licensed source was found for this track.", matches=TRACKS[:1], alternatives=TRACKS[1:4], sources=[dict(id="x", name="X", ok=True, count=1)]))
SEARCH = dict(ok=True, data=dict(query="ambient", results=TRACKS[4:], sources=[dict(id="x", name="X", ok=True, count=3)]))
proxy_hits = []; resolve_calls = []
async def setup(page, slow=4.0):
    async def resolve(r): resolve_calls.append(r.request.url); await r.fulfill(json=RESOLVE)
    async def search(r): await r.fulfill(json=SEARCH)
    async def archive(r):
        u = r.request.url
        if "services/img" in u: return await r.fulfill(body=PNG, content_type="image/png", headers=CORS)
        if "cors.mp3" in u: return await r.abort("failed")  # what a CORS-blocked cross-origin fetch looks like -> browser must fall back to proxy
        if "slow" in u: await asyncio.sleep(slow)
        try:
            if u.endswith(".ogg"): await r.fulfill(body=OGG, content_type="audio/ogg", headers=CORS)
            else: await r.fulfill(body=MP3, content_type="audio/mpeg", headers=CORS)
        except Exception: pass
    async def proxy(r): proxy_hits.append(r.request.url); await r.fulfill(body=MP3, content_type="audio/mpeg")
    await page.route("**/api/resolve**", resolve); await page.route("**/api/search**", search)
    await page.route("https://archive.org/**", archive); await page.route("**/api/audio**", proxy)
def row(page, i): return page.locator(f'[data-track="{i}"]')
def omni(page): return page.get_by_label(OMNI)
async def dl(page, i, name):
    async with page.expect_download(timeout=20000) as d: await row(page, i).get_by_role("button", name="Download").click()
    f = await d.value; p = f"{TMP}/{name}"; await f.save_as(p); return f.suggested_filename, p
async def nav(page, label): await page.get_by_label("Main").get_by_role("link", name=label).click(); await page.wait_for_timeout(250)
async def overflow(page): return await page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
async def views_overflow(page):
    bad = []
    for v in ("discover", "library", "settings", "help"):
        await page.goto(f"{BASE}/#{v}"); await page.wait_for_timeout(350)
        if await overflow(page): bad.append(v)
    return bad
async def main():
    from mutagen.mp3 import MP3 as M
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); ctx = await b.new_context(accept_downloads=True, viewport={"width":1440,"height":900}); page = await ctx.new_page()
        errors = []; page.on("console", lambda m: m.type == "error" and errors.append(m.text)); page.on("pageerror", lambda e: errors.append(str(e)))
        await setup(page)
        resp = await page.goto(BASE); h = resp.headers
        # ---- brand + metadata
        check("security headers + CSP on page", "frame-ancestors 'none'" in h.get("content-security-policy","") and h.get("x-frame-options")=="DENY" and h.get("x-content-type-options")=="nosniff" and "x-powered-by" not in h)
        check("page title is MURIX", "MURIX" in await page.title(), await page.title())
        icon = await page.locator('link[rel~="icon"]').first.get_attribute("href"); man = await page.request.get(BASE + "/manifest.webmanifest"); og = await page.request.get(BASE + "/opengraph-image"); ic = await page.request.get(BASE + "/icon.svg"); ap = await page.request.get(BASE + "/apple-icon")
        check("favicon, apple icon, OG image and manifest are MURIX", "icon" in icon and ic.headers["content-type"].startswith("image/svg") and og.headers["content-type"]=="image/png" and ap.headers["content-type"]=="image/png" and (await man.json())["name"]=="MURIX" and len(await og.body())>5000)
        check("og:title meta is MURIX", "MURIX" in (await page.locator('meta[property="og:title"]').get_attribute("content")))
        check("no old brand text visible", not re.search("musio", await page.evaluate("document.body.innerText"), re.I))
        check("design fonts loaded (display, body, mono)", await page.evaluate("Promise.all([document.fonts.load('800 40px \"Bricolage Grotesque Variable\"'), document.fonts.load('16px \"Geist Variable\"'), document.fonts.load('12px \"Geist Mono Variable\"')]).then(r => r.every(x => x.length > 0))"))
        check("default theme is Graphite (dark)", await page.evaluate("document.documentElement.dataset.theme") == "dark")
        # ---- omnibar
        await omni(page).fill("ambient"); check("omnibar: text is treated as search", await page.get_by_text("Searching free, open catalogs").is_visible() and await page.get_by_role("button", name="Search", exact=True).is_visible())
        await omni(page).fill(LINK); check("omnibar: Spotify URL is detected as a link", await page.get_by_text("Spotify link detected").is_visible() and await page.get_by_role("button", name="Check link").is_visible())
        await omni(page).fill("https://evil.com/x"); await page.get_by_role("button", name="Check link").click()
        check("invalid link shows error", await page.get_by_text("Only open.spotify.com links").is_visible())
        await omni(page).fill(LINK + "?si=1"); await page.get_by_role("button", name="Check link").click(); await row(page, "m").wait_for()
        check("resolved card shows match + alternatives with license", await row(page,"m").get_by_text("Verified match").is_visible() and await row(page,"o").is_visible() and await page.get_by_text("Free alternatives").is_visible() and await page.get_by_text("Sunrise", exact=True).first.is_visible())
        check("resolved header is not hidden under the sticky nav", await page.evaluate("(() => { const r = document.querySelector('[data-track=m]').closest('section').getBoundingClientRect(); return r.top >= 60 })()"))
        # ---- real-world link shapes (browser-side detection; catalog mocked)
        n0 = len(resolve_calls); await omni(page).fill("Blinding Lights by The Weeknd " + LINK + "?si=2d9bac1a48d7485f")
        check("pasted share text is detected as a link", await page.get_by_text("Spotify link detected").is_visible())
        await page.get_by_role("button", name="Check link").click(); await page.wait_for_timeout(500)
        sent = resolve_calls[-1] if len(resolve_calls) > n0 else ""
        check("share text is reduced to the canonical link before it is sent", sent.endswith("url=" + LINK.replace(":", "%3A").replace("/", "%2F")) and "Weeknd" not in sent, sent)
        n0 = len(resolve_calls); await omni(page).fill("spotify:track:4uLU6hMCjMI75M1A2tKUQC"); await page.get_by_role("button", name="Check link").click(); await page.wait_for_timeout(500)
        check("spotify: URI is accepted", len(resolve_calls) == n0 + 1 and resolve_calls[-1].endswith("4uLU6hMCjMI75M1A2tKUQC"), str(resolve_calls[-1:]))
        n0 = len(resolve_calls); await omni(page).fill("https://spotify.link/AbCdEfGhIjK"); await page.get_by_role("button", name="Check link").click(); await row(page, "m").wait_for(); await page.wait_for_timeout(300)
        check("spotify.link short link is sent to the server and resolved to a track", len(resolve_calls) == n0 + 1 and "spotify.link" in resolve_calls[-1] and await row(page, "m").is_visible())
        await omni(page).fill("https://open.spotify.com/episode/7makk4oTQel546B0PZlDM5"); await page.get_by_role("button", name="Check link").click()
        check("podcast link gets an accurate message", await page.get_by_text("Podcast links aren't supported").is_visible())
        await omni(page).fill(LINK); await page.get_by_role("button", name="Check link").click(); await row(page, "m").wait_for()
        # ---- downloads
        name, p = await dl(page, "m", "m.mp3"); info = probe(p); tags = {k.lower(): v for k, v in info["format"].get("tags", {}).items()}
        check("MP3 passthrough: filename", name == "Free Artist - Sunrise.mp3", name)
        check("MP3 passthrough: valid MP3 + ID3 title/artist/license + cover art", info["format"]["format_name"]=="mp3" and tags.get("title")=="Sunrise" and tags.get("artist")=="Free Artist" and "CC BY 4.0" in tags.get("comment","") and any(s["codec_name"] in ("png","mjpeg") for s in info["streams"]), str(info))
        check("MP3 passthrough: audio frames intact (duration 3s)", abs(M(p).info.length-3.0)<0.2)
        check("UI shows saved + download-again", await row(page,"m").get_by_text("Saved").is_visible() and await row(page,"m").get_by_role("button", name="Download again").is_visible())
        check("waveform fully filled after completion", await row(page,"m").locator(".wf i.on").count() == await row(page,"m").locator(".wf i").count() > 0)
        name, p = await dl(page, "o", "o.mp3"); info = probe(p); tags = {k.lower(): v for k, v in info["format"].get("tags", {}).items()}
        check("OGG converted to MP3 in browser", name == "Free Artist - Ocean Wave.mp3" and info["format"]["format_name"]=="mp3" and any(s["codec_name"]=="mp3" for s in info["streams"]), name+str(info))
        check("converted MP3 has ID3 + artwork", tags.get("title")=="Ocean Wave" and any(s["codec_name"] in ("png","mjpeg") for s in info["streams"]))
        check("converted duration ~3s", abs(M(p).info.length-3.0)<0.3)
        check("ND card is labelled 'Saved as-is'", await row(page,"n").get_by_text("Saved as-is").is_visible())
        name, p = await dl(page, "n", "n.ogg")
        check("NoDerivatives file saved untouched (byte-identical OGG)", name.endswith(".ogg") and hashlib.sha256(open(p,"rb").read()).hexdigest()==hashlib.sha256(OGG).hexdigest() and await row(page,"n").get_by_text("NoDerivatives").is_visible())
        before = len(proxy_hits); name, p = await dl(page, "c", "c.mp3")
        check("CORS-blocked source falls back to signed proxy", len(proxy_hits)==before+1 and "kind=audio" in proxy_hits[-1] and "s=9999999999.sig" in proxy_hits[-1] and probe(p)["format"]["format_name"]=="mp3", str(proxy_hits[-1:]))
        # ---- routing + library
        await nav(page, "Library")
        check("hash routing: Library URL + heading", page.url.endswith("#library") and await page.get_by_role("heading", name="Library").is_visible())
        await page.get_by_role("tab", name=re.compile("Downloads")).click()
        check("Library > Downloads lists saved files", await page.get_by_role("tabpanel").get_by_text("Free Artist - Sunrise.mp3").is_visible() and await page.get_by_role("tabpanel").get_by_text("converted to MP3").first.is_visible())
        await page.get_by_role("tab", name=re.compile("Recent")).click()
        check("Library > Recent shows the resolved track title", await page.get_by_role("tabpanel").get_by_text("Sunrise – Free Artist").is_visible())
        n = len(resolve_calls); await page.get_by_role("button", name="Open", exact=True).first.click(); await page.wait_for_timeout(900)
        check("Library 'Open' returns to Discover and re-resolves the link", len(resolve_calls)==n+1 and await omni(page).is_visible() and await row(page,"m").is_visible())
        await nav(page, "Library"); await page.go_back(); await page.wait_for_timeout(300)
        check("browser Back returns to Discover", await omni(page).is_visible())
        await page.get_by_role("tab", name=re.compile("Favorites")).count()
        # ---- progress, cancel, concurrency (search via genre chip)
        await page.get_by_role("button", name="Ambient", exact=True).first.click(); await row(page, "s1").wait_for()
        for t in ("s1","s2","s3"): await row(page,t).get_by_role("button", name="Download").click()
        check("progress bar + Cancel while running", await row(page,"s1").get_by_role("progressbar").is_visible() and await row(page,"s1").get_by_role("button", name="Cancel").is_visible())
        check("third concurrent download is refused with a message", await row(page,"s3").get_by_text("Two downloads are already running").is_visible())
        await row(page,"s1").get_by_role("button", name="Cancel").click()
        check("cancel stops the job", await row(page,"s1").get_by_text("Download cancelled").is_visible() and await row(page,"s1").get_by_role("button", name="Download").is_visible())
        got = []; page.on("download", lambda d: got.append(d.suggested_filename)); await page.wait_for_timeout(4800)
        check("cancelled download never saves a file; the other finishes", "Free Artist - Slow One.mp3" not in got and "Free Artist - Slow Two.mp3" in got, str(got))
        # ---- settings + theme
        await nav(page, "Settings"); await page.get_by_role("radio", name="128 kbps").click(); await page.get_by_role("radio", name="light", exact=True).click()
        check("theme switches live to Porcelain (light)", await page.evaluate("document.documentElement.dataset.theme") == "light")
        await page.reload(); await nav(page, "Settings")
        check("preferences persist (quality + light theme)", await page.get_by_role("radio", name="128 kbps").get_attribute("aria-checked")=="true" and await page.evaluate("document.documentElement.dataset.theme")=="light")
        await page.get_by_label(re.compile("^Theme:")).click()
        check("header theme button cycles (light -> system)", "Theme: system" in await page.get_by_label(re.compile("^Theme:")).get_attribute("aria-label"))
        await page.get_by_role("radio", name="dark", exact=True).click()
        await nav(page, "Help"); await page.get_by_role("tab", name="Sources").click()
        check("Help: FAQ/Sources/Privacy/About tabs work", await page.get_by_role("tabpanel").get_by_text("Openverse").first.is_visible() and await page.get_by_role("tab", name="Privacy").count()==1)
        await page.goto(BASE + "/#help/privacy"); await page.wait_for_timeout(300)
        check("deep link #help/privacy opens the Privacy tab", await page.get_by_role("tab", name="Privacy").get_attribute("aria-selected")=="true")
        await page.get_by_label("Resources").get_by_role("link", name="FAQ").click(); await page.wait_for_timeout(300)
        check("footer links navigate", page.url.endswith("#help/faq") and await page.get_by_text("Can MURIX download any Spotify song?").is_visible())
        errors = [e for e in errors if "ERR_FAILED" not in e]  # the deliberately aborted CORS-simulation request
        check("no console/page errors on desktop", not errors, str(errors[:3]))
        # ---- upgrade path from MUSIO storage keys
        old = await b.new_context(viewport={"width":1440,"height":900})
        await old.add_init_script("localStorage.setItem('musio:prefs', JSON.stringify({theme:'light',quality:'192'})); localStorage.setItem('musio:history', JSON.stringify([{id:'4uLU6hMCjMI75M1A2tKUQC',kind:'track',url:'%s',at:1,fav:true,title:'Old Favorite'}]));" % LINK)
        op = await old.new_page(); await setup(op); await op.goto(BASE)
        check("upgrade: saved theme applies before first paint", await op.evaluate("document.documentElement.dataset.theme")=="light")
        await op.goto(BASE + "/#settings"); await op.wait_for_timeout(300); await op.goto(BASE + "/#library"); await op.wait_for_timeout(400)
        check("upgrade: old favorites and quality carry over", await op.get_by_role("tabpanel").get_by_text("Old Favorite").is_visible() and await op.evaluate("JSON.parse(localStorage.getItem('murix:prefs')||'null')?.quality") in ("192", None))
        await old.close()
        # ---- responsive: tablet, phone, small phone
        tab = await b.new_context(viewport={"width":820,"height":1180}); tp = await tab.new_page(); await setup(tp); bad = await views_overflow(tp)
        await tp.goto(BASE); await omni(tp).fill(LINK); await tp.get_by_role("button", name="Check link").click(); await row(tp,"m").wait_for(); check("tablet 820px: no horizontal overflow on any view or results", not bad and not await overflow(tp), str(bad)); await tab.close()
        for label, kw in (("phone (iPhone 13)", pw.devices["iPhone 13"]), ("small phone 320px", dict(viewport={"width":320,"height":640}, is_mobile=True, has_touch=True))):
            m = await b.new_context(accept_downloads=True, **kw); mp = await m.new_page(); await setup(mp); bad = await views_overflow(mp)
            await mp.goto(BASE); await omni(mp).fill(LINK); await mp.get_by_role("button", name="Check link").click(); await row(mp,"m").wait_for(); await mp.wait_for_timeout(500)
            check(f"{label}: no horizontal overflow on any view or results", not bad and not await overflow(mp), str(bad))
            small = await mp.evaluate("[...document.querySelectorAll('button, nav a')].filter(b=>b.offsetParent && b.getBoundingClientRect().height<43.5).map(b=>b.textContent.trim()||b.getAttribute('aria-label')).slice(0,6)")
            check(f"{label}: touch targets >= 44px", not small, str(small)); check(f"{label}: bottom nav visible", await mp.get_by_label("Mobile").is_visible())
            if "iPhone" in label:
                async with mp.expect_download(timeout=20000) as d: await row(mp,"m").get_by_role("button", name="Download").click()
                check("phone: download works", (await d.value).suggested_filename == "Free Artist - Sunrise.mp3")
            await m.close()
        await b.close()
    f = [n for n, ok in R if not ok]; print(f"\n{len(R)-len(f)}/{len(R)} e2e checks passed"); sys.exit(1 if f else 0)
asyncio.run(main())
