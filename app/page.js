'use client';
import { useState, useEffect, useRef } from 'react';
import './globals.css';
import { stitchFmp4Blob } from '../lib/stitchFmp4.js';

const CONCURRENCY = 3; // parallel chunk renders (one VPS, not serverless functions)
async function pool(items, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

export default function Home() {
  const [query, setQuery] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState('clip');
  const [start, setStart] = useState('');
  const [sync, setSync] = useState(0);
  const [status, setStatus] = useState('');
  const [planInfo, setPlanInfo] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [video, setVideo] = useState('');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState('code');
  const [results, setResults] = useState([]);
  const [picked, setPicked] = useState(null);
  const [finalBlob, setFinalBlob] = useState(null);
  const [shareUrl, setShareUrl] = useState('');
  const [sharing, setSharing] = useState(false);
  const searchTimer = useRef(null);

  function onQuery(v) {
    setQuery(v);
    setPicked(null);
    clearTimeout(searchTimer.current);
    if (v.trim().length < 3) { setResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      try {
        const r = await fetch('/api/search?q=' + encodeURIComponent(v.trim()));
        const d = await r.json();
        if (r.ok) setResults(d.results || []);
      } catch {}
    }, 450);
  }

  async function share() {
    if (!finalBlob || sharing) return;
    setSharing(true);
    try {
      const fd = new FormData();
      fd.set('video', finalBlob, 'lyricode.mp4');
      fd.set('title', planInfo?.title || '');
      fd.set('artist', planInfo?.artist || '');
      const r = await fetch('/api/share', { method: 'POST', body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'share failed');
      setShareUrl(location.origin + d.url);
    } catch (e) { setError(e.message); }
    setSharing(false);
  }

  async function go() {
    if (!query.trim()) { setError('Type a song first — “Song by Artist” works best.'); return; }
    setBusy(true); setVideo(''); setError(''); setPlanInfo(null); setProgress(0); setFinalBlob(null); setShareUrl(''); setResults([]);
    try {
      setStatus('Matching synced lyrics to the audio…');
      let plan;
      if (file) {
        const fd = new FormData();
        fd.set('query', query); fd.set('mode', mode); fd.set('start', start);
        fd.set('syncOffset', String(sync)); fd.set('audio', file);
        const r = await fetch('/api/prepare', { method: 'POST', body: fd });
        plan = await r.json();
        if (!r.ok) throw new Error(plan.error || 'prepare failed');
      } else {
        const r = await fetch('/api/prepare', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ query, audioUrl, mode, start: start === '' ? null : +start, syncOffset: sync, videoId: picked?.videoId || '', audioTitle: picked?.title || '' }),
        });
        plan = await r.json();
        if (!r.ok) throw new Error(plan.error || 'prepare failed');
      }
      setPlanInfo(plan);
      setStatus(`Rendering ${plan.chunks.length} chunk${plan.chunks.length > 1 ? 's' : ''}…`);
      let done = 0;
      const parts = await pool(plan.chunks, async c => {
        let last;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            let r;
            if (file) {
              const fd = new FormData();
              fd.set('plan', JSON.stringify({ ...plan, ...c, fragmented: plan.chunks.length > 1, theme }));
              fd.set('audio', file);
              r = await fetch('/api/chunk', { method: 'POST', body: fd });
            } else {
              r = await fetch('/api/chunk', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ ...plan, ...c, audioUrl: plan.audioUrl || audioUrl, fragmented: plan.chunks.length > 1, theme }),
              });
            }
            if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || 'chunk failed'); }
            const b = await r.blob();
            if (b.size < 10000) throw new Error('chunk too small');
            done++; setProgress(Math.round(done / plan.chunks.length * 100));
            return b;
          } catch (e) { last = e; if (attempt < 2) await new Promise(r => setTimeout(r, 800 * (attempt + 1))); }
        }
        throw last;
      });
      let final = parts[0];
      if (parts.length > 1) {
        setStatus('Stitching…');
        const abs = await Promise.all(parts.map(p => p.arrayBuffer()));
        final = stitchFmp4Blob(abs, plan.chunks.map(c => c.start - plan.from));
      }
      setFinalBlob(final);
      setVideo(URL.createObjectURL(final));
      setStatus('Done.');
    } catch (e) {
      setError(e.message);
      setStatus('');
    }
    setBusy(false);
  }

  const matchNote = planInfo?.match
    ? planInfo.match.confidence === 'exact' ? 'lyrics matched to this recording'
      : planInfo.match.confidence === 'offset-verified' ? 'intro offset corrected'
      : 'timing may be off — try the timing nudge below'
    : '';

  return (
    <main>
      <header>
        <div className="wordmark">lyri<span>code</span></div>
        <div className="by">by wolvarex</div>
      </header>

      <section className="hero">
        <h1>Lyrics, typed as code.</h1>
        <p>Any song → 30-second vertical video, every word typed in sync with the singing.</p>
      </section>

      <section className="card">
        <label htmlFor="song">Song</label>
        <div className="searchwrap">
          <input id="song" value={query} onChange={e => onQuery(e.target.value)}
            placeholder="Search a song — Shape of You by Ed Sheeran" autoComplete="off" />
          {results.length > 0 && !picked && (
            <div className="results">
              {results.map(r => (
                <button type="button" key={r.videoId} className="result"
                  onClick={() => { setPicked(r); setResults([]); }}>
                  {r.thumbnail && <img src={r.thumbnail} alt="" loading="lazy" />}
                  <span className="rmeta">
                    <span className="rtitle">{r.title}</span>
                    <span className="rsub">{r.author} · {r.durationText}{r.tag ? ` · ${r.tag}` : ''}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        {picked && (
          <p className="picked">
            ✓ {picked.title} <span>({picked.tag || 'selected'})</span>
            <button type="button" onClick={() => setPicked(null)}>change</button>
          </p>
        )}

        <div className="row">
          <div>
            <label>Length</label>
            <p className="capnote">30s clip — best section auto-picked</p>
          </div>
          <div>
            <label htmlFor="start">Clip start (optional)</label>
            <input id="start" value={start} onChange={e => setStart(e.target.value)}
              placeholder="auto — best section" inputMode="numeric" disabled={mode === 'full'} />
          </div>
        </div>

        <label htmlFor="audiourl">Audio link <span className="optional">optional — we fetch the song if empty</span></label>
        <input id="audiourl" value={audioUrl} onChange={e => setAudioUrl(e.target.value)}
          placeholder="https://…/song.mp3" autoComplete="off" />

        <label htmlFor="audiofile">…or upload audio</label>
        <label className="upload" htmlFor="audiofile">
          {file ? file.name : 'Choose an audio file'}
        </label>
        <input id="audiofile" type="file" accept="audio/*" className="hidden"
          onChange={e => setFile(e.target.files?.[0] || null)} />

        <label>Theme</label>
        <div className="segmented themes">
          <button type="button" className={theme === 'code' ? 'on' : ''} onClick={() => setTheme('code')}>Code</button>
          <button type="button" className={theme === 'mono' ? 'on' : ''} onClick={() => setTheme('mono')}>Mono</button>
          <button type="button" className={theme === 'dracula' ? 'on' : ''} onClick={() => setTheme('dracula')}>Dracula</button>
        </div>

        <div className="syncrow">
          <label htmlFor="sync">Lyrics timing</label>
          <span className="syncval">{sync === 0 ? 'as matched' : `${sync > 0 ? '+' : ''}${sync.toFixed(1)}s`}</span>
        </div>
        <input id="sync" type="range" min="-2" max="2" step="0.1" value={sync}
          onChange={e => setSync(+e.target.value)} />
        <div className="synchint"><span>← lyrics earlier</span><span>lyrics later →</span></div>
        <p className="hint">If the singing runs ahead of the code, slide left and generate again.</p>

        <button className="generate" disabled={busy} onClick={go}>
          {busy ? 'Rendering…' : 'Generate video'}
        </button>
        <p className="limitnote">10 generations every 5 minutes</p>

        {(busy || progress > 0) && (
          <div className="progress"><div style={{ width: `${progress}%` }} /></div>
        )}
        {status && <p className="status">{status}</p>}
        {planInfo && (
          <p className="planinfo">
            {planInfo.title} — {planInfo.artist} · {Math.round(planInfo.seconds)}s
            {planInfo.clipReason && planInfo.clipReason !== 'chosen start' ? ` · ${planInfo.clipReason}` : ''}
            {planInfo.chorus?.length ? ` · chorus ×${planInfo.chorus.length}` : ''}
            {matchNote ? ` · ${matchNote}` : ''}
          </p>
        )}
        {error && <p className="error">{error}</p>}

        {video && (
          <>
            <video src={video} controls playsInline />
            <a href={video} download="lyricode.mp4"><button className="download">Download MP4</button></a>
            {!shareUrl && (
              <button className="download" disabled={sharing} onClick={share}>
                {sharing ? 'Creating link…' : 'Share link'}
              </button>
            )}
            {shareUrl && (
              <div className="sharebox">
                <input readOnly value={shareUrl} onFocus={e => e.target.select()} />
                <div className="sharerow">
                  <button type="button" onClick={() => navigator.clipboard?.writeText(shareUrl)}>Copy</button>
                  <a href={`https://wa.me/?text=${encodeURIComponent('Lyrics, typed as code 🎬 ' + shareUrl)}`} target="_blank" rel="noreferrer">
                    <button type="button">WhatsApp</button>
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <details className="api">
        <summary>API</summary>
        <pre>{`POST /api/generate
{ "query": "Shape of You by Ed Sheeran",
  "audioUrl": "optional — fetched by query if omitted",
  "mode": "clip" | "full",
  "syncOffset": 0 }
→ video/mp4

Parallel flow:
POST /api/prepare  → plan + chunks[]
POST /api/chunk    → one 15s chunk (call all in parallel, fragmented:true)
stitch locally — no upload, no size limit`}</pre>
      </details>

      <footer>lyricode · only render songs you have the rights to use</footer>
    </main>
  );
}
