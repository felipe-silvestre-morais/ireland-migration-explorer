import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { PyramidCard, RankCard, TrendCard } from '../charts/Viz';
import { KpiTile } from '../components/KpiTile';
import type { Dataset } from '../data/types';
import { useCountries, usePageData } from '../state/page';
import { MIGRATION_YEAR_NOTE, PageHead, PageState, groupLabel, latest } from './common';

const PROFILE_SETS = ['citizenship', 'permits_first', 'work_nat', 'asylum', 'ppsn_country', 'census_res', 'census_occ', 'flows_cit'];

/** The key a dataset uses for this country: the ISO code, its group, or null if absent. */
export function keyFor(ds: Dataset, iso: string, groupOf: (iso: string) => string | undefined): { key: string; viaGroup: boolean } | null {
  const i = ds.dims.indexOf('nat');
  if (i < 0) return null;
  if (ds.rows.some((r) => r[i] === iso)) return { key: iso, viaGroup: false };
  if (ds.natLevel === 'country') return null;
  const gm = ds.groupMap ?? {};
  const g = gm[iso] ?? gm[groupOf(iso) ?? ''] ?? gm['*'];
  return g && ds.rows.some((r) => r[i] === g) ? { key: g, viaGroup: true } : null;
}

export function CountryIndex() {
  const countries = useCountries();
  const [q, setQ] = useState('');
  const location = useLocation();
  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const by = new Map<string, { iso: string; name: string }[]>();
    for (const c of countries ?? []) {
      if (n && !c.name.toLowerCase().includes(n)) continue;
      if (!by.has(c.group)) by.set(c.group, []);
      by.get(c.group)!.push(c);
    }
    return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [countries, q]);
  if (!countries) return <PageState />;
  return (
    <>
      <PageHead title="Countries">Pick a nationality to see everything the official data says about it, across every source.</PageHead>
      <input className="control country-search" type="search" placeholder="Search for a country" aria-label="Search for a country"
        value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="country-groups">
        {groups.map(([g, list]) => (
          <section key={g}>
            <h2>{g}</h2>
            <ul className="country-grid">
              {list.map((c) => <li key={c.iso}><Link to={{ pathname: `/countries/${c.iso}`, search: location.search }}>{c.name}</Link></li>)}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="missing">No country matches “{q}”.</p>}
      </div>
    </>
  );
}

export function CountryProfile() {
  const { iso = '' } = useParams();
  const { data, error } = usePageData(PROFILE_SETS);
  if (!data) return <PageState error={error} />;
  const country = data.countries.find((c) => c.iso === iso);
  if (!country) {
    return (
      <>
        <PageHead title="Country not found">There is no data for the code “{iso}”.</PageHead>
        <Link to="/countries">See all countries</Link>
      </>
    );
  }
  const keys = Object.fromEntries(PROFILE_SETS.map((id) => [id, keyFor(data.ds[id], iso, data.ctx.groupOf)]));
  const pin = (id: string) => ({ fixed: { nat: [keys[id]!.key] } });
  const via = (id: string, base: string) => (keys[id]?.viaGroup
    ? `${base}. This source doesn't list ${country.name} separately, so this shows “${groupLabel(keys[id]!.key)}”.`
    : base);
  const missing = PROFILE_SETS.filter((id) => !keys[id]).map((id) => data.ds[id].title);
  const has = (id: string) => !!keys[id];
  const k = (id: string, extra?: (r: (string | number | null)[]) => boolean) => {
    const i = data.ds[id].dims.indexOf('nat');
    return latest(data.ds[id], (r) => r[i] === keys[id]?.key && (!extra || extra(r)));
  };
  const cit = has('citizenship') ? k('citizenship') : null;
  const perm = has('permits_first') ? k('permits_first') : null;
  const census = has('census_res') && !keys.census_res!.viaGroup ? k('census_res') : null;

  return (
    <>
      <PageHead title={country.name}>
        {country.group === 'Stateless/Unknown' ? 'Stateless people and unknown citizenship.' : `Part of the ${country.group} group in these pages.`}
        {' '}Charts here ignore the nationality filter and always show {country.name}; other filters still apply.
      </PageHead>
      <div className="kpis">
        {census && <KpiTile label={`${country.name} citizens living in Ireland`} year={`Census ${census.year}`} value={census.value} previous={census.prev} spark={census.spark} comparedTo="the previous Census" />}
        {cit && <KpiTile label="Became Irish citizens" year={String(cit.year)} value={cit.value} previous={cit.prev} spark={cit.spark} />}
        {perm && <KpiTile label="First residence permits" year={String(perm.year)} value={perm.value} previous={perm.prev} spark={perm.spark} />}
        {has('work_nat') && (() => { const w = k('work_nat'); return <KpiTile label="Employment permits" year={String(w.year)} value={w.value} previous={w.prev} spark={w.spark} />; })()}
      </div>
      <div className="grid">
        {has('citizenship') && <TrendCard data={data} id="citizenship" opts={pin('citizenship')} area events title="Citizenships granted" />}
        {has('citizenship') && <PyramidCard data={data} id="citizenship" opts={pin('citizenship')} title="Age and sex of new citizens" />}
        {has('permits_first') && <TrendCard data={data} id="permits_first" opts={pin('permits_first')} by="reason" stacked title="First residence permits, by reason" />}
        {has('work_nat') && <TrendCard data={data} id="work_nat" opts={pin('work_nat')} area title="Employment permits issued" />}
        {has('ppsn_country') && <TrendCard data={data} id="ppsn_country" opts={pin('ppsn_country')} area title="New PPS numbers" />}
        {has('asylum') && <TrendCard data={data} id="asylum" opts={pin('asylum')} area title="First-time asylum applications" />}
        {has('census_res') && <TrendCard data={data} id="census_res" onlyDataYears opts={pin('census_res')} title="Living in Ireland, by Census"
          counts={via('census_res', 'Usual residents at Census 2011, 2016 and 2022')} />}
        {has('census_occ') && <RankCard data={data} id="census_occ" dim="occ" top={12} opts={{ ...pin('census_occ'), skip: ['year'] }} tall
          title="What they do for work" counts={via('census_occ', 'People at work in April 2022, by occupation')} />}
        {has('flows_cit') && <TrendCard data={data} id="flows_cit" opts={pin('flows_cit')} by="flow" title="Arriving and leaving"
          counts={via('flows_cit', `CSO migration estimates. ${MIGRATION_YEAR_NOTE}`)} />}
      </div>
      {missing.length > 0 && (
        <p className="missing" style={{ marginTop: 20 }}>
          <strong>Not in these sources:</strong> {missing.join('; ')}.
        </p>
      )}
    </>
  );
}
