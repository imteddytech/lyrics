# LyriCode

**Lyrics, typed as code.**

LyriCode turns a song into a 30-second vertical lyric video where the lyrics
are typed as big JavaScript filling the screen — word by word, in sync with
the singing. Tilting camera, zoom-outs, glitch, autocomplete ghost text and
error squiggles included. Made for WhatsApp status, TikTok and Reels.

Live at **[lyricode.wolvarex.com](https://lyricode.wolvarex.com)** — free,
no account needed.

Sibling project: [designs.wolvarex.com](https://designs.wolvarex.com) runs
the same engine with non-code designs (neon glow, chat bubbles, karaoke,
rain window, vinyl, sunset, starry night). LyriCode stays code-only.

## Features

- **Song search with cover art** — pick the exact recording. The picker
  prefers official audio and lyric videos over music videos, whose intros
  shift the singing against album-timed lyrics.
- **30-second clip, auto-picked** — the best section (usually the chorus)
  is chosen automatically.
- **Word-by-word sync** — synced lyrics from [LRCLIB](https://lrclib.net),
  matched to the exact recording by audio duration, with word pacing spread
  across each sung line.
- **Lyrics-timing slider** — nudge lyrics ±2s when a song's timings are off.
- **Three themes** — Code (syntax colours), Mono (pure black & white),
  Dracula.
- **Share pages** — every video can get a `/v/<id>` link with a WhatsApp /
  social preview, live for 14 days.
- **CJK support** — Japanese/Chinese/Korean lyrics render correctly
  (wide-character widths, proper tokenising).
- **Bring your own audio** — upload a file or paste an audio link instead
  of searching.
- **Phone-first UI** — compact, responsive, black-and-white minimal.

Output: 720×1280 vertical MP4 (H.264 + AAC), ready for status/Reels/TikTok.

## How it works

```
search ──► prepare ──► chunk renders ──► stitch in browser ──► MP4 / share link
```

1. **`GET /api/search?q=`** — song search (yt-search), ranked so official
   audio and lyric videos come first, with cover-art thumbnails.
2. **`POST /api/prepare`** — downloads the audio, probes its real duration,
   and picks the LRCLIB synced-lyrics version whose duration matches that
   exact recording (album vs music-video cuts differ by seconds — matching
   duration is what keeps sync honest). Returns a render plan split into
   15-second chunks. Accepts a `syncOffset` nudge (clamped to ±5s).
3. **`POST /api/chunk`** — renders one chunk: SVG frames via
   [sharp](https://sharp.pixelplumbing.com) at 12fps, encoded with ffmpeg.
   A global render queue caps concurrent chunk renders at 3 so public
   traffic cannot starve the host.
4. **Stitch** — the browser joins the fMP4 chunks locally
   (`lib/stitchFmp4.js`); `POST /api/stitch` also exists server-side.
5. **`POST /api/share`** — stores the finished MP4 and returns a `/v/<id>`
   share page (14-day expiry).

One-shot generation without the chunk dance:

```bash
curl -X POST https://lyricode.wolvarex.com/api/generate \
  -H 'content-type: application/json' \
  -d '{"query":"Shape of You by Ed Sheeran"}' \
  -o video.mp4
```

## Tech stack

- **Next.js 15 / React 19** (App Router), no database, no auth
- **sharp** for SVG frame rasterisation, **ffmpeg** (via ffmpeg-static)
  for encoding
- **LRCLIB** for synced lyrics (line-level timestamps; word timings are
  estimated from line timing and word length)
- Audio fetched by song query through Wolvarex **apix**, or supplied
  directly by upload/link
- Bundled mono font for the code rendering; system Noto fonts for CJK

Key files:

| File | What it does |
| --- | --- |
| `lib/codeLyrics.js` | The renderer — code layout, themes, camera, glitch |
| `lib/server.js` | Prepare/plan logic, lyrics matching, chunk orchestration |
| `lib/audioByQuery.js` | Song search + audio fetching and ranking |
| `lib/renderQueue.js` | Global render semaphore (max 3 chunk renders) |
| `lib/rateLimit.js` | Per-IP sliding-window rate limits |
| `lib/shares.js` | Share-page storage with 14-day expiry |
| `app/page.js` | The creator UI |
| `app/v/[id]/page.js` | Share page with OG video metadata |

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Environment (optional, `.env.local`):

```bash
# Wolvarex apix key for song fetching quota.
# Without it, a shared test key with a small daily limit is used.
WOLF_API_KEY=your_key_here
```

Regenerate the OG image and app icon:

```bash
node scripts/generate-assets.mjs
```

## Limits & safety

- **30-second cap** on every generation, enforced server-side.
- **Rate limit:** 10 generations per IP every 5 minutes
  (`/api/prepare` + `/api/generate`); chunk renders 60/5min/IP, stitches
  10/5min/IP, search 30/5min/IP, shares 4/5min/IP. Counters are in-memory,
  so an app restart resets them.
- **SSRF guard:** private/localhost audio URLs are blocked.
- APIs are unauthenticated beyond the rate limit. API keys/credits via
  apix are planned before any public API push — see `STORM.md` for the
  feature roadmap.

## Deployment

The live site runs as a standalone Node service behind nginx with
Let's Encrypt HTTPS (vhost copy in `deploy/`). Any host that can run
Next.js plus ffmpeg works; rendering is CPU-bound, so the render queue
cap matters on small machines.

## Notes

- Only render songs you have the rights to use.
- Sync quality depends on LRCLIB's line timings for the exact recording;
  the timing slider is the correction when they drift.
- Built by [Wolvarex](https://wolvarex.com).
