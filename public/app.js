import { answer, check, mask, noteIsSafe, plainNote, ready, rupees, settle } from '/shared/ledger.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.flat().filter((k) => k != null && k !== false)); return n; };
const SAMPLES = {
  'Goa trip, group chat': `Kabir: stay ka 14,400 maine de diya tha, 3 nights
Meher: cab airport wali 1.8k I paid
Zoya: dinners - thalassa 5200 and beach shack 2350, both mine
Kabir: thalassa me Arnav nahi tha na, he was sick
Arnav: haan I skipped that one. scooty rent maine diya, 1600 or 1800 yaad nahi
Meher: scooty was only me and Arnav btw
Zoya: also I sent Kabir 2000 before the trip for stay
Kabir: haan mil gaya
Arnav: chalo baad me dekhte hain hisaab
Meher: ice cream was on me guys, forget that`,
  'Flat bills': `Notes for December
Rent 36000 - I paid the owner on the 2nd. 3 of us, but Dev has the big room so he pays 14000, me and Irfan 11000 each
Wifi 1180 paid by Irfan
Groceries: Dev bought for 2460, Irfan for 1315
Cook - 4500, need to check who paid this month
Dev already sent me 10000`,
  'Friday team lunch': `Lunch at the thali place, 2,870 total, Priya put it on her card
7 of us: Priya, Sam, Ravi, Anu, Joel, Tara and me
Joel only had a lassi so he should pay just 90
Let's all pay Priya by Monday`,
};
const S = { st: null, chat: '', edits: 0, asked: 0, t0: 0, ms: 0 };

for (const [k, v] of Object.entries(SAMPLES)) $('samples').append(h('button', { textContent: k, onclick: () => { $('chat').value = v; $('me').value = k === 'Goa trip, group chat' ? '' : 'Nina'; } }));

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error || 'Something went wrong. Try again.'); return o;
}
const problem = (id, m) => { $(id).textContent = m || ''; $(id).hidden = !m; };

$('read').onclick = async () => {
  problem('err1'); S.chat = mask($('chat').value.trim());
  if (S.chat.length < 15) return problem('err1', 'Paste a few lines about what was spent.');
  $('read').disabled = true; $('busy').textContent = 'Reading your messages. This can take up to half a minute.'; S.t0 = Date.now();
  try {
    const raw = await post('/api/read', { chat: S.chat, me: $('me').value.trim(), today: today() });
    if (!raw.about_shared_money || !raw.expenses?.length) throw new Error('We could not find any shared spending in that text. Add who paid, how much, and who was there.');
    Object.assign(S, { st: check(raw, S.chat), ms: Date.now() - S.t0, edits: 0, asked: 0 });
    $('by').value = /^\d{4}-\d\d-\d\d$/.test(S.st.timing.date || '') ? S.st.timing.date : ''; $('by').min = today();
    $('byhint').textContent = { clear_date: 'This date came from your messages.', vague: `Your group said “${S.st.timing.quote}”. That's hard to act on, so pick a day.`, none: 'Nobody has named a day yet. Pick one the group can live with.' }[S.st.timing.kind];
    $('noteBox').hidden = $('hero').hidden = $('s1').hidden = true; $('s2').hidden = false; draw(); scrollTo(0, 0);
  } catch (e) { problem('err1', e.message); }
  $('read').disabled = false; $('busy').textContent = '';
};

const edited = (e) => { S.edits++; if (e) { e.basis = 'confirmed'; e.assumption = ''; e.warnings = []; } $('noteBox').hidden = true; draw(); };

