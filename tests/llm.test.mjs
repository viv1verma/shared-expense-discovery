import test from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../lib/llm.js';

// Fakes the network, so the hand-over between models is tested without keys or quota.
async function chain(replies, faults) {
  const real = globalThis.fetch, log = console.error, asked = [];
  Object.assign(process.env, { GROQ_API_KEY: 'test', GEMINI_API_KEY: 'test', GROQ_MODEL: 'g1', GEMINI_MODEL: 'm1,m2,m3' }); console.error = () => {};
  globalThis.fetch = async (url, o) => {
    const groq = url.includes('groq'), r = replies[asked.push(groq ? 'groq' : url.match(/models\/(\w+)/)[1]) - 1];
    if (typeof r === 'number') return new Response('busy', { status: r });
    const text = JSON.stringify(r); return Response.json(groq ? { choices: [{ message: { content: text } }] } : { candidates: [{ content: { parts: [{ text }] } }] });
  };
  try { return { out: await generate({ system: '', user: '', schema: {}, faults }).catch((e) => e.status), asked }; } finally { globalThis.fetch = real; console.error = log; }
}
const bad = (o) => Array(o.bad).fill('x');
test('Groq goes first, and a clean answer is used straight away', async () => assert.deepEqual(await chain([{ bad: 0 }], bad), { out: { bad: 0 }, asked: ['groq'] }));
test('a faulty answer goes to the next model', async () => assert.deepEqual(await chain([{ bad: 2 }, { bad: 0 }], bad), { out: { bad: 0 }, asked: ['groq', 'm1'] }));
test('after three faulty answers the one with fewest faults is used', async () => assert.deepEqual(await chain([{ bad: 3 }, { bad: 1 }, { bad: 2 }], bad), { out: { bad: 1 }, asked: ['groq', 'm1', 'm2'] }));
test('a faulty answer is kept if every other model is down', async () => assert.deepEqual(await chain([{ bad: 1 }, 503, 503, 503], bad), { out: { bad: 1 }, asked: ['groq', 'm1', 'm2', 'm3'] }));
test('a rate limit moves on, and all limits together say so', async () => {
  assert.deepEqual(await chain([429, { bad: 0 }], bad), { out: { bad: 0 }, asked: ['groq', 'm1'] });
  assert.equal((await chain([429, 429, 429, 429], bad)).out, 429);
});
