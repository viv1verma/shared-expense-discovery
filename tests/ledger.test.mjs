import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, check, mask, noteIsSafe, numbersIn, plainNote, settle } from '../public/shared/ledger.js';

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
  assert.equal(e.warnings.length, 2); assert.equal(e.quote, '');
});
test('custom shares that do not add up fall back to an equal split with a warning', () => {
  const e = check(raw({ expenses: [exp({ split: 'custom', custom_shares: [{ name: 'A', amount: 10 }] })] }), '100').expenses[0];
  assert.equal(e.split, 'equal'); assert.match(e.warnings[0], /did not add up/);
});
test('an expense with no amount stays out of the numbers until answered', () => {
  const st = check(raw({ expenses: [exp({ amount: null })], questions: [{ expense_id: 'e1', question: '?', why: '', options: [] }] }), '');
  assert.deepEqual(settle(st).undecided, ['stay']); assert.equal(settle(st).transfers.length, 0);
  answer(st, 'q1', { label: '300', amount: 300 }); assert.equal(settle(st).transfers.length, 2);
});
test('masks phone numbers, UPI IDs and card numbers, keeps amounts', () =>
  assert.equal(mask('pay 98765 43210 or abc@okaxis, card 4111 1111 1111 1111, total 12,500'), 'pay [hidden] or [hidden], card [hidden], total 12,500'));
test('a note with an invented number is refused, the template passes', () => {
  const f = { title: 'Goa', total: '₹3,000', payers: ['A'], transfers: [{ from: 'B', to: 'A', amount: '₹1,000' }], let_go: [], undecided: [], pay_by: 'Sunday 3 January' };
  assert.ok(noteIsSafe(plainNote(f), f)); assert.ok(!noteIsSafe('B to A: ₹1,000 plus 50 late fee', f)); assert.ok(!noteIsSafe('hello', f));
});
