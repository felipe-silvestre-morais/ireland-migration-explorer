import { Link, useLocation } from 'react-router-dom';
import { KpiTile } from '../components/KpiTile';
import { NAV } from '../components/AppShell';
import { fmt } from '../components/DataTable';
import { TrendCard } from '../charts/Viz';
import { usePageData } from '../state/page';
import { GROUP_ORDER, MIGRATION_YEAR_NOTE, PageState, groupLabel, latest, migrationYear, netByYear } from './common';

export default function Overview() {
  const { search } = useLocation();
  const { data, error } = usePageData(['flows_cit', 'citizenship', 'permits_first', 'asylum']);
  if (!data) return <PageState error={error} />;
  const { flows_cit: flows, citizenship, permits_first: permits, asylum } = data.ds;

  const imm = latest(flows, (r) => r[1] === 'Immigrants');
  const emi = latest(flows, (r) => r[1] === 'Emigrants');
  const nonIrish = latest(flows, (r) => r[1] === 'Immigrants' && r[3] !== 'IE');
  const cit = latest(citizenship);
  const perm = latest(permits);
  const netSeries = netByYear(imm.by, emi.by);
  const [netYear, net] = netSeries[netSeries.length - 1];
  const netPrev = netSeries[netSeries.length - 2]?.[1];
  const netSpark = netSeries.map(([, v]) => v);

  return (
    <>
      <section className="hero" aria-labelledby="hero-line">
        <h1 className="hero__line" id="hero-line">
          Between May {imm.year - 1} and April {imm.year}, <strong>{fmt.format(imm.value)}</strong> people moved to Ireland.
        </h1>
        <p className="hero__sub">
          {fmt.format(nonIrish.value)} of them were not Irish citizens. In the calendar year {cit.year}, {fmt.format(cit.value)} people became Irish citizens.
          Use the filters above to focus on a nationality, sex, age group or period; every chart says where its numbers come from.
        </p>
        <p className="hero__note">
          Made to support public discussion of the citizenship bill now before the Oireachtas, which would change the rules for naturalisation.{' '}
          <Link to={{ pathname: '/how-it-was-made', search }}>Why this site exists</Link>
        </p>
      </section>

      <div className="kpis">
        <KpiTile label="People who moved to Ireland" year={migrationYear(imm.year)} value={imm.value} previous={imm.prev} spark={imm.spark} />
        <KpiTile label="Net migration" year={migrationYear(netYear)} value={net} previous={netPrev} spark={netSpark} />
        <KpiTile label="Citizenships granted" year={String(cit.year)} value={cit.value} previous={cit.prev} spark={cit.spark} />
        <KpiTile label="First residence permits" year={String(perm.year)} value={perm.value} previous={perm.prev} spark={perm.spark} />
      </div>

      <section className="guide" aria-labelledby="guide-title">
        <h2 id="guide-title" className="section-title">What each page answers</h2>
        <ul>
          {NAV.filter((n) => n.question).map((n) => (
            <li key={n.to}>
              <Link to={{ pathname: n.to, search }}><strong>{n.label}</strong><span>{n.question}</span></Link>
            </li>
          ))}
        </ul>
      </section>

      <h2 className="section-title">The big picture</h2>
      <div className="grid">
        <TrendCard data={data} id="flows_cit" size="wide" tall title="Who moved to Ireland, by citizenship"
          counts={`People moving to Ireland each year. ${MIGRATION_YEAR_NOTE}`} by="nat" stacked events
          opts={{ fixed: { flow: ['Immigrants'] } }} labelOf={groupLabel} order={GROUP_ORDER} />
        <TrendCard data={data} id="flows_cit" title="Arriving and leaving" by="flow" events
          counts={`People moving to and from Ireland each year. ${MIGRATION_YEAR_NOTE}`} />
        <TrendCard data={data} id="citizenship" title="Citizenships granted each year" area events />
        <TrendCard data={data} id="permits_first" title="First residence permits, by reason" by="reason" stacked />
        <TrendCard data={data} id="asylum" title="First-time asylum applications" area events />
      </div>
    </>
  );
}
