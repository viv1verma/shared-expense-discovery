// One entry point for every model call: system prompt + data in, schema-shaped JSON out.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

export async function generate({ system, user, schema }) {
  if (process.env.GEMINI_API_KEY) return gemini({ system, user, schema });
  if (process.env.LLM_PROVIDER === 'claude-cli' && !process.env.VERCEL) return claudeCli({ system, user, schema });
  throw Object.assign(new Error('No model is configured on this server.'), { status: 503 });
}

async function gemini({ system, user, schema }) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } },
  });
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', body, signal: AbortSignal.timeout(50_000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    });
    if (r.ok) {
      const parts = (await r.json()).candidates?.[0]?.content?.parts || [];
      return JSON.parse(parts.filter((p) => !p.thought).map((p) => p.text || '').join(''));
    }
    console.error('gemini', r.status, (await r.text()).slice(0, 300));
    if (r.status >= 500 && attempt === 0) { await new Promise((s) => setTimeout(s, 1500)); continue; }
    throw Object.assign(new Error(r.status === 429 ? 'The free model quota is used up for now. Try again in a minute.' : 'The model did not answer.'), { status: r.status === 429 ? 429 : 502 });
  }
}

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
