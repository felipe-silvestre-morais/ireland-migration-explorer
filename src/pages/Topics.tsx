import { useMemo, useState } from 'react';
import { MapCard, PyramidCard, RankCard, ShareCard, TrendCard } from '../charts/Viz';
import { useFilters } from '../state/filters';
import { distinct, usePageData } from '../state/page';
import { GROUP_ORDER, MIGRATION_YEAR_NOTE, PageHead, PageState, groupLabel, natLabeller } from './common';

const DECISION_ORDER = ['Refugee status', 'Subsidiary protection', 'Humanitarian status', 'Refused'];

function useNatPick() {
  const nats = useFilters((s) => s.nats);
  const toggleNat = useFilters((s) => s.toggleNat);
  return { nats, toggleNat, by: nats.length ? ('nat' as const) : undefined };
}

export function Arrivals() {
  const { data, error } = usePageData(['flows_age', 'flows_cit', 'flows_edu', 'ppsn_country', 'ppsn_demo'],
    (ds) => [{ dim: 'edu', label: 'Education', options: distinct(ds.flows_edu, 'edu') }]);
  const { nats, toggleNat, by } = useNatPick();
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  const imm = { fixed: { flow: ['Immigrants'] } };
  return (
    <>
      <PageHead title="Arrivals">
        Who moves to Ireland each year, from the CSO's annual migration estimates, and new PPS numbers issued to people from abroad.
      </PageHead>
      <div className="grid">
        <TrendCard data={data} id="flows_cit" size="wide" title="People moving to Ireland, by citizenship" by="nat" stacked events
          opts={imm} labelOf={groupLabel} order={GROUP_ORDER} counts={`People moving to Ireland each year. ${MIGRATION_YEAR_NOTE}`} />
        <PyramidCard data={data} id="flows_age" title="Age and sex of people arriving" opts={imm}
          counts="People moving to Ireland, total over the selected years" />
        <TrendCard data={data} id="flows_age" title="Arrivals by age group" by="age" opts={imm} />
        <TrendCard data={data} id="flows_edu" title="Arrivals by education level" by="edu" opts={imm}
          counts="People aged 15+ moving to Ireland, by highest education level" />
        <TrendCard data={data} id="flows_cit" title="Non-Irish citizens arriving and leaving" by="flow"
          opts={{ exclude: { nat: ['IE'] } }} counts="People arriving and leaving, excluding Irish citizens" />
        <h2 className="section-title">New PPS numbers by country</h2>
        <MapCard data={data} id="ppsn_country" map="world" dim="nat" labelOf={label} onPick={toggleNat} size="8" tall
          title="Where new arrivals come from" counts="PPS numbers issued to foreign nationals, total over the selected years. Click a country to filter." />
        <RankCard data={data} id="ppsn_country" dim="nat" top={15} labelOf={label} onPick={toggleNat} selected={nats} size="4" tall
          title="Top 15 countries" counts="PPS numbers issued, total over the selected years" />
        <TrendCard data={data} id="ppsn_country" size="wide" by={by} labelOf={label}
          title={nats.length ? 'PPS numbers issued, selected countries' : 'PPS numbers issued to foreign nationals'} />
        <PyramidCard data={data} id="ppsn_demo" title="Age and sex of people getting PPS numbers" />
      </div>
    </>
  );
}

export function Permits() {
  const { data, error } = usePageData(['permits_first', 'permits_valid'],
    (ds) => [{ dim: 'reason', label: 'Reason', options: distinct(ds.permits_valid, 'reason') }]);
  const { nats, toggleNat, by } = useNatPick();
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  return (
    <>
      <PageHead title="Residence permits">
        The closest public measure of “visa type”: why people from outside the EU were given permission to live in Ireland.
      </PageHead>
      <div className="grid">
        <TrendCard data={data} id="permits_first" size="wide" title="First residence permits, by reason" by="reason" stacked events />
        <RankCard data={data} id="permits_first" dim="nat" top={20} labelOf={label} onPick={toggleNat} selected={nats} tall
          title="Top 20 nationalities" counts="First permits, total over the selected years. Click a bar to filter." />
        <ShareCard data={data} id="permits_first" dim="nat" part="reason" labelOf={label} top={15} tall
          parts={['Employment', 'Education', 'Family', 'Other']}
          title="Why each nationality came" counts="Share of first permits by reason, top 15 nationalities" />
        <MapCard data={data} id="permits_first" map="world" dim="nat" labelOf={label} onPick={toggleNat} size="wide" tall
          title="First permits by nationality" counts="First residence permits, total over the selected years" />
        <TrendCard data={data} id="permits_first" by={by} labelOf={label}
          title={nats.length ? 'First permits, selected nationalities' : 'First permits, all nationalities'} />
        <TrendCard data={data} id="permits_valid" title="All valid permits, by reason" by="reason" stacked />
      </div>
    </>
  );
}

