import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Problem } from './Close';
import { SAMPLES } from '../samples';

/** The product in one picture: talk on one side, a slip everyone can check on the other. */
function Picture() {
  const say = (who, text, side) => <p className={`w-fit max-w-[17rem] rounded-2xl px-4 py-2.5 leading-snug ${side ? 'ml-auto rounded-br-sm bg-primary text-white' : 'rounded-bl-sm bg-white'}`}><b className="block text-sm">{who}</b>{text}</p>;
  const row = (a, b, amount) => <li className="flex items-center justify-between py-2"><span className="flex items-center gap-2">{a}<ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">pays</span>{b}</span><b className="tabular-nums">{amount}</b></li>;
  return (
    <figure className="mx-auto w-full max-w-md">
      <div className="space-y-2.5">{say('Kabir', 'stay ka 14,400 maine de diya tha')}{say('Zoya', 'dinners mine. thalassa me Arnav nahi tha na?', true)}{say('Arnav', 'chalo baad me dekhte hain hisaab')}</div>
      <div className="torn relative -mt-3 ml-auto w-[88%] rotate-2 bg-white px-6 pt-5 text-lg">
        <p className="flex items-baseline justify-between border-b-2 border-primary pb-2 font-bold text-primary"><span>Goa trip</span><span className="text-base font-semibold">Settle by Sunday</span></p>
        <ul className="divide-y">{row('Meher', 'Kabir', '₹5,371')}{row('Arnav', 'Kabir', '₹658')}{row('Arnav', 'Zoya', '₹3,179')}</ul>
      </div>
      <figcaption className="mt-3 text-center text-sm text-muted-foreground">Sample group. Names and amounts are made up.</figcaption>
    </figure>
  );
}

export function Start({ chat, setChat, me, setMe, onRead, busy, error }) {
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-x-14 gap-y-12 px-5 pt-3 pb-8 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pt-8">
      <div>
        <h1 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-tight text-balance text-primary sm:text-6xl">Settle up while everyone still remembers</h1>
        <p className="mt-3 max-w-xl text-lg">Paste your group's money talk. Get who owes whom, what still needs deciding, and one message to post.</p>
        <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); onRead(); }}>
          <div id="samples" className="flex flex-wrap items-center gap-2"><span className="font-semibold">Try a sample:</span>
            {Object.entries(SAMPLES).map(([k, v]) => <Button key={k} type="button" variant="outline" aria-pressed={chat === v.chat} className="rounded-full border-primary bg-transparent text-primary hover:bg-white aria-pressed:bg-white" onClick={() => { setChat(v.chat); setMe(v.me); }}>{k}</Button>)}</div>
          <Label htmlFor="chat" className="sr-only">Your group's messages or notes</Label>
          <Textarea id="chat" className="max-h-72 min-h-40 bg-white p-4 text-lg leading-snug" placeholder="Paste the part of the chat about money, or type what you remember." value={chat} onChange={(e) => setChat(e.target.value)} />
          <Problem>{error}</Problem>
          <Button id="read" type="submit" disabled={busy} className="h-14 w-full text-lg sm:w-auto sm:px-8">{busy ? 'Reading your messages…' : 'Work out who owes what'}</Button>
          <p role="status" className="text-muted-foreground">{busy && 'This can take up to half a minute.'}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><Label htmlFor="me">Notes say “I” or “me”? Your name:</Label><Input id="me" className="w-40 bg-white" maxLength={40} autoComplete="off" placeholder="Optional" value={me} onChange={(e) => setMe(e.target.value)} /></div>
        </form>
      </div>
      <Picture />
      <section className="border-t border-primary/30 pt-5 lg:col-span-2" aria-labelledby="privacy"><h2 id="privacy" className="text-lg font-bold">Before you paste</h2>
        <p className="mt-1 max-w-3xl">Use first names or initials. Phone numbers, UPI IDs and card numbers are hidden in your browser before anything is sent. Your work stays in this browser tab until you close it or start over, and never on our server. To read your text and write the message, it is sent to AI models run by Groq and Google (Gemini). Each may keep it under its own terms.</p></section>
    </main>
  );
}

/** While the model reads: the slip that is about to be filled in. */
export function Reading({ headingRef }) {
  const line = (w) => <span className={`h-5 animate-pulse rounded bg-secondary ${w}`} />;
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-3" id="reading">
      <div className="torn bg-white px-6 pt-6">
        <div role="status" className="border-b-2 border-primary pb-3"><h1 ref={headingRef} tabIndex={-1} className="text-4xl leading-none font-extrabold tracking-tight text-primary outline-none">Reading your messages</h1><p className="mt-2">Working out who paid, who shared, and what is unclear. This can take up to half a minute.</p></div>
        <div aria-hidden="true" className="divide-y">{['w-32', 'w-40', 'w-28'].map((w) => <div key={w} className="flex items-center gap-3 py-4"><span className="size-8 animate-pulse rounded-full bg-secondary" />{line(w)}<span className="flex-1" />{line('w-16')}</div>)}</div>
      </div>
    </main>
  );
}
