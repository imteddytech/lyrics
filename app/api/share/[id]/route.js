import fs from 'fs';
import { shareFile } from '@/lib/shares.js';
export const runtime = 'nodejs';

export async function GET(req, { params }) {
  const { id } = await params;
  const file = shareFile(id);
  if (!file) return new Response('not found', { status: 404 });
  const size = fs.statSync(file).size;
  const range = req.headers.get('range');
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m) {
    const start = m[1] ? +m[1] : 0;
    const end = m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (start > end) return new Response('range not satisfiable', { status: 416 });
    const buf = Buffer.alloc(end - start + 1);
    const fd = fs.openSync(file, 'r');
    fs.readSync(fd, buf, 0, buf.length, start);
    fs.closeSync(fd);
    return new Response(buf, {
      status: 206,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }
  return new Response(fs.readFileSync(file), {
    headers: {
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
