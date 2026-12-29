import { H2, Title } from './parts';

/** The value sits at the end of its bar. All bars share one scale: the room left after the widest value. */
const Bar = ({ share, className, room = '8.5rem', children }) => <div className="flex items-center gap-2.5"><div className={`h-6 min-w-1 shrink-0 ${className}`} style={{ width: `calc((100% - ${room}) * ${share / 100})` }} /><span className="text-base leading-tight">{children}</span></div>;

export function Findings({ F }) {
  const s = F.survey, n = s.described_slow, agree = s.slow_by_agreement, no = agree['vague or none'], yes = agree['clear date'];
  const top = F.barriers.reduce((a, b) => (b.even_share > a.even_share ? b : a));
  const asked = F.barriers.filter((b) => b.survey != null).sort((a, b) => b.survey - a.survey || b.even_share - a.even_share), notAsked = F.barriers.filter((b) => b.survey == null);
  const steps = [[F.funnel.fetched, 'collected'], [F.funnel.unique, 'after removing duplicates'], [F.funnel.passed_screen, 'passed the rule screen'], [F.funnel.relevant, 'about shared expenses'], [F.funnel.used, 'counted, without people promoting a tool'], [F.with_barrier, 'name a reason']];
  return (
    <>
      <Title>The loudest complaint is not why money stays open</Title>
      <div className="grid overflow-hidden rounded-lg md:grid-cols-2">
        <section className="bg-slip p-6 sm:p-8"><h2 className="text-xl font-bold">What people post about</h2><p className="mt-4 text-7xl leading-none font-extrabold tracking-tight">{top.even_share}%</p><p className="mt-3 text-xl">of posts that give a reason blame {top.label.toLowerCase()}, counting each source equally. All {top.public} are app store reviews.</p></section>
        <section className="bg-primary p-6 text-white sm:p-8"><h2 className="text-xl font-bold">What happened with real slow expenses</h2><p className="mt-4 text-7xl leading-none font-extrabold tracking-tight">{no.n} of {n}</p>
          <div className="mt-4 flex gap-2" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={`size-6 rounded-full border-2 border-white ${i < no.n ? 'bg-white' : ''}`} />)}</div><p className="mt-3 text-xl">people we surveyed said the group never named a clear day to pay.</p></section>
      </div>

      <H2>Reasons money stays open, ranked by the survey</H2>
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1"><span className="flex items-center gap-2"><i className="size-4 bg-primary" />Survey: {n} people with a slow expense</span><span className="flex items-center gap-2"><i className="size-4 bg-slip-deep" />Public: {F.with_barrier} posts, each source counted equally</span></div>
      <div className="divide-y border-y" id="barriers">
        {asked.map((b) => <div key={b.key} className="grid items-center gap-x-6 gap-y-1 py-3 md:grid-cols-[17rem_1fr]"><h3 className="text-xl leading-tight font-bold">{b.label}</h3><div className="space-y-1"><Bar share={(b.survey / n) * 100} className="bg-primary">{b.survey} of {n} people</Bar><Bar share={b.even_share} className="bg-slip-deep">{b.even_share}% ({b.public} {b.public === 1 ? 'post' : 'posts'})</Bar></div></div>)}
      </div>
      <h3 className="mt-7 mb-1 text-xl font-bold">Seen in posts, but not asked in the survey</h3>
      <div className="divide-y border-y">{notAsked.map((b) => <div key={b.key} className="grid items-center gap-x-6 gap-y-1 py-3 md:grid-cols-[17rem_1fr]"><p className="leading-tight font-bold">{b.label}</p><Bar share={b.even_share} className="bg-slip-deep">{b.even_share}% ({b.public} posts)</Bar></div>)}</div>
      <p className="mt-3 max-w-3xl text-muted-foreground">A post or person can name more than one reason. The survey is small and still open, so read it as direction, not proof.</p>

      <H2>A clear date separates two different problems</H2>
      <div className="grid gap-5 md:grid-cols-2">
        {[['No clear day was named', no, 'border-primary'], ['A clear day was named', yes, 'border-border']].map(([t, g, c]) => <section key={t} className={`rounded-lg border-2 p-6 ${c}`}><h3 className="text-2xl font-bold">{t}</h3><p className="text-muted-foreground">{g.n} people</p>
          <dl className="mt-4 grid grid-cols-2 gap-4"><div className="flex flex-col-reverse justify-end"><dt>found asking awkward, or never asked</dt><dd className="text-4xl font-extrabold">{g.not_easy_to_ask} of {g.n}</dd></div><div className="flex flex-col-reverse justify-end"><dt>blamed being short of money</dt><dd className="text-4xl font-extrabold">{g.short_of_money} of {g.n}</dd></div></dl></section>)}
      </div>

      <H2>From {F.funnel.fetched} raw posts to {F.with_barrier} that give a reason</H2>
      <ol className="space-y-2.5">{steps.map(([v, t]) => <li key={t}><Bar share={(v / F.funnel.fetched) * 100} room="11.5rem" className="bg-slip-deep"><b className="text-2xl leading-none tabular-nums">{v}</b> <span className="inline-block">{t}</span></Bar></li>)}</ol>
    </>
  );
}
