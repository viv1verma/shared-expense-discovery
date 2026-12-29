import { generate } from '../lib/llm.js';
import { guard, sendError } from '../lib/http.js';
import { faults } from '../lib/ledger.js';
import { READ_PROMPT, READ_SCHEMA, readInput } from '../lib/settle.js';

export default async function handler(req, res) {
  const b = guard(req, res, 14_000); if (!b) return;
  const chat = String(b.chat || '').trim();
  if (chat.length < 15) return res.status(400).json({ error: 'Paste a few lines about what was spent.' });
  const me = String(b.me || '').slice(0, 40);
  try {
    res.status(200).json(await generate({ system: READ_PROMPT, schema: READ_SCHEMA, faults: (o) => faults(o, chat, me),
      user: readInput({ chat, me, today: /^\d{4}-\d\d-\d\d$/.test(b.today) ? b.today : new Date().toISOString().slice(0, 10) }) }));
  } catch (e) { sendError(res, e); }
}
