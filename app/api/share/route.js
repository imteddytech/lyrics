import { shareLimit, tooMany } from '@/lib/rateLimit.js';
import { saveShare } from '@/lib/shares.js';
export const runtime = 'nodejs';

const MAX_BYTES = 30 * 1024 * 1024;

export async function POST(req) {
  const rl = shareLimit(req);
  if (!rl.ok) return tooMany(rl, 'shares');
  try {
    const fd = await req.formData();
    const f = fd.get('video');
    if (!f) throw new Error('video file required');
    if (f.size > MAX_BYTES) throw new Error('video too large to share (30MB max)');
    const buf = Buffer.from(await f.arrayBuffer());
    // Must actually be an MP4 (ftyp box), not arbitrary file hosting.
    if (buf.length < 10000 || buf.toString('ascii', 4, 8) !== 'ftyp')
      throw new Error('only LyriCode MP4 videos can be shared');
    const title = String(fd.get('title') || '').slice(0, 120);
    const artist = String(fd.get('artist') || '').slice(0, 120);
    const id = saveShare(buf, { title, artist });
    return Response.json({ id, url: `/v/${id}` });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 400 });
  }
}
