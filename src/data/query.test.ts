import { query, DEFAULT_FILTERS } from './query';
import type { Dataset, Filters } from './types';

const base = {
  title: 't', counts: 'c', source: { name: 's', url: 'https://x', licence: 'l', downloaded: '2026-12-20' },
};
const groupOf = (iso: string) => ({ PL: 'EU accession', BR: 'Americas', FR: 'EU14' } as Record<string, string>)[iso];
const nameOf = (iso: string) => ({ PL: 'Poland', BR: 'Brazil', FR: 'France' } as Record<string, string>)[iso] ?? iso;
const ctx = { groupOf, nameOf };

const groupDs: Dataset = {
  ...base, id: 'g', coverage: [2005, 2020], dims: ['year', 'nat', 'sex'], natLevel: 'group',
  groupMap: { GB: 'UK', 'EU accession': 'EU accession', '*': 'Rest of world' },
  rows: [[2010, 'EU accession', 'M', 5], [2010, 'EU accession', 'F', 7], [2010, 'UK', 'M', 1], [2011, 'Rest of world', 'F', 3]],
};
const citDs: Dataset = {
  ...base, id: 'citizenship', coverage: [2008, 2024], dims: ['year', 'nat', 'sex', 'age'], natLevel: 'country',
  rows: [[2019, 'BR', 'F', '25-29', 9], [2019, 'BR', 'M', '30-34', 4], [2019, 'PL', 'F', '25-29', 2],
         [2010, 'BR', 'F', 'Not broken down', 6], [2020, 'BR', 'F', '25-29', null]],
};
const f = (p: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, years: [2005, 2025], ...p });

test('group-level source falls back from a country to its group', () => {
  const r = query(groupDs, f({ nats: ['PL'] }), ['year'], ctx);
  expect(r.series).toEqual([{ key: ['2010'], value: 12 }]);
  expect(r.natFallback?.[0]).toContain('Poland');
  expect(r.natFallback?.[0]).toContain('EU accession');
});

test('a filter the source cannot apply is reported, not silently dropped', () => {
  const r = query(citDs, f({ reason: ['Employment'] }), ['year'], ctx);
  expect(r.ignored.map((i) => i.dim)).toContain('reason');
});

test('a nationality with no rows gives an empty result naming it', () => {
  const r = query(citDs, f({ nats: ['FR'] }), ['year'], ctx);
  expect(r.status).toBe('empty');
  expect(r.emptyReason).toContain('France');
});

test('years outside the coverage are clamped with a note', () => {
  const r = query(citDs, f({ years: [2000, 2025] }), ['year'], ctx);
  expect(r.coverageNote).toContain('2008');
  expect(r.coverageNote).toContain('2024');
});

test('sums of only-null values stay null', () => {
  const r = query(citDs, f({ nats: ['BR'] }), ['year'], ctx);
  expect(r.series.find((p) => p.key[0] === '2020')?.value).toBeNull();
  expect(r.series.find((p) => p.key[0] === '2019')?.value).toBe(13);
});

test('sex filter applies where the source has sex', () => {
  const r = query(citDs, f({ nats: ['BR'], sex: 'F' }), ['year'], ctx);
  expect(r.series.find((p) => p.key[0] === '2019')?.value).toBe(9);
  expect(r.applied).toContain('sex');
});

test('age range keeps overlapping bands and drops rows without age detail', () => {
  const r = query(citDs, f({ age: [25, 29] }), ['year'], ctx);
  expect(r.series).toEqual([{ key: ['2019'], value: 11 }, { key: ['2020'], value: null }]);
});

test('age bands that only partly fit are flagged as approximate', () => {
  const r = query(citDs, f({ age: [27, 40] }), ['year'], ctx);
  expect(r.ageNote).toBeDefined();
});

test('groupBy several dims keeps keys in order', () => {
  const r = query(citDs, f({ years: [2019, 2019] }), ['nat', 'sex'], ctx);
  expect(r.series).toEqual([
    { key: ['BR', 'F'], value: 9 }, { key: ['BR', 'M'], value: 4 }, { key: ['PL', 'F'], value: 2 },
  ]);
});

test('fixed filters let a chart pin a dimension', () => {
  const r = query(groupDs, f({}), ['nat'], ctx, { fixed: { sex: ['M'] } });
  expect(r.series).toEqual([{ key: ['EU accession'], value: 5 }, { key: ['UK'], value: 1 }]);
});

test('exclude drops values from a chart without touching user filters', () => {
  const r = query(citDs, f({ years: [2019, 2019] }), ['nat'], ctx, { exclude: { nat: ['BR'] } });
  expect(r.series).toEqual([{ key: ['PL'], value: 2 }]);
});

test('no coverage note when the user has not changed the default years', () => {
  const r = query(citDs, { ...DEFAULT_FILTERS }, ['year'], ctx);
  expect(r.coverageNote).toBeUndefined();
});

test('skip lets a ranking show every nationality while one is selected', () => {
  const r = query(citDs, f({ years: [2019, 2019], nats: ['BR'] }), ['nat'], ctx, { skip: ['nat'] });
  expect(r.series.map((p) => p.key[0])).toEqual(['BR', 'PL']);
  expect(r.natFallback).toBeUndefined();
});

test('a country the source maps to itself shows no "not listed separately" note', () => {
  const r = query(groupDs, f({ nats: ['GB'] }), ['year'], ctx);
  expect(r.series).toEqual([{ key: ['2010'], value: 1 }]);
  expect(r.natFallback).toBeUndefined();
});

test('a country the source explicitly does not cover gets an empty result, not a group', () => {
  const ds: Dataset = { ...groupDs, groupMap: { ...groupDs.groupMap!, IE: null } };
  const r = query(ds, f({ nats: ['IE'] }), ['year'], ctx);
  expect(r.series).toEqual([]);
  expect(r.natFallback).toBeUndefined();
});

test('fallback notes use readable group names', () => {
  const r = query(groupDs, f({ nats: ['PL'] }), ['year'], { ...ctx, groupLabel: (g: string) => (g === 'EU accession' ? 'EU states that joined from 2004' : g) });
  expect(r.natFallback?.[0]).toContain('EU states that joined from 2004');
});
