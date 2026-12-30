import { searchLimit, tooMany } from '@/lib/rateLimit.js';
export const runtime = 'nodejs';

// Song search with cover art so creators pick the exact recording
// (official audio / lyric video sync best; music videos can drift).
export async function GET(req) {
  const rl = searchLimit(req);
  if (!rl.ok) return tooMany(rl, 'searches');
  const q = (new URL(req.url).searchParams.get('q') || '').trim();
  if (q.length < 2) return Response.json({ results: [] });
  try {
    const { default: yts } = await import('yt-search');
    const { videos } = await yts(q.replace(/\s+by\s+/i, ' '));
    const tag = v => {
      const t = (v.title || '').toLowerCase();
      if (/- topic$/i.test(v.author?.name || '')) return 'Official audio';
      if (/official audio/.test(t)) return 'Official audio';
      if (/lyric/.test(t)) return 'Lyric video';
      if (/official (music )?video/.test(t)) return 'Music video';
      return '';
    };
    const rank = v => {
      const t = tag(v);
      return t === 'Official audio' ? 0 : t === 'Lyric video' ? 1 : t === '' ? 2 : 3;
    };
    const results = (videos || [])
      .filter(v => v.videoId && v.duration?.seconds >= 45 && v.duration?.seconds <= 900)
      .sort((a, b) => rank(a) - rank(b) || (b.views || 0) - (a.views || 0))
      .slice(0, 6)
      .map(v => ({
        videoId: v.videoId,
        title: v.title,
        author: v.author?.name || '',
        duration: v.duration?.seconds || 0,
        durationText: v.duration?.timestamp || '',
        thumbnail: v.thumbnail || v.image || '',
        tag: tag(v),
      }));
    return Response.json({ results });
  } catch (e) {
    return Response.json({ error: 'search failed, type the song name instead' }, { status: 502 });
  }
}