export function Work() {
  const { data, error } = usePageData(['work_nat', 'work_sector', 'work_county', 'census_occ'], (ds) => [
    { dim: 'sector', label: 'Sector', options: distinct(ds.work_sector, 'sector') },
    { dim: 'county', label: 'County', options: distinct(ds.work_county, 'county') },
    { dim: 'occ', label: 'Occupation', options: distinct(ds.census_occ, 'occ') },
  ]);
  const { nats, toggleNat, by } = useNatPick();
  const toggle = useFilters((s) => s.toggle);
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  return (
    <>
      <PageHead title="Work">
        Employment permits issued to people from outside the EU, and what people of each citizenship do for a living (Census 2022).
      </PageHead>
      <div className="grid">
        <TrendCard data={data} id="work_nat" size="wide" by={by} labelOf={label} events
          title={nats.length ? 'Employment permits, selected nationalities' : 'Employment permits issued each year'} />
        <RankCard data={data} id="work_nat" dim="nat" top={20} labelOf={label} onPick={toggleNat} selected={nats} tall
          title="Top 20 nationalities" counts="Employment permits, total over the selected years. Click a bar to filter." />
        <RankCard data={data} id="work_sector" dim="sector" top={20} tall onPick={(v) => toggle('sector', v)}
          title="Permits by sector" counts="Employment permits, total over the selected years. Click a bar to filter." />
        <MapCard data={data} id="work_county" map="ireland-counties" dim="county" labelOf={(k) => k} onPick={(v) => toggle('county', v)} tall
          title="Permits by employer's county" counts="Employment permits, total over the selected years. Click a county to filter." />
        <RankCard data={data} id="work_county" dim="county" top={26} tall onPick={(v) => toggle('county', v)}
          title="Counties ranked" counts="Employment permits, total over the selected years" />
        <h2 className="section-title">Occupations (Census 2022)</h2>
        <RankCard data={data} id="census_occ" dim="occ" top={26} tall opts={{ exclude: { nat: ['IE'] }, skip: ['year'] }}
          onPick={(v) => toggle('occ', v)}
          title={nats.length ? 'What they do: selected citizenships' : 'What non-Irish workers do'}
          counts="People aged 15+ at work in April 2022, by occupation" />
        <RankCard data={data} id="census_occ" dim="nat" top={26} tall labelOf={label} onPick={toggleNat} selected={nats}
          opts={{ exclude: { nat: ['IE'] }, skip: ['year'] }}
          title="Workers by citizenship" counts="People aged 15+ at work in April 2022 (pick occupations in the filter bar)" />
      </div>
    </>
  );
}

const CENSUS_YEARS = ['2011', '2016', '2022'];

export function LivingHere() {
  const { data, error } = usePageData(['census_res'], (ds) => [{ dim: 'county', label: 'County', options: distinct(ds.census_res, 'county') }]);
  const { nats, toggleNat, by } = useNatPick();
  const toggle = useFilters((s) => s.toggle);
  const [year, setYear] = useState('2022');
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  const snap = { skip: ['year' as const], fixed: { year: [year] } };
  return (
    <>
      <PageHead title="Living here">
        Who lives in Ireland, from the Census. Censuses are snapshots, so pick a Census year rather than a range.
      </PageHead>
      <div className="seg" role="group" aria-label="Census year" style={{ marginBottom: 16 }}>
        {CENSUS_YEARS.map((y) => (
          <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>Census {y}</button>
        ))}
      </div>
      <div className="grid">
        <MapCard data={data} id="census_res" map="ireland-counties" dim="county" labelOf={(k) => k} onPick={(v) => toggle('county', v)}
          opts={{ ...snap, exclude: nats.length ? undefined : { nat: ['IE'] } }} tall
          title={nats.length ? `Where they live, Census ${year}` : `Non-Irish residents by county, Census ${year}`}
          counts="Usual residents. Click a county to filter." />
        <RankCard data={data} id="census_res" dim="nat" top={22} tall labelOf={label} onPick={(k) => /^[A-Z]{2}$/.test(k) && toggleNat(k)} selected={nats}
          opts={{ ...snap, exclude: { nat: ['IE'] } }} title={`Largest non-Irish groups, Census ${year}`}
          counts="Usual residents by citizenship (the CSO groups smaller countries)" />
        <TrendCard data={data} id="census_res" size="wide" onlyDataYears by={by} labelOf={label}
          opts={nats.length ? undefined : { exclude: { nat: ['IE'] } }}
          title={nats.length ? 'Residents over three Censuses, selected citizenships' : 'Non-Irish residents over three Censuses'} />
        <RankCard data={data} id="census_res" dim="age" top={10} opts={{ ...snap, exclude: nats.length ? undefined : { nat: ['IE'] } }}
          title={`Age groups, Census ${year}`} counts={nats.length ? 'Usual residents of the selected citizenships' : 'Non-Irish usual residents'} />
        <RankCard data={data} id="census_res" dim="county" top={26} tall onPick={(v) => toggle('county', v)}
          opts={{ ...snap, exclude: nats.length ? undefined : { nat: ['IE'] } }}
          title={`Counties ranked, Census ${year}`} counts="Usual residents" />
      </div>
    </>
  );
}

