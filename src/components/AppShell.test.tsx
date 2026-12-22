import { moreSides } from './AppShell';

test('the section bar knows which edges hide more links', () => {
  expect(moreSides(0, 375, 1200)).toBe('end');
  expect(moreSides(400, 375, 1200)).toBe('both');
  expect(moreSides(825, 375, 1200)).toBe('start');
  expect(moreSides(0, 1200, 1200)).toBe('none');
});
