import { GROUP_LABEL } from './groups';
import type { Country, Dataset, DatasetMeta } from './types';
import type { QueryContext } from './query';

const cache = new Map<string, Promise<unknown>>();

function getJson<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    cache.set(path, fetch(`${import.meta.env.BASE_URL}${path}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
      return r.json();
    }).catch((e) => { cache.delete(path); throw e; }));
  }
  return cache.get(path) as Promise<T>;
}

export const loadDataset = (id: string) => getJson<Dataset>(`data/${id}.json`);
export const loadManifest = () => getJson<DatasetMeta[]>('data/manifest.json');
export const loadCountries = () => getJson<Country[]>('data/countries.json');
export const loadGeo = (name: 'ireland-counties' | 'world') => getJson<GeoJSON>(`geo/${name}.json`);

export interface GeoJSON {
  type: 'FeatureCollection';
  features: { type: 'Feature'; properties: Record<string, string>; geometry: unknown }[];
}

export function makeContext(countries: Country[]): QueryContext {
  const by = new Map(countries.map((c) => [c.iso, c]));
  return {
    groupOf: (iso) => by.get(iso)?.group,
    nameOf: (iso) => by.get(iso)?.name ?? iso,
    groupLabel: (g) => GROUP_LABEL[g] ?? g,
  };
}
