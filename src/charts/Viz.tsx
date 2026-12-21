/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useRef } from 'react';
import { ChartCard } from '../components/ChartCard';
import { dimLabel, type QueryOptions } from '../data/query';
import type { Dim } from '../data/types';
import { useFilters } from '../state/filters';
import { useQuery, type PageData } from '../state/page';
import { EChart, useChartTheme, type EChartHandle } from './EChart';
import { mapOption, pyramidOption, rankOption, shareOption, timeSeriesOption, categoryHeight } from './options';

type Size = 'wide' | '8' | '4' | undefined;

interface Common {
  data: PageData;
  id: string;
  title: string;
  counts?: string;
  opts?: QueryOptions;
  size?: Size;
  tall?: boolean;
}

/** Rankings and maps show every category of their own dimension; the selected ones are highlighted instead. */
function withOwnDim(opts: QueryOptions | undefined, dim: Dim): QueryOptions {
  return { ...opts, skip: [...(opts?.skip ?? []), dim] };
}

function useCard(p: Common, groupBy: Dim[]) {
  const r = useQuery(p.data, p.id, groupBy, p.opts);
  const ds = p.data.ds[p.id];
  const chart = useRef<EChartHandle>(null);
  const card = (children: React.ReactNode) => r && (
    <ChartCard
      title={p.title}
      counts={p.counts ?? ds.counts}
      source={ds.source}
      notes={ds.notes}
      result={r}
      columns={groupBy.map(dimLabel)}
      onPng={() => chart.current?.png()}
      size={p.size}
    >
      {children}
    </ChartCard>
  );
  return { r, ds, chart, card };
}

/** A line or stacked-area chart over time. `by` splits it into one line per value. */
export function TrendCard(p: Common & { by?: Dim; stacked?: boolean; area?: boolean; events?: boolean; labelOf?: (k: string) => string; order?: string[]; onlyDataYears?: boolean }) {
  const t = useChartTheme();
  const years = useFilters((s) => s.years);
  const { r, chart, card } = useCard(p, p.by ? ['year', p.by] : ['year']);
  const option = useMemo(() => r && r.status === 'ok'
    ? timeSeriesOption(r, t, { years, stacked: p.stacked, area: p.area, events: p.events, labelOf: p.labelOf, order: p.order, onlyDataYears: p.onlyDataYears })
    : null, [r, t, years, p.stacked, p.area, p.events, p.labelOf, p.order, p.onlyDataYears]);
  return card(option && <EChart ref={chart} option={option} className={p.tall ? 'chart chart--tall' : 'chart'} ariaLabel={`${p.title}: trend over time`} />);
}

/** Ranked horizontal bars. Clicking a bar adds it as a filter, when `onPick` is given. */
export function RankCard(p: Common & { dim: Dim; top?: number; labelOf?: (k: string) => string; onPick?: (key: string) => void; selected?: string[]; order?: string[] }) {
  const t = useChartTheme();
  const { r, chart, card } = useCard({ ...p, opts: withOwnDim(p.opts, p.dim) }, [p.dim]);
  const option = useMemo(() => r && r.status === 'ok' ? rankOption(r, t, { top: p.top, labelOf: p.labelOf, selected: p.selected, order: p.order }) : null,
    [r, t, p.top, p.labelOf, p.selected, p.order]);
  return card(option && (
    <EChart ref={chart} option={option} className={p.tall ? 'chart chart--tall' : 'chart'} ariaLabel={`${p.title}: ranking`}
      minHeight={categoryHeight(option.yAxis.data)}
      onClick={p.onPick ? (e: any) => e.data?.key && p.onPick!(e.data.key) : undefined} />
  ));
}

export function PyramidCard(p: Common) {
  const t = useChartTheme();
  const { r, chart, card } = useCard(p, ['age', 'sex']);
  const option = useMemo(() => r && r.status === 'ok' ? pyramidOption(r, t) : null, [r, t]);
  return card(option && <EChart ref={chart} option={option} ariaLabel={`${p.title}: by age and sex`} className={p.tall ? 'chart chart--tall' : 'chart'} />);
}

export function ShareCard(p: Common & { dim: Dim; part: Dim; labelOf?: (k: string) => string; top?: number; parts?: string[] }) {
  const t = useChartTheme();
  const { r, chart, card } = useCard(p, [p.dim, p.part]);
  const option = useMemo(() => r && r.status === 'ok' ? shareOption(r, t, { labelOf: p.labelOf, top: p.top, parts: p.parts }) : null,
    [r, t, p.labelOf, p.top, p.parts]);
  return card(option && <EChart ref={chart} option={option} ariaLabel={`${p.title}: shares`} className={p.tall ? 'chart chart--tall' : 'chart'}
    minHeight={categoryHeight(option.yAxis.data) + 32} />);
}

export function MapCard(p: Common & { map: 'world' | 'ireland-counties'; dim: Dim; labelOf: (k: string) => string; onPick?: (key: string) => void }) {
  const t = useChartTheme();
  const { r, chart, card } = useCard({ ...p, opts: withOwnDim(p.opts, p.dim) }, [p.dim]);
  const option = useMemo(() => r && r.status === 'ok' ? mapOption(r, t, { map: p.map, nameProperty: p.map === 'world' ? 'iso2' : 'name', labelOf: p.labelOf, roam: p.map === 'world' }) : null,
    [r, t, p.map, p.labelOf]);
  const click = p.onPick ? (e: any) => {
    const key = e.data?.key ?? e.name;
    if (key) p.onPick!(key);
  } : undefined;
  return card(option && (
    <EChart ref={chart} option={option} map={p.map} className={p.tall ? 'chart chart--tall' : 'chart'} ariaLabel={`${p.title}: map`} onClick={click} />
  ));
}
