import { migrationYear, netByYear } from './common';

test('net migration is computed year by year, not by array position', () => {
  const imm = new Map([[2005, 100], [2006, 120], [2007, 130]]);
  const emi = new Map([[2006, 20], [2007, 30]]);
  expect(netByYear(imm, emi)).toEqual([[2006, 100], [2007, 100]]);
});

test('CSO migration years are spelled out as May to April', () => {
  expect(migrationYear(2026)).toBe('May 2025 to April 2026');
});
