// Simple in-memory sliding-window rate limit (single pm2 instance).
// Behind Cloudflare + nginx, the real client IP is CF-Connecting-IP,
// falling back to the first X-Forwarded-For entry.
const buckets = new Map();

export function clientIp(req) {
  const h = req.headers;
  const cf = h.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const xff = h.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return h.get('x-real-ip') || 'unknown';
}

export function rateLimit(req, bucket, limit, windowMs) {
  const now = Date.now();
  const key = bucket + ':' + clientIp(req);
  const hits = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    const retryAfterSec = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
    return { ok: false, retryAfterSec, limit, windowMs };
  }
  hits.push(now);
  buckets.set(key, hits);
  // Opportunistic cleanup so the map cannot grow forever.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (!v.length || now - v[v.length - 1] >= windowMs) buckets.delete(k);
    }
  }
  return { ok: true, remaining: limit - hits.length, limit, windowMs };
}

export function tooMany(r, what) {
  const mins = Math.round(r.windowMs / 60000);
  const wait = r.retryAfterSec >= 60
    ? `${Math.ceil(r.retryAfterSec / 60)} min`
    : `${r.retryAfterSec}s`;
  return Response.json(
    { error: `Rate limit: ${r.limit} ${what} every ${mins} minutes. Try again in ${wait}.`, retryAfterSec: r.retryAfterSec },
    { status: 429, headers: { 'Retry-After': String(r.retryAfterSec) } }
  );
}

// Generation = one prepare (web flow) or one generate (API one-shot).
export const generationLimit = req => rateLimit(req, 'gen', 10, 5 * 60 * 1000);
// Safety caps so direct chunk/stitch calls cannot bypass the generation
// limit and burn render CPU. Sized so 2 full songs fit inside the window.
export const chunkLimit = req => rateLimit(req, 'chunk', 60, 5 * 60 * 1000);
export const stitchLimit = req => rateLimit(req, 'stitch', 10, 5 * 60 * 1000);
export const searchLimit = req => rateLimit(req, 'search', 30, 5 * 60 * 1000);
export const shareLimit = req => rateLimit(req, 'share', 4, 5 * 60 * 1000);
