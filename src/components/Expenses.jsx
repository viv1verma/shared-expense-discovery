import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Dot } from './Person';
import { ready, rupees } from '../../lib/ledger.js';

/** One label per row. Real doubt is coloured; a plain assumption is only noted. */
export function status(e) {
  if (e.off) return { text: 'Not counted' };
  if (e.amount == null) return { text: e.guess !== undefined ? 'Amount not agreed' : 'Amount missing', doubt: true };
  if (!e.paid_by) return { text: 'Payer not known', doubt: true };
  if (!e.shared_by.length) return { text: 'Nobody shares this', doubt: true };
  if (e.hold) return { text: 'Group to confirm', doubt: true };
  if (e.warnings.length) return { text: 'Check this', doubt: true };
  return e.assumption ? { text: 'Assumed' } : null;
}

function splitText(e, people) {
  const n = e.shared_by.length, out = people.filter((p) => !e.shared_by.includes(p));
  if (!n) return 'not split';
  if (n === 1) return `only ${e.shared_by[0]}`;
  if (n === 2 && out.length && e.split !== 'custom') return `split by ${e.shared_by.join(' and ')}`;
  const base = e.split === 'custom' ? `split by ${n}, different shares` : `split by ${n}`;
  return out.length && out.length <= 2 ? `${base}, without ${out.join(' and ')}` : base;
}

