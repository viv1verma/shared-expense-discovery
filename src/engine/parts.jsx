import { Badge } from '@/components/ui/badge';

export const Title = ({ children, lead }) => <div className="mb-8 max-w-4xl"><h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight text-balance text-primary sm:text-5xl">{children}</h1>{lead && <p className="mt-3 max-w-3xl text-xl leading-snug">{lead}</p>}</div>;
export const H2 = ({ children }) => <h2 className="mt-14 mb-4 max-w-3xl text-3xl leading-tight font-bold text-balance">{children}</h2>;
export const Tag = ({ children }) => <Badge variant="secondary" className="h-auto rounded-md px-2.5 py-1 text-base whitespace-normal">{String(children).replaceAll('_', ' ')}</Badge>;
const SOURCE = { app_store: 'App Store review', google_play: 'Google Play review', hacker_news: 'Hacker News comment', stack_exchange: 'Stack Exchange question' };
export const Source = ({ e }) => <a href={e.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">{SOURCE[e.source]}</a>;
export async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error || 'Something went wrong. Try again.'); return o;
}
