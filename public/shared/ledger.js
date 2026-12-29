// All arithmetic and all checks on the model's output. No model involved. Money is held in paise.
const P = (r) => Math.round(r * 100);
const flat = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
export const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });

/** Hide phone numbers, UPI IDs, emails and long digit strings before anything leaves the browser. */
export const mask = (t) => t
  .replace(/[\w.+-]+@[\w.-]+/g, '[hidden]')
  .replace(/(?<![\d,.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, '[hidden]')
  .replace(/(?<!\d)(?:\d[ -]?){11,19}(?!\d)/g, '[hidden]');

/** Every number written in the text, with 1.2k, 2L and 12,000 read as rupees. */
export function numbersIn(text) {
  const out = new Set();
  for (const m of text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|l|lakh|lac|hazaar|hazar)?(?![a-z])/gi)) {
    const n = parseFloat(m[1].replace(/,/g, '')), u = (m[2] || '').toLowerCase();
    out.add(n); if (u) out.add(Math.round(n * (u === 'k' || u.startsWith('ha') ? 1e3 : 1e5)));
  }
  return out;
}

/** Turn raw model output into something safe to show: warnings stay attached to the expense they concern. */
export function check(raw, chat) {
  const nums = numbersIn(chat), text = flat(chat);
  const people = [...new Set((raw.people || []).map((s) => s.trim()).filter(Boolean))];
  const know = (n) => { if (n && !people.includes(n)) people.push(n); };
  const expenses = (raw.expenses || []).map((e, i) => {
    const x = { ...e, id: e.id || `e${i + 1}`, shared_by: [...new Set(e.shared_by || [])], warnings: [], off: false };
    know(x.paid_by); x.shared_by.forEach(know);
    if (x.amount != null && !(x.amount > 0)) x.amount = null;
    if (x.amount != null && !nums.has(x.amount)) x.warnings.push('This amount is not written in your text as one number. Check it.');
    if (x.quote && !text.includes(flat(x.quote))) { x.quote = ''; x.warnings.push('We could not find the line this came from. Check it.'); }
    if (x.split === 'custom') {
      const sum = (x.custom_shares || []).reduce((s, c) => s + P(c.amount), 0);
      if (x.amount == null || sum !== P(x.amount)) { x.split = 'equal'; x.warnings.push('The separate shares did not add up to the total, so this is split equally for now.'); }
      else { x.shared_by = x.custom_shares.map((c) => c.name); x.shared_by.forEach(know); }
    }
    return x;
  });
  const payments = (raw.payments || []).filter((p) => p.amount > 0 && p.from !== p.to).map((p) => { know(p.from); know(p.to); return { ...p, off: false }; });
  const ids = new Set(expenses.map((e) => e.id));
  const questions = (raw.questions || []).filter((q) => q.expense_id == null || ids.has(q.expense_id)).map((q, i) => ({ ...q, id: `q${i + 1}`, answer: null }));
  return { people, expenses, payments, questions, timing: raw.timing || { kind: 'none', date: null, quote: '' }, left_out: raw.left_out || [] };
}

export const ready = (e) => !e.off && e.amount != null && !!e.paid_by && e.shared_by.length > 0;

/** Exact shares in paise. Leftover paise go to the first people in the list, so shares always add up. */
export function shares(e) {
  if (e.split === 'custom') return Object.fromEntries(e.custom_shares.map((c) => [c.name, P(c.amount)]));
  const t = P(e.amount), n = e.shared_by.length, base = Math.floor(t / n);
  return Object.fromEntries(e.shared_by.map((p, i) => [p, base + (i < t - base * n ? 1 : 0)]));
}

/** Transfers are rounded to whole rupees for people to pay; pass round = false for exact paise. */
export function settle(state, letGoUnder = 0, round = true) {
  const net = {}, add = (p, v) => (net[p] = (net[p] || 0) + v), rows = {};
  state.people.forEach((p) => { net[p] = 0; rows[p] = []; });
  const row = (p, what, v) => (rows[p] ||= []).push({ what, amount: v / 100 });
  let total = 0;
  for (const e of state.expenses.filter(ready)) {
    total += P(e.amount); add(e.paid_by, P(e.amount)); row(e.paid_by, `Paid for ${e.what}`, P(e.amount));
    for (const [p, v] of Object.entries(shares(e))) { add(p, -v); row(p, `Share of ${e.what}`, -v); }
  }
  for (const p of state.payments.filter((x) => !x.off)) {
    add(p.from, P(p.amount)); add(p.to, -P(p.amount)); row(p.from, `Already sent to ${p.to}`, P(p.amount)); row(p.to, `Already got from ${p.from}`, -P(p.amount));
  }
  const owe = Object.entries(net).filter(([, v]) => v < 0).map(([p, v]) => [p, -v]).sort((a, b) => b[1] - a[1]);
  const due = Object.entries(net).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const all = [];
  for (let i = 0, j = 0; i < owe.length && j < due.length;) {
    const v = Math.min(owe[i][1], due[j][1]); all.push({ from: owe[i][0], to: due[j][0], amount: v / 100 });
    if (!(owe[i][1] -= v)) i++; if (!(due[j][1] -= v)) j++;
  }
  const pay = round ? all.map((t) => ({ ...t, amount: Math.round(t.amount) })).filter((t) => t.amount > 0) : all;
  return { total: total / 100, net: Object.fromEntries(Object.entries(net).map(([p, v]) => [p, v / 100])), rows,
    transfers: pay.filter((t) => t.amount >= letGoUnder), letGo: pay.filter((t) => t.amount < letGoUnder),
    undecided: state.expenses.filter((e) => !e.off && !ready(e)).map((e) => e.what) };
}

export function answer(state, qid, opt) {
  const q = state.questions.find((x) => x.id === qid), e = state.expenses.find((x) => x.id === q.expense_id);
  q.answer = opt.label;
  if (!e) return;
  if (opt.drop_expense) e.off = true;
  if (opt.amount != null) { e.amount = opt.amount; e.split = 'equal'; }
  if (opt.paid_by) { e.paid_by = opt.paid_by; if (!state.people.includes(opt.paid_by)) state.people.push(opt.paid_by); }
  if (opt.shared_by?.length) { e.shared_by = [...new Set(opt.shared_by)]; e.split = 'equal'; e.shared_by.forEach((p) => state.people.includes(p) || state.people.push(p)); }
  e.basis = 'confirmed'; e.assumption = ''; e.warnings = [];
}

/** A note may only contain numbers that came from the facts. Anything else means we use the plain template. */
export function noteIsSafe(note, facts) {
  const allowed = numbersIn(JSON.stringify(facts));
  for (const n of numbersIn(note)) if (!allowed.has(n)) return false;
  return facts.transfers.every((t) => note.includes(t.amount)) && !/@|https?:|upi id/i.test(note);
}

export function plainNote(f) {
  return [`Here are our accounts for ${f.title}: ${f.total} in all. Thanks to ${f.payers.join(', ')} for paying upfront.`, '',
    ...f.transfers.map((t) => `${t.from} to ${t.to}: ${t.amount}`),
    ...(f.let_go.length ? ['', `We are letting these small amounts go: ${f.let_go.map((t) => `${t.from} to ${t.to} ${t.amount}`).join(', ')}.`] : []),
    ...(f.undecided.length ? ['', `Not in these numbers yet: ${f.undecided.join(', ')}.`] : []),
    '', `Can we all settle by ${f.pay_by}? If that date does not suit you, or a number looks off, please say so here now.`].join('\n');
}
