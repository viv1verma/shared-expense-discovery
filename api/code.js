import { generate } from '../lib/llm.js';
import { guard, sendError } from '../lib/http.js';
import { CODE_PROMPT, CODE_SCHEMA } from '../lib/research.js';

const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
export default async function handler(req, res) {
  const b = guard(req, res, 14_000); if (!b) return;
  const posts = (Array.isArray(b.posts) ? b.posts : []).map((t) => String(t).trim()).filter((t) => t.length > 15).slice(0, 20).map((text, i) => ({ id: `p${i + 1}`, text: text.slice(0, 2500) }));
  if (!posts.length) return res.status(400).json({ error: 'Paste at least one post.' });
  try {
    const o = await generate({ system: CODE_PROMPT, schema: CODE_SCHEMA, user: `Code these records:\n${JSON.stringify(posts)}` });
    const by = new Map(posts.map((p) => [p.id, p.text]));
    res.status(200).json({ results: o.results.filter((r) => by.has(r.id)).map((r) => { const ok = !r.quote || flat(by.get(r.id)).includes(flat(r.quote)); return { ...r, quote: ok ? r.quote : '', quote_ok: ok }; }) });
  } catch (e) { sendError(res, e); }
}