function Row({ e, people, onEdit, onToggleOff, onConfirm, onShowChat }) {
  const [changing, setChanging] = useState(false), toConfirm = ready(e) && (e.assumption || e.warnings.length > 0 || e.hold), form = !toConfirm || changing;
  const s = status(e), share = (p) => e.split === 'custom' && e.custom_shares.find((c) => c.name === p);
  return (
    <AccordionItem value={e.id} data-expense>
      <AccordionTrigger className="items-center gap-3 py-3.5 text-lg hover:no-underline">
        <span className={`min-w-0 flex-1 ${e.off ? 'opacity-60' : ''}`}>
          <span className="flex items-baseline justify-between gap-3">
            <span className={`min-w-0 font-bold break-words ${e.off ? 'line-through' : ''}`}>{e.what}</span>
            <span className="font-bold tabular-nums">{e.amount == null ? '₹ ?' : rupees(e.amount)}</span>
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-normal text-muted-foreground">
            <span className="flex items-center gap-1.5">{e.paid_by && <Dot name={e.paid_by} people={people} small />}<span>{e.paid_by ? `${e.paid_by} paid` : 'Payer not known'} · {splitText(e, people)}</span></span>
            {s && <Badge variant="outline" data-doubt={s.doubt || undefined} className={`h-6 text-sm ${s.doubt ? 'border-transparent bg-doubt-wash font-semibold text-foreground' : 'text-muted-foreground'}`}>{s.text}</Badge>}
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="h-auto space-y-4 pb-5 text-base">
        {e.warnings.map((w) => <p key={w} className="font-medium text-doubt">{w}</p>)}
        {e.hold && ready(e) && <p className="font-medium text-doubt">Counted with these figures for now. The group message asks everyone to confirm.</p>}
        {(e.quote || e.assumption) && (
          <div className="space-y-1 text-muted-foreground">
            {e.quote && <p className="mb-0!">From your text: “{e.quote}” <button type="button" className="min-h-11 font-semibold text-primary underline underline-offset-4" onClick={() => onShowChat(e.quote)}>See it in the chat</button></p>}
            {e.assumption && <p>Assumed: {e.assumption}</p>}
          </div>
        )}
        {toConfirm && !changing && <div className="flex flex-wrap gap-2"><Button variant="secondary" className="text-primary" onClick={() => onConfirm([e.id])}><Check aria-hidden="true" />Yes, that's right</Button><Button variant="outline" className="border-primary text-primary" onClick={() => setChanging(true)}>Change it</Button></div>}
        {form && <><div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1.5"><Label htmlFor={`w-${e.id}`}>For</Label><Input id={`w-${e.id}`} key={e.what} defaultValue={e.what} onBlur={(v) => v.target.value !== e.what && onEdit(e.id, (x) => { x.what = v.target.value; }, true)} /></div>
          <div className="space-y-1.5"><Label htmlFor={`a-${e.id}`}>Amount (₹)</Label><Input id={`a-${e.id}`} key={e.amount} type="number" inputMode="decimal" min="0" step="any" placeholder="Missing" defaultValue={e.amount ?? ''}
            onBlur={(v) => { const n = +v.target.value > 0 ? +v.target.value : null; if (n !== e.amount) onEdit(e.id, (x) => { x.amount = n; x.split = 'equal'; }); }} /></div>
          <div className="space-y-1.5"><Label htmlFor={`p-${e.id}`}>Paid by</Label><NativeSelect id={`p-${e.id}`} value={e.paid_by || ''} onChange={(v) => { const p = v.target.value || null; onEdit(e.id, (x) => { x.paid_by = p; }); }}>
            <NativeSelectOption value="">Not sure</NativeSelectOption>{people.map((p) => <NativeSelectOption key={p} value={p}>{p}</NativeSelectOption>)}
          </NativeSelect></div>
        </div>
        <div className="space-y-1.5">
          <p className="mb-1.5! text-sm font-medium" id={`s-${e.id}`}>Shared by</p>
          <ToggleGroup type="multiple" variant="outline" className="w-full flex-wrap" aria-labelledby={`s-${e.id}`} value={e.shared_by} onValueChange={(l) => onEdit(e.id, (x) => { x.shared_by = l; x.split = 'equal'; })}>
            {people.map((p) => <ToggleGroupItem key={p} value={p} className="rounded-full border-border text-muted-foreground data-[state=on]:border-primary data-[state=on]:bg-secondary data-[state=on]:text-foreground">
              {e.shared_by.includes(p) && <Check className="text-primary" aria-hidden="true" />}{p}{share(p) ? ` ${rupees(share(p).amount)}` : ''}
            </ToggleGroupItem>)}
          </ToggleGroup>
        </div>
        <Button variant="link" className="-ml-4" onClick={() => onToggleOff(e.id)}>{e.off ? 'Count this again' : "Don't count this"}</Button></>}
      </AccordionContent>
    </AccordionItem>
  );
}

export function Expenses({ st, show, setShow, total, open, setOpen, onAdd, onEdit, onToggleOff, onTogglePayment, onConfirm, onShowChat }) {
  const assumed = st.expenses.filter((e) => status(e)?.text === 'Assumed').map((e) => e.id);
  return (
    <section aria-labelledby="e-title" id="expenses" className="scroll-mt-4 rounded-lg border bg-white p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h2 id="e-title" className="text-2xl font-bold">What was spent</h2>
        <Button variant="outline" className={show ? '' : 'max-lg:hidden'} onClick={onAdd}><Plus aria-hidden="true" />Add</Button>
      </div>
      <button type="button" id="showExpenses" aria-expanded={show} aria-controls="expenseList" onClick={() => setShow(!show)} className="mt-1 flex min-h-11 w-full items-center justify-between gap-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring lg:hidden">
        <span>{st.expenses.length} {st.expenses.length === 1 ? 'expense' : 'expenses'}, <b>{rupees(total)}</b>{assumed.length > 0 && <span className="block text-base text-muted-foreground">{assumed.length} assumed</span>}</span>
        <span className="font-semibold text-primary">{show ? 'Hide' : 'Show'}</span>
      </button>
      <div id="expenseList" className={show ? '' : 'max-lg:hidden'}>
      <p className="mt-1 text-muted-foreground">Tap a line to see where it came from or to change it.</p>
      {assumed.length > 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg bg-secondary py-2 pr-2 pl-4"><p>{assumed.length} lines are assumed. Look right?</p><Button variant="outline" id="confirmAll" className="border-primary text-primary" onClick={() => onConfirm(assumed)}>Yes, all {assumed.length}</Button></div>}
      <Accordion type="multiple" value={open} onValueChange={setOpen} className="mt-2 border-y">
        {st.expenses.map((e) => <Row key={e.id} e={e} people={st.people} onEdit={onEdit} onToggleOff={onToggleOff} onConfirm={onConfirm} onShowChat={onShowChat} />)}
      </Accordion>
      {st.payments.length > 0 && <div className="mt-5"><h3 className="font-semibold">Already paid back</h3>
        {st.payments.map((p, i) => <p key={i} className="flex flex-wrap items-center"><span className={p.off ? 'line-through opacity-60' : ''}>{p.from} sent {p.to} {rupees(p.amount)}</span><Button variant="link" onClick={() => onTogglePayment(i)}>{p.off ? 'Count this again' : "Don't count this"}</Button></p>)}</div>}
      {st.left_out.length > 0 && <div className="mt-4"><h3 className="font-semibold">Left out on purpose</h3>{st.left_out.map((l, i) => <p key={i} className="mt-1 text-muted-foreground">“{l.quote}” {l.reason}</p>)}</div>}
      </div>
    </section>
  );
}
