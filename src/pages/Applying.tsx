import { Link, useLocation } from 'react-router-dom';
import { KpiTile } from '../components/KpiTile';
import { RankCard, TrendCard } from '../charts/Viz';
import type { Dataset } from '../data/types';
import { usePageData } from '../state/page';
import { PageHead, PageState } from './common';

const BANDS = ['Under 1 year', '1–2 years', '2–3 years', '3–4 years', 'Over 4 years'];
const MEASURES = ['Applications received', 'Certificates issued', 'Refused'];

function byYear(ds: Dataset, measure: string) {
  const m = new Map<number, number>();
  for (const r of ds.rows) if (r[1] === measure) m.set(r[0] as number, r[2] as number);
  return m;
}

function tile(m: Map<number, number>) {
  const years = [...m.keys()].sort((a, b) => a - b);
  const y = years[years.length - 1];
  return { year: String(y), value: m.get(y), previous: m.get(y - 1), spark: years.map((x) => m.get(x)!) };
}

export default function Applying() {
  const { search } = useLocation();
  const { data, error } = usePageData(['cit_process', 'cit_median', 'cit_backlog', 'cit_refugees']);
  if (!data) return <PageState error={error} />;
  const { cit_process: proc, cit_median: median, cit_backlog: backlog } = data.ds;
  const apps = tile(byYear(proc, 'Applications received'));
  const certs = tile(byYear(proc, 'Certificates issued'));
  const med = tile(byYear(median, 'Median processing time (months)'));
  const waiting = backlog.rows.reduce((s, r) => s + (r[2] as number), 0);

  return (
    <>
      <PageHead title="Applying for citizenship">
        How the naturalisation process itself is going: applications, decisions, waiting times and refusals. These figures come from the
        Minister for Justice's answers to parliamentary questions in the Dáil, each linked below.
      </PageHead>

      <div className="kpis">
        <KpiTile label="Applications received" year={apps.year} value={apps.value} previous={apps.previous} spark={apps.spark} />
        <KpiTile label="Certificates of naturalisation issued" year={certs.year} value={certs.value} previous={certs.previous} spark={certs.spark} />
        <KpiTile label="Median processing time, months" year={med.year} value={med.value} previous={med.previous} spark={med.spark} />
        <div className="kpi">
          <p className="kpi__label">Applications waiting, 1 November 2026</p>
          <p className="kpi__value">{waiting.toLocaleString('en-IE')}</p>
          <p className="kpi__delta">{Math.round((100 * (waiting - (backlog.rows.find((r) => r[1] === 'Under 1 year')?.[2] as number))) / waiting)}% for more than a year</p>
        </div>
      </div>

      <div className="grid">
        <TrendCard data={data} id="cit_process" size="wide" by="measure" order={MEASURES}
          title="Applications, certificates and refusals each year"
          counts="Applications received, certificates of naturalisation issued, and applications refused" />
        <TrendCard data={data} id="cit_median" by="measure" title="Median processing time"
          counts="Months from application to decision, for decisions made in each year" />
        <RankCard data={data} id="cit_backlog" dim="measure" order={BANDS} opts={{ skip: ['year'] }}
          title="Applications waiting, by time in the system" counts="Applications on hand on 1 November 2026" />
        <TrendCard data={data} id="cit_refugees" size="wide" by="measure"
          title="Citizenship granted to people who had been given international protection"
          counts="Certificates issued each year, adults and minors. Refugees can apply after three years' residence instead of five." />
      </div>

      <h2 className="section-title">What isn't published</h2>
      <div className="prose">
        <p>
          The Department doesn't record how long applicants had lived here beyond the legal minimum. Asked how many new citizens had five to six,
          six to seven, seven to eight or more than eight years' residence when they applied, the Minister answered that this information is not available.
          So no official figure shows how many recent applicants would have been affected by an eight-year rule.
        </p>
        <p>
          Language ability isn't recorded either, because it isn't part of the current rules. Refusals by nationality aren't published,
          because most nationalities have fewer than ten refusals a year. Breakdowns of applications by nationality exist only as files attached to
          some answers. See <Link to={{ pathname: '/citizenship', search }}>Becoming Irish</Link> for citizenships by former nationality from Eurostat.
        </p>
        <p>
          Figures are as the Minister gave them and "may be subject to data cleansing". Some changed between answers (for example, applications
          in 2024 were given as 27,032 in September 2026 and 32,558 in November 2026), so this page uses the most recent answer for each figure.
        </p>
      </div>
    </>
  );
}
