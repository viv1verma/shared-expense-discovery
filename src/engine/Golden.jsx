import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Source, Title } from './parts';

const load = () => { try { return JSON.parse(localStorage.golden || '{}'); } catch { return {}; } };

export function Golden({ F, GOLD, label }) {
  const [L, setL] = useState(load), [copied, setCopied] = useState(false);
  const done = (g) => L[g.id]?.relevant != null && (L[g.id].relevant === false || !!L[g.id].barrier);
  const [at, setAt] = useState(() => Math.max(0, GOLD.findIndex((g) => !done(g))));
  const count = GOLD.filter(done).length, full = count === GOLD.length, g = GOLD[at], l = L[g.id] || {};
  const save = (v) => { const n = { ...L, [g.id]: { ...l, ...v } }; setL(n); setCopied(false); try { localStorage.golden = JSON.stringify(n); } catch { /* private mode: labels last until the tab closes */ } };
  const agree = (x) => { const m = L[x.id], e = x.engine, rel = m.relevant === e.relevant; return { rel, bar: rel && (!m.relevant || (m.barrier === 'none' ? !e.barriers.length : e.barriers.includes(m.barrier))) }; };
  const all = full ? GOLD.map((x) => [x, agree(x)]) : [];
  const said = (x) => (x.engine.relevant ? x.engine.barriers.map((b) => label[b]).join(', ') || 'no reason stated' : 'not relevant');
  const copy = async () => { await navigator.clipboard.writeText(['item\tyour label\tengine\tagree', ...all.map(([x, a], i) => [i + 1, L[x.id].relevant ? L[x.id].barrier : 'not relevant', x.engine.relevant ? x.engine.barriers.join('+') || 'none' : 'not relevant', a.bar ? 'yes' : 'no'].join('\t'))].join('\n')); setCopied(true); };
  const pick = (on) => `h-auto min-h-12 justify-start py-2 text-left whitespace-normal ${on ? 'border-primary bg-primary text-white hover:bg-primary hover:text-white' : 'border-input'}`;
  return (
    <>
      <Title lead="This is the engine's exam. You label each post first, without seeing its answer.">Label 20 posts, then see where the engine fails</Title>
      <div className="mb-6 max-w-3xl"><p className="mb-2 font-semibold" role="status">{count} of {GOLD.length} labelled</p><Progress value={(count / GOLD.length) * 100} className="h-3 rounded-none bg-slip" aria-label="Posts labelled" /></div>
      {full && <section className="mb-10 rounded-lg bg-primary p-6 text-white" id="score"><h2 className="text-2xl font-bold">How often the engine agreed with you</h2><div className="mt-3 grid gap-4 sm:grid-cols-2"><p><b className="block text-5xl font-extrabold">{all.filter(([, a]) => a.rel).length} of {GOLD.length}</b>on whether a post is relevant</p><p><b className="block text-5xl font-extrabold">{all.filter(([, a]) => a.bar).length} of {GOLD.length}</b>on the main reason</p></div><Button variant="outline" className="mt-5 border-white text-primary" onClick={copy}>{copied ? 'Copied' : 'Copy results for the evidence log'}</Button></section>}
      <section className="grid gap-8 lg:grid-cols-2" id="card">
        <div className="h-fit rounded-lg bg-slip p-6"><p className="mb-2 font-semibold">Post {at + 1} of {GOLD.length}</p><p className="max-h-[26rem] overflow-y-auto text-xl leading-snug break-words">{g.text}</p><p className="mt-4 text-base"><Source e={g} /></p></div>
        <div className="space-y-6">
          <fieldset><legend className="mb-2 text-xl font-bold">Is it about sharing costs with people?</legend><div className="grid grid-cols-2 gap-2">{[['Yes', true], ['No', false]].map(([t, v]) => <Button key={t} variant="outline" aria-pressed={l.relevant === v} className={`${pick(l.relevant === v)} justify-center`} onClick={() => save({ relevant: v })}>{t}</Button>)}</div></fieldset>
          {l.relevant && <fieldset><legend className="mb-2 text-xl font-bold">What is the main reason money stays open?</legend><div className="grid gap-2 sm:grid-cols-2">{[['none', 'None stated'], ...F.barriers.map((b) => [b.key, b.label])].map(([k, t]) => <Button key={k} variant="outline" aria-pressed={l.barrier === k} className={pick(l.barrier === k)} onClick={() => save({ barrier: k })}>{t}</Button>)}</div></fieldset>}
          {full && <p className={`rounded-md p-4 ${agree(g).bar ? 'bg-secondary' : 'bg-doubt-wash'}`}><b>{agree(g).bar ? 'The engine agrees.' : 'The engine disagrees.'}</b> It said: {said(g)}.</p>}
          <div className="flex gap-2 border-t pt-5"><Button variant="outline" className="h-12 border-primary text-primary" disabled={!at} onClick={() => setAt(at - 1)}>Previous</Button><Button className="h-12 flex-1" disabled={at === GOLD.length - 1} onClick={() => setAt(at + 1)}>{done(g) ? 'Next post' : 'Skip for now'}</Button></div>
          <p className="text-base text-muted-foreground">{full ? 'Disagreements are the useful part. Note why each one happened.' : 'The engine’s answers stay hidden until you finish. Labels are saved in this browser only.'}</p>
        </div>
      </section>
      <nav aria-label="Jump to a post" className="mt-8 flex flex-wrap gap-1.5">{GOLD.map((x, i) => { const bad = full && !agree(x).bar; return <button key={x.id} type="button" onClick={() => setAt(i)} aria-current={i === at ? 'true' : undefined} aria-label={`Post ${i + 1}, ${bad ? 'engine disagrees' : done(x) ? 'labelled' : 'not labelled'}`} className={`size-11 rounded-md border-2 font-semibold aria-[current]:border-foreground ${bad ? 'border-doubt-wash bg-doubt-wash underline' : done(x) ? 'border-primary bg-primary text-white' : 'border-border'}`}>{i + 1}</button>; })}</nav>
    </>
  );
}
