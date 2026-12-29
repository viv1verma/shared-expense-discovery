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

/** Amounts written in the chat that the model neither counted nor mentioned. Catches a silently dropped expense. */
export function uncounted(chat, st) {
  const used = numbersIn(JSON.stringify([st.expenses.map((e) => [e.amount, e.assumption, e.custom_shares]), st.payments.map((p) => p.amount), st.questions, st.left_out]));
  // A line already flagged as "amount missing" does not need a second warning.
  const pending = st.expenses.filter((e) => e.amount == null && e.quote).map((e) => flat(e.quote));
  for (const line of chat.split('\n')) if (pending.some((q) => flat(line).includes(q) || q.includes(flat(line)) && flat(line))) numbersIn(line).forEach((n) => used.add(n));
  const out = new Set();
  for (const m of chat.replace(/\d{1,2}[:.]\d{2}\s*(?:am|pm)|\d{1,2}:\d{2}|\b\d{4}-\d\d-\d\d\b/gi, ' ').matchAll(/\d[\d,]*(?:\.\d+)?\s*(?:k|l|lakh|lac|hazaar|hazar)?(?![a-z\d])/gi)) {
    const n = Math.max(...numbersIn(m[0])); if (n >= 50 && !used.has(n)) out.add(n);
  }
  return [...out];
}

/** An amount the text supports: written as it is, or a plain sum or product of numbers on its own line ("4 tickets at 250"). */
function supported(e, chat, nums) {
  if (nums.has(e.amount)) return 'written';
  const q = flat(e.quote || ''), n = q ? [...numbersIn(chat.split('\n').filter((l) => flat(l).includes(q)).join('\n'))] : [];
  const near = (v) => Math.abs(v - e.amount) < 0.01;
  return n.some((a, i) => n.some((b, j) => i < j && near(a * b))) || (/\+|&|\band\b|\baur\b/i.test(e.quote) && n.length > 1 && near(n.reduce((a, b) => a + b, 0))) ? 'worked out' : null;
}
const SENDER = /^\s*(?:\[[^\]]*\]\s*|\d{1,2}\/\d{1,2}\/\d{2,4},?\s[^-]*-\s*)?([^:]{1,30}):\s*/;
/** Repayments said outright ("Zoya: I sent Kabir 2000"), read by code so a model cannot quietly drop one. */
function sentLines(chat, people) {
  const is = (n) => people.find((p) => flat(p) === flat(n || ''));
  return chat.split('\n').flatMap((line) => {
    const who = is(line.match(SENDER)?.[1]), said = line.replace(SENDER, '');
    const m = said.match(/(?:^|[\s,.])(\p{L}+)\s+(?:(?:have|had|has|already|also)\s+)*(?:sent|transferred|paid back|returned)\s+(?:to\s+)?(\p{L}+)\s+(?:₹|rs\.?\s*|inr\s*)?(\d[\d,.]*\s*(?:k|l)?)(?![a-z\d])/iu);
    if (!m || /\b(not|never|didn'?t|haven'?t|if|should)\b/i.test(said.slice(0, m.index + m[0].length))) return [];
    const from = /^i$/i.test(m[1]) ? who : is(m[1]), to = /^me$/i.test(m[2]) ? who : is(m[2]), amount = Math.max(...numbersIn(m[3]));
    return from && to && from !== to && amount > 0 ? [{ from, to, amount, quote: said.trim(), off: false }] : [];
  });
}
/** Who wrote the line a quote came from. Knows plain "Kabir: ..." and both WhatsApp export styles. */
function writer(quote, chat, people) {
  const q = flat(quote || ''); if (!q) return null;
  const from = new Set(chat.split('\n').filter((l) => flat(l).includes(q)).map((l) => flat(l.match(SENDER)?.[1] || '')));
  return from.size === 1 ? people.find((p) => flat(p) === [...from][0]) || null : null;
}
const PAID = /\bi (?:have |had |already )?(?:paid|bought|covered|booked|gave)\b|\b(?:maine|mine|main ne|paid by me)\b/i, SENT = /\bi (?:have |had |already |also )?(?:sent|paid|gave|transferred)\b/i;
/** "I paid" on Kabir's line means Kabir paid. Returns Kabir when the model named someone else. */
const misread = (said, quote, person, chat, people) => { const w = person && said.test(quote || '') ? writer(quote, chat, people) : null; return w && flat(w) !== flat(person) ? w : null; };