function drawQuestions() {
  const { questions } = S.st, open = questions.filter((q) => !q.answer);
  $('ask').replaceChildren(...(questions.length ? [h('h2', { textContent: open.length ? `${open.length} ${open.length === 1 ? 'thing' : 'things'} only your group can decide` : 'Everything is decided' })] : []),
    ...questions.map((q) => {
      const go = (o) => { S.asked++; answer(S.st, q.id, o); $('noteBox').hidden = true; draw(); };
      if (q.answer) return h('div', { className: 'q done' }, h('b', { textContent: q.question }), h('p', { textContent: `Your answer: ${q.answer}` }));
      const box = h('div', { className: 'q' }, h('b', { textContent: q.question }), h('p', { textContent: q.why }));
      const row = h('div', { className: 'row' }, (q.options || []).map((o) => h('button', { textContent: o.label, onclick: () => go(o) })));
      if (!q.options?.length) {
        const i = h('input', { type: 'number', min: 1, placeholder: 'Amount in ₹', style: 'width:160px' }); i.setAttribute('aria-label', 'Amount in rupees');
        row.append(i, h('button', { textContent: 'Use this', onclick: () => +i.value > 0 && go({ label: rupees(+i.value), amount: +i.value }) }));
      }
      row.append(h('button', { className: 'link', textContent: 'Ask the group first', onclick: () => { q.answer = 'Left for the group to decide'; const e = S.st.expenses.find((x) => x.id === q.expense_id); if (e) e.hold = true; draw(); } }));
      box.append(row); return box;
    }));
}

function drawExpense(e) {
  const { people } = S.st, f = (l, n) => h('label', {}, l, n);
  const sel = h('select', { onchange: () => { e.paid_by = sel.value || null; edited(e); } }, h('option', { value: '', textContent: 'Not sure' }), people.map((p) => h('option', { value: p, textContent: p, selected: p === e.paid_by })));
  return h('div', { className: 'e' + (e.off ? ' off' : '') },
    h('div', { className: 'g' }, f('For', h('input', { value: e.what, onchange: (v) => { e.what = v.target.value; edited(); } })),
      f('Amount (₹)', h('input', { type: 'number', min: 0, step: 'any', value: e.amount ?? '', placeholder: 'Missing', onchange: (v) => { e.amount = +v.target.value > 0 ? +v.target.value : null; e.split = 'equal'; edited(e); } })), f('Paid by', sel)),
    h('div', { className: 'who' }, people.map((p) => h('label', {}, h('input', { type: 'checkbox', checked: e.shared_by.includes(p), onchange: (v) => {
      e.shared_by = v.target.checked ? [...e.shared_by, p] : e.shared_by.filter((x) => x !== p); e.split = 'equal'; edited(e); } }), p + (e.split === 'custom' && e.shared_by.includes(p) ? ` ${rupees(e.custom_shares.find((c) => c.name === p).amount)}` : '')))),
    e.quote && h('blockquote', { textContent: `“${e.quote}”` }),
    e.assumption && h('p', { className: 'warn', textContent: `Assumed: ${e.assumption}` }), e.warnings.map((w) => h('p', { className: 'warn', textContent: w })),
    e.hold && ready(e) && h('p', { className: 'warn', textContent: 'Counted with these figures for now. The group message asks everyone to confirm.' }),
    h('button', { className: 'link', textContent: e.off ? 'Count this again' : "Don't count this", onclick: () => { e.off = !e.off; edited(); } }));
}

function draw() {
  const { st } = S, r = settle(st, +$('small').value);
  drawQuestions(); $('led').replaceChildren(...st.expenses.map(drawExpense));
  $('pays').replaceChildren(...(st.payments.length ? [h('h3', { textContent: 'Already paid back' }), ...st.payments.map((p) => h('p', { style: p.off ? 'opacity:.55' : '' }, `${p.from} sent ${p.to} ${rupees(p.amount)}. `, h('button', { className: 'link', textContent: p.off ? 'Count this again' : "Don't count this", onclick: () => { p.off = !p.off; edited(); } })))] : []));
  $('left').replaceChildren(...(st.left_out.length ? [h('h3', { textContent: 'Left out on purpose' }), ...st.left_out.map((l) => h('p', { className: 'soft', textContent: `“${l.quote}” ${l.reason}` }))] : []));
  const T = (t) => h('div', { className: 't' }, h('span', { textContent: `${t.from} to ${t.to}` }), h('b', { textContent: rupees(t.amount) }));
  $('sum').replaceChildren(h('h2', { textContent: r.transfers.length ? `${r.transfers.length} ${r.transfers.length === 1 ? 'transfer closes' : 'transfers close'} it` : 'Nothing to settle yet' }), h('p', { className: 'soft', textContent: `${rupees(r.total)} counted across ${st.expenses.filter(ready).length} expenses. Transfers are rounded to the nearest rupee.` }),
    ...r.transfers.map(T), ...(r.letGo.length ? [h('p', { className: 'soft', textContent: `Letting go: ${r.letGo.map((t) => `${t.from} to ${t.to} ${rupees(t.amount)}`).join(', ')}` })] : []),
    ...(r.undecided.length ? [h('p', { className: 'warn', textContent: `Not counted yet: ${r.undecided.join(', ')}` })] : []),
    h('h3', { textContent: 'How each number was reached', style: 'margin-top:18px' }),
    ...Object.entries(r.rows).filter(([, x]) => x.length).map(([p, x]) => h('details', {}, h('summary', { textContent: `${p}: ${r.net[p] === 0 ? 'all square' : r.net[p] > 0 ? 'gets ' + rupees(r.net[p]) : 'pays ' + rupees(-r.net[p])}` }),
      h('ul', {}, x.map((y) => h('li', {}, h('span', { textContent: y.what }), h('span', { textContent: (y.amount < 0 ? '−' : '+') + rupees(Math.abs(y.amount)) })))))));
}

