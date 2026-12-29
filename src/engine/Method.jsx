import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { H2, Title } from './parts';

const STEPS = [['Collect', 'Public posts only, checking robots.txt before every page.'], ['Clean', 'Remove duplicates, phone numbers, emails and author names.'], ['Screen', 'Keep posts that mention both a group and money owed or split.'], ['Code', 'Match each post to a fixed list of 10 reasons. The model must copy a supporting quote.'], ['Check', 'Confirm in code that each quote is really in the post. Drop the rest.'], ['Count', 'In code, never with the model, and without people promoting their own tool.'], ['Compare', 'Against what survey respondents said about one real expense.']];
const List = ({ head, rows }) => <Table className="text-base"><TableHeader><TableRow>{head.map((h) => <TableHead key={h} className="text-base font-bold text-primary">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map((r) => <TableRow key={r[0]}>{r.map((c, i) => <TableCell key={i} className={`min-w-40 align-top whitespace-normal ${i ? '' : 'font-semibold'}`}>{c}</TableCell>)}</TableRow>)}</TableBody></Table>;

export function Method({ F, SRC }) {
  return (
    <>
      <Title>How the engine works, and what it can miss</Title>
      <ol className="grid gap-px overflow-hidden rounded-lg bg-white sm:grid-cols-2 lg:grid-cols-4">{STEPS.map(([t, d]) => <li key={t} className="bg-slip p-5"><h2 className="text-2xl font-bold text-primary">{t}</h2><p className="mt-1 leading-snug">{d}</p></li>)}<li className="hidden bg-primary p-5 text-lg text-white lg:block"><b className="block text-2xl">Result</b>{F.funnel.used} posts counted, from {F.funnel.fetched} collected.</li></ol>
      <H2>Two blind spots, and what we do about them</H2>
      <div className="grid gap-8 md:grid-cols-2">
        <section><h3 className="text-xl font-bold">People post when they are annoyed</h3><p className="mt-1">Store reviews are full of paywall complaints. We report each source separately, weight the sources evenly, and never read a post count as how common a problem is.</p></section>
        <section><h3 className="text-xl font-bold">Quiet settlements leave no trace</h3><p className="mt-1">Only {(F.speed.slow || 0) + (F.speed.never || 0)} of {F.funnel.used} posts say how long payment took, and none describes a quick one. We also code what made things easy, and the survey asks about expenses that were paid fast.</p></section>
      </div>
      <p className="mt-6 max-w-3xl">Most first-hand stories come from outside India. India reviews are about apps, not friendships. That is why the India survey decides, not the post count.</p>
      <H2>Sources used</H2><List head={['Source', 'How', 'Permission', 'Note']} rows={SRC.used.map((s) => [s.source, s.how, s.rule, s.note])} />
      <H2>Sources left out, and why</H2><List head={['Source', 'Why']} rows={SRC.left_out.map((s) => [s.source, s.why])} />
    </>
  );
}
