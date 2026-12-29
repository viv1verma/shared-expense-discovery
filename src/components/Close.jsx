import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, MessageCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

export const Problem = ({ children }) => children ? <Alert className="border-transparent bg-doubt-wash p-4"><AlertDescription className="text-lg text-foreground">{children}</AlertDescription></Alert> : null;

export function Close({ terms, setTerms, onWrite, busy, error, note, setNote, noteWhy, testSummary, isNext }) {
  const [copied, setCopied] = useState(''), box = useRef(null);
  useEffect(() => { setCopied(''); if (noteWhy) box.current?.scrollIntoView({ block: 'start' }); }, [noteWhy]);
  const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); setCopied(m); } catch { setCopied('Select the text and copy it.'); } };
  const set = (k) => (e) => setTerms({ ...terms, [k]: e.target.value });
  return (
    <section aria-labelledby="c-title" id="close" className="scroll-mt-4 space-y-4 rounded-lg border bg-white p-5 sm:p-7">
      <div>
        <h2 id="c-title" className="text-2xl font-bold">Message to post in your group</h2>
        <p className="mt-1 text-muted-foreground">It lists every expense and who shared it, so everyone can check the sums.</p>
      </div>
      <Collapsible>
        <CollapsibleTrigger asChild><Button variant="link" id="options" className="group px-0">Add a title or let small amounts go<ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" /></Button></CollapsibleTrigger>
        <CollapsibleContent className="grid gap-4 pt-2 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="small">Small amounts</Label>
          <NativeSelect id="small" value={terms.small} onChange={set('small')}><NativeSelectOption value="0">Settle them all</NativeSelectOption>{[50, 100, 200].map((n) => <NativeSelectOption key={n} value={n}>Let go of anything under ₹{n}</NativeSelectOption>)}</NativeSelect></div>
        <div className="space-y-1.5"><Label htmlFor="title">What was this for?</Label><Input id="title" maxLength={50} placeholder="our shared expenses" value={terms.title} onChange={set('title')} /></div>
        </CollapsibleContent>
      </Collapsible>
      <Problem>{error}</Problem>
      <Button id="write" disabled={busy} variant={isNext ? 'default' : 'outline'} className={`h-14 w-full text-lg ${isNext ? 'max-lg:hidden' : 'border-primary text-primary'}`} onClick={onWrite}>{busy ? 'Writing it in your group’s style…' : noteWhy ? 'Write it again' : 'Write the group message'}</Button>
      {noteWhy && (
        <div ref={box} className="scroll-mt-4 space-y-3 border-t pt-5" id="noteBox">
          <Label htmlFor="note" className="text-xl">Edit anything before you post it</Label>
          <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-64 rounded-2xl rounded-br-sm border-transparent bg-secondary p-4 text-lg leading-snug" />
          <p className="text-muted-foreground" id="noteWhy">{noteWhy}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-12" onClick={() => copy(note, 'Copied. Paste it in your group when you are ready.')}><Copy aria-hidden="true" />Copy message</Button>
            <Button asChild variant="outline" className="h-12 border-primary text-primary"><a href={`https://wa.me/?text=${encodeURIComponent(note)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />Open in WhatsApp</a></Button>
          </div>
          <p className="text-muted-foreground">WhatsApp lets you choose the chat. Nothing is sent until you press send.</p>
          <Button variant="link" className="px-0" onClick={() => copy(testSummary(), 'Copied. It has counts only.')}>Copy test summary</Button>
          <p role="status" className="flex items-center gap-2 font-semibold">{copied && <Check className="size-4" aria-hidden="true" />}{copied}</p>
        </div>
      )}
    </section>
  );
}
