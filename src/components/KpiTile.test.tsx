import { render, screen } from '@testing-library/react';
import { KpiTile } from './KpiTile';

test('the change can be described against a named comparison', () => {
  render(<KpiTile label="Residents" value={200} previous={100} comparedTo="Census 2016" />);
  expect(screen.getByText("Up 100% on Census 2016")).toBeInTheDocument();
});

test('defaults to the year before', () => {
  render(<KpiTile label="X" value={90} previous={100} />);
  expect(screen.getByText('Down 10% on the year before')).toBeInTheDocument();
});
