import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

export const shareDir = () => path.join(process.cwd(), 'data', 'shares');
export const validShareId = id => /^[a-z0-9]{8}$/.test(id || '');

export function saveShare(buf, meta) {
  const dir = shareDir();
  fs.mkdirSync(dir, { recursive: true });
  sweepShares(dir);
  let id;
  do { id = randomBytes(6).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8); }
  while (id.length < 8 || fs.existsSync(path.join(dir, id + '.mp4')));
  fs.writeFileSync(path.join(dir, id + '.mp4'), buf);
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({ ...meta, createdAt: Date.now() }));
  return id;
}

export function readShareMeta(id) {
  if (!validShareId(id)) return null;
  try {
    return JSON.parse(fs.readFileSync(path.join(shareDir(), id + '.json'), 'utf8'));
  } catch { return null; }
}

export function shareFile(id) {
  if (!validShareId(id)) return null;
  const f = path.join(shareDir(), id + '.mp4');
  return fs.existsSync(f) ? f : null;
}

// Shares live 14 days; sweep on each new share so disk cannot grow forever.
function sweepShares(dir) {
  try {
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name);
      if (fs.statSync(f).mtimeMs < cutoff) fs.rmSync(f, { force: true });
    }
  } catch {}
}
