import { generate } from '../lib/llm.js';
import { guard, sendError } from '../lib/http.js';
import { ASK_PROMPT, ASK_SCHEMA, evidence, findings } from '../lib/research.js';

const known = new Set(evidence.map((e) => e.id));
const rows = evidence.filter((e) => e.kind !== 'promo').map((e) => ({ id: e.id, region: e.region, kind: e.kind, group: e.group_type, role: e.role, speed: e.speed, how: e.settled_how, barriers: e.barriers, helped_by: e.enabler, quote: e.quote }));
export default async function handler(req, res) {
  const b = guard(req, res, 1200); if (!b) return;
  const q = String(b.question || '').trim().slice(0, 400);
  if (q.length < 8) return res.status(400).json({ error: 'Ask a full question.' });
  try {
    const o = await generate({ system: ASK_PROMPT, schema: ASK_SCHEMA, user: `<totals>${JSON.stringify(findings)}</totals>\n<evidence>${JSON.stringify(rows)}</evidence>\n<question>${q.replaceAll('<', ' ')}</question>` });
    const cited = (l) => (l || []).map((p) => ({ ...p, ids: p.ids.filter((i) => known.has(i)) })).filter((p) => p.ids.length); // a claim with no real source is dropped
    res.status(200).json({ ...o, points: cited(o.points), against: cited(o.against), dropped: (o.points?.length || 0) - cited(o.points).length });
  } catch (e) { sendError(res, e); }
}
