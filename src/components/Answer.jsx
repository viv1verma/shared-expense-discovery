import { ArrowRight, ChevronDown, TriangleAlert } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Dot } from './Person';
import { ready, rupees } from '../../lib/ledger.js';

const whole = (v) => rupees(Math.round(v));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const Open = ({ children }) => <div className="flex items-start gap-2.5 rounded-lg bg-doubt-wash px-4 py-3 font-semibold"><TriangleAlert className="mt-1 size-5 shrink-0" aria-hidden="true" /><div className="min-w-0">{children}</div></div>;

/** The result comes first: who pays whom. While anything is open, the headline says so. */
export function Answer({ st, result, headingRef, live, setYou }) {
  const { transfers, letGo, undecided, total, net, rows } = result, { people, you } = st;
  const missed = st.uncounted.filter((n) => !st.expenses.some((e) => e.amount === n));
  const unused = st.unused.filter((p) => !st.expenses.some((e) => e.shared_by.includes(p)));
  const settled = !undecided.length && !missed.length && !st.questions.some((q) => !q.answer);
  const sum = (k) => transfers.filter((t) => t[k] === you).reduce((s, t) => s + t.amount, 0), pay = sum('from'), get = sum('to');
  const flash = live ? 'flash' : '', who = (p) => <span className="flex items-center gap-1.5 sm:gap-2"><Dot name={p} people={people} /><span className={p === you ? 'font-bold' : ''}>{p}{p === you && <span className="max-sm:sr-only"> (you)</span>}</span></span>;
  return (
    <section className="overflow-hidden rounded-lg border bg-white" id="answer">
      <div aria-live="polite" className="mx-5 border-b pt-5 pb-4 sm:mx-7 sm:pt-6">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl leading-none font-extrabold tracking-tight outline-none">{!transfers.length ? 'Nothing to settle yet' : settled ? `${count(transfers.length, 'transfer settles', 'transfers settle')} it` : `${count(transfers.length, 'transfer', 'transfers')} so far`}</h1>
        <p className="mt-2 text-lg">{rupees(total)} counted across {count(st.expenses.filter(ready).length, 'expense', 'expenses')}</p>
      </div>
      <div className="space-y-4 px-5 pt-1 pb-4 sm:px-7">
        {transfers.length > 0 && (
          <ul className="divide-y" id="transfers">
            {transfers.map((t) => (
              <li key={t.from + t.to} className={`flex items-center justify-between gap-3 py-3 text-xl ${you && t.from !== you && t.to !== you ? 'opacity-75' : ''}`}>
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 sm:gap-x-2">{who(t.from)}<ArrowRight className="size-4" aria-hidden="true" /><span className="sr-only">pays</span>{who(t.to)}</span>
                <b key={t.amount} className={`text-2xl tabular-nums ${flash}`}>{rupees(t.amount)}</b>
              </li>
            ))}
          </ul>
        )}
        {(undecided.length > 0 || missed.length > 0 || unused.length > 0) && <div className="space-y-2">
          {undecided.length > 0 && <Open>Not counted yet: {undecided.join(', ')}</Open>}
          {missed.length > 0 && <Open>Your messages mention {missed.map(rupees).join(', ')}, but {missed.length === 1 ? 'it is' : 'they are'} not counted here. Add an expense if {missed.length === 1 ? 'it' : 'they'} should be.</Open>}
          {unused.length > 0 && <Open>{unused.join(', ')} {unused.length === 1 ? 'is' : 'are'} named in your messages but not sharing any cost here.</Open>}
        </div>}
        {letGo.length > 0 && <p>Letting go: {letGo.map((t) => `${t.from} to ${t.to} ${rupees(t.amount)}`).join(', ')}</p>}
        {!transfers.length && !settled ? null : you ? (
          <p className="flex flex-wrap items-center justify-between gap-x-3" id="you"><b className="text-xl">{pay ? `You pay ${rupees(pay)}` : get ? `You get ${rupees(get)}` : 'You are all square'}{!settled && ' so far'}</b><Button variant="link" className="px-0" onClick={() => setYou('')}>Not {you}?</Button></p>
        ) : transfers.length > 0 && (
          <div role="group" aria-labelledby="you-l" id="youPick" className="flex flex-wrap items-center gap-2"><span id="you-l" className="mr-1 font-semibold">Which one is you?</span>
            {people.map((p) => <Button key={p} variant="outline" className="rounded-full border-primary px-3.5 text-primary" onClick={() => setYou(p)}>{p}</Button>)}</div>
        )}
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="link" className="group px-0">How each number was reached<ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" /></Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-4 pt-2 text-base">
            {Object.entries(rows).filter(([, x]) => x.length).map(([p, x]) => (
              <div key={p}>
                <p className="mb-1 flex items-center gap-2 text-lg font-semibold"><Dot name={p} people={people} small />{p} {Math.round(net[p]) === 0 ? 'is all square' : net[p] > 0 ? `gets ${whole(net[p])}` : `pays ${whole(-net[p])}`}</p>
                <ul>{x.map((y, i) => <li key={i} className="flex justify-between gap-4 py-0.5"><span className="min-w-0">{y.what}</span><span className="shrink-0 whitespace-nowrap tabular-nums">{y.amount < 0 ? '−' : '+'}{whole(Math.abs(y.amount))}</span></li>)}</ul>
              </div>
            ))}
            <p>Shown to the nearest rupee, so a line can look ₹1 off. The sums use exact paise.</p>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </section>
  );
}
