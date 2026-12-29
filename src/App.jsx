import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquareText, Undo2 } from 'lucide-react';
import { Answer } from '@/components/Answer';
import { Chat } from '@/components/Chat';
import { Close } from '@/components/Close';
import { Day } from '@/components/Day';
import { Expenses, status } from '@/components/Expenses';
import { Questions } from '@/components/Questions';
import { Footer, Header } from '@/components/Shell';
import { Reading, Start } from '@/components/Start';
import { Button } from '@/components/ui/button';
import { answer, check, mask, noteIsSafe, plainNote, ready, rupees, settle, fillNote, spentLines } from '../lib/ledger.js';

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error || 'Something went wrong. Try again.'); return o;
}
const hintFor = (t, by) => ({ clear_date: by === t.date ? 'This date came from your messages.' : 'Your messages named a different day.', vague: `Your group said “${t.quote}”. That's hard to act on, so pick a day.` }[t.kind] || 'Nobody has named a day yet. Pick one the group can live with.');
const NO_TERMS = { by: '', small: '0', title: '' };
// Kept for this tab only, so a refresh does not lose the work. Phone numbers and UPI IDs are already masked.
const KEY = 'samepage', saved = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } })();

export default function App() {
  const [chat, setChat] = useState(saved.chat || ''), [me, setMe] = useState(saved.me || '');
  const [st, setSt] = useState(saved.st || null), [past, setPast] = useState([]), [open, setOpen] = useState([]), [chatAt, setChatAt] = useState(null);
  const [show, setShow] = useState(false), [seen, setSeen] = useState(false); // expenses start folded on a phone
  const [terms, setTermsRaw] = useState(saved.terms || NO_TERMS), [note, setNote] = useState(saved.note || ''), [noteWhy, setNoteWhy] = useState(saved.noteWhy || '');
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  const log = useRef(saved.log || {}), heading = useRef(null);
  const result = useMemo(() => st && settle(st, +terms.small), [st, terms.small]);

  useEffect(() => { if (st || busy === 'read') { scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); } }, [!st, busy === 'read']);

  useEffect(() => { try { if (st) sessionStorage.setItem(KEY, JSON.stringify({ chat: log.current.text, me, st, terms, note, noteWhy, log: log.current })); else sessionStorage.removeItem(KEY); } catch { /* storage is off: the page still works, a refresh starts over */ } }, [st, me, terms, note, noteWhy]);

  // Any change makes an already written message out of date, so it is put away.
  const change = (fn) => { const next = structuredClone(st); fn(next); setPast([...past.slice(-29), st]); setSt(next); setNoteWhy(''); setError(''); };
  const undo = () => { setSt(past.at(-1)); setPast(past.slice(0, -1)); setNoteWhy(''); setError(''); };
  const setTerms = (t) => { setTermsRaw(t); setNoteWhy(''); setError(''); };
  const edit = (id, fn, keepDoubts) => { log.current.edits++; change((s) => { const e = s.expenses.find((x) => x.id === id); fn(e); if (!keepDoubts) Object.assign(e, { basis: 'confirmed', assumption: '', warnings: [], hold: false }); }); };

  async function read() {
    const text = mask(chat.trim()); setError('');
    if (text.length < 15) return setError('Paste a few lines about what was spent.');
    setBusy('read'); const t0 = Date.now();
    try {
      const raw = await post('/api/read', { chat: text, me: me.trim(), today: today() });
      if (!raw.about_shared_money || !raw.expenses?.length) throw new Error('We could not find any shared spending in that text. Add who paid, how much, and who was there.');
      const s = check(raw, text, me);
      log.current = { text, t0, ms: Date.now() - t0, edits: 0, asked: 0 };
      setTermsRaw({ ...NO_TERMS, by: /^\d{4}-\d\d-\d\d$/.test(s.timing.date || '') ? s.timing.date : '' });
      setOpen([]); setPast([]); setNoteWhy(''); setShow(false); setSeen(false);
      setSt({ ...s, you: s.people.find((p) => p.toLowerCase() === me.trim().toLowerCase()) || '' });
    } catch (e) { setError(e.message); }
    setBusy('');
  }

  async function write() {
    setError(''); setNoteWhy('');
    const stop = (m) => { setError(m); document.getElementById('close')?.scrollIntoView({ block: 'start' }); };
    if (!terms.by) return stop('Pick a day to settle by first. A group that has not named a day tends to wait.');
    if (!result.transfers.length) return stop('There is nothing to settle yet. Check the amounts and who paid.');
    const money = (l) => l.map((t) => ({ ...t, amount: rupees(t.amount) })), counted = st.expenses.filter(ready);
    const facts = { title: terms.title.trim() || 'our shared expenses', total: rupees(result.total), payers: [...new Set(counted.map((e) => e.paid_by))], transfers: money(result.transfers), let_go: money(result.letGo),
      undecided: result.undecided, spent: spentLines(st),
      pay_by: new Date(terms.by + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) };
    setBusy('write');
    let text = plainNote(facts), why = 'The AI version did not pass our checks, so this is our plain one. The numbers are the same.';
    try { const { spent, transfers, ...words } = facts; // the model gets no transfers or expenses: code adds them
      const o = await post('/api/note', { facts: words, sample: log.current.text }); if (noteIsSafe(o.note, facts)) { text = o.note; why = 'The amounts come straight from the numbers above. The AI only wrote the wording.'; } } catch (e) { why = `${e.message} This is our plain version. The numbers are the same.`; }
    setNote(fillNote(text, facts)); setNoteWhy(why); setBusy('');
  }

  const testSummary = () => { const l = log.current, mine = (e) => e.id.startsWith('m'); return [`people: ${st.people.length}`, `expenses read: ${st.expenses.filter((e) => !mine(e)).length}`, `expenses added by hand: ${st.expenses.filter(mine).length}`, `questions raised: ${st.questions.length}`, `questions answered: ${l.asked}`, `corrections made: ${l.edits}`, `timing in chat: ${st.timing.kind}`, `seconds to read: ${Math.round(l.ms / 1000)}`, `minutes to message: ${((Date.now() - l.t0) / 6e4).toFixed(1)}`].join('\n'); };

  const add = () => { const id = `m${Date.now()}`; log.current.edits++; change((s) => s.expenses.push({ id, what: 'New expense', amount: null, paid_by: null, shared_by: [...s.people], split: 'equal', custom_shares: [], basis: 'confirmed', assumption: '', quote: '', warnings: [], off: false })); setOpen([...open, id]); };

  const waiting = st?.questions.some((q) => !q.answer), check1 = !seen && st?.expenses.some((e) => { const s = status(e); return s && !e.off && s.text !== 'Group to confirm'; });
  const look = (v = true) => { setShow(v); if (v) setSeen(true); };
  const [nextText, nextTo] = waiting ? ['Answer the open question', 'questions'] : !terms.by ? ['Pick a day to settle by', 'day'] : noteWhy ? ['See the message', 'noteBox'] : check1 ? ['Check what was spent', 'expenses'] : ['Write the group message', 'close'];

  return (
    <div className={`flex min-h-svh flex-col text-lg leading-normal ${st ? 'bg-muted' : 'bg-slip'}`}>
      <div className="bg-slip"><Header>{st && <>
        <Button id="seeChat" variant="link" className="px-2" onClick={() => setChatAt('')}><MessageSquareText aria-hidden="true" />Your chat</Button>
        <Button id="undo" variant="link" className="px-2 disabled:opacity-40" disabled={!past.length} onClick={undo}><Undo2 aria-hidden="true" />Undo</Button>
      </>}</Header></div>
      {st && <Chat text={log.current.text} at={chatAt} setAt={setChatAt} />}
      {busy === 'read' ? <Reading headingRef={heading} /> : !st ? <Start {...{ chat, setChat, me, setMe, error }} onRead={read} busy={busy === 'read'} /> : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-5 pb-24 lg:pb-8">
          <div className="grid items-start gap-4 lg:gap-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
            <div className="space-y-4 lg:col-start-1 lg:row-start-1">
              <Answer st={st} result={result} headingRef={heading} live={past.length > 0} setYou={(you) => setSt({ ...st, you })} />
              <Questions questions={st.questions} nameOf={(q) => st.expenses.find((e) => e.id === q.expense_id)?.what}
                onAnswer={(id, o) => { log.current.asked++; change((s) => { const q = s.questions.find((x) => x.id === id); q.before = structuredClone(s.expenses.find((x) => x.id === q.expense_id) || null); answer(s, id, o); }); }}
                onAskGroup={(id) => change((s) => { const q = s.questions.find((x) => x.id === id), e = s.expenses.find((x) => x.id === q.expense_id); q.before = structuredClone(e || null); q.answer = 'Left for the group to decide'; if (e) e.hold = true; })}
                onReopen={(id) => change((s) => { const q = s.questions.find((x) => x.id === id), i = s.expenses.findIndex((x) => x.id === q.expense_id); if (q.before && i >= 0) s.expenses[i] = q.before; q.answer = null; q.before = null; })} />
              <Day by={terms.by} setBy={(by) => setTerms({ ...terms, by })} hint={hintFor(st.timing, terms.by)} today={today()} fromChat={st.timing.kind === 'clear_date' && terms.by === st.timing.date} />
            </div>
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <Expenses st={st} show={show} setShow={look} total={result.total} open={open} setOpen={setOpen} onAdd={add} onEdit={edit} onShowChat={setChatAt}
                onConfirm={(ids) => { setOpen(open.filter((x) => !ids.includes(x))); change((s) => s.expenses.filter((e) => ids.includes(e.id)).forEach((e) => Object.assign(e, { basis: 'confirmed', assumption: '', warnings: [], hold: false }))); }}
                onToggleOff={(id) => { log.current.edits++; change((s) => { const e = s.expenses.find((x) => x.id === id); e.off = !e.off; }); }}
                onTogglePayment={(i) => { log.current.edits++; change((s) => { s.payments[i].off = !s.payments[i].off; }); }} />
            </div>
            <div className="lg:col-start-1 lg:row-start-2">
              <Close terms={terms} setTerms={setTerms} onWrite={write} busy={busy === 'write'} error={error} note={note} setNote={setNote} noteWhy={noteWhy} testSummary={testSummary} isNext={!noteWhy && !waiting && !!terms.by} />
            </div>
          </div>
          <Button id="again" variant="link" className="mt-6 px-0" onClick={() => { setSt(null); setPast([]); setTermsRaw(NO_TERMS); setNoteWhy(''); setError(''); }}>Start over with another chat</Button>
          {!noteWhy && <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-white p-3 lg:hidden"><Button id="next" className="h-12 w-full text-lg" onClick={() => { if (nextText.startsWith('Write')) return write(); if (nextTo === 'expenses') look(); requestAnimationFrame(() => document.getElementById(nextTo)?.scrollIntoView({ block: 'start' })); }} disabled={!!busy}>{busy ? 'Writing the message…' : nextText}</Button></div>}
        </main>
      )}
      <Footer>A student product concept. Not made by, or affiliated with, Splitwise. It never moves money or contacts anyone. Test summary holds counts only, no names or messages. <a className="underline underline-offset-4" href="/engine/">About the research</a></Footer>
    </div>
  );
}
