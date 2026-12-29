import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Source, Tag, Title } from './parts';

export function Evidence({ F, EV, label }) {
  const [q, setQ] = useState(''), [barrier, setBarrier] = useState(''), [region, setRegion] = useState(''), [shown, setShown] = useState(20);
  const on = (set) => (e) => { set(e.target.value); setShown(20); };
  const list = EV.filter((e) => (!q || (e.quote + (e.product || '')).toLowerCase().includes(q.toLowerCase())) && (!barrier || (barrier === 'none' ? !e.barriers.length : e.barriers.includes(barrier))) && (!region || e.region === region));
  return (
    <>
      <Title>Every count traces back to a post</Title>
      <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <Input type="search" placeholder="Search quotes" aria-label="Search quotes" value={q} onChange={on(setQ)} />
        <NativeSelect aria-label="Reason" value={barrier} onChange={on(setBarrier)}><NativeSelectOption value="">Any reason</NativeSelectOption><NativeSelectOption value="none">No reason given</NativeSelectOption>{F.barriers.map((b) => <NativeSelectOption key={b.key} value={b.key}>{b.label}</NativeSelectOption>)}</NativeSelect>
        <NativeSelect aria-label="Region" value={region} onChange={on(setRegion)}><NativeSelectOption value="">Anywhere</NativeSelectOption><NativeSelectOption value="IN">India</NativeSelectOption><NativeSelectOption value="other">Outside India</NativeSelectOption></NativeSelect>
      </div>
      <p role="status" className="mt-4 font-semibold">{list.length} of {EV.length} posts</p>
      {!list.length && <p className="mt-2">Nothing matches. Try a shorter word or clear a filter.</p>}
      <ul className="mt-2 grid gap-x-10 md:grid-cols-2">
        {list.slice(0, shown).map((e) => <li key={e.id} className="border-t py-5"><blockquote className="text-xl leading-snug">{e.quote ? `“${e.quote}”` : 'No quote kept'}</blockquote>
          <div className="mt-2.5 flex flex-wrap gap-1.5">{e.barriers.map((b) => <Tag key={b}>{label[b]}</Tag>)}{e.group_type !== 'unspecified' && <Tag>{e.group_type}</Tag>}</div>
          <p className="mt-2 text-base text-muted-foreground"><Source e={e} />{e.product && `, ${e.product}`}, {e.region === 'IN' ? 'India' : 'outside India'}{e.date && `, ${e.date.slice(0, 7)}`}. Confidence: {e.confidence}.</p></li>)}
      </ul>
      {list.length > shown && <Button variant="outline" className="mt-4 h-12 border-primary px-6 text-primary" onClick={() => setShown(shown + 40)}>Show more posts</Button>}
    </>
  );
}
