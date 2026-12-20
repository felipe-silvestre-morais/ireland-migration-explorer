import { useMemo } from 'react';
import { KpiTile } from '../components/KpiTile';
import { RankCard, TrendCard } from '../charts/Viz';
import type { Dataset } from '../data/types';
import { useFilters } from '../state/filters';
import { usePageData } from '../state/page';
import { PageHead, PageState, natLabeller } from './common';

const CIT_ORDER = ['Nationals', 'Other EU citizens', 'Non-EU citizens'];
const citLabel = (where: 'IE' | 'EU27') => (k: string) => (k === 'Nationals' ? (where === 'IE' ? 'Irish citizens' : "Each country's own citizens") : k);

function series(ds: Dataset, key: string) {
  const m = new Map<number, number>();
  for (const r of ds.rows) if (r[1] === key) m.set(r[0] as number, r[2] as number);
  return m;
}

const OUTCOMES = [
  { id: 'ie_employment', title: 'In work', counts: 'Per cent of people aged 20–64 in work' },
  { id: 'ie_unemployment', title: 'Unemployed', counts: 'Per cent of the labour force aged 20–64 without work and looking for it' },
  { id: 'ie_poverty', title: 'At risk of poverty', counts: 'Per cent of adults living on less than 60% of the national median income' },
];

export default function Settling() {
  const { data, error } = usePageData(['ie_birth_cit', 'eu_foreignborn', 'ie_employment', 'ie_unemployment', 'ie_poverty', 'census_dual']);
  const toggleNat = useFilters((s) => s.toggleNat);
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  const born = series(data.ds.ie_birth_cit, 'Born abroad');
  const noncit = series(data.ds.ie_birth_cit, 'Not Irish citizens');
  const years = [...born.keys()].filter((y) => noncit.has(y)).sort((a, b) => a - b);
  const y = years[years.length - 1];
  const gap = years.map((yr) => born.get(yr)! - noncit.get(yr)!);
  const share = series(data.ds.eu_foreignborn, 'IE');
  const euShare = series(data.ds.eu_foreignborn, 'EU27');
  const fy = Math.max(...share.keys());

  return (
    <>
      <PageHead title="Settling in">
        What happens after people arrive: how many people born abroad have become Irish citizens, and how people of different citizenships
        are doing in work and income, in Ireland and across the EU.
      </PageHead>

      <div className="kpis">
        <KpiTile label="Residents born abroad" year={String(y)} value={born.get(y)} previous={born.get(y - 1)} spark={years.map((yr) => born.get(yr)!)} />
        <KpiTile label="Residents who aren't Irish citizens" year={String(y)} value={noncit.get(y)} previous={noncit.get(y - 1)} spark={years.map((yr) => noncit.get(yr)!)} />
        <KpiTile label="Born abroad, Irish citizens (estimate)" year={String(y)} value={gap[gap.length - 1]} previous={gap[gap.length - 2]} spark={gap} />
        <div className="kpi">
          <p className="kpi__label">Born abroad, share of residents, {fy}</p>
          <p className="kpi__value">{((share.get(fy) ?? 0) / 10).toFixed(1)}%</p>
          <p className="kpi__delta">Ireland, against {((euShare.get(fy) ?? 0) / 10).toFixed(1)}% across the EU</p>
        </div>
      </div>

      <div className="grid">
        <TrendCard data={data} id="ie_birth_cit" size="wide" by="flow"
          title="Born abroad, and not Irish citizens"
          counts="Residents of Ireland on 1 January. The gap between the lines is roughly the number of people born abroad who are Irish citizens." />
        <RankCard data={data} id="census_dual" dim="nat" top={25} tall labelOf={label} onPick={(k) => /^[A-Z]{2}$/.test(k) && toggleNat(k)}
          opts={{ skip: ['year'] }}
          title="Irish dual citizens at work, by second citizenship" counts="People aged 15+ at work who hold Irish and another citizenship, Census 2022" />
        <RankCard data={data} id="eu_foreignborn" dim="geo" top={40} tall labelOf={label} selected={['IE', 'EU27']}
          opts={{ skip: ['year'], fixed: { year: [String(fy)] } }}
          title={`Residents born abroad, ${fy}`} counts="Per 1,000 residents, European countries" />

        {OUTCOMES.map((o) => (
          <section key={o.id} className="pair" aria-label={o.title}>
            <h2 className="section-title">{o.title}, by citizenship</h2>
            <div className="grid">
              <TrendCard data={data} id={o.id} by="cit" order={CIT_ORDER} labelOf={citLabel('IE')}
                opts={{ fixed: { geo: ['IE'] } }} title={`${o.title}: Ireland`} counts={o.counts} />
              <TrendCard data={data} id={o.id} by="cit" order={CIT_ORDER} labelOf={citLabel('EU27')}
                opts={{ fixed: { geo: ['EU27'] } }} title={`${o.title}: EU average`} counts={o.counts} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
