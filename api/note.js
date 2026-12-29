import { generate } from '../lib/llm.js';
import { guard, sendError } from '../lib/http.js';
import { NOTE_PROMPT, NOTE_SCHEMA } from '../lib/settle.js';

export default async function handler(req, res) {
  const b = guard(req, res, 9_000); if (!b) return;
  if (!b.facts?.transfers) return res.status(400).json({ error: 'Nothing to write yet.' });
  try {
    res.status(200).json(await generate({ system: NOTE_PROMPT, schema: NOTE_SCHEMA,
      user: `<facts>${JSON.stringify(b.facts)}</facts>\n<sample>${String(b.sample || '').slice(0, 700)}</sample>` }));
  } catch (e) { sendError(res, e); }
}
