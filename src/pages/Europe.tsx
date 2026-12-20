import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { KpiTile } from '../components/KpiTile';
import { RankCard, TrendCard } from '../charts/Viz';
import type { Dataset } from '../data/types';
import { usePageData } from '../state/page';
import { PageHead, PageState, natLabeller } from './common';

type Row = [number, string, number];

/** Position of `key` among countries (the EU average doesn't count) in `year`, highest value first. */
export function rankIn(rows: Row[], year: number, key: string): { rank: number; of: number } {
  const list = rows.filter((r) => r[0] === year && r[1] !== 'EU27').sort((a, b) => b[2] - a[2]);
  return { rank: list.findIndex((r) => r[1] === key) + 1, of: list.length };
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;

function lastYear(ds: Dataset) {
  return Math.max(...ds.rows.map((r) => r[0] as number));
}

function valueOf(ds: Dataset, year: number, key: string) {
  return ds.rows.find((r) => r[0] === year && r[1] === key)?.[2] as number | undefined;
}

function sparkOf(ds: Dataset, key: string) {
  return ds.rows.filter((r) => r[1] === key).sort((a, b) => (a[0] as number) - (b[0] as number)).map((r) => r[2] as number);
}

export default function Europe() {
  const { search } = useLocation();
  const { data, error } = usePageData(['eu_natrate', 'eu_noncit', 'eu_acq']);
  const [compare, setCompare] = useState<string[]>(['IE', 'EU27']);
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  const { eu_natrate: rate, eu_noncit: noncit, eu_acq: acq } = data.ds;

  const ry = lastYear(rate);
  const ny = lastYear(noncit);
  const { rank, of } = rankIn(rate.rows as Row[], ry, 'IE');
  const ieRate = valueOf(rate, ry, 'IE');
  const euRate = valueOf(rate, ry, 'EU27');
  const ieShare = valueOf(noncit, ny, 'IE');
  const euShare = valueOf(noncit, ny, 'EU27');
  const pick = (k: string) => k !== 'IE' && setCompare((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]));
  const pct = (v?: number) => (v == null ? '–' : `${(v / 10).toFixed(1)}%`);

  return (
    <>
      <PageHead title="Ireland in Europe">
        How Ireland compares with other European countries on granting citizenship and on the share of residents who aren't citizens.
        In {ry}, Ireland granted citizenship at a rate of {ieRate} per 1,000 non-citizen residents, {ordinal(rank)} of {of} countries reporting to Eurostat
        {euRate != null && <> (EU average: {euRate})</>}.
      </PageHead>

      <div className="kpis">
        <KpiTile label="Ireland's naturalisation rate" year={String(ry)} value={ieRate} previous={valueOf(rate, ry - 1, 'IE')} spark={sparkOf(rate, 'IE')} />
        <KpiTile label="EU average naturalisation rate" year={String(ry)} value={euRate} previous={valueOf(rate, ry - 1, 'EU27')} spark={sparkOf(rate, 'EU27')} />
        <div className="kpi">
          <p className="kpi__label">Residents who aren't citizens, {ny}</p>
          <p className="kpi__value">{pct(ieShare)}</p>
          <p className="kpi__delta">Ireland, against {pct(euShare)} across the EU</p>
        </div>
        <div className="kpi">
          <p className="kpi__label">Ireland's place, {ry}</p>
          <p className="kpi__value">{ordinal(rank)}</p>
          <p className="kpi__delta">of {of} countries, by naturalisation rate</p>
        </div>
      </div>

      <p className="note">
        The naturalisation rate is citizenships granted in a year per 1,000 residents who weren't citizens at the start of it. It shows how often settled residents
        become citizens, not how long they waited or what rules apply. Countries' rules differ (residence years, language and civics tests, dual citizenship),
        and many changed recently, so this site doesn't list them: check each country's official source.
      </p>

      <div className="grid">
        <TrendCard data={data} id="eu_natrate" size="wide" by="geo" labelOf={label} order={compare}
          opts={{ fixed: { geo: compare } }}
          title={compare.length > 2 ? 'Naturalisation rate, selected countries' : 'Naturalisation rate: Ireland and the EU average'}
          counts="Citizenships granted per 1,000 non-citizen residents. Click countries in the ranking below to add them." />
        <RankCard data={data} id="eu_natrate" dim="geo" top={40} tall labelOf={label} selected={compare} onPick={pick}
          opts={{ skip: ['year'], fixed: { year: [String(ry)] } }}
          title={`Naturalisation rate by country, ${ry}`} counts="Citizenships granted per 1,000 non-citizen residents. Click a country to compare it above." />
        <RankCard data={data} id="eu_noncit" dim="geo" top={40} tall labelOf={label} selected={compare} onPick={pick}
          opts={{ skip: ['year'], fixed: { year: [String(ny)] } }}
          title={`Residents who aren't citizens, ${ny}`} counts="Per 1,000 residents on 1 January" />
        <TrendCard data={data} id="eu_noncit" size="wide" by="geo" labelOf={label} order={compare}
          opts={{ fixed: { geo: compare } }}
          title="Residents who aren't citizens, over time" counts="Per 1,000 residents on 1 January" />
        <RankCard data={data} id="eu_acq" dim="geo" top={40} tall labelOf={label} selected={compare} onPick={pick}
          opts={{ skip: ['year'], fixed: { year: [String(lastYear(acq))] }, exclude: { geo: ['EU27'] } }}
          title={`Citizenships granted, ${lastYear(acq)}`} counts="Number of people granted citizenship in each country" />
      </div>

      <p className="note">
        See <Link to={{ pathname: '/citizenship', search }}>Becoming Irish</Link> for who is granted Irish citizenship, by nationality, age and sex.
      </p>
    </>
  );
}
