import { useState } from 'react';
import { Problem } from '@/components/Close';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import example from './example.json';
import { Source, Tag, Title, post } from './parts';

const QUESTIONS = ['What happens between an expense being added and it being settled?', 'What do people doubt about the balances they see?', 'How do people settle in practice, and what do they do afterwards?', 'How do trips differ from flatmates?', 'What do people avoid saying about money owed?'];
const POSTS = 'Splitwise is fine but nobody opens it after the trip. I paid 18k for the villa and feel cheap asking again and again.\n\nFlatmate bola next month adjust kar lenge, ab 4 mahine ho gaye.\n\nWe each scan and pay before leaving the restaurant so there is never anything pending.';

function useCall() {
  const [state, set] = useState({});
  return [state, async (path, body) => { set({ busy: true }); try { set({ out: await post(path, body) }); } catch (e) { set({ error: e.message }); } }];
}

export function Ask({ byId }) {
  const [q, setQ] = useState(''), [{ out, busy, error }, call] = useCall();
  const shown = out || (!busy && !error && example);
  const claims = (title, l = []) => l.length > 0 && <><h3 className="mt-6 text-xl font-bold">{title}</h3><ul className="mt-2 space-y-3">{l.map((p) => <li key={p.claim}>{p.claim}<span className="mt-0.5 flex flex-wrap gap-x-4 text-base">{p.ids.map((i) => <Source key={i} e={byId.get(i)} />)}</span></li>)}</ul></>;
  return (
    <>
      <Title lead="The model sees only the coded posts and the computed totals. Any claim that cites no real post is removed.">Ask the evidence a question</Title>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); call('/api/ask', { question: q }); }}>
          <Label htmlFor="q">Your question</Label><Textarea id="q" maxLength={400} className="min-h-28 p-3 text-lg" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit" disabled={busy || q.trim().length < 8} className="h-12 px-6 text-lg">{busy ? 'Reading the evidence…' : 'Ask'}</Button>
          <div><h2 className="font-bold">Questions to start with</h2><ul className="mt-1 divide-y border-y">{QUESTIONS.map((t) => <li key={t}><button type="button" className="min-h-12 w-full py-2.5 text-left text-primary hover:underline focus-visible:outline-3 focus-visible:outline-ring" onClick={() => setQ(t)}>{t}</button></li>)}</ul></div>
        </form>
        <div aria-live="polite"><Problem>{error}</Problem>
          {shown ? <div className="rounded-lg bg-secondary p-6" id="answer">{!out && <p className="mb-3"><b>Example, saved {example.saved}.</b> The question was “{example.question}”</p>}<p className="text-xl leading-snug font-semibold">{shown.answer}</p>{claims('What supports this', shown.points)}{claims('What points the other way', shown.against)}<h3 className="mt-6 text-xl font-bold">What this can't tell us</h3><p className="mt-1">{shown.gap}</p>{shown.dropped > 0 && <p className="mt-4 rounded-md bg-doubt-wash p-3 font-semibold">{shown.dropped} {shown.dropped === 1 ? 'claim' : 'claims'} removed because the source did not exist.</p>}</div>
            : !error && <p className="rounded-lg border-2 border-dashed p-6 text-muted-foreground">Reading the evidence. This can take up to half a minute.</p>}</div>
      </div>
    </>
  );
}

export function TryIt({ label }) {
  const [t, setT] = useState(POSTS), [{ out, busy, error }, call] = useCall(), posts = t.split(/\n\s*\n/).filter((x) => x.trim());
  return (
    <>
      <Title lead="Paste posts you are allowed to use, with a blank line between them. Remove names first. They go to AI models run by Groq or Google (Gemini) and are not stored here.">Run the engine on new posts</Title>
      <div className="grid gap-10 lg:grid-cols-2">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); call('/api/code', { posts }); }}>
          <Label htmlFor="posts">Posts</Label><Textarea id="posts" className="max-h-96 min-h-64 p-3 text-lg leading-snug" value={t} onChange={(e) => setT(e.target.value)} />
          <Button type="submit" disabled={busy || !posts.length} className="h-12 px-6 text-lg">{busy ? 'Coding…' : `Code ${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`}</Button>
        </form>
        <div aria-live="polite"><Problem>{error}</Problem>
          {out ? <ul className="divide-y border-y" id="coded">{out.results.map((r) => <li key={r.id} className="py-4"><p className="text-xl leading-snug">“{r.quote || posts[+r.id.slice(1) - 1]?.slice(0, 140)}”</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{[r.relevant ? 'about shared expenses' : 'not relevant', r.kind, r.speed !== 'unknown' && r.speed, r.group_type !== 'unspecified' && r.group_type, ...r.barriers.map((b) => label[b]), r.enabler !== 'none' && `helped by: ${r.enabler}`].filter(Boolean).map((x) => <Tag key={x}>{x}</Tag>)}</div>
            <p className="mt-2 text-base text-muted-foreground">Confidence: {r.confidence}. {r.quote_ok ? 'Quote found in the post.' : 'Quote rejected: it was not in the post.'}</p></li>)}</ul>
            : !error && <p className="rounded-lg border-2 border-dashed p-6 text-muted-foreground">{busy ? 'This can take up to half a minute.' : 'Each post appears here with its codes and the quote that supports them.'}</p>}</div>
      </div>
    </>
  );
}
