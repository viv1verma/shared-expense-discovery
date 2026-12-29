const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.flat().filter((k) => k != null && k !== false)); return n; };
const get = (p) => fetch(p).then((r) => r.json());
const [F, EV, SRC, GOLD] = await Promise.all(['findings', 'evidence', 'sources', 'golden'].map((f) => get(`/data/${f}.json`)));
const LABEL = Object.fromEntries(F.barriers.map((b) => [b.key, b.label])), byId = new Map(EV.map((e) => [e.id, e]));
const SOURCE = { app_store: 'App Store review', google_play: 'Google Play review', hacker_news: 'Hacker News comment', stack_exchange: 'Stack Exchange question' };
const post = async (p, b) => { const r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); const o = await r.json().catch(() => ({})); if (!r.ok) throw new Error(o.error || 'Something went wrong. Try again.'); return o; };
const P = (textContent, className = '') => h('p', { textContent, className });
const link = (e) => h('a', { href: e.url, target: '_blank', rel: 'noreferrer', textContent: SOURCE[e.source] });
const card = (e) => h('div', { className: 'ev' }, h('q', { textContent: e.quote || 'No quote kept' }), h('div', {}, e.barriers.map((b) => h('span', { className: 'tag', textContent: LABEL[b] })), e.group_type !== 'unspecified' && h('span', { className: 'tag', textContent: e.group_type.replace('_', ' ') })),
  h('small', {}, link(e), `${e.product ? `, ${e.product}` : ''}, ${e.region === 'IN' ? 'India' : 'outside India'}${e.date ? `, ${e.date.slice(0, 7)}` : ''}. Confidence: ${e.confidence}.`));

