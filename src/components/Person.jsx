import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** The letters tell people apart, so every badge can share one quiet colour. */
function letters(name, people) {
  const one = (n) => n[0]?.toUpperCase(), clash = (f) => people.some((p) => p !== name && f(p) === f(name));
  return !clash(one) ? one(name) : !clash((n) => n.slice(0, 2).toLowerCase()) ? name.slice(0, 2) : name[0] + name.at(-1);
}
export const Dot = ({ name, people, small }) => <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center rounded-full bg-secondary font-bold text-primary ${small ? 'size-6 text-[0.8125rem]' : 'size-7 text-base sm:size-8'}`}>{letters(name, people)}</span>;

/** A finished step takes one line, and can be reopened. */
export const Done = ({ id, children, onChange, what, btnRef }) => (
  <div id={id} className="flex scroll-mt-4 items-center justify-between gap-2 rounded-lg border bg-white py-1.5 pr-1 pl-4">
    <p className="flex min-w-0 items-start gap-2.5"><Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" /><span className="sr-only">Done: </span><span className="min-w-0 break-words">{children}</span></p>
    <Button ref={btnRef} variant="link" className="px-3" onClick={onChange}>Change<span className="sr-only"> {what}</span></Button>
  </div>
);
