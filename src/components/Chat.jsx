import { useEffect, useRef } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';

const flat = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** The person's own words, one tap away, with the line behind an expense marked. at: null = closed, '' = no line. */
export function Chat({ text, at, setAt }) {
  const mark = useRef(null), q = flat(at || '');
  useEffect(() => { if (at) requestAnimationFrame(() => mark.current?.scrollIntoView({ block: 'center' })); }, [at]);
  let found = false;
  return (
    <Sheet open={at !== null} onOpenChange={(o) => !o && setAt(null)}>
      <SheetContent title="Your chat" description="Phone numbers and UPI IDs are hidden." id="chatSheet">
        {text.split('\n').filter((l) => l.trim()).map((l, i) => {
          const hit = q && flat(l).includes(q), first = hit && !found; if (hit) found = true;
          const [, who, said] = l.match(/^([^:]{1,40}):\s(.*)$/) || [null, '', l];
          return <p key={i} ref={first ? mark : null} className={`rounded-md px-3 py-2 leading-snug break-words ${hit ? 'bg-slip' : ''}`}>{hit && <span className="sr-only">Used for this expense: </span>}{who && <b className="block text-base">{who}</b>}{said}</p>;
        })}
      </SheetContent>
    </Sheet>
  );
}