const pages = {
  findings: ['Findings', () => {
    const s = F.survey, a = s.slow_by_agreement, max = 70;
    const bar = (c, v, t) => h('div', { className: 'b' }, h('span', { className: c, style: `width:${Math.min(100, v / max * 100)}%` }), h('div', { textContent: t }));
    return [h('h1', { textContent: 'The loudest complaint is not why money stays open' }),
      P(`Public posts mostly complain about app limits. When we asked people about a real expense that ran past 7 days, ${a['vague or none'].n} of ${s.described_slow} said the group never named a clear day to pay.`, 'lead'),
      h('div', { className: 'key' }, h('span', {}, h('i', { className: 'pub' }), `Public posts that name a barrier (${F.with_barrier}), averaged so each source counts the same`), h('span', {}, h('i', { className: 'sur' }), `Survey: people describing a slow expense (${s.described_slow})`)),
      ...F.barriers.map((b) => h('div', { className: 'cmp' }, h('b', { textContent: b.label }), h('div', {}, bar('pub', b.even_share, `${b.even_share}% (${b.public} posts)`), b.survey == null ? h('small', { textContent: 'The survey did not ask about this' }) : bar('sur', b.survey / s.described_slow * 100, `${b.survey} of ${s.described_slow} people`)))),
      P('A post or person can name more than one barrier. The survey is small and still open, so read it as direction, not proof.', 'soft'),
      h('h2', { textContent: 'A clear date separates two different problems' }),
      h('table', {}, h('tr', {}, ['Did the group agree when to pay?', 'People', 'Blamed being short of money', 'Found asking awkward, or never asked'].map((t) => h('th', { textContent: t }))), Object.entries(a).map(([k, v]) => h('tr', {}, [k === 'clear date' ? 'Yes, a clear date' : 'Vaguely, or not at all', v.n, `${v.short_of_money} of ${v.n}`, `${v.not_easy_to_ask} of ${v.n}`].map((t) => h('td', { textContent: t }))))),
      h('h2', { textContent: 'From raw posts to counted evidence' }), h('ol', { className: 'flow' }, [[F.funnel.fetched, 'collected'], [F.funnel.unique, 'after removing duplicates'], [F.funnel.passed_screen, 'passed the rule screen'], [F.funnel.relevant, 'about shared expenses'], [F.funnel.used, 'counted, after removing people promoting a tool'], [F.with_barrier, 'name a barrier']].map(([n, t]) => h('li', {}, h('b', { textContent: n }), t)))];
  }],
  evidence: ['Evidence', () => {
    const list = h('div'), n = h('p', { className: 'soft' }), q = h('input', { type: 'search', placeholder: 'Search quotes' }), b = h('select', {}, h('option', { value: '', textContent: 'Any barrier' }), h('option', { value: 'none', textContent: 'No barrier named' }), F.barriers.map((x) => h('option', { value: x.key, textContent: x.label }))),
      r = h('select', {}, [['', 'Anywhere'], ['IN', 'India'], ['other', 'Outside India']].map(([value, textContent]) => h('option', { value, textContent })));
    q.setAttribute('aria-label', 'Search quotes'); b.setAttribute('aria-label', 'Barrier'); r.setAttribute('aria-label', 'Region');
    const draw = () => { const m = EV.filter((e) => (!q.value || (e.quote + (e.product || '')).toLowerCase().includes(q.value.toLowerCase())) && (!b.value || (b.value === 'none' ? !e.barriers.length : e.barriers.includes(b.value))) && (!r.value || e.region === r.value)); n.textContent = `${m.length} of ${EV.length} posts`; list.replaceChildren(...m.map(card)); };
    q.oninput = b.onchange = r.onchange = draw; draw();
    return [h('h1', { textContent: 'Every count traces back to a post' }), h('div', { className: 'filters' }, q, b, r), n, list];
  }],
  ask: ['Ask', () => {
    const q = h('textarea', { rows: 2, id: 'q', maxLength: 400 }), out = h('div'), go = h('button', { className: 'main', textContent: 'Ask the evidence' });
    const Q = ['What happens between an expense being added and it being settled?', 'What do people doubt about the balances they see?', 'How do people settle in practice, and what do they do afterwards?', 'How do trips differ from flatmates?', 'What do people avoid saying about money owed?'];
    go.onclick = async () => { go.disabled = true; out.replaceChildren(P('Reading the evidence…'));
      try { const o = await post('/api/ask', { question: q.value }); const L = (t, l) => l.length ? [h('h3', { textContent: t }), h('ul', {}, l.map((p) => h('li', {}, p.claim + ' ', p.ids.map((i) => h('span', {}, '[', link(byId.get(i)), '] ')))))] : [];
        out.replaceChildren(h('div', { className: 'ans' }, P(o.answer, 'lead'), ...L('What supports this', o.points), ...L('What points the other way', o.against), P(`What this can't tell us: ${o.gap}`, 'soft'), o.dropped > 0 && P(`${o.dropped} claim removed because its source did not exist.`, 'bad'))); } catch (e) { out.replaceChildren(h('div', { className: 'err', textContent: e.message })); } go.disabled = false; };
    return [h('h1', { textContent: 'Ask a research question' }), P('The model sees only the coded posts and the computed totals. Any claim that cites no real post is removed.', 'lead'), h('label', { htmlFor: 'q', textContent: 'Your question' }), q, h('div', { className: 'row' }, go), h('div', { className: 'row sugg' }, Q.map((t) => h('button', { textContent: t, onclick: () => { q.value = t; } }))), out];
  }],
  try: ['Try it', () => {
    const t = h('textarea', { rows: 9, id: 'posts' }), out = h('div'), go = h('button', { className: 'main', textContent: 'Code these posts' });
    t.value = 'Splitwise is fine but nobody opens it after the trip. I paid 18k for the villa and feel cheap asking again and again.\n\nFlatmate bola next month adjust kar lenge, ab 4 mahine ho gaye.\n\nWe each scan and pay before leaving the restaurant so there is never anything pending.';
    go.onclick = async () => { go.disabled = true; out.replaceChildren(P('Coding…')); const posts = t.value.split(/\n\s*\n/).filter((x) => x.trim());
      try { const { results } = await post('/api/code', { posts }); out.replaceChildren(...results.map((r) => h('div', { className: 'ev' }, h('q', { textContent: r.quote || posts[+r.id.slice(1) - 1]?.slice(0, 140) }), h('div', {}, [r.relevant ? 'about shared expenses' : 'not relevant', r.kind, r.speed !== 'unknown' && r.speed, r.group_type !== 'unspecified' && r.group_type, ...r.barriers.map((b) => LABEL[b]), r.enabler !== 'none' && `helped by: ${r.enabler}`].filter(Boolean).map((x) => h('span', { className: 'tag', textContent: String(x).replaceAll('_', ' ') }))), h('small', { textContent: `Confidence: ${r.confidence}. ${r.quote_ok ? 'Quote found in the post.' : 'Quote rejected: it was not in the post.'}` })))); } catch (e) { out.replaceChildren(h('div', { className: 'err', textContent: e.message })); } go.disabled = false; };
    return [h('h1', { textContent: 'Run the engine on new posts' }), P('Paste posts you are allowed to use, with a blank line between them. Remove names first. They go to Google’s Gemini model and are not stored here.', 'lead'), h('label', { htmlFor: 'posts', textContent: 'Posts' }), t, h('div', { className: 'row' }, go), out];
  }],
  check: ['Golden set', () => {
    let L = {}; try { L = JSON.parse(localStorage.golden || '{}'); } catch {}
    const score = h('div', { className: 'ans' }), list = h('div');
    const done = (g) => L[g.id]?.relevant != null && (L[g.id].relevant === false || L[g.id].barrier);
    const agree = (g) => { const l = L[g.id], e = g.engine; return { rel: l.relevant === e.relevant, bar: l.relevant === e.relevant && (!l.relevant || (l.barrier === 'none' ? !e.barriers.length : e.barriers.includes(l.barrier))) }; };
    const draw = () => {
      const d = GOLD.filter(done), full = d.length === GOLD.length, a = d.map((g) => [g, agree(g)]);
      score.replaceChildren(...[h('div', { className: 'score', textContent: full ? `Relevance: ${a.filter(([, x]) => x.rel).length} of 20 agree. Barrier: ${a.filter(([, x]) => x.bar).length} of 20 agree.` : `${d.length} of ${GOLD.length} labelled` }),
        P(full ? 'The engine’s answers are now shown below.' : 'The engine’s answers stay hidden until you finish, so they cannot sway you. Your labels are saved in this browser.'),
        full && h('button', { textContent: 'Copy results for the evidence log', onclick: async (e) => { await navigator.clipboard.writeText(['item\tyour label\tengine\tagree', ...a.map(([g, x], i) => [i + 1, L[g.id].relevant ? L[g.id].barrier : 'not relevant', g.engine.relevant ? g.engine.barriers.join('+') || 'none' : 'not relevant', x.bar ? 'yes' : 'no'].join('\t'))].join('\n')); e.target.textContent = 'Copied'; } })].filter(Boolean));
      list.replaceChildren(...GOLD.map((g, i) => { const l = (L[g.id] ||= {}), save = () => { try { localStorage.golden = JSON.stringify(L); } catch {} draw(); };
        const s1 = h('select', { onchange: () => { l.relevant = s1.value === '' ? null : s1.value === 'y'; save(); } }, [['', 'Choose'], ['y', 'Yes'], ['n', 'No']].map(([value, textContent]) => h('option', { value, textContent, selected: value === (l.relevant == null ? '' : l.relevant ? 'y' : 'n') })));
        const s2 = h('select', { disabled: l.relevant !== true, onchange: () => { l.barrier = s2.value; save(); } }, [['', 'Choose'], ['none', 'None stated'], ...F.barriers.map((b) => [b.key, b.label])].map(([value, textContent]) => h('option', { value, textContent, selected: value === (l.barrier || '') })));
        return h('div', { className: 'g' }, h('b', { textContent: `${i + 1}. ` }), g.text, ' ', h('small', {}, link(g)), h('div', { className: 'two' }, h('label', {}, 'Is it about sharing costs with people?', s1), h('label', {}, 'Main reason money stays open', s2)),
          full && h('p', { className: agree(g).bar ? 'soft' : 'bad', textContent: `${agree(g).bar ? 'Agrees' : 'Disagrees'}. Engine said: ${g.engine.relevant ? g.engine.barriers.map((b) => LABEL[b]).join(', ') || 'none stated' : 'not relevant'}` })); }));
    }; draw();
    return [h('h1', { textContent: 'Label 20 posts by hand, then see where the engine fails' }), P('This is the engine’s exam. A person labels first, without seeing the engine’s answer.', 'lead'), score, list];
  }],
  method: ['Method', () => [h('h1', { textContent: 'How the engine works, and what it can miss' }),
    h('ol', {}, ['Collect public posts, checking robots.txt before every page.', 'Remove duplicates, phone numbers, emails and author names.', 'Screen by rule: keep posts that mention both a group and money owed or split.', 'Code each post against a fixed list of 10 barriers. The model must copy a supporting quote.', 'Check in code that each quote is really in the post. Rejected quotes are dropped.', 'Count in code, never with the model. Remove people promoting their own tool.', 'Compare with what survey respondents said about one real expense.'].map((t) => h('li', { textContent: t }))),
    h('h2', { textContent: 'Two blind spots, and what we do about them' }),
    P('People post when annoyed. Store reviews are full of paywall complaints, so we report each source separately, weight the sources evenly, and never read a post count as how common a problem is.'),
    P(`Quiet settlements leave no trace. Only ${(F.speed.slow || 0) + (F.speed.never || 0)} of ${F.funnel.used} posts say how long payment took, and none describes a quick one. So we also code what made things easy, and the survey asks about expenses that were paid fast.`),
    P('Most first-hand stories come from outside India. India reviews are about apps, not friendships. That is why the India survey decides, not the post count.'),
    h('h2', { textContent: 'Sources used' }), h('div', { className: 'scroll' }, h('table', {}, SRC.used.map((s) => h('tr', {}, [s.source, s.how, s.rule, s.note].map((t) => h('td', { textContent: t })))))),
    h('h2', { textContent: 'Sources left out, and why' }), h('table', {}, SRC.left_out.map((s) => h('tr', {}, [s.source, s.why].map((t) => h('td', { textContent: t })))))]],
};
const show = () => { const k = pages[location.hash.slice(1)] ? location.hash.slice(1) : 'findings'; $('nav').replaceChildren(...Object.entries(pages).map(([id, [t]]) => { const a = h('a', { href: `#${id}`, textContent: t }); if (id === k) a.setAttribute('aria-current', 'page'); return a; })); $('main').replaceChildren(...pages[k][1]()); };
addEventListener('hashchange', () => { show(); scrollTo(0, 0); }); show();
