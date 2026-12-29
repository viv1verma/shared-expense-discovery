// One entry point for every model call: system prompt + data in, schema-shaped JSON out.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

// Tried in order: Groq first, then Gemini. A busy, slow, retired or rate-limited model hands over
// to the next one, and the whole chain finishes inside the 60 s function limit.
// gpt-oss-120b is left out on purpose: on our hardest test chat it dropped or mis-split costs in 4 of 4 runs.
const GROQ = 'qwen/qwen3.8-27b';
const GEMINI = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview,gemini-3.8-flash';
const TOTAL_MS = 55_000, PER_MODEL_MS = 18_000;
const list = (s) => s.split(',').map((m) => m.trim()).filter(Boolean);

/** first: 'gemini' puts Gemini ahead of Groq for that call.
 * faults: lists provable mistakes in an answer. A faulty answer gets up to two more readings from the next models; the one with fewest faults wins. */
export async function generate({ system, user, schema, first, total = TOTAL_MS, each = PER_MODEL_MS, faults = () => [] }) {
  const { GROQ_API_KEY, GEMINI_API_KEY, GROQ_MODEL, GEMINI_MODEL } = process.env;
  const chain = [
    ...(GROQ_API_KEY ? list(GROQ_MODEL || GROQ).map((model) => ({ model, call: groq })) : []),
    ...(GEMINI_API_KEY ? list(GEMINI_MODEL || GEMINI).map((model) => ({ model, call: gemini })) : []),
  ];
  if (first === 'gemini') chain.sort((a, b) => (b.call === gemini) - (a.call === gemini));
  if (!chain.length) {
    if (process.env.LLM_PROVIDER === 'claude-cli' && !process.env.VERCEL) return claudeCli({ system, user, schema });
    throw Object.assign(new Error('No model is configured on this server.'), { status: 503 });
  }
  const end = Date.now() + total;
  let limited = false, best = null, tries = 0;
  for (const [i, { model, call }] of chain.entries()) {
    const left = end - Date.now();
    if (left < 1000) break;
    try {
      const r = await call({ model, system, user, schema, signal: AbortSignal.timeout(i === chain.length - 1 ? left : Math.min(each, left)) });
      if (r.ok) {
        const out = JSON.parse(r.text(await r.json())), bad = faults(out);
        if (!best || bad.length < best.bad) best = { out, bad: bad.length };
        if (!bad.length || ++tries === 3) break;
        console.error(model, `${bad.length} faults, asking the next model`); // counts only: chat text never goes to the logs
        continue;
      }
      console.error(model, r.status, (await r.body()).slice(0, 220).replace(/\s+/g, ' '));
      limited ||= r.status === 429;
    } catch (e) { console.error(model, e.name); }
  }
  if (best) return best.out;
  throw Object.assign(new Error(limited ? 'The free model quota is used up for now. Try again in a minute.' : 'The model did not answer. Try again in a minute.'), { status: limited ? 429 : 502 });
}

const post = async (url, headers, body, signal, text) => {
  const r = await fetch(url, { method: 'POST', signal, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, json: () => r.json(), body: () => r.text(), text };
};

const groq = ({ model, system, user, schema, signal }) => post('https://api.groq.com/openai/v1/chat/completions', { authorization: `Bearer ${process.env.GROQ_API_KEY}` }, {
  model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema } },
}, signal, (o) => o.choices[0].message.content);

const gemini = ({ model, system, user, schema, signal }) => post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': process.env.GEMINI_API_KEY }, {
  systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
  generationConfig: { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } },
}, signal, (o) => (o.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join(''));

// Local development and evals only: uses the developer's own Claude Code login.
function claudeCli({ system, user, schema }) {
  return new Promise((ok, no) => {
    const p = spawn('claude', ['-p', '--model', process.env.CLAUDE_MODEL || 'sonnet', '--tools', '', '--setting-sources', '', '--strict-mcp-config',
      '--no-session-persistence', '--system-prompt', system, '--output-format', 'json', '--json-schema', JSON.stringify(schema)], { cwd: tmpdir() });
    let out = ''; p.stdout.on('data', (d) => (out += d));
    p.on('error', no);
    p.on('close', () => { try { const o = JSON.parse(out); if (!o.structured_output) throw new Error(o.result); ok(o.structured_output); } catch (e) { no(e); } });
    p.stdin.end(user);
  });
}
