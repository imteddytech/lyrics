# LyriCode — feature storm (2026-12-18)

Briton chose creators first, built on lyricode.wolvarex.com; apix is the
later API/keys layer. Shipped 2026-12-18: song search with cover art
(official audio/lyric video ranked first), Code/Mono/Dracula themes,
share pages /v/<id> (OG video, 14-day expiry), global render queue
(max 3 chunk renders server-wide), rate limit 2 generations/IP/5min,
OG image + sharing metadata, real WOLF_API_KEY set on the VPS.
Still Briton's: generate and give the sync verdict.

## Must-fix before apix public launch
- Render cache: same song+mode+style+sync = same MP4. Cache and serve
  instantly; popular songs cost CPU once.
- apix API-key auth + credits replacing/augmenting IP rate limit.
- Queue position shown to users (queue itself is live).

## Sync quality (the core promise)
- Word-level timestamps (LRCLIB is line-level; word pacing is estimated).
  Options: forced alignment (WhisperX-class, heavy), richsync sources,
  or onset-based auto-correction of the global offset.
- Lyrics editor before render: fix text, nudge lines, choose section on a
  waveform timeline with chorus markers.
- ~~Search autocomplete with cover art~~ — shipped 2026-12-18.

## Styles & formats
- Themes: Code/Mono/Dracula shipped 2026-12-18; VS Code Dark+, GitHub light, neon still ideas.
- Syntax languages: JavaScript, Python, Go, Rust, Java, PHP.
- Aspect ratios: 9:16 (status/reels), 1:1, 4:5, 16:9. 1080p premium.
- Custom background (image/colour), album-art backdrop, custom watermark
  or none (premium), intro/outro card with creator handle.

## Creation & sharing
- Share page per video (/v/<id>) shipped 2026-12-18 (OG video, download, WhatsApp share); remix still an idea.
- Direct share targets: WhatsApp Status (30s is perfect), TikTok, Reels.
- History/saved projects, trending songs (Kenya chart), templates
  (chorus-only, gospel, arbantone/amapiano packs).
- Exports: MP4 + MP3 + .lrc/.srt subtitles.

## apix API product
- Async jobs: POST job -> status -> download URL; webhook on completion.
- Endpoints: generate, lyrics search, styles list, job status.
- Credits: clip = 1, full song = 3-5, 1080p/no-watermark premium.
  Free tier small daily quota; premium bundled with apix premium or
  ProwlPay M-PESA top-up.
- SDK snippets (JS/Python/curl), docs page on apix, usage dashboard.

## Distribution
- WhatsApp bot command (FOXY BOT already has 6codelyrics heritage),
  Telegram bot, PROWL template announcement to merchants.
- Embed widget for blogs/artists (like ProwlPay embed).

## Recommended v1 for apix
Queue, 3 themes, share page and search autocomplete shipped in creator v1.
Remaining for apix v1: cache + apix keys/credits + 1:1 format.
Word-level sync and lyrics editor as v2.

## Sibling designs project (2026-12-20, Briton)
- More lyric-video designs on a DIFFERENT domain from lyricode.
- Reference: instagram.com/reel/DhIdHumzZIZ (Mrs Lyrical) — black bg,
  pink neon-glow centred lyric lines appearing sequentially, water-droplet
  overlay, romantic aesthetic. 361k plays.
- Name candidates suggested: LyriGlow (glow.wolvarex.com, recommended),
  LyriVibe (vibe.), LyriMood (mood.), LyriWave (wave.), NeonLyric (neon.).
- Reuse LyriCode engine (search/prepare/rate limit/share/queue); new
  render templates only. Design catalog to cook: neon glow (pink/blue/gold),
  rain window, karaoke bounce, typewriter love letter, vinyl player,
  WhatsApp chat bubbles, minimal white, sunset gradient, starry night.
