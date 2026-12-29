import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, check, faults, mask, fillNote, noteIsSafe, numbersIn, plainNote, settle, spentLines } from '../lib/ledger.js';

const exp = (o) => ({ id: 'e1', what: 'stay', amount: 100, paid_by: 'A', shared_by: ['A', 'B', 'C'], split: 'equal', custom_shares: [], basis: 'stated', assumption: '', quote: '', ...o });
const raw = (o) => ({ people: ['A', 'B', 'C'], expenses: [exp()], payments: [], questions: [], ...o });

test('shares always add up and transfers clear every balance (500 random groups)', () => {
  let s = 7; const r = (n) => ((s = (s * 1103515245 + 12345) % 2147483648) % n);
  for (let k = 0; k < 500; k++) {
    const ppl = [...'ABCDEFG'].slice(0, 2 + r(6));
    const st = check(raw({ people: ppl, expenses: Array.from({ length: 1 + r(6) }, (_, i) => exp({ id: 'e' + i, amount: (1 + r(900000)) / 100, paid_by: ppl[r(ppl.length)], shared_by: ppl.filter(() => r(2)).concat(ppl[0]) })),
      payments: r(2) ? [{ from: ppl[0], to: ppl[1], amount: 1 + r(500), quote: '' }] : [] }), '');
    const o = settle(st, 0, false), left = Object.fromEntries(Object.entries(o.net).map(([p, v]) => [p, Math.round(v * 100)]));
    assert.equal(Object.values(left).reduce((a, b) => a + b, 0), 0);
    for (const t of o.transfers) { left[t.from] += Math.round(t.amount * 100); left[t.to] -= Math.round(t.amount * 100); }
    assert.ok(Object.values(left).every((v) => v === 0)); assert.ok(o.transfers.length < ppl.length);
  }
});
test('reads Indian number styles', () => assert.deepEqual([...numbersIn('cab 1.2k, stay 12,000, 2L')].sort((a, b) => a - b), [1.2, 2, 1200, 12000, 200000]));
test('flags an amount and a quote that are not in the text', () => {
  const e = check(raw({ expenses: [exp({ amount: 999, quote: 'never said' })] }), 'stay was 100').expenses[0];
  assert.equal(e.amount, null); assert.equal(e.guess, 999); assert.equal(e.warnings.length, 1); assert.equal(e.quote, '');
});
test('custom shares that do not add up fall back to an equal split with a warning', () => {
  const e = check(raw({ expenses: [exp({ split: 'custom', custom_shares: [{ name: 'A', amount: 10 }] })] }), '100').expenses[0];
  assert.equal(e.split, 'equal'); assert.match(e.warnings[0], /did not add up/);
});
test('an expense with no amount stays out of the numbers until answered', () => {
  const st = check(raw({ expenses: [exp({ amount: null })], questions: [{ expense_id: 'e1', question: '?', why: '', options: [] }] }), '');
  assert.deepEqual(settle(st).undecided, ['Stay']); assert.equal(settle(st).transfers.length, 0);
  answer(st, 'q1', { label: '300', amount: 300 }); assert.equal(settle(st).transfers.length, 2);
});
test('masks phone numbers, UPI IDs and card numbers, keeps amounts', () =>
  assert.equal(mask('pay 98765 43210 or abc@okaxis, card 4111 1111 1111 1111, total 12,500'), 'pay [hidden] or [hidden], card [hidden], total 12,500'));
