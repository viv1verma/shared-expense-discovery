import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Done } from './Person';
import { rupees } from '../../lib/ledger.js';

function TypeAmount({ onAnswer, other }) {
  const [v, setV] = useState('');
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (+v > 0) onAnswer({ label: rupees(+v), amount: +v }); }}>
      <Input type="number" min="1" step="any" inputMode="decimal" className="w-36 border-transparent bg-background" placeholder={other ? 'Other amount' : 'Amount in ₹'} aria-label="Amount in rupees" value={v} onChange={(e) => setV(e.target.value)} />
      <Button type="submit" variant="outline" className="border-transparent bg-white text-primary">Use this</Button>
    </form>
  );
}

export function Questions({ questions, nameOf, onAnswer, onAskGroup, onReopen }) {
  if (!questions.length) return null;
  const open = questions.filter((q) => !q.answer), done = questions.filter((q) => q.answer);
  const choice = 'h-auto min-h-11 border-transparent bg-white py-2 text-left whitespace-normal text-primary';
  return (
    <section aria-label="Questions for the group" id="questions" className="scroll-mt-4 space-y-3">
      {open.length > 0 && <h2 className="text-2xl font-bold">{open.length} {open.length === 1 ? 'thing' : 'things'} only your group can decide</h2>}
      {open.map((q) => (
        <div key={q.id} className="rounded-lg bg-doubt-wash p-5">
          <p className="text-xl leading-snug font-bold">{q.question}</p>
          <p className="mt-1 mb-3">{q.why}</p>
          <div className="flex flex-wrap items-center gap-2">
            {q.options?.length ? q.options.map((o) => <Button key={o.label} variant="outline" className={choice} onClick={() => onAnswer(q.id, o)}>{o.label}</Button>)
              : !q.needs_amount && <Button variant="outline" className={choice} onClick={() => onAnswer(q.id, { label: 'Kept as it is' })}>Keep it as it is</Button>}
            {q.needs_amount && <TypeAmount other={q.options?.length > 0} onAnswer={(o) => onAnswer(q.id, o)} />}
            <Button variant="link" className="px-1 text-foreground underline" onClick={() => onAskGroup(q.id)}>Ask the group first</Button>
          </div>
        </div>
      ))}
      {done.map((q) => <Done key={q.id} what={`your answer: ${q.question}`} onChange={() => onReopen(q.id)}>{nameOf(q) || q.question}: <b>{q.answer}</b></Done>)}
    </section>
  );
}