/** Mistakes code can prove without knowing the right answer. Used to ask another model for a second reading. */
export function faults(raw, chat, me = '') {
  if (raw.about_shared_money === false) return [];
  const text = flat(chat), words = new Set(`${text} ${flat(me)} me`.split(' ')), st = check(raw, chat, me);
  return [
    ...st.people.filter((p) => !flat(p).split(' ').every((w) => words.has(w))).map((p) => `invented name: ${p}`),
    ...st.expenses.filter((e) => misread(PAID, e.quote, e.paid_by, chat, st.people)).map((e) => `wrong payer: ${e.what}`),
    ...st.payments.filter((p) => misread(SENT, p.quote, p.from, chat, st.people)).map((p) => `wrong sender: ${p.amount}`),
    ...(raw.expenses || []).filter((e) => e.quote && !text.includes(flat(e.quote))).map((e) => `quote not in chat: ${e.what}`),
    ...st.expenses.filter((e) => e.guess && !st.questions.some((q) => q.expense_id === e.id && !q.added)).map((e) => `amount guessed: ${e.what}`),
    ...st.expenses.filter((e) => e.maybe_share).map((e) => `share read as an expense: ${e.what}`),
    ...(raw.questions || []).flatMap((q) => (q.options || []).filter((o) => o.amount > 0 && !numbersIn(chat).has(o.amount)).map((o) => `made-up amount offered: ${o.amount}`)),
    ...st.uncounted.map((n) => `amount missed: ${n}`),
  ];
}

