import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Done } from './Person';

/** Naming a day is the point of the product, so the likely days are one tap away. */
function quickDays(today) {
  const at = (n) => { const d = new Date(today + 'T12:00'); d.setDate(d.getDate() + n); return [d.toISOString().slice(0, 10), d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })]; };
  const toSunday = (7 - new Date(today + 'T12:00').getDay()) % 7 || 7;
  return [['Tomorrow', 1], ['Sunday', toSunday], ['In a week', 7]].filter(([, n], i, l) => l.findIndex((x) => x[1] === n) === i).map(([name, n]) => [name, ...at(n)]);
}

export function Day({ by, setBy, hint, today, fromChat }) {
  const [open, setOpen] = useState(!by), change = useRef(null), moved = useRef(false);
  useEffect(() => { if (moved.current && !open) change.current?.focus({ preventScroll: true }); }, [open]);
  const close = () => { moved.current = true; setOpen(false); };
  if (by && !open) return <Done id="day" btnRef={change} what="the day" onChange={() => setOpen(true)}>Settle by <b>{new Date(by + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</b>{fromChat && <span className="block text-base text-muted-foreground">From your messages</span>}</Done>;
  return (
    <section aria-labelledby="d-title" id="day" className="scroll-mt-4 rounded-lg border bg-white p-5 sm:p-7">
      <h2 id="d-title" className="text-2xl font-bold">Which day does everyone settle by?</h2>
      <p className="mt-1 text-muted-foreground">{hint}</p>
      <div className="mt-4 grid grid-cols-3 gap-2" id="days">
        {quickDays(today).map(([name, iso, label]) => <Button key={name} variant="outline" aria-pressed={by === iso} className="h-auto flex-col gap-0 border-primary px-1 py-2 text-primary aria-pressed:bg-secondary aria-pressed:ring-2 aria-pressed:ring-primary" onClick={() => { setBy(iso); close(); }}><span>{name}</span><span className="text-sm font-normal">{label}</span></Button>)}
      </div>
      <div className="mt-3 flex items-center gap-3"><Label htmlFor="by" className="shrink-0">Or pick a date</Label><Input id="by" type="date" min={today} value={by} onChange={(e) => setBy(e.target.value)} onBlur={() => by && close()} /></div>
    </section>
  );
}
