import { dimmedReason } from './FilterBar';
import type { DatasetMeta } from '../data/types';

const meta = (dims: DatasetMeta['dims']) => ({ dims } as DatasetMeta);

test('a filter is dimmed only when no chart on the page can use it', () => {
  expect(dimmedReason([meta(['year', 'sector'])], 'nat')).toMatch(/no breakdown by nationality/);
  expect(dimmedReason([meta(['year', 'sector']), meta(['year', 'nat'])], 'nat')).toBeNull();
  expect(dimmedReason([], 'sex')).toBeNull();
});
