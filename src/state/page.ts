import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { loadCountries, loadDataset, makeContext } from '../data/load';
import { query, type QueryContext, type QueryOptions } from '../data/query';
import type { Country, Dataset, DatasetMeta, Dim, QueryResult } from '../data/types';
import { useShallow } from 'zustand/react/shallow';
import { pickFilters, useFilters } from './filters';
import { pruneToOptions } from './url';

export interface PageFilter {
  dim: 'reason' | 'sector' | 'county' | 'edu' | 'occ';
  label: string;
  options: string[];
}

interface PageStore {
  metas: DatasetMeta[];
  pageFilters: PageFilter[];
  setPage: (metas: DatasetMeta[], pageFilters: PageFilter[]) => void;
}

/** What the current page shows, so the filter bar can say which filters apply. */
export const usePage = create<PageStore>((set) => ({
  metas: [],
  pageFilters: [],
  setPage: (metas, pageFilters) => set({ metas, pageFilters }),
}));

export const useCountries = () => {
  const [countries, setCountries] = useState<Country[] | null>(null);
  useEffect(() => { loadCountries().then(setCountries).catch(() => setCountries([])); }, []);
  return countries;
};

export interface PageData {
  ds: Record<string, Dataset>;
  ctx: QueryContext;
  countries: Country[];
}

/** Load the datasets a page needs and register them with the filter bar. */
export function usePageData(ids: string[], pageFilters: (ds: Record<string, Dataset>) => PageFilter[] = () => []) {
  const [state, setState] = useState<{ data?: PageData; error?: string }>({});
  const key = ids.join(',');
  const setPage = usePage((s) => s.setPage);

  useEffect(() => {
    let live = true;
    setState({});
    Promise.all([loadCountries(), ...ids.map(loadDataset)])
      .then(([countries, ...list]) => {
        if (!live) return;
        const ds = Object.fromEntries((list as Dataset[]).map((d) => [d.id, d]));
        const pf = pageFilters(ds);
        setPage((list as Dataset[]).map(({ rows: _r, ...meta }) => meta), pf);
        const fix = pruneToOptions(useFilters.getState(), pf);
        if (fix) useFilters.getState().set(fix);
        setState({ data: { ds, ctx: makeContext(countries as Country[]), countries: countries as Country[] } });
      })
      .catch((e: Error) => live && setState({ error: e.message }));
    return () => { live = false; setPage([], []); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state;
}

/** Run a query against the current filters. */
export function useQuery(data: PageData | undefined, id: string, groupBy: Dim[], opts?: QueryOptions): QueryResult | undefined {
  const filters = useFilters(useShallow(pickFilters));
  const optsKey = JSON.stringify(opts ?? {});
  return useMemo(() => {
    const ds = data?.ds[id];
    return ds ? query(ds, filters, groupBy, data!.ctx, opts) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, id, groupBy.join(','), optsKey, filters.years[0], filters.years[1], filters.nats.join(), filters.sex,
    filters.age?.join(), filters.reason.join(), filters.sector.join(), filters.county.join(), filters.edu.join(), filters.occ.join()]);
}

export function distinct(ds: Dataset | undefined, dim: Dim): string[] {
  if (!ds) return [];
  const i = ds.dims.indexOf(dim);
  return i < 0 ? [] : [...new Set(ds.rows.map((r) => String(r[i])))].sort();
}
