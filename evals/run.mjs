// Scores the reading step field by field. Needs GROQ_API_KEY or GEMINI_API_KEY in .env.local, or LLM_PROVIDER=claude-cli.
import { readFileSync } from 'node:fs';
import { generate } from '../lib/llm.js';
import { READ_PROMPT, READ_SCHEMA, readInput } from '../lib/settle.js';
import { check, faults } from '../lib/ledger.js';
// SINGLE=1 skips the fault check, to score a model on its first answer alone.
// RUNS=3 repeats every chat, because one lucky pass proves little. ONLY=text picks chats by name.
const runs = +process.env.RUNS || 1, only = process.env.ONLY || '';
const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url))).filter((c) => c.name.includes(only)).flatMap((c) => Array(runs).fill(c));
let ok = 0, all = 0, clean = 0;
const run = async (c) => {
  const out = [], t = (name, pass) => { all++; if (pass) ok++; else out.push(`   FAIL ${name}`); };
  try {
    const raw = await generate({ system: READ_PROMPT, schema: READ_SCHEMA, faults: process.env.SINGLE ? undefined : (o) => faults(o, c.chat, c.me), user: readInput({ chat: c.chat, me: c.me, today: '2026-12-29' }) }), s = check(raw, c.chat, c.me);
    if (c.off_topic) t('declined', !raw.about_shared_money);
    else {
      t(`expense count is ${c.expect.length} (got ${s.expenses.length})`, s.expenses.length === c.expect.length || (c.asks && s.expenses.length === c.expect.length + 1));
      for (const x of c.expect) {
        const e = s.expenses.find((y) => y.amount === x.amount && (x.amount != null || y.paid_by === x.paid_by)); t(`amount ${x.amount}`, !!e); if (!e) continue;
        t(`payer of ${x.amount} is ${x.paid_by} (got ${e.paid_by})`, e.paid_by === x.paid_by);
        if (x.n) t(`${x.amount} shared by ${x.n} (got ${e.shared_by.length})`, e.shared_by.length === x.n);
        if (x.without) t(`${x.without} left out of ${x.amount}`, !e.shared_by.includes(x.without));
        if (x.custom) t(`custom shares on ${x.amount}`, Object.entries(x.custom).every(([n, v]) => e.custom_shares.some((y) => y.name === n && Math.abs(y.amount - v) <= 0.01)));
      }
      t(`payments ${c.payments}`, JSON.stringify(s.payments.map((p) => p.amount).sort()) === JSON.stringify(c.payments));
      if (c.asks_nothing) t(`asks nothing (asked: ${s.questions.map((q) => q.question).join(' / ')})`, !s.questions.length);
      if (c.asks) t('asks a question', s.questions.length > 0);
      if (c.timing) t(`timing ${c.timing} (got ${s.timing.kind})`, s.timing.kind === c.timing);
      if (c.never) t(`${c.never} not counted`, !s.expenses.some((e) => e.what.toLowerCase().includes(c.never)));
      if (c.absent) t(`${c.absent} never used`, !JSON.stringify([s.expenses, s.payments]).includes(String(c.absent)));
      t(`no invented question (${raw.questions.length - s.questions.length} dropped)`, raw.questions.length === s.questions.length);
      t('every quote is really in the chat', !s.expenses.some((e) => e.warnings.some((w) => w.includes('could not find'))));
    }
  } catch (e) { t('ran: ' + e.message, false); }
  if (!out.length) clean++;
  return `${out.length ? '✗' : '✓'} ${c.name}\n${out.join('\n')}`;
};
for (let i = 0; i < cases.length; i += 4) console.log((await Promise.all(cases.slice(i, i + 4).map(run))).join('\n'));
console.log(`\n${ok} of ${all} checks passed. ${clean} of ${cases.length} chats fully right.`); process.exitCode = ok === all ? 0 : 1;
