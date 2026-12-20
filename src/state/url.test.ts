import { toSearch, fromSearch, pruneToOptions } from './url';
import { DEFAULT_FILTERS } from '../data/query';
import type { Filters } from '../data/types';

const known = new Set(['BR', 'PL', 'IN']);

test('round-trips a full set of filters', () => {
  const f: Filters = {
    years: [2010, 2020], nats: ['BR', 'PL'], sex: 'F', age: [25, 44],
    reason: ['Employment'], sector: ['C · Manufacturing: other'], county: ['Dublin', 'Cork'], edu: [], occ: ['Health professionals'],
  };
  expect(fromSearch(toSearch(f), known)).toEqual(f);
});

test('defaults produce an empty query string', () => {
  expect(toSearch(DEFAULT_FILTERS)).toBe('');
});

test('bad parts of a shared link are dropped, good parts kept', () => {
  const f = fromSearch('?nat=ZZ,BR&y=2025-2005&sex=X&age=abc', known);
  expect(f.nats).toEqual(['BR']);
  expect(f.years).toEqual([2005, 2025]);
  expect(f.sex).toBe('T');
  expect(f.age).toBeNull();
});

test('years entirely outside the data range are dropped, not inverted', () => {
  expect(fromSearch('?y=2030-2040').years).toEqual(DEFAULT_FILTERS.years);
  expect(fromSearch('?age=200-300').age).toBeNull();
  expect(fromSearch('?y=2000-2010').years).toEqual([2005, 2010]);
});

test('unknown page-filter values are dropped once the page knows its options', () => {
  const f = fromSearch('?reason=Foo|Family&county=Cork');
  expect(pruneToOptions(f, [{ dim: 'reason', label: 'Reason', options: ['Family', 'Education'] }]))
    .toEqual({ reason: ['Family'] });
  expect(pruneToOptions(fromSearch('?reason=Family'), [{ dim: 'reason', label: 'Reason', options: ['Family'] }])).toBeNull();
});