/** Turn raw model output into something safe to show: warnings stay attached to the expense they concern. */
export function check(raw, chat, me = '') {
  // The person gave their name, so "Me" would mean nothing to the rest of the group.
  if (me.trim()) raw = JSON.parse(JSON.stringify(raw), (_, v) => (typeof v === 'string' && /^me$/i.test(v.trim()) ? me.trim() : v));
  const nums = numbersIn(chat), text = flat(chat);
  const people = [...new Set((raw.people || []).map((s) => s.trim()).filter(Boolean))];
  const know = (n) => { if (n && !people.includes(n)) people.push(n); };
  const expenses = (raw.expenses || []).map((e, i) => {
    const x = { ...e, id: e.id || `e${i + 1}`, shared_by: [...new Set(e.shared_by || [])], warnings: [], off: false };
    x.what = (x.what || 'Expense').trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    x.assumption = (x.assumption || '').replace(/^assum(?:ed|ing|ption)\s*(?:that\b|:)?\s*(\p{L})/iu, (_, c) => c.toUpperCase());
    if (/^(none|n\/a|no assumptions?)\b.{0,12}$/i.test(x.assumption || '')) x.assumption = '';
    know(x.paid_by); x.shared_by.forEach(know);
    if (x.amount != null && !(x.amount > 0)) x.amount = null;
    const basis = x.amount != null && supported(x, chat, nums);
    if (basis === 'worked out') x.assumption ||= 'The total was worked out from the numbers on this line.';
    // A guess never enters the totals: it is taken out here and put to the group as a question.
    if (x.amount != null && !basis) { x.guess = x.amount; x.amount = null; }
    if (x.quote && !text.includes(flat(x.quote))) { x.quote = ''; x.warnings.push('We could not find the line this came from. Check it.'); }
    if (x.split === 'custom') fixShares(x, nums);
    const wrote = misread(PAID, x.quote, x.paid_by, chat, people); if (wrote) x.warnings.push(`${wrote} wrote this line, so ${wrote} may be the one who paid. Check it.`);
    x.shared_by.forEach(know);
    return x;
  });
  const payments = (raw.payments || []).filter((p) => p.amount > 0 && p.from !== p.to).map((p) => { know(p.from); know(p.to); return { ...p, off: false }; });
  // "Vik gives 2500" inside a bigger cost is Vik's share of it. Counted as its own expense, it would inflate the total.
  for (const e of expenses) {
    const big = e.shared_by.length === 1 && e.shared_by[0] !== e.paid_by && e.amount && expenses.find((x) => x !== e && x.paid_by === e.paid_by && x.amount > e.amount && x.shared_by.length > 1);
    if (big) { e.maybe_share = true; e.warnings.push(`This may be ${e.shared_by[0]}'s share of ${big.what}, not a separate cost. If so, don't count it.`); }
  }
  // Code's own reading wins: it corrects a repayment with the wrong names and adds one that was left out.
  for (const p of sentLines(chat, people)) {
    const same = payments.find((x) => x.amount === p.amount && ((x.from === p.from && x.to === p.to) || (flat(x.quote || '') && (flat(p.quote).includes(flat(x.quote)) || flat(x.quote).includes(flat(p.quote))))));
    if (same) Object.assign(same, { from: p.from, to: p.to }); else payments.push(p);
  }
  const byId = new Map(expenses.map((e) => [e.id, e])), known = `${text} ${flat(expenses.map((e) => e.what).join(' '))}`;
  // A capitalised word after the first that is nowhere in the chat is an invented person or place.
  const invented = (q) => q.question.split(/[.?!:]\s+/).some((s) => (s.trim().split(/\s+/).slice(1).join(' ').match(/\p{Lu}\p{Ll}{2,}/gu) || []).some((w) => !known.includes(w.toLowerCase())));
  // "1600 or 1800" on the expense's own line: offer those figures instead of an empty box.
  const figures = (e) => { const q = flat(e?.quote || ''), l = q && chat.split('\n').find((x) => flat(x).includes(q)); const n = l ? [...numbersIn(l)].filter((v) => v >= 50) : []; return n.length > 1 && n.length < 5 ? n.map((amount) => ({ label: rupees(amount), amount, paid_by: null, shared_by: null, drop_expense: false })) : []; };
  // If the model itself offers different amounts or payers, that part is undecided, whatever it filled in.
  for (const q of raw.questions || []) {
    const e = byId.get(q.expense_id), kinds = (k) => new Set((q.options || []).map((o) => o[k]).filter((v) => v != null));
    if (!e) continue;
    if (kinds('amount').size > 1) { e.guess = null; e.amount = null; e.split = 'equal'; e.custom_shares = []; }
    if (kinds('paid_by').size > 1) e.paid_by = null;
  }
  // When choices differ only by amount, code labels them. It also drops a choice like "Type the exact amount" that would answer the question without one.
  const same = (o, e) => (!o.paid_by || o.paid_by === e?.paid_by) && (!o.shared_by?.length || (o.shared_by.length === e?.shared_by.length && o.shared_by.every((p) => e.shared_by.includes(p))));
  const onlyAmount = (o, e) => !o.drop_expense && same(o, e), plain = (q) => q.options.every((o) => onlyAmount(o, byId.get(q.expense_id))), empty = (o) => o.amount == null && !o.paid_by && !o.shared_by?.length && !o.drop_expense;
  const questions = (raw.questions || []).filter((q) => q.expense_id == null || byId.has(q.expense_id)).filter((q) => {
    const e = byId.get(q.expense_id); return (e && (e.amount == null || !e.paid_by)) || !invented(q);
  }).concat(expenses.filter((e) => e.guess && !(raw.questions || []).some((q) => q.expense_id === e.id)).map((e) => ({ added: true, expense_id: e.id, question: `What was the total for ${e.what}?`,
    why: `Your text does not give it as one number. ${rupees(e.guess)} is only the AI's guess, so it is not counted.`, options: [{ label: rupees(e.guess), amount: e.guess, paid_by: null, shared_by: null, drop_expense: false }] }))).map((q, i) => ({ ...q, options: (q.options?.length || byId.get(q.expense_id)?.amount !== null ? q.options || [] : figures(byId.get(q.expense_id))).map((o) => (o.amount > 0 && plain(q) ? { ...o, label: rupees(o.amount) } : o)).filter((o) => byId.get(q.expense_id)?.amount !== null || !empty(o)), id: `q${i + 1}`, answer: null, needs_amount: byId.get(q.expense_id)?.amount === null && (!q.options?.length || q.options.some((o) => o.amount != null)) }));
  // Someone who is named but carries no cost may have been dropped by mistake, so say it out loud.
  const seen = new Set([...expenses.flatMap((e) => [e.paid_by, ...e.shared_by]), ...payments.flatMap((p) => [p.from, p.to])]);
  const unused = people.filter((p) => !seen.has(p));
  const st = { people, unused, expenses, payments, questions, timing: raw.timing || { kind: 'none', date: null, quote: '' }, left_out: (raw.left_out || []).filter((l) => !payments.some((p) => p.quote && flat(l.quote) && (flat(p.quote).includes(flat(l.quote)) || flat(l.quote).includes(flat(p.quote))))) };
  return { ...st, uncounted: uncounted(chat, st) };
}