export function Citizenship() {
  const { data, error } = usePageData(['citizenship', 'eu_natrate']);
  const { nats, toggleNat, by } = useNatPick();
  const sex = useFilters((s) => s.sex);
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  return (
    <>
      <PageHead title="Becoming Irish">
        People granted Irish citizenship each year, by their previous citizenship. Most are naturalisations after several years of living here.
      </PageHead>
      <div className="grid">
        <TrendCard data={data} id="citizenship" size="wide" by={by ?? (sex === 'T' ? 'sex' : undefined)} events
          labelOf={(k) => ({ F: 'Women', M: 'Men', U: 'Not broken down by sex' } as Record<string, string>)[k] ?? label(k)}
          stacked={!by} title={nats.length ? 'Citizenships granted, selected nationalities' : 'Citizenships granted each year'} />
        <RankCard data={data} id="citizenship" dim="nat" top={20} labelOf={label} onPick={toggleNat} selected={nats} tall
          title="Top 20 former nationalities" counts="Citizenships granted, total over the selected years. Click a bar to filter." />
        <PyramidCard data={data} id="citizenship" tall title="Age and sex of new citizens"
          counts="Citizenships granted, total over the selected years (2008 and 2013 onwards have age detail)" />
        <MapCard data={data} id="citizenship" map="world" dim="nat" labelOf={label} onPick={toggleNat} size="wide" tall
          title="Where new citizens come from" counts="Citizenships granted, total over the selected years. Click a country to filter." />
        <TrendCard data={data} id="eu_natrate" size="wide" by="geo" labelOf={label} order={['IE', 'EU27']} events
          opts={{ fixed: { geo: ['IE', 'EU27'] } }} title="Naturalisation rate: Ireland and the EU average"
          counts="Citizenships granted per 1,000 non-citizen residents. More countries on the Ireland in Europe page." />
      </div>
    </>
  );
}

export function Asylum() {
  const { data, error } = usePageData(['asylum', 'asylum_decisions', 'temp_protection']);
  const { nats, toggleNat, by } = useNatPick();
  const label = useMemo(() => (data ? natLabeller(data) : (k: string) => k), [data]);
  if (!data) return <PageState error={error} />;
  return (
    <>
      <PageHead title="Asylum">
        People applying for international protection in Ireland for the first time, the decisions made on their applications,
        and people living here under temporary protection after fleeing the war in Ukraine.
      </PageHead>
      <div className="grid">
        <TrendCard data={data} id="asylum" size="wide" by={by} labelOf={label} area={!by} events
          title={nats.length ? 'Applications, selected nationalities' : 'First-time applications each year'} />
        <RankCard data={data} id="asylum" dim="nat" top={20} labelOf={label} onPick={toggleNat} selected={nats} tall
          title="Top 20 nationalities" counts="Applicants, total over the selected years. Click a bar to filter." />
        <PyramidCard data={data} id="asylum" tall title="Age and sex of applicants" />
        <MapCard data={data} id="asylum" map="world" dim="nat" labelOf={label} onPick={toggleNat} size="wide" tall
          title="Where applicants come from" counts="Applicants, total over the selected years. Click a country to filter." />
        <h2 className="section-title">Decisions on applications</h2>
        <TrendCard data={data} id="asylum_decisions" size="wide" by="decision" stacked order={DECISION_ORDER}
          title="Decisions each year, by outcome" counts="First-instance decisions on asylum applications" />
        <ShareCard data={data} id="asylum_decisions" dim="nat" part="decision" top={15} labelOf={label} parts={DECISION_ORDER} size="wide"
          opts={{ exclude: { nat: ['XU'] } }}
          title="Outcomes by nationality" counts="Share of first-instance decisions, total over the selected years, 15 nationalities with most decisions" />
        <h2 className="section-title">Temporary protection</h2>
        <TrendCard data={data} id="temp_protection" by={by} labelOf={label} area={!by}
          title={nats.length ? 'People under temporary protection, selected nationalities' : 'People under temporary protection'}
          counts="At the end of each year (latest month for the current year)" />
        <RankCard data={data} id="temp_protection" dim="nat" top={12} labelOf={label} onPick={toggleNat} selected={nats}
          opts={{ skip: ['year'], fixed: { year: [String(Math.max(...data.ds.temp_protection.rows.map((r) => r[0] as number)))] } }}
          title="Under temporary protection, by nationality" counts="Latest figures" />
      </div>
    </>
  );
}
