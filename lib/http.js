// Shared request checks. The per-address limit is in memory, so it is a brake, not a wall.
const hits = new Map();
export function guard(req, res, maxChars) {
  const fail = (code, error) => { res.status(code).json({ error }); return null; };
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim(), now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 12) return fail(429, 'Too many requests from this connection. Wait a minute.');
  hits.set(ip, [...recent, now]); if (hits.size > 5000) hits.clear();
  const body = typeof req.body === 'object' && req.body ? req.body : {};
  if (JSON.stringify(body).length > maxChars) return fail(413, 'That is too long. Paste only the part about money.');
  return body;
}
export function sendError(res, e) {
  console.error(e.message?.slice(0, 200));
  res.status(e.status || 502).json({ error: e.status ? e.message : 'The model gave an answer we could not use. Try again.' });
}