/** Keep the shares the group stated and split what is left equally between everyone else, in code. */
function fixShares(x, nums) {
  const by = new Map((x.custom_shares || []).filter((c) => c.name && c.amount >= 0).map((c) => [c.name.trim(), c.amount]));
  x.shared_by = [...new Set([...x.shared_by, ...by.keys()])]; // a person with their own figure still shares the cost
  const total = P(x.amount || 0), sum = (l) => l.reduce((s, [, v]) => s + P(v), 0), all = [...by];
  const said = all.filter(([, v]) => nums.has(v)), guessed = all.filter(([, v]) => !nums.has(v)).map(([, v]) => v);
  const rest = x.shared_by.filter((p) => !said.some(([n]) => n === p)), left = total - sum(said);
  const use = (l) => { x.custom_shares = l.map(([name, amount]) => ({ name, amount })); };
  const unequal = guessed.length && Math.max(...guessed) - Math.min(...guessed) > 1;
  if (total && sum(all) === total && by.size === x.shared_by.length && (unequal || !said.length)) {
    use(all); x.warnings.push('Some of these shares were worked out, not written in your text. Check them.');
  } else if (total && said.length && !unequal && (rest.length ? left > 0 : left === 0)) {
    const even = shares({ split: 'equal', amount: left / 100, shared_by: rest });
    use([...said, ...rest.map((p) => [p, even[p] / 100])]);
  } else { x.split = 'equal'; x.custom_shares = []; x.warnings.push('The separate shares did not add up to the total, so this is split equally for now.'); }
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
  if (e.amount != null) e.guess = null;
}

/** One line per counted expense, so the whole group can check the sums, not just the person using the app. */
export function spentLines(state) {
  const all = state.people.length, whole = (v) => rupees(Math.round(v));
  const how = (e) => {
    const n = e.shared_by.length, out = state.people.filter((p) => !e.shared_by.includes(p));
    if (e.split === 'custom') {
      const by = new Map(); e.custom_shares.forEach((c) => by.set(whole(c.amount), [...(by.get(whole(c.amount)) || []), c]));
      const [big] = [...by].sort((a, b) => b[1].length - a[1].length);
      const some = [...by].filter(([v, l]) => l.length < 2 || v !== big[0]).map(([v, l]) => `${l.map((c) => c.name).join(' and ')} ${v}`);
      return some.concat(big[1].length > 1 ? `the other ${big[1].length} ${big[0]} each` : []).join(', ');
    }
    if (n === 1) return `only for ${e.shared_by[0]}`;
    if (n === all) return `split by all ${n}`;
    return n > 2 && out.length <= 2 ? `split by ${n}, not ${out.join(' or ')}` : `split by ${e.shared_by.slice(0, -1).join(', ')} and ${e.shared_by.at(-1)}`;
  };
  return [...state.expenses.filter(ready).map((e) => `${e.what}, ${rupees(e.amount)}: ${e.paid_by} paid, ${how(e)}${e.hold ? ' (please confirm)' : ''}`),
    ...state.payments.filter((p) => !p.off).map((p) => `Already sent: ${p.from} to ${p.to}, ${rupees(p.amount)}`)];
}

/** The model writes the words around two markers; code fills in every expense and transfer. */
export const fillNote = (note, f) => note.trim()
  .replace(/\s*\[SPENT\]\s*/, () => `\n\nWhat we spent\n${f.spent.map((l) => `• ${l}`).join('\n')}\n\n`)
  .replace(/\s*\[TRANSFERS\]\s*/, () => `\n\nTo settle\n${f.transfers.map((t) => `${t.from} to ${t.to}: ${t.amount}`).join('\n')}\n\n`).trim();

/** A note may only contain numbers that came from the facts, and must read like a message, not like the model
 * thinking aloud. Anything else means we use the plain template. */
export function noteIsSafe(note, facts) {
  const words = note.trim().split(/\s+/).length, room = 150 + 6 * (facts.let_go.length + facts.undecided.length);
  if (words > room || /\b(json|prompt|draft|instructions?|constraints?|the user|language mix|line breaks?|word count)\b|[{}<>]|\*\*/i.test(note)) return false;
  const allowed = numbersIn(JSON.stringify(facts));
  for (const n of numbersIn(note)) if (!allowed.has(n)) return false;
  const once = (m) => note.split(m).length === 2;
  return once('[SPENT]') && once('[TRANSFERS]') && note.indexOf('[SPENT]') < note.indexOf('[TRANSFERS]') && note.includes(facts.total) && !/@|https?:|upi id/i.test(note);
}

export function plainNote(f) {
  return [`Here are our accounts for ${f.title}: ${f.total} in all. Thanks to ${f.payers.join(', ')} for paying upfront.`, '[SPENT]', '[TRANSFERS]',
    ...(f.let_go.length ? ['', `We are letting these small amounts go: ${f.let_go.map((t) => `${t.from} to ${t.to} ${t.amount}`).join(', ')}.`] : []),
    ...(f.undecided.length ? ['', `Not in these numbers yet: ${f.undecided.join(', ')}.`] : []),
    '', `Can we all settle by ${f.pay_by}? If that date does not suit you, or a number looks off, please say so here now.`].join('\n');
}
