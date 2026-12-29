import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Footer, Header } from '@/components/Shell';
import { Ask, TryIt } from './Live';
import { Evidence } from './Evidence';
import { Findings } from './Findings';
import { Golden } from './Golden';
import { Method } from './Method';
import '../index.css';

const PAGES = { findings: ['Findings', Findings], evidence: ['Evidence', Evidence], ask: ['Ask', Ask], try: ['Try it', TryIt], check: ['Golden set', Golden], method: ['Method', Method] };
const files = Promise.all(['findings', 'evidence', 'sources', 'golden'].map((f) => fetch(`/data/${f}.json`).then((r) => r.json())));
const current = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'findings');

function Engine() {
  const [page, setPage] = useState(current), [data, setData] = useState(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    files.then(([F, EV, SRC, GOLD]) => setData({ F, EV, SRC, GOLD, label: Object.fromEntries(F.barriers.map((b) => [b.key, b.label])), byId: new Map(EV.map((e) => [e.id, e])) }), () => setFailed(true));
    const go = () => { setPage(current()); scrollTo(0, 0); };
    addEventListener('hashchange', go); return () => removeEventListener('hashchange', go);
  }, []);
  const Page = PAGES[page][1];
  return (
    <div className="flex min-h-svh flex-col text-lg leading-normal">
      <div className="bg-slip">
        <Header><a href="/" className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white">Try the app</a></Header>
        <nav aria-label="Research sections" className="mx-auto grid w-full max-w-6xl grid-cols-3 gap-1 px-5 pt-1 sm:flex">
          {Object.entries(PAGES).map(([id, [name]]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined} className="flex min-h-11 items-center justify-center rounded-t-lg px-2 font-semibold whitespace-nowrap sm:px-4 text-primary hover:bg-white/50 aria-[current]:bg-white aria-[current]:text-foreground">{name}</a>)}
        </nav>
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-9">{data ? <Page {...data} /> : <p>{failed ? 'The evidence did not load. Refresh the page to try again.' : 'Loading the evidence…'}</p>}</main>
      <Footer>A student research project. Not affiliated with Splitwise. Quotes are short excerpts from public posts, linked to their source, with author names removed. Survey answers appear only as totals. <a className="underline" href="/evidence-log/">Evidence log</a> and <a className="underline" href="/survey-summary/">survey summary</a>.</Footer>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Engine />);
