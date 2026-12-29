import { generate } from '../lib/llm.js';
import { guard, sendError } from '../lib/http.js';
import { NOTE_PROMPT, NOTE_SCHEMA } from '../lib/settle.js';

export default async function handler(req, res) {
  const b = guard(req, res, 9_000); if (!b) return;
  if (!b.facts?.pay_by) return res.status(400).json({ error: 'Nothing to write yet.' });
  try {
    res.status(200).json(await generate({ first: 'gemini', total: 20_000, each: 7_000, // a plain version with the same numbers is ready, so nobody waits long for wording
      // Qwen on Groq put its own working notes in the message
      system: NOTE_PROMPT, schema: NOTE_SCHEMA,
      user: `<facts>${JSON.stringify(b.facts)}</facts>\n<sample>${String(b.sample || '').slice(0, 700)}</sample>` }));
  } catch (e) { sendError(res, e); }
}