test('a note with an invented number is refused, the template passes', () => {
  const f = { title: 'Goa', total: '₹3,000', payers: ['A'], transfers: [{ from: 'B', to: 'A', amount: '₹1,000' }], let_go: [], undecided: [], pay_by: 'Sunday 3 January' };
  assert.ok(noteIsSafe(plainNote(f), f)); assert.ok(!noteIsSafe('₹3,000 in all [SPENT] [TRANSFERS] plus 50 late fee', f)); assert.ok(!noteIsSafe('hello', f));
});
test('a stated share is kept and code splits the rest equally, to the paisa', () => {
  const one = (custom_shares, shared_by, o = {}) => check(raw({ people: ['A', 'B', 'C', 'J'], expenses: [exp({ amount: 1000, split: 'custom', custom_shares, shared_by, ...o })] }), 'total 1000, J only 90, or 600 and 400').expenses[0];
  const get = (e) => Object.fromEntries(e.custom_shares.map((c) => [c.name, c.amount]));
  const want = { J: 90, A: 303.34, B: 303.33, C: 303.33 }, j = { name: 'J', amount: 90 };
  assert.deepEqual(get(one([j], ['A', 'B', 'C', 'J'])), want);
  assert.deepEqual(get(one([j], ['A', 'B', 'C'])), want, 'left out of shared_by, still kept');
  assert.deepEqual(get(one([j, ...['A', 'B', 'C'].map((name) => ({ name, amount: 303.33 }))], ['A', 'B', 'C', 'J'])), want, 'the model rounded, code corrects it');
  assert.deepEqual(get(one([{ name: 'A', amount: 600 }, { name: 'B', amount: 400 }], ['A', 'B'])), { A: 600, B: 400 });
  const pct = one([{ name: 'A', amount: 700 }, { name: 'B', amount: 300 }], ['A', 'B']);
  assert.deepEqual(get(pct), { A: 700, B: 300 }); assert.match(pct.warnings[0], /worked out/);
  assert.equal(one([{ name: 'A', amount: 600 }], ['A']).split, 'equal');
});
test('a named person who shares nothing is reported', () => assert.deepEqual(check(raw({ people: ['A', 'B', 'C', 'J'] }), '').unused, ['J']));
test('an amount in the chat that the model skipped is reported, times and small counts are not', () => {
  const st = check(raw({ expenses: [exp({ amount: 1800, assumption: 'was 1,700 before' })] }), 'cab 1.8k, was 1700. thalassa 5200, shack 2,350. 3 nights, 7 of us, met at 7:30 pm');
  assert.deepEqual(st.uncounted, [5200, 2350]);
});
test('a repayment that is counted is not also listed as left out', () => {
  const st = check(raw({ payments: [{ from: 'A', to: 'B', amount: 20, quote: 'A: sent B 20 for stay' }], left_out: [{ quote: 'sent B 20', reason: '' }, { quote: 'ice cream on me', reason: '' }] }), '');
  assert.deepEqual(st.left_out.map((l) => l.quote), ['ice cream on me']);
});
test('a note where the model thinks aloud is refused, even when every number is right', () => {
  const f = { title: 'Goa', total: '₹3,000', payers: ['A'], transfers: [{ from: 'B', to: 'A', amount: '₹1,000' }], let_go: [], undecided: [], pay_by: 'Sunday 3 January' };
  assert.ok(noteIsSafe('Hey all, Goa came to ₹3,000. Thanks A!\n[SPENT]\n[TRANSFERS]\nPlease settle by Sunday 3 January.', f));
  assert.ok(!noteIsSafe("The user's request involves a settlement message based on JSON facts. Draft: ₹3,000 [SPENT] [TRANSFERS]", f));
  assert.ok(!noteIsSafe('₹3,000 [SPENT] [TRANSFERS] ' + 'and so on '.repeat(80), f));
});
test('questions about invented people are dropped, and an amount is only asked for when it is missing', () => {
  const q = (expense_id, question, options = []) => ({ expense_id, question, why: '', options });
  const st = check(raw({ expenses: [exp({ what: 'Dinner at Thalassa' }), exp({ id: 'e2', what: 'scooty', amount: null })],
    questions: [q('e1', 'Did Yash take part in the dinner at Thalassa?'), q('e1', 'Did Arnav join the dinner?'), q('e2', 'What was the exact amount for the Scooty Rental?')] }), 'dinner 100. Arnav was sick');
  assert.deepEqual(st.questions.map((x) => [x.question.slice(0, 9), x.needs_amount]), [['Did Arnav', false], ['What was ', true]]);
});
test('an amount on a line already marked as missing is not reported twice', () => {
  const st = check(raw({ expenses: [exp({ what: 'scooty', amount: null, quote: 'scooty rent maine diya' })] }), 'Arnav: scooty rent maine diya, 1600 or 1800 yaad nahi\nZoya: thalassa 5200');
  assert.deepEqual(st.uncounted, [5200]);
});
test('a reading with a shifted speaker, an invented name, a false quote or a missed amount is caught; a right one is not', () => {
  const chat = 'Kabir: stay ka 14,400 maine de diya tha\nMeher: cab 1.8k I paid\nZoya: I sent Kabir 2000';
  const read = (o = {}, p = 'Zoya') => ({ people: ['Kabir', 'Meher', 'Zoya'], questions: [], payments: [{ from: p, to: 'Kabir', amount: 2000, quote: 'I sent Kabir 2000' }],
    expenses: [exp({ amount: 14400, paid_by: 'Kabir', shared_by: ['Kabir', 'Meher', 'Zoya'], quote: 'stay ka 14,400 maine de diya tha', ...o }), exp({ id: 'e2', what: 'cab', amount: 1800, paid_by: 'Meher', shared_by: ['Kabir', 'Meher'], quote: 'cab 1.8k I paid' })] });
  assert.deepEqual(faults(read(), chat), []);
  assert.deepEqual(faults(read({ paid_by: 'Meher' }), chat), ['wrong payer: Stay']);
  assert.match(check(read({ paid_by: 'Meher' }), chat).expenses[0].warnings[0], /Kabir may be the one who paid/);
  assert.deepEqual(faults(read({ shared_by: ['Kabir', 'Meher2'] }), chat), ['invented name: Meher2']);
  assert.deepEqual(faults(read({ quote: 'Kabir covered it' }), chat), ['quote not in chat: stay']);
  assert.deepEqual(check(read({}, 'Meher'), chat).payments.map((p) => p.from), ['Zoya'], 'a wrong sender is corrected, not counted twice');
  assert.deepEqual(faults({ ...read(), expenses: read().expenses.slice(0, 1) }, chat), ['amount missed: 1800']);
  for (const line of ['30/12/26, 9:41 pm - Kabir: stay ka 14,400 maine de diya tha', '[30/12/26, 9:41:05 PM] Kabir: stay ka 14,400 maine de diya tha']) assert.ok(faults(read({ paid_by: 'Meher' }), chat.replace(/.*\n/, line + '\n')).includes('wrong payer: Stay'), line);
  assert.deepEqual(faults({ people: ['Nina'], expenses: [exp({ paid_by: 'Nina', shared_by: ['Nina', 'Me'], quote: 'rent 100 I paid' })], payments: [], questions: [] }, 'rent 100 I paid', 'Nina'), []);
  assert.deepEqual(faults({ about_shared_money: false }, 'my rent is 9000'), []);
});
test('a guessed amount never reaches the totals: it becomes a question, and answering it counts it', () => {
  const chat = 'Arnav: scooty rent maine diya, 1600 or 1800 yaad nahi', scooty = (amount) => exp({ what: 'scooty', amount, paid_by: 'Arnav', shared_by: ['Arnav', 'Meher'], quote: 'scooty rent maine diya, 1600 or 1800' });
  const opt = (label, amount) => ({ label, amount, paid_by: null, shared_by: null, drop_expense: false });
  const own = check({ people: ['Arnav', 'Meher'], expenses: [scooty(1700)], payments: [], questions: [] }, chat);
  assert.equal(settle(own).total, 0); assert.equal(own.questions.length, 1); assert.match(own.questions[0].why, /₹1,700 is only the AI's guess/); assert.equal(own.questions[0].needs_amount, true);
  assert.deepEqual(faults({ people: ['Arnav', 'Meher'], expenses: [scooty(1700)], payments: [], questions: [] }, chat).filter((f) => f.startsWith('amount guessed')), ['amount guessed: Scooty']);
  for (const filled of [1700, 1600]) {
    const st = check({ people: ['Arnav', 'Meher'], expenses: [scooty(filled)], payments: [], questions: [{ expense_id: 'e1', question: 'Was it 1600 or 1800?', why: '', options: [opt('1600', 1600), opt('1800', 1800)] }] }, chat);
    assert.equal(settle(st).total, 0); assert.equal(st.questions.length, 1); assert.equal(st.questions[0].options[0].label, '₹1,600');
    answer(st, 'q1', st.questions[0].options[1]); assert.equal(settle(st).total, 1800);
  }
});
test('an amount worked out from its own line counts, and is marked as assumed', () => {
  const one = (amount, quote, chat = quote) => check(raw({ expenses: [exp({ amount, quote })] }), chat).expenses[0];
  assert.equal(one(1000, 'A: 4 tickets at 250').amount, 1000); assert.match(one(1000, 'A: 4 tickets at 250').assumption, /worked out/);
  assert.equal(one(1240, 'A: tickets 900 and snacks 340').amount, 1240);
  assert.equal(one(3400, 'A: scooty 1600 or 1800').amount, null);
});
test('when the model offers two payers, nobody is credited until the group says', () => {
  const st = check(raw({ questions: [{ expense_id: 'e1', question: 'Who paid?', why: '', options: ['A', 'B'].map((p) => ({ label: p, amount: null, paid_by: p, shared_by: null, drop_expense: false })) }] }), 'stay 100');
  assert.equal(st.expenses[0].paid_by, null); assert.equal(settle(st).total, 0); assert.equal(st.questions[0].needs_amount, false);
});
test('the message explains every expense in code, and the model only writes around it', () => {
  const st = { people: ['A', 'B', 'C', 'J'], payments: [{ from: 'B', to: 'A', amount: 20 }, { from: 'C', to: 'A', amount: 9, off: true }], expenses: [exp({ shared_by: ['A', 'B', 'C', 'J'] }), exp({ what: 'cab', amount: 60, shared_by: ['A', 'B', 'C'], hold: true }), exp({ what: 'scooty', amount: 50, shared_by: ['B', 'C'] }),
    exp({ what: 'lunch', amount: 390, split: 'custom', shared_by: ['A', 'B', 'C', 'J'], custom_shares: [{ name: 'A', amount: 100 }, { name: 'B', amount: 100 }, { name: 'C', amount: 100 }, { name: 'J', amount: 90 }] }), exp({ what: 'gone', off: true })] };
  assert.deepEqual(spentLines(st), ['stay, ₹100: A paid, split by all 4', 'cab, ₹60: A paid, split by 3, not J (please confirm)', 'scooty, ₹50: A paid, split by B and C', 'lunch, ₹390: A paid, J ₹90, the other 3 ₹100 each', 'Already sent: B to A, ₹20']);
  const f = { title: 'Goa', total: '₹3,000', payers: ['A'], spent: ['stay, ₹3,000: A paid, split by all 3'], transfers: [{ from: 'B', to: 'A', amount: '₹1,000' }], let_go: [], undecided: [], pay_by: 'Sunday 3 January' };
  const full = fillNote(plainNote(f), f);
  assert.match(full, /What we spent\n• stay, ₹3,000: A paid, split by all 3\n\nTo settle\nB to A: ₹1,000\n\nCan we all/); assert.doesNotMatch(full, /\[|\n\n\n/);
  assert.ok(!noteIsSafe('Goa was ₹3,000. [TRANSFERS] Settle by Sunday 3 January.', f), 'a note that leaves out the reasons is refused');
});
test('a repayment said outright is counted even when the model leaves it out, and never twice', () => {
  const read = (chat, payments = []) => check({ people: ['Zoya', 'Kabir', 'Dev'], expenses: [], payments, questions: [], left_out: [{ quote: 'I sent Kabir 2000 before the trip', reason: 'not an expense' }] }, chat);
  const say = (chat, p) => read(chat, p).payments.map((x) => `${x.from}>${x.to} ${x.amount}`);
  assert.deepEqual(say('Zoya: also I sent Kabir 2000 before the trip for stay'), ['Zoya>Kabir 2000']);
  assert.equal(read('Zoya: also I sent Kabir 2000 before the trip for stay').left_out.length, 0);
  assert.deepEqual(say('30/12/26, 9:41 pm - Zoya: I already sent Kabir ₹2k'), ['Zoya>Kabir 2000']);
  assert.deepEqual(say('Zoya: Dev sent me 1,500'), ['Dev>Zoya 1500']);
  assert.deepEqual(say('Zoya: also I sent Kabir 2000', [{ from: 'Zoya', to: 'Kabir', amount: 2000, quote: '' }]), ['Zoya>Kabir 2000']);
  for (const no of ['Zoya: I will send Kabir 2000 tonight', "Zoya: I haven't sent Kabir 2000 yet", 'Zoya: I sent you 2000', 'Zoya: sent Kabir 3 photos']) assert.deepEqual(say(no), [], no);
});
test('figures written on the line are offered as answers', () => {
  const st = check({ people: ['Arnav'], expenses: [exp({ amount: null, paid_by: 'Arnav', quote: 'scooty rent maine diya' })], payments: [], questions: [{ expense_id: 'e1', question: 'How much was it?', why: '', options: [] }] }, 'Arnav: scooty rent maine diya, 1600 or 1800 yaad nahi');
  assert.deepEqual(st.questions[0].options.map((o) => o.label), ['₹1,600', '₹1,800']); assert.equal(st.questions[0].needs_amount, true);
});
test("one person's fixed share read as its own expense is caught and marked", () => {
  const chat = 'Uma: cottage was 21000, I paid. Vik and Wen give 2500 each. Uma, Xavi, Yash and Zara split the rest', all = ['Uma', 'Vik', 'Wen', 'Xavi', 'Yash', 'Zara'];
  const cottage = exp({ what: 'cottage', amount: 21000, paid_by: 'Uma', shared_by: all }), vik = exp({ id: 'e2', what: 'Vik share', amount: 2500, paid_by: 'Uma', shared_by: ['Vik'] });
  assert.deepEqual(faults({ people: all, expenses: [cottage, vik], payments: [], questions: [] }, chat), ['share read as an expense: Vik share']);
  assert.match(check({ people: all, expenses: [cottage, vik], payments: [], questions: [] }, chat).expenses[1].warnings[0], /Vik's share of Cottage/);
  assert.deepEqual(faults({ people: all, expenses: [{ ...cottage, split: 'custom', custom_shares: [{ name: 'Vik', amount: 2500 }, { name: 'Wen', amount: 2500 }] }], payments: [], questions: [] }, chat), []);
});

test('amount buttons are plain amounts, and a choice that changes nothing is not offered', () => {
  const o = (label, amount) => ({ label, amount, paid_by: null, shared_by: null, drop_expense: false });
  const st = check(raw({ expenses: [exp({ amount: null })], questions: [{ expense_id: 'e1', question: 'How much?', why: '', options: [o('Use 1600 as the amount', 1600), o('Use 1800 as the amount', 1800), o('Type the exact amount', null)] }] }), '');
  assert.deepEqual(st.questions[0].options.map((x) => x.label), ['₹1,600', '₹1,800']); assert.equal(st.questions[0].needs_amount, true);
});

test('a made-up amount in a question is a fault, and a choice about people keeps its words', () => {
  const chat = 'Lunch 2,870 total, Priya paid\nJoel should pay just 90', o = (label, amount, shared_by = null) => ({ label, amount, paid_by: null, shared_by, drop_expense: false });
  const r = raw({ people: ['Priya', 'Joel', 'Sam'], expenses: [exp({ amount: 2870, paid_by: 'Priya', shared_by: ['Priya', 'Joel', 'Sam'], quote: 'Lunch 2,870 total, Priya paid' })], questions: [{ expense_id: 'e1', question: 'How does the 90 count?', why: '', options: [o('Take 90 off first', 2780), o('Joel shares all of it', 2870), o('Joel does not share it', null, ['Priya', 'Sam'])] }] });
  assert.ok(faults(r, chat).includes('made-up amount offered: 2780'));
  assert.equal(check(r, chat).questions[0].options[1].label, 'Joel shares all of it');
});

test('"Me" becomes the name the person gave', () => {
  const st = check(raw({ people: ['Priya', 'Me'], expenses: [exp({ amount: 200, paid_by: 'Priya', shared_by: ['Priya', 'Me'], quote: 'lunch 200 for Priya and me' })] }), 'lunch 200 for Priya and me', 'Nina');
  assert.deepEqual(st.people, ['Priya', 'Nina']); assert.equal(settle(st).transfers[0].from, 'Nina');
});
