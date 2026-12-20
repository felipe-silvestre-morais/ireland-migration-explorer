import { rankIn } from './Europe';

test('rank counts countries only, not the EU average', () => {
  const rows = [[2024, 'SE', 75], [2024, 'EU27', 27], [2024, 'IE', 29], [2024, 'DE', 20], [2023, 'IE', 99]] as [number, string, number][];
  expect(rankIn(rows, 2024, 'IE')).toEqual({ rank: 2, of: 3 });
});