$('small').onchange = () => { $('noteBox').hidden = true; draw(); };
$('add').onclick = () => { S.st.expenses.push({ id: 'm' + Date.now(), what: 'New expense', amount: null, paid_by: null, shared_by: [...S.st.people], split: 'equal', custom_shares: [], basis: 'confirmed', assumption: '', quote: '', warnings: [], off: false }); edited(); };

$('write').onclick = async () => {
  problem('err2'); const r = settle(S.st, +$('small').value);
  if (!$('by').value) return problem('err2', 'Pick a day to settle by first. A group that has not named a day tends to wait.');
  if (!r.transfers.length) return problem('err2', 'There is nothing to settle yet. Check the amounts and who paid.');
  const money = (l) => l.map((t) => ({ ...t, amount: rupees(t.amount) }));
  const facts = { title: $('title').value.trim() || 'our shared expenses', total: rupees(r.total), payers: [...new Set(S.st.expenses.filter(ready).map((e) => e.paid_by))], transfers: money(r.transfers), let_go: money(r.letGo),
    undecided: [...r.undecided, ...S.st.expenses.filter((e) => e.hold && ready(e)).map((e) => `${e.what} (please confirm)`)],
    pay_by: new Date($('by').value + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) };
  $('write').disabled = true; $('busy2').textContent = 'Writing it in your group’s style.';
  let note = plainNote(facts), why = 'We could not confirm every number in the AI version, so this is our plain one. It uses the ledger above.';
  try { const o = await post('/api/note', { facts, sample: S.chat }); if (noteIsSafe(o.note, facts)) { note = o.note; why = 'Every number here was checked against the ledger above.'; } } catch (e) { why = `${e.message} This is our plain version. The numbers are the same.`; }
  $('note').value = note; $('noteWhy').textContent = why; $('noteBox').hidden = false; $('write').disabled = false; $('busy2').textContent = ''; $('noteBox').scrollIntoView({ block: 'start' });
};
const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); $('copied').textContent = m; } catch { $('copied').textContent = 'Select the text and copy it.'; } };
$('copy').onclick = () => copy($('note').value, 'Copied. Paste it in your group when you are ready.');
$('copyLog').onclick = () => copy([`people: ${S.st.people.length}`, `expenses read: ${S.st.expenses.filter((e) => !e.id.startsWith('m')).length}`, `expenses added by hand: ${S.st.expenses.filter((e) => e.id.startsWith('m')).length}`, `questions raised: ${S.st.questions.length}`, `questions answered: ${S.asked}`, `corrections made: ${S.edits}`, `timing in chat: ${S.st.timing.kind}`, `seconds to read: ${Math.round(S.ms / 1000)}`, `minutes to message: ${((Date.now() - S.t0) / 6e4).toFixed(1)}`].join('\n'), 'Copied. It has counts only.');
$('again').onclick = () => { $('s2').hidden = true; $('hero').hidden = $('s1').hidden = false; scrollTo(0, 0); };
